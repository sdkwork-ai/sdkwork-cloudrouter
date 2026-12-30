use std::env;
use std::sync::Arc;

use sdkwork_cloudrouter_router_service::application::{
    UpstreamCredentialSecretCodec, UpstreamCredentialSecretContext,
};
use sdkwork_cloudrouter_router_service::domain::DomainResult;
use sdkwork_cloudrouter_router_service::infrastructure::crypto::RingAeadCredentialSecretCodec;
use sdkwork_cloudrouter_router_service::infrastructure::sql::postgres::PostgresAdminUpstreamStore;
use sdkwork_cloudrouter_router_service::infrastructure::sql::PricingCatalogSql;
use sdkwork_cloudrouter_router_service::ports::{
    AdminLlmProtocolConfig, AdminUpstreamAccountGroupItem, AdminUpstreamAccountGroupMemberInput,
    AdminUpstreamAccountMembershipInput, AdminUpstreamListQuery, AdminUpstreamResourceInput,
    AdminUpstreamStore, AdminUpstreamSubject, AdminUpstreamSupplierAuthMethodInput,
    AdminUpstreamSupplierEndpointInput, CreateAdminUpstreamAccountCredentialCommand,
    LlmProtocolCode, SaveAdminUpstreamAccountCommand, SaveAdminUpstreamAccountGroupCommand,
    SaveAdminUpstreamAccountGroupTagCommand, SaveAdminUpstreamSupplierCommand,
};
use sqlx::postgres::PgPoolOptions;
use sqlx::{PgPool, Row};

const POSTGRES_TEST_DATABASE_URL: &str = "SDKWORK_DATABASE_URL";
const REQUESTED_AT: &str = "2026-07-28T12:00:00.000Z";

#[tokio::test]
async fn postgres_upstream_store_enforces_scope_concurrency_and_secret_safety() {
    let Some(context) = PostgresTestContext::new("admin_upstream").await else {
        return;
    };
    let codec = Arc::new(
        RingAeadCredentialSecretCodec::new("0123456789abcdef0123456789abcdef")
            .expect("credential codec"),
    );
    let store = PostgresAdminUpstreamStore::new(context.pool.clone(), codec.clone());
    let subject = upstream_subject(100001, 200001);

    let supplier = store
        .save_supplier(SaveAdminUpstreamSupplierCommand {
            subject: subject.clone(),
            supplier_id: None,
            expected_version: None,
            uuid: "test-upstream-supplier-openai".to_owned(),
            supplier_code: "openai".to_owned(),
            default_vendor_code: None,
            supported_vendor_codes: vec!["openai".to_owned()],
            default_base_url: Some("https://default.openai.com/v1".to_owned()),
            supplier_name: "OpenAI".to_owned(),
            display_name: "OpenAI Official".to_owned(),
            description: Some("Official upstream".to_owned()),
            supplier_type: "official".to_owned(),
            adapter_code: "openai".to_owned(),
            protocol_code: "openai".to_owned(),
            protocols: Vec::new(),
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            website_url: Some("https://openai.com".to_owned()),
            docs_url: Some("https://platform.openai.com/docs".to_owned()),
            region_code: Some("global".to_owned()),
            environment: 1,
            sort_order: 10,
            status: 1,
            requested_at: REQUESTED_AT.to_owned(),
        })
        .await
        .expect("create supplier");
    assert_eq!(0, supplier.version);
    // 供应商默认 Base URL 持久化：保存与重读一致
    assert_eq!(
        Some("https://default.openai.com/v1".to_owned()),
        supplier.default_base_url
    );
    // 支持厂商声明持久化：保存与重读一致
    assert_eq!(vec!["openai".to_owned()], supplier.supported_vendor_codes);

    let auth_methods = store
        .replace_supplier_auth_methods(
            subject.clone(),
            supplier.id,
            supplier.version,
            vec![AdminUpstreamSupplierAuthMethodInput {
                auth_method_code: "api-key".to_owned(),
                auth_method_name: "API key".to_owned(),
                auth_type: "api_key".to_owned(),
                config_schema: serde_json::json!({"type": "string"}),
                runtime_auth_config: serde_json::json!({
                    "credentialTransport": "bearer",
                    "defaultHeaders": {}
                }),
                priority: 10,
                status: 1,
            }],
            REQUESTED_AT.to_owned(),
        )
        .await
        .expect("replace auth methods");
    assert_eq!(1, auth_methods.len());

    let endpoints = store
        .replace_supplier_endpoints(
            subject.clone(),
            supplier.id,
            1,
            vec![AdminUpstreamSupplierEndpointInput {
                endpoint_code: "global".to_owned(),
                endpoint_name: "Global API".to_owned(),
                base_url: "https://api.openai.com/v1".to_owned(),
                protocol_code: Some("openai".to_owned()),
                region_code: Some("global".to_owned()),
                environment: 1,
                priority: 10,
                routing_weight: 100,
                timeout_ms: Some(30_000),
                status: 1,
                vendor_codes: vec!["openai".to_owned(), "anthropic".to_owned()],
            }],
            REQUESTED_AT.to_owned(),
        )
        .await
        .expect("replace endpoints");
    assert_eq!(1, endpoints.len());
    // 官方 vendor 多选持久化：重读后逐项断言
    assert_eq!(
        vec!["openai".to_owned(), "anthropic".to_owned()],
        endpoints[0].vendor_codes
    );
    let reloaded_endpoints = store
        .list_supplier_endpoints(subject.clone(), supplier.id)
        .await
        .expect("list endpoints");
    assert_eq!(
        vec!["openai".to_owned(), "anthropic".to_owned()],
        reloaded_endpoints[0].vendor_codes
    );

    store
        .replace_supplier_resources(
            subject.clone(),
            supplier.id,
            2,
            vec![resource("model:gpt-4.1")],
            REQUESTED_AT.to_owned(),
        )
        .await
        .expect("replace supplier resources");

    let account = store
        .save_account(SaveAdminUpstreamAccountCommand {
            subject: subject.clone(),
            account_id: None,
            expected_version: None,
            uuid: "test-upstream-account-openai-main".to_owned(),
            supplier_id: supplier.id,
            preferred_endpoint_id: Some(endpoints[0].id),
            default_base_url: Some("https://account.openai.com/v1".to_owned()),
            protocols: vec![AdminLlmProtocolConfig {
                protocol_code: LlmProtocolCode::OpenaiChatCompletions,
                base_url: "https://account-chat.openai.com/v1".to_owned(),
            }],
            account_code: "openai-main".to_owned(),
            account_name: "OpenAI main account".to_owned(),
            account_type: "standard".to_owned(),
            auth_method_code: "api-key".to_owned(),
            external_account_id: Some("org-commercial".to_owned()),
            environment: Some(1),
            region_code: Some("global".to_owned()),
            quota_limit: Some("100000.000000000000".to_owned()),
            upstream_balance_currency: Some("USD".to_owned()),
            contract_cost_multiplier: "0.850000000000".to_owned(),
            rpm_limit: Some(10_000),
            timeout_ms: Some(30_000),
            status: 1,
            billing_mode: "prepay".to_owned(),
            billing_enabled: None,
            mock_enabled: Some(true),
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            api_key: None,
            requested_at: REQUESTED_AT.to_owned(),

            memberships: None,
        })
        .await
        .expect("create upstream account");
    // 账号级 Base URL 配置持久化：默认地址与各协议覆盖保存/重读一致
    assert_eq!(
        Some("https://account.openai.com/v1".to_owned()),
        account.default_base_url
    );
    assert_eq!(
        vec![AdminLlmProtocolConfig {
            protocol_code: LlmProtocolCode::OpenaiChatCompletions,
            base_url: "https://account-chat.openai.com/v1".to_owned(),
        }],
        account.protocols
    );
    assert!(
        account.mock_enabled,
        "the create command must persist the mock opt-in"
    );
    assert_eq!(200001, account.organization_id);
    assert!(
        !account.billing_enabled,
        "organization-scoped accounts must persist as non-billing"
    );
    let long_secret = format!("sk-test-{}", "x".repeat(1024));
    let credential_command = CreateAdminUpstreamAccountCredentialCommand {
        subject: subject.clone(),
        account_id: account.id,
        uuid: "credential-idempotency-0001".to_owned(),
        credential_name: "Primary production key".to_owned(),
        secret: long_secret.clone(),
        priority: 10,
        expires_at: Some("2027-07-28T12:00:00.000Z".to_owned()),
        requested_at: REQUESTED_AT.to_owned(),
    };
    let credential = store
        .create_account_credential(credential_command.clone())
        .await
        .expect("create credential");
    let replay = store
        .create_account_credential(credential_command)
        .await
        .expect("idempotent credential replay");
    assert_eq!(credential.id, replay.id);
    assert_eq!(Some("sk-t****xxxx".to_owned()), credential.masked_label);
    assert_eq!(
        6,
        routing_config_version(&context.pool, subject.tenant_id, subject.organization_id).await
    );

    let stored = sqlx::query(
        "SELECT secret_ciphertext, secret_key_id, secret_fingerprint FROM ai_upstream_account_credential WHERE id = $1",
    )
    .bind(credential.id)
    .fetch_one(&context.pool)
    .await
    .expect("read encrypted credential evidence");
    let secret_ciphertext: String = stored
        .try_get("secret_ciphertext")
        .expect("secret_ciphertext");
    let secret_key_id: String = stored.try_get("secret_key_id").expect("secret_key_id");
    let secret_fingerprint: String = stored
        .try_get("secret_fingerprint")
        .expect("secret_fingerprint");
    assert!(secret_ciphertext.len() > 256);
    assert_ne!(long_secret, secret_ciphertext);
    assert_ne!(long_secret, secret_fingerprint);
    assert_eq!(
        long_secret,
        codec
            .decode_secret(
                UpstreamCredentialSecretContext::new(
                    subject.tenant_id,
                    subject.organization_id,
                    account.id,
                    credential.id,
                ),
                &secret_key_id,
                &secret_ciphertext,
            )
            .expect("decrypt stored credential")
    );

    let credential_page = store
        .list_account_credentials(list_query(subject.clone()), account.id)
        .await
        .expect("list credentials");
    assert_eq!(1, credential_page.items.len());
    assert_eq!(1, credential_page.total);

    let group = store
        .save_account_group(SaveAdminUpstreamAccountGroupCommand {
            subject: subject.clone(),
            account_group_id: None,
            expected_version: None,
            uuid: "test-upstream-account-group-default".to_owned(),
            group_code: "default".to_owned(),
            group_name: "Default routing group".to_owned(),
            description: Some("Commercial default group".to_owned()),
            group_type: "mixed".to_owned(),
            routing_strategy: "weighted".to_owned(),
            fallback_mode: "cross_supplier".to_owned(),
            priority: 10,
            sale_multiplier: "1.250000000000".to_owned(),
            supported_vendors: Vec::new(),
            supported_models: Vec::new(),
            environment: Some(1),
            modalities: Vec::new(),
            tags: Vec::new(),
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            billing_policy: None,
            billing_schedule:
                sdkwork_cloudrouter_router_service::ports::GroupBillingScheduleColumns {
                    time_zone: String::new(),
                    peak_windows: "[]".to_owned(),
                    holiday_dates: "[]".to_owned(),
                },
            is_default: false,
            status: 1,
            requested_at: REQUESTED_AT.to_owned(),
        })
        .await
        .expect("create account group");
    store
        .replace_account_group_members(
            subject.clone(),
            group.id,
            group.version,
            vec![AdminUpstreamAccountGroupMemberInput {
                account_id: account.id,
                priority: 10,
                routing_weight: 100,
                enabled: true,
                status: 1,
                supported_models: Vec::new(),
            }],
            REQUESTED_AT.to_owned(),
        )
        .await
        .expect("replace account group members");
    // 侧栏计数由列表自带的聚合值提供（而不是逐组查询成员接口）：
    // 成员绑定后，列表与单条读取都返回 1。
    let listed = store
        .list_account_groups(list_query(subject.clone()))
        .await
        .expect("list account groups");
    let listed_group = listed
        .items
        .iter()
        .find(|item| item.id == group.id)
        .expect("created group must be listed");
    assert_eq!(
        1, listed_group.member_count,
        "the list must aggregate the bound account instead of requiring a member request per group"
    );
    let fetched = store
        .get_account_group(subject.clone(), group.id)
        .await
        .expect("get account group")
        .expect("account group exists");
    assert_eq!(
        1, fetched.member_count,
        "the single read must report the same count as the list"
    );
    store
        .replace_account_group_resources(
            subject.clone(),
            group.id,
            1,
            vec![resource("model:gpt-4.1")],
            REQUESTED_AT.to_owned(),
        )
        .await
        .expect("replace account group resources");

    let runtime_rows = sqlx::query(PricingCatalogSql::load_upstream_account_routes())
        .bind(30_i64)
        .fetch_all(&context.pool)
        .await
        .expect("load runtime upstream account routes");
    assert_eq!(1, runtime_rows.len());
    let runtime_row = &runtime_rows[0];
    assert_eq!(
        format!("managed://upstream-account-credential/{}", credential.id),
        runtime_row
            .try_get::<String, _>("secret_ref")
            .expect("managed secret ref")
    );
    assert_eq!(
        secret_ciphertext,
        runtime_row
            .try_get::<String, _>("secret_ciphertext")
            .expect("encrypted secret material")
    );
    assert_eq!(
        10,
        runtime_row.try_get::<i32, _>("endpoint_priority").unwrap()
    );
    assert_eq!(
        100,
        runtime_row.try_get::<i32, _>("endpoint_weight").unwrap()
    );
    // 运行时快照携带账号/供应商 Base URL 配置列（调用面按「账号 > 供应商 > 端点」解析）
    assert_eq!(
        Some("https://account.openai.com/v1".to_owned()),
        runtime_row
            .try_get::<Option<String>, _>("account_default_base_url")
            .expect("account default base url")
    );
    let account_protocols: serde_json::Value = serde_json::from_str(
        &runtime_row
            .try_get::<String, _>("account_protocols_json")
            .expect("account protocols json"),
    )
    .expect("parse account protocols");
    assert_eq!(
        Some("https://account-chat.openai.com/v1"),
        account_protocols[0]["baseUrl"].as_str()
    );
    let supplier_protocols: serde_json::Value = serde_json::from_str(
        &runtime_row
            .try_get::<String, _>("supplier_protocols_json")
            .expect("supplier protocols json"),
    )
    .expect("parse supplier protocols");
    assert_eq!(
        Some("https://default.openai.com/v1"),
        runtime_row
            .try_get::<Option<String>, _>("supplier_default_base_url")
            .expect("supplier default base url")
            .as_deref()
    );
    assert_eq!(0, supplier_protocols.as_array().map(Vec::len).unwrap_or(0));
    let bindings: serde_json::Value = serde_json::from_str(
        &runtime_row
            .try_get::<String, _>("account_group_bindings_json")
            .expect("account group bindings"),
    )
    .expect("parse account group bindings");
    // 账号自身无资源绑定：resourceEntitlements 为 null，分组×供应商作用域经
    // apiScope/capabilities 继承（V2 查询契约：resourceEntitlements 仅承载账号自身绑定）。
    assert!(
        bindings[0]["resourceEntitlements"].is_null(),
        "account without own binding inherits group scope via apiScope; resourceEntitlements stays null"
    );
    assert_ne!(serde_json::json!(["__deny__"]), bindings[0]["apiScope"]);

    sqlx::query(
        "UPDATE ai_resource_binding SET grant_type = 'deny' WHERE binding_scope = 'account_group' AND account_group_id = $1",
    )
    .bind(group.id)
    .execute(&context.pool)
    .await
    .expect("deny group resource");
    let denied_rows = sqlx::query(PricingCatalogSql::load_upstream_account_routes())
        .bind(30_i64)
        .fetch_all(&context.pool)
        .await
        .expect("load denied runtime upstream account routes");
    let denied_bindings: serde_json::Value = serde_json::from_str(
        &denied_rows[0]
            .try_get::<String, _>("account_group_bindings_json")
            .expect("denied account group bindings"),
    )
    .expect("parse denied account group bindings");
    // 账号无自身绑定 + 分组被拒绝 → 无任何可用作用域，apiScope 为空数组
    // （`__deny__` 哨兵仅对"有自身绑定但无有效作用域"的账号触发）。
    assert_eq!(serde_json::json!([]), denied_bindings[0]["apiScope"]);
    // 账号无自身绑定 → resourceEntitlements 保持 null（V2 契约）。
    assert!(
        denied_bindings[0]["resourceEntitlements"].is_null(),
        "account without own binding keeps resourceEntitlements null"
    );

    let isolated = store
        .list_accounts(list_query(upstream_subject(999999, 0)))
        .await
        .expect("tenant-isolated account list");
    assert_eq!(0, isolated.total);
    assert!(isolated.items.is_empty());

    let stale = store
        .replace_supplier_resources(
            subject.clone(),
            supplier.id,
            2,
            vec![resource("model:gpt-4.1-mini")],
            REQUESTED_AT.to_owned(),
        )
        .await
        .expect_err("stale supplier version must fail");
    assert!(stale.is_conflict());

    let blocked = store
        .delete_account(
            subject.clone(),
            account.id,
            account.version,
            REQUESTED_AT.to_owned(),
        )
        .await
        .expect_err("group member dependency must block account deletion");
    assert!(blocked.is_conflict());

    assert_eq!(
        9,
        routing_config_version(&context.pool, subject.tenant_id, subject.organization_id).await
    );
    assert_eq!(9, routing_config_version(&context.pool, 0, 0).await);
    let config_events = sqlx::query(
        r#"
        SELECT event_payload::text AS event_payload
        FROM ai_config_change_event
        WHERE tenant_id = $1 AND organization_id = $2 AND config_scope = 'routing'
        ORDER BY config_version ASC
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .fetch_all(&context.pool)
    .await
    .expect("load upstream routing config events");
    assert_eq!(9, config_events.len());
    for event in config_events {
        let payload: String = event.try_get("event_payload").expect("event payload");
        assert!(!payload.contains(&long_secret));
        assert!(!payload.contains(&secret_ciphertext));
    }

    // 一个新建账号在同一次事务内加入两个分组：联接表保持多对多，读模型与
    // 运行时快照都必须看到两条独立的分组隶属关系，而不是覆盖成单分组。
    let second_group = store
        .save_account_group(SaveAdminUpstreamAccountGroupCommand {
            subject: subject.clone(),
            account_group_id: None,
            expected_version: None,
            uuid: "test-upstream-account-group-backup".to_owned(),
            group_code: "backup".to_owned(),
            group_name: "Backup routing group".to_owned(),
            description: None,
            group_type: "mixed".to_owned(),
            routing_strategy: "weighted".to_owned(),
            fallback_mode: "sequential".to_owned(),
            priority: 20,
            sale_multiplier: "1.000000000000".to_owned(),
            supported_vendors: Vec::new(),
            supported_models: Vec::new(),
            environment: Some(1),
            modalities: Vec::new(),
            tags: Vec::new(),
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            billing_policy: None,
            billing_schedule:
                sdkwork_cloudrouter_router_service::ports::GroupBillingScheduleColumns {
                    time_zone: String::new(),
                    peak_windows: "[]".to_owned(),
                    holiday_dates: "[]".to_owned(),
                },
            is_default: false,
            status: 1,
            requested_at: REQUESTED_AT.to_owned(),
        })
        .await
        .expect("create backup account group");
    let multi_group_account = store
        .save_account(SaveAdminUpstreamAccountCommand {
            subject: subject.clone(),
            account_id: None,
            expected_version: None,
            uuid: "test-upstream-account-multi-group".to_owned(),
            supplier_id: supplier.id,
            preferred_endpoint_id: Some(endpoints[0].id),
            default_base_url: None,
            protocols: Vec::new(),
            account_code: "openai-multi-group".to_owned(),
            account_name: "OpenAI multi-group account".to_owned(),
            account_type: "standard".to_owned(),
            auth_method_code: "api-key".to_owned(),
            external_account_id: None,
            environment: Some(1),
            region_code: Some("global".to_owned()),
            quota_limit: None,
            upstream_balance_currency: Some("USD".to_owned()),
            contract_cost_multiplier: "1.000000000000".to_owned(),
            rpm_limit: None,
            timeout_ms: Some(30_000),
            status: 1,
            billing_mode: "prepay".to_owned(),
            billing_enabled: None,
            mock_enabled: Some(false),
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            api_key: Some("sk-multi-group-initial".to_owned()),
            memberships: Some(vec![
                AdminUpstreamAccountMembershipInput {
                    group_id: second_group.id,
                    priority: 20,
                    routing_weight: 100,
                    enabled: true,
                    supported_models: Vec::new(),
                },
                AdminUpstreamAccountMembershipInput {
                    group_id: group.id,
                    priority: 10,
                    routing_weight: 100,
                    enabled: true,
                    supported_models: Vec::new(),
                },
            ]),
            requested_at: REQUESTED_AT.to_owned(),
        })
        .await
        .expect("create account with multiple initial memberships");
    assert_eq!(
        vec![group.id, second_group.id],
        multi_group_account.group_ids,
        "the create response must list every membership in ascending group-id order"
    );
    assert_eq!(
        vec![group.id, second_group.id],
        multi_group_account
            .memberships
            .iter()
            .map(|membership| membership.account_group_id)
            .collect::<Vec<_>>(),
        "the create response must carry every per-membership configuration"
    );
    assert_eq!(
        vec![10, 20],
        multi_group_account
            .memberships
            .iter()
            .map(|membership| membership.priority)
            .collect::<Vec<_>>()
    );
    let listed_multi = store
        .list_accounts(list_query(subject.clone()))
        .await
        .expect("list accounts with memberships");
    let listed_multi = listed_multi
        .items
        .iter()
        .find(|item| item.id == multi_group_account.id)
        .expect("multi-group account must be listed");
    assert_eq!(
        vec![group.id, second_group.id],
        listed_multi.group_ids,
        "the list read model must batch-load all group ids for one account"
    );
    assert_eq!(
        vec![group.id, second_group.id],
        listed_multi
            .memberships
            .iter()
            .map(|membership| membership.account_group_id)
            .collect::<Vec<_>>(),
        "the list read model must batch-load every membership configuration"
    );
    assert_eq!(
        vec![10, 20],
        listed_multi
            .memberships
            .iter()
            .map(|membership| membership.priority)
            .collect::<Vec<_>>()
    );
    let multi_runtime_rows = sqlx::query(PricingCatalogSql::load_upstream_account_routes())
        .bind(30_i64)
        .fetch_all(&context.pool)
        .await
        .expect("load runtime routes for the multi-group account");
    let multi_runtime_row = multi_runtime_rows
        .iter()
        .find(|row| {
            row.try_get::<i64, _>("account_id")
                .is_ok_and(|id| id == multi_group_account.id)
        })
        .expect("multi-group account must have a runtime route");
    let multi_bindings: serde_json::Value = serde_json::from_str(
        &multi_runtime_row
            .try_get::<String, _>("account_group_bindings_json")
            .expect("multi-group account group bindings"),
    )
    .expect("parse multi-group account bindings");
    let mut runtime_group_ids = multi_bindings
        .as_array()
        .expect("runtime bindings must be an array")
        .iter()
        .map(|binding| {
            binding["accountGroupId"]
                .as_i64()
                .expect("binding must expose its group id")
        })
        .collect::<Vec<_>>();
    runtime_group_ids.sort_unstable();
    assert_eq!(
        vec![group.id, second_group.id],
        runtime_group_ids,
        "routing must keep one binding per group for the shared account"
    );
    let hot_path_index_count = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT COUNT(*)
        FROM pg_indexes
        WHERE schemaname = current_schema()
          AND indexname IN (
              'idx_ai_upstream_account_group_member_active_group',
              'idx_ai_upstream_account_group_member_active_account'
          )
        "#,
    )
    .fetch_one(&context.pool)
    .await
    .expect("load membership hot-path indexes");
    assert_eq!(
        2, hot_path_index_count,
        "fresh installs must carry both active membership hot-path indexes"
    );

    // Updating the account with a new membership set replaces the whole set:
    // removing one group soft-deletes only that membership and leaves the
    // remaining membership configuration intact.
    let narrowed = store
        .save_account(SaveAdminUpstreamAccountCommand {
            subject: subject.clone(),
            account_id: Some(multi_group_account.id),
            expected_version: Some(multi_group_account.version),
            uuid: multi_group_account.uuid.clone(),
            supplier_id: supplier.id,
            preferred_endpoint_id: Some(endpoints[0].id),
            default_base_url: None,
            protocols: Vec::new(),
            account_code: multi_group_account.account_code.clone(),
            account_name: multi_group_account.account_name.clone(),
            account_type: "standard".to_owned(),
            auth_method_code: "api-key".to_owned(),
            external_account_id: None,
            environment: Some(1),
            region_code: Some("global".to_owned()),
            quota_limit: None,
            upstream_balance_currency: Some("USD".to_owned()),
            contract_cost_multiplier: "1.000000000000".to_owned(),
            rpm_limit: None,
            timeout_ms: Some(30_000),
            status: 1,
            billing_mode: "prepay".to_owned(),
            billing_enabled: None,
            mock_enabled: Some(false),
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            api_key: None,
            memberships: Some(vec![AdminUpstreamAccountMembershipInput {
                group_id: second_group.id,
                priority: 5,
                routing_weight: 250,
                enabled: true,
                supported_models: vec![
                    sdkwork_cloudrouter_router_service::ports::AdminUpstreamModelListEntry {
                        vendor_code: "openai".to_owned(),
                        models: vec!["gpt-4.1".to_owned()],
                    },
                ],
            }]),
            requested_at: REQUESTED_AT.to_owned(),
        })
        .await
        .expect("replace account memberships atomically");
    assert_eq!(
        vec![second_group.id],
        narrowed.group_ids,
        "the removed group must disappear from the account read model"
    );
    assert_eq!(1, narrowed.memberships.len());
    let narrowed_membership = &narrowed.memberships[0];
    assert_eq!(second_group.id, narrowed_membership.account_group_id);
    assert_eq!(5, narrowed_membership.priority);
    assert_eq!(250, narrowed_membership.routing_weight);
    assert!(narrowed_membership.enabled);
    assert_eq!(1, narrowed_membership.supported_models.len());
    assert_eq!(
        "openai",
        narrowed_membership.supported_models[0].vendor_code
    );
    assert_eq!(
        vec!["gpt-4.1".to_owned()],
        narrowed_membership.supported_models[0].models
    );
    let removed_member_count = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT COUNT(*)
        FROM ai_upstream_account_group_member
        WHERE tenant_id = $1 AND organization_id = $2
          AND account_id = $3 AND account_group_id = $4 AND deleted_at IS NULL
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(multi_group_account.id)
    .bind(group.id)
    .fetch_one(&context.pool)
    .await
    .expect("count removed account group membership");
    assert_eq!(0, removed_member_count);
    let remaining_members = store
        .list_account_group_members(subject.clone(), second_group.id)
        .await
        .expect("list members retained after membership replacement");
    let narrowed_member = remaining_members
        .iter()
        .find(|member| member.account_id == multi_group_account.id)
        .expect("retained membership must remain in the replacement group");
    assert_eq!(5, narrowed_member.priority);
    assert_eq!(250, narrowed_member.routing_weight);
    assert_eq!(1, narrowed_member.supported_models.len());
    assert_eq!("openai", narrowed_member.supported_models[0].vendor_code);
    let narrowed_runtime_rows = sqlx::query(PricingCatalogSql::load_upstream_account_routes())
        .bind(30_i64)
        .fetch_all(&context.pool)
        .await
        .expect("load runtime routes after membership replacement");
    let narrowed_runtime_row = narrowed_runtime_rows
        .iter()
        .find(|row| {
            row.try_get::<i64, _>("account_id")
                .is_ok_and(|id| id == multi_group_account.id)
        })
        .expect("narrowed account must still have a runtime route");
    let narrowed_bindings: serde_json::Value = serde_json::from_str(
        &narrowed_runtime_row
            .try_get::<String, _>("account_group_bindings_json")
            .expect("narrowed account group bindings"),
    )
    .expect("parse narrowed account bindings");
    assert_eq!(
        1,
        narrowed_bindings
            .as_array()
            .expect("narrowed bindings must be an array")
            .len(),
        "the routing snapshot must drop the removed group binding"
    );

    context.cleanup().await;
}

#[tokio::test]
async fn postgres_upstream_account_list_decodes_protocols_as_jsonb() {
    let Some(context) = PostgresTestContext::new("admin_upstream_account_list").await else {
        return;
    };
    let subject = upstream_subject(100001, 200001);
    sqlx::raw_sql(
        r#"
        INSERT INTO ai_upstream_supplier (
            id, uuid, tenant_id, organization_id, data_scope, status,
            supplier_code, supplier_name, display_name, supplier_type,
            adapter_code, protocol_code, protocols,
            environment, sort_order
        ) VALUES (
            91001, 'upstream-list-supplier', 100001, 200001, 1, 1,
            'openai', 'OpenAI', 'OpenAI', 'official',
            'openai', 'openai', '[]'::jsonb,
            1, 10
        );

        INSERT INTO ai_upstream_supplier_auth_method (
            id, uuid, tenant_id, organization_id, data_scope, status,
            supplier_id, supplier_code, auth_method_code, auth_method_name,
            auth_type, config_schema, runtime_auth_config, priority
        ) VALUES (
            91002, 'upstream-list-auth', 100001, 200001, 1, 1,
            91001, 'openai', 'api-key', 'API key',
            'api_key', '{}'::jsonb, '{}'::jsonb, 10
        );

        INSERT INTO ai_upstream_account (
            id, uuid, tenant_id, organization_id, data_scope, status,
            supplier_id, supplier_code, default_base_url, protocols,
            account_code, account_name, auth_method_code
        ) VALUES (
            91003, 'upstream-list-account', 100001, 200001, 1, 1,
            91001, 'openai', 'https://api.openai.com/v1',
            '[{"protocolCode":"openai_chat_completions","baseUrl":"https://api.openai.com/v1"}]'::jsonb,
            'openai-primary', 'OpenAI primary', 'api-key'
        );
        "#,
    )
    .execute(&context.pool)
    .await
    .expect("seed upstream account list fixture");

    let codec = Arc::new(
        RingAeadCredentialSecretCodec::new("0123456789abcdef0123456789abcdef")
            .expect("credential codec"),
    );
    let store = PostgresAdminUpstreamStore::new(context.pool.clone(), codec);
    let page = store
        .list_accounts(list_query(subject))
        .await
        .expect("list upstream accounts with JSONB protocol configuration");

    assert_eq!(1, page.total);
    assert_eq!(1, page.items.len());
    assert_eq!(
        LlmProtocolCode::OpenaiChatCompletions,
        page.items[0].protocols[0].protocol_code
    );
    assert_eq!(
        "https://api.openai.com/v1",
        page.items[0].protocols[0].base_url
    );

    context.cleanup().await;
}

#[tokio::test]
async fn postgres_upstream_store_creates_initial_credential_atomically_with_account() {
    let Some(context) = PostgresTestContext::new("admin_upstream_atomic").await else {
        return;
    };
    let codec = Arc::new(
        RingAeadCredentialSecretCodec::new("0123456789abcdef0123456789abcdef")
            .expect("credential codec"),
    );
    let store = PostgresAdminUpstreamStore::new(context.pool.clone(), codec.clone());
    let subject = upstream_subject(100002, 200002);

    let supplier = store
        .save_supplier(SaveAdminUpstreamSupplierCommand {
            subject: subject.clone(),
            supplier_id: None,
            expected_version: None,
            uuid: "test-upstream-supplier-atomic".to_owned(),
            supplier_code: "atomic-openai".to_owned(),
            default_vendor_code: None,
            supported_vendor_codes: vec!["openai".to_owned()],
            default_base_url: None,
            supplier_name: "Atomic OpenAI".to_owned(),
            display_name: "Atomic OpenAI Official".to_owned(),
            description: None,
            supplier_type: "official".to_owned(),
            adapter_code: "openai".to_owned(),
            protocol_code: "openai".to_owned(),
            protocols: Vec::new(),
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            website_url: None,
            docs_url: None,
            region_code: None,
            environment: 1,
            sort_order: 10,
            status: 1,
            requested_at: REQUESTED_AT.to_owned(),
        })
        .await
        .expect("create supplier");
    store
        .replace_supplier_auth_methods(
            subject.clone(),
            supplier.id,
            supplier.version,
            vec![AdminUpstreamSupplierAuthMethodInput {
                auth_method_code: "api-key".to_owned(),
                auth_method_name: "API key".to_owned(),
                auth_type: "api_key".to_owned(),
                config_schema: serde_json::json!({"type": "string"}),
                runtime_auth_config: serde_json::json!({
                    "credentialTransport": "bearer",
                    "defaultHeaders": {}
                }),
                priority: 10,
                status: 1,
            }],
            REQUESTED_AT.to_owned(),
        )
        .await
        .expect("replace auth methods");

    let api_key = "sk-atomic-initial-secret".to_owned();
    let account = store
        .save_account(SaveAdminUpstreamAccountCommand {
            subject: subject.clone(),
            account_id: None,
            expected_version: None,
            uuid: "test-upstream-account-atomic-with-key".to_owned(),
            supplier_id: supplier.id,
            preferred_endpoint_id: None,
            default_base_url: None,
            protocols: Vec::new(),
            account_code: "atomic-with-key".to_owned(),
            account_name: "Atomic account with key".to_owned(),
            account_type: "standard".to_owned(),
            auth_method_code: "api-key".to_owned(),
            external_account_id: None,
            environment: Some(1),
            region_code: None,
            quota_limit: None,
            upstream_balance_currency: None,
            contract_cost_multiplier: "1.000000000000".to_owned(),
            rpm_limit: None,
            timeout_ms: None,
            status: 1,
            billing_mode: "prepay".to_owned(),
            billing_enabled: None,
            mock_enabled: None,
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            api_key: Some(api_key.clone()),
            requested_at: REQUESTED_AT.to_owned(),

            memberships: None,
        })
        .await
        .expect("create account with initial api key");
    let credentials = store
        .list_account_credentials(list_query(subject.clone()), account.id)
        .await
        .expect("list credentials");
    assert_eq!(1, credentials.items.len());
    assert_eq!(1, credentials.total);
    assert_eq!("primary", credentials.items[0].credential_name);
    assert_eq!("api-key", credentials.items[0].auth_method_code);
    assert_eq!(
        Some("sk-a****cret".to_owned()),
        credentials.items[0].masked_label
    );

    let without_key = store
        .save_account(SaveAdminUpstreamAccountCommand {
            subject: subject.clone(),
            account_id: None,
            expected_version: None,
            uuid: "test-upstream-account-atomic-no-key".to_owned(),
            supplier_id: supplier.id,
            preferred_endpoint_id: None,
            default_base_url: None,
            protocols: Vec::new(),
            account_code: "atomic-no-key".to_owned(),
            account_name: "Atomic account without key".to_owned(),
            account_type: "standard".to_owned(),
            auth_method_code: "api-key".to_owned(),
            external_account_id: None,
            environment: Some(1),
            region_code: None,
            quota_limit: None,
            upstream_balance_currency: None,
            contract_cost_multiplier: "1.000000000000".to_owned(),
            rpm_limit: None,
            timeout_ms: None,
            status: 1,
            billing_mode: "prepay".to_owned(),
            billing_enabled: None,
            mock_enabled: None,
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            api_key: None,
            requested_at: REQUESTED_AT.to_owned(),

            memberships: None,
        })
        .await
        .expect("create account without api key");
    let empty_credentials = store
        .list_account_credentials(list_query(subject.clone()), without_key.id)
        .await
        .expect("list credentials");
    assert_eq!(0, empty_credentials.items.len());

    context.cleanup().await;
}

async fn routing_config_version(pool: &PgPool, tenant_id: i64, organization_id: i64) -> i64 {
    sqlx::query_scalar(
        r#"
        SELECT config_version
        FROM ai_config_version
        WHERE tenant_id = $1 AND organization_id = $2 AND config_scope = 'routing'
        "#,
    )
    .bind(tenant_id)
    .bind(organization_id)
    .fetch_one(pool)
    .await
    .expect("load routing config version")
}

async fn load_account_route_bindings(pool: &PgPool) -> serde_json::Value {
    let rows = sqlx::query(PricingCatalogSql::load_upstream_account_routes())
        .bind(30_i64)
        .fetch_all(pool)
        .await
        .expect("load runtime upstream account routes");
    assert_eq!(1, rows.len());
    serde_json::from_str(
        &rows[0]
            .try_get::<String, _>("account_group_bindings_json")
            .expect("account group bindings"),
    )
    .expect("parse account group bindings")
}

#[tokio::test]
async fn postgres_upstream_store_account_resources_scope_runtime_routes() {
    let Some(context) = PostgresTestContext::new("admin_upstream_scope").await else {
        return;
    };
    let codec = Arc::new(
        RingAeadCredentialSecretCodec::new("0123456789abcdef0123456789abcdef")
            .expect("credential codec"),
    );
    let store = PostgresAdminUpstreamStore::new(context.pool.clone(), codec.clone());
    let subject = upstream_subject(100001, 200001);

    sqlx::query(
        r#"
        INSERT INTO ai_resource (
            id, tenant_id, organization_id, resource_code, resource_type,
            vendor_code, modality_code, api_code, catalog_key, model,
            provider_native_model, status
        ) VALUES (
            9102, 100001, 200001, 'model:gpt-4.1-mini', 'model_api',
            'openai', 'chat', 'openai.chat_completions', 'openai/gpt-4.1-mini', 'gpt-4.1-mini',
            'gpt-4.1-mini', 1
        )
        "#,
    )
    .execute(&context.pool)
    .await
    .expect("insert second catalog resource");

    let supplier = store
        .save_supplier(SaveAdminUpstreamSupplierCommand {
            subject: subject.clone(),
            supplier_id: None,
            expected_version: None,
            uuid: "test-upstream-supplier-scope".to_owned(),
            supplier_code: "scope-openai".to_owned(),
            default_vendor_code: None,
            supported_vendor_codes: vec!["openai".to_owned()],
            default_base_url: None,
            supplier_name: "Scope OpenAI".to_owned(),
            display_name: "Scope OpenAI Official".to_owned(),
            description: None,
            supplier_type: "official".to_owned(),
            adapter_code: "openai".to_owned(),
            protocol_code: "openai".to_owned(),
            protocols: Vec::new(),
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            website_url: None,
            docs_url: None,
            region_code: None,
            environment: 1,
            sort_order: 10,
            status: 1,
            requested_at: REQUESTED_AT.to_owned(),
        })
        .await
        .expect("create supplier");
    store
        .replace_supplier_auth_methods(
            subject.clone(),
            supplier.id,
            supplier.version,
            vec![AdminUpstreamSupplierAuthMethodInput {
                auth_method_code: "api-key".to_owned(),
                auth_method_name: "API key".to_owned(),
                auth_type: "api_key".to_owned(),
                config_schema: serde_json::json!({"type": "string"}),
                runtime_auth_config: serde_json::json!({
                    "credentialTransport": "bearer",
                    "defaultHeaders": {}
                }),
                priority: 10,
                status: 1,
            }],
            REQUESTED_AT.to_owned(),
        )
        .await
        .expect("replace auth methods");
    store
        .replace_supplier_endpoints(
            subject.clone(),
            supplier.id,
            1,
            vec![AdminUpstreamSupplierEndpointInput {
                endpoint_code: "global".to_owned(),
                endpoint_name: "Global API".to_owned(),
                base_url: "https://api.openai.com/v1".to_owned(),
                protocol_code: Some("openai".to_owned()),
                region_code: Some("global".to_owned()),
                environment: 1,
                priority: 10,
                routing_weight: 100,
                timeout_ms: Some(30_000),
                status: 1,
                vendor_codes: vec!["openai".to_owned()],
            }],
            REQUESTED_AT.to_owned(),
        )
        .await
        .expect("replace endpoints");
    store
        .replace_supplier_resources(
            subject.clone(),
            supplier.id,
            2,
            vec![resource("model:gpt-4.1")],
            REQUESTED_AT.to_owned(),
        )
        .await
        .expect("replace supplier resources");

    let account = store
        .save_account(SaveAdminUpstreamAccountCommand {
            subject: subject.clone(),
            account_id: None,
            expected_version: None,
            uuid: "test-upstream-account-scope".to_owned(),
            supplier_id: supplier.id,
            preferred_endpoint_id: None,
            default_base_url: None,
            protocols: Vec::new(),
            account_code: "scope-main".to_owned(),
            account_name: "Scope main account".to_owned(),
            account_type: "standard".to_owned(),
            auth_method_code: "api-key".to_owned(),
            external_account_id: None,
            environment: Some(1),
            region_code: None,
            quota_limit: None,
            upstream_balance_currency: None,
            contract_cost_multiplier: "1.000000000000".to_owned(),
            rpm_limit: None,
            timeout_ms: None,
            status: 1,
            billing_mode: "prepay".to_owned(),
            billing_enabled: None,
            mock_enabled: Some(true),
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            api_key: Some("sk-scope-initial".to_owned()),
            requested_at: REQUESTED_AT.to_owned(),

            memberships: None,
        })
        .await
        .expect("create account");
    let group = store
        .save_account_group(SaveAdminUpstreamAccountGroupCommand {
            subject: subject.clone(),
            account_group_id: None,
            expected_version: None,
            uuid: "test-upstream-account-group-scope".to_owned(),
            group_code: "scope".to_owned(),
            group_name: "Scope routing group".to_owned(),
            description: None,
            group_type: "mixed".to_owned(),
            routing_strategy: "weighted".to_owned(),
            fallback_mode: "cross_supplier".to_owned(),
            priority: 10,
            sale_multiplier: "1.000000000000".to_owned(),
            supported_vendors: Vec::new(),
            supported_models: Vec::new(),
            environment: Some(1),
            modalities: Vec::new(),
            tags: Vec::new(),
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            billing_policy: None,
            billing_schedule:
                sdkwork_cloudrouter_router_service::ports::GroupBillingScheduleColumns {
                    time_zone: String::new(),
                    peak_windows: "[]".to_owned(),
                    holiday_dates: "[]".to_owned(),
                },
            is_default: false,
            status: 1,
            requested_at: REQUESTED_AT.to_owned(),
        })
        .await
        .expect("create account group");
    store
        .replace_account_group_members(
            subject.clone(),
            group.id,
            group.version,
            vec![AdminUpstreamAccountGroupMemberInput {
                account_id: account.id,
                priority: 10,
                routing_weight: 100,
                enabled: true,
                status: 1,
                supported_models: Vec::new(),
            }],
            REQUESTED_AT.to_owned(),
        )
        .await
        .expect("replace account group members");
    store
        .replace_account_group_resources(
            subject.clone(),
            group.id,
            1,
            vec![resource("model:gpt-4.1")],
            REQUESTED_AT.to_owned(),
        )
        .await
        .expect("replace account group resources");

    // 场景 1：账号无资源绑定 → 保持分组×供应商范围（向后兼容），经 apiScope 继承；
    // resourceEntitlements 保持 null（V2 契约：仅承载账号自身绑定）。
    let bindings = load_account_route_bindings(&context.pool).await;
    assert!(
        bindings[0]["resourceEntitlements"].is_null(),
        "account without own binding inherits group scope via apiScope; resourceEntitlements stays null"
    );
    assert_ne!(serde_json::json!(["__deny__"]), bindings[0]["apiScope"]);

    // 场景 2：账号绑定与分组匹配 → 交集生效，版本与配置版本递增
    let config_before =
        routing_config_version(&context.pool, subject.tenant_id, subject.organization_id).await;
    let replaced = store
        .replace_account_resources(
            subject.clone(),
            account.id,
            account.version,
            vec![resource("model:gpt-4.1")],
            REQUESTED_AT.to_owned(),
        )
        .await
        .expect("replace account resources");
    assert_eq!(1, replaced.len());
    assert_eq!(
        config_before + 1,
        routing_config_version(&context.pool, subject.tenant_id, subject.organization_id).await
    );
    let account_after = store
        .get_account(subject.clone(), account.id)
        .await
        .expect("get account")
        .expect("account exists");
    assert_eq!(account.version + 1, account_after.version);
    assert!(
        account_after.mock_enabled,
        "replacing account resources must not clear the mock opt-in"
    );
    let bindings = load_account_route_bindings(&context.pool).await;
    assert_eq!(
        Some("model:gpt-4.1"),
        bindings[0]["resourceEntitlements"][0]["resourceCode"].as_str()
    );

    // 场景 3：账号绑定与分组无交集 → __deny__ 哨兵
    store
        .replace_account_resources(
            subject.clone(),
            account.id,
            account_after.version,
            vec![resource("model:gpt-4.1-mini")],
            REQUESTED_AT.to_owned(),
        )
        .await
        .expect("replace account resources with non-matching scope");
    let bindings = load_account_route_bindings(&context.pool).await;
    assert_eq!(serde_json::json!(["__deny__"]), bindings[0]["apiScope"]);
    assert_eq!(serde_json::json!([]), bindings[0]["resourceEntitlements"]);

    // list 只返回保留的绑定（mini 保留、4.1 被 retire 软删）
    let listed = store
        .list_account_resources(subject.clone(), account.id)
        .await
        .expect("list account resources");
    assert_eq!(1, listed.len());
    assert_eq!("model:gpt-4.1-mini", listed[0].resource_code);

    // XOR 校验：resourceCode 与 resourceGroupCode 同时提供必须被拒绝
    let rejected = store
        .replace_account_resources(
            subject.clone(),
            account.id,
            account_after.version + 1,
            vec![AdminUpstreamResourceInput {
                resource_code: "model:gpt-4.1".to_owned(),
                resource_group_code: "group-a".to_owned(),
                grant_type: "allow".to_owned(),
                priority: 10,
                status: 1,
            }],
            REQUESTED_AT.to_owned(),
        )
        .await
        .expect_err("XOR target validation must reject both codes");
    assert!(!rejected.is_conflict());
    assert!(!rejected.is_not_found());

    // 账号删除级联软删其资源绑定
    let group_latest = store
        .get_account_group(subject.clone(), group.id)
        .await
        .expect("get group")
        .expect("group exists");
    store
        .replace_account_group_members(
            subject.clone(),
            group.id,
            group_latest.version,
            Vec::new(),
            REQUESTED_AT.to_owned(),
        )
        .await
        .expect("clear account group members");
    let account_latest = store
        .get_account(subject.clone(), account.id)
        .await
        .expect("get account")
        .expect("account exists");
    store
        .delete_account(
            subject.clone(),
            account.id,
            account_latest.version,
            REQUESTED_AT.to_owned(),
        )
        .await
        .expect("delete account");
    let remaining = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT COUNT(*)
        FROM ai_resource_binding
        WHERE tenant_id = $1 AND organization_id = $2
          AND binding_scope = 'account'
          AND account_id = $3 AND deleted_at IS NULL
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account.id)
    .fetch_one(&context.pool)
    .await
    .expect("count remaining account resources");
    assert_eq!(0, remaining);

    context.cleanup().await;
}

#[tokio::test]
async fn postgres_upstream_store_enforces_single_default_account_group() {
    let Some(context) = PostgresTestContext::new("admin_upstream_default").await else {
        return;
    };
    let codec = Arc::new(
        RingAeadCredentialSecretCodec::new("0123456789abcdef0123456789abcdef")
            .expect("credential codec"),
    );
    let store = PostgresAdminUpstreamStore::new(context.pool.clone(), codec.clone());
    let subject = upstream_subject(100001, 200001);

    let first = store
        .save_account_group(SaveAdminUpstreamAccountGroupCommand {
            subject: subject.clone(),
            account_group_id: None,
            expected_version: None,
            uuid: "test-upstream-account-group-first".to_owned(),
            group_code: "first-default".to_owned(),
            group_name: "First routing group".to_owned(),
            description: None,
            group_type: "mixed".to_owned(),
            routing_strategy: "weighted".to_owned(),
            fallback_mode: "cross_supplier".to_owned(),
            priority: 10,
            sale_multiplier: "1.000000000000".to_owned(),
            supported_vendors: Vec::new(),
            supported_models: Vec::new(),
            environment: Some(1),
            modalities: Vec::new(),
            tags: Vec::new(),
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            billing_policy: None,
            billing_schedule:
                sdkwork_cloudrouter_router_service::ports::GroupBillingScheduleColumns {
                    time_zone: String::new(),
                    peak_windows: "[]".to_owned(),
                    holiday_dates: "[]".to_owned(),
                },
            is_default: false,
            status: 1,
            requested_at: REQUESTED_AT.to_owned(),
        })
        .await
        .expect("create first group");
    assert!(!first.is_default, "new groups must not default");

    let first_promoted = promote_default(&store, &subject, &first, true)
        .await
        .expect("promote first group to default");
    assert!(first_promoted.is_default);

    let second = store
        .save_account_group(SaveAdminUpstreamAccountGroupCommand {
            subject: subject.clone(),
            account_group_id: None,
            expected_version: None,
            uuid: "test-upstream-account-group-second".to_owned(),
            group_code: "second-default".to_owned(),
            group_name: "Second routing group".to_owned(),
            description: None,
            group_type: "mixed".to_owned(),
            routing_strategy: "weighted".to_owned(),
            fallback_mode: "cross_supplier".to_owned(),
            priority: 10,
            sale_multiplier: "1.000000000000".to_owned(),
            supported_vendors: Vec::new(),
            supported_models: Vec::new(),
            environment: Some(1),
            modalities: Vec::new(),
            tags: Vec::new(),
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            billing_policy: None,
            billing_schedule:
                sdkwork_cloudrouter_router_service::ports::GroupBillingScheduleColumns {
                    time_zone: String::new(),
                    peak_windows: "[]".to_owned(),
                    holiday_dates: "[]".to_owned(),
                },
            is_default: false,
            status: 1,
            requested_at: REQUESTED_AT.to_owned(),
        })
        .await
        .expect("create second group");

    let second_promoted = promote_default(&store, &subject, &second, true)
        .await
        .expect("promote second group to default");
    assert!(second_promoted.is_default);
    let first_after = store
        .get_account_group(subject.clone(), first.id)
        .await
        .expect("get first group")
        .expect("first group exists");
    assert!(!first_after.is_default, "previous default must be cleared");
    assert!(
        first_after.version > first_promoted.version,
        "clearing the default must advance the previous default version"
    );

    let delete_result = store
        .delete_account_group(
            subject.clone(),
            second.id,
            second_promoted.version,
            REQUESTED_AT.to_owned(),
        )
        .await;
    let delete_error = delete_result.expect_err("deleting the default group must fail");
    assert!(
        delete_error.is_conflict(),
        "default group deletion must conflict"
    );

    store
        .delete_account_group(
            subject.clone(),
            first.id,
            first_after.version,
            REQUESTED_AT.to_owned(),
        )
        .await
        .expect("delete non-default group");

    context.cleanup().await;
}

#[tokio::test]
async fn postgres_upstream_store_stale_preferred_endpoint_does_not_block_edits() {
    let Some(context) = PostgresTestContext::new("admin_upstream_stale_preferred").await else {
        return;
    };
    let codec = Arc::new(
        RingAeadCredentialSecretCodec::new("0123456789abcdef0123456789abcdef")
            .expect("credential codec"),
    );
    let store = PostgresAdminUpstreamStore::new(context.pool.clone(), codec.clone());
    let subject = upstream_subject(100003, 200003);

    let supplier = store
        .save_supplier(SaveAdminUpstreamSupplierCommand {
            subject: subject.clone(),
            supplier_id: None,
            expected_version: None,
            uuid: "test-upstream-supplier-stale-preferred".to_owned(),
            supplier_code: "stale-supplier".to_owned(),
            default_vendor_code: None,
            supported_vendor_codes: vec!["openai".to_owned()],
            default_base_url: None,
            supplier_name: "Stale preferred supplier".to_owned(),
            display_name: "Stale preferred supplier".to_owned(),
            description: None,
            supplier_type: "official".to_owned(),
            adapter_code: "openai".to_owned(),
            protocol_code: "openai".to_owned(),
            protocols: Vec::new(),
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            website_url: None,
            docs_url: None,
            region_code: None,
            environment: 1,
            sort_order: 10,
            status: 1,
            requested_at: REQUESTED_AT.to_owned(),
        })
        .await
        .expect("create supplier");
    store
        .replace_supplier_auth_methods(
            subject.clone(),
            supplier.id,
            supplier.version,
            vec![AdminUpstreamSupplierAuthMethodInput {
                auth_method_code: "api-key".to_owned(),
                auth_method_name: "API key".to_owned(),
                auth_type: "api_key".to_owned(),
                config_schema: serde_json::json!({"type": "string"}),
                runtime_auth_config: serde_json::json!({
                    "credentialTransport": "bearer",
                    "defaultHeaders": {}
                }),
                priority: 10,
                status: 1,
            }],
            REQUESTED_AT.to_owned(),
        )
        .await
        .expect("replace auth methods");
    let endpoints = store
        .replace_supplier_endpoints(
            subject.clone(),
            supplier.id,
            1,
            vec![
                AdminUpstreamSupplierEndpointInput {
                    endpoint_code: "primary".to_owned(),
                    endpoint_name: "Primary API".to_owned(),
                    base_url: "https://primary.example.com/v1".to_owned(),
                    protocol_code: Some("openai".to_owned()),
                    region_code: Some("global".to_owned()),
                    environment: 1,
                    priority: 10,
                    routing_weight: 100,
                    timeout_ms: Some(30_000),
                    status: 1,
                    vendor_codes: vec!["openai".to_owned()],
                },
                AdminUpstreamSupplierEndpointInput {
                    endpoint_code: "backup".to_owned(),
                    endpoint_name: "Backup API".to_owned(),
                    base_url: "https://backup.example.com/v1".to_owned(),
                    protocol_code: Some("openai".to_owned()),
                    region_code: Some("global".to_owned()),
                    environment: 1,
                    priority: 20,
                    routing_weight: 50,
                    timeout_ms: Some(30_000),
                    status: 1,
                    vendor_codes: vec!["openai".to_owned()],
                },
            ],
            REQUESTED_AT.to_owned(),
        )
        .await
        .expect("replace endpoints");
    assert_eq!(2, endpoints.len());

    let account = store
        .save_account(SaveAdminUpstreamAccountCommand {
            subject: subject.clone(),
            account_id: None,
            expected_version: None,
            uuid: "test-upstream-account-stale-preferred".to_owned(),
            supplier_id: supplier.id,
            preferred_endpoint_id: Some(endpoints[0].id),
            default_base_url: None,
            protocols: Vec::new(),
            account_code: "stale-preferred".to_owned(),
            account_name: "Stale preferred account".to_owned(),
            account_type: "standard".to_owned(),
            auth_method_code: "api-key".to_owned(),
            external_account_id: None,
            environment: Some(1),
            region_code: None,
            quota_limit: None,
            upstream_balance_currency: None,
            contract_cost_multiplier: "1.000000000000".to_owned(),
            rpm_limit: None,
            timeout_ms: None,
            status: 1,
            billing_mode: "prepay".to_owned(),
            billing_enabled: None,
            mock_enabled: None,
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            api_key: None,
            requested_at: REQUESTED_AT.to_owned(),

            memberships: None,
        })
        .await
        .expect("create account with preferred endpoint");

    // 停用当前首选端点后，编辑账号（保持首选端点不变）不再被既有失效引用阻塞
    sqlx::query("UPDATE ai_upstream_supplier_endpoint SET status = 0 WHERE id = $1")
        .bind(endpoints[0].id)
        .execute(&context.pool)
        .await
        .expect("deactivate preferred endpoint");
    let renamed = store
        .save_account(SaveAdminUpstreamAccountCommand {
            subject: subject.clone(),
            account_id: Some(account.id),
            expected_version: Some(account.version),
            uuid: account.uuid.clone(),
            supplier_id: supplier.id,
            preferred_endpoint_id: Some(endpoints[0].id),
            default_base_url: None,
            protocols: Vec::new(),
            account_code: account.account_code.clone(),
            account_name: "Stale preferred renamed".to_owned(),
            account_type: account.account_type.clone(),
            auth_method_code: account.auth_method_code.clone(),
            external_account_id: account.external_account_id.clone(),
            environment: account.environment,
            region_code: account.region_code.clone(),
            quota_limit: account.quota_limit.clone(),
            upstream_balance_currency: account.upstream_balance_currency.clone(),
            contract_cost_multiplier: account.contract_cost_multiplier.clone(),
            rpm_limit: account.rpm_limit,
            timeout_ms: account.timeout_ms,
            status: account.status,
            billing_mode: account.billing_mode.clone(),
            billing_enabled: None,
            mock_enabled: None,
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            api_key: None,
            requested_at: REQUESTED_AT.to_owned(),

            memberships: None,
        })
        .await
        .expect("edit account while preferred endpoint is inactive");
    assert_eq!(Some(endpoints[0].id), renamed.preferred_endpoint_id);

    // 显式清除（null）语义：恢复自动选择
    let cleared = store
        .save_account(SaveAdminUpstreamAccountCommand {
            subject: subject.clone(),
            account_id: Some(account.id),
            expected_version: Some(renamed.version),
            uuid: account.uuid.clone(),
            supplier_id: supplier.id,
            preferred_endpoint_id: None,
            default_base_url: None,
            protocols: Vec::new(),
            account_code: account.account_code.clone(),
            account_name: renamed.account_name.clone(),
            account_type: account.account_type.clone(),
            auth_method_code: account.auth_method_code.clone(),
            external_account_id: account.external_account_id.clone(),
            environment: account.environment,
            region_code: account.region_code.clone(),
            quota_limit: account.quota_limit.clone(),
            upstream_balance_currency: account.upstream_balance_currency.clone(),
            contract_cost_multiplier: account.contract_cost_multiplier.clone(),
            rpm_limit: account.rpm_limit,
            timeout_ms: account.timeout_ms,
            status: account.status,
            billing_mode: account.billing_mode.clone(),
            billing_enabled: None,
            mock_enabled: None,
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            api_key: None,
            requested_at: REQUESTED_AT.to_owned(),

            memberships: None,
        })
        .await
        .expect("clear stale preferred endpoint");
    assert_eq!(None, cleared.preferred_endpoint_id);

    // 将停用的端点显式设为新的首选端点 → 拒绝
    sqlx::query("UPDATE ai_upstream_supplier_endpoint SET status = 0 WHERE id = $1")
        .bind(endpoints[1].id)
        .execute(&context.pool)
        .await
        .expect("deactivate backup endpoint");
    let blocked = store
        .save_account(SaveAdminUpstreamAccountCommand {
            subject: subject.clone(),
            account_id: Some(account.id),
            expected_version: Some(cleared.version),
            uuid: account.uuid.clone(),
            supplier_id: supplier.id,
            preferred_endpoint_id: Some(endpoints[1].id),
            default_base_url: None,
            protocols: Vec::new(),
            account_code: account.account_code.clone(),
            account_name: renamed.account_name.clone(),
            account_type: account.account_type.clone(),
            auth_method_code: account.auth_method_code.clone(),
            external_account_id: account.external_account_id.clone(),
            environment: account.environment,
            region_code: account.region_code.clone(),
            quota_limit: account.quota_limit.clone(),
            upstream_balance_currency: account.upstream_balance_currency.clone(),
            contract_cost_multiplier: account.contract_cost_multiplier.clone(),
            rpm_limit: account.rpm_limit,
            timeout_ms: account.timeout_ms,
            status: account.status,
            billing_mode: account.billing_mode.clone(),
            billing_enabled: None,
            mock_enabled: None,
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            api_key: None,
            requested_at: REQUESTED_AT.to_owned(),

            memberships: None,
        })
        .await
        .expect_err("binding an inactive endpoint must be rejected");
    assert!(blocked.is_not_found());

    context.cleanup().await;
}

async fn promote_default(
    store: &PostgresAdminUpstreamStore,
    subject: &AdminUpstreamSubject,
    item: &AdminUpstreamAccountGroupItem,
    is_default: bool,
) -> DomainResult<AdminUpstreamAccountGroupItem> {
    store
        .save_account_group(SaveAdminUpstreamAccountGroupCommand {
            subject: subject.clone(),
            account_group_id: Some(item.id),
            expected_version: Some(item.version),
            uuid: item.uuid.clone(),
            group_code: item.group_code.clone(),
            group_name: item.group_name.clone(),
            description: item.description.clone(),
            group_type: item.group_type.clone(),
            routing_strategy: item.routing_strategy.clone(),
            fallback_mode: item.fallback_mode.clone(),
            priority: item.priority,
            sale_multiplier: item.sale_multiplier.clone(),
            environment: item.environment,
            supported_vendors: item.supported_vendors.clone(),
            supported_models: item.supported_models.clone(),
            modalities: item.modalities.clone(),
            tags: item.tags.clone(),
            model_blacklist: item.model_blacklist.clone(),
            model_whitelist: item.model_whitelist.clone(),
            billing_policy: item.billing_policy.clone(),
            billing_schedule: item.billing_schedule.clone(),
            is_default,
            status: item.status,
            requested_at: REQUESTED_AT.to_owned(),
        })
        .await
}

fn upstream_subject(tenant_id: i64, organization_id: i64) -> AdminUpstreamSubject {
    AdminUpstreamSubject {
        tenant_id,
        organization_id,
        operator_id: 300001,
        operator_type: 1,
    }
}

fn list_query(subject: AdminUpstreamSubject) -> AdminUpstreamListQuery {
    AdminUpstreamListQuery {
        subject,
        q: None,
        vendor_code: None,
        supplier_type: None,
        page: 1,
        page_size: 20,
        offset: 0,
    }
}

fn resource(resource_code: &str) -> AdminUpstreamResourceInput {
    AdminUpstreamResourceInput {
        resource_code: resource_code.to_owned(),
        resource_group_code: String::new(),
        grant_type: "allow".to_owned(),
        priority: 10,
        status: 1,
    }
}

struct PostgresTestContext {
    pool: PgPool,
    database_url: String,
    schema: String,
}

impl PostgresTestContext {
    async fn new(label: &str) -> Option<Self> {
        let database_url = match env::var(POSTGRES_TEST_DATABASE_URL) {
            Ok(value) if !value.trim().is_empty() => value,
            _ => {
                eprintln!(
                    "skipping Postgres upstream store test; set {POSTGRES_TEST_DATABASE_URL} to run it"
                );
                return None;
            }
        };
        let schema = format!(
            "test_{}_{}_{}",
            label,
            std::process::id(),
            sdkwork_utils_rust::now().timestamp_millis().unsigned_abs()
        );
        let quoted_schema = quote_identifier(&schema);
        let admin_pool = PgPoolOptions::new()
            .max_connections(1)
            .connect(&database_url)
            .await
            .expect("connect PostgreSQL admin pool");
        sqlx::query(sqlx::AssertSqlSafe(format!(
            "CREATE SCHEMA {quoted_schema}"
        )))
        .execute(&admin_pool)
        .await
        .expect("create test schema");
        admin_pool.close().await;

        let schema_for_connections = schema.clone();
        let pool = PgPoolOptions::new()
            .max_connections(4)
            .after_connect(move |connection, _metadata| {
                let schema = schema_for_connections.clone();
                Box::pin(async move {
                    sqlx::query(sqlx::AssertSqlSafe(format!(
                        // Keep the isolated test schema first; `public` trails it so
                        // database-wide extensions such as `pg_trgm` (used by the
                        // folded baseline's trigram indexes) are resolvable.
                        "SET search_path TO {}, public",
                        quote_identifier(&schema)
                    )))
                    .execute(&mut *connection)
                    .await?;
                    Ok(())
                })
            })
            .connect(&database_url)
            .await
            .expect("connect PostgreSQL test pool");
        // The folded CloudRouter baseline carries migration 0070's finance-ledger
        // index over `acct_ledger_entry`, a table owned by the separate account
        // module baseline. This harness only provisions CloudRouter + gateway-iam,
        // so provide the minimum ledger shape the index/ANALYZE statements need.
        // The upstream store tests never read this table.
        sqlx::raw_sql(
            r#"
            CREATE TABLE IF NOT EXISTS acct_ledger_entry (
                id BIGINT NOT NULL PRIMARY KEY,
                tenant_id BIGINT NOT NULL,
                organization_id BIGINT NOT NULL DEFAULT 0,
                created_at TIMESTAMPTZ NOT NULL
            );
            "#,
        )
        .execute(&pool)
        .await
        .expect("create cross-module acct_ledger_entry prerequisite");
        sqlx::raw_sql(include_str!(
            "../../../database/ddl/baseline/postgres/0001_cloudrouter_baseline.sql"
        ))
        .execute(&pool)
        .await
        .expect("create CloudRouter schema");
        sqlx::raw_sql(include_str!(
            "../../../database/modules/gateway-iam/ddl/baseline/postgres/0001_gateway_iam_baseline.sql"
        ))
        .execute(&pool)
        .await
        .expect("create Gateway IAM schema");
        sqlx::raw_sql(include_str!(
            "../../../database/migrations/postgres/0020_upstream_account_group_default_flag.up.sql"
        ))
        .execute(&pool)
        .await
        .expect("apply upstream account group default flag migration");
        // NOTE: 0025/0026 (columnar model_blacklist/model_whitelist) are intentionally
        // NOT applied here. Migration 0033 DROPs those columns in the production schema;
        // the test schema must reflect the current authority (ai_model_access_policy).
        sqlx::raw_sql(include_str!(
            "../../../database/migrations/postgres/0027_add_upstream_supplier_endpoint_vendors.up.sql"
        ))
        .execute(&pool)
        .await
        .expect("apply upstream supplier endpoint vendor codes migration");
        sqlx::raw_sql(include_str!(
            "../../../database/migrations/postgres/0028_add_upstream_supplier_default_base_url.up.sql"
        ))
        .execute(&pool)
        .await
        .expect("apply upstream supplier default base URL migration");
        sqlx::raw_sql(include_str!(
            "../../../database/migrations/postgres/0030_add_upstream_account_base_urls.up.sql"
        ))
        .execute(&pool)
        .await
        .expect("apply upstream account base URL migration");
        create_resource_catalog(&pool).await;
        seed_pricing_plan(&pool).await;
        Some(Self {
            pool,
            database_url,
            schema,
        })
    }

    async fn cleanup(self) {
        self.pool.close().await;
        let admin_pool = PgPoolOptions::new()
            .max_connections(1)
            .connect(&self.database_url)
            .await
            .expect("reconnect PostgreSQL admin pool");
        sqlx::query(sqlx::AssertSqlSafe(format!(
            "DROP SCHEMA IF EXISTS {} CASCADE",
            quote_identifier(&self.schema)
        )))
        .execute(&admin_pool)
        .await
        .expect("drop test schema");
        admin_pool.close().await;
    }
}

async fn create_resource_catalog(pool: &PgPool) {
    sqlx::raw_sql(
        r#"
        CREATE TABLE ai_resource (
            id BIGINT PRIMARY KEY,
            tenant_id BIGINT NOT NULL,
            organization_id BIGINT NOT NULL,
            resource_code VARCHAR(128) NOT NULL,
            resource_type VARCHAR(64) NOT NULL,
            route_kind VARCHAR(16) NOT NULL DEFAULT 'api',
            vendor_code VARCHAR(64),
            modality_code VARCHAR(64),
            api_code VARCHAR(128),
            catalog_key VARCHAR(256),
            model VARCHAR(256),
            provider_native_model VARCHAR(256),
            status INTEGER NOT NULL DEFAULT 1,
            deleted_at TIMESTAMPTZ
        );
        CREATE TABLE ai_resource_group (
            id BIGINT PRIMARY KEY,
            tenant_id BIGINT NOT NULL,
            organization_id BIGINT NOT NULL,
            group_code VARCHAR(128) NOT NULL,
            status INTEGER NOT NULL DEFAULT 1,
            deleted_at TIMESTAMPTZ
        );
        CREATE TABLE ai_resource_group_item (
            id BIGINT PRIMARY KEY,
            tenant_id BIGINT NOT NULL,
            organization_id BIGINT NOT NULL,
            resource_group_id BIGINT NOT NULL,
            resource_group_code VARCHAR(128) NOT NULL,
            resource_id BIGINT,
            resource_code VARCHAR(128),
            child_resource_group_id BIGINT,
            child_resource_group_code VARCHAR(128),
            status INTEGER NOT NULL DEFAULT 1,
            deleted_at TIMESTAMPTZ
        );
        INSERT INTO ai_resource (
            id, tenant_id, organization_id, resource_code, resource_type,
            vendor_code, modality_code, api_code, catalog_key, model,
            provider_native_model, status
        ) VALUES (
            9101, 100001, 200001, 'model:gpt-4.1', 'model_api',
            'openai', 'chat', 'openai.chat_completions', 'openai/gpt-4.1', 'gpt-4.1',
            'gpt-4.1', 1
        );
        "#,
    )
    .execute(pool)
    .await
    .expect("create resource catalog fixture");
}

/// Seeds the default `standard` pricing plan so account group creation can bind
/// its rate card (`ensure_account_group_rate_card` requires an active plan).
async fn seed_pricing_plan(pool: &PgPool) {
    sqlx::raw_sql(
        r#"
        INSERT INTO cloudrouter_pricing_plan (
            id, uuid, tenant_id, organization_id, data_scope, status, metadata,
            plan_code, plan_name, base_price_side, currency_code, fallback_policy,
            rounding_mode, minimum_charge_amount, effective_from
        ) VALUES (
            99_041, 'test-standard-plan', 0, 0, 0, 1, '{}'::jsonb,
            'standard', 'Standard plan', 'official_reference', 'USD', 'fail_closed',
            'half_up', 0, '1970-01-01T00:00:00Z'
        )
        "#,
    )
    .execute(pool)
    .await
    .expect("seed standard pricing plan");
}

fn quote_identifier(value: &str) -> String {
    format!("\"{}\"", value.replace('"', "\"\""))
}

/// Account-group tag dictionary: tenant isolation, code uniqueness under
/// concurrency, and the disabled-entry filter.
///
/// These are the properties the application layer relies on but cannot enforce
/// alone: the partial unique index is the only race-free authority for a code,
/// and every read filters on `tenant_id + organization_id`.
#[tokio::test]
async fn postgres_account_group_tag_dictionary_enforces_scope_and_uniqueness() {
    let Some(context) = PostgresTestContext::new("account_group_tag").await else {
        return;
    };
    let codec = Arc::new(
        RingAeadCredentialSecretCodec::new("0123456789abcdef0123456789abcdef")
            .expect("credential codec"),
    );
    let store = PostgresAdminUpstreamStore::new(context.pool.clone(), codec);
    let subject = upstream_subject(100001, 200001);
    let other_tenant = upstream_subject(100002, 200001);

    let created = store
        .save_account_group_tag(SaveAdminUpstreamAccountGroupTagCommand {
            subject: subject.clone(),
            account_group_tag_id: None,
            expected_version: None,
            uuid: "test-tag-flash-sale".to_owned(),
            tag_code: "flash_sale".to_owned(),
            label_i18n: "{\"zh-CN\":\"限时秒杀\",\"en-US\":\"Flash sale\"}".to_owned(),
            color_token: "red".to_owned(),
            sort_order: 10,
            status: 1,
            requested_at: REQUESTED_AT.to_owned(),
        })
        .await
        .expect("create custom tag");
    assert_eq!("flash_sale", created.tag_code);
    assert!(!created.system, "operator-created tags are not built-in");

    // A second create with the same code must be a domain error, not a raw
    // constraint failure: the index is the race-free authority.
    let duplicate = store
        .save_account_group_tag(SaveAdminUpstreamAccountGroupTagCommand {
            subject: subject.clone(),
            account_group_tag_id: None,
            expected_version: None,
            uuid: "test-tag-flash-sale-2".to_owned(),
            tag_code: "flash_sale".to_owned(),
            label_i18n: "{\"zh-CN\":\"重复\"}".to_owned(),
            color_token: "red".to_owned(),
            sort_order: 20,
            status: 1,
            requested_at: REQUESTED_AT.to_owned(),
        })
        .await
        .expect_err("duplicate tag code rejected");
    assert!(
        duplicate.to_string().contains("already in use"),
        "duplicate must explain the conflict, got: {duplicate}"
    );

    // The same code is free in another tenant: the index is per scope.
    store
        .save_account_group_tag(SaveAdminUpstreamAccountGroupTagCommand {
            subject: other_tenant.clone(),
            account_group_tag_id: None,
            expected_version: None,
            uuid: "test-tag-flash-sale-tenant-2".to_owned(),
            tag_code: "flash_sale".to_owned(),
            label_i18n: "{\"zh-CN\":\"另一租户的秒杀\"}".to_owned(),
            color_token: "red".to_owned(),
            sort_order: 10,
            status: 1,
            requested_at: REQUESTED_AT.to_owned(),
        })
        .await
        .expect("same code in another tenant");

    // Read scoping: each tenant only sees its own row.
    let first = store
        .list_account_group_tags(subject.clone(), true)
        .await
        .expect("list tags");
    assert_eq!(1, first.len(), "tenant isolation on list");
    let second = store
        .list_account_group_tags(other_tenant.clone(), true)
        .await
        .expect("list other tenant tags");
    assert_eq!(1, second.len());

    // Disabled entries disappear from the default listing but stay resolvable
    // with `include_disabled`, which is what a group still referencing them needs.
    store
        .save_account_group_tag(SaveAdminUpstreamAccountGroupTagCommand {
            subject: subject.clone(),
            account_group_tag_id: Some(created.id),
            expected_version: Some(created.version),
            uuid: created.uuid.clone(),
            tag_code: "flash_sale".to_owned(),
            label_i18n: created.label_i18n.clone(),
            color_token: created.color_token.clone(),
            sort_order: created.sort_order,
            status: 0,
            requested_at: REQUESTED_AT.to_owned(),
        })
        .await
        .expect("disable tag");
    assert!(
        store
            .list_account_group_tags(subject.clone(), false)
            .await
            .expect("list enabled tags")
            .is_empty(),
        "disabled tags are hidden from the picker"
    );
    assert_eq!(
        1,
        store
            .list_account_group_tags(subject.clone(), true)
            .await
            .expect("list all tags")
            .len(),
        "disabled tags stay readable for label rendering"
    );

    // Single-row read used by the update path.
    let loaded = store
        .get_account_group_tag(subject.clone(), created.id)
        .await
        .expect("get tag")
        .expect("tag exists");
    assert_eq!(0, loaded.status);
    assert!(
        store
            .get_account_group_tag(other_tenant, created.id)
            .await
            .expect("cross-tenant get")
            .is_none(),
        "a tag id from one tenant is invisible to another"
    );
}

#[tokio::test]
async fn postgres_supplier_initialization_is_idempotent_and_filterable() {
    let Some(context) = PostgresTestContext::new("supplier_initialize").await else {
        return;
    };
    let codec = Arc::new(
        RingAeadCredentialSecretCodec::new("0123456789abcdef0123456789abcdef")
            .expect("credential codec"),
    );
    let store = PostgresAdminUpstreamStore::new(context.pool.clone(), codec);
    let subject = upstream_subject(100001, 200001);

    let first = store
        .initialize_suppliers(subject.clone(), REQUESTED_AT.to_owned())
        .await
        .expect("initialize suppliers");
    assert!(first.created > 0);
    assert_eq!(first.total, first.created + first.updated + first.skipped);

    // Operator edits survive a repeated initialization: the action is an
    // idempotent bootstrap, not a destructive reset.
    sqlx::query(
        r#"
        UPDATE ai_upstream_supplier
        SET supplier_name = 'Operator OpenAI'
        WHERE tenant_id = $1 AND organization_id = $2 AND supplier_code = 'openai'
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .execute(&context.pool)
    .await
    .expect("edit operator supplier name");

    let second = store
        .initialize_suppliers(subject.clone(), REQUESTED_AT.to_owned())
        .await
        .expect("re-initialize suppliers");
    assert_eq!(0, second.created);
    assert_eq!(0, second.updated);
    assert_eq!(second.total, second.skipped);

    let official = store
        .list_suppliers(AdminUpstreamListQuery {
            subject: subject.clone(),
            q: None,
            vendor_code: Some("openai".to_owned()),
            supplier_type: Some("official".to_owned()),
            page: 1,
            page_size: 100,
            offset: 0,
        })
        .await
        .expect("list official suppliers");
    assert!(official
        .items
        .iter()
        .all(|supplier| supplier.supplier_type == "official"));
    let openai = official
        .items
        .iter()
        .find(|supplier| supplier.supplier_code == "openai")
        .expect("official openai supplier");
    assert_eq!("Operator OpenAI", openai.supplier_name);
    assert_eq!(Some("openai"), openai.default_vendor_code.as_deref());
    assert_eq!(vec!["openai".to_owned()], openai.supported_vendor_codes);

    let relay = store
        .list_suppliers(AdminUpstreamListQuery {
            subject,
            q: None,
            vendor_code: Some("openai".to_owned()),
            supplier_type: Some("relay".to_owned()),
            page: 1,
            page_size: 100,
            offset: 0,
        })
        .await
        .expect("list relay suppliers");
    assert!(relay
        .items
        .iter()
        .all(|supplier| supplier.supplier_type == "relay"));
    assert!(relay
        .items
        .iter()
        .any(|supplier| supplier.supplier_code == "openrouter"));
    assert!(relay
        .items
        .iter()
        .any(|supplier| supplier.supplier_code == "china-telecom"));
}

#[tokio::test]
async fn postgres_supplier_initialization_seeds_default_auth_methods_for_default_accounts() {
    let Some(context) = PostgresTestContext::new("supplier_initialize_auth_methods").await else {
        return;
    };
    let codec = Arc::new(
        RingAeadCredentialSecretCodec::new("0123456789abcdef0123456789abcdef")
            .expect("credential codec"),
    );
    let store = PostgresAdminUpstreamStore::new(context.pool.clone(), codec);
    let subject = upstream_subject(100001, 200001);

    store
        .initialize_suppliers(subject.clone(), REQUESTED_AT.to_owned())
        .await
        .expect("initialize suppliers");

    let suppliers_without_api_key = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT COUNT(*)
        FROM ai_upstream_supplier supplier
        WHERE supplier.tenant_id = $1
          AND supplier.organization_id = $2
          AND supplier.deleted_at IS NULL
          AND NOT EXISTS (
              SELECT 1
              FROM ai_upstream_supplier_auth_method auth_method
              WHERE auth_method.tenant_id = supplier.tenant_id
                AND auth_method.organization_id = supplier.organization_id
                AND auth_method.supplier_id = supplier.id
                AND auth_method.auth_method_code = 'api_key'
                AND auth_method.status = 1
                AND auth_method.deleted_at IS NULL
          )
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .fetch_one(&context.pool)
    .await
    .expect("count suppliers missing default auth method");
    assert_eq!(
        0, suppliers_without_api_key,
        "every initialized supplier must expose the default api_key auth method"
    );

    // Simulate suppliers initialized by an older build that did not seed auth
    // methods: re-initialization must repair them so default accounts can bind.
    sqlx::query(
        r#"
        DELETE FROM ai_upstream_supplier_auth_method
        WHERE tenant_id = $1 AND organization_id = $2
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .execute(&context.pool)
    .await
    .expect("simulate suppliers created without auth methods");

    let repaired = store
        .initialize_suppliers(subject.clone(), REQUESTED_AT.to_owned())
        .await
        .expect("repair supplier auth methods");
    assert_eq!(0, repaired.created);

    let official = store
        .list_suppliers(AdminUpstreamListQuery {
            subject: subject.clone(),
            q: None,
            vendor_code: Some("openai".to_owned()),
            supplier_type: Some("official".to_owned()),
            page: 1,
            page_size: 100,
            offset: 0,
        })
        .await
        .expect("list official suppliers");
    let openai = official
        .items
        .iter()
        .find(|supplier| supplier.supplier_code == "openai")
        .expect("official openai supplier");
    let auth_methods = store
        .list_supplier_auth_methods(subject.clone(), openai.id)
        .await
        .expect("list supplier auth methods");
    let api_key = auth_methods
        .iter()
        .find(|method| method.auth_method_code == "api_key")
        .expect("default api_key auth method");
    assert_eq!(1, api_key.status);

    // An active operator-configured api_key auth method is never overwritten
    // by re-initialization.
    sqlx::query(
        r#"
        UPDATE ai_upstream_supplier_auth_method
        SET auth_method_name = 'Operator Active Key', priority = 7
        WHERE tenant_id = $1 AND organization_id = $2
          AND supplier_id = $3 AND auth_method_code = 'api_key'
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(openai.id)
    .execute(&context.pool)
    .await
    .expect("customize active operator auth method");
    store
        .initialize_suppliers(subject.clone(), REQUESTED_AT.to_owned())
        .await
        .expect("re-initialize suppliers with customized active auth method");
    let customized = store
        .list_supplier_auth_methods(subject.clone(), openai.id)
        .await
        .expect("list customized supplier auth methods");
    let api_key = customized
        .iter()
        .find(|method| method.auth_method_code == "api_key")
        .expect("operator auth method stays active");
    assert_eq!("Operator Active Key", api_key.auth_method_name);
    assert_eq!(7, api_key.priority);

    // A retired default auth method must be restored to the canonical default
    // configuration by re-initialization, even when the retired row carried
    // customized values.
    sqlx::query(
        r#"
        UPDATE ai_upstream_supplier_auth_method
        SET auth_method_name = 'Operator Retired Key',
            priority = 999,
            runtime_auth_config = '{"credentialTransport":"header","defaultHeaders":{}}'::jsonb,
            deleted_at = $1::timestamptz, deleted_by = 999, status = 0
        WHERE tenant_id = $2 AND organization_id = $3
          AND supplier_id = $4 AND auth_method_code = 'api_key'
        "#,
    )
    .bind(REQUESTED_AT)
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(openai.id)
    .execute(&context.pool)
    .await
    .expect("soft-delete default auth method");
    store
        .initialize_suppliers(subject.clone(), REQUESTED_AT.to_owned())
        .await
        .expect("restore default auth method");
    let restored = store
        .list_supplier_auth_methods(subject.clone(), openai.id)
        .await
        .expect("list restored supplier auth methods");
    let api_key = restored
        .iter()
        .find(|method| method.auth_method_code == "api_key")
        .expect("default api_key auth method must be restored");
    assert_eq!(1, api_key.status);
    assert_eq!("API Key", api_key.auth_method_name);
    assert_eq!("api_key", api_key.auth_type);
    assert_eq!(100, api_key.priority);
    assert_eq!(
        Some("bearer"),
        api_key
            .runtime_auth_config
            .get("credentialTransport")
            .and_then(serde_json::Value::as_str)
    );

    let account = store
        .save_account(SaveAdminUpstreamAccountCommand {
            subject: subject.clone(),
            account_id: None,
            expected_version: None,
            uuid: "test-default-account-openai".to_owned(),
            supplier_id: openai.id,
            preferred_endpoint_id: None,
            default_base_url: openai.default_base_url.clone(),
            protocols: Vec::new(),
            account_code: "openai-default".to_owned(),
            account_name: "OpenAI 默认账号".to_owned(),
            account_type: "standard".to_owned(),
            auth_method_code: "api_key".to_owned(),
            external_account_id: None,
            environment: Some(1),
            region_code: openai.region_code.clone(),
            quota_limit: None,
            upstream_balance_currency: None,
            contract_cost_multiplier: "1".to_owned(),
            rpm_limit: None,
            timeout_ms: None,
            status: 1,
            billing_mode: "prepay".to_owned(),
            billing_enabled: None,
            mock_enabled: Some(false),
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            api_key: None,
            memberships: None,
            requested_at: REQUESTED_AT.to_owned(),
        })
        .await
        .expect("default account binds to the seeded api_key auth method");
    assert_eq!("api_key", account.auth_method_code);
    assert_eq!("openai-default", account.account_code);

    // A soft-deleted default account keeps its scope-wide unique account_code;
    // initialization must treat it as existing instead of colliding on insert.
    sqlx::query(
        r#"
        UPDATE ai_upstream_account
        SET deleted_at = $1::timestamptz, deleted_by = 999, status = 0
        WHERE tenant_id = $2 AND organization_id = $3 AND id = $4
        "#,
    )
    .bind(REQUESTED_AT)
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account.id)
    .execute(&context.pool)
    .await
    .expect("soft-delete default account");
    let codes = store
        .list_account_codes_including_deleted(subject.clone())
        .await
        .expect("list account codes including deleted");
    assert_eq!(vec!["openai-default".to_owned()], codes);

    context.cleanup().await;
}

/// Default ordering for every backend-admin upstream list used by the console's
/// model-group page. The lists expose no caller sort parameter, so the default
/// order is the contract: operator-configured ordering keys first, then newest
/// rows (`created_at DESC, id DESC`) for everything they leave unconfigured.
///
/// Timestamps within each tie group are deliberately equal so the assertions
/// also pin the `id DESC` tie-breaker.
#[tokio::test]
async fn postgres_admin_upstream_lists_default_to_newest_first() {
    let Some(context) = PostgresTestContext::new("admin_upstream_list_order").await else {
        return;
    };
    let subject = upstream_subject(100001, 200001);
    sqlx::raw_sql(
        r#"
        INSERT INTO ai_upstream_supplier (
            id, uuid, tenant_id, organization_id, data_scope, status, created_at,
            supplier_code, supplier_name, display_name, supplier_type,
            adapter_code, protocol_code, environment, sort_order
        ) VALUES
            (92001, 'order-supplier-config', 100001, 200001, 1, 1, '2026-01-01T00:00:00Z',
             'supplier-config', 'Supplier config', 'Supplier config', 'official',
             'openai', 'openai', 1, 1),
            (92002, 'order-supplier-old', 100001, 200001, 1, 1, '2026-01-02T00:00:00Z',
             'supplier-old', 'Supplier old', 'Supplier old', 'official',
             'openai', 'openai', 1, 100),
            (92003, 'order-supplier-mid', 100001, 200001, 1, 1, '2026-01-03T00:00:00Z',
             'supplier-mid', 'Supplier mid', 'Supplier mid', 'official',
             'openai', 'openai', 1, 100),
            (92004, 'order-supplier-new', 100001, 200001, 1, 1, '2026-01-04T00:00:00Z',
             'supplier-new', 'Supplier new', 'Supplier new', 'official',
             'openai', 'openai', 1, 100);

        INSERT INTO ai_upstream_supplier_auth_method (
            id, uuid, tenant_id, organization_id, data_scope, status, created_at,
            supplier_id, supplier_code, auth_method_code, auth_method_name, auth_type,
            runtime_auth_config, priority
        ) VALUES
            (92101, 'order-auth-tie-low', 100001, 200001, 1, 1, '2026-01-04T00:00:00Z',
             92002, 'supplier-old', 'api-key-tie-low', 'API key tie low', 'api_key',
             '{}'::jsonb, 100),
            (92102, 'order-auth-tie-high', 100001, 200001, 1, 1, '2026-01-04T00:00:00Z',
             92002, 'supplier-old', 'api-key-tie-high', 'API key tie high', 'api_key',
             '{}'::jsonb, 100),
            (92103, 'order-auth-config', 100001, 200001, 1, 1, '2026-01-01T00:00:00Z',
             92002, 'supplier-old', 'api-key', 'API key config', 'api_key',
             '{}'::jsonb, 1);

        INSERT INTO ai_upstream_account (
            id, uuid, tenant_id, organization_id, data_scope, status, created_at,
            supplier_id, supplier_code, default_base_url, protocols, account_code,
            account_name, auth_method_code
        ) VALUES
            (92011, 'order-account-old', 100001, 200001, 1, 1, '2026-01-02T00:00:00Z',
             92002, 'supplier-old', 'https://example.test/v1', '[]'::jsonb,
             'order-account-old', 'Account old', 'api-key'),
            (92012, 'order-account-tie-low', 100001, 200001, 1, 1, '2026-01-04T00:00:00Z',
             92002, 'supplier-old', 'https://example.test/v1', '[]'::jsonb,
             'order-account-tie-low', 'Account tie low', 'api-key'),
            (92013, 'order-account-tie-high', 100001, 200001, 1, 1, '2026-01-04T00:00:00Z',
             92002, 'supplier-old', 'https://example.test/v1', '[]'::jsonb,
             'order-account-tie-high', 'Account tie high', 'api-key');

        INSERT INTO ai_upstream_supplier_endpoint (
            id, uuid, tenant_id, organization_id, data_scope, status, created_at,
            supplier_id, supplier_code, endpoint_code, endpoint_name, base_url,
            protocol_code, priority, routing_weight
        ) VALUES
            (92201, 'order-endpoint-old', 100001, 200001, 1, 1, '2026-01-02T00:00:00Z',
             92002, 'supplier-old', 'endpoint-old', 'Endpoint old', 'https://example.test/v1',
             'openai', 100, 100),
            (92202, 'order-endpoint-new', 100001, 200001, 1, 1, '2026-01-04T00:00:00Z',
             92002, 'supplier-old', 'endpoint-new', 'Endpoint new', 'https://example.test/v1',
             'openai', 100, 100),
            (92203, 'order-endpoint-weighted', 100001, 200001, 1, 1, '2026-01-01T00:00:00Z',
             92002, 'supplier-old', 'endpoint-weighted', 'Endpoint weighted', 'https://example.test/v1',
             'openai', 100, 200),
            (92204, 'order-endpoint-config', 100001, 200001, 1, 1, '2026-01-01T00:00:00Z',
             92002, 'supplier-old', 'endpoint-config', 'Endpoint config', 'https://example.test/v1',
             'openai', 1, 100);

        INSERT INTO ai_account_group_tag (
            id, uuid, tenant_id, organization_id, data_scope, status, created_at,
            tag_code, label_i18n, color_token, sort_order, system
        ) VALUES
            (92301, 'order-tag-config', 100001, 200001, 1, 1, '2026-01-01T00:00:00Z',
             'order_config', '{}'::jsonb, 'slate', 1, FALSE),
            (92302, 'order-tag-old', 100001, 200001, 1, 1, '2026-01-02T00:00:00Z',
             'order_old', '{}'::jsonb, 'slate', 100, FALSE),
            (92303, 'order-tag-tie-low', 100001, 200001, 1, 1, '2026-01-04T00:00:00Z',
             'order_tie_low', '{}'::jsonb, 'slate', 100, FALSE),
            (92304, 'order-tag-tie-high', 100001, 200001, 1, 1, '2026-01-04T00:00:00Z',
             'order_tie_high', '{}'::jsonb, 'slate', 100, FALSE);

        INSERT INTO ai_upstream_account_group (
            id, uuid, tenant_id, organization_id, data_scope, status, created_at,
            group_code, group_name, priority
        ) VALUES
            (92401, 'order-group-config', 100001, 200001, 1, 1, '2026-01-01T00:00:00Z',
             'order-group-config', 'Group config', 1),
            (92402, 'order-group-old', 100001, 200001, 1, 1, '2026-01-02T00:00:00Z',
             'order-group-old', 'Group old', 100),
            (92403, 'order-group-new', 100001, 200001, 1, 1, '2026-01-04T00:00:00Z',
             'order-group-new', 'Group new', 100),
            (92404, 'order-group-mid', 100001, 200001, 1, 1, '2026-01-03T00:00:00Z',
             'order-group-mid', 'Group mid', 100);

        INSERT INTO ai_upstream_account_group_member (
            id, uuid, tenant_id, organization_id, data_scope, status, created_at,
            account_group_id, account_id, priority, routing_weight, enabled
        ) VALUES
            (92501, 'order-member-old', 100001, 200001, 1, 1, '2026-01-02T00:00:00Z',
             92402, 92011, 100, 100, TRUE),
            (92502, 'order-member-tie-low', 100001, 200001, 1, 1, '2026-01-04T00:00:00Z',
             92402, 92012, 100, 100, TRUE),
            (92503, 'order-member-tie-high', 100001, 200001, 1, 1, '2026-01-04T00:00:00Z',
             92402, 92013, 100, 100, TRUE);

        INSERT INTO ai_resource_binding (
            id, uuid, tenant_id, organization_id, data_scope, status, created_at,
            binding_scope, account_group_id, resource_code, resource_group_code,
            grant_type, priority
        ) VALUES
            (92601, 'order-group-resource-old', 100001, 200001, 1, 1, '2026-01-02T00:00:00Z',
             'account_group', 92402, 'model:group-old', '', 'allow', 100),
            (92602, 'order-group-resource-new', 100001, 200001, 1, 1, '2026-01-04T00:00:00Z',
             'account_group', 92402, 'model:group-new', '', 'allow', 100),
            (92603, 'order-group-resource-config', 100001, 200001, 1, 1, '2026-01-01T00:00:00Z',
             'account_group', 92402, 'model:group-config', '', 'allow', 1);

        INSERT INTO cloudrouter_group_resource_price (
            id, uuid, tenant_id, organization_id, data_scope, status, created_at,
            account_group_id, account_group_code_snapshot, resource_type,
            catalog_key, operation_code, meter_code, region_code, provider_code,
            price_mode, multiplier, markup_amount, currency_code, effective_from
        ) VALUES
            (92801, 'order-price-old', 100001, 200001, 1, 1, '2026-01-02T00:00:00Z',
             92402, 'order-group-old', 'model', 'order-price-old', 'chat', 'input_tokens',
             'global', '', 'multiplier', 1, 0, 'USD', '2026-01-01T00:00:00Z'),
            (92802, 'order-price-tie-low', 100001, 200001, 1, 1, '2026-01-04T00:00:00Z',
             92402, 'order-group-old', 'model', 'order-price-tie-low', 'chat', 'input_tokens',
             'global', '', 'multiplier', 1, 0, 'USD', '2026-01-01T00:00:00Z'),
            (92803, 'order-price-tie-high', 100001, 200001, 1, 1, '2026-01-04T00:00:00Z',
             92402, 'order-group-old', 'model', 'order-price-tie-high', 'chat', 'input_tokens',
             'global', '', 'multiplier', 1, 0, 'USD', '2026-01-01T00:00:00Z');

        INSERT INTO ai_resource_binding (
            id, uuid, tenant_id, organization_id, data_scope, status, created_at,
            binding_scope, supplier_id, supplier_code, resource_code,
            resource_group_code, grant_type, priority
        ) VALUES
            (92901, 'order-supplier-resource-old', 100001, 200001, 1, 1, '2026-01-02T00:00:00Z',
             'supplier', 92002, 'supplier-old', 'model:supplier-old', '', 'allow', 100),
            (92902, 'order-supplier-resource-new', 100001, 200001, 1, 1, '2026-01-04T00:00:00Z',
             'supplier', 92002, 'supplier-old', 'model:supplier-new', '', 'allow', 100);

        INSERT INTO ai_resource_binding (
            id, uuid, tenant_id, organization_id, data_scope, status, created_at,
            binding_scope, account_id, account_code, resource_code,
            resource_group_code, grant_type, priority
        ) VALUES
            (93001, 'order-account-resource-old', 100001, 200001, 1, 1, '2026-01-02T00:00:00Z',
             'account', 92011, 'order-account-old', 'model:account-old', '', 'allow', 100),
            (93002, 'order-account-resource-new', 100001, 200001, 1, 1, '2026-01-04T00:00:00Z',
             'account', 92011, 'order-account-old', 'model:account-new', '', 'allow', 100);
        "#,
    )
    .execute(&context.pool)
    .await
    .expect("seed upstream list ordering fixtures");

    let codec = Arc::new(
        RingAeadCredentialSecretCodec::new("0123456789abcdef0123456789abcdef")
            .expect("credential codec"),
    );
    let store = PostgresAdminUpstreamStore::new(context.pool.clone(), codec);

    let suppliers = store
        .list_suppliers(list_query(subject.clone()))
        .await
        .expect("list suppliers");
    assert_eq!(
        vec![92001, 92004, 92003, 92002],
        suppliers
            .items
            .iter()
            .map(|item| item.id)
            .collect::<Vec<_>>(),
        "sort_order stays first; rows sharing the default sort_order fall back to newest first"
    );

    let account_groups = store
        .list_account_groups(list_query(subject.clone()))
        .await
        .expect("list account groups");
    assert_eq!(
        vec![92401, 92403, 92404, 92402],
        account_groups
            .items
            .iter()
            .map(|item| item.id)
            .collect::<Vec<_>>(),
        "group priority stays first; default-priority groups fall back to newest first"
    );

    let accounts = store
        .list_accounts(list_query(subject.clone()))
        .await
        .expect("list accounts");
    assert_eq!(
        vec![92013, 92012, 92011],
        accounts
            .items
            .iter()
            .map(|item| item.id)
            .collect::<Vec<_>>(),
        "accounts without any operator sort key are ordered created_at DESC, id DESC"
    );

    let tags = store
        .list_account_group_tags(subject.clone(), true)
        .await
        .expect("list account group tags");
    assert_eq!(
        vec![92301, 92304, 92303, 92302],
        tags.iter().map(|item| item.id).collect::<Vec<_>>(),
        "tag sort_order stays first; shared/default order falls back to newest first"
    );

    let auth_methods = store
        .list_supplier_auth_methods(subject.clone(), 92002)
        .await
        .expect("list supplier auth methods");
    assert_eq!(
        vec![92103, 92102, 92101],
        auth_methods.iter().map(|item| item.id).collect::<Vec<_>>(),
        "auth method priority stays first; ties fall back to newest first"
    );

    let endpoints = store
        .list_supplier_endpoints(subject.clone(), 92002)
        .await
        .expect("list supplier endpoints");
    assert_eq!(
        vec![92204, 92203, 92202, 92201],
        endpoints.iter().map(|item| item.id).collect::<Vec<_>>(),
        "endpoint priority/weight stay first; ties fall back to newest first"
    );

    let members = store
        .list_account_group_members(subject.clone(), 92402)
        .await
        .expect("list account group members");
    assert_eq!(
        vec![92503, 92502, 92501],
        members.iter().map(|item| item.id).collect::<Vec<_>>(),
        "member priority/weight stay first; ties fall back to newest first"
    );

    let group_resources = store
        .list_account_group_resources(subject.clone(), 92402)
        .await
        .expect("list account group resources");
    assert_eq!(
        vec![92603, 92602, 92601],
        group_resources
            .iter()
            .map(|item| item.id)
            .collect::<Vec<_>>(),
        "group resources keep priority, then newest first"
    );

    let group_prices = store
        .list_account_group_resource_prices(subject.clone(), 92402)
        .await
        .expect("list account group resource prices");
    assert_eq!(
        vec![92803, 92802, 92801],
        group_prices.iter().map(|item| item.id).collect::<Vec<_>>(),
        "price rows have no operator sort order and are ordered newest first"
    );

    let supplier_resources = store
        .list_supplier_resources(subject.clone(), 92002)
        .await
        .expect("list supplier resources");
    assert_eq!(
        vec![92902, 92901],
        supplier_resources
            .iter()
            .map(|item| item.id)
            .collect::<Vec<_>>()
    );

    let account_resources = store
        .list_account_resources(subject.clone(), 92011)
        .await
        .expect("list account resources");
    assert_eq!(
        vec![93002, 93001],
        account_resources
            .iter()
            .map(|item| item.id)
            .collect::<Vec<_>>()
    );

    context.cleanup().await;
}

/// The official pricing read model is the other backend-admin list family the
/// model-management page calls. Its flat rate list and its resource-paged
/// product groups must both put the newest pricing data first.
#[tokio::test]
async fn postgres_official_pricing_lists_default_to_newest_first() {
    let Some(context) = PostgresTestContext::new("official_pricing_list_order").await else {
        return;
    };
    sqlx::raw_sql(
        r#"
        CREATE OR REPLACE FUNCTION pricing_resource_key(
            vendor_code TEXT,
            provider_code TEXT,
            catalog_key TEXT,
            product_code TEXT,
            resource_code TEXT
        )
        RETURNS TEXT
        LANGUAGE sql
        IMMUTABLE
        PARALLEL SAFE
        AS $$
            SELECT md5(concat_ws(chr(31),
                lower(BTRIM(vendor_code)),
                lower(BTRIM(provider_code)),
                lower(BTRIM(COALESCE(catalog_key, ''))),
                lower(BTRIM(product_code)),
                lower(BTRIM(resource_code))))
        $$;

        CREATE TABLE IF NOT EXISTS ai_model (
            id BIGINT PRIMARY KEY,
            catalog_key VARCHAR(256),
            model VARCHAR(256),
            display_name VARCHAR(256),
            capabilities JSONB NOT NULL DEFAULT '[]'::jsonb,
            input_modalities JSONB NOT NULL DEFAULT '[]'::jsonb,
            output_modalities JSONB NOT NULL DEFAULT '[]'::jsonb,
            usage_scopes JSONB NOT NULL DEFAULT '[]'::jsonb,
            context_tokens BIGINT,
            max_input_tokens BIGINT,
            max_output_tokens BIGINT,
            supports_streaming BOOLEAN NOT NULL DEFAULT FALSE,
            supports_tools BOOLEAN NOT NULL DEFAULT FALSE,
            supports_json_schema BOOLEAN NOT NULL DEFAULT FALSE,
            status INTEGER NOT NULL DEFAULT 1,
            deleted_at TIMESTAMPTZ
        );

        INSERT INTO pricing_price_book (
            id, uuid, tenant_id, organization_id, data_scope, status, created_at,
            namespace_code, price_book_code, price_book_version, price_side,
            source_system, vendor_code, region_code, source_catalog_version,
            source_hash, lifecycle_state, currency_code, effective_from
        ) VALUES (
            94001, 'order-price-book', 0, 0, 0, 1, '2026-01-01T00:00:00Z',
            'official', 'order-book', 'v1', 'official_reference',
            'sdkwork-models', 'openai', 'global', 'order-v1',
            'order-hash', 'active', 'USD', '2020-01-01T00:00:00Z'
        );

        INSERT INTO pricing_rate (
            id, uuid, tenant_id, organization_id, data_scope, status, created_at,
            price_book_id, rate_code, rate_hash, product_code, product_kind,
            product_display_name, operation_code, operation_kind,
            operation_display_name, meter_code, meter_display_name, quantity_kind,
            unit_code, vendor_code, provider_code, region_code, resource_type,
            resource_code, catalog_key, billability, charge_timing,
            calculation_mode, quantity_aggregation, unit_size, unit_price,
            minimum_quantity, currency_code, priority, effective_from,
            source_url, source_observed_at
        ) VALUES
            (94101, 'order-rate-94101', 0, 0, 0, 1, '2026-01-02T00:00:00Z',
             94001, 'rate-94101', 'hash-94101', 'prod-a', 'model',
             'Product A', 'chat', 'inference', 'Chat', 'input_tokens',
             'Input tokens', 'tokens', 'token', 'openai', 'openai', 'global',
             'model', 'gpt-a', 'openai/gpt-a', 'chargeable', 'request_accepted',
             'per_unit', 'sum', 1, 1, 0, 'USD', 100, '2020-01-01T00:00:00Z',
             'https://example.test/pricing', '2026-01-01T00:00:00Z'),
            (94102, 'order-rate-94102', 0, 0, 0, 1, '2026-01-03T00:00:00Z',
             94001, 'rate-94102', 'hash-94102', 'prod-b', 'model',
             'Product B', 'chat', 'inference', 'Chat', 'input_tokens',
             'Input tokens', 'tokens', 'token', 'openai', 'openai', 'global',
             'model', 'gpt-b', 'openai/gpt-b', 'chargeable', 'request_accepted',
             'per_unit', 'sum', 1, 1, 0, 'USD', 100, '2020-01-01T00:00:00Z',
             'https://example.test/pricing', '2026-01-01T00:00:00Z'),
            (94103, 'order-rate-94103', 0, 0, 0, 1, '2026-01-04T00:00:00Z',
             94001, 'rate-94103', 'hash-94103', 'prod-c', 'model',
             'Product C', 'chat', 'inference', 'Chat', 'input_tokens',
             'Input tokens', 'tokens', 'token', 'openai', 'openai', 'global',
             'model', 'gpt-c', 'openai/gpt-c', 'chargeable', 'request_accepted',
             'per_unit', 'sum', 1, 1, 0, 'USD', 100, '2020-01-01T00:00:00Z',
             'https://example.test/pricing', '2026-01-01T00:00:00Z'),
            (94104, 'order-rate-94104', 0, 0, 0, 1, '2026-01-04T00:00:00Z',
             94001, 'rate-94104', 'hash-94104', 'prod-d', 'model',
             'Product D', 'chat', 'inference', 'Chat', 'input_tokens',
             'Input tokens', 'tokens', 'token', 'openai', 'openai', 'global',
             'model', 'gpt-d', 'openai/gpt-d', 'chargeable', 'request_accepted',
             'per_unit', 'sum', 1, 1, 0, 'USD', 100, '2020-01-01T00:00:00Z',
             'https://example.test/pricing', '2026-01-01T00:00:00Z'),
            (94105, 'order-rate-94105', 0, 0, 0, 1, '2026-01-05T00:00:00Z',
             94001, 'rate-94105', 'hash-94105', 'prod-a', 'model',
             'Product A', 'chat', 'inference', 'Chat', 'output_tokens',
             'Output tokens', 'tokens', 'token', 'openai', 'openai', 'global',
             'model', 'gpt-a', 'openai/gpt-a', 'chargeable', 'request_accepted',
             'per_unit', 'sum', 1, 2, 0, 'USD', 100, '2020-01-01T00:00:00Z',
             'https://example.test/pricing', '2026-01-01T00:00:00Z');
        "#,
    )
    .execute(&context.pool)
    .await
    .expect("seed official pricing ordering fixtures");

    use sdkwork_cloudrouter_router_service::infrastructure::sql::postgres::PostgresOfficialPricingCatalogReadStore;
    use sdkwork_cloudrouter_router_service::ports::{
        OfficialPricingCatalogQuery, OfficialPricingCatalogReadStore,
        OfficialPricingProductCatalogQuery,
    };

    let store = PostgresOfficialPricingCatalogReadStore::new(context.pool.clone());
    let rates = store
        .load_official_pricing_catalog(OfficialPricingCatalogQuery {
            category: "all".to_owned(),
            search_query: None,
            vendor_code: None,
            region_code: None,
            meter_code: None,
            currency_code: None,
            page_size: 50,
            offset: 0,
        })
        .await
        .expect("load official pricing rates");
    assert_eq!(
        vec![
            "rate-94105",
            "rate-94104",
            "rate-94103",
            "rate-94102",
            "rate-94101"
        ],
        rates
            .items
            .iter()
            .map(|rate| rate.rate_code.as_str())
            .collect::<Vec<_>>(),
        "official rates default to created_at DESC, id DESC"
    );
    assert_eq!(5, rates.total_items);

    let products = store
        .load_official_pricing_product_catalog(OfficialPricingProductCatalogQuery {
            category: "all".to_owned(),
            search_query: None,
            vendor_codes: Vec::new(),
            region_code: None,
            tenant_id: 0,
            organization_id: 0,
            page_size: 50,
            offset: 0,
        })
        .await
        .expect("load official pricing product groups");
    assert_eq!(
        vec!["prod-a", "prod-d", "prod-c", "prod-b"],
        products
            .items
            .iter()
            .map(|group| group.product_code.as_str())
            .collect::<Vec<_>>(),
        "product groups page by the newest rate's created_at and id"
    );
    assert_eq!(
        vec!["rate-94105", "rate-94101"],
        products.items[0]
            .rates
            .iter()
            .map(|rate| rate.rate_code.as_str())
            .collect::<Vec<_>>(),
        "rates inside one product group are also newest first"
    );
    assert_eq!(4, products.total_items);

    context.cleanup().await;
}

#[tokio::test]
async fn postgres_supplier_initialization_converges_catalog_protocols() {
    let Some(context) = PostgresTestContext::new("supplier_protocol_convergence").await else {
        return;
    };
    let codec = Arc::new(
        RingAeadCredentialSecretCodec::new("0123456789abcdef0123456789abcdef")
            .expect("credential codec"),
    );
    let store = PostgresAdminUpstreamStore::new(context.pool.clone(), codec);
    let subject = upstream_subject(100001, 200001);

    store
        .initialize_suppliers(subject.clone(), REQUESTED_AT.to_owned())
        .await
        .expect("initialize suppliers");

    // Simulate rows initialized by an older build: a partial OpenAI protocol
    // list and a relay that lacks the responses surface.
    for (supplier_code, protocol_code) in [
        ("openai", "openai_compatible"),
        ("openrouter", "openai_chat_completions"),
    ] {
        sqlx::query(
            r#"
            UPDATE ai_upstream_supplier
            SET protocols = CASE
                    WHEN supplier_code = 'openai'
                    THEN '[{"protocolCode":"openai_chat_completions","baseUrl":"https://api.openai.com/v1"}]'::jsonb
                    ELSE '[{"protocolCode":"openai_chat_completions","baseUrl":"https://openrouter.ai/api/v1"}]'::jsonb
                END,
                protocol_code = $3
            WHERE tenant_id = $1 AND organization_id = $2 AND supplier_code = $4
            "#,
        )
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(protocol_code)
        .bind(supplier_code)
        .execute(&context.pool)
        .await
        .expect("simulate legacy supplier protocols");
    }

    let repaired = store
        .initialize_suppliers(subject.clone(), REQUESTED_AT.to_owned())
        .await
        .expect("repair supplier protocols");
    assert_eq!(0, repaired.created);
    assert_eq!(2, repaired.updated);

    let official = store
        .list_suppliers(AdminUpstreamListQuery {
            subject: subject.clone(),
            q: None,
            vendor_code: Some("openai".to_owned()),
            supplier_type: Some("official".to_owned()),
            page: 1,
            page_size: 100,
            offset: 0,
        })
        .await
        .expect("list official suppliers");
    let openai = official
        .items
        .iter()
        .find(|supplier| supplier.supplier_code == "openai")
        .expect("official openai supplier");
    assert_eq!("openai_chat_completions", openai.protocol_code);
    assert_eq!(
        vec!["openai_chat_completions", "openai_responses"],
        openai
            .protocols
            .iter()
            .map(|protocol| protocol.protocol_code.as_str())
            .collect::<Vec<_>>()
    );

    let relay = store
        .list_suppliers(AdminUpstreamListQuery {
            subject,
            q: None,
            vendor_code: Some("openai".to_owned()),
            supplier_type: Some("relay".to_owned()),
            page: 1,
            page_size: 100,
            offset: 0,
        })
        .await
        .expect("list relay suppliers");
    let openrouter = relay
        .items
        .iter()
        .find(|supplier| supplier.supplier_code == "openrouter")
        .expect("openrouter relay supplier");
    assert_eq!(
        vec![
            "openai_chat_completions",
            "openai_responses",
            "anthropic_messages"
        ],
        openrouter
            .protocols
            .iter()
            .map(|protocol| protocol.protocol_code.as_str())
            .collect::<Vec<_>>()
    );

    context.cleanup().await;
}
