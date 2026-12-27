//! Host-neutral API composition for sdkwork-cloudrouter.

mod iam;

use std::{collections::BTreeMap, collections::BTreeSet, sync::Arc};

use anyhow::Context;
use axum::{
    body::Body,
    extract::State,
    http::{Method, Request, StatusCode},
    response::{IntoResponse, Response},
    Router,
};
use sdkwork_account_repository_sqlx::PostgresCommerceAccountStore;
use sdkwork_cloudrouter_http::{
    open_api_capability_for_request_with_headers, remove_internal_trusted_subject_headers,
    OpenApiCapability,
};
use sdkwork_cloudrouter_security::INTERNAL_GATEWAY_ROUTE_PREFIX;
use sdkwork_web_bootstrap::{
    ApiAssemblyContribution, CompositeReadinessCheck, ReadinessCheck, ReadinessFuture, WebModule,
};
use sdkwork_web_contract::{
    build_openapi_document, enrich_owned_openapi_document, merge_openapi_documents,
    normalize_route_path, route_inventory_from_routes, HttpMethod, HttpRoute,
};
use sdkwork_web_core::HttpRouteManifest;
use serde_json::{Map, Value};
use tower::ServiceExt;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct ApiAssemblyContext {
    include_dependency_apis: bool,
}

impl ApiAssemblyContext {
    pub const fn cloud_gateway() -> Self {
        Self {
            include_dependency_apis: false,
        }
    }

    const fn includes_dependency_apis(self) -> bool {
        self.include_dependency_apis
    }
}

impl Default for ApiAssemblyContext {
    fn default() -> Self {
        Self {
            include_dependency_apis: true,
        }
    }
}

pub type ApiAssembly = ApiAssemblyContribution;

pub type ApiAssemblyError = anyhow::Error;

#[derive(Clone)]
struct ApplicationRouters {
    context: ApiAssemblyContext,
    upstreams: sdkwork_cloudrouter_edge_runtime::EdgeInProcessUpstreams,
    app_manifest: HttpRouteManifest,
    backend_manifest: HttpRouteManifest,
    open_manifest: HttpRouteManifest,
    feeds_open: Option<crate::feeds_open_runtime::FederatedFeedsOpenSurface>,
    open: OpenApiRouters,
    /// Account-domain wallet store used to provision the standard owner
    /// accounts (cash/points/token bank) right after a successful IAM
    /// registration in the standalone profile. `None` in cloud-gateway mode,
    /// where IAM is an external dependency.
    account_provisioner: Option<Arc<PostgresCommerceAccountStore>>,
}

#[derive(Clone)]
struct OpenApiRouters {
    by_capability: BTreeMap<OpenApiCapability, Router>,
}

impl OpenApiRouters {
    /// Builds the capability registry and fails closed unless every declared
    /// capability family has exactly one mounted router.
    fn try_new(
        entries: impl IntoIterator<Item = (OpenApiCapability, Router)>,
    ) -> Result<Self, ApiAssemblyError> {
        let mut by_capability = BTreeMap::new();
        for (capability, router) in entries {
            if by_capability.insert(capability, router).is_some() {
                anyhow::bail!(
                    "duplicate OpenAPI capability router registered for {capability:?}"
                );
            }
        }
        let missing: Vec<OpenApiCapability> = OpenApiCapability::ALL
            .into_iter()
            .filter(|capability| !by_capability.contains_key(capability))
            .collect();
        if !missing.is_empty() {
            anyhow::bail!(
                "OpenAPI capability routers missing for {missing:?}; every family in OpenApiCapability::ALL must be mounted"
            );
        }
        Ok(Self { by_capability })
    }

    fn for_capability(&self, capability: OpenApiCapability) -> Option<Router> {
        self.by_capability.get(&capability).cloned()
    }
}

#[derive(Clone)]
struct RouterReadinessCheck {
    owner: &'static str,
    router: Router,
}

impl RouterReadinessCheck {
    fn new(owner: &'static str, router: Router) -> Self {
        Self { owner, router }
    }
}

impl ReadinessCheck for RouterReadinessCheck {
    fn check(&self) -> ReadinessFuture<'_> {
        let owner = self.owner;
        let router = self.router.clone();
        Box::pin(async move {
            let request = Request::builder()
                .uri("/readyz")
                .body(Body::empty())
                .map_err(|error| format!("{owner} readiness request build failed: {error}"))?;
            let response = match router.oneshot(request).await {
                Ok(response) => response,
                Err(error) => match error {},
            };
            if response.status() == StatusCode::OK {
                Ok(())
            } else {
                Err(format!(
                    "{owner} readiness returned HTTP {}",
                    response.status()
                ))
            }
        })
    }
}

pub async fn assemble_api_router(
    context: ApiAssemblyContext,
) -> Result<ApiAssembly, ApiAssemblyError> {
    assemble_api_router_with_iam_audiences(context, None).await
}

pub async fn assemble_api_router_with_iam_audiences(
    context: ApiAssemblyContext,
    iam_allowed_audiences: Option<&[String]>,
) -> Result<ApiAssembly, ApiAssemblyError> {
    // Fail closed on a non-PostgreSQL server engine BEFORE any dependency
    // domain bootstraps its own database: the models host builds a pool and
    // migrates straight from the shared environment, so it must never observe
    // a `sqlite:` URL the Cloud Router guard is about to reject.
    let upstreams =
        sdkwork_cloudrouter_edge_runtime::runtime::all_in_one_in_process_upstreams_from_env_with_iam_audiences(
            iam_allowed_audiences,
        )
        .await?;
    sdkwork_api_models_assembly::bootstrap_database_from_env()
        .await
        .map_err(anyhow::Error::msg)?;
    let (upstreams, account_provisioner, feeds_open) = if context.includes_dependency_apis() {
        let iam_router = iam::wire_iam_app_router().await?;
        let provisioner = resolve_account_provisioner().await?;
        let feeds_open = crate::feeds_open_runtime::wire_federated_feeds_open_router(true)
            .await
            .map_err(anyhow::Error::msg)?;
        (
            upstreams.with_dependency_api_router(iam_router),
            Some(provisioner),
            feeds_open,
        )
    } else {
        (upstreams, None, None)
    };
    assemble_api_router_with_in_process_upstreams(
        context,
        upstreams,
        account_provisioner,
        feeds_open,
    )
}

/// Bootstraps the account-domain service host and returns its PostgreSQL
/// store for registration-time wallet provisioning.
///
/// The wallet tables (`acct_*`) live in the account domain; bootstrapping the
/// account host runs that domain's schema lifecycle in the shared workspace
/// database. The store is idempotent, so reusing it for later provisioning
/// calls is safe.
async fn resolve_account_provisioner() -> Result<Arc<PostgresCommerceAccountStore>, ApiAssemblyError>
{
    let pool = sdkwork_account_service_host::AccountServiceHost::from_env()
        .await
        .map_err(anyhow::Error::msg)?
        .database_pool()
        .as_postgres()
        .cloned()
        .ok_or_else(|| {
            anyhow::Error::msg("standalone API assembly requires a PostgreSQL account pool")
        })?;
    Ok(Arc::new(PostgresCommerceAccountStore::new(pool)))
}

fn assemble_api_router_with_in_process_upstreams(
    context: ApiAssemblyContext,
    upstreams: sdkwork_cloudrouter_edge_runtime::EdgeInProcessUpstreams,
    account_provisioner: Option<Arc<PostgresCommerceAccountStore>>,
    feeds_open: Option<crate::feeds_open_runtime::FederatedFeedsOpenSurface>,
) -> Result<ApiAssembly, ApiAssemblyError> {
    // The app router includes dependency-owned assemblies (commerce,
    // promotion, membership, and others). Bind the same composed manifest at
    // the application assembly boundary so the outer Web Framework sees the
    // dependency routes and their declared auth profiles too. In platform
    // cloud gateway mode the gateway wires the account/community/invoice
    // app surfaces as separate contributions, so their manifests are excluded
    // here (API_ASSEMBLY_SPEC §6.1) — the composed surface keeps only the
    // capabilities the platform gateway does not mount itself. The backend
    // surface follows the same rule with its own scoped composition: the
    // models-catalog and partner backend routers are still dispatched here,
    // so their routes must stay in the bound manifest or the Web Framework
    // rejects live routes with 404 route-not-in-manifest.
    let app_manifest = if context.includes_dependency_apis() {
        sdkwork_routes_cloudrouter_app_api::cloud_router_app_composed_route_manifest()
    } else {
        sdkwork_routes_cloudrouter_app_api::cloud_router_app_composed_route_manifest_for_platform_gateway()
    };
    let backend_manifest = if context.includes_dependency_apis() {
        sdkwork_routes_cloudrouter_backend_api::cloud_router_backend_composed_route_manifest()
    } else {
        // The cloud assembly still dispatches the models-catalog and partner
        // backend routers itself; binding the bare host manifest here makes the
        // Web Framework answer 404 route-not-in-manifest for those live routes
        // (notably POST /backend/v3/api/ai/models/sync, used to initialize an
        // empty model catalog). Gateway-owned capabilities stay excluded so
        // their separate contributions do not collide during composition.
        sdkwork_routes_cloudrouter_backend_api::cloud_router_backend_composed_route_manifest_for_platform_gateway()
    };
    let open_manifest = crate::generated_open_http_route_manifest::http_route_manifest();
    validate_no_route_collisions(&[
        ("sdkwork-cloudrouter-app-api", &app_manifest),
        ("sdkwork-cloudrouter-backend-api", &backend_manifest),
        ("sdkwork-cloudrouter-open-api", &open_manifest),
    ])?;

    let mut app_openapi = parse_openapi(
        "sdkwork-cloudrouter-app-api",
        include_str!("../../../apis/app-api/cloudrouter/cloudrouter-app-api.openapi.json"),
    )?;
    augment_openapi_with_missing_routes(&mut app_openapi, app_manifest.routes())?;
    let mut backend_openapi = parse_openapi(
        "sdkwork-cloudrouter-backend-api",
        include_str!("../../../apis/backend-api/cloudrouter/cloudrouter-backend-api.openapi.json"),
    )?;
    augment_openapi_with_missing_routes(&mut backend_openapi, backend_manifest.routes())?;
    if !context.includes_dependency_apis() {
        // The platform gateway mounts every separately-mounted capability as its own module
        // contribution, so this contribution advertises only the routes its dispatcher manifest
        // owns. The refreshed documents still describe the full standalone surface, therefore the
        // published documents must be pruned to the bound manifest or composition rejects the
        // contribution for advertising routes it does not dispatch.
        prune_openapi_to_manifest_routes(
            "sdkwork-cloudrouter-app-api",
            &mut app_openapi,
            app_manifest.routes(),
        )?;
        prune_openapi_to_manifest_routes(
            "sdkwork-cloudrouter-backend-api",
            &mut backend_openapi,
            backend_manifest.routes(),
        )?;
    }
    let open_openapi = parse_openapi(
        "sdkwork-cloudrouter-open-api",
        include_str!("../../../apis/open-api/cloudrouter/cloudrouter-open-api.openapi.json"),
    )?;
    let mut openapi = merge_openapi_documents(
        "SDKWork Cloud Router API",
        [
            ("sdkwork-cloudrouter-app-api", &app_openapi),
            ("sdkwork-cloudrouter-backend-api", &backend_openapi),
            ("sdkwork-cloudrouter-open-api", &open_openapi),
        ],
    )?;
    if let Some(feeds_open) = feeds_open.as_ref() {
        augment_openapi_with_missing_routes(&mut openapi, feeds_open.manifest.routes())?;
    }

    // The API/SDK reference documents are published as public contract assets by
    // the host (`ComposedApiAssembly::into_hosted`), not as API routes: a
    // reference document must stay readable without credentials, and the
    // platform gateway route registry only accepts routes owned by a declared
    // dependency API surface (`/openapi/schema-tabs.json` and the aggregate
    // `/payments`, `/paas`, and `/cloud` documents are owned by no surface).
    // The served handlers and these documents share one authority per file, so a
    // published document can never drift from the HTTP response.
    let reference_documents: Vec<(&'static str, Arc<Value>)> = vec![
        (
            sdkwork_cloudrouter_http::OPENAPI_SCHEMA_TABS_PATH,
            Arc::new(
                sdkwork_cloudrouter_http::openapi_schema_tabs_document(None).map_err(|error| {
                    anyhow::Error::msg(format!(
                        "CloudRouter OpenAPI schema tabs manifest serialization failed: {error}"
                    ))
                })?,
            ),
        ),
        (
            sdkwork_cloudrouter_http::PAYMENT_AGGREGATE_OPENAPI_PATH,
            parse_reference_document(
                "payment aggregate OpenAPI",
                sdkwork_cloudrouter_http::PAYMENT_AGGREGATE_OPENAPI_DOCUMENT_JSON,
            )?,
        ),
        (
            sdkwork_cloudrouter_http::PAAS_OPENAPI_PATH,
            parse_reference_document(
                "PaaS OpenAPI",
                sdkwork_cloudrouter_http::PAAS_OPENAPI_DOCUMENT_JSON,
            )?,
        ),
        (
            sdkwork_cloudrouter_http::CLOUD_SERVICES_OPENAPI_PATH,
            parse_reference_document(
                "cloud services OpenAPI",
                sdkwork_cloudrouter_http::CLOUD_SERVICES_OPENAPI_DOCUMENT_JSON,
            )?,
        ),
        (
            sdkwork_cloudrouter_http::APP_OPENAPI_PATH,
            Arc::new(app_openapi),
        ),
        (
            sdkwork_cloudrouter_http::BACKEND_OPENAPI_PATH,
            Arc::new(backend_openapi),
        ),
    ];

    let readiness_checks: Vec<Arc<dyn ReadinessCheck>> = vec![
        Arc::new(RouterReadinessCheck::new(
            "cloudrouter-open-api",
            upstreams.gateway_router(),
        )) as Arc<dyn ReadinessCheck>,
        Arc::new(RouterReadinessCheck::new(
            "cloudrouter-app-api",
            upstreams.app_router(),
        )),
        Arc::new(RouterReadinessCheck::new(
            "cloudrouter-backend-api",
            upstreams.backend_router(),
        )),
    ];
    let mut readiness_checks = readiness_checks;
    if let Some(feeds_open) = feeds_open.as_ref() {
        readiness_checks.push(Arc::new(RouterReadinessCheck::new(
            "sdkwork-feeds-open-api",
            feeds_open.router.clone(),
        )));
    }
    let readiness_check = Arc::new(CompositeReadinessCheck::new(readiness_checks));
    let open_runtime = upstreams.gateway_router();
    let routers = ApplicationRouters {
        context,
        upstreams,
        app_manifest: app_manifest.clone(),
        backend_manifest: backend_manifest.clone(),
        open_manifest: open_manifest.clone(),
        feeds_open: feeds_open.clone(),
        open: OpenApiRouters::try_new([
            (
                OpenApiCapability::Agent,
                sdkwork_routes_agent_open_api::gateway_mount(open_runtime.clone()),
            ),
            (
                OpenApiCapability::Audio,
                sdkwork_routes_audio_open_api::gateway_mount(open_runtime.clone()),
            ),
            (
                OpenApiCapability::Drive,
                sdkwork_routes_cloudrouter_drive_open_api::gateway_mount(open_runtime.clone()),
            ),
            (
                OpenApiCapability::Iaas,
                sdkwork_routes_iaas_open_api::gateway_mount(open_runtime.clone()),
            ),
            (
                OpenApiCapability::Image,
                sdkwork_routes_image_open_api::gateway_mount(open_runtime.clone()),
            ),
            (
                OpenApiCapability::Knowledgebase,
                sdkwork_routes_cloudrouter_knowledgebase_open_api::gateway_mount(
                    open_runtime.clone(),
                ),
            ),
            (
                OpenApiCapability::Llm,
                sdkwork_routes_cloudrouter_llm_open_api::gateway_mount(open_runtime.clone()),
            ),
            (
                OpenApiCapability::Memory,
                sdkwork_routes_cloudrouter_memory_open_api::gateway_mount(open_runtime.clone()),
            ),
            (
                OpenApiCapability::Paas,
                sdkwork_routes_paas_open_api::gateway_mount(open_runtime.clone()),
            ),
            (
                OpenApiCapability::Payment,
                sdkwork_routes_payment_open_api::gateway_mount(open_runtime.clone()),
            ),
            (
                OpenApiCapability::Video,
                sdkwork_routes_video_open_api::gateway_mount(open_runtime),
            ),
        ])?,
        account_provisioner,
    };
    let router = Router::new()
        // Surface dispatcher is mounted as an explicit catch-all route, not as
        // a fallback: `ComposedApiAssembly::into_hosted` installs the web
        // framework contract fallback (manifest-known -> 501, unknown -> 404),
        // which would otherwise shadow a fallback-based dispatcher and turn
        // every app/backend/open-api request into a contract error.
        .route("/{*path}", axum::routing::any(dispatch_application_request))
        .with_state(routers);
    let mut routes = Vec::new();
    routes.extend_from_slice(app_manifest.routes());
    routes.extend_from_slice(backend_manifest.routes());
    routes.extend_from_slice(open_manifest.routes());
    if let Some(feeds_open) = feeds_open.as_ref() {
        routes.extend_from_slice(feeds_open.manifest.routes());
    }
    let route_manifest = HttpRouteManifest::from_owned_routes(routes);
    let permission_catalog = permission_catalog(route_manifest.routes());

    let mut contribution = ApiAssemblyContribution::try_new(
        "sdkwork-cloudrouter",
        router,
        route_manifest,
        openapi,
        permission_catalog,
        vec![
            sdkwork_routes_cloudrouter_app_api::cloud_router_app_domain_context_injector(),
            sdkwork_routes_cloudrouter_backend_api::cloud_router_backend_domain_context_injector(),
        ],
        readiness_check,
    )
    .map_err(anyhow::Error::msg)?;
    for (path, document) in reference_documents {
        contribution = contribution.with_public_document(path, document);
    }
    Ok(contribution)
}

fn prune_openapi_to_manifest_routes(
    owner: &str,
    document: &mut Value,
    routes: &[HttpRoute],
) -> Result<(), ApiAssemblyError> {
    let allowed: BTreeSet<(String, String)> = routes
        .iter()
        .map(|route| {
            (
                normalize_route_path(route.path),
                http_method_name(route.method).to_owned(),
            )
        })
        .collect();
    let Some(paths) = document.get_mut("paths").and_then(Value::as_object_mut) else {
        return Err(anyhow::anyhow!(
            "{owner} OpenAPI document has no paths object"
        ));
    };
    paths.retain(|path, item| {
        let normalized = normalize_route_path(path);
        let Some(operations) = item.as_object_mut() else {
            return true;
        };
        operations.retain(|method, _| {
            let method = method.to_ascii_uppercase();
            !matches!(
                method.as_str(),
                "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS" | "TRACE"
            ) || allowed.contains(&(normalized.clone(), method))
        });
        !operations.is_empty()
    });
    Ok(())
}

fn http_method_name(method: HttpMethod) -> &'static str {
    match method {
        HttpMethod::Delete => "DELETE",
        HttpMethod::Get => "GET",
        HttpMethod::Patch => "PATCH",
        HttpMethod::Post => "POST",
        HttpMethod::Put => "PUT",
    }
}

fn parse_reference_document(owner: &str, source: &str) -> Result<Arc<Value>, ApiAssemblyError> {
    let document = serde_json::from_str(source)
        .with_context(|| format!("invalid embedded {owner} reference document"))?;
    Ok(Arc::new(document))
}

fn parse_openapi(owner: &str, source: &str) -> Result<Value, ApiAssemblyError> {
    let mut document: Value = serde_json::from_str(source)
        .with_context(|| format!("invalid {owner} OpenAPI authority"))?;
    normalize_openapi_for_composition(owner, &mut document)?;
    Ok(document)
}

/// The Cloud Router app and backend routers mount dependency-owned routes into
/// their executable surface manifests. The authored Cloud Router OpenAPI
/// authorities intentionally contain only host-owned operations, so add
/// framework-built operations for mounted routes that are absent from those
/// authorities before the assembly contribution validates route/OpenAPI parity.
fn augment_openapi_with_missing_routes(
    document: &mut Value,
    routes: &[HttpRoute],
) -> Result<(), ApiAssemblyError> {
    let paths = document
        .get_mut("paths")
        .and_then(Value::as_object_mut)
        .context("Cloud Router OpenAPI authority paths must be an object")?;
    let missing_routes = routes
        .iter()
        .filter(|route| {
            let method = match route.method {
                sdkwork_web_contract::HttpMethod::Get => "get",
                sdkwork_web_contract::HttpMethod::Post => "post",
                sdkwork_web_contract::HttpMethod::Put => "put",
                sdkwork_web_contract::HttpMethod::Patch => "patch",
                sdkwork_web_contract::HttpMethod::Delete => "delete",
            };
            paths
                .get(route.path)
                .and_then(Value::as_object)
                .and_then(|path_item| path_item.get(method))
                .is_none()
        })
        .cloned()
        .collect::<Vec<_>>();
    if missing_routes.is_empty() {
        return Ok(());
    }

    let generated =
        build_openapi_document("SDKWork Cloud Router mounted app routes", &missing_routes);
    let generated_paths = generated
        .get("paths")
        .and_then(Value::as_object)
        .context("generated mounted app OpenAPI paths must be an object")?;
    for (path, path_item) in generated_paths {
        let target = paths
            .entry(path.clone())
            .or_insert_with(|| Value::Object(Map::new()));
        let target = target
            .as_object_mut()
            .with_context(|| format!("Cloud Router app OpenAPI path {path} must be an object"))?;
        let source = path_item.as_object().with_context(|| {
            format!("generated mounted app OpenAPI path {path} must be an object")
        })?;
        for (method, operation) in source {
            target
                .entry(method.clone())
                .or_insert_with(|| operation.clone());
        }
    }
    Ok(())
}

fn normalize_openapi_for_composition(
    owner: &str,
    document: &mut Value,
) -> Result<(), ApiAssemblyError> {
    normalize_nullable_schemas(owner, document)?;
    let root = document
        .as_object_mut()
        .with_context(|| format!("{owner} OpenAPI authority root must be an object"))?;
    root.insert("openapi".to_owned(), Value::String("3.1.2".to_owned()));
    root.insert(
        "jsonSchemaDialect".to_owned(),
        Value::String("https://json-schema.org/draft/2020-12/schema".to_owned()),
    );
    for field in ["x-api-prefix", "x-sdk-client", "x-sdk-family"] {
        root.remove(field);
    }

    let info = root
        .get_mut("info")
        .and_then(Value::as_object_mut)
        .with_context(|| format!("{owner} OpenAPI authority info must be an object"))?;
    info.insert(
        "version".to_owned(),
        Value::String(env!("CARGO_PKG_VERSION").to_owned()),
    );
    info.insert(
        "description".to_owned(),
        Value::String("SDKWork Cloud Router API assembly.".to_owned()),
    );
    Ok(())
}

fn normalize_nullable_schemas(owner: &str, value: &mut Value) -> Result<(), ApiAssemblyError> {
    match value {
        Value::Object(object) => {
            for child in object.values_mut() {
                normalize_nullable_schemas(owner, child)?;
            }
            let Some(nullable) = object.remove("nullable") else {
                return Ok(());
            };
            let Value::Bool(nullable) = nullable else {
                object.insert("nullable".to_owned(), nullable);
                return Ok(());
            };
            if !nullable {
                return Ok(());
            }
            if !object.contains_key("type")
                && (object.contains_key("allOf")
                    || object.contains_key("oneOf")
                    || object.contains_key("anyOf"))
            {
                // A composition schema (typically `allOf: [$ref]`) carries its
                // type inside the referenced variants, so there is no `type`
                // to widen with `null`. Wrap the composition as-is instead of
                // rejecting the document: `anyOf: [<composition>, {type: null}]`
                // is the OpenAPI 3.1 form of a nullable composed schema.
                let description = object.remove("description");
                let composition = std::mem::replace(object, Map::new());
                object.insert(
                    "anyOf".to_owned(),
                    Value::Array(vec![
                        Value::Object(composition),
                        serde_json::json!({ "type": "null" }),
                    ]),
                );
                if let Some(description) = description {
                    object.insert("description".to_owned(), description);
                }
                return Ok(());
            }
            add_null_schema_type(owner, object)?;
            if let Some(variants) = object.get_mut("enum").and_then(Value::as_array_mut) {
                if !variants.iter().any(Value::is_null) {
                    variants.push(Value::Null);
                }
            }
        }
        Value::Array(values) => {
            for child in values {
                normalize_nullable_schemas(owner, child)?;
            }
        }
        _ => {}
    }
    Ok(())
}

fn add_null_schema_type(
    owner: &str,
    schema: &mut Map<String, Value>,
) -> Result<(), ApiAssemblyError> {
    let schema_type = schema.get_mut("type").with_context(|| {
        format!("{owner} OpenAPI nullable schema must declare a type before composition")
    })?;
    match schema_type {
        Value::String(current) if current != "null" => {
            *schema_type = Value::Array(vec![
                Value::String(current.clone()),
                Value::String("null".to_owned()),
            ]);
        }
        Value::String(_) => {}
        Value::Array(types) => {
            if !types.iter().any(|value| value.as_str() == Some("null")) {
                types.push(Value::String("null".to_owned()));
            }
        }
        _ => anyhow::bail!("{owner} OpenAPI schema type must be a string or string array"),
    }
    Ok(())
}

fn validate_no_route_collisions(
    manifests: &[(&'static str, &HttpRouteManifest)],
) -> Result<(), ApiAssemblyError> {
    let mut routes = BTreeMap::<(String, String, String), (&str, String)>::new();
    for (owner, manifest) in manifests {
        for route in route_inventory_from_routes(manifest.routes()) {
            let identity = (
                route.surface.clone(),
                route.method.clone(),
                route.normalized_path.clone(),
            );
            if let Some((existing_owner, existing_operation)) =
                routes.insert(identity.clone(), (owner, route.operation_id.clone()))
            {
                anyhow::bail!(
                    "route collision for {} {} {}: {} ({}) conflicts with {} ({})",
                    identity.0,
                    identity.1,
                    identity.2,
                    existing_owner,
                    existing_operation,
                    owner,
                    route.operation_id
                );
            }
        }
    }
    Ok(())
}

fn permission_catalog(routes: &[HttpRoute]) -> Vec<&'static str> {
    let mut permissions = std::collections::BTreeSet::new();
    for route in routes {
        if let Some(permission) = route.required_permission {
            permissions.insert(permission);
        }
        if let Some(alternates) = route.alternate_permissions {
            permissions.extend(alternates.iter().copied());
        }
    }
    permissions.into_iter().collect()
}

async fn dispatch_application_request(
    State(routers): State<ApplicationRouters>,
    mut request: Request<Body>,
) -> Response {
    let method = request.method().clone();
    let path = request.uri().path().to_owned();
    let is_registration = method == Method::POST && path == REGISTRATION_APP_PATH;
    let router = if path == INTERNAL_GATEWAY_ROUTE_PREFIX
        || path.starts_with(&format!("{INTERNAL_GATEWAY_ROUTE_PREFIX}/"))
    {
        // The agents turn executor and other in-process callers reach the
        // invocation pipeline through the signed internal gateway channel
        // (`/internal/v3/gateway/*`); the pipeline verifies the HMAC signature
        // and replay nonce itself, so surface routing must forward it
        // directly to the gateway router.
        Some(routers.upstreams.gateway_router())
    } else if is_backend_path(&path) {
        (routers.context.includes_dependency_apis()
            || routers
                .backend_manifest
                .match_route(method.as_str(), path.as_str())
                .is_some())
        .then(|| routers.upstreams.backend_router())
    } else if is_feeds_path(&path) {
        routers
            .feeds_open
            .as_ref()
            .map(|surface| surface.router.clone())
    } else if is_app_path(&path) {
        (routers.context.includes_dependency_apis()
            || routers
                .app_manifest
                .match_route(method.as_str(), path.as_str())
                .is_some())
        .then(|| routers.upstreams.router_for_path(path.as_str()))
        .flatten()
    } else if routers.context.includes_dependency_apis()
        || routers
            .open_manifest
            .match_route(method.as_str(), path.as_str())
            .is_some()
        || sdkwork_cloudrouter_http::official_open_api_paths::is_official_root_open_api_path(
            path.as_str(),
        )
    {
        open_api_capability_for_request_with_headers(
            &method,
            path.as_str(),
            request.headers(),
        )
        .and_then(|capability| routers.open.for_capability(capability))
    } else {
        None
    };

    let Some(router) = router else {
        return StatusCode::NOT_FOUND.into_response();
    };

    // The outer Web Framework pipeline has already authenticated the request
    // and its domain injector projected the principal into internal
    // `x-sdkwork-tenant-id`/`x-sdkwork-organization-id`/`x-sdkwork-user-id`
    // headers. The in-process upstream runs its own Web Framework pipeline,
    // whose surface classification rejects those headers as client-supplied
    // identity projection (40001). Strip them before dispatch so the upstream
    // re-authenticates from the dual tokens and re-projects its own subject.
    remove_internal_trusted_subject_headers(request.headers_mut());

    // Reset extensions before running the upstream: axum appends (rather than
    // replaces) matched path params on the request extension, so the outer
    // `/{*path}` capture would leak into the upstream match and every
    // single-capture `Path<T>` extractor would observe the wildcard plus its
    // own capture (40001 "Expected 1 but got 2"). Each surface router re-runs
    // its own Web Framework pipeline, which re-creates the request context,
    // locale, and domain projections from a clean slate.
    let (mut parts, body) = request.into_parts();
    parts.extensions = axum::http::Extensions::new();
    let request = Request::from_parts(parts, body);

    let response = match router.oneshot(request).await {
        Ok(response) => response,
        Err(error) => match error {},
    };
    if is_registration {
        provision_accounts_after_registration(&routers, response).await
    } else {
        response
    }
}

/// IAM app registration path (`POST /app/v3/api/auth/registrations`).
const REGISTRATION_APP_PATH: &str = "/app/v3/api/auth/registrations";

/// Upper bound for the registration response body the provisioner inspects.
const REGISTRATION_RESPONSE_BODY_LIMIT: usize = 1 << 20;

/// After a successful IAM registration, provision the new owner's standard
/// wallet accounts (cash, points, token bank) so the wallet exists with zero
/// initial balances immediately after signup.
///
/// Provisioning is best-effort and idempotent: a failure only degrades to the
/// lazy provision-on-read behaviour of the account read paths and never
/// alters the registration response.
async fn provision_accounts_after_registration(
    routers: &ApplicationRouters,
    response: Response,
) -> Response {
    let Some(store) = routers.account_provisioner.as_ref() else {
        return response;
    };
    if !response.status().is_success() {
        return response;
    }
    let (parts, body) = response.into_parts();
    // Provisioning is a post-success side effect and must never cost the caller
    // its registration response. Only inspect a body that can be buffered and
    // replayed whole; an unprovable or oversized one is forwarded untouched and
    // provisioning is skipped (the lazy provision-on-read path still covers it).
    if !sdkwork_web_core::body_contract::may_buffer_whole(&body, REGISTRATION_RESPONSE_BODY_LIMIT) {
        tracing::warn!(
            target = "cloudrouter.assembly.registration",
            "registration response body exceeds the provisioning budget; skipping account provisioning"
        );
        return Response::from_parts(parts, body);
    }
    let body_bytes = match axum::body::to_bytes(body, REGISTRATION_RESPONSE_BODY_LIMIT).await {
        Ok(bytes) => bytes,
        Err(error) => {
            tracing::warn!(
                target = "cloudrouter.assembly.registration",
                error = %error,
                "registration response body read failed; skipping account provisioning"
            );
            // The budget check above proved the declared size fits, so this is a
            // transport fault. Never hand the client an empty success body.
            let mut failure = Response::from_parts(
                parts,
                Body::from(
                    r#"{"type":"about:blank","title":"Bad gateway","status":502,"detail":"the registration response body could not be read"}"#,
                ),
            );
            *failure.status_mut() = axum::http::StatusCode::BAD_GATEWAY;
            failure.headers_mut().insert(
                axum::http::header::CONTENT_TYPE,
                axum::http::HeaderValue::from_static("application/problem+json"),
            );
            return failure;
        }
    };
    let Some((tenant_id, user_id)) = registration_user_subject(&body_bytes) else {
        tracing::warn!(
            target = "cloudrouter.assembly.registration",
            "registration response carried no resolvable user subject; skipping account provisioning"
        );
        return Response::from_parts(parts, Body::from(body_bytes));
    };
    if let Err(error) = store
        .provision_owner_accounts(&tenant_id, None, &user_id, None)
        .await
    {
        tracing::warn!(
            target = "cloudrouter.assembly.registration",
            tenant_id = %tenant_id,
            owner_user_id = %user_id,
            error = error.message(),
            "registration account provisioning failed; wallet will provision on first read"
        );
    }
    Response::from_parts(parts, Body::from(body_bytes))
}

/// Extracts `(tenantId, userId)` from the IAM registration response envelope
/// (`data.user.tenantId` / `data.user.id`), which both the session and the
/// login-context-challenge shapes carry.
fn registration_user_subject(body: &[u8]) -> Option<(String, String)> {
    let value: Value = serde_json::from_slice(body).ok()?;
    let user = value.get("data")?.get("user")?;
    let tenant_id = user.get("tenantId")?.as_str()?.to_owned();
    let user_id = user.get("id")?.as_str()?.to_owned();
    Some((tenant_id, user_id))
}

fn is_backend_path(path: &str) -> bool {
    path == "/backend" || path.starts_with("/backend/")
}

fn is_app_path(path: &str) -> bool {
    path == "/app" || path.starts_with("/app/")
}

fn is_feeds_path(path: &str) -> bool {
    path == "/feeds" || path.starts_with("/feeds/")
}

/// Installs this application as a Web Module with caller-supplied assembly
/// context (API_ASSEMBLY_SPEC §4.1.1).
pub async fn web_module_with_context(context: ApiAssemblyContext) -> Result<WebModule, String> {
    web_module_with_context_and_iam_audiences(context, None).await
}

/// Installs this application as a Web Module for a host that owns the
/// authoritative IAM audience allow-list (for example the platform cloud
/// gateway, which accepts many application installations in one process).
pub async fn web_module_with_context_and_iam_audiences(
    context: ApiAssemblyContext,
    iam_allowed_audiences: Option<&[String]>,
) -> Result<WebModule, String> {
    let assembly = assemble_api_router_with_iam_audiences(context, iam_allowed_audiences)
        .await
        .map_err(|error| error.to_string())?;
    // The module owns its complete OpenAPI definition: stamp the owner and the
    // per-route contract extensions here so every host publishes the same
    // document instead of each host repeating the enrichment.
    let openapi = enrich_owned_openapi_document(
        assembly.openapi,
        "sdkwork-cloudrouter",
        assembly.route_manifest.routes(),
    )
    .map_err(|error| format!("cloudrouter OpenAPI enrichment failed: {error}"))?;
    Ok(WebModule::from_contribution(ApiAssemblyContribution {
        owner: "sdkwork-cloudrouter",
        router: assembly.router,
        route_manifest: assembly.route_manifest,
        openapi,
        public_documents: assembly.public_documents,
        permission_catalog: assembly.permission_catalog,
        domain_context_injectors: assembly.domain_context_injectors,
        readiness_check: assembly.readiness_check,
    }))
}

/// Canonical Web Module definition for this application
/// (API_ASSEMBLY_SPEC §4.1.1): the complete HTTP surface — every route,
/// manifest, and OpenAPI document of this owner — as one installable module.
///
/// The default context is the standalone profile, which inlines the
/// dependency-owned IAM, Account, and Feeds Open surfaces. The platform cloud
/// gateway installs [`web_module_with_context`] with
/// [`ApiAssemblyContext::cloud_gateway`] instead.
pub async fn web_module() -> Result<WebModule, String> {
    web_module_with_context(ApiAssemblyContext::default()).await
}

#[cfg(test)]
mod tests {
    use axum::{
        body::{to_bytes, Body},
        extract::Path,
        http::{Request, StatusCode},
        routing::{get as route_get, post as route_post},
        Router,
    };
    use serde_json::json;
    use tower::ServiceExt;

    use super::{
        assemble_api_router_with_in_process_upstreams, registration_user_subject,
        ApiAssemblyContext, OpenApiCapability, OpenApiRouters, REGISTRATION_APP_PATH,
    };

    #[test]
    fn open_api_capability_registry_requires_every_family() {
        let upstream = Router::new();
        let missing = OpenApiCapability::ALL
            .into_iter()
            .skip(1)
            .map(|capability| {
                (
                    capability,
                    sdkwork_cloudrouter_http::open_api_capability_router(
                        upstream.clone(),
                        capability,
                    ),
                )
            });
        let error = match OpenApiRouters::try_new(missing) {
            Ok(_) => panic!("a registry missing a capability family must fail closed"),
            Err(error) => error,
        };
        assert!(
            error.to_string().contains("missing"),
            "registry error must name the missing-capability invariant: {error}"
        );

        let complete = OpenApiCapability::ALL.into_iter().map(|capability| {
            (
                capability,
                sdkwork_cloudrouter_http::open_api_capability_router(
                    upstream.clone(),
                    capability,
                ),
            )
        });
        let registry = OpenApiRouters::try_new(complete)
            .expect("registry with every capability family must be constructible");
        for capability in OpenApiCapability::ALL {
            assert!(
                registry.for_capability(capability).is_some(),
                "registered router missing for {capability:?}"
            );
        }
    }

    #[tokio::test]
    async fn standalone_assembly_dispatches_selected_dependency_surfaces() {
        let router = test_assembly(ApiAssemblyContext::default());

        assert_status(&router, get("/app/v3/api/openapi.json"), StatusCode::OK).await;
        assert_status(&router, get("/backend/v3/api/openapi.json"), StatusCode::OK).await;
        assert_status(&router, get("/openapi.json"), StatusCode::OK).await;
        assert_status(
            &router,
            get("/app/v3/api/system/iam/runtime"),
            StatusCode::OK,
        )
        .await;
        assert_status(
            &router,
            post("/app/v3/api/oauth/device_authorizations"),
            StatusCode::OK,
        )
        .await;
        assert_status(
            &router,
            get("/app/v3/api/memberships/package_groups"),
            StatusCode::OK,
        )
        .await;
        // Dependency-owned membership backend surface is dispatched to the
        // in-process backend router in the standalone profile
        // (API_ASSEMBLY_SPEC §6.1 same-origin dependency composition).
        assert_status(
            &router,
            get("/backend/v3/api/memberships/plans"),
            StatusCode::OK,
        )
        .await;
        assert_status(
            &router,
            get("/backend/v3/api/memberships/package_groups"),
            StatusCode::OK,
        )
        .await;
        // Dependency-owned community backend surface is dispatched to the
        // in-process backend router in the standalone profile
        // (API_ASSEMBLY_SPEC §6.1 same-origin dependency composition).
        assert_status(
            &router,
            get("/backend/v3/api/community/categories"),
            StatusCode::OK,
        )
        .await;
    }

    #[tokio::test]
    async fn cloud_assembly_exposes_only_cloudrouter_owned_routes() {
        let router = test_assembly(ApiAssemblyContext::cloud_gateway());

        assert_status(
            &router,
            get("/app/v3/api/ai/dashboard/overview"),
            StatusCode::OK,
        )
        .await;
        // Dependency-owned membership app surface is not part of the
        // Cloud Router-owned route inventory; the cloud profile does not
        // expose it (external dependency upstream serves it).
        assert_status(
            &router,
            get("/app/v3/api/memberships/package_groups"),
            StatusCode::NOT_FOUND,
        )
        .await;
        assert_status(
            &router,
            get("/app/v3/api/system/iam/runtime"),
            StatusCode::NOT_FOUND,
        )
        .await;
        // Dependency-owned membership backend surface is not part of the
        // Cloud Router-owned route inventory; the cloud profile does not
        // expose it (external dependency upstream serves it).
        assert_status(
            &router,
            get("/backend/v3/api/memberships/plans"),
            StatusCode::NOT_FOUND,
        )
        .await;
        // Dependency-owned community backend surface is likewise external in
        // the cloud profile (API_ASSEMBLY_SPEC §6.2 external dependency
        // upstream serves it).
        assert_status(
            &router,
            get("/backend/v3/api/community/categories"),
            StatusCode::NOT_FOUND,
        )
        .await;
    }

    fn test_assembly(context: ApiAssemblyContext) -> Router {
        test_assembly_with_feeds(context, None)
    }

    fn test_assembly_with_feeds(
        context: ApiAssemblyContext,
        feeds_open: Option<crate::feeds_open_runtime::FederatedFeedsOpenSurface>,
    ) -> Router {
        test_assembly_contribution_with_feeds(context, feeds_open).router
    }

    fn test_assembly_contribution_with_feeds(
        context: ApiAssemblyContext,
        feeds_open: Option<crate::feeds_open_runtime::FederatedFeedsOpenSurface>,
    ) -> sdkwork_web_bootstrap::ApiAssemblyContribution {
        let gateway_router = Router::new()
            .route("/openapi.json", route_get(|| async { "open" }))
            .route("/readyz", route_get(|| async { "ready" }));
        let backend_router = Router::new()
            .route(
                "/backend/v3/api/openapi.json",
                route_get(|| async { "backend" }),
            )
            .route(
                "/backend/v3/api/memberships/plans",
                route_get(|| async { "membership-plans" }),
            )
            .route(
                "/backend/v3/api/memberships/package_groups",
                route_get(|| async { "membership-groups" }),
            )
            .route(
                "/backend/v3/api/community/categories",
                route_get(|| async { "community-categories" }),
            )
            .route("/readyz", route_get(|| async { "ready" }));
        let app_router = Router::new()
            .route("/app/v3/api/openapi.json", route_get(|| async { "app" }))
            .route(
                "/app/v3/api/ai/dashboard/overview",
                route_get(|| async { "dashboard" }),
            )
            .route(
                "/app/v3/api/memberships/package_groups",
                route_get(|| async { "membership" }),
            )
            .route(
                "/app/v3/api/ai/agents/{agentId}",
                route_get(|Path(agent_id): Path<String>| async move { agent_id }),
            )
            .route("/readyz", route_get(|| async { "ready" }));
        let dependency_router = Router::new()
            .route(
                "/app/v3/api/system/iam/runtime",
                route_get(|| async { "iam-runtime" }),
            )
            .route(
                "/app/v3/api/oauth/device_authorizations",
                route_post(|| async { "device-authorization" }),
            );
        assemble_api_router_with_in_process_upstreams(
            context,
            sdkwork_cloudrouter_edge_runtime::EdgeInProcessUpstreams::new(
                gateway_router,
                backend_router,
                app_router,
            )
            .with_dependency_api_router(dependency_router),
            None,
            feeds_open,
        )
        .expect("valid Cloudrouter assembly")
    }

    #[test]
    fn cloud_assembly_contribution_registers_models_catalog_sync_route() {
        // Regression: the cloud-gateway assembly bound the bare host backend
        // manifest, so the Web Framework answered 404 route-not-in-manifest
        // for POST /backend/v3/api/ai/models/sync even though the backend
        // router dispatches the live models-catalog handler.
        let contribution =
            test_assembly_contribution_with_feeds(ApiAssemblyContext::cloud_gateway(), None);
        let route = contribution
            .route_manifest
            .match_route("POST", "/backend/v3/api/ai/models/sync")
            .expect("cloud assembly must declare the models catalog sync route");
        assert_eq!("sdkwork-cloudrouter", contribution.owner);
        assert!(
            !route.path.is_empty(),
            "matched sync route must resolve to a registered path"
        );
    }

    #[test]
    fn cloud_assembly_contribution_composes_every_backend_capability_route() {
        // The platform cloud gateway binds `ApiModuleRegistry::try_compose`'s
        // combined manifest, not the contribution manifest in isolation.
        // Compose through the same registry here so both failure modes are
        // pinned: a route missing from the manifest answers 404
        // route-not-in-manifest, and a manifest/OpenAPI inventory mismatch
        // fails gateway startup before any request is served.
        let contribution =
            test_assembly_contribution_with_feeds(ApiAssemblyContext::cloud_gateway(), None);
        let mut registry = sdkwork_web_bootstrap::ApiModuleRegistry::new();
        registry.add_modules([sdkwork_web_bootstrap::WebModule::from_contribution(
            contribution,
        )]);
        let composed = registry
            .try_compose("SDKWork Platform API")
            .expect("cloud assembly contribution must compose without route/OpenAPI drift");

        // Every admin capability surfaced by the Cloud Router console:
        // model vendors, models/sync, model mappings, resource management and
        // the partner backend surface dispatched by this same contribution.
        // Method/path pairs are copied from the owner manifests: the catalog
        // exposes single-model and single-resgroup mutations (PATCH/PUT/DELETE)
        // but no GET-by-id detail route, and the resource-group resource member
        // is PUT/DELETE only. Parameterized paths are exercised with concrete
        // ids because the Web Framework resolves real request paths here.
        for (method, path) in [
            ("GET", "/backend/v3/api/ai/model_vendors"),
            ("POST", "/backend/v3/api/ai/model_vendors"),
            ("GET", "/backend/v3/api/ai/models"),
            ("PATCH", "/backend/v3/api/ai/models/model-3"),
            ("POST", "/backend/v3/api/ai/models/sync"),
            ("GET", "/backend/v3/api/ai/model_mappings"),
            ("POST", "/backend/v3/api/ai/model_mappings/resolve"),
            ("GET", "/backend/v3/api/ai/model_rankings"),
            ("GET", "/backend/v3/api/ai/model_rankings/status"),
            ("GET", "/backend/v3/api/ai/resources"),
            ("GET", "/backend/v3/api/ai/resource_groups"),
            (
                "GET",
                "/backend/v3/api/ai/resource_groups/api.custom.chat/resources",
            ),
            ("PATCH", "/backend/v3/api/ai/resource_groups/101"),
            (
                "PUT",
                "/backend/v3/api/ai/resource_groups/101/resources/api.openai.responses",
            ),
            ("GET", "/backend/v3/api/ai/voices"),
            ("GET", "/backend/v3/api/ai/models/model-3/voices"),
            ("GET", "/backend/v3/api/ai/video_profiles"),
            ("GET", "/backend/v3/api/partners"),
        ] {
            let route = composed
                .route_manifest
                .match_route(method, path)
                .unwrap_or_else(|| {
                    panic!("{method} {path} must survive platform gateway composition")
                });
            assert_eq!(
                sdkwork_web_contract::RouteAuth::DualToken,
                route.auth,
                "{method} {path} must keep dual-token auth after composition"
            );
        }
    }

    #[test]
    fn cloud_assembly_composition_carries_every_reference_document_to_the_host() {
        // The platform gateway composes the module registry and lets the host
        // mount the contributed public documents next to `/openapi.json`; the
        // documents must survive composition unchanged and never become routes.
        let contribution =
            test_assembly_contribution_with_feeds(ApiAssemblyContext::cloud_gateway(), None);
        let composed = sdkwork_web_bootstrap::ApiModuleRegistry::new()
            .with_module(sdkwork_web_bootstrap::WebModule::from_contribution(
                contribution,
            ))
            .try_compose("SDKWork Platform API")
            .expect("cloud assembly must compose without route/OpenAPI drift");

        let paths = composed
            .public_documents
            .iter()
            .map(|document| document.path)
            .collect::<Vec<_>>();
        assert_eq!(
            paths,
            vec![
                "/openapi/schema-tabs.json",
                "/payments/v3/openapi.json",
                "/paas/v3/openapi.json",
                "/cloud/v3/openapi.json",
                "/app/v3/api/openapi.json",
                "/backend/v3/api/openapi.json",
            ]
        );
        assert!(
            composed.public_documents.iter().all(|document| {
                !composed
                    .route_manifest
                    .routes()
                    .iter()
                    .any(|route| route.path == document.path)
            }),
            "public documents must never become API routes"
        );
    }

    #[test]
    fn cloud_assembly_contribution_publishes_every_reference_document() {
        // The API/SDK reference pages address these documents at their canonical
        // paths. They are contributed as public contract documents (mounted by
        // the host next to `/openapi.json`) instead of API routes, so they stay
        // reachable without credentials and never enter the route registry.
        let contribution =
            test_assembly_contribution_with_feeds(ApiAssemblyContext::cloud_gateway(), None);
        let paths = contribution
            .public_documents
            .iter()
            .map(|document| document.path)
            .collect::<Vec<_>>();
        assert_eq!(
            paths,
            vec![
                "/openapi/schema-tabs.json",
                "/payments/v3/openapi.json",
                "/paas/v3/openapi.json",
                "/cloud/v3/openapi.json",
                "/app/v3/api/openapi.json",
                "/backend/v3/api/openapi.json",
            ]
        );
        for document in &contribution.public_documents {
            assert!(
                contribution
                    .route_manifest
                    .match_route("GET", document.path)
                    .is_none(),
                "{} must stay a public document, not an API route",
                document.path
            );
        }

        let document_at = |path: &str| {
            contribution
                .public_documents
                .iter()
                .find(|document| document.path == path)
                .map(|document| document.document.as_ref())
                .unwrap_or_else(|| panic!("missing reference document {path}"))
        };

        let schema_tabs = document_at("/openapi/schema-tabs.json");
        assert_eq!(
            schema_tabs["tabs"].as_array().map(Vec::len),
            Some(13),
            "the schema tabs manifest must list every documented group"
        );
        assert_eq!(schema_tabs["tabs"][0]["schemaUrls"][0], "/openapi.json");

        for (path, documented_path) in [
            ("/payments/v3/openapi.json", "/payments/v3/payment_intents"),
            ("/paas/v3/openapi.json", "/paas/v3/ocr/recognitions"),
            ("/cloud/v3/openapi.json", "/cloud/v3/storage/sdk-config"),
            (
                "/app/v3/api/openapi.json",
                "/app/v3/api/ai/dashboard/overview",
            ),
            (
                "/backend/v3/api/openapi.json",
                "/backend/v3/api/ai/model_vendors",
            ),
        ] {
            let document = document_at(path);
            assert!(
                document["paths"].get(documented_path).is_some(),
                "{path} must document {documented_path}"
            );
        }
    }

    fn gateway_method_label(method: sdkwork_web_contract::HttpMethod) -> &'static str {
        use sdkwork_web_contract::HttpMethod;
        match method {
            HttpMethod::Get => "GET",
            HttpMethod::Post => "POST",
            HttpMethod::Put => "PUT",
            HttpMethod::Patch => "PATCH",
            HttpMethod::Delete => "DELETE",
        }
    }

    /// Path parameter names differ between axum routers and OpenAPI/SDK
    /// templates (`{model_id}` vs `{modelId}`), so compare the wire shape.
    fn gateway_route_shape(path: &str) -> String {
        let mut shape = String::new();
        let mut rest = path;
        while let Some(open) = rest.find('{') {
            shape.push_str(&rest[..open]);
            shape.push_str("{}");
            let Some(close_relative) = rest[open..].find('}') else {
                return shape;
            };
            rest = &rest[open + close_relative + 1..];
        }
        shape.push_str(rest);
        shape
    }

    fn gateway_concrete_path(template: &str) -> String {
        let mut concrete = String::new();
        let mut rest = template;
        while let Some(open) = rest.find('{') {
            concrete.push_str(&rest[..open]);
            let Some(close_relative) = rest[open..].find('}') else {
                concrete.push_str(&rest[open..]);
                return concrete;
            };
            concrete.push_str("gateway-probe");
            rest = &rest[open + close_relative + 1..];
        }
        concrete.push_str(rest);
        concrete
    }

    #[test]
    fn cloud_assembly_contribution_preserves_every_declared_route_through_gateway_composition() {
        // Data-driven counterpart of the explicit capability inventory above.
        // A hardcoded list can silently miss a newly mounted capability; this
        // walks every route the cloud assembly declares (host backend/app/open
        // surfaces plus both scoped dependency mounts) and proves the platform
        // gateway's composed framework manifest still carries it with the same
        // auth profile, permission, rate-limit tier and operation id, and that
        // the Web Framework can resolve a concrete request path for it.
        // Losing any of those is exactly what produced `404
        // route-not-in-manifest` for live model-catalog handlers.
        let contribution =
            test_assembly_contribution_with_feeds(ApiAssemblyContext::cloud_gateway(), None);
        let declared: Vec<_> = contribution
            .route_manifest
            .routes()
            .iter()
            .map(|route| {
                (
                    route.method,
                    route.path,
                    route.operation_id,
                    route.auth,
                    route.required_permission,
                    route.rate_limit_tier,
                )
            })
            .collect();
        assert!(
            declared.len() > 100,
            "platform gateway contribution unexpectedly declares only {} routes",
            declared.len()
        );

        let mut registry = sdkwork_web_bootstrap::ApiModuleRegistry::new();
        registry.add_modules([sdkwork_web_bootstrap::WebModule::from_contribution(
            contribution,
        )]);
        let composed = registry
            .try_compose("SDKWork Platform API")
            .expect("cloud assembly contribution must compose without route/OpenAPI drift");
        assert!(
            composed.route_manifest.routes().len() >= declared.len(),
            "gateway composition dropped routes: {} declared vs {} composed",
            declared.len(),
            composed.route_manifest.routes().len()
        );

        for (method, template, operation_id, auth, permission, tier) in declared {
            let label = gateway_method_label(method);
            let shape = gateway_route_shape(template);
            let equivalent = composed
                .route_manifest
                .routes()
                .iter()
                .find(|route| {
                    gateway_method_label(route.method) == label
                        && gateway_route_shape(route.path) == shape
                        && route.operation_id == operation_id
                })
                .unwrap_or_else(|| {
                    panic!("gateway composition dropped {label} {template} ({operation_id})")
                });
            assert_eq!(
                equivalent.auth, auth,
                "{label} {template} auth profile changed during composition"
            );
            assert_eq!(
                equivalent.required_permission, permission,
                "{label} {template} permission changed during composition"
            );
            assert_eq!(
                equivalent.rate_limit_tier, tier,
                "{label} {template} rate-limit tier changed during composition"
            );

            let concrete = gateway_concrete_path(template);
            let matched = composed
                .route_manifest
                .match_route(label, &concrete)
                .unwrap_or_else(|| {
                    panic!("gateway cannot resolve concrete request {label} {concrete}")
                });
            assert_eq!(
                gateway_route_shape(matched.path),
                shape,
                "concrete request {label} {concrete} resolved to a different route shape"
            );
        }
    }

    #[tokio::test]
    async fn dispatcher_forwards_federated_feeds_parameterized_paths() {
        let feeds_open = crate::feeds_open_runtime::FederatedFeedsOpenSurface {
            router: Router::new().route(
                "/feeds/v3/api/streams/{streamKey}/items",
                route_get(|Path(stream_key): Path<String>| async move { stream_key }),
            ),
            manifest: sdkwork_api_feeds_assembly::open_api_route_manifest(),
        };
        let router = test_assembly_with_feeds(ApiAssemblyContext::default(), Some(feeds_open));
        let response = router
            .clone()
            .oneshot(get(
                "/feeds/v3/api/streams/agents-inspiration-activity/items",
            ))
            .await
            .expect("router response");
        assert_eq!(response.status(), StatusCode::OK);
        let body = to_bytes(response.into_body(), usize::MAX)
            .await
            .expect("response body should be readable");
        assert_eq!(&body[..], b"agents-inspiration-activity");
    }

    async fn assert_status(router: &Router, request: Request<Body>, expected: StatusCode) {
        let response = router
            .clone()
            .oneshot(request)
            .await
            .expect("router response");
        assert_eq!(expected, response.status());
    }

    #[tokio::test]
    async fn dispatcher_does_not_leak_catch_all_param_into_upstream_path_extractor() {
        // The catch-all dispatcher route captures `{*path}`; axum appends
        // matched params to the existing extension instead of replacing
        // them, so an upstream single-capture `Path<T>` extractor would
        // observe the outer wildcard plus its own capture and fail with
        // 40001 "Expected 1 but got 2". Dispatch must reset path params.
        let router = test_assembly(ApiAssemblyContext::default());
        let response = router
            .clone()
            .oneshot(get("/app/v3/api/ai/agents/agent.chat.default"))
            .await
            .expect("router response");
        assert_eq!(response.status(), StatusCode::OK);
        let body = to_bytes(response.into_body(), usize::MAX)
            .await
            .expect("response body should be readable");
        assert_eq!(&body[..], b"agent.chat.default");
    }

    fn get(path: &str) -> Request<Body> {
        Request::builder()
            .uri(path)
            .body(Body::empty())
            .expect("request")
    }

    fn post(path: &str) -> Request<Body> {
        Request::builder()
            .method("POST")
            .uri(path)
            .body(Body::empty())
            .expect("request")
    }

    #[test]
    fn registration_user_subject_resolves_session_envelope() {
        let body = json!({
            "code": 0,
            "data": {
                "accessToken": "session-token",
                "user": {
                    "id": "344117034923069440",
                    "tenantId": "100001",
                    "username": "new-user"
                }
            },
            "traceId": "trace-1"
        });
        assert_eq!(
            registration_user_subject(&serde_json::to_vec(&body).expect("json")),
            Some(("100001".to_owned(), "344117034923069440".to_owned()))
        );
    }

    #[test]
    fn registration_user_subject_resolves_challenge_envelope() {
        let body = json!({
            "code": 0,
            "data": {
                "challengeType": "LOGIN_CONTEXT_SELECTION",
                "accessToken": null,
                "user": {
                    "id": "344117034923069440",
                    "tenantId": "100001"
                }
            },
            "traceId": "trace-2"
        });
        assert_eq!(
            registration_user_subject(&serde_json::to_vec(&body).expect("json")),
            Some(("100001".to_owned(), "344117034923069440".to_owned()))
        );
    }

    #[test]
    fn registration_user_subject_rejects_non_success_envelopes() {
        let body = json!({
            "code": 1001,
            "data": null,
            "message": "conflict",
            "traceId": "trace-3"
        });
        assert_eq!(
            registration_user_subject(&serde_json::to_vec(&body).expect("json")),
            None
        );
        assert_eq!(registration_user_subject(b"not json"), None);
        assert_eq!(registration_user_subject(b"{}"), None);
    }

    /// `dispatch_application_request` only runs the post-registration wallet
    /// provisioner when the request is exactly `POST /app/v3/api/auth/registrations`.
    /// Any other verb or path must bypass it, otherwise an unrelated app call
    /// would buffer its body and (on a transport fault) be rewritten to 502 even
    /// though it is not a registration at all.
    #[test]
    fn registration_path_matches_only_the_exact_create_route() {
        use axum::http::Method;

        let is_registration =
            |method: &Method, path: &str| *method == Method::POST && path == REGISTRATION_APP_PATH;

        assert!(is_registration(
            &Method::POST,
            "/app/v3/api/auth/registrations"
        ));
        assert!(!is_registration(
            &Method::GET,
            "/app/v3/api/auth/registrations"
        ));
        assert!(!is_registration(
            &Method::PUT,
            "/app/v3/api/auth/registrations"
        ));
        assert!(!is_registration(
            &Method::DELETE,
            "/app/v3/api/auth/registrations"
        ));
        // A trailing segment or sibling auth route is a different operation and
        // must never be provisioned as a registration.
        assert!(!is_registration(
            &Method::POST,
            "/app/v3/api/auth/registrations/extra"
        ));
        assert!(!is_registration(&Method::POST, "/app/v3/api/auth/sessions"));
        assert!(!is_registration(
            &Method::POST,
            "/app/v3/api/auth/password_resets"
        ));
        // The backend surface exposes the same segment for admins; it is not the
        // credential-entry registration path.
        assert!(!is_registration(
            &Method::POST,
            "/backend/v3/api/auth/registrations"
        ));
    }

    /// A failed registration answers with a `ProblemDetail` and no `data.user`.
    /// The provisioner must treat it as "no subject" and skip wallet creation,
    /// never as a success carrying an empty subject.
    #[test]
    fn registration_user_subject_ignores_problem_detail_bodies() {
        let problem = json!({
            "type": "https://docs.sdkwork.com/problems/40901",
            "title": "Conflict",
            "status": 409,
            "detail": "account already exists",
            "code": 40901,
            "traceId": "trace-4",
            "instance": "POST /app/v3/api/auth/registrations"
        });
        assert_eq!(
            registration_user_subject(&serde_json::to_vec(&problem).expect("json")),
            None
        );

        // A success envelope whose `user` lacks the tenant cannot locate an
        // owner either; provisioning is skipped and the body is forwarded.
        let partial = json!({
            "code": 0,
            "data": { "accessToken": "token", "user": { "id": "42" } },
            "traceId": "trace-5"
        });
        assert_eq!(
            registration_user_subject(&serde_json::to_vec(&partial).expect("json")),
            None
        );
    }

    #[test]
    fn normalize_nullable_wraps_composition_schemas_without_type() {
        let mut document = serde_json::json!({
            "components": {
                "schemas": {
                    "Group": {
                        "type": "object",
                        "properties": {
                            "billingSchedule": {
                                "allOf": [{ "$ref": "#/components/schemas/Schedule" }],
                                "description": "Null when unset.",
                                "nullable": true
                            },
                            "label": { "type": "string", "nullable": true }
                        }
                    }
                }
            }
        });
        super::normalize_nullable_schemas("test-owner", &mut document)
            .expect("nullable allOf schema must normalize");
        let properties = document["components"]["schemas"]["Group"]["properties"]
            .as_object()
            .expect("properties object");
        let schedule = &properties["billingSchedule"];
        assert!(
            schedule.get("nullable").is_none(),
            "nullable must be consumed"
        );
        let variants = schedule["anyOf"].as_array().expect("anyOf variants");
        assert_eq!(variants.len(), 2);
        assert_eq!(
            variants[0]["allOf"][0]["$ref"],
            "#/components/schemas/Schedule"
        );
        assert_eq!(variants[1]["type"], "null");
        assert_eq!(schedule["description"], "Null when unset.");
        assert_eq!(
            properties["label"]["type"],
            serde_json::json!(["string", "null"])
        );
    }

    #[test]
    fn merged_route_manifest_passes_standalone_gateway_surface_auth_validation() {
        use sdkwork_web_core::{classify_api_surface, WebApiSurface, WebEnvironment};

        let app_manifest =
            sdkwork_routes_cloudrouter_app_api::cloud_router_app_composed_route_manifest();
        let backend_manifest =
            sdkwork_routes_cloudrouter_backend_api::cloud_router_backend_composed_route_manifest();
        let open_manifest = crate::generated_open_http_route_manifest::http_route_manifest();
        super::validate_no_route_collisions(&[
            ("sdkwork-cloudrouter-app-api", &app_manifest),
            ("sdkwork-cloudrouter-backend-api", &backend_manifest),
            ("sdkwork-cloudrouter-open-api", &open_manifest),
        ])
        .expect("merged route manifests must not collide");
        let mut routes = Vec::new();
        routes.extend_from_slice(app_manifest.routes());
        routes.extend_from_slice(backend_manifest.routes());
        routes.extend_from_slice(open_manifest.routes());
        let manifest = sdkwork_web_core::HttpRouteManifest::from_owned_routes(routes);

        // The gateway authenticates against this manifest before dispatch. A
        // vendor operation promoted to its official root path keeps its
        // namespaced compatibility path (`x-sdkwork-legacy-contract-path`);
        // both must be routable with the same operation identity and auth.
        for (method, official, legacy) in [
            ("POST", "/v1/messages", "/anthropic/v1/messages"),
            (
                "POST",
                "/v1/messages/batches",
                "/anthropic/v1/messages/batches",
            ),
            (
                "POST",
                "/api/v1/services/aigc/text2image/image-synthesis",
                "/alibaba/api/v1/services/aigc/text2image/image-synthesis",
            ),
        ] {
            let official_route = manifest
                .match_route(method, official)
                .unwrap_or_else(|| panic!("{method} {official} must be registered"));
            let legacy_route = manifest
                .match_route(method, legacy)
                .unwrap_or_else(|| panic!("{method} {legacy} must stay registered"));
            assert_eq!(official_route.operation_id, legacy_route.operation_id);
            assert_eq!(official_route.auth, legacy_route.auth);
            assert_eq!(legacy_route.path, legacy);
        }

        // Mirror sdkwork-api-cloudrouter-standalone-gateway::main: `/v1` and
        // the vendor prefixes are open-api surfaces, and the gateway surface
        // must exclude them. Otherwise open-api auth profiles
        // (api-key-or-dual-token) are rejected as gateway-api routes during
        // framework startup validation.
        let open_api_prefixes = [
            "/v1",
            "/v1beta",
            "/upload/v1beta",
            "/ent/v2",
            "/dream-machine/v1",
            "/motion-control",
            "/openapi/v2",
            "/v2beta",
            "/api/v3",
            "/api/v1",
            "/api/paas/v4",
            "/api/anthropic",
            "/api/compatible",
            "/apps/anthropic",
            "/step_plan",
            "/compatible-mode/v1",
            "/openai/v1",
            "/v2/chat",
            "/responses",
            "/alibaba/api/v1",
            "/anthropic/v1",
            "/black_forest_labs/v1",
            "/bytedance/api/v3",
            "/elevenlabs/v1",
            "/google/v1beta",
            "/jimeng/v1",
            "/kling/v1",
            "/luma_ai/dream-machine/v1",
            "/minimax/v1",
            "/mureka/v1",
            "/pixverse/openapi/v2",
            "/runway/v1",
            "/stability_ai/v2beta",
            "/suno/v1",
            "/typesafe/v1",
            "/vidu",
            "/volcengine",
            "/xai/v1",
            "/zhipu/api/paas/v4",
            "/feeds/v3/api",
        ]
        .iter()
        .map(|prefix| (*prefix).to_owned())
        .collect::<Vec<_>>();
        let gateway_api_prefixes = sdkwork_web_core::WebRequestContextProfile::default()
            .gateway_api_prefixes
            .into_iter()
            .filter(|prefix| !open_api_prefixes.iter().any(|open| open == prefix))
            .collect::<Vec<_>>();
        assert!(
            gateway_api_prefixes.is_empty(),
            "the standalone gateway profile must not treat /v1 as a gateway surface"
        );
        let profile = sdkwork_web_core::WebRequestContextProfile {
            open_api_prefixes,
            gateway_api_prefixes,
            environment: WebEnvironment::Dev,
            ..sdkwork_web_core::WebRequestContextProfile::default()
        };

        // Do not hand-maintain the sample paths here: a prefix missing from the
        // list above silently classifies every route under it as `Unknown`,
        // and `classify_api_surface` + the framework interceptor then answer
        // 401 `missing_credentials` before routing ever runs. Assert coverage
        // over the real generated open-api manifest instead, so adding a vendor
        // prefix to the contract without adding it to `OPEN_API_PREFIXES` fails
        // this test rather than failing in production as an unreachable route.
        let mut missing_prefixes: Vec<&str> = Vec::new();
        for route in open_manifest.routes() {
            let path: &str = route.path;
            if classify_api_surface(path, &profile) == WebApiSurface::OpenApi {
                continue;
            }
            let top_level = path.trim_matches('/').split('/').next().unwrap_or_default();
            if !missing_prefixes.contains(&top_level) {
                missing_prefixes.push(top_level);
            }
        }
        assert!(
            missing_prefixes.is_empty(),
            "these open-api vendor prefixes are missing from OPEN_API_PREFIXES \
             (sdkwork-api-cloudrouter-standalone-gateway::main, mirrored in this test): {missing_prefixes:?}; \
             every route under them would be rejected with 401 `missing_credentials` before routing"
        );
        manifest
            .validate_route_auth_for_surfaces(&profile)
            .expect("standalone gateway route manifest must satisfy surface auth validation");

        // P2-1: the framework's `validate_route_auth_for_surfaces` ends with
        // `WebApiSurface::Unknown => {}`, so a manifest route matching none of
        // the configured surfaces is silently accepted and — because the
        // request-context interceptor classifies it the same way at runtime —
        // is served with no surface auth contract at all. The open-api slice is
        // already covered by the prefix assertion above; this closes the gap for
        // the *whole* composed manifest (app-api + backend-api + open-api), so a
        // new route that forgets to live under a known surface fails here rather
        // than reaching production as an unvalidated "unknown" surface.
        let unclassified: Vec<String> = manifest
            .routes()
            .iter()
            .filter(|route| classify_api_surface(route.path, &profile) == WebApiSurface::Unknown)
            .map(|route| format!("{:?} {}", route.method, route.path))
            .collect();
        assert!(
            unclassified.is_empty(),
            "these composed manifest routes match no configured API surface and would fall \
             through the framework's `Unknown => {{}}` arm unvalidated: {unclassified:?}"
        );

        for path in [
            "/app/v3/api/promotions/offers",
            "/app/v3/api/promotions/offers/demo-offer",
        ] {
            let route = manifest
                .match_route("GET", path)
                .unwrap_or_else(|| panic!("{path} must be present in the API assembly manifest"));
            assert_eq!(
                sdkwork_web_contract::RouteAuth::DualTokenOrAnonymous,
                route.auth,
                "{path} must preserve the promotion assembly optional-credential auth profile"
            );
        }

        let iam_runtime = manifest
            .match_route("GET", "/app/v3/api/system/iam/runtime")
            .expect("IAM runtime must be present in the standalone API assembly manifest");
        assert_eq!(
            sdkwork_web_contract::RouteAuth::CredentialEntryBootstrap,
            iam_runtime.auth,
            "IAM runtime must preserve credential-entry auth, not fall through to dual-token"
        );
    }

    #[test]
    fn federated_feeds_open_routes_are_augmented_into_composed_openapi() {
        let feeds_manifest = sdkwork_api_feeds_assembly::open_api_route_manifest();
        let mut open_openapi = super::parse_openapi(
            "sdkwork-cloudrouter-open-api",
            include_str!("../../../apis/open-api/cloudrouter/cloudrouter-open-api.openapi.json"),
        )
        .expect("cloud router open OpenAPI authority must parse");

        super::augment_openapi_with_missing_routes(&mut open_openapi, feeds_manifest.routes())
            .expect("feeds open routes must augment into the composed OpenAPI inventory");

        for (method, path) in [
            ("get", "/feeds/v3/api/streams"),
            ("get", "/feeds/v3/api/streams/{streamKey}"),
            ("get", "/feeds/v3/api/streams/{streamKey}/items"),
        ] {
            let operation = open_openapi
                .get("paths")
                .and_then(|paths| paths.get(path))
                .and_then(|path_item| path_item.get(method))
                .unwrap_or_else(|| panic!("{method} {path} must exist in augmented OpenAPI"));
            assert!(
                operation.is_object(),
                "{method} {path} must be an operation object"
            );
        }
    }
}
