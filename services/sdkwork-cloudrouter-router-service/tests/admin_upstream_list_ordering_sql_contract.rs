//! Ordering contract for the backend-admin upstream lists behind the console's
//! "AI resource management -> Models -> Groups & accounts/suppliers" page.
//!
//! Every list is offset-paged and exposes no caller-supplied sort parameter.
//! Its default order must therefore put the newest rows first. Operator-owned
//! ordering keys (`sort_order`, `priority`, `routing_weight`) stay authoritative
//! and only their former alphabetical/id tie-breakers move to
//! `created_at DESC, id DESC`.

const SUPPLIER_STORE: &str =
    include_str!("../src/infrastructure/sql/postgres/admin_upstream_store/supplier.rs");
const ACCOUNT_GROUP_STORE: &str =
    include_str!("../src/infrastructure/sql/postgres/admin_upstream_store/account_group.rs");
const ACCOUNT_STORE: &str =
    include_str!("../src/infrastructure/sql/postgres/admin_upstream_store/account.rs");
const ACCOUNT_GROUP_TAG_STORE: &str =
    include_str!("../src/infrastructure/sql/postgres/admin_upstream_store/account_group_tag.rs");
const SUPPLIER_AUTH_STORE: &str =
    include_str!("../src/infrastructure/sql/postgres/admin_upstream_store/supplier_auth.rs");
const ACCOUNT_GROUP_MEMBER_STORE: &str =
    include_str!("../src/infrastructure/sql/postgres/admin_upstream_store/account_group_member.rs");
const SUPPLIER_ENDPOINT_STORE: &str =
    include_str!("../src/infrastructure/sql/postgres/admin_upstream_store/supplier_endpoint.rs");
const ACCOUNT_GROUP_RESOURCE_STORE: &str = include_str!(
    "../src/infrastructure/sql/postgres/admin_upstream_store/account_group_resource.rs"
);
const ACCOUNT_RESOURCE_STORE: &str =
    include_str!("../src/infrastructure/sql/postgres/admin_upstream_store/account_resource.rs");
const SUPPLIER_RESOURCE_STORE: &str =
    include_str!("../src/infrastructure/sql/postgres/admin_upstream_store/supplier_resource.rs");
const ACCOUNT_GROUP_PRICE_STORE: &str =
    include_str!("../src/infrastructure/sql/postgres/admin_upstream_store/account_group_price.rs");
const OFFICIAL_PRICING_READ_STORE: &str =
    include_str!("../src/infrastructure/sql/postgres/official_pricing_catalog_read_store.rs");

#[test]
fn upstream_admin_lists_default_to_newest_first() {
    assert!(SUPPLIER_STORE
        .contains("ORDER BY supplier.sort_order ASC, supplier.created_at DESC, supplier.id DESC"));
    assert!(!SUPPLIER_STORE.contains("supplier.updated_at DESC, supplier.id ASC"));

    // `priority` is the operator-configured routing priority, so it stays the
    // primary key; rows sharing it fall back to newest-first instead of the
    // previous updated_at/id order.
    assert!(ACCOUNT_GROUP_STORE.contains("ORDER BY priority ASC, created_at DESC, id DESC"));
    assert!(!ACCOUNT_GROUP_STORE.contains("priority ASC, updated_at DESC, id ASC"));

    assert!(ACCOUNT_STORE.contains("ORDER BY account.created_at DESC, account.id DESC"));
    assert!(!ACCOUNT_STORE.contains("account.updated_at DESC, account.id ASC"));

    assert!(ACCOUNT_GROUP_TAG_STORE.contains("ORDER BY sort_order ASC, created_at DESC, id DESC"));
    assert!(!ACCOUNT_GROUP_TAG_STORE.contains("sort_order ASC, tag_code ASC, id ASC"));

    assert_eq!(
        2,
        SUPPLIER_AUTH_STORE
            .matches("ORDER BY priority ASC, created_at DESC, id DESC")
            .count(),
        "both the pool list and its transaction reload must share the fallback order"
    );
    assert_eq!(
        2,
        ACCOUNT_GROUP_MEMBER_STORE
            .matches(
                "ORDER BY member.priority ASC, member.routing_weight DESC, member.created_at DESC, member.id DESC"
            )
            .count()
    );
    assert_eq!(
        2,
        SUPPLIER_ENDPOINT_STORE
            .matches(
                "ORDER BY endpoint.priority ASC, endpoint.routing_weight DESC, endpoint.created_at DESC, endpoint.id DESC"
            )
            .count()
    );
    for store in [
        ACCOUNT_GROUP_RESOURCE_STORE,
        ACCOUNT_RESOURCE_STORE,
        SUPPLIER_RESOURCE_STORE,
    ] {
        assert_eq!(
            2,
            store
                .matches("ORDER BY priority ASC, created_at DESC, id DESC")
                .count(),
            "resource bindings keep priority, then newest rows"
        );
        assert!(!store.contains("priority ASC, resource_group_code ASC, resource_code ASC, id ASC"));
    }
    assert_eq!(
        2,
        ACCOUNT_GROUP_PRICE_STORE
            .matches("ORDER BY created_at DESC, id DESC")
            .count(),
        "price rows have no operator sort order and must list newest first"
    );
    assert!(!ACCOUNT_GROUP_PRICE_STORE.contains(
        "ORDER BY catalog_key ASC, meter_code ASC, region_code ASC, provider_code ASC, id ASC"
    ));
}

#[test]
fn official_pricing_lists_default_to_newest_first() {
    assert!(OFFICIAL_PRICING_READ_STORE.contains("ORDER BY created_at DESC, id DESC"));
    assert!(!OFFICIAL_PRICING_READ_STORE
        .contains("ORDER BY product_display_name, resource_code, operation_code"));
    assert!(OFFICIAL_PRICING_READ_STORE.contains("r.created_at"));
    assert!(
        OFFICIAL_PRICING_READ_STORE
            .contains("MAX(created_at) AS latest_created_at, MAX(id) AS latest_id"),
        "a product group's recency comes from its newest rate row"
    );
    assert!(OFFICIAL_PRICING_READ_STORE
        .contains("ORDER BY latest_created_at DESC, latest_id DESC, product_group_key"));
    assert!(OFFICIAL_PRICING_READ_STORE.contains("filtered.created_at DESC, filtered.id DESC"));
}
