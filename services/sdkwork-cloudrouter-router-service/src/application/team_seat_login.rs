//! Billing-subject decorator that runs the membership LOGIN seat trigger for
//! resolved organization traffic before seat admission.
//!
//! Composition order matters: the outer
//! [`crate::application::TeamSeatAdmissionBillingSubjectResolver`] reads the
//! seat ledger, so this decorator must be its inner resolver. It resolves the
//! billing subject first, calls the trusted membership trigger for an
//! organization subject (which may commit a new active DEPT_LOGIN grant), then
//! returns the resolved subject so admission can observe that grant.
//!
//! Personal traffic never reaches the trigger. A trigger infrastructure
//! failure becomes [`BillingSubjectError::TeamSeatUnavailable`] (HTTP 503)
//! rather than falling through to admission/personal billing. A deterministic
//! "no allocation" result (no policy, no capacity, blacklist, inactive pool or
//! member) falls through to the unchanged admission decision so the denial is
//! reported exactly as before.

use std::sync::Arc;

use crate::application::AuthenticatedApiKeyContext;
use crate::domain::BillingOwnerKind;
use crate::ports::{
    BillingSubjectError, BillingSubjectFuture, BillingSubjectResolver, TeamSeatLoginTrigger,
    TeamSeatLoginTriggerOutcome, TeamSeatLoginTriggerRequest,
};

/// Billing-subject decorator that invokes the membership LOGIN trigger for
/// resolved organization traffic before the outer seat-admission decorator.
pub struct TeamSeatLoginTriggerBillingSubjectResolver {
    inner: Arc<dyn BillingSubjectResolver>,
    login_trigger: Option<Arc<dyn TeamSeatLoginTrigger>>,
}

impl TeamSeatLoginTriggerBillingSubjectResolver {
    pub fn new(
        inner: Arc<dyn BillingSubjectResolver>,
        login_trigger: Option<Arc<dyn TeamSeatLoginTrigger>>,
    ) -> Self {
        Self {
            inner,
            login_trigger,
        }
    }
}

impl BillingSubjectResolver for TeamSeatLoginTriggerBillingSubjectResolver {
    fn resolve<'a>(&'a self, context: &'a AuthenticatedApiKeyContext) -> BillingSubjectFuture<'a> {
        Box::pin(async move {
            let resolved = self.inner.resolve(context).await?;
            if resolved.kind != BillingOwnerKind::Organization {
                // Personal/consumer and unrelated non-team traffic never has a
                // LOGIN department policy and must not call the trigger.
                return Ok(resolved);
            }
            let organization_id = resolved.organization_id;
            let Some(trigger) = self.login_trigger.as_ref() else {
                return Err(BillingSubjectError::TeamSeatUnavailable {
                    organization_id,
                    message: "the membership team seat login trigger is not configured".to_owned(),
                });
            };
            // Only the verified context supplies these ids: tenant + authenticated
            // user from the request context and the organization from the
            // resolved billing subject (never a client-supplied selector).
            let request = TeamSeatLoginTriggerRequest {
                tenant_id: context.tenant_id,
                organization_id,
                user_id: context.user_id,
            };
            match trigger.trigger_login(&request).await {
                Ok(TeamSeatLoginTriggerOutcome::SeatAvailable { .. }) => Ok(resolved),
                Ok(TeamSeatLoginTriggerOutcome::NoAllocation { reason_code }) => {
                    tracing::debug!(
                        tenant_id = context.tenant_id,
                        organization_id,
                        user_id = context.user_id,
                        reason_code,
                        "membership team seat login trigger did not allocate; deferring to seat admission"
                    );
                    Ok(resolved)
                }
                Err(error) => {
                    tracing::warn!(
                        tenant_id = context.tenant_id,
                        organization_id,
                        user_id = context.user_id,
                        error_code = error.code(),
                        "membership team seat login trigger failed; failing closed for organization traffic"
                    );
                    Err(BillingSubjectError::TeamSeatUnavailable {
                        organization_id,
                        message: error.message().to_owned(),
                    })
                }
            }
        })
    }
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
    use std::sync::{Arc, Mutex};

    use super::TeamSeatLoginTriggerBillingSubjectResolver;
    use crate::application::{AuthenticatedApiKeyContext, TeamSeatAdmissionBillingSubjectResolver};
    use crate::ports::{
        BillingSubjectError, BillingSubjectFuture, BillingSubjectResolver, BillingSubjectSource,
        ResolvedBillingSubject, TeamSeatAdmission, TeamSeatAdmissionError,
        TeamSeatAdmissionRequest, TeamSeatAdmissionResolver, TeamSeatLoginTrigger,
        TeamSeatLoginTriggerError, TeamSeatLoginTriggerOutcome, TeamSeatLoginTriggerRequest,
    };

    fn context(tenant_id: i64, organization_id: i64, user_id: i64) -> AuthenticatedApiKeyContext {
        AuthenticatedApiKeyContext {
            api_key_id: 1,
            api_key_name_snapshot: "key".to_owned(),
            tenant_id,
            organization_id,
            user_id,
            group_id: 1,
            group_code: "group".to_owned(),
            pricing_plan_code: "plan".to_owned(),
        }
    }

    struct FixedBilling(Result<ResolvedBillingSubject, BillingSubjectError>);

    impl BillingSubjectResolver for FixedBilling {
        fn resolve<'a>(
            &'a self,
            _context: &'a AuthenticatedApiKeyContext,
        ) -> BillingSubjectFuture<'a> {
            let value = self.0.clone();
            Box::pin(async move { value })
        }
    }

    fn team() -> Result<ResolvedBillingSubject, BillingSubjectError> {
        Ok(ResolvedBillingSubject::team(
            9,
            Some("Team".to_owned()),
            BillingSubjectSource::KeyBound,
        ))
    }

    fn admission() -> TeamSeatAdmission {
        TeamSeatAdmission {
            subscription_id: "subscription-1".to_owned(),
            seat_assignment_id: "seat-1".to_owned(),
            seat_no: 3,
            subscription_status: "active".to_owned(),
            organization_member_id: Some("org-member-1".to_owned()),
        }
    }

    struct RecordingTrigger {
        result: Result<TeamSeatLoginTriggerOutcome, TeamSeatLoginTriggerError>,
        calls: AtomicUsize,
        requests: Mutex<Vec<TeamSeatLoginTriggerRequest>>,
        events: Arc<Mutex<Vec<&'static str>>>,
        activate_seat: Option<Arc<AtomicBool>>,
    }

    impl RecordingTrigger {
        fn new(
            result: Result<TeamSeatLoginTriggerOutcome, TeamSeatLoginTriggerError>,
        ) -> Arc<Self> {
            Arc::new(Self {
                result,
                calls: AtomicUsize::new(0),
                requests: Mutex::new(Vec::new()),
                events: Arc::new(Mutex::new(Vec::new())),
                activate_seat: None,
            })
        }

        fn with_events(
            result: Result<TeamSeatLoginTriggerOutcome, TeamSeatLoginTriggerError>,
            events: Arc<Mutex<Vec<&'static str>>>,
            activate_seat: Option<Arc<AtomicBool>>,
        ) -> Arc<Self> {
            Arc::new(Self {
                result,
                calls: AtomicUsize::new(0),
                requests: Mutex::new(Vec::new()),
                events,
                activate_seat,
            })
        }
    }

    #[async_trait::async_trait]
    impl TeamSeatLoginTrigger for RecordingTrigger {
        async fn trigger_login(
            &self,
            request: &TeamSeatLoginTriggerRequest,
        ) -> Result<TeamSeatLoginTriggerOutcome, TeamSeatLoginTriggerError> {
            self.calls.fetch_add(1, Ordering::SeqCst);
            self.requests
                .lock()
                .expect("request lock")
                .push(request.clone());
            self.events
                .lock()
                .expect("event lock")
                .push("login-trigger");
            if let Some(flag) = self.activate_seat.as_ref() {
                flag.store(true, Ordering::SeqCst);
            }
            self.result.clone()
        }
    }

    struct RecordingSeatResolver {
        result: Result<TeamSeatAdmission, TeamSeatAdmissionError>,
        calls: AtomicUsize,
        events: Arc<Mutex<Vec<&'static str>>>,
        requires_active_seat: Option<Arc<AtomicBool>>,
    }

    #[async_trait::async_trait]
    impl TeamSeatAdmissionResolver for RecordingSeatResolver {
        async fn admit(
            &self,
            _request: &TeamSeatAdmissionRequest,
        ) -> Result<TeamSeatAdmission, TeamSeatAdmissionError> {
            self.calls.fetch_add(1, Ordering::SeqCst);
            self.events
                .lock()
                .expect("event lock")
                .push("seat-admission");
            if let Some(flag) = self.requires_active_seat.as_ref() {
                if !flag.load(Ordering::SeqCst) {
                    return Err(TeamSeatAdmissionError::SeatNotAssigned);
                }
            }
            self.result.clone()
        }
    }

    #[tokio::test]
    async fn personal_traffic_never_calls_the_login_trigger() {
        let trigger = RecordingTrigger::new(Ok(TeamSeatLoginTriggerOutcome::SeatAvailable {
            seat_no: 1,
        }));
        let resolver = TeamSeatLoginTriggerBillingSubjectResolver::new(
            Arc::new(FixedBilling(Ok(ResolvedBillingSubject::personal()))),
            Some(trigger.clone()),
        );
        let resolved = resolver
            .resolve(&context(100, 0, 7))
            .await
            .expect("personal traffic must not be gated");
        assert_eq!(resolved.kind, crate::domain::BillingOwnerKind::Personal);
        assert_eq!(trigger.calls.load(Ordering::SeqCst), 0);
        assert!(trigger.requests.lock().expect("request lock").is_empty());
    }

    #[tokio::test]
    async fn organization_trigger_uses_verified_context_ids() {
        let trigger = RecordingTrigger::new(Ok(TeamSeatLoginTriggerOutcome::SeatAvailable {
            seat_no: 2,
        }));
        let resolver = TeamSeatLoginTriggerBillingSubjectResolver::new(
            Arc::new(FixedBilling(team())),
            Some(trigger.clone()),
        );
        // The request context carries no organization (key auto-follow); the
        // resolved billing subject's organization is the verified target.
        let resolved = resolver
            .resolve(&context(100, 0, 7))
            .await
            .expect("organization traffic may trigger a LOGIN seat");
        assert_eq!(resolved.kind, crate::domain::BillingOwnerKind::Organization);
        let requests = trigger.requests.lock().expect("request lock");
        assert_eq!(requests.len(), 1);
        assert_eq!(requests[0].tenant_id, 100);
        assert_eq!(requests[0].organization_id, 9);
        assert_eq!(requests[0].user_id, 7);
    }

    #[tokio::test]
    async fn login_trigger_runs_before_admission_and_admission_sees_the_allocated_seat() {
        let events = Arc::new(Mutex::new(Vec::new()));
        let seat_active = Arc::new(AtomicBool::new(false));
        let trigger = RecordingTrigger::with_events(
            Ok(TeamSeatLoginTriggerOutcome::SeatAvailable { seat_no: 3 }),
            events.clone(),
            Some(seat_active.clone()),
        );
        let seats = Arc::new(RecordingSeatResolver {
            result: Ok(admission()),
            calls: AtomicUsize::new(0),
            events: events.clone(),
            requires_active_seat: Some(seat_active),
        });
        let trigger_decorator = Arc::new(TeamSeatLoginTriggerBillingSubjectResolver::new(
            Arc::new(FixedBilling(team())),
            Some(trigger.clone()),
        ));
        let resolver =
            TeamSeatAdmissionBillingSubjectResolver::new(trigger_decorator, Some(seats.clone()));

        let resolved = resolver
            .resolve(&context(100, 0, 7))
            .await
            .expect("trigger allocates then admission sees the active seat");
        assert_eq!(
            events.lock().expect("event lock").as_slice(),
            ["login-trigger", "seat-admission"],
            "the LOGIN trigger must run before seat admission"
        );
        assert_eq!(trigger.calls.load(Ordering::SeqCst), 1);
        assert_eq!(seats.calls.load(Ordering::SeqCst), 1);
        assert_eq!(
            resolved
                .team_seat_admission
                .as_ref()
                .map(|admission| admission.seat_assignment_id.as_str()),
            Some("seat-1")
        );
    }

    #[tokio::test]
    async fn deterministic_no_allocation_still_defers_to_existing_admission_denial() {
        let events = Arc::new(Mutex::new(Vec::new()));
        let trigger = RecordingTrigger::with_events(
            Ok(TeamSeatLoginTriggerOutcome::NoAllocation {
                reason_code: "seat_login_policy_not_found",
            }),
            events.clone(),
            None,
        );
        let seats = Arc::new(RecordingSeatResolver {
            result: Err(TeamSeatAdmissionError::SeatNotAssigned),
            calls: AtomicUsize::new(0),
            events,
            requires_active_seat: None,
        });
        let decorator = TeamSeatLoginTriggerBillingSubjectResolver::new(
            Arc::new(FixedBilling(team())),
            Some(trigger),
        );
        let resolver =
            TeamSeatAdmissionBillingSubjectResolver::new(Arc::new(decorator), Some(seats.clone()));
        match resolver.resolve(&context(100, 0, 7)).await {
            Err(BillingSubjectError::TeamSeatRequired { reason_code, .. }) => {
                assert_eq!(reason_code, "team_seat_not_assigned");
            }
            other => panic!("expected the unchanged admission denial, got {other:?}"),
        }
        assert_eq!(seats.calls.load(Ordering::SeqCst), 1);
    }

    #[tokio::test]
    async fn trigger_infrastructure_failure_fails_closed_without_calling_admission() {
        let events = Arc::new(Mutex::new(Vec::new()));
        let trigger = RecordingTrigger::with_events(
            Err(TeamSeatLoginTriggerError::Infrastructure(
                "membership team seat login trigger failed (storage)".to_owned(),
            )),
            events.clone(),
            None,
        );
        let seats = Arc::new(RecordingSeatResolver {
            result: Ok(admission()),
            calls: AtomicUsize::new(0),
            events,
            requires_active_seat: None,
        });
        let decorator = TeamSeatLoginTriggerBillingSubjectResolver::new(
            Arc::new(FixedBilling(team())),
            Some(trigger),
        );
        let resolver =
            TeamSeatAdmissionBillingSubjectResolver::new(Arc::new(decorator), Some(seats.clone()));
        assert!(matches!(
            resolver.resolve(&context(100, 0, 7)).await,
            Err(BillingSubjectError::TeamSeatUnavailable {
                organization_id: 9,
                ..
            })
        ));
        assert_eq!(
            seats.calls.load(Ordering::SeqCst),
            0,
            "an unavailable trigger must not be bypassed by running seat admission"
        );
    }

    #[tokio::test]
    async fn missing_login_trigger_is_unavailable_for_org_and_inert_for_personal() {
        let org =
            TeamSeatLoginTriggerBillingSubjectResolver::new(Arc::new(FixedBilling(team())), None);
        assert!(matches!(
            org.resolve(&context(100, 0, 7)).await,
            Err(BillingSubjectError::TeamSeatUnavailable {
                organization_id: 9,
                ..
            })
        ));

        let personal = TeamSeatLoginTriggerBillingSubjectResolver::new(
            Arc::new(FixedBilling(Ok(ResolvedBillingSubject::personal()))),
            None,
        );
        assert!(personal.resolve(&context(100, 0, 7)).await.is_ok());
    }

    #[test]
    fn login_trigger_is_wired_before_admission_and_calls_the_membership_system_trigger() {
        let adapter = include_str!("../infrastructure/sql/postgres/team_seat_login.rs");
        assert!(adapter.contains("trigger_system_team_seat_login"));
        assert!(adapter.contains("SystemTeamSeatLoginCommand"));
        assert!(
            !adapter.contains("trigger_team_seat_login("),
            "CloudRouter must use the trusted system/self trigger, not the manager trigger"
        );
        assert!(
            !adapter.contains("target_user_id"),
            "CloudRouter must never accept a target-user selector"
        );

        let wiring = include_str!("../infrastructure/sql/postgres/billing_subject_resolver.rs");
        let body = wiring
            .split("pub async fn billing_subject_resolver_for_pool(")
            .nth(1)
            .expect("billing subject resolver composition")
            .split("mod tests")
            .next()
            .expect("end of composition");
        let login_trigger = body
            .find("TeamSeatLoginTriggerBillingSubjectResolver::new(")
            .expect("login trigger decorator composition");
        let seat_admission = body
            .find("TeamSeatAdmissionBillingSubjectResolver::new(")
            .expect("seat admission decorator composition");
        assert!(
            login_trigger < seat_admission,
            "the login trigger must be composed inside the seat-admission decorator"
        );
        assert!(body.contains("base_with_login_trigger"));
        assert!(body.contains("PostgresTeamSeatLoginTrigger::new("));
        assert!(
            body.contains("CachedBillingSubjectResolver::new("),
            "the resolved organization seat subject must be cached to keep the per-request DB path bounded"
        );
    }
}
