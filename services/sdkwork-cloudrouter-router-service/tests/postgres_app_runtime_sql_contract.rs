const POSTGRES_APP_RUNTIME_STORE: &str =
    include_str!("../src/infrastructure/sql/postgres/app_runtime_store.rs");

fn compact_sql(value: &str) -> String {
    value.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn assert_sql_contains(sql: &str, expected: &str) {
    let actual = compact_sql(sql);
    let compact_expected = compact_sql(expected);
    assert!(
        actual.contains(&compact_expected),
        "Postgres app runtime SQL must contain `{expected}`"
    );
}

#[test]
fn runtime_invocation_sql_scopes_every_primary_query_by_trusted_subject() {
    for expected in [
        "WHERE tenant_id = $1",
        "AND organization_id = $2",
        "AND user_id = $3",
        "WHERE tenant_id = $17",
        "AND organization_id = $18",
        "AND user_id = $19",
        "AND uuid = $20",
    ] {
        assert_sql_contains(POSTGRES_APP_RUNTIME_STORE, expected);
    }
}

#[test]
fn runtime_invocation_execution_snapshot_sql_preserves_trusted_user_boundary() {
    for expected in [
        "LEFT JOIN ai_runtime_invocation_detail d",
        "d.request_json::text AS request_json",
        "d.metadata::text AS metadata",
        "AND user_id = $3",
        "AND uuid = $4",
    ] {
        assert_sql_contains(POSTGRES_APP_RUNTIME_STORE, expected);
    }
}

#[test]
fn runtime_invocation_list_select_never_reads_payload_columns() {
    let list_select = POSTGRES_APP_RUNTIME_STORE
        .split("fn invocation_select_sql(")
        .nth(1)
        .expect("invocation_select_sql must exist")
        .split("fn invocation_execution_select_sql(")
        .next()
        .expect("execution selector must follow list selector");
    for forbidden in [
        "request_json",
        "response_json",
        "usage_json",
        "metadata",
        "ai_runtime_invocation_detail",
    ] {
        assert!(
            !list_select.contains(forbidden),
            "runtime invocation list selector must not touch `{forbidden}`; payload belongs to the detail table"
        );
    }
}

#[test]
fn runtime_invocation_writes_keep_the_detail_side_table_in_step() {
    for expected in [
        "INSERT INTO ai_runtime_invocation_detail",
        "ON CONFLICT (invocation_id) DO UPDATE SET",
        "response_json = excluded.response_json",
        "usage_json = excluded.usage_json",
    ] {
        assert_sql_contains(POSTGRES_APP_RUNTIME_STORE, expected);
    }
}

#[test]
fn runtime_invocation_insert_persists_product_user_id() {
    for expected in [
        "organization_id, user_id, conversation_id",
        ".bind(command.subject.user_id)",
        "AND COALESCE(conversation_id, '') = COALESCE($4, '')",
        "AND e.user_id = $4",
        "AND a.user_id = $3 AND runtime_invocation_id = $4",
    ] {
        assert_sql_contains(POSTGRES_APP_RUNTIME_STORE, expected);
    }
}

#[test]
fn runtime_context_validation_uses_string_lifecycle_statuses() {
    for expected in [
        "AND status <> 'deleted'",
        "FROM ai_chat_conversation",
        "FROM ai_chat_turn",
        "FROM ai_chat_item",
        "FROM ai_agent_run",
        "FROM ai_agent_run_step",
    ] {
        assert_sql_contains(POSTGRES_APP_RUNTIME_STORE, expected);
    }
    assert!(
        !POSTGRES_APP_RUNTIME_STORE.contains("status <> 9"),
        "Postgres runtime context validation must not compare string lifecycle status columns to numeric deleted states"
    );
}

#[test]
fn runtime_invocation_list_uses_keyset_cursor_without_window_count() {
    for expected in [
        "ORDER BY created_at DESC, id DESC LIMIT $11",
        "created_at < TIMESTAMPTZ 'epoch' + ($9::bigint * INTERVAL '1 microsecond')",
        "AND id < $10",
        "CAST(TRUNC(EXTRACT(EPOCH FROM created_at) * 1000000) AS BIGINT) AS cursor_created_at_micros",
        "id AS cursor_id",
    ] {
        assert_sql_contains(POSTGRES_APP_RUNTIME_STORE, expected);
    }
    assert!(
        !POSTGRES_APP_RUNTIME_STORE.contains("COUNT(*) OVER()"),
        "runtime invocation list must not compute totals with a COUNT(*) OVER() window"
    );
    assert!(
        !POSTGRES_APP_RUNTIME_STORE.contains("OFFSET $10"),
        "runtime invocation list must not use OFFSET pagination"
    );
}

#[test]
fn runtime_agent_step_context_requires_explicit_trusted_user_id() {
    let compact = compact_sql(POSTGRES_APP_RUNTIME_STORE);

    assert!(
        compact.contains("FROM ai_agent_run_step WHERE tenant_id = $1 AND organization_id = $2 AND user_id = $3 AND uuid = $4"),
        "Postgres Runtime AgentRunStep context validation must require the trusted user id"
    );
    assert!(
        !POSTGRES_APP_RUNTIME_STORE.contains("user_id IS NULL"),
        "Postgres Runtime AgentRunStep context validation must not accept ownerless steps"
    );
}
