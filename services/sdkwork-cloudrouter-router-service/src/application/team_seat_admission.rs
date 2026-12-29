//! Commercial membership team-seat admission for organization billing traffic.
//!
//! The billing-subject resolver owns the personal-vs-team decision. Only a
//! resolved `Organization` billing subject is checked against the commercial
//! membership seat ledger; personal/consumer traffic is never asked for a team
//! seat. If the seat resolver is missing or fails, organization traffic fails
//! closed with a typed error instead of falling back to personal billing.

use std::sync::Arc;

use crate::application::AuthenticatedApiKeyContext;
use crate::domain::BillingOwnerKind;
use crate::ports::{
    BillingSubjectError, BillingSubjectFuture, BillingSubjectResolver, TeamSeatAdmissionRequest,
    TeamSeatAdmissionResolver,
};

/// Billing-subject decorator that admits an organization subject only when the
/// member holds an active commercial membership team seat.
pub struct TeamSeatAdmissionBillingSubjectResolver {
    inner: Arc<dyn BillingSubjectResolver>,
    seat_admission: Option<Arc<dyn TeamSeatAdmissionResolver>>,
}

impl TeamSeatAdmissionBillingSubjectResolver {
    pub fn new(
        inner: Arc<dyn BillingSubjectResolver>,
        seat_admission: Option<Arc<dyn TeamSeatAdmissionResolver>>,
    ) -> Self {
        Self {
            inner,
            seat_admission,
        }
    }
}

impl BillingSubjectResolver for TeamSeatAdmissionBillingSubjectResolver {
    fn resolve<'a>(&'a self, context: &'a AuthenticatedApiKeyContext) -> BillingSubjectFuture<'a> {
        Box::pin(async move {
            let resolved = self.inner.resolve(context).await?;
            if resolved.kind != BillingOwnerKind::Organization {
                // Personal/consumer and unrelated non-team traffic never needs
                // a commercial team seat.
                return Ok(resolved);
            }
            let organization_id = resolved.organization_id;
            let Some(resolver) = self.seat_admission.as_ref() else {
                return Err(BillingSubjectError::TeamSeatUnavailable {
                    organization_id,
                    message: "the membership team seat admission resolver is not configured"
                        .to_owned(),
                });
            };
            let request = TeamSeatAdmissionRequest {
                tenant_id: context.tenant_id,
                organization_id,
                user_id: context.user_id,
            };
            match resolver.admit(&request).await {
                Ok(admission) => Ok(resolved.with_team_seat_admission(admission)),
                Err(error) if error.is_unavailable() => {
                    Err(BillingSubjectError::TeamSeatUnavailable {
                        organization_id,
                        message: error.message(),
                    })
                }
                Err(error) => Err(BillingSubjectError::TeamSeatRequired {
                    organization_id,
                    reason_code: error.code(),
                }),
            }
        })
    }
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Arc;

    use super::TeamSeatAdmissionBillingSubjectResolver;
    use crate::application::AuthenticatedApiKeyContext;
    use crate::ports::{
        BillingSubjectError, BillingSubjectFuture, BillingSubjectResolver, BillingSubjectSource,
        ResolvedBillingSubject, TeamSeatAdmission, TeamSeatAdmissionError,
        TeamSeatAdmissionRequest, TeamSeatAdmissionResolver,
    };

    fn context(organization_id: i64) -> AuthenticatedApiKeyContext {
        AuthenticatedApiKeyContext {
            api_key_id: 1,
            api_key_name_snapshot: "key".to_owned(),
            tenant_id: 100,
            organization_id,
            user_id: 7,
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

    struct CountingSeatResolver {
        result: Result<TeamSeatAdmission, TeamSeatAdmissionError>,
        calls: AtomicUsize,
    }

    #[async_trait::async_trait]
    impl TeamSeatAdmissionResolver for CountingSeatResolver {
        async fn admit(
            &self,
            _request: &TeamSeatAdmissionRequest,
        ) -> Result<TeamSeatAdmission, TeamSeatAdmissionError> {
            self.calls.fetch_add(1, Ordering::SeqCst);
            self.result.clone()
        }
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

    fn team() -> Result<ResolvedBillingSubject, BillingSubjectError> {
        Ok(ResolvedBillingSubject::team(
            9,
            Some("Team".to_owned()),
            BillingSubjectSource::KeyBound,
        ))
    }

    #[tokio::test]
    async fn personal_traffic_is_never_gated_or_queried_for_a_team_seat() {
        let seats = Arc::new(CountingSeatResolver {
            result: Err(TeamSeatAdmissionError::ResolverUnavailable),
            calls: AtomicUsize::new(0),
        });
        let resolver = TeamSeatAdmissionBillingSubjectResolver::new(
            Arc::new(FixedBilling(Ok(ResolvedBillingSubject::personal()))),
            Some(seats.clone()),
        );
        let resolved = resolver
            .resolve(&context(9))
            .await
            .expect("personal traffic must not be gated");
        assert_eq!(resolved.kind, crate::domain::BillingOwnerKind::Personal);
        assert!(resolved.team_seat_admission.is_none());
        assert_eq!(seats.calls.load(Ordering::SeqCst), 0);
    }

    #[tokio::test]
    async fn organization_traffic_requires_admitted_membership_seat_evidence() {
        let seats = Arc::new(CountingSeatResolver {
            result: Ok(admission()),
            calls: AtomicUsize::new(0),
        });
        let resolver = TeamSeatAdmissionBillingSubjectResolver::new(
            Arc::new(FixedBilling(team())),
            Some(seats.clone()),
        );
        let resolved = resolver
            .resolve(&context(9))
            .await
            .expect("a valid membership team seat admits team traffic");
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
    async fn missing_seat_resolver_fails_closed_only_for_team_traffic() {
        let resolver =
            TeamSeatAdmissionBillingSubjectResolver::new(Arc::new(FixedBilling(team())), None);
        assert!(matches!(
            resolver.resolve(&context(9)).await,
            Err(BillingSubjectError::TeamSeatUnavailable {
                organization_id: 9,
                ..
            })
        ));

        let personal = TeamSeatAdmissionBillingSubjectResolver::new(
            Arc::new(FixedBilling(Ok(ResolvedBillingSubject::personal()))),
            None,
        );
        assert!(personal.resolve(&context(9)).await.is_ok());
    }

    #[tokio::test]
    async fn seat_denials_and_lookup_failures_return_typed_errors() {
        for (seat_error, expected_code) in [
            (
                TeamSeatAdmissionError::SeatNotAssigned,
                "team_seat_not_assigned",
            ),
            (
                TeamSeatAdmissionError::SubscriptionInactive {
                    subscription_id: "subscription-1".to_owned(),
                    status: "expired".to_owned(),
                },
                "team_subscription_inactive",
            ),
            (
                TeamSeatAdmissionError::MemberInactive,
                "team_member_inactive",
            ),
            (
                TeamSeatAdmissionError::SubscriptionScopeMismatch,
                "team_subscription_scope_mismatch",
            ),
        ] {
            let resolver = TeamSeatAdmissionBillingSubjectResolver::new(
                Arc::new(FixedBilling(team())),
                Some(Arc::new(CountingSeatResolver {
                    result: Err(seat_error),
                    calls: AtomicUsize::new(0),
                })),
            );
            match resolver.resolve(&context(9)).await {
                Err(BillingSubjectError::TeamSeatRequired { reason_code, .. }) => {
                    assert_eq!(reason_code, expected_code)
                }
                other => panic!("expected typed team-seat denial, got {other:?}"),
            }
        }

        let unavailable = TeamSeatAdmissionBillingSubjectResolver::new(
            Arc::new(FixedBilling(team())),
            Some(Arc::new(CountingSeatResolver {
                result: Err(TeamSeatAdmissionError::Infrastructure(
                    "redacted storage failure".to_owned(),
                )),
                calls: AtomicUsize::new(0),
            })),
        );
        assert!(matches!(
            unavailable.resolve(&context(9)).await,
            Err(BillingSubjectError::TeamSeatUnavailable { .. })
        ));
    }
}
