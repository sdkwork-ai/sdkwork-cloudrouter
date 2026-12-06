//! Composed app-surface route manifest for the Cloud Router host.
//!
//! The web-framework auth pipeline decides public vs. protected from the
//! surface route manifest. Capability routers are merged into the host app
//! surface, so the surface manifest must be the union of the host-owned
//! routes and every capability's own manifest — otherwise a capability's
//! `RouteAuth::Public` declaration is silently ignored and the route 401s for
//! anonymous callers.
//!
//! Each capability enters through its dependency assembly `app_api_route_manifest`
//! entrypoint. [`MOUNTED_APP_CAPABILITIES`] is the single registry that must stay
//! aligned with federated router merges in `routes.rs`.

use sdkwork_web_core::{HttpRouteManifest, RouteManifestMount, WebRequestContextProfile};

use crate::http_route_manifest::http_route_manifest;

/// One same-origin app capability whose router is merged into the Cloud Router app surface.
struct MountedAppCapability {
    /// Same-origin workspace id; kept for registry alignment tests against `routes.rs`.
    #[cfg_attr(not(test), allow(dead_code))]
    workspace: &'static str,
    owner: &'static str,
    manifest: fn() -> HttpRouteManifest,
    /// When true, the platform cloud gateway mounts this workspace as its own
    /// contribution and the standalone composed manifest for that profile omits it.
    platform_gateway_mounts_separately: bool,
    /// When true, the Cloud Router cloud assembly contribution includes this
    /// capability in its dispatcher manifest. External same-origin dependencies
    /// such as IAM stay false so cloud mode does not advertise in-process routes.
    included_in_cloud_assembly_manifest: bool,
}

/// Canonical registry of dependency app-api manifests mounted by Cloud Router.
///
/// Keep this list aligned with `finalize_product_router_with_federated_capabilities`
/// in `routes.rs` and IAM wiring in `sdkwork-api-cloudrouter-assembly`.
const MOUNTED_APP_CAPABILITIES: &[MountedAppCapability] = &[
    MountedAppCapability {
        workspace: "sdkwork-models",
        owner: "sdkwork-models",
        manifest: sdkwork_api_models_assembly::app_api_route_manifest,
        platform_gateway_mounts_separately: false,
        included_in_cloud_assembly_manifest: true,
    },
    MountedAppCapability {
        workspace: "sdkwork-membership",
        owner: "sdkwork-membership",
        manifest: sdkwork_api_membership_assembly::app_api_route_manifest,
        platform_gateway_mounts_separately: true,
        included_in_cloud_assembly_manifest: false,
    },
    MountedAppCapability {
        workspace: "sdkwork-order",
        owner: "sdkwork-order",
        manifest: sdkwork_api_order_assembly::app_api_route_manifest,
        platform_gateway_mounts_separately: true,
        included_in_cloud_assembly_manifest: false,
    },
    MountedAppCapability {
        workspace: "sdkwork-payment",
        owner: "sdkwork-payment",
        manifest: sdkwork_api_payment_assembly::federated_app_route_manifest,
        platform_gateway_mounts_separately: true,
        included_in_cloud_assembly_manifest: false,
    },
    MountedAppCapability {
        workspace: "sdkwork-promotion",
        owner: "sdkwork-promotion",
        manifest: sdkwork_api_promotion_assembly::app_api_route_manifest,
        platform_gateway_mounts_separately: true,
        included_in_cloud_assembly_manifest: false,
    },
    MountedAppCapability {
        workspace: "sdkwork-invoice",
        owner: "sdkwork-invoice",
        manifest: sdkwork_api_invoice_assembly::app_api_route_manifest,
        platform_gateway_mounts_separately: true,
        included_in_cloud_assembly_manifest: false,
    },
    MountedAppCapability {
        workspace: "sdkwork-partner",
        owner: "sdkwork-partner",
        manifest: sdkwork_api_partner_assembly::app_api_route_manifest,
        platform_gateway_mounts_separately: false,
        included_in_cloud_assembly_manifest: true,
    },
    MountedAppCapability {
        workspace: "sdkwork-account",
        owner: "sdkwork-account",
        manifest: sdkwork_api_account_assembly::app_api_route_manifest,
        platform_gateway_mounts_separately: true,
        included_in_cloud_assembly_manifest: false,
    },
    MountedAppCapability {
        workspace: "sdkwork-community",
        owner: "sdkwork-community",
        manifest: sdkwork_api_community_assembly::app_api_route_manifest,
        platform_gateway_mounts_separately: true,
        included_in_cloud_assembly_manifest: false,
    },
    MountedAppCapability {
        workspace: "sdkwork-iam",
        owner: "sdkwork-iam",
        manifest: sdkwork_api_iam_assembly::app_api_route_manifest,
        platform_gateway_mounts_separately: false,
        included_in_cloud_assembly_manifest: false,
    },
    MountedAppCapability {
        workspace: "sdkwork-agents",
        owner: "sdkwork-agents",
        manifest: sdkwork_api_agents_assembly::app_api_route_manifest,
        platform_gateway_mounts_separately: false,
        included_in_cloud_assembly_manifest: false,
    },
    MountedAppCapability {
        workspace: "sdkwork-drive",
        owner: "sdkwork-drive",
        manifest: sdkwork_api_drive_assembly::app_api_route_manifest,
        platform_gateway_mounts_separately: false,
        included_in_cloud_assembly_manifest: false,
    },
    MountedAppCapability {
        workspace: "sdkwork-assets",
        owner: "sdkwork-assets",
        manifest: sdkwork_api_assets_assembly::app_api_route_manifest,
        platform_gateway_mounts_separately: false,
        included_in_cloud_assembly_manifest: false,
    },
    MountedAppCapability {
        workspace: "sdkwork-skills",
        owner: "sdkwork-skills",
        manifest: sdkwork_api_skills_assembly::app_api_route_manifest,
        platform_gateway_mounts_separately: false,
        included_in_cloud_assembly_manifest: false,
    },
    MountedAppCapability {
        workspace: "sdkwork-generations",
        owner: "sdkwork-generations",
        manifest: sdkwork_api_generations_assembly::app_api_route_manifest,
        platform_gateway_mounts_separately: false,
        included_in_cloud_assembly_manifest: false,
    },
    // Memory is mounted in-process by this assembly
    // (`memory_runtime::merge_federated_memory_app_router`), which also starts
    // the dependency-owned Memory background plane, so the cloud assembly is
    // its route owner. The platform gateway does NOT mount a Memory module of
    // its own: the Memory whole-module factories republish the open-api roots
    // (`/v1`) and the `/healthz`-`/readyz` process probes, which collide with
    // the Cloud Router open surface and the gateway host routes. Excluding the
    // manifest here left every `/app/v3/api/memory*` call (the console Memory
    // space list) answering `404 route-not-in-manifest` in the cloud profile
    // even though the capability data plane was running.
    MountedAppCapability {
        workspace: "sdkwork-memory",
        owner: "sdkwork-memory",
        manifest: sdkwork_api_memory_assembly::app_api_route_manifest,
        platform_gateway_mounts_separately: false,
        included_in_cloud_assembly_manifest: true,
    },
];

fn mounts_for_standalone_host(include_platform_gateway_mounted: bool) -> Vec<RouteManifestMount> {
    MOUNTED_APP_CAPABILITIES
        .iter()
        .filter(|capability| {
            include_platform_gateway_mounted || !capability.platform_gateway_mounts_separately
        })
        .map(|capability| RouteManifestMount {
            owner: capability.owner,
            manifest: (capability.manifest)(),
        })
        .collect()
}

fn mounts_for_cloud_assembly() -> Vec<RouteManifestMount> {
    MOUNTED_APP_CAPABILITIES
        .iter()
        .filter(|capability| capability.included_in_cloud_assembly_manifest)
        .map(|capability| RouteManifestMount {
            owner: capability.owner,
            manifest: (capability.manifest)(),
        })
        .collect()
}

fn compose_app_route_manifest(include_platform_gateway_mounted: bool) -> HttpRouteManifest {
    compose_app_route_manifest_from(http_route_manifest(), include_platform_gateway_mounted)
}

/// Composes on top of an explicit generated base manifest so every host
/// bootstrap names the generated [`http_route_manifest`] entrypoint.
fn compose_app_route_manifest_from(
    base: HttpRouteManifest,
    include_platform_gateway_mounted: bool,
) -> HttpRouteManifest {
    let mounts = mounts_for_standalone_host(include_platform_gateway_mounted);
    let composed = HttpRouteManifest::try_merge_mounts("sdkwork-cloudrouter", base, &mounts)
        .unwrap_or_else(|error| {
            panic!("cloud router app-api manifest composition failed: {error}");
        });
    composed
        .validate_includes_dependency_manifests(&mounts)
        .unwrap_or_else(|error| {
            panic!("cloud router app-api manifest missing dependency auth profiles: {error}");
        });
    composed
}

/// Composed app-surface route manifest: host-owned routes plus every mounted
/// capability manifest. Fails fast when a capability declares a method+path
/// that the host or another capability already owns.
pub fn cloud_router_app_composed_route_manifest() -> HttpRouteManifest {
    compose_app_route_manifest(true)
}

/// Composed app-surface route manifest for the platform cloud gateway
/// (`ApiAssemblyContext::cloud_gateway`): host-owned routes plus only the
/// capabilities the Cloud Router cloud assembly contribution dispatches itself.
pub fn cloud_router_app_composed_route_manifest_for_platform_gateway() -> HttpRouteManifest {
    let mounts = mounts_for_cloud_assembly();
    let composed =
        HttpRouteManifest::try_merge_mounts("sdkwork-cloudrouter", http_route_manifest(), &mounts)
            .unwrap_or_else(|error| {
                panic!("cloud router cloud assembly app-api manifest composition failed: {error}");
            });
    composed
        .validate_includes_dependency_manifests(&mounts)
        .unwrap_or_else(|error| {
            panic!("cloud router cloud assembly app-api manifest missing dependency auth profiles: {error}");
        });
    composed
}

/// Validates and returns the composed app manifest for Web Framework binding.
pub fn cloud_router_app_prepared_route_manifest(
    base: HttpRouteManifest,
    public_path_prefixes: &[String],
    include_platform_gateway_mounted: bool,
) -> HttpRouteManifest {
    let mounts = mounts_for_standalone_host(include_platform_gateway_mounted);
    let profile = WebRequestContextProfile::default();
    sdkwork_web_bootstrap::finalize_host_route_manifest(
        "sdkwork-cloudrouter",
        compose_app_route_manifest_from(base, include_platform_gateway_mounted),
        &mounts,
        &profile,
        public_path_prefixes,
    )
    .unwrap_or_else(|error| {
        panic!("cloud router app-api prepared route manifest failed validation: {error}");
    })
}

#[cfg(test)]
mod tests {
    use sdkwork_web_contract::{HttpMethod, RouteAuth};

    use super::{
        cloud_router_app_composed_route_manifest, cloud_router_app_prepared_route_manifest,
        mounts_for_standalone_host, MOUNTED_APP_CAPABILITIES,
    };
    use crate::http_route_manifest::cloud_router_app_http_route_manifest;

    fn http_method_name(method: HttpMethod) -> &'static str {
        match method {
            HttpMethod::Get => "GET",
            HttpMethod::Post => "POST",
            HttpMethod::Put => "PUT",
            HttpMethod::Patch => "PATCH",
            HttpMethod::Delete => "DELETE",
        }
    }

    /// A regenerated Cloud Router route manifest must never declare a
    /// method+path that a mounted capability already owns.
    ///
    /// Composition rejects a duplicate by panicking, and that panic happens on
    /// the runtime thread while the gateway is still bootstrapping: the process
    /// dies before `/readyz` can ever answer, which is a full outage rather than
    /// a degraded surface. The invariant therefore belongs in CI, where the
    /// failure names the offending route instead of surfacing as a restart loop.
    ///
    /// This has regressed three times — `fb85ad039`, `e4389e77f` and
    /// `4b23d8a92` — always through a full OpenAPI/SDK regeneration that
    /// re-emitted the managed surface. The recurring offender is
    /// `GET /app/v3/api/ai/agents`, which `sdkwork-agents` owns.
    #[test]
    fn host_manifest_does_not_redeclare_a_mounted_capability_route() {
        let host = crate::http_route_manifest::http_route_manifest();
        let mut collisions = Vec::new();
        for mount in mounts_for_standalone_host(true) {
            for route in mount.manifest.routes() {
                let method = http_method_name(route.method);
                if host.match_route(method, route.path).is_some() {
                    collisions.push(format!(
                        "{method} {} ({}) is owned by {} but sdkwork-cloudrouter re-declares it",
                        route.path, route.operation_id, mount.owner
                    ));
                }
            }
        }
        collisions.sort();
        collisions.dedup();
        assert!(
            collisions.is_empty(),
            "cloud router app-api must not re-declare a mounted capability route, \
             because composition panics at boot:\n{}",
            collisions.join("\n")
        );
    }

    #[test]
    fn mounted_capability_registry_covers_federated_runtime_modules() {
        let workspaces = MOUNTED_APP_CAPABILITIES
            .iter()
            .map(|capability| capability.workspace)
            .collect::<Vec<_>>();
        let routes_source = include_str!("routes.rs");
        for required in [
            "sdkwork-invoice",
            "sdkwork-account",
            "sdkwork-community",
            "sdkwork-iam",
            "sdkwork-agents",
            "sdkwork-drive",
            "sdkwork-assets",
            "sdkwork-skills",
            "sdkwork-generations",
            "sdkwork-memory",
        ] {
            assert!(
                workspaces.contains(&required),
                "mounted capability registry must include {required}"
            );
        }
        for (workspace, merge_marker) in [
            ("sdkwork-invoice", "merge_federated_invoice_app_router"),
            ("sdkwork-order", "merge_federated_commerce_app_routers"),
            ("sdkwork-account", "merge_federated_commerce_app_routers"),
            ("sdkwork-community", "merge_federated_community_app_router"),
            ("sdkwork-agents", "merge_federated_agents_app_router"),
            ("sdkwork-drive", "merge_federated_drive_app_router"),
            ("sdkwork-assets", "merge_federated_assets_app_router"),
            ("sdkwork-skills", "merge_federated_skills_app_router"),
            (
                "sdkwork-generations",
                "merge_federated_generations_app_router",
            ),
            ("sdkwork-memory", "merge_federated_memory_app_router"),
        ] {
            assert!(
                MOUNTED_APP_CAPABILITIES
                    .iter()
                    .any(|capability| capability.workspace == workspace),
                "registry must include {workspace}"
            );
            assert!(
                routes_source.contains(merge_marker),
                "routes.rs must merge {workspace} through {merge_marker}"
            );
        }
        assert!(
            MOUNTED_APP_CAPABILITIES
                .iter()
                .any(|capability| capability.workspace == "sdkwork-iam"),
            "registry must include sdkwork-iam for assembly-wired IAM app surface"
        );
    }

    #[test]
    fn composed_manifest_inherits_capability_public_routes() {
        let manifest = cloud_router_app_composed_route_manifest();
        for (method, path) in [
            ("GET", "/app/v3/api/memberships/package_groups"),
            ("GET", "/app/v3/api/memberships/plans"),
            ("GET", "/app/v3/api/memberships/benefits"),
            ("GET", "/app/v3/api/ai/model_vendors"),
            ("GET", "/app/v3/api/ai/models"),
            ("GET", "/app/v3/api/ai/model_rankings"),
            ("GET", "/app/v3/api/promotions/offers"),
            ("GET", "/app/v3/api/promotions/offers/demo-offer"),
            ("GET", "/app/v3/api/recharges/packages"),
            ("GET", "/app/v3/api/recharges/plans"),
            ("GET", "/app/v3/api/recharges/settings"),
            // The PSP callback is the only trigger that settles a paid recharge
            // and credits the Token Bank account. If the federated order manifest
            // (or its public auth) were dropped from this composition, the PSP
            // would get a 401/404 and a paid order would never be fulfilled.
            (
                "POST",
                "/app/v3/api/orders/payments/webhooks/wechat_pay",
            ),
            ("POST", "/app/v3/api/oauth/device_authorizations"),
            ("GET", "/app/v3/api/oauth/device_authorizations/demo-device"),
            (
                "POST",
                "/app/v3/api/oauth/device_authorizations/demo-device/session_exchanges",
            ),
            ("GET", "/app/v3/api/oauth/wechat/payment/callback"),
            ("GET", "/app/v3/api/iam/invite/policy"),
            ("POST", "/app/v3/api/iam/invites/validate"),
            ("GET", "/app/v3/api/system/site/runtime"),
        ] {
            let route = manifest
                .match_route(method, path)
                .unwrap_or_else(|| panic!("{method} {path} must be registered"));
            assert!(
                is_anonymous_reachable(&route.auth),
                "{method} {path} must inherit public (or anonymous-capable) auth from its \
                 capability or host manifest, found {:?}",
                route.auth
            );
        }
    }

    /// Whether a route is reachable without a user token.
    ///
    /// A capability may declare a public browsing route as `Public` or as
    /// `DualTokenOrAnonymous` when the response is personalized for a signed-in
    /// caller. Both must never reject an anonymous visitor, which is what this
    /// guard protects (a federated capability's declaration being dropped or
    /// tightened by composition).
    fn is_anonymous_reachable(auth: &RouteAuth) -> bool {
        matches!(
            auth,
            RouteAuth::Public
                | RouteAuth::DualTokenOrAnonymous
                | RouteAuth::CredentialEntryBootstrap
        )
    }

    #[test]
    fn host_only_manifest_omits_dependency_auth_profiles() {
        let host_only = crate::http_route_manifest::http_route_manifest();
        assert!(
            host_only
                .match_route("GET", "/app/v3/api/system/iam/runtime")
                .is_none(),
            "host-only manifest must not silently inherit IAM dependency routes"
        );
    }

    #[test]
    fn composed_manifest_inherits_iam_credential_entry_routes() {
        let manifest = cloud_router_app_composed_route_manifest();
        for (method, path) in [
            ("GET", "/app/v3/api/system/iam/runtime"),
            ("GET", "/app/v3/api/system/iam/verification_policy"),
            ("GET", "/app/v3/api/system/iam/account_binding_policy"),
            ("POST", "/app/v3/api/auth/sessions"),
            ("POST", "/app/v3/api/auth/registrations"),
            ("POST", "/app/v3/api/oauth/sessions"),
        ] {
            let route = manifest
                .match_route(method, path)
                .unwrap_or_else(|| panic!("{method} {path} must be registered"));
            assert_eq!(
                RouteAuth::CredentialEntryBootstrap,
                route.auth,
                "{method} {path} must inherit credential-entry auth from the IAM assembly manifest"
            );
        }
    }

    #[test]
    fn composed_manifest_includes_account_commerce_routes() {
        let manifest = cloud_router_app_composed_route_manifest();
        for (method, path) in [
            ("GET", "/app/v3/api/wallet/portfolio"),
            ("GET", "/app/v3/api/wallet/ledger_entries"),
            ("GET", "/app/v3/api/token_bank/holds"),
            ("GET", "/app/v3/api/token_bank/account"),
            ("GET", "/app/v3/api/billing/history"),
        ] {
            let route = manifest
                .match_route(method, path)
                .unwrap_or_else(|| panic!("{method} {path} must be registered"));
            assert_eq!(
                RouteAuth::DualToken,
                route.auth,
                "{method} {path} must inherit dual-token auth from the account assembly manifest"
            );
        }
    }

    #[test]
    fn composed_manifest_includes_agents_drive_assets_and_skills_routes() {
        let manifest = cloud_router_app_composed_route_manifest();
        let agents = manifest
            .match_route("GET", "/app/v3/api/ai/agents")
            .expect("agents app-api route must be registered");
        assert_eq!(RouteAuth::DualToken, agents.auth);
        let drive = manifest
            .match_route("GET", "/app/v3/api/drive/spaces")
            .expect("drive app-api route must be registered");
        assert_eq!(RouteAuth::DualToken, drive.auth);
        let assets = manifest
            .match_route("GET", "/app/v3/api/assets")
            .expect("assets app-api route must be registered");
        assert_eq!(RouteAuth::DualToken, assets.auth);
        let skills = manifest
            .match_route("GET", "/app/v3/api/skill_categories")
            .expect("skills app-api route must be registered");
        assert_eq!(RouteAuth::DualToken, skills.auth);
        let generations = manifest
            .match_route("GET", "/app/v3/api/generations")
            .expect("generations app-api route must be registered");
        assert_eq!(RouteAuth::DualToken, generations.auth);
        let memory = manifest
            .match_route("GET", "/app/v3/api/memory/spaces")
            .expect("memory app-api route must be registered");
        assert_eq!(RouteAuth::DualToken, memory.auth);
    }

    #[test]
    fn cloud_assembly_manifest_excludes_external_dependencies() {
        let manifest = super::cloud_router_app_composed_route_manifest_for_platform_gateway();
        assert!(
            manifest
                .match_route("GET", "/app/v3/api/system/iam/runtime")
                .is_none(),
            "cloud assembly manifest must not advertise external IAM app routes"
        );
        assert!(
            manifest
                .match_route("GET", "/app/v3/api/memberships/package_groups")
                .is_none(),
            "cloud assembly manifest must not advertise external membership app routes"
        );
        assert!(
            manifest
                .match_route("GET", "/app/v3/api/ai/model_vendors")
                .is_some(),
            "cloud assembly manifest must keep in-process models routes"
        );
    }

    #[test]
    fn platform_gateway_manifest_includes_federated_memory_routes() {
        // Regression: the cloud assembly merges the Memory app router in-process
        // and starts its background plane, but the composed manifest omitted
        // `sdkwork-memory`. The platform gateway's Web Framework therefore
        // answered 404 `route-not-in-manifest` for `GET /app/v3/api/memory/spaces`
        // and the console Memory space list failed against production.
        let manifest = super::cloud_router_app_composed_route_manifest_for_platform_gateway();
        for (method, path) in [
            ("GET", "/app/v3/api/memory/spaces"),
            ("POST", "/app/v3/api/memory/spaces"),
            ("GET", "/app/v3/api/memory/memories"),
            ("GET", "/app/v3/api/memory/learning_settings"),
        ] {
            let route = manifest.match_route(method, path).unwrap_or_else(|| {
                panic!("{method} {path} must be registered by the federated memory mount")
            });
            assert_eq!(
                RouteAuth::DualToken,
                route.auth,
                "{method} {path} must inherit dual-token auth from the memory app manifest"
            );
        }
    }

    #[test]
    fn prepared_manifest_validates_without_double_merge() {
        let prefixes = vec!["/healthz".to_owned(), "/readyz".to_owned()];
        let manifest = cloud_router_app_prepared_route_manifest(
            cloud_router_app_http_route_manifest(),
            &prefixes,
            true,
        );
        let route = manifest
            .match_route("GET", "/app/v3/api/system/iam/runtime")
            .expect("IAM runtime must stay registered in prepared manifest");
        assert_eq!(RouteAuth::CredentialEntryBootstrap, route.auth);
    }

    #[test]
    fn composed_manifest_keeps_host_protected_routes() {
        let manifest = cloud_router_app_composed_route_manifest();
        let route = manifest
            .match_route("GET", "/app/v3/api/notification/notifications")
            .expect("host route must be registered");
        assert_eq!(RouteAuth::DualToken, route.auth);
    }
}
