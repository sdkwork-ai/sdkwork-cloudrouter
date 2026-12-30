-- Generated from docs/schema-registry/sdkwork-cloudrouter.tables.yaml.
-- Registry version: 0.5.0.
-- Registry SHA-256: fc728f7a95045d601d4435633c8fd8f7633ca815f86f64bcf12031566531883f.
-- Dialect: postgres.
-- Materialize: python -B -m tools.schema_compiler --dialect postgres --materialize.
-- Do not edit by hand; update Schema Registry and regenerate.

CREATE TABLE IF NOT EXISTS ai_account_group_tag (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    tag_code VARCHAR(64) NOT NULL,
    label_i18n JSONB NOT NULL DEFAULT '{}'::jsonb,
    color_token VARCHAR(32) NOT NULL DEFAULT 'slate',
    sort_order INTEGER NOT NULL DEFAULT 100,
    system BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT ck_ai_account_group_tag_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_ai_account_group_tag_code CHECK (tag_code ~ '^[a-z][a-z0-9_]{0,63}$' AND sort_order >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_account_group_tag_code ON ai_account_group_tag (tenant_id, organization_id, tag_code) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_ai_account_group_tag_status ON ai_account_group_tag (tenant_id, organization_id, status, sort_order, id) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS ai_chat_conversation (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    data_scope INTEGER NOT NULL DEFAULT 1,
    status VARCHAR(32) NOT NULL DEFAULT 'active',
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    conversation_code VARCHAR(64) NOT NULL,
    title VARCHAR(256) NOT NULL,
    source_surface VARCHAR(64) NOT NULL DEFAULT 'chat',
    default_provider VARCHAR(128),
    default_model VARCHAR(128),
    agent_id VARCHAR(128),
    agent_session_id VARCHAR(128),
    memory_space_id VARCHAR(128),
    last_message_preview VARCHAR(1024),
    message_count BIGINT NOT NULL DEFAULT 0,
    turn_count BIGINT NOT NULL DEFAULT 0,
    item_count BIGINT NOT NULL DEFAULT 0,
    input_token_total BIGINT NOT NULL DEFAULT 0,
    output_token_total BIGINT NOT NULL DEFAULT 0,
    cached_token_total BIGINT NOT NULL DEFAULT 0,
    reasoning_token_total BIGINT NOT NULL DEFAULT 0,
    cost_amount_total NUMERIC(38, 12) NOT NULL DEFAULT 0,
    currency VARCHAR(10),
    last_turn_id BIGINT,
    last_item_id BIGINT,
    CONSTRAINT ck_ai_chat_conversation_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT ck_ai_chat_conversation_subject_scope CHECK (tenant_id > 0 AND organization_id >= 0 AND user_id > 0),
    CONSTRAINT ck_ai_chat_conversation_status CHECK (status IN ('active', 'archived', 'deleted')),
    CONSTRAINT ck_ai_chat_conversation_non_negative_counts CHECK (message_count >= 0 AND turn_count >= 0 AND item_count >= 0 AND input_token_total >= 0 AND output_token_total >= 0 AND cached_token_total >= 0 AND reasoning_token_total >= 0 AND cost_amount_total >= 0 AND version >= 0),
    CONSTRAINT ck_ai_chat_conversation_last_ids CHECK ((last_turn_id IS NULL OR last_turn_id > 0) AND (last_item_id IS NULL OR last_item_id > 0)),
    CONSTRAINT ck_ai_chat_conversation_currency CHECK (currency IS NULL OR length(trim(currency)) BETWEEN 3 AND 10)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_chat_conversation_scope_id ON ai_chat_conversation (tenant_id, organization_id, user_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_chat_conversation_scope_uuid ON ai_chat_conversation (tenant_id, organization_id, user_id, uuid);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_chat_conversation_scope_code ON ai_chat_conversation (tenant_id, organization_id, user_id, conversation_code);
CREATE INDEX IF NOT EXISTS idx_ai_chat_conversation_user_status_updated ON ai_chat_conversation (tenant_id, organization_id, user_id, status, updated_at, id);

CREATE TABLE IF NOT EXISTS ai_chat_turn (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    conversation_id BIGINT NOT NULL,
    turn_no BIGINT NOT NULL,
    mode VARCHAR(64),
    status VARCHAR(32) NOT NULL DEFAULT 'queued',
    completed_at TIMESTAMPTZ,
    provider VARCHAR(128),
    model VARCHAR(128),
    agent_id VARCHAR(128),
    agent_session_id VARCHAR(128),
    final_output_item_id BIGINT,
    input_token_total BIGINT NOT NULL DEFAULT 0,
    output_token_total BIGINT NOT NULL DEFAULT 0,
    cached_token_total BIGINT NOT NULL DEFAULT 0,
    reasoning_token_total BIGINT NOT NULL DEFAULT 0,
    cost_amount NUMERIC(38, 12),
    currency VARCHAR(10),
    response_snapshot JSONB,
    usage_snapshot JSONB,
    context_snapshot_id BIGINT,
    context_snapshot_count BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT ck_ai_chat_turn_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT fk_ai_chat_turn_conversation FOREIGN KEY (tenant_id, organization_id, user_id, conversation_id) REFERENCES ai_chat_conversation (tenant_id, organization_id, user_id, id) ON DELETE CASCADE,
    CONSTRAINT ck_ai_chat_turn_subject_scope CHECK (tenant_id > 0 AND organization_id >= 0 AND user_id > 0),
    CONSTRAINT ck_ai_chat_turn_status CHECK (status IN ('queued', 'running', 'streaming', 'requires_action', 'completed', 'failed', 'cancelled', 'deleted')),
    CONSTRAINT ck_ai_chat_turn_non_negative_values CHECK (turn_no > 0 AND input_token_total >= 0 AND output_token_total >= 0 AND cached_token_total >= 0 AND reasoning_token_total >= 0 AND (cost_amount IS NULL OR cost_amount >= 0) AND context_snapshot_count >= 0 AND (final_output_item_id IS NULL OR final_output_item_id > 0) AND (context_snapshot_id IS NULL OR context_snapshot_id > 0)),
    CONSTRAINT ck_ai_chat_turn_currency CHECK (currency IS NULL OR length(trim(currency)) BETWEEN 3 AND 10)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_chat_turn_scope_id ON ai_chat_turn (tenant_id, organization_id, user_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_chat_turn_scope_uuid ON ai_chat_turn (tenant_id, organization_id, user_id, uuid);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_chat_turn_scope_conversation_id ON ai_chat_turn (tenant_id, organization_id, user_id, conversation_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_chat_turn_scope_conversation_no ON ai_chat_turn (tenant_id, organization_id, user_id, conversation_id, turn_no);
CREATE INDEX IF NOT EXISTS idx_ai_chat_turn_conversation_created ON ai_chat_turn (tenant_id, organization_id, user_id, conversation_id, created_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_chat_turn_conversation_status ON ai_chat_turn (tenant_id, organization_id, user_id, conversation_id, status, updated_at, id);

CREATE TABLE IF NOT EXISTS ai_runtime_invocation (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    conversation_id VARCHAR(128) NOT NULL DEFAULT '',
    chat_turn_id VARCHAR(128) NOT NULL DEFAULT '',
    chat_item_id VARCHAR(128),
    agent_session_id VARCHAR(128) NOT NULL DEFAULT '',
    agent_run_id VARCHAR(128),
    agent_run_step_id VARCHAR(128),
    invocation_no BIGINT NOT NULL,
    invocation_type VARCHAR(128) NOT NULL,
    runtime VARCHAR(128) NOT NULL,
    endpoint VARCHAR(128),
    attempt_no BIGINT NOT NULL DEFAULT 1,
    status VARCHAR(32) NOT NULL DEFAULT 'running',
    request_id VARCHAR(128),
    trace_id VARCHAR(128),
    provider_response_id VARCHAR(128),
    provider_session_id VARCHAR(128),
    provider_conversation_id VARCHAR(128),
    provider_step_id VARCHAR(128),
    model VARCHAR(128),
    provider VARCHAR(128),
    tool_name VARCHAR(128),
    tool_call_id VARCHAR(128),
    cwd VARCHAR(2048),
    sandbox_policy VARCHAR(128),
    approval_policy VARCHAR(128),
    permission_mode VARCHAR(128),
    streaming BOOLEAN NOT NULL DEFAULT FALSE,
    started_at TIMESTAMPTZ NOT NULL,
    completed_at TIMESTAMPTZ,
    latency_ms BIGINT,
    ttft_ms BIGINT,
    exit_code BIGINT,
    finish_reason VARCHAR(128),
    error_type VARCHAR(128),
    error_code VARCHAR(128),
    error_message_masked VARCHAR(1024),
    request_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    response_json JSONB,
    usage_json JSONB,
    CONSTRAINT ck_ai_runtime_invocation_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT ck_ai_runtime_invocation_subject_scope CHECK (tenant_id > 0 AND organization_id >= 0 AND user_id > 0),
    CONSTRAINT ck_ai_runtime_invocation_sequence CHECK (invocation_no > 0 AND attempt_no > 0),
    CONSTRAINT ck_ai_runtime_invocation_status CHECK (status IN ('pending', 'running', 'streaming', 'completed', 'failed', 'cancelled')),
    CONSTRAINT ck_ai_runtime_invocation_runtime CHECK (length(trim(invocation_type)) > 0 AND length(trim(runtime)) > 0),
    CONSTRAINT ck_ai_runtime_invocation_metrics CHECK ((latency_ms IS NULL OR latency_ms >= 0) AND (ttft_ms IS NULL OR ttft_ms >= 0))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_runtime_invocation_scope_id ON ai_runtime_invocation (tenant_id, organization_id, user_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_runtime_invocation_scope_uuid ON ai_runtime_invocation (tenant_id, organization_id, user_id, uuid);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_runtime_invocation_scope_sequence ON ai_runtime_invocation (tenant_id, organization_id, user_id, conversation_id, chat_turn_id, agent_session_id, invocation_no);
CREATE INDEX IF NOT EXISTS idx_ai_runtime_invocation_user_created ON ai_runtime_invocation (tenant_id, organization_id, user_id, created_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_runtime_invocation_chat_created ON ai_runtime_invocation (tenant_id, organization_id, user_id, conversation_id, chat_turn_id, created_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_runtime_invocation_runtime_status ON ai_runtime_invocation (tenant_id, organization_id, user_id, runtime, status, created_at, id);

CREATE TABLE IF NOT EXISTS ai_chat_context_snapshot (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    status VARCHAR(32) NOT NULL DEFAULT 'active',
    conversation_id BIGINT NOT NULL,
    turn_id BIGINT NOT NULL,
    runtime_invocation_id BIGINT,
    snapshot_no BIGINT NOT NULL,
    strategy VARCHAR(64) NOT NULL,
    included_item_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    excluded_item_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    included_memory_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    excluded_memory_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    memory_pack JSONB NOT NULL DEFAULT '{}'::jsonb,
    memory_token_count BIGINT NOT NULL DEFAULT 0,
    provider_conversation_id VARCHAR(128),
    previous_response_id VARCHAR(128),
    input_token_estimate BIGINT NOT NULL DEFAULT 0,
    truncation_reason VARCHAR(128),
    context_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    CONSTRAINT ck_ai_chat_context_snapshot_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT fk_ai_chat_context_snapshot_turn FOREIGN KEY (tenant_id, organization_id, user_id, conversation_id, turn_id) REFERENCES ai_chat_turn (tenant_id, organization_id, user_id, conversation_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_ai_chat_context_snapshot_invocation FOREIGN KEY (tenant_id, organization_id, user_id, runtime_invocation_id) REFERENCES ai_runtime_invocation (tenant_id, organization_id, user_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_ai_chat_context_snapshot_subject_scope CHECK (tenant_id > 0 AND organization_id >= 0 AND user_id > 0),
    CONSTRAINT ck_ai_chat_context_snapshot_status CHECK (status IN ('active', 'superseded', 'deleted')),
    CONSTRAINT ck_ai_chat_context_snapshot_values CHECK (snapshot_no > 0 AND memory_token_count >= 0 AND input_token_estimate >= 0 AND length(trim(strategy)) > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_chat_context_snapshot_scope_id ON ai_chat_context_snapshot (tenant_id, organization_id, user_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_chat_context_snapshot_scope_uuid ON ai_chat_context_snapshot (tenant_id, organization_id, user_id, uuid);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_chat_context_snapshot_scope_turn_no ON ai_chat_context_snapshot (tenant_id, organization_id, user_id, turn_id, snapshot_no);
CREATE INDEX IF NOT EXISTS idx_ai_chat_context_snapshot_conversation_created ON ai_chat_context_snapshot (tenant_id, organization_id, user_id, conversation_id, created_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_chat_context_snapshot_invocation ON ai_chat_context_snapshot (tenant_id, organization_id, user_id, runtime_invocation_id, id);

CREATE TABLE IF NOT EXISTS ai_chat_item (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    conversation_id BIGINT NOT NULL,
    turn_id BIGINT NOT NULL,
    sequence_no BIGINT NOT NULL,
    item_type VARCHAR(64) NOT NULL,
    role VARCHAR(32),
    direction VARCHAR(16) NOT NULL,
    status VARCHAR(32) NOT NULL,
    content_text TEXT,
    content_json JSONB,
    provider VARCHAR(128),
    model VARCHAR(128),
    runtime_invocation_id VARCHAR(128),
    completed_at TIMESTAMPTZ,
    CONSTRAINT ck_ai_chat_item_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT fk_ai_chat_item_turn FOREIGN KEY (tenant_id, organization_id, user_id, conversation_id, turn_id) REFERENCES ai_chat_turn (tenant_id, organization_id, user_id, conversation_id, id) ON DELETE CASCADE,
    CONSTRAINT ck_ai_chat_item_subject_scope CHECK (tenant_id > 0 AND organization_id >= 0 AND user_id > 0),
    CONSTRAINT ck_ai_chat_item_sequence CHECK (sequence_no > 0),
    CONSTRAINT ck_ai_chat_item_values CHECK (length(trim(item_type)) > 0 AND direction IN ('input', 'output', 'internal') AND (role IS NULL OR role IN ('system', 'developer', 'user', 'assistant', 'tool')) AND status IN ('pending', 'running', 'streaming', 'completed', 'failed', 'cancelled', 'deleted'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_chat_item_scope_id ON ai_chat_item (tenant_id, organization_id, user_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_chat_item_scope_uuid ON ai_chat_item (tenant_id, organization_id, user_id, uuid);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_chat_item_scope_turn_id ON ai_chat_item (tenant_id, organization_id, user_id, conversation_id, turn_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_chat_item_scope_conversation_sequence ON ai_chat_item (tenant_id, organization_id, user_id, conversation_id, sequence_no);
CREATE INDEX IF NOT EXISTS idx_ai_chat_item_turn_direction_status ON ai_chat_item (tenant_id, organization_id, user_id, conversation_id, turn_id, direction, role, status, sequence_no, id);

CREATE TABLE IF NOT EXISTS ai_chat_message (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    conversation_id BIGINT NOT NULL,
    turn_id BIGINT NOT NULL,
    item_id BIGINT NOT NULL,
    message_no BIGINT NOT NULL,
    role VARCHAR(32) NOT NULL,
    message_kind VARCHAR(64) NOT NULL,
    direction VARCHAR(16) NOT NULL,
    status VARCHAR(32) NOT NULL,
    content_text TEXT NOT NULL,
    content_json JSONB,
    model VARCHAR(128),
    provider VARCHAR(128),
    runtime VARCHAR(128),
    runtime_invocation_id VARCHAR(128),
    usage_link_id VARCHAR(64),
    membership_subscription_id VARCHAR(64),
    membership_seat_assignment_id VARCHAR(64),
    membership_seat_no BIGINT,
    membership_subscription_status VARCHAR(32),
    CONSTRAINT ck_ai_chat_message_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT fk_ai_chat_message_item FOREIGN KEY (tenant_id, organization_id, user_id, conversation_id, turn_id, item_id) REFERENCES ai_chat_item (tenant_id, organization_id, user_id, conversation_id, turn_id, id) ON DELETE CASCADE,
    CONSTRAINT ck_ai_chat_message_subject_scope CHECK (tenant_id > 0 AND organization_id >= 0 AND user_id > 0),
    CONSTRAINT ck_ai_chat_message_sequence CHECK (message_no > 0),
    CONSTRAINT ck_ai_chat_message_values CHECK (role IN ('system', 'developer', 'user', 'assistant', 'tool') AND direction IN ('input', 'output', 'internal') AND length(trim(message_kind)) > 0 AND status IN ('pending', 'running', 'streaming', 'completed', 'failed', 'cancelled', 'deleted')),
    CONSTRAINT ck_ai_chat_message_membership_seat CHECK ((membership_seat_no IS NULL OR membership_seat_no > 0) AND (membership_subscription_id IS NULL OR length(trim(membership_subscription_id)) BETWEEN 1 AND 64) AND (membership_seat_assignment_id IS NULL OR length(trim(membership_seat_assignment_id)) BETWEEN 1 AND 64) AND (membership_subscription_status IS NULL OR length(trim(membership_subscription_status)) BETWEEN 1 AND 32) AND (membership_seat_no IS NULL OR membership_seat_assignment_id IS NOT NULL) AND (membership_seat_assignment_id IS NULL OR membership_subscription_id IS NOT NULL) AND (membership_subscription_status IS NULL OR membership_subscription_id IS NOT NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_chat_message_scope_id ON ai_chat_message (tenant_id, organization_id, user_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_chat_message_scope_uuid ON ai_chat_message (tenant_id, organization_id, user_id, uuid);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_chat_message_scope_item_id ON ai_chat_message (tenant_id, organization_id, user_id, item_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_chat_message_scope_conversation_no ON ai_chat_message (tenant_id, organization_id, user_id, conversation_id, message_no);
CREATE INDEX IF NOT EXISTS idx_ai_chat_message_membership_seat ON ai_chat_message (tenant_id, organization_id, membership_seat_assignment_id, id) WHERE membership_seat_assignment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ai_chat_message_turn_status ON ai_chat_message (tenant_id, organization_id, user_id, conversation_id, turn_id, role, direction, status, message_no, id);

CREATE TABLE IF NOT EXISTS ai_chat_message_part (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    message_id BIGINT NOT NULL,
    item_id BIGINT NOT NULL,
    part_no BIGINT NOT NULL,
    part_type VARCHAR(64) NOT NULL,
    text_content TEXT,
    json_content JSONB,
    CONSTRAINT ck_ai_chat_message_part_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT fk_ai_chat_message_part_message_item FOREIGN KEY (tenant_id, organization_id, user_id, item_id, message_id) REFERENCES ai_chat_message (tenant_id, organization_id, user_id, item_id, id) ON DELETE CASCADE,
    CONSTRAINT ck_ai_chat_message_part_subject_scope CHECK (tenant_id > 0 AND organization_id >= 0 AND user_id > 0),
    CONSTRAINT ck_ai_chat_message_part_values CHECK (part_no > 0 AND length(trim(part_type)) > 0 AND (text_content IS NOT NULL OR json_content IS NOT NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_chat_message_part_scope_id ON ai_chat_message_part (tenant_id, organization_id, user_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_chat_message_part_scope_uuid ON ai_chat_message_part (tenant_id, organization_id, user_id, uuid);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_chat_message_part_scope_message_no ON ai_chat_message_part (tenant_id, organization_id, user_id, message_id, part_no);
CREATE INDEX IF NOT EXISTS idx_ai_chat_message_part_item ON ai_chat_message_part (tenant_id, organization_id, user_id, item_id, message_id, part_no, id);

CREATE TABLE IF NOT EXISTS ai_collection_category (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    collection_kind VARCHAR(32) NOT NULL,
    category_code VARCHAR(128) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description VARCHAR(4000) NOT NULL DEFAULT '',
    icon_ref VARCHAR(512) NOT NULL DEFAULT '',
    parent_id BIGINT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT ck_ai_collection_category_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_ai_collection_category_parent FOREIGN KEY (parent_id) REFERENCES ai_collection_category (id) ON DELETE SET NULL,
    CONSTRAINT ck_ai_collection_category_kind CHECK (collection_kind IN ('mixed', 'skill', 'mcp', 'agent', 'plugin')),
    CONSTRAINT ck_ai_collection_category_code CHECK ((category_code ~ '^[a-z0-9][a-z0-9_-]{0,127}$' OR category_code ~ '^[a-z0-9][a-z0-9_-]{0,99}#deleted-[0-9]{1,19}$')),
    CONSTRAINT ck_ai_collection_category_values CHECK (length(trim(name)) > 0 AND sort_order >= 0 AND (parent_id IS NULL OR parent_id > 0))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_collection_category_scope_code ON ai_collection_category (tenant_id, organization_id, collection_kind, category_code);
CREATE INDEX IF NOT EXISTS idx_ai_collection_category_scope_kind ON ai_collection_category (tenant_id, organization_id, collection_kind, sort_order, id);
CREATE INDEX IF NOT EXISTS idx_ai_collection_category_parent ON ai_collection_category (parent_id);

CREATE TABLE IF NOT EXISTS ai_collection (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    collection_key VARCHAR(128) NOT NULL,
    name VARCHAR(255) NOT NULL,
    summary VARCHAR(1024) NOT NULL DEFAULT '',
    description VARCHAR(8000) NOT NULL DEFAULT '',
    icon_ref VARCHAR(512) NOT NULL DEFAULT '',
    cover_ref VARCHAR(512) NOT NULL DEFAULT '',
    screenshot_refs JSONB NOT NULL DEFAULT '[]'::jsonb,
    collection_kind VARCHAR(32) NOT NULL,
    category_id BIGINT,
    visibility VARCHAR(32) NOT NULL DEFAULT 'organization',
    publish_status VARCHAR(32) NOT NULL DEFAULT 'draft',
    published_at TIMESTAMPTZ,
    item_count BIGINT NOT NULL DEFAULT 0,
    tags JSONB NOT NULL DEFAULT '[]'::jsonb,
    featured BOOLEAN NOT NULL DEFAULT false,
    sort_order INTEGER NOT NULL DEFAULT 0,
    owner_user_id BIGINT NOT NULL DEFAULT 0,
    created_by BIGINT NOT NULL DEFAULT 0,
    updated_by BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT ck_ai_collection_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_ai_collection_category FOREIGN KEY (category_id) REFERENCES ai_collection_category (id) ON DELETE RESTRICT,
    CONSTRAINT ck_ai_collection_kind CHECK (collection_kind IN ('mixed', 'skill', 'mcp', 'agent', 'plugin')),
    CONSTRAINT ck_ai_collection_visibility CHECK (visibility IN ('private', 'organization', 'public')),
    CONSTRAINT ck_ai_collection_publish_status CHECK (publish_status IN ('draft', 'published', 'archived')),
    CONSTRAINT ck_ai_collection_values CHECK (length(trim(collection_key)) > 0 AND length(trim(name)) > 0 AND item_count >= 0 AND sort_order >= 0 AND (publish_status <> 'published' OR published_at IS NOT NULL)),
    CONSTRAINT ck_ai_collection_tags_array CHECK (jsonb_typeof(tags) = 'array'),
    CONSTRAINT ck_ai_collection_screenshot_refs_array CHECK (jsonb_typeof(screenshot_refs) = 'array')
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_collection_scope_key ON ai_collection (tenant_id, organization_id, collection_key);
CREATE INDEX IF NOT EXISTS idx_ai_collection_scope_kind_status ON ai_collection (tenant_id, organization_id, collection_kind, publish_status, updated_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_collection_scope_category ON ai_collection (tenant_id, organization_id, category_id, sort_order, id);
CREATE INDEX IF NOT EXISTS idx_ai_collection_scope_featured ON ai_collection (tenant_id, organization_id, featured, sort_order, id);

CREATE TABLE IF NOT EXISTS ai_collection_item (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    collection_id BIGINT NOT NULL,
    collection_kind VARCHAR(32) NOT NULL,
    capability_type VARCHAR(32) NOT NULL,
    capability_key VARCHAR(191) NOT NULL,
    capability_name VARCHAR(255) NOT NULL DEFAULT '',
    capability_version VARCHAR(64) NOT NULL DEFAULT '',
    capability_icon_ref VARCHAR(512) NOT NULL DEFAULT '',
    config JSONB NOT NULL DEFAULT '{}'::jsonb,
    sort_order INTEGER NOT NULL DEFAULT 0,
    enabled BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT ck_ai_collection_item_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_ai_collection_item_collection FOREIGN KEY (collection_id) REFERENCES ai_collection (id) ON DELETE CASCADE,
    CONSTRAINT ck_ai_collection_item_capability_type CHECK (capability_type IN ('skill', 'mcp', 'agent', 'plugin')),
    CONSTRAINT ck_ai_collection_item_kind_matches CHECK (collection_kind IN ('mixed', 'skill', 'mcp', 'agent', 'plugin') AND (collection_kind = 'mixed' OR collection_kind = capability_type)),
    CONSTRAINT ck_ai_collection_item_values CHECK (length(trim(capability_key)) > 0 AND sort_order >= 0),
    CONSTRAINT ck_ai_collection_item_config_object CHECK (jsonb_typeof(config) = 'object')
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_collection_item_capability ON ai_collection_item (collection_id, capability_type, capability_key);
CREATE INDEX IF NOT EXISTS idx_ai_collection_item_order ON ai_collection_item (collection_id, sort_order, id);

CREATE TABLE IF NOT EXISTS ai_collection_release (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    collection_id BIGINT NOT NULL,
    release_no INTEGER NOT NULL,
    name VARCHAR(255) NOT NULL DEFAULT '',
    item_count BIGINT NOT NULL DEFAULT 0,
    item_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
    release_status VARCHAR(32) NOT NULL DEFAULT 'published',
    notes VARCHAR(1024) NOT NULL DEFAULT '',
    published_by BIGINT NOT NULL DEFAULT 0,
    published_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_ai_collection_release_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_ai_collection_release_collection FOREIGN KEY (collection_id) REFERENCES ai_collection (id) ON DELETE CASCADE,
    CONSTRAINT ck_ai_collection_release_values CHECK (release_no > 0 AND item_count >= 0 AND release_status IN ('published', 'revoked')),
    CONSTRAINT ck_ai_collection_release_snapshot_array CHECK (jsonb_typeof(item_snapshot) = 'array')
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_collection_release_order ON ai_collection_release (collection_id, release_no);
CREATE INDEX IF NOT EXISTS idx_ai_collection_release_published ON ai_collection_release (collection_id, published_at, id);

CREATE TABLE IF NOT EXISTS ai_config_change_event (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT,
    request_id VARCHAR(128),
    trace_id VARCHAR(128),
    payload_hash VARCHAR(128),
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    retention_until TIMESTAMPTZ,
    legal_hold BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    config_scope VARCHAR(64) NOT NULL,
    changed_object_type VARCHAR(64),
    changed_object_id BIGINT,
    config_version BIGINT NOT NULL,
    event_status VARCHAR(32) NOT NULL DEFAULT 'pending',
    event_payload JSONB,
    published_at TIMESTAMPTZ,
    publish_attempts INTEGER NOT NULL DEFAULT 0,
    last_error_message VARCHAR(512),
    CONSTRAINT ck_ai_config_change_event_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_config_change_event_uuid ON ai_config_change_event (uuid);
CREATE INDEX IF NOT EXISTS idx_ai_config_change_event_pending ON ai_config_change_event (tenant_id, organization_id, event_status, created_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_config_change_event_scope_version ON ai_config_change_event (tenant_id, organization_id, config_scope, config_version, id);
CREATE INDEX IF NOT EXISTS idx_ai_config_change_event_retention ON ai_config_change_event (retention_until, id);

CREATE TABLE IF NOT EXISTS ai_config_version (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    config_scope VARCHAR(64) NOT NULL,
    config_version BIGINT NOT NULL DEFAULT 0,
    changed_object_type VARCHAR(64),
    changed_object_id BIGINT,
    published_at TIMESTAMPTZ,
    CONSTRAINT ck_ai_config_version_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_config_version_uuid ON ai_config_version (uuid);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_config_version_scope ON ai_config_version (tenant_id, organization_id, config_scope);
CREATE INDEX IF NOT EXISTS idx_ai_config_version_scope_updated ON ai_config_version (tenant_id, organization_id, config_scope, updated_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_config_version_scope_status ON ai_config_version (config_scope, status, deleted_at, id);

CREATE TABLE IF NOT EXISTS ai_metering_async_task (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    user_id BIGINT,
    request_id VARCHAR(128) NOT NULL,
    api_key_id BIGINT NOT NULL,
    task_kind VARCHAR(32) NOT NULL,
    upstream_id VARCHAR(256) NOT NULL,
    catalog_key VARCHAR(256),
    supplier_code VARCHAR(64) NOT NULL,
    account_id BIGINT NOT NULL,
    region_code VARCHAR(64) NOT NULL,
    task_status VARCHAR(32)  NOT NULL DEFAULT 'pending',
    attempts INTEGER NOT NULL DEFAULT 0,
    next_poll_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_error VARCHAR(1024),
    billing_request_id VARCHAR(160),
    usage_snapshot JSONB,
    settled_at TIMESTAMPTZ,
    CONSTRAINT ck_ai_metering_async_task_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_ai_metering_async_task_kind CHECK (task_kind IN ('openai_batch', 'anthropic_batch', 'background_response', 'thread_run')),
    CONSTRAINT ck_ai_metering_async_task_status CHECK (task_status IN ('pending', 'running', 'settled', 'failed', 'expired')),
    CONSTRAINT ck_ai_metering_async_task_attempts CHECK (attempts >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_metering_async_task_uuid ON ai_metering_async_task (uuid) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_metering_async_task_upstream ON ai_metering_async_task (tenant_id, organization_id, task_kind, upstream_id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_metering_async_task_billing_request ON ai_metering_async_task (tenant_id, organization_id, billing_request_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_ai_metering_async_task_due ON ai_metering_async_task (next_poll_at, id) WHERE task_status IN ('pending', 'running');
CREATE INDEX IF NOT EXISTS idx_ai_metering_async_task_tenant_status ON ai_metering_async_task (tenant_id, organization_id, task_status, next_poll_at, id);

CREATE TABLE IF NOT EXISTS ai_metering_request_trace (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT,
    request_id VARCHAR(128) NOT NULL,
    trace_id VARCHAR(128),
    payload_hash VARCHAR(128),
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    retention_until TIMESTAMPTZ,
    legal_hold BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    authorization_organization_id BIGINT,
    billing_organization_id BIGINT,
    application_id VARCHAR(128),
    enterprise_order_id VARCHAR(64),
    enterprise_order_no VARCHAR(64),
    seat_id VARCHAR(64),
    seat_name_snapshot VARCHAR(128),
    seat_assigned_at_epoch_millis BIGINT,
    seat_allocation_method VARCHAR(32),
    seat_policy_id VARCHAR(64),
    user_name_snapshot VARCHAR(200),
    authorization_organization_name_snapshot VARCHAR(200),
    billing_organization_name_snapshot VARCHAR(200),
    usage_attribution_status VARCHAR(32) NOT NULL,
    seat_attribution_status VARCHAR(32) NOT NULL,
    attribution_reason_code VARCHAR(96),
    attribution_resolved_at_epoch_millis BIGINT,
    commerce_order_id VARCHAR(64),
    commerce_subscription_id VARCHAR(64),
    commerce_payment_id VARCHAR(64),
    billing_wallet_id VARCHAR(64),
    membership_subscription_id VARCHAR(64),
    membership_seat_assignment_id VARCHAR(64),
    membership_seat_no BIGINT,
    membership_subscription_status VARCHAR(32),
    organization_member_id VARCHAR(64),
    usage_attribution_schema_version VARCHAR(16) NOT NULL,
    usage_attribution_snapshot JSONB,
    attempt_no INTEGER NOT NULL,
    decision_log_id BIGINT,
    api_key_id BIGINT,
    api_key_name_snapshot VARCHAR(128),
    account_group_id BIGINT,
    account_group_snapshot VARCHAR(128),
    owner_type INTEGER,
    owner_id BIGINT,
    owner_name_snapshot VARCHAR(128),
    supplier_id BIGINT,
    account_id BIGINT,
    account_name_snapshot VARCHAR(128),
    requested_model VARCHAR(256),
    requested_model_catalog_key VARCHAR(256),
    provider_model VARCHAR(256),
    provider_native_model VARCHAR(256),
    gateway_instance_id BIGINT,
    gateway_instance_code_snapshot VARCHAR(128),
    gateway_region_code_snapshot VARCHAR(64),
    gateway_node_name_snapshot VARCHAR(128),
    region_code VARCHAR(64),
    endpoint VARCHAR(256),
    request_path VARCHAR(256),
    http_method VARCHAR(16),
    http_status INTEGER,
    provider_error_code VARCHAR(128),
    error_type VARCHAR(128),
    started_at TIMESTAMPTZ NOT NULL,
    ended_at TIMESTAMPTZ,
    latency_ms INTEGER,
    ttft_ms INTEGER,
    streaming BOOLEAN,
    request_bytes BIGINT,
    response_bytes BIGINT,
    prompt_tokens BIGINT,
    completion_tokens BIGINT,
    cached_tokens BIGINT,
    total_tokens BIGINT,
    request_payload_hash VARCHAR(128),
    response_payload_hash VARCHAR(128),
    error_message_masked VARCHAR(1024),
    reasoning_effort VARCHAR(64),
    client_ip_hash VARCHAR(128),
    client_ip_masked VARCHAR(64),
    client_ip_region VARCHAR(128),
    user_agent_hash VARCHAR(128),
    CONSTRAINT ck_ai_metering_request_trace_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT ck_ai_metering_request_trace_attribution CHECK (usage_attribution_status IN ('resolved', 'unresolved', 'not_applicable', 'legacy_unresolved') AND seat_attribution_status IN ('resolved', 'unresolved', 'not_applicable', 'legacy_unresolved') AND length(trim(usage_attribution_schema_version)) BETWEEN 1 AND 16 AND (authorization_organization_id IS NULL OR authorization_organization_id >= 0) AND (billing_organization_id IS NULL OR billing_organization_id >= 0) AND (seat_assigned_at_epoch_millis IS NULL OR seat_assigned_at_epoch_millis >= 0) AND (attribution_resolved_at_epoch_millis IS NULL OR attribution_resolved_at_epoch_millis >= 0) AND (usage_attribution_status <> 'resolved' OR (attribution_resolved_at_epoch_millis IS NOT NULL AND authorization_organization_id IS NOT NULL AND billing_organization_id IS NOT NULL)) AND (usage_attribution_status = 'legacy_unresolved' OR usage_attribution_snapshot IS NOT NULL) AND (usage_attribution_snapshot IS NULL OR (jsonb_typeof(usage_attribution_snapshot) = 'object' AND usage_attribution_snapshot->>'schemaVersion' = usage_attribution_schema_version AND usage_attribution_snapshot->>'status' = usage_attribution_status AND usage_attribution_snapshot->>'seatStatus' = seat_attribution_status)) AND (seat_attribution_status <> 'resolved' OR usage_attribution_status = 'resolved') AND (seat_attribution_status <> 'resolved' OR (application_id IS NOT NULL AND enterprise_order_id IS NOT NULL AND seat_id IS NOT NULL AND seat_assigned_at_epoch_millis IS NOT NULL AND seat_allocation_method IS NOT NULL)) AND (seat_attribution_status = 'resolved' OR seat_id IS NULL) AND (seat_allocation_method IS NULL OR seat_allocation_method IN ('manual', 'department_auto', 'department_login')) AND (seat_allocation_method <> 'manual' OR seat_policy_id IS NULL) AND (seat_allocation_method NOT IN ('department_auto', 'department_login') OR seat_policy_id IS NOT NULL)),
    CONSTRAINT ck_ai_metering_request_trace_membership_seat CHECK ((membership_seat_no IS NULL OR membership_seat_no > 0) AND (membership_subscription_id IS NULL OR length(trim(membership_subscription_id)) BETWEEN 1 AND 64) AND (membership_seat_assignment_id IS NULL OR length(trim(membership_seat_assignment_id)) BETWEEN 1 AND 64) AND (membership_subscription_status IS NULL OR length(trim(membership_subscription_status)) BETWEEN 1 AND 32) AND (membership_seat_no IS NULL OR membership_seat_assignment_id IS NOT NULL) AND (membership_seat_assignment_id IS NULL OR membership_subscription_id IS NOT NULL) AND (membership_subscription_status IS NULL OR membership_subscription_id IS NOT NULL)),
    CONSTRAINT ck_ai_metering_request_trace_organization_member CHECK (organization_member_id IS NULL OR length(trim(organization_member_id)) BETWEEN 1 AND 64),
    CONSTRAINT ck_ai_metering_request_trace_attempt CHECK (attempt_no >= 1),
    CONSTRAINT ck_ai_metering_request_trace_http_status CHECK (http_status IS NULL OR http_status BETWEEN 100 AND 599),
    CONSTRAINT ck_ai_metering_request_trace_non_negative_metrics CHECK ((latency_ms IS NULL OR latency_ms >= 0) AND (ttft_ms IS NULL OR ttft_ms >= 0) AND (prompt_tokens IS NULL OR prompt_tokens >= 0) AND (completion_tokens IS NULL OR completion_tokens >= 0) AND (cached_tokens IS NULL OR cached_tokens >= 0) AND (total_tokens IS NULL OR total_tokens >= 0))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_metering_request_trace_request_attempt ON ai_metering_request_trace (tenant_id, organization_id, request_id, attempt_no);
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_attribution_user ON ai_metering_request_trace (tenant_id, authorization_organization_id, user_id, started_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_attribution_seat ON ai_metering_request_trace (tenant_id, seat_id, started_at, id) WHERE seat_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_attribution_order ON ai_metering_request_trace (tenant_id, enterprise_order_id, started_at, id) WHERE enterprise_order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_commerce_order ON ai_metering_request_trace (tenant_id, commerce_order_id, started_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_subscription ON ai_metering_request_trace (tenant_id, commerce_subscription_id, started_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_payment ON ai_metering_request_trace (tenant_id, commerce_payment_id, started_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_wallet ON ai_metering_request_trace (tenant_id, billing_wallet_id, started_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_membership_seat ON ai_metering_request_trace (tenant_id, membership_seat_assignment_id, started_at, id) WHERE membership_seat_assignment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_organization_member ON ai_metering_request_trace (tenant_id, organization_member_id, started_at, id) WHERE organization_member_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_tenant_trace ON ai_metering_request_trace (tenant_id, organization_id, trace_id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_api_key_started ON ai_metering_request_trace (tenant_id, organization_id, api_key_id, started_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_model_started ON ai_metering_request_trace (tenant_id, organization_id, requested_model, started_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_tenant_status_started ON ai_metering_request_trace (tenant_id, organization_id, status, started_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_user_status_started ON ai_metering_request_trace (tenant_id, organization_id, user_id, status, started_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_retention ON ai_metering_request_trace (retention_until, id);

CREATE TABLE IF NOT EXISTS ai_metering_request_trace_detail (
    request_trace_id BIGINT NOT NULL PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    organization_id BIGINT NOT NULL DEFAULT 0,
    usage_attribution_snapshot JSONB,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_ai_metering_request_trace_detail_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0)
);

CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_detail_scope ON ai_metering_request_trace_detail (tenant_id, organization_id, request_trace_id);

CREATE TABLE IF NOT EXISTS ai_metering_usage (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT,
    request_id VARCHAR(128) NOT NULL,
    trace_id VARCHAR(128),
    payload_hash VARCHAR(128),
    idempotency_key VARCHAR(128) NOT NULL,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    retention_until TIMESTAMPTZ,
    legal_hold BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    authorization_organization_id BIGINT,
    billing_organization_id BIGINT,
    application_id VARCHAR(128),
    enterprise_order_id VARCHAR(64),
    enterprise_order_no VARCHAR(64),
    seat_id VARCHAR(64),
    seat_name_snapshot VARCHAR(128),
    seat_assigned_at_epoch_millis BIGINT,
    seat_allocation_method VARCHAR(32),
    seat_policy_id VARCHAR(64),
    user_name_snapshot VARCHAR(200),
    authorization_organization_name_snapshot VARCHAR(200),
    billing_organization_name_snapshot VARCHAR(200),
    usage_attribution_status VARCHAR(32) NOT NULL,
    seat_attribution_status VARCHAR(32) NOT NULL,
    attribution_reason_code VARCHAR(96),
    attribution_resolved_at_epoch_millis BIGINT,
    commerce_order_id VARCHAR(64),
    commerce_subscription_id VARCHAR(64),
    commerce_payment_id VARCHAR(64),
    billing_wallet_id VARCHAR(64),
    membership_subscription_id VARCHAR(64),
    membership_seat_assignment_id VARCHAR(64),
    membership_seat_no BIGINT,
    membership_subscription_status VARCHAR(32),
    organization_member_id VARCHAR(64),
    usage_attribution_schema_version VARCHAR(16) NOT NULL,
    usage_attribution_snapshot JSONB,
    decision_log_id BIGINT,
    api_key_id BIGINT,
    api_key_name_snapshot VARCHAR(128),
    account_group_id BIGINT,
    account_group_snapshot VARCHAR(128),
    owner_type INTEGER,
    owner_id BIGINT,
    owner_name_snapshot VARCHAR(128),
    catalog_key VARCHAR(256) NOT NULL,
    requested_model_catalog_key VARCHAR(256),
    model VARCHAR(256),
    provider_native_model VARCHAR(256),
    region_code VARCHAR(64),
    supplier_id BIGINT,
    account_id BIGINT,
    modality INTEGER,
    usage_type INTEGER NOT NULL,
    billing_type INTEGER,
    billing_mode INTEGER,
    billing_meter_id BIGINT,
    billing_meter_code VARCHAR(64) NOT NULL,
    billing_tier VARCHAR(64),
    billable_quantity NUMERIC(38, 12) NOT NULL,
    billable_unit INTEGER,
    unit_size NUMERIC(38, 12),
    prompt_tokens BIGINT,
    completion_tokens BIGINT,
    cached_tokens BIGINT,
    total_tokens BIGINT,
    request_count BIGINT,
    result_count BIGINT,
    item_count BIGINT,
    character_count BIGINT,
    image_count BIGINT,
    audio_seconds NUMERIC(38, 12),
    video_seconds NUMERIC(38, 12),
    storage_byte_hours NUMERIC(38, 12),
    bandwidth_bytes BIGINT,
    base_input_unit_price NUMERIC(38, 12),
    base_output_unit_price NUMERIC(38, 12),
    cache_read_unit_price NUMERIC(38, 12),
    rate_multiplier NUMERIC(38, 12),
    reference_multiplier NUMERIC(38, 12),
    official_reference_amount NUMERIC(38, 12),
    upstream_cost_amount NUMERIC(38, 12),
    customer_charge_amount NUMERIC(38, 12),
    currency VARCHAR(10) NOT NULL,
    pricing_id BIGINT,
    pricing_plan_id BIGINT,
    pricing_plan_code VARCHAR(64),
    pricing_rule_id BIGINT,
    pricing_tier_id BIGINT,
    pricing_snapshot JSONB,
    reasoning_effort VARCHAR(64),
    occurred_at TIMESTAMPTZ NOT NULL,
    settlement_status INTEGER NOT NULL,
    settlement_id BIGINT,
    settled_at TIMESTAMPTZ,
    failure_code VARCHAR(64),
    failure_message VARCHAR(1024),
    debit_points BIGINT,
    original_currency_amount NUMERIC(38, 12),
    original_currency_code VARCHAR(10),
    CONSTRAINT ck_ai_metering_usage_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT ck_ai_metering_usage_non_negative_counts CHECK ((prompt_tokens IS NULL OR prompt_tokens >= 0) AND (completion_tokens IS NULL OR completion_tokens >= 0) AND (cached_tokens IS NULL OR cached_tokens >= 0) AND (total_tokens IS NULL OR total_tokens >= 0) AND (request_count IS NULL OR request_count >= 0) AND (result_count IS NULL OR result_count >= 0) AND (item_count IS NULL OR item_count >= 0) AND (character_count IS NULL OR character_count >= 0) AND (image_count IS NULL OR image_count >= 0)),
    CONSTRAINT ck_ai_metering_usage_non_negative_amounts CHECK (billable_quantity >= 0 AND (audio_seconds IS NULL OR audio_seconds >= 0) AND (video_seconds IS NULL OR video_seconds >= 0) AND (storage_byte_hours IS NULL OR storage_byte_hours >= 0) AND (official_reference_amount IS NULL OR official_reference_amount >= 0) AND (upstream_cost_amount IS NULL OR upstream_cost_amount >= 0) AND (customer_charge_amount IS NULL OR customer_charge_amount >= 0)),
    CONSTRAINT ck_ai_metering_usage_attribution CHECK (usage_attribution_status IN ('resolved', 'unresolved', 'not_applicable', 'legacy_unresolved') AND seat_attribution_status IN ('resolved', 'unresolved', 'not_applicable', 'legacy_unresolved') AND length(trim(usage_attribution_schema_version)) BETWEEN 1 AND 16 AND (authorization_organization_id IS NULL OR authorization_organization_id >= 0) AND (billing_organization_id IS NULL OR billing_organization_id >= 0) AND (seat_assigned_at_epoch_millis IS NULL OR seat_assigned_at_epoch_millis >= 0) AND (attribution_resolved_at_epoch_millis IS NULL OR attribution_resolved_at_epoch_millis >= 0) AND (usage_attribution_status <> 'resolved' OR (attribution_resolved_at_epoch_millis IS NOT NULL AND authorization_organization_id IS NOT NULL AND billing_organization_id IS NOT NULL)) AND (usage_attribution_status = 'legacy_unresolved' OR usage_attribution_snapshot IS NOT NULL) AND (usage_attribution_snapshot IS NULL OR (jsonb_typeof(usage_attribution_snapshot) = 'object' AND usage_attribution_snapshot->>'schemaVersion' = usage_attribution_schema_version AND usage_attribution_snapshot->>'status' = usage_attribution_status AND usage_attribution_snapshot->>'seatStatus' = seat_attribution_status)) AND (seat_attribution_status <> 'resolved' OR usage_attribution_status = 'resolved') AND (seat_attribution_status <> 'resolved' OR (application_id IS NOT NULL AND enterprise_order_id IS NOT NULL AND seat_id IS NOT NULL AND seat_assigned_at_epoch_millis IS NOT NULL AND seat_allocation_method IS NOT NULL)) AND (seat_attribution_status = 'resolved' OR seat_id IS NULL) AND (seat_allocation_method IS NULL OR seat_allocation_method IN ('manual', 'department_auto', 'department_login')) AND (seat_allocation_method <> 'manual' OR seat_policy_id IS NULL) AND (seat_allocation_method NOT IN ('department_auto', 'department_login') OR seat_policy_id IS NOT NULL)),
    CONSTRAINT ck_ai_metering_usage_membership_seat CHECK ((membership_seat_no IS NULL OR membership_seat_no > 0) AND (membership_subscription_id IS NULL OR length(trim(membership_subscription_id)) BETWEEN 1 AND 64) AND (membership_seat_assignment_id IS NULL OR length(trim(membership_seat_assignment_id)) BETWEEN 1 AND 64) AND (membership_subscription_status IS NULL OR length(trim(membership_subscription_status)) BETWEEN 1 AND 32) AND (membership_seat_no IS NULL OR membership_seat_assignment_id IS NOT NULL) AND (membership_seat_assignment_id IS NULL OR membership_subscription_id IS NOT NULL) AND (membership_subscription_status IS NULL OR membership_subscription_id IS NOT NULL)),
    CONSTRAINT ck_ai_metering_usage_organization_member CHECK (organization_member_id IS NULL OR length(trim(organization_member_id)) BETWEEN 1 AND 64),
    CONSTRAINT ck_ai_metering_usage_currency CHECK (length(trim(currency)) BETWEEN 3 AND 10)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_metering_usage_scope_id ON ai_metering_usage (tenant_id, organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_metering_usage_idempotency ON ai_metering_usage (tenant_id, organization_id, idempotency_key);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_metering_usage_request ON ai_metering_usage (tenant_id, organization_id, request_id, usage_type);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_attribution_user ON ai_metering_usage (tenant_id, authorization_organization_id, user_id, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_attribution_seat ON ai_metering_usage (tenant_id, seat_id, occurred_at, id) WHERE seat_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_attribution_order ON ai_metering_usage (tenant_id, enterprise_order_id, occurred_at, id) WHERE enterprise_order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_commerce_order ON ai_metering_usage (tenant_id, commerce_order_id, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_commerce_subscription ON ai_metering_usage (tenant_id, commerce_subscription_id, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_payment ON ai_metering_usage (tenant_id, commerce_payment_id, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_wallet ON ai_metering_usage (tenant_id, billing_wallet_id, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_membership_seat ON ai_metering_usage (tenant_id, membership_seat_assignment_id, occurred_at, id) WHERE membership_seat_assignment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_organization_member ON ai_metering_usage (tenant_id, organization_member_id, occurred_at, id) WHERE organization_member_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_settlement_claim ON ai_metering_usage (settlement_status, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_tenant_occurred ON ai_metering_usage (tenant_id, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_tenant_owner_occurred ON ai_metering_usage (tenant_id, organization_id, owner_type, owner_id, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_api_key_occurred ON ai_metering_usage (tenant_id, organization_id, api_key_id, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_model_occurred ON ai_metering_usage (tenant_id, organization_id, catalog_key, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_pricing_plan_occurred ON ai_metering_usage (tenant_id, organization_id, pricing_plan_id, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_meter_occurred ON ai_metering_usage (tenant_id, organization_id, billing_meter_code, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_settlement_status ON ai_metering_usage (tenant_id, organization_id, settlement_status, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_retention ON ai_metering_usage (retention_until, id);

CREATE TABLE IF NOT EXISTS ai_metering_usage_detail (
    usage_id BIGINT NOT NULL PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    organization_id BIGINT NOT NULL DEFAULT 0,
    pricing_snapshot JSONB,
    usage_attribution_snapshot JSONB,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_ai_metering_usage_detail_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0)
);

CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_detail_scope ON ai_metering_usage_detail (tenant_id, organization_id, usage_id);

CREATE TABLE IF NOT EXISTS ai_metering_usage_ledger_link (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    usage_id BIGINT NOT NULL,
    settlement_id BIGINT NOT NULL,
    request_id VARCHAR(128) NOT NULL,
    ledger_entry_id VARCHAR(64) NOT NULL,
    ledger_account_id VARCHAR(64) NOT NULL,
    transaction_no VARCHAR(128) NOT NULL,
    relation_type VARCHAR(16) NOT NULL,
    CONSTRAINT ck_ai_metering_usage_ledger_link_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_ai_metering_usage_ledger_link_relation CHECK (relation_type IN ('charge', 'adjustment', 'recovery'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_metering_usage_ledger_link_uuid ON ai_metering_usage_ledger_link (uuid);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_metering_usage_ledger_link_scope ON ai_metering_usage_ledger_link (tenant_id, organization_id, usage_id, ledger_entry_id, relation_type);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_ledger_link_entry ON ai_metering_usage_ledger_link (tenant_id, ledger_entry_id, usage_id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_ledger_link_usage ON ai_metering_usage_ledger_link (tenant_id, organization_id, usage_id, relation_type);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_ledger_link_request ON ai_metering_usage_ledger_link (tenant_id, organization_id, request_id, relation_type);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_ledger_link_settlement ON ai_metering_usage_ledger_link (tenant_id, organization_id, settlement_id, usage_id);

CREATE TABLE IF NOT EXISTS ai_model_access_policy (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    scope_type VARCHAR(32) NOT NULL,
    scope_id BIGINT NOT NULL,
    scope_code VARCHAR(64),
    effect VARCHAR(16) NOT NULL,
    vendor_code VARCHAR(64),
    model_pattern VARCHAR(256),
    modalities JSONB NOT NULL DEFAULT '[]'::jsonb,
    priority INTEGER NOT NULL DEFAULT 100,
    description VARCHAR(512),
    CONSTRAINT ck_ai_model_access_policy_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_ai_model_access_policy_scope CHECK (scope_type IN ('supplier', 'account_group')),
    CONSTRAINT ck_ai_model_access_policy_effect CHECK (effect IN ('allow', 'deny') AND priority >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_model_access_policy_uuid ON ai_model_access_policy (uuid) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_model_access_policy_scope_rule ON ai_model_access_policy (tenant_id, organization_id, scope_type, scope_id, effect, vendor_code, model_pattern) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_ai_model_access_policy_scope_status ON ai_model_access_policy (tenant_id, organization_id, scope_type, scope_id, status, priority, id);

CREATE TABLE IF NOT EXISTS ai_model_mapping_rule (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    source_vendor_id BIGINT,
    source_vendor_code VARCHAR(64) NOT NULL DEFAULT '',
    target_vendor_id BIGINT,
    target_vendor_code VARCHAR(64) NOT NULL DEFAULT '',
    mapping_mode VARCHAR(32) NOT NULL DEFAULT 'alias',
    match_type VARCHAR(32) NOT NULL DEFAULT 'exact',
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT ck_ai_model_mapping_rule_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_model_mapping_rule_uuid ON ai_model_mapping_rule (uuid) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_ai_model_mapping_rule_source_vendor ON ai_model_mapping_rule (tenant_id, organization_id, status, enabled, source_vendor_code, id);
CREATE INDEX IF NOT EXISTS idx_ai_model_mapping_rule_target_vendor ON ai_model_mapping_rule (tenant_id, organization_id, status, enabled, target_vendor_code, id);
CREATE INDEX IF NOT EXISTS idx_ai_model_mapping_rule_enabled ON ai_model_mapping_rule (tenant_id, organization_id, status, enabled, id);

CREATE TABLE IF NOT EXISTS ai_model_mapping_rule_binding (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    rule_id BIGINT NOT NULL DEFAULT 0,
    rule_uuid VARCHAR(128),
    binding_type VARCHAR(32) NOT NULL DEFAULT 'global',
    binding_id BIGINT,
    binding_code VARCHAR(128),
    binding_name_snapshot VARCHAR(256),
    sort_order INTEGER NOT NULL DEFAULT 100,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT ck_ai_model_mapping_rule_binding_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_model_mapping_rule_binding_uuid ON ai_model_mapping_rule_binding (uuid) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_model_mapping_rule_binding_target ON ai_model_mapping_rule_binding (tenant_id, organization_id, rule_id, binding_type, binding_id, binding_code) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_ai_model_mapping_rule_binding_rule_lookup ON ai_model_mapping_rule_binding (tenant_id, organization_id, rule_id, status, enabled, sort_order, id);
CREATE INDEX IF NOT EXISTS idx_ai_model_mapping_rule_binding_target_lookup ON ai_model_mapping_rule_binding (tenant_id, organization_id, binding_type, binding_id, binding_code, status, enabled, id);
CREATE INDEX IF NOT EXISTS idx_ai_model_mapping_rule_binding_account_group_lookup ON ai_model_mapping_rule_binding (tenant_id, organization_id, binding_type, binding_code, status, enabled, id);
CREATE INDEX IF NOT EXISTS idx_ai_model_mapping_rule_binding_vendor_lookup ON ai_model_mapping_rule_binding (tenant_id, organization_id, binding_type, binding_code, status, enabled, id);
CREATE INDEX IF NOT EXISTS idx_ai_model_mapping_rule_binding_global_lookup ON ai_model_mapping_rule_binding (tenant_id, organization_id, binding_type, status, enabled, id);

CREATE TABLE IF NOT EXISTS ai_model_mapping_rule_item (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    rule_id BIGINT NOT NULL DEFAULT 0,
    rule_uuid VARCHAR(128),
    source_model VARCHAR(256) NOT NULL DEFAULT '',
    source_catalog_key VARCHAR(256),
    target_model VARCHAR(256) NOT NULL DEFAULT '',
    target_catalog_key VARCHAR(256),
    target_provider_model VARCHAR(256),
    target_provider_native_model VARCHAR(256),
    sort_order INTEGER NOT NULL DEFAULT 100,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT ck_ai_model_mapping_rule_item_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_model_mapping_rule_item_uuid ON ai_model_mapping_rule_item (uuid) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_ai_model_mapping_rule_item_rule_lookup ON ai_model_mapping_rule_item (tenant_id, organization_id, rule_id, status, enabled, sort_order, id);
CREATE INDEX IF NOT EXISTS idx_ai_model_mapping_rule_item_source_lookup ON ai_model_mapping_rule_item (tenant_id, organization_id, source_model, status, enabled, id);
CREATE INDEX IF NOT EXISTS idx_ai_model_mapping_rule_item_target_lookup ON ai_model_mapping_rule_item (tenant_id, organization_id, target_catalog_key, target_model, status, id);

CREATE TABLE IF NOT EXISTS ai_model_provider_setting (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    download_strategy VARCHAR(32) NOT NULL DEFAULT 'organization_pool',
    CONSTRAINT ck_ai_model_provider_setting_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_ai_model_provider_setting_strategy CHECK (download_strategy IN ('organization_pool', 'per_upstream'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_model_provider_setting_scope ON ai_model_provider_setting (tenant_id, organization_id) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS ai_quota_policy (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    policy_code VARCHAR(64),
    name VARCHAR(128),
    subject_type INTEGER,
    subject_id BIGINT,
    subject_ref_hash VARCHAR(128),
    subject_ref_masked VARCHAR(128),
    scope_type INTEGER,
    scope_id BIGINT,
    account_group_id BIGINT,
    model VARCHAR(256),
    quota_period INTEGER,
    quota_unit INTEGER,
    quota_limit NUMERIC(38, 12),
    requests_per_second BIGINT,
    requests_per_minute BIGINT,
    requests_per_day BIGINT,
    tokens_per_minute BIGINT,
    burst_limit NUMERIC(38, 12),
    block_duration_seconds BIGINT,
    reset_mode INTEGER,
    exhausted_at TIMESTAMPTZ,
    effective_from TIMESTAMPTZ,
    effective_to TIMESTAMPTZ,
    CONSTRAINT ck_ai_quota_policy_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_quota_policy_tenant_subject ON ai_quota_policy (tenant_id, organization_id, subject_type, subject_id, quota_period, quota_unit) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_ai_quota_policy_subject_ref ON ai_quota_policy (tenant_id, organization_id, subject_type, subject_ref_hash, status);
CREATE INDEX IF NOT EXISTS idx_ai_quota_policy_model_account_group ON ai_quota_policy (tenant_id, organization_id, model, account_group_id, status);

CREATE TABLE IF NOT EXISTS ai_resource_binding (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    binding_scope VARCHAR(32) NOT NULL,
    supplier_id BIGINT,
    supplier_code VARCHAR(64),
    account_group_id BIGINT,
    account_group_code VARCHAR(64),
    account_id BIGINT,
    account_code VARCHAR(64),
    resource_id BIGINT,
    resource_code VARCHAR(192),
    resource_group_code VARCHAR(128),
    grant_type VARCHAR(16) NOT NULL DEFAULT 'allow',
    priority INTEGER NOT NULL DEFAULT 100,
    effective_from TIMESTAMPTZ,
    effective_to TIMESTAMPTZ,
    CONSTRAINT ck_ai_resource_binding_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_ai_resource_binding_scope CHECK (binding_scope IN ('supplier', 'account_group', 'account')),
    CONSTRAINT ck_ai_resource_binding_grant CHECK (grant_type IN ('allow', 'deny') AND priority >= 0),
    CONSTRAINT ck_ai_resource_binding_target CHECK ((NULLIF(resource_code, '') IS NOT NULL) <> (NULLIF(resource_group_code, '') IS NOT NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_resource_binding_uuid ON ai_resource_binding (uuid);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_resource_binding_scope_resource ON ai_resource_binding (tenant_id, organization_id, binding_scope, supplier_id, account_group_id, account_id, resource_id, resource_code, resource_group_code);
CREATE INDEX IF NOT EXISTS idx_ai_resource_binding_scope_status ON ai_resource_binding (tenant_id, organization_id, binding_scope, status, priority, id);
CREATE INDEX IF NOT EXISTS idx_ai_resource_binding_resource_status ON ai_resource_binding (tenant_id, organization_id, resource_code, status, id);

CREATE TABLE IF NOT EXISTS ai_routing_decision_log (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT,
    request_id VARCHAR(128),
    trace_id VARCHAR(128),
    payload_hash VARCHAR(128),
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    retention_until TIMESTAMPTZ,
    legal_hold BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    api_key_id BIGINT,
    requested_model VARCHAR(256),
    resolved_model VARCHAR(256),
    capability INTEGER,
    selected_supplier_id BIGINT,
    selected_account_id BIGINT,
    selected_credential_id BIGINT,
    decision_mode INTEGER,
    decision_reason JSONB,
    candidate_snapshot JSONB,
    fallback_chain JSONB,
    decision_latency_ms INTEGER,
    CONSTRAINT ck_ai_routing_decision_log_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_routing_decision_log_request ON ai_routing_decision_log (tenant_id, organization_id, request_id);
CREATE INDEX IF NOT EXISTS idx_ai_routing_decision_tenant_model_created ON ai_routing_decision_log (tenant_id, organization_id, requested_model, created_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_routing_decision_log_retention ON ai_routing_decision_log (retention_until, id);

CREATE TABLE IF NOT EXISTS ai_runtime_artifact (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    conversation_id VARCHAR(128) NOT NULL DEFAULT '',
    chat_turn_id VARCHAR(128) NOT NULL DEFAULT '',
    chat_item_id VARCHAR(128),
    agent_session_id VARCHAR(128) NOT NULL DEFAULT '',
    agent_run_id VARCHAR(128),
    agent_run_step_id VARCHAR(128),
    runtime_invocation_id BIGINT NOT NULL,
    artifact_type VARCHAR(64) NOT NULL,
    name VARCHAR(512),
    mime_type VARCHAR(128),
    content_text VARCHAR(262144),
    content_json JSONB,
    drive_uri VARCHAR(1024),
    resource_snapshot JSONB,
    sha256 VARCHAR(64),
    size_bytes BIGINT,
    CONSTRAINT ck_ai_runtime_artifact_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT ck_ai_runtime_artifact_subject_scope CHECK (tenant_id > 0 AND organization_id >= 0 AND user_id > 0),
    CONSTRAINT ck_ai_runtime_artifact_type CHECK (length(trim(artifact_type)) > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_runtime_artifact_scope_id ON ai_runtime_artifact (tenant_id, organization_id, user_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_runtime_artifact_scope_uuid ON ai_runtime_artifact (tenant_id, organization_id, user_id, uuid);
CREATE INDEX IF NOT EXISTS idx_ai_runtime_artifact_invocation_created ON ai_runtime_artifact (tenant_id, organization_id, user_id, runtime_invocation_id, created_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_runtime_artifact_user_created ON ai_runtime_artifact (tenant_id, organization_id, user_id, created_at, id);

CREATE TABLE IF NOT EXISTS ai_runtime_invocation_detail (
    invocation_id BIGINT NOT NULL PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT NOT NULL,
    request_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    response_json JSONB,
    usage_json JSONB,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_ai_runtime_invocation_detail_scope CHECK (tenant_id > 0 AND organization_id >= 0 AND user_id > 0)
);

CREATE INDEX IF NOT EXISTS idx_ai_runtime_invocation_detail_scope ON ai_runtime_invocation_detail (tenant_id, organization_id, user_id, invocation_id);

CREATE TABLE IF NOT EXISTS ai_runtime_invocation_event (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    invocation_id BIGINT NOT NULL,
    conversation_id VARCHAR(128) NOT NULL DEFAULT '',
    chat_turn_id VARCHAR(128) NOT NULL DEFAULT '',
    agent_session_id VARCHAR(128) NOT NULL DEFAULT '',
    agent_run_id VARCHAR(128),
    agent_run_step_id VARCHAR(128),
    event_no BIGINT NOT NULL,
    event_type VARCHAR(64) NOT NULL,
    event_source VARCHAR(64) NOT NULL,
    payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    text_delta VARCHAR(16384),
    CONSTRAINT ck_ai_runtime_invocation_event_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT ck_ai_runtime_invocation_event_subject_scope CHECK (tenant_id > 0 AND organization_id >= 0 AND user_id > 0),
    CONSTRAINT ck_ai_runtime_invocation_event_sequence CHECK (event_no > 0),
    CONSTRAINT ck_ai_runtime_invocation_event_type CHECK (length(trim(event_type)) > 0 AND length(trim(event_source)) > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_runtime_invocation_event_scope_id ON ai_runtime_invocation_event (tenant_id, organization_id, user_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_runtime_invocation_event_scope_uuid ON ai_runtime_invocation_event (tenant_id, organization_id, user_id, uuid);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_runtime_invocation_event_sequence ON ai_runtime_invocation_event (tenant_id, organization_id, user_id, invocation_id, event_no);
CREATE INDEX IF NOT EXISTS idx_ai_runtime_invocation_event_invocation_created ON ai_runtime_invocation_event (tenant_id, organization_id, user_id, invocation_id, created_at, id);

CREATE TABLE IF NOT EXISTS ai_runtime_usage_link (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    conversation_id VARCHAR(128),
    chat_turn_id VARCHAR(128),
    message_id VARCHAR(128),
    runtime_invocation_id VARCHAR(128),
    usage_fact_id BIGINT,
    usage_type VARCHAR(64) NOT NULL,
    provider VARCHAR(128),
    model VARCHAR(128),
    input_tokens BIGINT NOT NULL DEFAULT 0,
    output_tokens BIGINT NOT NULL DEFAULT 0,
    cached_tokens BIGINT NOT NULL DEFAULT 0,
    reasoning_tokens BIGINT NOT NULL DEFAULT 0,
    total_tokens BIGINT NOT NULL DEFAULT 0,
    cost_amount NUMERIC(38, 12),
    currency VARCHAR(10),
    occurred_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_ai_runtime_usage_link_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT ck_ai_runtime_usage_link_subject_scope CHECK (tenant_id > 0 AND organization_id >= 0 AND user_id > 0),
    CONSTRAINT ck_ai_runtime_usage_link_non_negative_values CHECK (input_tokens >= 0 AND output_tokens >= 0 AND cached_tokens >= 0 AND reasoning_tokens >= 0 AND total_tokens >= 0 AND (cost_amount IS NULL OR cost_amount >= 0) AND (usage_fact_id IS NULL OR usage_fact_id > 0)),
    CONSTRAINT ck_ai_runtime_usage_link_usage_type CHECK (length(trim(usage_type)) > 0),
    CONSTRAINT ck_ai_runtime_usage_link_currency CHECK (currency IS NULL OR length(trim(currency)) BETWEEN 3 AND 10)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_runtime_usage_link_scope_id ON ai_runtime_usage_link (tenant_id, organization_id, user_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_runtime_usage_link_scope_uuid ON ai_runtime_usage_link (tenant_id, organization_id, user_id, uuid);
CREATE INDEX IF NOT EXISTS idx_ai_runtime_usage_link_message ON ai_runtime_usage_link (tenant_id, organization_id, user_id, message_id, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_runtime_usage_link_invocation ON ai_runtime_usage_link (tenant_id, organization_id, user_id, runtime_invocation_id, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_runtime_usage_link_usage_fact ON ai_runtime_usage_link (tenant_id, organization_id, user_id, usage_fact_id, id);

CREATE TABLE IF NOT EXISTS ai_upstream_supplier (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    supplier_code VARCHAR(64) NOT NULL,
    supplier_name VARCHAR(128) NOT NULL,
    display_name VARCHAR(128) NOT NULL,
    display_name_i18n JSONB,
    description VARCHAR(512),
    icon_drive_uri VARCHAR(512),
    icon_resource_snapshot JSONB,
    color_token VARCHAR(64),
    docs_url VARCHAR(512),
    website_url VARCHAR(512),
    default_vendor_code VARCHAR(64),
    supported_vendor_codes JSONB NOT NULL DEFAULT '[]'::jsonb,
    supplier_type VARCHAR(32) NOT NULL DEFAULT 'official',
    adapter_code VARCHAR(64) NOT NULL,
    protocol_code VARCHAR(64) NOT NULL,
    protocols JSONB NOT NULL DEFAULT '[]'::jsonb,
    owner_kind VARCHAR(32),
    region_code VARCHAR(64),
    environment INTEGER NOT NULL DEFAULT 1,
    metadata_schema_version VARCHAR(32),
    sort_order INTEGER NOT NULL DEFAULT 100,
    supported_resources JSONB NOT NULL DEFAULT '[]'::jsonb,
    CONSTRAINT ck_ai_upstream_supplier_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_ai_upstream_supplier_type CHECK (supplier_type IN ('official', 'relay')),
    CONSTRAINT ck_ai_upstream_supplier_supported_vendor_codes CHECK (jsonb_typeof(supported_vendor_codes) = 'array')
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_supplier_uuid ON ai_upstream_supplier (uuid);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_supplier_tenant_code ON ai_upstream_supplier (tenant_id, organization_id, supplier_code);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_supplier_scope_id ON ai_upstream_supplier (tenant_id, organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_supplier_scope_identity ON ai_upstream_supplier (tenant_id, organization_id, id, supplier_code);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_supplier_status_sort ON ai_upstream_supplier (tenant_id, organization_id, status, sort_order, id);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_supplier_adapter_status ON ai_upstream_supplier (tenant_id, organization_id, adapter_code, protocol_code, status, id);

CREATE TABLE IF NOT EXISTS ai_upstream_supplier_endpoint (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    supplier_id BIGINT NOT NULL,
    supplier_code VARCHAR(64) NOT NULL,
    endpoint_code VARCHAR(64) NOT NULL,
    endpoint_name VARCHAR(128) NOT NULL,
    base_url VARCHAR(512) NOT NULL,
    protocol_code VARCHAR(64),
    region_code VARCHAR(64),
    environment INTEGER NOT NULL DEFAULT 1,
    priority INTEGER NOT NULL DEFAULT 100,
    routing_weight INTEGER NOT NULL DEFAULT 100,
    timeout_ms INTEGER,
    CONSTRAINT ck_ai_upstream_supplier_endpoint_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_ai_upstream_supplier_endpoint_supplier FOREIGN KEY (tenant_id, organization_id, supplier_id, supplier_code) REFERENCES ai_upstream_supplier (tenant_id, organization_id, id, supplier_code) ON DELETE RESTRICT,
    CONSTRAINT ck_ai_upstream_supplier_endpoint_values CHECK (priority >= 0 AND routing_weight >= 0 AND (timeout_ms IS NULL OR timeout_ms > 0))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_supplier_endpoint_uuid ON ai_upstream_supplier_endpoint (uuid);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_supplier_endpoint_tenant_code ON ai_upstream_supplier_endpoint (tenant_id, organization_id, supplier_id, endpoint_code);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_supplier_endpoint_scope_id ON ai_upstream_supplier_endpoint (tenant_id, organization_id, supplier_id, id);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_supplier_endpoint_supplier_status ON ai_upstream_supplier_endpoint (tenant_id, organization_id, supplier_id, status, priority, routing_weight, id);

CREATE TABLE IF NOT EXISTS ai_upstream_supplier_auth_method (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    supplier_id BIGINT NOT NULL,
    supplier_code VARCHAR(64) NOT NULL,
    auth_method_code VARCHAR(64) NOT NULL,
    auth_method_name VARCHAR(128) NOT NULL,
    auth_type VARCHAR(64) NOT NULL,
    config_schema JSONB NOT NULL DEFAULT '{}'::jsonb,
    runtime_auth_config JSONB NOT NULL,
    priority INTEGER NOT NULL DEFAULT 100,
    CONSTRAINT ck_ai_upstream_supplier_auth_method_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_ai_upstream_supplier_auth_method_supplier FOREIGN KEY (tenant_id, organization_id, supplier_id, supplier_code) REFERENCES ai_upstream_supplier (tenant_id, organization_id, id, supplier_code) ON DELETE RESTRICT,
    CONSTRAINT ck_ai_upstream_supplier_auth_method_type CHECK (auth_type IN ('api_key', 'bearer_token', 'custom') AND priority >= 0),
    CONSTRAINT ck_ai_upstream_supplier_auth_method_runtime_auth_config CHECK (jsonb_typeof(runtime_auth_config) = 'object')
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_supplier_auth_method_uuid ON ai_upstream_supplier_auth_method (uuid);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_supplier_auth_method_supplier_code ON ai_upstream_supplier_auth_method (tenant_id, organization_id, supplier_id, auth_method_code);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_supplier_auth_method_supplier_status ON ai_upstream_supplier_auth_method (tenant_id, organization_id, supplier_id, status, priority, id);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_supplier_auth_method_type_status ON ai_upstream_supplier_auth_method (tenant_id, organization_id, auth_type, status, id);

CREATE TABLE IF NOT EXISTS ai_upstream_account (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    supplier_id BIGINT NOT NULL,
    supplier_code VARCHAR(64) NOT NULL,
    preferred_endpoint_id BIGINT,
    account_code VARCHAR(64) NOT NULL,
    account_name VARCHAR(128) NOT NULL,
    account_type VARCHAR(32) NOT NULL DEFAULT 'standard',
    auth_method_code VARCHAR(64) NOT NULL,
    external_account_id VARCHAR(128),
    credential_rotation_policy JSONB,
    credential_rotation_strategy VARCHAR(64) NOT NULL DEFAULT 'default',
    environment INTEGER,
    region_code VARCHAR(64),
    quota_unit INTEGER,
    quota_limit NUMERIC(38, 12),
    quota_used NUMERIC(38, 12),
    upstream_balance_amount NUMERIC(38, 12),
    upstream_balance_currency VARCHAR(10),
    contract_cost_multiplier NUMERIC(38, 12) NOT NULL DEFAULT 1,
    billing_mode VARCHAR(32) NOT NULL DEFAULT 'prepay',
    mock_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    billing_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    last_balance_checked_at TIMESTAMPTZ,
    last_rotated_at TIMESTAMPTZ,
    next_rotate_at TIMESTAMPTZ,
    rpm_limit BIGINT,
    timeout_ms INTEGER,
    retry_policy JSONB,
    circuit_breaker_policy JSONB,
    proxy_id BIGINT,
    risk_level INTEGER,
    CONSTRAINT ck_ai_upstream_account_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_ai_upstream_account_supplier FOREIGN KEY (tenant_id, organization_id, supplier_id, supplier_code) REFERENCES ai_upstream_supplier (tenant_id, organization_id, id, supplier_code) ON DELETE RESTRICT,
    CONSTRAINT fk_ai_upstream_account_preferred_endpoint FOREIGN KEY (tenant_id, organization_id, supplier_id, preferred_endpoint_id) REFERENCES ai_upstream_supplier_endpoint (tenant_id, organization_id, supplier_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_ai_upstream_account_auth_method FOREIGN KEY (tenant_id, organization_id, supplier_id, auth_method_code) REFERENCES ai_upstream_supplier_auth_method (tenant_id, organization_id, supplier_id, auth_method_code) ON DELETE RESTRICT,
    CONSTRAINT ck_ai_upstream_account_financial_values CHECK (contract_cost_multiplier > 0 AND (quota_limit IS NULL OR quota_limit >= 0) AND (quota_used IS NULL OR quota_used >= 0) AND (upstream_balance_amount IS NULL OR upstream_balance_amount >= 0)),
    CONSTRAINT ck_ai_upstream_account_timeout CHECK (timeout_ms IS NULL OR timeout_ms > 0),
    CONSTRAINT ck_ai_upstream_account_billing_mode CHECK (billing_mode IN ('prepay', 'postpay'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_account_uuid ON ai_upstream_account (uuid);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_account_tenant_code ON ai_upstream_account (tenant_id, organization_id, account_code);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_account_scope_id ON ai_upstream_account (tenant_id, organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_account_scope_auth_method ON ai_upstream_account (tenant_id, organization_id, id, auth_method_code);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_account_supplier_status ON ai_upstream_account (tenant_id, organization_id, supplier_id, status, id);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_account_preferred_endpoint ON ai_upstream_account (tenant_id, organization_id, preferred_endpoint_id, status, id);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_account_mock_enabled ON ai_upstream_account (tenant_id, organization_id) WHERE mock_enabled AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_ai_upstream_account_billing_disabled ON ai_upstream_account (tenant_id, organization_id) WHERE NOT billing_enabled AND deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS ai_upstream_account_credential (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    account_id BIGINT NOT NULL,
    auth_method_code VARCHAR(64) NOT NULL,
    credential_name VARCHAR(128) NOT NULL,
    secret_ciphertext TEXT NOT NULL,
    secret_key_id VARCHAR(64) NOT NULL,
    secret_fingerprint VARCHAR(128) NOT NULL,
    masked_label VARCHAR(128),
    credential_version BIGINT NOT NULL DEFAULT 1,
    priority INTEGER NOT NULL DEFAULT 100,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    expires_at TIMESTAMPTZ,
    last_rotated_at TIMESTAMPTZ,
    last_verified_at TIMESTAMPTZ,
    last_used_at TIMESTAMPTZ,
    CONSTRAINT ck_ai_upstream_account_credential_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_ai_upstream_account_credential_account FOREIGN KEY (tenant_id, organization_id, account_id, auth_method_code) REFERENCES ai_upstream_account (tenant_id, organization_id, id, auth_method_code) ON DELETE RESTRICT,
    CONSTRAINT ck_ai_upstream_account_credential_version CHECK (credential_version > 0 AND priority >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_account_credential_uuid ON ai_upstream_account_credential (uuid);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_account_credential_version ON ai_upstream_account_credential (tenant_id, organization_id, account_id, credential_version);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_account_credential_account ON ai_upstream_account_credential (tenant_id, organization_id, account_id, status, is_active, priority, id);

CREATE TABLE IF NOT EXISTS ai_upstream_account_group (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    group_code VARCHAR(64) NOT NULL,
    group_name VARCHAR(128) NOT NULL,
    group_name_i18n JSONB,
    description VARCHAR(512),
    group_type VARCHAR(32) NOT NULL DEFAULT 'mixed',
    routing_strategy VARCHAR(32) NOT NULL DEFAULT 'least_cost',
    fallback_mode VARCHAR(32) NOT NULL DEFAULT 'sequential',
    priority INTEGER NOT NULL DEFAULT 100,
    quota_policy_id BIGINT,
    rate_limit_policy_id BIGINT,
    environment INTEGER,
    pricing_plan_id BIGINT,
    pricing_plan_code VARCHAR(64),
    sale_multiplier NUMERIC(38, 12) NOT NULL DEFAULT 1,
    billing_type INTEGER,
    capacity_limit BIGINT,
    allowed_origin JSONB,
    vendor_code VARCHAR(64),
    supported_vendors JSONB NOT NULL DEFAULT '[]'::jsonb,
    supported_models JSONB NOT NULL DEFAULT '[]'::jsonb,
    modalities JSONB NOT NULL DEFAULT '[]'::jsonb,
    tags JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    billing_time_zone VARCHAR(64) NOT NULL DEFAULT '',
    billing_peak_windows JSONB NOT NULL DEFAULT '[]'::jsonb,
    billing_holiday_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
    CONSTRAINT ck_ai_upstream_account_group_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_ai_upstream_account_group_type CHECK (group_type IN ('mixed', 'llm', 'image', 'video', 'audio', 'music', 'other')),
    CONSTRAINT ck_ai_upstream_account_group_routing_strategy CHECK (routing_strategy IN ('weighted', 'round_robin', 'least_latency', 'least_cost', 'quality_first', 'failover')),
    CONSTRAINT ck_ai_upstream_account_group_fallback_mode CHECK (fallback_mode IN ('none', 'sequential', 'same_supplier', 'cross_supplier')),
    CONSTRAINT ck_ai_upstream_account_group_financial_values CHECK (sale_multiplier > 0 AND priority >= 0 AND (capacity_limit IS NULL OR capacity_limit >= 0)),
    CONSTRAINT ck_ai_upstream_account_group_billing_time_zone CHECK (billing_time_zone = '' OR (billing_time_zone ~ '^[A-Za-z][A-Za-z0-9_+-]*(/[A-Za-z0-9_+-]+)*$' AND CHAR_LENGTH(billing_time_zone) <= 64)),
    CONSTRAINT ck_ai_upstream_account_group_billing_schedule_shape CHECK (JSONB_TYPEOF(billing_peak_windows) = 'array' AND JSONB_TYPEOF(billing_holiday_dates) = 'array')
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_account_group_uuid ON ai_upstream_account_group (uuid);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_account_group_tenant_code ON ai_upstream_account_group (tenant_id, organization_id, group_code);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_account_group_tags ON ai_upstream_account_group (tags);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_account_group_default_per_tenant ON ai_upstream_account_group (tenant_id, organization_id) WHERE is_default AND deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_account_group_scope_id ON ai_upstream_account_group (tenant_id, organization_id, id);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_account_group_tenant_status_updated ON ai_upstream_account_group (tenant_id, organization_id, status, updated_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_account_group_pricing ON ai_upstream_account_group (tenant_id, organization_id, pricing_plan_id, status, updated_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_account_group_supported_vendors ON ai_upstream_account_group (supported_vendors);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_account_group_vendor ON ai_upstream_account_group (tenant_id, organization_id, vendor_code, status, id);

CREATE TABLE IF NOT EXISTS ai_upstream_account_group_member (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    account_group_id BIGINT NOT NULL,
    account_id BIGINT NOT NULL,
    priority INTEGER NOT NULL DEFAULT 100,
    routing_weight INTEGER NOT NULL DEFAULT 100,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    supported_models JSONB NOT NULL DEFAULT '[]'::jsonb,
    effective_from TIMESTAMPTZ,
    effective_to TIMESTAMPTZ,
    CONSTRAINT ck_ai_upstream_account_group_member_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_ai_upstream_account_group_member_group FOREIGN KEY (tenant_id, organization_id, account_group_id) REFERENCES ai_upstream_account_group (tenant_id, organization_id, id) ON DELETE RESTRICT,
    CONSTRAINT fk_ai_upstream_account_group_member_account FOREIGN KEY (tenant_id, organization_id, account_id) REFERENCES ai_upstream_account (tenant_id, organization_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_ai_upstream_account_group_member_non_negative_weighting CHECK (priority >= 0 AND routing_weight >= 0),
    CONSTRAINT ck_ai_upstream_account_group_member_supported_models CHECK (jsonb_typeof(supported_models) = 'array'),
    CONSTRAINT ck_ai_upstream_account_group_member_effective_interval CHECK (effective_to IS NULL OR effective_from IS NULL OR effective_to > effective_from)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_account_group_member_uuid ON ai_upstream_account_group_member (uuid);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_account_group_member ON ai_upstream_account_group_member (tenant_id, organization_id, account_group_id, account_id);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_account_group_member_status ON ai_upstream_account_group_member (tenant_id, organization_id, status, account_group_id, priority, id);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_account_group_member_group ON ai_upstream_account_group_member (tenant_id, organization_id, account_group_id, status, priority, routing_weight, id);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_account_group_member_account ON ai_upstream_account_group_member (tenant_id, organization_id, account_id, status, id);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_account_group_member_active_group ON ai_upstream_account_group_member (tenant_id, organization_id, account_group_id, priority, routing_weight, id) WHERE deleted_at IS NULL AND status = 1 AND enabled;
CREATE INDEX IF NOT EXISTS idx_ai_upstream_account_group_member_active_account ON ai_upstream_account_group_member (tenant_id, organization_id, account_id, account_group_id) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS ai_upstream_account_group_metric_snapshot (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    source_type VARCHAR(128),
    source_id BIGINT,
    source_version BIGINT NOT NULL,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    rebuild_version BIGINT NOT NULL DEFAULT 0,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    account_group_id BIGINT NOT NULL,
    group_code VARCHAR(64),
    account_available_count BIGINT,
    account_total_count BIGINT,
    capacity_used NUMERIC(38, 12),
    capacity_limit NUMERIC(38, 12),
    request_count_today BIGINT,
    request_count_total BIGINT,
    usage_amount_today NUMERIC(38, 12),
    usage_amount_total NUMERIC(38, 12),
    health_status INTEGER,
    snapshot_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_ai_upstream_account_group_metric_snapshot_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT ck_ai_upstream_account_group_metric_counts CHECK ((account_available_count IS NULL OR account_available_count >= 0) AND (account_total_count IS NULL OR account_total_count >= 0) AND (request_count_today IS NULL OR request_count_today >= 0) AND (request_count_total IS NULL OR request_count_total >= 0)),
    CONSTRAINT ck_ai_upstream_account_group_metric_amounts CHECK ((capacity_used IS NULL OR capacity_used >= 0) AND (capacity_limit IS NULL OR capacity_limit >= 0) AND (usage_amount_today IS NULL OR usage_amount_today >= 0) AND (usage_amount_total IS NULL OR usage_amount_total >= 0))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_account_group_metric_snapshot_uuid ON ai_upstream_account_group_metric_snapshot (uuid);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_account_group_metric_snapshot ON ai_upstream_account_group_metric_snapshot (tenant_id, organization_id, account_group_id, snapshot_at);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_account_group_metric_tenant_status ON ai_upstream_account_group_metric_snapshot (tenant_id, organization_id, status, snapshot_at, id);

CREATE TABLE IF NOT EXISTS ai_upstream_account_health_state (
    id BIGINT NOT NULL PRIMARY KEY,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    account_id BIGINT NOT NULL,
    health_status INTEGER NOT NULL DEFAULT 0,
    last_latency_ms INTEGER,
    consecutive_error_count BIGINT NOT NULL DEFAULT 0,
    last_verified_at TIMESTAMPTZ,
    last_used_at TIMESTAMPTZ,
    last_success_at TIMESTAMPTZ,
    last_failure_at TIMESTAMPTZ,
    CONSTRAINT ck_ai_upstream_account_health_state_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_ai_upstream_account_health_state_account FOREIGN KEY (tenant_id, organization_id, account_id) REFERENCES ai_upstream_account (tenant_id, organization_id, id) ON DELETE CASCADE,
    CONSTRAINT ck_ai_upstream_account_health_state_identity CHECK (id = account_id),
    CONSTRAINT ck_ai_upstream_account_health_state_values CHECK (health_status IN (0, 1, 2) AND (last_latency_ms IS NULL OR last_latency_ms >= 0) AND consecutive_error_count >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_account_health_state_scope ON ai_upstream_account_health_state (tenant_id, organization_id, account_id);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_account_health_state_health ON ai_upstream_account_health_state (tenant_id, organization_id, health_status, updated_at, account_id);

CREATE TABLE IF NOT EXISTS ai_upstream_object_route (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    api_key_id BIGINT,
    account_group_id BIGINT,
    object_type VARCHAR(64) NOT NULL,
    object_id VARCHAR(256) NOT NULL,
    object_key_hash VARCHAR(128) NOT NULL,
    parent_object_type VARCHAR(64),
    parent_object_id VARCHAR(256),
    supplier_code VARCHAR(64),
    account_id BIGINT NOT NULL,
    vendor_code VARCHAR(64),
    api_code VARCHAR(128),
    catalog_key VARCHAR(256),
    provider_model VARCHAR(256),
    region_code VARCHAR(64),
    sticky_scope VARCHAR(64),
    expires_at TIMESTAMPTZ,
    last_seen_at TIMESTAMPTZ,
    CONSTRAINT ck_ai_upstream_object_route_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_object_route_uuid ON ai_upstream_object_route (uuid) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_object_route_object ON ai_upstream_object_route (tenant_id, organization_id, object_type, object_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_ai_upstream_object_route_fast ON ai_upstream_object_route (tenant_id, organization_id, object_key_hash, status, id);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_object_route_parent ON ai_upstream_object_route (tenant_id, organization_id, parent_object_type, parent_object_id, status, id);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_object_route_account ON ai_upstream_object_route (tenant_id, organization_id, account_group_id, account_id, status, id);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_object_route_expiry ON ai_upstream_object_route (tenant_id, organization_id, expires_at, status, id);

CREATE TABLE IF NOT EXISTS ai_upstream_supplier_endpoint_health_state (
    id BIGINT NOT NULL PRIMARY KEY,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    supplier_id BIGINT NOT NULL,
    endpoint_id BIGINT NOT NULL,
    health_status INTEGER NOT NULL DEFAULT 0,
    last_latency_ms INTEGER,
    consecutive_error_count BIGINT NOT NULL DEFAULT 0,
    last_checked_at TIMESTAMPTZ,
    last_success_at TIMESTAMPTZ,
    last_failure_at TIMESTAMPTZ,
    CONSTRAINT ck_ai_upstream_supplier_endpoint_health_state_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_ai_upstream_supplier_endpoint_health_state_endpoint FOREIGN KEY (tenant_id, organization_id, supplier_id, endpoint_id) REFERENCES ai_upstream_supplier_endpoint (tenant_id, organization_id, supplier_id, id) ON DELETE CASCADE,
    CONSTRAINT ck_ai_upstream_supplier_endpoint_health_state_identity CHECK (id = endpoint_id),
    CONSTRAINT ck_ai_upstream_supplier_endpoint_health_state_values CHECK (health_status IN (0, 1, 2) AND (last_latency_ms IS NULL OR last_latency_ms >= 0) AND consecutive_error_count >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_supplier_endpoint_health_state_scope ON ai_upstream_supplier_endpoint_health_state (tenant_id, organization_id, endpoint_id);
CREATE INDEX IF NOT EXISTS idx_ai_upstream_supplier_endpoint_health_state_health ON ai_upstream_supplier_endpoint_health_state (tenant_id, organization_id, health_status, updated_at, endpoint_id);

CREATE TABLE IF NOT EXISTS ai_user_account_group_route (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    user_id BIGINT NOT NULL,
    scope_type VARCHAR(16) NOT NULL,
    modality VARCHAR(32) NOT NULL DEFAULT '',
    vendor_code VARCHAR(128) NOT NULL DEFAULT '',
    model VARCHAR(200) NOT NULL DEFAULT '',
    account_group_id BIGINT NOT NULL,
    account_group_code VARCHAR(128) NOT NULL DEFAULT '',
    priority INTEGER NOT NULL DEFAULT 100,
    CONSTRAINT ck_ai_user_account_group_route_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_ai_user_account_group_route_user CHECK (user_id > 0),
    CONSTRAINT ck_ai_user_account_group_route_scope CHECK (scope_type IN ('model', 'vendor', 'modality') AND modality IN ('', 'text', 'image', 'video', 'audio', 'music') AND priority >= 0 AND ((scope_type = 'modality' AND vendor_code = '' AND model = '' AND modality <> '') OR (scope_type = 'vendor' AND vendor_code <> '' AND model = '') OR (scope_type = 'model' AND model <> '')))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_user_account_group_route_scope_group ON ai_user_account_group_route (tenant_id, organization_id, user_id, scope_type, modality, vendor_code, model, account_group_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_ai_user_account_group_route_user ON ai_user_account_group_route (tenant_id, organization_id, user_id, id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_ai_user_account_group_route_group ON ai_user_account_group_route (account_group_id, id) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS cloudrouter_pricing_plan (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    plan_code VARCHAR(96) NOT NULL,
    plan_name VARCHAR(256) NOT NULL,
    base_price_side VARCHAR(32) NOT NULL,
    currency_code VARCHAR(10) NOT NULL,
    fallback_policy VARCHAR(32) NOT NULL,
    rounding_mode VARCHAR(32) NOT NULL,
    minimum_charge_amount NUMERIC(38, 12) NOT NULL,
    effective_from TIMESTAMPTZ NOT NULL,
    effective_to TIMESTAMPTZ,
    CONSTRAINT ck_cloudrouter_pricing_plan_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_cloudrouter_pricing_plan_minimum CHECK (minimum_charge_amount >= 0),
    CONSTRAINT ck_cloudrouter_pricing_plan_interval CHECK (effective_to IS NULL OR effective_to > effective_from),
    CONSTRAINT ck_cloudrouter_pricing_plan_base_side CHECK (base_price_side IN ('official_reference', 'upstream_cost', 'customer_charge', 'internal_transfer')),
    CONSTRAINT ck_cloudrouter_pricing_plan_fallback CHECK (fallback_policy = 'fail_closed'),
    CONSTRAINT ck_cloudrouter_pricing_plan_rounding CHECK (rounding_mode IN ('half_up', 'half_even', 'up', 'down')),
    CONSTRAINT ck_cloudrouter_pricing_plan_currency CHECK (currency_code ~ '^[A-Z]{3}$')
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_pricing_plan_uuid ON cloudrouter_pricing_plan (uuid) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_pricing_plan_scope_id ON cloudrouter_pricing_plan (tenant_id, organization_id, id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_pricing_plan_code ON cloudrouter_pricing_plan (tenant_id, organization_id, plan_code) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_cloudrouter_pricing_plan_scope_reference ON cloudrouter_pricing_plan (tenant_id, organization_id, id);

CREATE TABLE IF NOT EXISTS cloudrouter_account_rate_card (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    subject_type VARCHAR(32) NOT NULL,
    subject_id BIGINT,
    subject_code VARCHAR(160),
    pricing_plan_tenant_id BIGINT NOT NULL,
    pricing_plan_organization_id BIGINT NOT NULL,
    pricing_plan_id BIGINT NOT NULL,
    priority INTEGER NOT NULL,
    effective_from TIMESTAMPTZ NOT NULL,
    effective_to TIMESTAMPTZ,
    CONSTRAINT ck_cloudrouter_account_rate_card_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_cloudrouter_account_rate_card_plan FOREIGN KEY (pricing_plan_tenant_id, pricing_plan_organization_id, pricing_plan_id) REFERENCES cloudrouter_pricing_plan (tenant_id, organization_id, id),
    CONSTRAINT ck_cloudrouter_account_rate_card_subject CHECK ((subject_id IS NOT NULL AND subject_code IS NULL) OR (subject_id IS NULL AND subject_code IS NOT NULL)),
    CONSTRAINT ck_cloudrouter_account_rate_card_subject_type CHECK (subject_type IN ('default', 'api_key', 'account_group', 'account', 'user', 'organization')),
    CONSTRAINT ck_cloudrouter_account_rate_card_interval CHECK (effective_to IS NULL OR effective_to > effective_from)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_account_rate_card_uuid ON cloudrouter_account_rate_card (uuid) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_account_rate_card_scope_id ON cloudrouter_account_rate_card (tenant_id, organization_id, id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_account_rate_card_subject_id ON cloudrouter_account_rate_card (tenant_id, organization_id, subject_type, subject_id, pricing_plan_tenant_id, pricing_plan_organization_id, pricing_plan_id) WHERE subject_id IS NOT NULL AND deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_account_rate_card_subject_code ON cloudrouter_account_rate_card (tenant_id, organization_id, subject_type, subject_code, pricing_plan_tenant_id, pricing_plan_organization_id, pricing_plan_id) WHERE subject_code IS NOT NULL AND deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_cloudrouter_account_rate_card_scope_reference ON cloudrouter_account_rate_card (tenant_id, organization_id, id);
CREATE INDEX IF NOT EXISTS idx_cloudrouter_account_rate_card_resolve ON cloudrouter_account_rate_card (tenant_id, organization_id, subject_type, subject_id, status, priority, effective_from, id);
CREATE INDEX IF NOT EXISTS idx_cloudrouter_account_rate_card_code ON cloudrouter_account_rate_card (tenant_id, organization_id, subject_type, subject_code, status, priority, effective_from, id);

CREATE TABLE IF NOT EXISTS cloudrouter_catalog_generation (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    config_scope VARCHAR(64) NOT NULL,
    partition_key VARCHAR(256) NOT NULL DEFAULT '',
    generation BIGINT NOT NULL DEFAULT 0,
    changed_by VARCHAR(128),
    changed_reason VARCHAR(256),
    CONSTRAINT ck_cloudrouter_catalog_generation_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_cloudrouter_catalog_generation_scope CHECK (BTRIM(config_scope) <> ''),
    CONSTRAINT ck_cloudrouter_catalog_generation_non_negative CHECK (generation >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_catalog_generation ON cloudrouter_catalog_generation (config_scope, partition_key) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_catalog_generation_uuid ON cloudrouter_catalog_generation (uuid) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS cloudrouter_usage_measurement (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT,
    request_id VARCHAR(128),
    trace_id VARCHAR(128),
    payload_hash VARCHAR(128),
    idempotency_key VARCHAR(128),
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    retention_until TIMESTAMPTZ,
    legal_hold BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    invocation_id VARCHAR(128) NOT NULL,
    measurement_key VARCHAR(160) NOT NULL,
    api_key_id BIGINT,
    account_id BIGINT,
    product_code VARCHAR(160) NOT NULL,
    operation_code VARCHAR(160) NOT NULL,
    meter_code VARCHAR(96) NOT NULL,
    vendor_code VARCHAR(64) NOT NULL,
    provider_code VARCHAR(64),
    region_code VARCHAR(64),
    catalog_key VARCHAR(256),
    quantity NUMERIC(38, 12) NOT NULL,
    unit_code VARCHAR(64) NOT NULL,
    measurement_source VARCHAR(32) NOT NULL,
    dimensions_json JSONB NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_cloudrouter_usage_measurement_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT ck_cloudrouter_usage_measurement_quantity CHECK (quantity >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_usage_measurement_scope_id ON cloudrouter_usage_measurement (tenant_id, organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_usage_measurement_idempotency ON cloudrouter_usage_measurement (tenant_id, organization_id, idempotency_key);
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_usage_measurement_line ON cloudrouter_usage_measurement (tenant_id, organization_id, invocation_id, measurement_key);
CREATE INDEX IF NOT EXISTS idx_cloudrouter_usage_measurement_rating ON cloudrouter_usage_measurement (tenant_id, organization_id, status, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_cloudrouter_usage_measurement_subject ON cloudrouter_usage_measurement (tenant_id, organization_id, user_id, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_cloudrouter_usage_measurement_retention ON cloudrouter_usage_measurement (retention_until, id);

CREATE TABLE IF NOT EXISTS pricing_import_run (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT,
    request_id VARCHAR(128),
    trace_id VARCHAR(128),
    payload_hash VARCHAR(128),
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    retention_until TIMESTAMPTZ,
    legal_hold BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    source_system VARCHAR(64) NOT NULL,
    source_catalog_version VARCHAR(128) NOT NULL,
    source_hash VARCHAR(128) NOT NULL,
    import_state VARCHAR(32) NOT NULL,
    row_count BIGINT NOT NULL,
    accepted_count BIGINT NOT NULL,
    rejected_count BIGINT NOT NULL,
    staged_at TIMESTAMPTZ NOT NULL,
    activated_at TIMESTAMPTZ,
    failure_summary VARCHAR(1024),
    CONSTRAINT ck_pricing_import_run_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_pricing_import_run_counts CHECK (row_count >= 0 AND accepted_count >= 0 AND rejected_count >= 0 AND accepted_count + rejected_count <= row_count),
    CONSTRAINT ck_pricing_import_run_state CHECK (import_state IN ('staging', 'validated', 'activated', 'rejected', 'failed'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_import_run_uuid ON pricing_import_run (uuid);
CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_import_run_scope_id ON pricing_import_run (tenant_id, organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_import_run_source ON pricing_import_run (tenant_id, organization_id, source_system, source_catalog_version, source_hash);
CREATE UNIQUE INDEX IF NOT EXISTS uq_pricing_import_run_scope_reference ON pricing_import_run (tenant_id, organization_id, id);
CREATE INDEX IF NOT EXISTS idx_pricing_import_run_latest ON pricing_import_run (tenant_id, organization_id, source_system, import_state, staged_at, id);
CREATE INDEX IF NOT EXISTS idx_pricing_import_run_retention ON pricing_import_run (retention_until, id);

CREATE TABLE IF NOT EXISTS pricing_price_book (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    import_run_id BIGINT,
    namespace_code VARCHAR(64) NOT NULL,
    price_book_code VARCHAR(160) NOT NULL,
    price_book_version VARCHAR(128) NOT NULL,
    price_side VARCHAR(32) NOT NULL,
    source_system VARCHAR(64) NOT NULL,
    vendor_code VARCHAR(64) NOT NULL,
    region_code VARCHAR(64) NOT NULL,
    source_catalog_version VARCHAR(128) NOT NULL,
    source_hash VARCHAR(128) NOT NULL,
    lifecycle_state VARCHAR(32) NOT NULL,
    currency_code VARCHAR(3) NOT NULL,
    effective_from TIMESTAMPTZ NOT NULL,
    effective_to TIMESTAMPTZ,
    activated_at TIMESTAMPTZ,
    CONSTRAINT ck_pricing_price_book_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_pricing_price_book_import FOREIGN KEY (tenant_id, organization_id, import_run_id) REFERENCES pricing_import_run (tenant_id, organization_id, id),
    CONSTRAINT ck_pricing_price_book_state CHECK (lifecycle_state IN ('draft', 'staged', 'active', 'retired', 'rejected')),
    CONSTRAINT ck_pricing_price_book_side CHECK (price_side IN ('official_reference', 'upstream_cost', 'customer_charge', 'internal_transfer')),
    CONSTRAINT ck_pricing_price_book_currency CHECK (currency_code ~ '^[A-Z]{3}$'),
    CONSTRAINT ck_pricing_price_book_interval CHECK (effective_to IS NULL OR effective_to > effective_from)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_price_book_uuid ON pricing_price_book (uuid) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_price_book_scope_id ON pricing_price_book (tenant_id, organization_id, id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_price_book_version ON pricing_price_book (tenant_id, organization_id, namespace_code, price_book_code, vendor_code, region_code, price_book_version) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_price_book_source ON pricing_price_book (tenant_id, organization_id, source_system, vendor_code, region_code, source_catalog_version, price_book_code, source_hash) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_price_book_active ON pricing_price_book (tenant_id, organization_id, namespace_code, price_book_code, vendor_code, region_code) WHERE lifecycle_state = 'active' AND deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_pricing_price_book_scope_reference ON pricing_price_book (tenant_id, organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_pricing_price_book_rate_dimensions ON pricing_price_book (tenant_id, organization_id, id, vendor_code, region_code, currency_code);
CREATE INDEX IF NOT EXISTS idx_pricing_price_book_active ON pricing_price_book (tenant_id, organization_id, namespace_code, lifecycle_state, effective_from, id);

CREATE TABLE IF NOT EXISTS pricing_rate (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    price_book_id BIGINT NOT NULL,
    rate_code VARCHAR(192) NOT NULL,
    rate_hash VARCHAR(128) NOT NULL,
    product_code VARCHAR(160) NOT NULL,
    product_kind VARCHAR(64) NOT NULL,
    product_display_name VARCHAR(256) NOT NULL,
    operation_code VARCHAR(160) NOT NULL,
    operation_kind VARCHAR(64) NOT NULL,
    operation_display_name VARCHAR(256) NOT NULL,
    meter_code VARCHAR(96) NOT NULL,
    meter_display_name VARCHAR(256) NOT NULL,
    quantity_kind VARCHAR(64) NOT NULL,
    unit_code VARCHAR(64) NOT NULL,
    vendor_code VARCHAR(64) NOT NULL,
    provider_code VARCHAR(64) NOT NULL,
    account_id BIGINT,
    region_code VARCHAR(64) NOT NULL,
    resource_type VARCHAR(64) NOT NULL,
    resource_code VARCHAR(256) NOT NULL,
    catalog_key VARCHAR(256),
    api_format VARCHAR(64),
    endpoint_code VARCHAR(160),
    billability VARCHAR(32) NOT NULL,
    charge_timing VARCHAR(32) NOT NULL,
    calculation_mode VARCHAR(32) NOT NULL,
    price_item_type VARCHAR(16) NOT NULL DEFAULT 'usage',
    metering_mode VARCHAR(16) NOT NULL DEFAULT 'per_quantity',
    quantity_source VARCHAR(24) NOT NULL DEFAULT 'provider_usage',
    rounding_mode VARCHAR(16) NOT NULL DEFAULT 'half_up',
    included_quantity NUMERIC(38, 12) NOT NULL DEFAULT 0,
    quantity_aggregation VARCHAR(32) NOT NULL,
    unit_size NUMERIC(38, 12) NOT NULL,
    unit_price NUMERIC(38, 12) NOT NULL,
    minimum_quantity NUMERIC(38, 12) NOT NULL,
    quantity_step NUMERIC(38, 12),
    currency_code VARCHAR(3) NOT NULL,
    conditions JSONB NOT NULL DEFAULT '[]'::jsonb,
    tiers JSONB NOT NULL DEFAULT '[]'::jsonb,
    formula JSONB,
    priority INTEGER NOT NULL,
    rate_variant VARCHAR(32) NOT NULL DEFAULT 'standard',
    schedule JSONB,
    effective_from TIMESTAMPTZ NOT NULL,
    effective_to TIMESTAMPTZ,
    source_url VARCHAR(2048) NOT NULL,
    source_observed_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_pricing_rate_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_pricing_rate_book FOREIGN KEY (tenant_id, organization_id, price_book_id) REFERENCES pricing_price_book (tenant_id, organization_id, id),
    CONSTRAINT fk_pricing_rate_book_dimensions FOREIGN KEY (tenant_id, organization_id, price_book_id, vendor_code, region_code, currency_code) REFERENCES pricing_price_book (tenant_id, organization_id, id, vendor_code, region_code, currency_code),
    CONSTRAINT ck_pricing_rate_quantities CHECK (unit_size > 0 AND unit_price >= 0 AND minimum_quantity >= 0 AND (quantity_step IS NULL OR quantity_step > 0)),
    CONSTRAINT ck_pricing_rate_interval CHECK (effective_to IS NULL OR effective_to > effective_from),
    CONSTRAINT ck_pricing_rate_billability CHECK (billability IN ('chargeable', 'free', 'not_applicable', 'unknown')),
    CONSTRAINT ck_pricing_rate_charge_timing CHECK (charge_timing IN ('request_accepted', 'successful_result', 'usage_reported')),
    CONSTRAINT ck_pricing_rate_calculation_mode CHECK (calculation_mode IN ('per_unit', 'flat', 'graduated', 'volume', 'formula')),
    CONSTRAINT ck_pricing_rate_quantity_aggregation CHECK (quantity_aggregation IN ('sum', 'maximum', 'minimum', 'last', 'distinct_invocation')),
    CONSTRAINT ck_pricing_rate_flat_unit_size CHECK (calculation_mode <> 'flat' OR unit_size = 1),
    CONSTRAINT ck_pricing_rate_chargeable_price CHECK (billability <> 'chargeable' OR unit_price > 0),
    CONSTRAINT ck_pricing_rate_non_chargeable_price CHECK (billability NOT IN ('free', 'not_applicable') OR unit_price = 0),
    CONSTRAINT ck_pricing_rate_currency CHECK (currency_code ~ '^[A-Z]{3}$'),
    CONSTRAINT ck_pricing_rate_conditions_json CHECK (jsonb_typeof(conditions) = 'array'),
    CONSTRAINT ck_pricing_rate_tiers_json CHECK (jsonb_typeof(tiers) = 'array'),
    CONSTRAINT ck_pricing_rate_formula_json CHECK (formula IS NULL OR jsonb_typeof(formula) = 'object'),
    CONSTRAINT ck_pricing_rate_variant CHECK (rate_variant IN ('standard', 'time_window', 'batch')),
    CONSTRAINT ck_pricing_rate_schedule_json CHECK (schedule IS NULL OR jsonb_typeof(schedule) = 'object'),
    CONSTRAINT ck_pricing_rate_schedule_variant CHECK (((rate_variant IN ('standard', 'batch')) AND schedule IS NULL) OR (rate_variant = 'time_window' AND schedule IS NOT NULL)),
    CONSTRAINT ck_pricing_rate_calculation_payload CHECK ((calculation_mode IN ('graduated', 'volume')) = (jsonb_array_length(tiers) > 0) AND (calculation_mode = 'formula') = (formula IS NOT NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_rate_uuid ON pricing_rate (uuid) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_rate_scope_id ON pricing_rate (tenant_id, organization_id, id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_rate_book_code ON pricing_rate (tenant_id, organization_id, price_book_id, rate_code) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_rate_book_hash ON pricing_rate (tenant_id, organization_id, price_book_id, rate_hash) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_pricing_rate_scope_reference ON pricing_rate (tenant_id, organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_pricing_rate_scope_book_reference ON pricing_rate (tenant_id, organization_id, id, price_book_id);
CREATE INDEX IF NOT EXISTS idx_pricing_rate_resolve ON pricing_rate (tenant_id, organization_id, catalog_key, product_code, operation_code, meter_code, provider_code, region_code, billability, status, priority, effective_from, id);
CREATE INDEX IF NOT EXISTS idx_pricing_rate_charge_model ON pricing_rate (tenant_id, organization_id, price_item_type, quantity_source, status, id);

CREATE TABLE IF NOT EXISTS cloudrouter_pricing_rule (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    pricing_plan_id BIGINT NOT NULL,
    rule_code VARCHAR(96) NOT NULL,
    product_code VARCHAR(160),
    operation_code VARCHAR(160),
    meter_code VARCHAR(96),
    provider_code VARCHAR(64),
    region_code VARCHAR(64),
    catalog_key VARCHAR(256),
    formula_mode VARCHAR(32) NOT NULL,
    multiplier NUMERIC(38, 12) NOT NULL,
    markup_amount NUMERIC(38, 12) NOT NULL,
    unit_price_override NUMERIC(38, 12),
    conditions JSONB NOT NULL DEFAULT '[]'::jsonb,
    schedule JSONB,
    priority INTEGER NOT NULL,
    effective_from TIMESTAMPTZ NOT NULL,
    effective_to TIMESTAMPTZ,
    CONSTRAINT ck_cloudrouter_pricing_rule_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_cloudrouter_pricing_rule_plan FOREIGN KEY (tenant_id, organization_id, pricing_plan_id) REFERENCES cloudrouter_pricing_plan (tenant_id, organization_id, id),
    CONSTRAINT ck_cloudrouter_pricing_rule_amounts CHECK (multiplier >= 0 AND markup_amount >= 0 AND (unit_price_override IS NULL OR unit_price_override >= 0)),
    CONSTRAINT ck_cloudrouter_pricing_rule_formula CHECK ((formula_mode = 'multiplier_markup' AND unit_price_override IS NULL) OR (formula_mode = 'unit_price_override' AND unit_price_override IS NOT NULL AND multiplier = 1 AND markup_amount = 0)),
    CONSTRAINT ck_cloudrouter_pricing_rule_conditions_json CHECK (jsonb_typeof(conditions) = 'array'),
    CONSTRAINT ck_cloudrouter_pricing_rule_schedule_json CHECK (schedule IS NULL OR jsonb_typeof(schedule) = 'object'),
    CONSTRAINT ck_cloudrouter_pricing_rule_interval CHECK (effective_to IS NULL OR effective_to > effective_from)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_pricing_rule_uuid ON cloudrouter_pricing_rule (uuid) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_pricing_rule_scope_id ON cloudrouter_pricing_rule (tenant_id, organization_id, id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_pricing_rule_plan_id ON cloudrouter_pricing_rule (id, pricing_plan_id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_pricing_rule_code ON cloudrouter_pricing_rule (tenant_id, organization_id, pricing_plan_id, rule_code) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_cloudrouter_pricing_rule_plan_reference ON cloudrouter_pricing_rule (id, pricing_plan_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_cloudrouter_pricing_rule_scope_plan_reference ON cloudrouter_pricing_rule (tenant_id, organization_id, id, pricing_plan_id);
CREATE INDEX IF NOT EXISTS idx_cloudrouter_pricing_rule_resolve ON cloudrouter_pricing_rule (tenant_id, organization_id, pricing_plan_id, product_code, operation_code, meter_code, provider_code, region_code, status, priority, id);

CREATE TABLE IF NOT EXISTS cloudrouter_rating_decision (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT,
    request_id VARCHAR(128),
    trace_id VARCHAR(128),
    payload_hash VARCHAR(128),
    idempotency_key VARCHAR(128),
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    retention_until TIMESTAMPTZ,
    legal_hold BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    invocation_id VARCHAR(128) NOT NULL,
    measurement_id BIGINT NOT NULL,
    decision_status VARCHAR(32) NOT NULL,
    billability VARCHAR(32) NOT NULL,
    reason_code VARCHAR(96) NOT NULL,
    strategy_code VARCHAR(32),
    calculation_mode VARCHAR(32),
    charge_timing VARCHAR(32),
    quantity_aggregation VARCHAR(32),
    price_book_tenant_id BIGINT,
    price_book_organization_id BIGINT,
    price_book_id BIGINT,
    rate_id BIGINT,
    account_rate_card_tenant_id BIGINT,
    account_rate_card_organization_id BIGINT,
    account_rate_card_id BIGINT,
    pricing_plan_tenant_id BIGINT,
    pricing_plan_organization_id BIGINT,
    pricing_plan_id BIGINT,
    pricing_rule_id BIGINT,
    measured_quantity NUMERIC(38, 12) NOT NULL,
    rated_quantity NUMERIC(38, 12) NOT NULL,
    unit_size NUMERIC(38, 12),
    reference_unit_price NUMERIC(38, 12),
    cost_unit_price NUMERIC(38, 12),
    unit_price NUMERIC(38, 12),
    reference_amount NUMERIC(38, 12),
    cost_amount NUMERIC(38, 12),
    amount NUMERIC(38, 12),
    currency_code VARCHAR(10),
    billing_components JSONB NOT NULL,
    pricing_snapshot JSONB NOT NULL,
    requested_model VARCHAR(256),
    provider_native_model VARCHAR(256),
    sale_multiplier NUMERIC(38, 12),
    pricing_layer VARCHAR(32),
    decided_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_cloudrouter_rating_decision_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT fk_cloudrouter_rating_decision_measurement FOREIGN KEY (tenant_id, organization_id, measurement_id) REFERENCES cloudrouter_usage_measurement (tenant_id, organization_id, id),
    CONSTRAINT fk_cloudrouter_rating_decision_book FOREIGN KEY (price_book_tenant_id, price_book_organization_id, price_book_id) REFERENCES pricing_price_book (tenant_id, organization_id, id),
    CONSTRAINT fk_cloudrouter_rating_decision_rate FOREIGN KEY (price_book_tenant_id, price_book_organization_id, rate_id, price_book_id) REFERENCES pricing_rate (tenant_id, organization_id, id, price_book_id),
    CONSTRAINT fk_cloudrouter_rating_decision_rate_card FOREIGN KEY (account_rate_card_tenant_id, account_rate_card_organization_id, account_rate_card_id) REFERENCES cloudrouter_account_rate_card (tenant_id, organization_id, id),
    CONSTRAINT fk_cloudrouter_rating_decision_plan FOREIGN KEY (pricing_plan_tenant_id, pricing_plan_organization_id, pricing_plan_id) REFERENCES cloudrouter_pricing_plan (tenant_id, organization_id, id),
    CONSTRAINT fk_cloudrouter_rating_decision_rule FOREIGN KEY (pricing_plan_tenant_id, pricing_plan_organization_id, pricing_rule_id, pricing_plan_id) REFERENCES cloudrouter_pricing_rule (tenant_id, organization_id, id, pricing_plan_id),
    CONSTRAINT ck_cloudrouter_rating_decision_quantity CHECK (measured_quantity >= 0 AND rated_quantity >= 0),
    CONSTRAINT ck_cloudrouter_rating_decision_status CHECK (decision_status IN ('rated', 'non_chargeable', 'unrated')),
    CONSTRAINT ck_cloudrouter_rating_decision_billability CHECK (billability IN ('chargeable', 'free', 'not_applicable', 'unknown')),
    CONSTRAINT ck_cloudrouter_rating_decision_strategy CHECK (strategy_code IS NULL OR strategy_code IN ('flat_fee', 'token_usage', 'api_call', 'image_quantity', 'duration', 'unit_quantity', 'graduated_tier', 'volume_tier', 'formula')),
    CONSTRAINT ck_cloudrouter_rating_decision_calculation_mode CHECK (calculation_mode IS NULL OR calculation_mode IN ('per_unit', 'flat', 'graduated', 'volume', 'formula')),
    CONSTRAINT ck_cloudrouter_rating_decision_rate_identity CHECK ((price_book_tenant_id IS NULL AND price_book_organization_id IS NULL AND price_book_id IS NULL AND rate_id IS NULL) OR (price_book_tenant_id IS NOT NULL AND price_book_organization_id IS NOT NULL AND price_book_id IS NOT NULL AND rate_id IS NOT NULL)),
    CONSTRAINT ck_cloudrouter_rating_decision_rate_card_identity CHECK ((account_rate_card_tenant_id IS NULL AND account_rate_card_organization_id IS NULL AND account_rate_card_id IS NULL) OR (account_rate_card_tenant_id IS NOT NULL AND account_rate_card_organization_id IS NOT NULL AND account_rate_card_id IS NOT NULL)),
    CONSTRAINT ck_cloudrouter_rating_decision_plan_identity CHECK ((pricing_plan_tenant_id IS NULL AND pricing_plan_organization_id IS NULL AND pricing_plan_id IS NULL AND pricing_rule_id IS NULL) OR (pricing_plan_tenant_id IS NOT NULL AND pricing_plan_organization_id IS NOT NULL AND pricing_plan_id IS NOT NULL AND pricing_rule_id IS NOT NULL)),
    CONSTRAINT ck_cloudrouter_rating_decision_layer CHECK (pricing_layer IS NULL OR pricing_layer IN ('plan_reference', 'plan_rule', 'group_resource', 'group_multiplier')),
    CONSTRAINT ck_cloudrouter_rating_decision_amount CHECK ((decision_status = 'rated' AND billability = 'chargeable' AND reference_unit_price IS NOT NULL AND reference_unit_price >= 0 AND (cost_unit_price IS NULL OR cost_unit_price >= 0) AND unit_price IS NOT NULL AND unit_price >= 0 AND reference_amount IS NOT NULL AND reference_amount >= 0 AND (cost_amount IS NULL OR cost_amount >= 0) AND amount IS NOT NULL AND amount >= 0 AND currency_code IS NOT NULL AND unit_size > 0 AND strategy_code IS NOT NULL AND calculation_mode IS NOT NULL AND price_book_id IS NOT NULL AND rate_id IS NOT NULL AND pricing_plan_id IS NOT NULL AND pricing_rule_id IS NOT NULL) OR (decision_status = 'non_chargeable' AND billability IN ('free', 'not_applicable') AND reference_amount IS NULL AND cost_amount IS NULL AND amount IS NULL AND currency_code IS NULL AND price_book_id IS NOT NULL AND rate_id IS NOT NULL) OR (decision_status = 'unrated' AND billability IN ('chargeable', 'unknown') AND reference_amount IS NULL AND cost_amount IS NULL AND amount IS NULL AND currency_code IS NULL)),
    CONSTRAINT ck_cloudrouter_rating_decision_currency CHECK (currency_code IS NULL OR currency_code ~ '^[A-Z]{3}$')
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_rating_decision_scope_id ON cloudrouter_rating_decision (tenant_id, organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_rating_decision_idempotency ON cloudrouter_rating_decision (tenant_id, organization_id, idempotency_key);
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_rating_decision_measurement ON cloudrouter_rating_decision (tenant_id, organization_id, measurement_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_cloudrouter_rating_decision_scope_reference ON cloudrouter_rating_decision (tenant_id, organization_id, id);
CREATE INDEX IF NOT EXISTS idx_cloudrouter_rating_decision_invocation ON cloudrouter_rating_decision (tenant_id, organization_id, invocation_id, decision_status, decided_at, id);
CREATE INDEX IF NOT EXISTS idx_cloudrouter_rating_decision_retention ON cloudrouter_rating_decision (retention_until, id);

CREATE TABLE IF NOT EXISTS cloudrouter_charge_line (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT,
    request_id VARCHAR(128),
    trace_id VARCHAR(128),
    payload_hash VARCHAR(128),
    idempotency_key VARCHAR(128),
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    retention_until TIMESTAMPTZ,
    legal_hold BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    invocation_id VARCHAR(128) NOT NULL,
    rating_decision_id BIGINT NOT NULL,
    account_id BIGINT,
    charge_status VARCHAR(32) NOT NULL,
    product_code VARCHAR(160) NOT NULL,
    operation_code VARCHAR(160) NOT NULL,
    meter_code VARCHAR(96) NOT NULL,
    quantity NUMERIC(38, 12) NOT NULL,
    reference_amount NUMERIC(38, 12) NOT NULL,
    cost_amount NUMERIC(38, 12) NOT NULL,
    amount NUMERIC(38, 12) NOT NULL,
    currency_code VARCHAR(10) NOT NULL,
    charged_at TIMESTAMPTZ NOT NULL,
    settlement_id BIGINT,
    settled_at TIMESTAMPTZ,
    debit_points BIGINT,
    original_currency_amount NUMERIC(38, 12),
    original_currency_code VARCHAR(10),
    CONSTRAINT ck_cloudrouter_charge_line_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT fk_cloudrouter_charge_line_decision FOREIGN KEY (tenant_id, organization_id, rating_decision_id) REFERENCES cloudrouter_rating_decision (tenant_id, organization_id, id),
    CONSTRAINT ck_cloudrouter_charge_line_amount CHECK (quantity > 0 AND reference_amount >= 0 AND cost_amount >= 0 AND amount > 0),
    CONSTRAINT ck_cloudrouter_charge_line_status CHECK (charge_status IN ('rated', 'pending', 'settled', 'reversed', 'failed')),
    CONSTRAINT ck_cloudrouter_charge_line_currency CHECK (currency_code ~ '^[A-Z]{3}$'),
    CONSTRAINT ck_cloudrouter_charge_line_settlement CHECK ((settlement_id IS NULL AND settled_at IS NULL) OR (settlement_id IS NOT NULL AND settled_at IS NOT NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_charge_line_scope_id ON cloudrouter_charge_line (tenant_id, organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_charge_line_idempotency ON cloudrouter_charge_line (tenant_id, organization_id, idempotency_key);
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_charge_line_decision ON cloudrouter_charge_line (tenant_id, organization_id, rating_decision_id);
CREATE INDEX IF NOT EXISTS idx_cloudrouter_charge_line_dashboard ON cloudrouter_charge_line (tenant_id, organization_id, user_id, charge_status, charged_at, invocation_id, id);
CREATE INDEX IF NOT EXISTS idx_cloudrouter_charge_line_settlement ON cloudrouter_charge_line (tenant_id, organization_id, charge_status, settled_at, id);
CREATE INDEX IF NOT EXISTS idx_cloudrouter_charge_line_retention ON cloudrouter_charge_line (retention_until, id);

CREATE TABLE IF NOT EXISTS cloudrouter_group_resource_price (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    account_group_id BIGINT NOT NULL,
    account_group_code_snapshot VARCHAR(64) NOT NULL,
    resource_type VARCHAR(32) NOT NULL,
    catalog_key VARCHAR(256) NOT NULL,
    operation_code VARCHAR(160) NOT NULL,
    meter_code VARCHAR(96) NOT NULL,
    region_code VARCHAR(64) NOT NULL,
    provider_code VARCHAR(64) NOT NULL DEFAULT '',
    price_mode VARCHAR(24) NOT NULL,
    multiplier NUMERIC(38, 12) NOT NULL DEFAULT 1,
    markup_amount NUMERIC(38, 12) NOT NULL DEFAULT 0,
    unit_price_override NUMERIC(38, 12),
    currency_code VARCHAR(10) NOT NULL,
    effective_from TIMESTAMPTZ NOT NULL,
    effective_to TIMESTAMPTZ,
    billing_time_zone VARCHAR(64) NOT NULL DEFAULT '',
    billing_peak_windows JSONB NOT NULL DEFAULT '[]'::jsonb,
    billing_holiday_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
    CONSTRAINT ck_cloudrouter_group_resource_price_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_cloudrouter_group_resource_price_group FOREIGN KEY (tenant_id, organization_id, account_group_id) REFERENCES ai_upstream_account_group (tenant_id, organization_id, id),
    CONSTRAINT ck_cloudrouter_group_resource_price_resource_type CHECK (resource_type IN ('model', 'image', 'video', 'api', 'audio', 'other')),
    CONSTRAINT ck_cloudrouter_group_resource_price_mode CHECK (price_mode IN ('multiplier', 'markup', 'unit_price', 'free')),
    CONSTRAINT ck_cloudrouter_group_resource_price_payload CHECK ((price_mode = 'multiplier' AND multiplier > 0 AND markup_amount = 0 AND unit_price_override IS NULL) OR (price_mode = 'markup' AND multiplier = 1 AND markup_amount >= 0 AND unit_price_override IS NULL) OR (price_mode = 'unit_price' AND multiplier = 1 AND markup_amount = 0 AND unit_price_override > 0) OR (price_mode = 'free' AND multiplier = 1 AND markup_amount = 0 AND unit_price_override = 0)),
    CONSTRAINT ck_cloudrouter_group_resource_price_interval CHECK (effective_to IS NULL OR effective_to > effective_from),
    CONSTRAINT ck_cloudrouter_group_resource_price_currency CHECK (currency_code ~ '^[A-Z]{3}$'),
    CONSTRAINT ck_cloudrouter_group_resource_price_target CHECK (BTRIM(catalog_key) <> '' AND BTRIM(operation_code) <> '' AND BTRIM(meter_code) <> '' AND BTRIM(region_code) <> '' AND BTRIM(account_group_code_snapshot) <> ''),
    CONSTRAINT ck_cloudrouter_group_resource_price_time_zone CHECK (billing_time_zone = '' OR (billing_time_zone ~ '^[A-Za-z][A-Za-z0-9_+-]*(/[A-Za-z0-9_+-]+)*$' AND CHAR_LENGTH(billing_time_zone) <= 64)),
    CONSTRAINT ck_cloudrouter_group_resource_price_schedule_shape CHECK (JSONB_TYPEOF(billing_peak_windows) = 'array' AND JSONB_TYPEOF(billing_holiday_dates) = 'array')
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_group_resource_price_uuid ON cloudrouter_group_resource_price (uuid) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_group_resource_price_scope_id ON cloudrouter_group_resource_price (tenant_id, organization_id, id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_group_resource_price_target ON cloudrouter_group_resource_price (tenant_id, organization_id, account_group_id, catalog_key, operation_code, meter_code, region_code, provider_code) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_cloudrouter_group_resource_price_resolve ON cloudrouter_group_resource_price (tenant_id, organization_id, account_group_id, resource_type, catalog_key, meter_code, status, effective_from, id);

CREATE TABLE IF NOT EXISTS cloudrouter_rating_decision_detail (
    decision_id BIGINT NOT NULL PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    organization_id BIGINT NOT NULL DEFAULT 0,
    pricing_snapshot JSONB NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_cloudrouter_rating_decision_detail_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0)
);

CREATE INDEX IF NOT EXISTS idx_cloudrouter_rating_decision_detail_scope ON cloudrouter_rating_decision_detail (tenant_id, organization_id, decision_id);

CREATE TABLE IF NOT EXISTS commerce_payment_operation_attempt (
    id TEXT NOT NULL PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    organization_id TEXT NOT NULL DEFAULT '0',
    operation_no TEXT NOT NULL,
    supplier_code TEXT NOT NULL DEFAULT '',
    provider_account_id TEXT,
    account_id TEXT,
    operation_code TEXT NOT NULL DEFAULT '',
    sdkwork_resource_type TEXT NOT NULL DEFAULT '',
    sdkwork_resource_id TEXT NOT NULL DEFAULT '',
    idempotency_key TEXT NOT NULL,
    request_digest TEXT,
    response_digest TEXT,
    native_request_id TEXT,
    native_trade_id TEXT,
    native_refund_id TEXT,
    http_status INTEGER,
    provider_error_code TEXT,
    provider_error_message TEXT,
    retryable BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT NOT NULL DEFAULT 'PENDING',
    started_at TIMESTAMPTZ NOT NULL,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_commerce_payment_operation_attempt_no ON commerce_payment_operation_attempt (tenant_id, organization_id, operation_no);
CREATE INDEX IF NOT EXISTS idx_commerce_payment_operation_attempt_resource ON commerce_payment_operation_attempt (tenant_id, organization_id, sdkwork_resource_type, sdkwork_resource_id);
CREATE UNIQUE INDEX IF NOT EXISTS ux_commerce_payment_operation_attempt_idempotency ON commerce_payment_operation_attempt (tenant_id, organization_id, idempotency_key);

CREATE TABLE IF NOT EXISTS commerce_payment_reconciliation_item (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    account_group_id BIGINT,
    tenant_id VARCHAR(64) NOT NULL,
    organization_id VARCHAR(64) NOT NULL DEFAULT '0',
    reconciliation_run_id VARCHAR(64) NOT NULL,
    statement_id VARCHAR(64) NOT NULL,
    statement_item_id VARCHAR(64),
    payment_attempt_id VARCHAR(64),
    refund_id VARCHAR(64),
    refund_attempt_id VARCHAR(64),
    supplier_code VARCHAR(64) NOT NULL,
    difference_type VARCHAR(64) NOT NULL,
    match_status VARCHAR(32) NOT NULL DEFAULT 'mismatch',
    internal_amount VARCHAR(64),
    provider_amount VARCHAR(64),
    difference_amount VARCHAR(64),
    currency_code VARCHAR(10),
    internal_status VARCHAR(64),
    provider_status VARCHAR(64),
    resolution_status VARCHAR(32) NOT NULL DEFAULT 'unresolved',
    resolution_note VARCHAR(512),
    resolved_by VARCHAR(64),
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ,
    version BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT ck_commerce_payment_reconciliation_item_match_status CHECK (match_status IN ('matched', 'mismatch', 'missing_internal', 'missing_provider')),
    CONSTRAINT ck_commerce_payment_reconciliation_item_resolution_status CHECK (resolution_status IN ('unresolved', 'resolved', 'ignored'))
);

CREATE INDEX IF NOT EXISTS idx_commerce_payment_reconciliation_item_run ON commerce_payment_reconciliation_item (tenant_id, organization_id, reconciliation_run_id, resolution_status);
CREATE INDEX IF NOT EXISTS idx_commerce_payment_reconciliation_item_statement ON commerce_payment_reconciliation_item (tenant_id, organization_id, statement_id, statement_item_id);
CREATE INDEX IF NOT EXISTS idx_commerce_payment_reconciliation_item_unresolved ON commerce_payment_reconciliation_item (tenant_id, organization_id, resolution_status, created_at) WHERE deleted_at IS NULL AND resolution_status = 'unresolved';

CREATE TABLE IF NOT EXISTS commerce_payment_reconciliation_run (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    account_group_id BIGINT,
    tenant_id VARCHAR(64) NOT NULL,
    organization_id VARCHAR(64) NOT NULL DEFAULT '0',
    run_no VARCHAR(128) NOT NULL,
    provider_code VARCHAR(64),
    provider_account_id VARCHAR(128),
    reconciliation_type VARCHAR(32) NOT NULL DEFAULT 'daily',
    period_start TIMESTAMPTZ NOT NULL,
    period_end TIMESTAMPTZ NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'pending',
    matched_count INTEGER NOT NULL DEFAULT 0,
    mismatched_count INTEGER NOT NULL DEFAULT 0,
    unmatched_count INTEGER NOT NULL DEFAULT 0,
    total_difference_amount BIGINT NOT NULL DEFAULT 0,
    currency_code VARCHAR(10) NOT NULL DEFAULT 'CNY',
    request_no VARCHAR(64),
    idempotency_key VARCHAR(128) NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ,
    CONSTRAINT ck_commerce_payment_reconciliation_run_type CHECK (reconciliation_type IN ('daily', 'weekly', 'monthly', 'manual', 'settlement')),
    CONSTRAINT ck_commerce_payment_reconciliation_run_status CHECK (status IN ('pending', 'queued', 'running', 'succeeded', 'failed', 'canceled')),
    CONSTRAINT ck_commerce_payment_reconciliation_run_counts CHECK (matched_count >= 0 AND mismatched_count >= 0 AND unmatched_count >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_commerce_payment_reconciliation_run_no ON commerce_payment_reconciliation_run (tenant_id, organization_id, run_no) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_commerce_payment_reconciliation_run_idempotency ON commerce_payment_reconciliation_run (tenant_id, organization_id, idempotency_key) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_commerce_payment_reconciliation_run_claim ON commerce_payment_reconciliation_run (tenant_id, organization_id, status, created_at) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_commerce_payment_reconciliation_run_period ON commerce_payment_reconciliation_run (tenant_id, organization_id, provider_code, period_start, period_end);

CREATE TABLE IF NOT EXISTS commerce_payment_route_decision (
    id TEXT NOT NULL PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    organization_id TEXT NOT NULL DEFAULT '0',
    payment_intent_id TEXT NOT NULL,
    payment_attempt_id TEXT NOT NULL,
    route_rule_id TEXT,
    account_id TEXT NOT NULL DEFAULT '',
    supplier_code TEXT NOT NULL DEFAULT '',
    provider_account_id TEXT,
    method_code TEXT NOT NULL DEFAULT '',
    scene_code TEXT NOT NULL DEFAULT '',
    country_code TEXT,
    currency_code TEXT NOT NULL DEFAULT 'CNY',
    amount TEXT NOT NULL DEFAULT '0.00',
    risk_level TEXT,
    decision_reason TEXT NOT NULL DEFAULT '',
    fallback_from_account_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_commerce_payment_route_decision_intent ON commerce_payment_route_decision (tenant_id, organization_id, payment_intent_id);

CREATE TABLE IF NOT EXISTS commerce_payment_statement (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    account_group_id BIGINT,
    tenant_id VARCHAR(64) NOT NULL,
    organization_id VARCHAR(64) NOT NULL DEFAULT '0',
    statement_no VARCHAR(128) NOT NULL,
    supplier_code VARCHAR(64) NOT NULL,
    provider_account_id VARCHAR(128),
    statement_type VARCHAR(64) NOT NULL,
    settlement_currency VARCHAR(10) NOT NULL,
    period_start TIMESTAMPTZ NOT NULL,
    period_end TIMESTAMPTZ NOT NULL,
    provider_statement_id VARCHAR(128),
    file_ref VARCHAR(512),
    file_digest VARCHAR(128) NOT NULL DEFAULT '',
    download_status VARCHAR(32) NOT NULL DEFAULT 'pending',
    parse_status VARCHAR(32) NOT NULL DEFAULT 'pending',
    row_count BIGINT NOT NULL DEFAULT 0,
    total_amount VARCHAR(64) NOT NULL DEFAULT '0.00',
    fee_amount VARCHAR(64) NOT NULL DEFAULT '0.00',
    net_amount VARCHAR(64) NOT NULL DEFAULT '0.00',
    downloaded_at TIMESTAMPTZ,
    parsed_at TIMESTAMPTZ,
    request_no VARCHAR(64) NOT NULL,
    idempotency_key VARCHAR(128) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ,
    version BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT ck_commerce_payment_statement_row_count CHECK (row_count >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_commerce_payment_statement_idempotency ON commerce_payment_statement (tenant_id, organization_id, idempotency_key) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_commerce_payment_statement_no ON commerce_payment_statement (tenant_id, organization_id, statement_no) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_commerce_payment_statement_period ON commerce_payment_statement (tenant_id, organization_id, supplier_code, period_start, period_end) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_commerce_payment_statement_run_match ON commerce_payment_statement (tenant_id, organization_id, supplier_code, period_start, period_end) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS commerce_payment_statement_item (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    account_group_id BIGINT,
    tenant_id VARCHAR(64) NOT NULL,
    organization_id VARCHAR(64) NOT NULL DEFAULT '0',
    statement_id VARCHAR(64) NOT NULL,
    supplier_code VARCHAR(64) NOT NULL,
    provider_account_id VARCHAR(128),
    row_no VARCHAR(64) NOT NULL,
    native_trade_id VARCHAR(128),
    native_refund_id VARCHAR(128),
    native_order_no VARCHAR(128),
    sdkwork_out_trade_no VARCHAR(128),
    sdkwork_out_refund_no VARCHAR(128),
    transaction_type VARCHAR(64) NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL,
    settled_at TIMESTAMPTZ,
    gross_amount VARCHAR(64) NOT NULL,
    fee_amount VARCHAR(64) NOT NULL,
    net_amount VARCHAR(64) NOT NULL,
    currency_code VARCHAR(10) NOT NULL,
    provider_status VARCHAR(64) NOT NULL,
    raw_row_digest VARCHAR(128) NOT NULL,
    metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ,
    version BIGINT NOT NULL DEFAULT 0
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_commerce_payment_statement_item_row ON commerce_payment_statement_item (tenant_id, organization_id, statement_id, row_no) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_commerce_payment_statement_item_statement ON commerce_payment_statement_item (tenant_id, organization_id, statement_id, transaction_type);
CREATE INDEX IF NOT EXISTS idx_commerce_payment_statement_item_trade ON commerce_payment_statement_item (tenant_id, organization_id, native_trade_id, native_refund_id);
CREATE INDEX IF NOT EXISTS idx_commerce_payment_statement_item_trade_no ON commerce_payment_statement_item (tenant_id, organization_id, sdkwork_out_trade_no) WHERE deleted_at IS NULL AND sdkwork_out_trade_no IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_commerce_payment_statement_item_refund_no ON commerce_payment_statement_item (tenant_id, organization_id, sdkwork_out_refund_no) WHERE deleted_at IS NULL AND sdkwork_out_refund_no IS NOT NULL;

CREATE TABLE IF NOT EXISTS commerce_refund_attempt (
    id TEXT NOT NULL PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    organization_id TEXT NOT NULL DEFAULT '0',
    refund_attempt_no TEXT NOT NULL,
    refund_id TEXT NOT NULL,
    supplier_code TEXT NOT NULL DEFAULT '',
    provider_account_id TEXT,
    out_refund_no TEXT NOT NULL DEFAULT '',
    provider_refund_id TEXT,
    amount TEXT NOT NULL DEFAULT '0.00',
    currency_code TEXT NOT NULL DEFAULT 'CNY',
    status TEXT NOT NULL DEFAULT 'RECEIVED',
    failure_code TEXT,
    failure_message TEXT,
    submitted_at TIMESTAMPTZ,
    succeeded_at TIMESTAMPTZ,
    failed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_commerce_refund_attempt_refund ON commerce_refund_attempt (tenant_id, organization_id, refund_id);
CREATE UNIQUE INDEX IF NOT EXISTS ux_commerce_refund_attempt_no ON commerce_refund_attempt (tenant_id, organization_id, refund_attempt_no);
CREATE UNIQUE INDEX IF NOT EXISTS ux_commerce_refund_attempt_out_refund_no ON commerce_refund_attempt (tenant_id, organization_id, out_refund_no) WHERE out_refund_no <> '';

CREATE TABLE IF NOT EXISTS commerce_refund_item (
    id TEXT NOT NULL PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    organization_id TEXT NOT NULL DEFAULT '0',
    refund_id TEXT NOT NULL,
    order_item_id TEXT NOT NULL DEFAULT '',
    quantity INTEGER NOT NULL DEFAULT 0,
    refund_amount TEXT NOT NULL DEFAULT '0.00',
    tax_refund_amount TEXT NOT NULL DEFAULT '0.00',
    shipping_refund_amount TEXT NOT NULL DEFAULT '0.00',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_commerce_refund_item_refund ON commerce_refund_item (tenant_id, organization_id, refund_id);
CREATE UNIQUE INDEX IF NOT EXISTS ux_commerce_refund_item_refund_order_item ON commerce_refund_item (tenant_id, organization_id, refund_id, order_item_id);

CREATE TABLE IF NOT EXISTS dc_audit_log (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT,
    request_id VARCHAR(128),
    trace_id VARCHAR(128),
    payload_hash VARCHAR(128),
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    retention_until TIMESTAMPTZ,
    legal_hold BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    actor VARCHAR(128) NOT NULL DEFAULT '',
    audit_action VARCHAR(24) NOT NULL,
    object_type VARCHAR(32) NOT NULL DEFAULT '',
    object_key VARCHAR(256) NOT NULL DEFAULT '',
    row_count BIGINT NOT NULL DEFAULT 0,
    audit_result VARCHAR(16) NOT NULL,
    detail VARCHAR(512) NOT NULL DEFAULT '',
    CONSTRAINT ck_dc_audit_log_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT ck_dc_audit_log_action CHECK (audit_action IN ('connect', 'query', 'download', 'ddl', 'dml', 'publish', 'approve', 'rollback')),
    CONSTRAINT ck_dc_audit_log_result CHECK (audit_result IN ('success', 'failure')),
    CONSTRAINT ck_dc_audit_log_values CHECK (row_count >= 0)
);

CREATE INDEX IF NOT EXISTS idx_dc_audit_log_scope_created ON dc_audit_log (tenant_id, organization_id, created_at, id);
CREATE INDEX IF NOT EXISTS idx_dc_audit_log_retention ON dc_audit_log (retention_until, id);

CREATE TABLE IF NOT EXISTS dc_data_source (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    name VARCHAR(128) NOT NULL,
    source_kind VARCHAR(32) NOT NULL,
    endpoint_host VARCHAR(256) NOT NULL DEFAULT '',
    endpoint_port INTEGER NOT NULL DEFAULT 0,
    database_name VARCHAR(128) NOT NULL DEFAULT '',
    username VARCHAR(128) NOT NULL DEFAULT '',
    secret_version INTEGER NOT NULL DEFAULT 0,
    ssl_mode VARCHAR(16) NOT NULL DEFAULT 'prefer',
    read_only BOOLEAN NOT NULL DEFAULT TRUE,
    health VARCHAR(16) NOT NULL DEFAULT 'unknown',
    table_count BIGINT NOT NULL DEFAULT 0,
    last_tested_at TIMESTAMPTZ,
    last_test_error VARCHAR(512) NOT NULL DEFAULT '',
    owner_name VARCHAR(128) NOT NULL DEFAULT '',
    CONSTRAINT ck_dc_data_source_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_dc_data_source_kind CHECK (source_kind IN ('postgresql', 'mysql', 'platform', 'file')),
    CONSTRAINT ck_dc_data_source_health CHECK (health IN ('unknown', 'healthy', 'warning', 'error')),
    CONSTRAINT ck_dc_data_source_values CHECK (length(name) > 0 AND length(endpoint_host) <= 256 AND endpoint_port >= 0 AND endpoint_port <= 65535 AND table_count >= 0 AND secret_version >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_dc_data_source_scope_name ON dc_data_source (tenant_id, organization_id, name);
CREATE INDEX IF NOT EXISTS idx_dc_data_source_scope_health ON dc_data_source (tenant_id, organization_id, health, id);

CREATE TABLE IF NOT EXISTS dc_data_source_credential (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    data_source_id BIGINT NOT NULL,
    secret_version INTEGER NOT NULL,
    secret_ciphertext TEXT NOT NULL DEFAULT '',
    secret_digest VARCHAR(128) NOT NULL DEFAULT '',
    rotated_at TIMESTAMPTZ,
    CONSTRAINT ck_dc_data_source_credential_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_dc_data_source_credential_values CHECK (data_source_id > 0 AND secret_version >= 1)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_dc_data_source_credential_version ON dc_data_source_credential (tenant_id, organization_id, data_source_id, secret_version);
CREATE INDEX IF NOT EXISTS idx_dc_data_source_credential_source ON dc_data_source_credential (tenant_id, organization_id, data_source_id, created_at);

CREATE TABLE IF NOT EXISTS dc_data_source_test_log (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT,
    request_id VARCHAR(128),
    trace_id VARCHAR(128),
    payload_hash VARCHAR(128),
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    retention_until TIMESTAMPTZ,
    legal_hold BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    data_source_id BIGINT NOT NULL,
    stage VARCHAR(32) NOT NULL DEFAULT 'connect',
    result VARCHAR(16) NOT NULL,
    latency_ms BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT ck_dc_data_source_test_log_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT ck_dc_data_source_test_log_result CHECK (result IN ('success', 'failure')),
    CONSTRAINT ck_dc_data_source_test_log_values CHECK (data_source_id > 0 AND latency_ms >= 0)
);

CREATE INDEX IF NOT EXISTS idx_dc_data_source_test_log_source ON dc_data_source_test_log (tenant_id, organization_id, data_source_id, created_at, id);
CREATE INDEX IF NOT EXISTS idx_dc_data_source_test_log_retention ON dc_data_source_test_log (retention_until, id);

CREATE TABLE IF NOT EXISTS dc_dataset (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    dataset_key VARCHAR(128) NOT NULL,
    display_name VARCHAR(128) NOT NULL DEFAULT '',
    table_id BIGINT,
    row_filter VARCHAR(1024) NOT NULL DEFAULT '',
    lifecycle_state VARCHAR(16) NOT NULL DEFAULT 'draft',
    owner_name VARCHAR(128) NOT NULL DEFAULT '',
    description VARCHAR(512) NOT NULL DEFAULT '',
    CONSTRAINT ck_dc_dataset_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_dc_dataset_state CHECK (lifecycle_state IN ('draft', 'published', 'retired')),
    CONSTRAINT ck_dc_dataset_values CHECK (length(dataset_key) > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_dc_dataset_scope_key ON dc_dataset (tenant_id, organization_id, dataset_key);
CREATE INDEX IF NOT EXISTS idx_dc_dataset_scope_state ON dc_dataset (tenant_id, organization_id, lifecycle_state, updated_at, id);

CREATE TABLE IF NOT EXISTS dc_dataset_field (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    dataset_id BIGINT NOT NULL,
    field_name VARCHAR(128) NOT NULL,
    alias VARCHAR(128) NOT NULL DEFAULT '',
    semantic VARCHAR(64) NOT NULL DEFAULT '',
    ordinal INTEGER NOT NULL DEFAULT 0,
    sensitive BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT ck_dc_dataset_field_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_dc_dataset_field_values CHECK (dataset_id > 0 AND length(field_name) > 0 AND ordinal >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_dc_dataset_field_name ON dc_dataset_field (tenant_id, organization_id, dataset_id, field_name);
CREATE INDEX IF NOT EXISTS idx_dc_dataset_field_dataset ON dc_dataset_field (tenant_id, organization_id, dataset_id, ordinal);

CREATE TABLE IF NOT EXISTS dc_export_job (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    dataset_id BIGINT,
    dataset_name VARCHAR(128) NOT NULL,
    export_format VARCHAR(16) NOT NULL DEFAULT 'csv',
    purpose VARCHAR(512) NOT NULL DEFAULT '',
    export_status VARCHAR(24) NOT NULL DEFAULT 'pending_approval',
    row_count BIGINT NOT NULL DEFAULT 0,
    requested_by VARCHAR(128) NOT NULL DEFAULT '',
    approved_by VARCHAR(128) NOT NULL DEFAULT '',
    expires_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    failure_reason VARCHAR(512) NOT NULL DEFAULT '',
    CONSTRAINT ck_dc_export_job_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_dc_export_job_status CHECK (export_status IN ('pending_approval', 'running', 'succeeded', 'failed', 'expired')),
    CONSTRAINT ck_dc_export_job_format CHECK (export_format IN ('csv', 'xlsx')),
    CONSTRAINT ck_dc_export_job_values CHECK (row_count >= 0 AND length(dataset_name) > 0)
);

CREATE INDEX IF NOT EXISTS idx_dc_export_job_scope_status ON dc_export_job (tenant_id, organization_id, export_status, created_at, id);

CREATE TABLE IF NOT EXISTS dc_table (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    table_key VARCHAR(128) NOT NULL,
    display_name VARCHAR(128) NOT NULL DEFAULT '',
    table_kind VARCHAR(16) NOT NULL DEFAULT 'landed',
    data_source_id BIGINT,
    physical_schema VARCHAR(64) NOT NULL DEFAULT 'dc_data',
    physical_name VARCHAR(128) NOT NULL DEFAULT '',
    row_count BIGINT NOT NULL DEFAULT 0,
    column_count INTEGER NOT NULL DEFAULT 0,
    storage_bytes BIGINT NOT NULL DEFAULT 0,
    owner_name VARCHAR(128) NOT NULL DEFAULT '',
    description VARCHAR(512) NOT NULL DEFAULT '',
    last_landed_at TIMESTAMPTZ,
    CONSTRAINT ck_dc_table_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_dc_table_kind CHECK (table_kind IN ('landed', 'external', 'view')),
    CONSTRAINT ck_dc_table_values CHECK (length(table_key) > 0 AND row_count >= 0 AND column_count >= 0 AND storage_bytes >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_dc_table_scope_key ON dc_table (tenant_id, organization_id, table_key);
CREATE INDEX IF NOT EXISTS idx_dc_table_scope_kind ON dc_table (tenant_id, organization_id, table_kind, updated_at, id);

CREATE TABLE IF NOT EXISTS dc_table_column (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    table_id BIGINT NOT NULL,
    column_name VARCHAR(128) NOT NULL,
    data_type VARCHAR(64) NOT NULL,
    nullable BOOLEAN NOT NULL DEFAULT TRUE,
    ordinal INTEGER NOT NULL DEFAULT 0,
    is_primary_key BOOLEAN NOT NULL DEFAULT FALSE,
    sensitivity VARCHAR(16) NOT NULL DEFAULT 'public',
    description VARCHAR(512) NOT NULL DEFAULT '',
    CONSTRAINT ck_dc_table_column_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_dc_table_column_sensitivity CHECK (sensitivity IN ('public', 'internal', 'confidential', 'restricted')),
    CONSTRAINT ck_dc_table_column_values CHECK (table_id > 0 AND length(column_name) > 0 AND ordinal >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_dc_table_column_name ON dc_table_column (tenant_id, organization_id, table_id, column_name);
CREATE INDEX IF NOT EXISTS idx_dc_table_column_table ON dc_table_column (tenant_id, organization_id, table_id, ordinal);

CREATE TABLE IF NOT EXISTS dc_workspace (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    name VARCHAR(128) NOT NULL DEFAULT '',
    description VARCHAR(512) NOT NULL DEFAULT '',
    storage_quota_bytes BIGINT NOT NULL DEFAULT 5368709120,
    instance_concurrency_quota INTEGER NOT NULL DEFAULT 4,
    daily_export_row_quota BIGINT NOT NULL DEFAULT 10000,
    audit_retention_days INTEGER NOT NULL DEFAULT 30,
    CONSTRAINT ck_dc_workspace_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_dc_workspace_scope_name ON dc_workspace (tenant_id, organization_id, name);
CREATE INDEX IF NOT EXISTS idx_dc_workspace_scope_status ON dc_workspace (tenant_id, organization_id, status, id);

CREATE TABLE IF NOT EXISTS iam_gateway_access_policy (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    name VARCHAR(128),
    policy_type INTEGER,
    subject_type INTEGER,
    subject_id BIGINT,
    subject_ref_hash VARCHAR(128),
    subject_ref_masked VARCHAR(128),
    allowed_capabilities JSONB,
    denied_capabilities JSONB,
    allowed_models JSONB,
    denied_models JSONB,
    network_policy_mode INTEGER,
    ip_rule_count INTEGER,
    ip_allowlist JSONB,
    ip_denylist JSONB,
    region_allowlist JSONB,
    max_context_tokens BIGINT,
    data_retention_mode INTEGER,
    effective_from TIMESTAMPTZ,
    effective_to TIMESTAMPTZ,
    CONSTRAINT ck_iam_gateway_access_policy_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0))
);

CREATE INDEX IF NOT EXISTS idx_iam_gateway_access_policy_tenant_subject_status ON iam_gateway_access_policy (tenant_id, organization_id, subject_type, subject_id, status);
CREATE INDEX IF NOT EXISTS idx_iam_gateway_access_policy_subject_ref ON iam_gateway_access_policy (tenant_id, organization_id, subject_type, subject_ref_hash, status);

CREATE TABLE IF NOT EXISTS iam_gateway_api_key (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    user_id BIGINT NOT NULL,
    owner_type INTEGER,
    owner_id BIGINT,
    account_group_id BIGINT NOT NULL,
    name VARCHAR(128) NOT NULL,
    key_prefix VARCHAR(32) NOT NULL,
    key_display_masked VARCHAR(64) NOT NULL,
    key_hash VARCHAR(128) NOT NULL,
    hash_alg VARCHAR(32) NOT NULL,
    secret_version BIGINT NOT NULL,
    key_secret_mode VARCHAR(16) NOT NULL DEFAULT 'plaintext',
    key_secret_plaintext TEXT,
    key_secret_ciphertext TEXT,
    key_secret_key_id VARCHAR(64),
    idempotency_key VARCHAR(128) NOT NULL,
    policy_id BIGINT,
    quota_policy_id BIGINT,
    rate_limit_policy_id BIGINT,
    environment INTEGER,
    expire_at TIMESTAMPTZ,
    last_used_at TIMESTAMPTZ,
    last_used_ip_hash VARCHAR(128),
    last_used_ip_masked VARCHAR(64),
    last_used_ip_region VARCHAR(128),
    last_revealed_at TIMESTAMPTZ,
    rotated_from_key_id BIGINT,
    revoked_at TIMESTAMPTZ,
    revoked_by BIGINT,
    CONSTRAINT ck_iam_gateway_api_key_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_iam_gateway_api_key_hash ON iam_gateway_api_key (key_hash) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_iam_gateway_api_key_idempotency ON iam_gateway_api_key (tenant_id, idempotency_key) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_iam_gateway_api_key_scope_id ON iam_gateway_api_key (tenant_id, organization_id, id);
CREATE INDEX IF NOT EXISTS idx_iam_gateway_api_key_tenant_user_status ON iam_gateway_api_key (tenant_id, organization_id, user_id, status, updated_at, id);
CREATE INDEX IF NOT EXISTS idx_iam_gateway_api_key_ai_account_group_status ON iam_gateway_api_key (tenant_id, organization_id, account_group_id, status, updated_at, id);

CREATE TABLE IF NOT EXISTS iam_gateway_api_key_account_group (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    user_id BIGINT NOT NULL,
    owner_type INTEGER,
    owner_id BIGINT,
    api_key_id BIGINT NOT NULL DEFAULT 0,
    account_group_id BIGINT NOT NULL DEFAULT 0,
    account_group_code VARCHAR(64),
    binding_role VARCHAR(32) NOT NULL DEFAULT 'route',
    routing_strategy VARCHAR(32) NOT NULL DEFAULT 'auto',
    priority INTEGER NOT NULL DEFAULT 100,
    weight INTEGER NOT NULL DEFAULT 100,
    effective_from TIMESTAMPTZ,
    effective_to TIMESTAMPTZ,
    CONSTRAINT ck_iam_gateway_api_key_account_group_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_iam_gateway_api_key_account_group_api_key FOREIGN KEY (tenant_id, organization_id, api_key_id) REFERENCES iam_gateway_api_key (tenant_id, organization_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_iam_gateway_api_key_account_group_ids CHECK (api_key_id > 0 AND account_group_id > 0),
    CONSTRAINT ck_iam_gateway_api_key_account_group_weighting CHECK (priority >= 0 AND weight >= 0),
    CONSTRAINT ck_iam_gateway_api_key_account_group_effective_interval CHECK (effective_to IS NULL OR effective_from IS NULL OR effective_to > effective_from)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_iam_gateway_api_key_account_group_uuid ON iam_gateway_api_key_account_group (uuid) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_iam_gateway_api_key_account_group_binding ON iam_gateway_api_key_account_group (tenant_id, organization_id, api_key_id, account_group_id, binding_role) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_iam_gateway_api_key_account_group_active ON iam_gateway_api_key_account_group (tenant_id, organization_id, api_key_id, status, priority, weight, id);
CREATE INDEX IF NOT EXISTS idx_iam_gateway_api_key_account_group_group ON iam_gateway_api_key_account_group (tenant_id, organization_id, account_group_id, status, priority, id);

CREATE TABLE IF NOT EXISTS iam_gateway_chain_policy (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    policy_name VARCHAR(128),
    scope_type INTEGER,
    scope_id BIGINT,
    payload JSONB,
    effective_from TIMESTAMPTZ,
    effective_to TIMESTAMPTZ,
    CONSTRAINT ck_iam_gateway_chain_policy_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_iam_gateway_chain_policy_scope ON iam_gateway_chain_policy (tenant_id, organization_id, scope_type, scope_id, status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_iam_gateway_chain_policy_scope_status ON iam_gateway_chain_policy (tenant_id, organization_id, scope_type, scope_id, status);

CREATE TABLE IF NOT EXISTS iam_gateway_membership (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    user_id BIGINT,
    organization_name_snapshot VARCHAR(200),
    is_primary INTEGER,
    member_no VARCHAR(64),
    joined_at TIMESTAMPTZ,
    CONSTRAINT ck_iam_gateway_membership_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0))
);

CREATE INDEX IF NOT EXISTS idx_iam_gateway_membership_tenant_user_status ON iam_gateway_membership (tenant_id, user_id, status, deleted_at, organization_id);

CREATE TABLE IF NOT EXISTS iam_gateway_risk_rule (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    rule_name VARCHAR(128),
    rule_category INTEGER,
    rule_type INTEGER,
    scope_type INTEGER,
    scope_id BIGINT,
    target_type INTEGER,
    target_value VARCHAR(256),
    target_value_hash VARCHAR(128),
    target_value_masked VARCHAR(128),
    target_value_cipher_ref VARCHAR(256),
    match_mode INTEGER,
    reason VARCHAR(512),
    action INTEGER,
    priority INTEGER,
    requests_per_second BIGINT,
    requests_per_minute BIGINT,
    requests_per_day BIGINT,
    tokens_per_minute BIGINT,
    burst_limit NUMERIC(38, 12),
    block_duration_seconds BIGINT,
    effective_from TIMESTAMPTZ,
    effective_to TIMESTAMPTZ,
    hit_count BIGINT,
    last_hit_at TIMESTAMPTZ,
    CONSTRAINT ck_iam_gateway_risk_rule_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_iam_gateway_risk_rule_tenant_target ON iam_gateway_risk_rule (tenant_id, organization_id, rule_type, target_type, target_value) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_iam_gateway_risk_rule_scope_priority ON iam_gateway_risk_rule (tenant_id, organization_id, rule_category, scope_type, scope_id, priority, status);
CREATE INDEX IF NOT EXISTS idx_iam_gateway_risk_rule_target_hash ON iam_gateway_risk_rule (tenant_id, organization_id, target_type, target_value_hash, status);

CREATE TABLE IF NOT EXISTS iam_user_preference (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    owner_type INTEGER NOT NULL DEFAULT 1,
    owner_id BIGINT NOT NULL,
    data_scope INTEGER NOT NULL DEFAULT 1,
    status INTEGER NOT NULL DEFAULT 1,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    language VARCHAR(32) NOT NULL DEFAULT '',
    timezone VARCHAR(64) NOT NULL DEFAULT '',
    notification_preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
    CONSTRAINT ck_iam_user_preference_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT ck_iam_user_preference_subject_scope CHECK (tenant_id > 0 AND organization_id >= 0 AND user_id > 0),
    CONSTRAINT ck_iam_user_preference_values CHECK (length(language) <= 32 AND length(timezone) <= 64 AND version >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_iam_user_preference_scope ON iam_user_preference (tenant_id, organization_id, user_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_iam_user_preference_user_updated ON iam_user_preference (tenant_id, organization_id, user_id, updated_at, id);

CREATE TABLE IF NOT EXISTS integration_webhook_endpoint (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    owner_type INTEGER NOT NULL DEFAULT 1,
    owner_id BIGINT NOT NULL,
    data_scope INTEGER NOT NULL DEFAULT 1,
    status INTEGER NOT NULL DEFAULT 1,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    endpoint_code VARCHAR(128) NOT NULL,
    name VARCHAR(128) NOT NULL,
    target_url VARCHAR(1024) NOT NULL DEFAULT '',
    event_types JSONB NOT NULL DEFAULT '[]'::jsonb,
    signing_alg VARCHAR(64) NOT NULL DEFAULT 'hmac-sha256',
    retry_policy JSONB NOT NULL DEFAULT '{}'::jsonb,
    failure_count BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT ck_integration_webhook_endpoint_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT ck_integration_webhook_endpoint_subject_scope CHECK (tenant_id > 0 AND organization_id >= 0 AND user_id > 0),
    CONSTRAINT ck_integration_webhook_endpoint_values CHECK (length(endpoint_code) > 0 AND length(name) > 0 AND length(target_url) <= 1024 AND failure_count >= 0 AND version >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_integration_webhook_endpoint_scope_code ON integration_webhook_endpoint (tenant_id, organization_id, endpoint_code) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_integration_webhook_endpoint_scope_code ON integration_webhook_endpoint (tenant_id, organization_id, endpoint_code, id);

CREATE TABLE IF NOT EXISTS ops_alert_event (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT,
    request_id VARCHAR(128),
    trace_id VARCHAR(128),
    payload_hash VARCHAR(128),
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    retention_until TIMESTAMPTZ,
    legal_hold BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    alert_no VARCHAR(128),
    severity INTEGER,
    source VARCHAR(128),
    title VARCHAR(200),
    message VARCHAR(1024),
    alert_status INTEGER,
    first_seen_at TIMESTAMPTZ,
    last_seen_at TIMESTAMPTZ,
    resolved_at TIMESTAMPTZ,
    resolved_by BIGINT,
    CONSTRAINT ck_ops_alert_event_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ops_alert_event_no ON ops_alert_event (alert_no);
CREATE INDEX IF NOT EXISTS idx_ops_alert_event_tenant_status_latest ON ops_alert_event (tenant_id, organization_id, status, last_seen_at, id);
CREATE INDEX IF NOT EXISTS idx_ops_alert_event_retention ON ops_alert_event (retention_until, id);

CREATE TABLE IF NOT EXISTS ops_audit_log (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    request_id VARCHAR(128),
    trace_id VARCHAR(128),
    operator_id BIGINT,
    action VARCHAR(128),
    target_type INTEGER,
    target_id BIGINT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    retention_until TIMESTAMPTZ,
    legal_hold BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    operator_type INTEGER,
    operator_name_snapshot VARCHAR(128),
    target_uuid VARCHAR(64),
    client_ip_hash VARCHAR(128),
    user_agent_hash VARCHAR(128),
    before_hash VARCHAR(128),
    after_hash VARCHAR(128),
    change_summary JSONB,
    risk_level INTEGER,
    approval_id BIGINT,
    CONSTRAINT ck_ops_audit_log_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0)
);

CREATE INDEX IF NOT EXISTS idx_ops_audit_log_tenant_operator_created ON ops_audit_log (tenant_id, organization_id, operator_type, operator_id, created_at, id);
CREATE INDEX IF NOT EXISTS idx_ops_audit_log_tenant_target_created ON ops_audit_log (tenant_id, organization_id, target_type, target_id, created_at, id);
CREATE INDEX IF NOT EXISTS idx_ops_audit_log_request ON ops_audit_log (tenant_id, organization_id, request_id);
CREATE UNIQUE INDEX IF NOT EXISTS ux_ops_audit_log_idempotency ON ops_audit_log (tenant_id, organization_id, action, target_uuid, request_id);
CREATE INDEX IF NOT EXISTS idx_ops_audit_log_retention ON ops_audit_log (retention_until, id);

CREATE TABLE IF NOT EXISTS ops_config_snapshot (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT,
    request_id VARCHAR(128),
    trace_id VARCHAR(128),
    payload_hash VARCHAR(128),
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    retention_until TIMESTAMPTZ,
    legal_hold BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    snapshot_no VARCHAR(128),
    config_scope INTEGER,
    config_type INTEGER,
    source_table VARCHAR(128),
    source_ids JSONB,
    config_payload JSONB,
    config_hash VARCHAR(128),
    published_at TIMESTAMPTZ,
    published_by BIGINT,
    rollback_from_snapshot_id BIGINT,
    CONSTRAINT ck_ops_config_snapshot_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ops_config_snapshot_no ON ops_config_snapshot (snapshot_no);
CREATE INDEX IF NOT EXISTS idx_ops_config_snapshot_tenant_scope ON ops_config_snapshot (tenant_id, organization_id, config_scope, config_type, created_at, id);
CREATE INDEX IF NOT EXISTS idx_ops_config_snapshot_retention ON ops_config_snapshot (retention_until, id);

CREATE TABLE IF NOT EXISTS ops_gateway_heartbeat (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT,
    request_id VARCHAR(128),
    trace_id VARCHAR(128),
    payload_hash VARCHAR(128),
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    retention_until TIMESTAMPTZ,
    legal_hold BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    instance_id BIGINT,
    heartbeat_at TIMESTAMPTZ,
    cpu_percent NUMERIC(38, 12),
    memory_percent NUMERIC(38, 12),
    disk_percent NUMERIC(38, 12),
    network_in_bytes BIGINT,
    network_out_bytes BIGINT,
    active_connections BIGINT,
    uptime_seconds BIGINT,
    open_file_count BIGINT,
    thread_count BIGINT,
    payload JSONB,
    CONSTRAINT ck_ops_gateway_heartbeat_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0))
);

CREATE INDEX IF NOT EXISTS idx_ops_gateway_heartbeat_instance_status_time ON ops_gateway_heartbeat (instance_id, status, heartbeat_at, id);
CREATE INDEX IF NOT EXISTS idx_ops_gateway_heartbeat_retention ON ops_gateway_heartbeat (retention_until, id);

CREATE TABLE IF NOT EXISTS ops_gateway_instance (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    instance_code VARCHAR(128),
    deployment_mode INTEGER,
    region VARCHAR(64),
    cell VARCHAR(64),
    version_name VARCHAR(64),
    host_name VARCHAR(128),
    ip_address_hash VARCHAR(128),
    ip_address_masked VARCHAR(64),
    node_name VARCHAR(128),
    pod_name VARCHAR(128),
    container_id_hash VARCHAR(128),
    desktop_device_hash VARCHAR(128),
    runtime_type INTEGER,
    orchestrator INTEGER,
    started_at TIMESTAMPTZ,
    last_heartbeat_at TIMESTAMPTZ,
    health_status INTEGER,
    config_hash VARCHAR(128),
    CONSTRAINT ck_ops_gateway_instance_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ops_gateway_instance_code ON ops_gateway_instance (instance_code);
CREATE INDEX IF NOT EXISTS idx_ops_gateway_instance_tenant_status_heartbeat ON ops_gateway_instance (tenant_id, organization_id, status, deleted_at, last_heartbeat_at, updated_at, id);

CREATE TABLE IF NOT EXISTS ops_job_execution (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT,
    request_id VARCHAR(128),
    trace_id VARCHAR(128),
    payload_hash VARCHAR(128),
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    retention_until TIMESTAMPTZ,
    legal_hold BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    job_name VARCHAR(128),
    job_type INTEGER,
    trigger_type INTEGER,
    started_at TIMESTAMPTZ,
    ended_at TIMESTAMPTZ,
    duration_ms BIGINT,
    execution_status INTEGER,
    processed_count BIGINT,
    success_count BIGINT,
    failure_count BIGINT,
    failure_reason VARCHAR(1024),
    payload JSONB,
    CONSTRAINT ck_ops_job_execution_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0))
);

CREATE INDEX IF NOT EXISTS idx_ops_job_execution_name_started ON ops_job_execution (job_name, started_at, id);
CREATE INDEX IF NOT EXISTS idx_ops_job_execution_status_started ON ops_job_execution (execution_status, started_at, id);
CREATE INDEX IF NOT EXISTS idx_ops_job_execution_model_ranking_scope_started ON ops_job_execution (tenant_id, organization_id, status, job_type, job_name, started_at, id);
CREATE INDEX IF NOT EXISTS idx_ops_job_execution_retention ON ops_job_execution (retention_until, id);

CREATE TABLE IF NOT EXISTS ops_metric_snapshot (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    source_type VARCHAR(128),
    source_id BIGINT,
    source_version BIGINT NOT NULL,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    rebuild_version BIGINT NOT NULL DEFAULT 0,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    metric_scope INTEGER NOT NULL,
    metric_name VARCHAR(128) NOT NULL,
    metric_period INTEGER NOT NULL,
    period_start TIMESTAMPTZ NOT NULL,
    period_end TIMESTAMPTZ,
    dimension_key VARCHAR(128) NOT NULL,
    dimension_value VARCHAR(256) NOT NULL,
    metric_value NUMERIC(38, 12) NOT NULL,
    metric_unit VARCHAR(64),
    payload JSONB,
    CONSTRAINT ck_ops_metric_snapshot_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT ck_ops_metric_snapshot_period_interval CHECK (period_end IS NULL OR period_end > period_start)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ops_metric_snapshot ON ops_metric_snapshot (tenant_id, organization_id, metric_scope, metric_name, metric_period, period_start, dimension_key, dimension_value);
CREATE INDEX IF NOT EXISTS idx_ops_metric_snapshot_name_period ON ops_metric_snapshot (tenant_id, organization_id, metric_name, period_start, id);
CREATE INDEX IF NOT EXISTS idx_ops_metric_snapshot_scope_period ON ops_metric_snapshot (tenant_id, organization_id, metric_scope, metric_period, period_start, id);

CREATE TABLE IF NOT EXISTS ops_notification_message (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    app_id VARCHAR(128),
    scope_type INTEGER NOT NULL DEFAULT 1,
    message_code VARCHAR(128),
    message_type INTEGER,
    title VARCHAR(200),
    summary VARCHAR(512),
    content TEXT,
    severity INTEGER,
    priority INTEGER NOT NULL DEFAULT 0,
    show_as_popup BOOLEAN NOT NULL DEFAULT FALSE,
    action_url VARCHAR(1024),
    published_at TIMESTAMPTZ,
    expire_at TIMESTAMPTZ,
    CONSTRAINT ck_ops_notification_message_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ops_notification_message_scope_id ON ops_notification_message (tenant_id, organization_id, id);
CREATE INDEX IF NOT EXISTS idx_ops_notification_message_scope ON ops_notification_message (tenant_id, organization_id, app_id, scope_type, status, published_at, id);
CREATE INDEX IF NOT EXISTS idx_ops_notification_message_popup ON ops_notification_message (tenant_id, organization_id, show_as_popup, published_at, id);

CREATE TABLE IF NOT EXISTS ops_notification_delivery (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    app_id VARCHAR(128) NOT NULL DEFAULT 'default',
    message_id BIGINT NOT NULL,
    delivery_channel INTEGER NOT NULL,
    delivery_status INTEGER,
    read_at TIMESTAMPTZ,
    popup_seen_at TIMESTAMPTZ,
    archived_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    failure_code VARCHAR(128),
    retry_count INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT ck_ops_notification_delivery_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT fk_ops_notification_delivery_message FOREIGN KEY (tenant_id, organization_id, message_id) REFERENCES ops_notification_message (tenant_id, organization_id, id) ON DELETE RESTRICT,
    CONSTRAINT ck_ops_notification_delivery_retry_count CHECK (retry_count >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ops_notification_delivery_user_message_app ON ops_notification_delivery (tenant_id, organization_id, message_id, user_id, app_id, delivery_channel);
CREATE INDEX IF NOT EXISTS idx_ops_notification_delivery_user_read ON ops_notification_delivery (tenant_id, organization_id, user_id, app_id, read_at, created_at, id);
CREATE INDEX IF NOT EXISTS idx_ops_notification_delivery_popup_seen ON ops_notification_delivery (tenant_id, organization_id, user_id, app_id, popup_seen_at, id);

CREATE TABLE IF NOT EXISTS ops_notification_recipient (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    message_id BIGINT NOT NULL,
    app_id VARCHAR(128),
    recipient_type INTEGER NOT NULL,
    recipient_value VARCHAR(256),
    recipient_user_id BIGINT,
    recipient_role_code VARCHAR(128),
    CONSTRAINT ck_ops_notification_recipient_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_ops_notification_recipient_message FOREIGN KEY (tenant_id, organization_id, message_id) REFERENCES ops_notification_message (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_ops_notification_recipient_message ON ops_notification_recipient (tenant_id, organization_id, message_id, status, id);
CREATE INDEX IF NOT EXISTS idx_ops_notification_recipient_user ON ops_notification_recipient (tenant_id, organization_id, recipient_type, recipient_user_id, status, id);
CREATE INDEX IF NOT EXISTS idx_ops_notification_recipient_role ON ops_notification_recipient (tenant_id, organization_id, recipient_type, recipient_role_code, status, id);

CREATE TABLE IF NOT EXISTS ops_referral_invite_code (
    id BIGINT NOT NULL PRIMARY KEY,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT NOT NULL,
    invite_code VARCHAR(32) NOT NULL,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_ops_referral_invite_code_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ops_referral_invite_code_tenant_user ON ops_referral_invite_code (tenant_id, organization_id, user_id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ops_referral_invite_code_tenant_code ON ops_referral_invite_code (tenant_id, organization_id, invite_code);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ops_referral_invite_code_tenant_user ON ops_referral_invite_code (tenant_id, organization_id, user_id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ops_referral_invite_code_tenant_code ON ops_referral_invite_code (tenant_id, organization_id, invite_code);
CREATE INDEX IF NOT EXISTS idx_ops_referral_invite_code_code ON ops_referral_invite_code (invite_code);

CREATE TABLE IF NOT EXISTS ops_referral_relation (
    id BIGINT NOT NULL PRIMARY KEY,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    invitee_user_id BIGINT NOT NULL,
    inviter_user_id BIGINT NOT NULL,
    invite_code VARCHAR(32) NOT NULL,
    source VARCHAR(16) NOT NULL DEFAULT 'register',
    status INTEGER NOT NULL DEFAULT 1,
    reward_status VARCHAR(16) NOT NULL DEFAULT 'pending',
    claimed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_ops_referral_relation_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ops_referral_relation_tenant_invitee ON ops_referral_relation (tenant_id, organization_id, invitee_user_id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ops_referral_relation_tenant_invitee ON ops_referral_relation (tenant_id, organization_id, invitee_user_id);
CREATE INDEX IF NOT EXISTS idx_ops_referral_relation_inviter ON ops_referral_relation (tenant_id, organization_id, inviter_user_id, created_at, id);
CREATE INDEX IF NOT EXISTS idx_ops_referral_relation_code ON ops_referral_relation (tenant_id, organization_id, invite_code);
CREATE INDEX IF NOT EXISTS idx_ops_referral_relation_list ON ops_referral_relation (tenant_id, organization_id, status, created_at, id);

CREATE TABLE IF NOT EXISTS ops_referral_stat_snapshot (
    id BIGINT NOT NULL PRIMARY KEY,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    inviter_user_id BIGINT NOT NULL,
    inviter_name_snapshot VARCHAR(256),
    inviter_email_snapshot VARCHAR(256),
    total_invited_count BIGINT NOT NULL DEFAULT 0,
    total_revenue_amount NUMERIC(18, 2) NOT NULL DEFAULT 0,
    reward_awarded_amount NUMERIC(18, 2) NOT NULL DEFAULT 0,
    invite_link VARCHAR(512),
    status INTEGER NOT NULL DEFAULT 1,
    snapshot_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_ops_referral_stat_snapshot_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ops_referral_stat_snapshot ON ops_referral_stat_snapshot (tenant_id, organization_id, inviter_user_id, snapshot_at);
CREATE UNIQUE INDEX IF NOT EXISTS uk_ops_referral_stat_snapshot ON ops_referral_stat_snapshot (tenant_id, organization_id, inviter_user_id, snapshot_at);

CREATE TABLE IF NOT EXISTS ops_referral_strategy (
    id BIGINT NOT NULL PRIMARY KEY,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    name VARCHAR(128) NOT NULL,
    description VARCHAR(512) NOT NULL DEFAULT '',
    status VARCHAR(16) NOT NULL DEFAULT 'disabled',
    reward_type VARCHAR(16) NOT NULL DEFAULT 'POINTS',
    reward_value VARCHAR(64) NOT NULL,
    reward_target VARCHAR(16) NOT NULL DEFAULT 'INVITER',
    trigger_event VARCHAR(16) NOT NULL DEFAULT 'REGISTER',
    max_rewards_per_inviter BIGINT NOT NULL DEFAULT 0,
    starts_at TIMESTAMPTZ,
    ends_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_ops_referral_strategy_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0))
);

CREATE INDEX IF NOT EXISTS idx_ops_referral_strategy_tenant_status ON ops_referral_strategy (tenant_id, organization_id, status, created_at, id);

CREATE TABLE IF NOT EXISTS pricing_default_region (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    vendor_code VARCHAR(64) NOT NULL,
    provider_code VARCHAR(64) NOT NULL DEFAULT '',
    product_code VARCHAR(160) NOT NULL,
    resource_code VARCHAR(256) NOT NULL DEFAULT '',
    catalog_key VARCHAR(256) NOT NULL,
    resource_key VARCHAR(64) NOT NULL DEFAULT '',
    default_region_code VARCHAR(64) NOT NULL,
    currency_code VARCHAR(3) NOT NULL,
    description VARCHAR(1024),
    effective_from TIMESTAMPTZ NOT NULL,
    effective_to TIMESTAMPTZ,
    CONSTRAINT ck_pricing_default_region_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_pricing_default_region_currency CHECK (currency_code ~ '^[A-Z]{3}$'),
    CONSTRAINT ck_pricing_default_region_region_not_blank CHECK (BTRIM(default_region_code) <> ''),
    CONSTRAINT ck_pricing_default_region_interval CHECK (effective_to IS NULL OR effective_to > effective_from),
    CONSTRAINT ck_pricing_default_region_resource_key_blank CHECK (BTRIM(resource_key) <> '')
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_default_region_uuid ON pricing_default_region (uuid) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_default_region_scope_id ON pricing_default_region (tenant_id, organization_id, id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_default_region_resource_key ON pricing_default_region (tenant_id, organization_id, resource_key) WHERE deleted_at IS NULL AND BTRIM(resource_key) <> '';
CREATE UNIQUE INDEX IF NOT EXISTS uq_pricing_default_region_scope_reference ON pricing_default_region (tenant_id, organization_id, id);
CREATE INDEX IF NOT EXISTS idx_pricing_default_region_catalog_key ON pricing_default_region (tenant_id, organization_id, vendor_code, catalog_key, default_region_code, id);
CREATE INDEX IF NOT EXISTS idx_pricing_default_region_resource_key ON pricing_default_region (tenant_id, organization_id, resource_key, default_region_code, id);

CREATE TABLE IF NOT EXISTS sdkwork_node_registry (
    node_id INTEGER NOT NULL PRIMARY KEY CHECK (node_id BETWEEN 0 AND 1023),
    service_name TEXT NOT NULL,
    instance_identity TEXT NOT NULL,
    hostname TEXT NOT NULL,
    pid BIGINT NOT NULL,
    lease_token TEXT NOT NULL,
    lease_version BIGINT NOT NULL DEFAULT 1,
    started_at_ms BIGINT NOT NULL,
    last_heartbeat_at_ms BIGINT NOT NULL,
    expires_at_ms BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sdkwork_node_registry_service_expiry ON sdkwork_node_registry (service_name, expires_at_ms);

CREATE TABLE IF NOT EXISTS storage_bucket (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    provider_id BIGINT NOT NULL,
    bucket_name VARCHAR(128) NOT NULL,
    bucket_region VARCHAR(64) NOT NULL DEFAULT '',
    logical_scope VARCHAR(64) NOT NULL,
    CONSTRAINT ck_storage_bucket_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_storage_bucket_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND provider_id > 0),
    CONSTRAINT ck_storage_bucket_values CHECK (length(bucket_name) > 0 AND length(logical_scope) > 0 AND length(bucket_region) <= 64)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_storage_bucket_scope_name ON storage_bucket (tenant_id, organization_id, provider_id, bucket_name);
CREATE INDEX IF NOT EXISTS ix_storage_bucket_scope_scope ON storage_bucket (tenant_id, organization_id, logical_scope, bucket_name);

CREATE TABLE IF NOT EXISTS storage_default_bucket_policy (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    logical_scope VARCHAR(64) NOT NULL,
    bucket_id BIGINT NOT NULL,
    bucket_logical_scope VARCHAR(64) NOT NULL,
    updated_by BIGINT NOT NULL DEFAULT 0,
    reason VARCHAR(512) NOT NULL DEFAULT '',
    request_id VARCHAR(128) NOT NULL DEFAULT '',
    CONSTRAINT ck_storage_default_bucket_policy_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_storage_default_bucket_scope CHECK (tenant_id >= 0 AND organization_id >= 0),
    CONSTRAINT ck_storage_default_bucket_values CHECK (length(logical_scope) > 0 AND length(bucket_logical_scope) > 0 AND bucket_id > 0 AND length(reason) <= 512)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_storage_default_bucket_scope ON storage_default_bucket_policy (tenant_id, organization_id, logical_scope);
CREATE INDEX IF NOT EXISTS ix_storage_default_bucket_scope_updated ON storage_default_bucket_policy (tenant_id, organization_id, status, updated_at);

CREATE TABLE IF NOT EXISTS storage_gc_job (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    job_type VARCHAR(32) NOT NULL,
    dry_run BOOLEAN NOT NULL DEFAULT TRUE,
    requested_by BIGINT NOT NULL DEFAULT 0,
    idempotency_key VARCHAR(128) NOT NULL,
    request_id VARCHAR(128) NOT NULL DEFAULT '',
    criteria_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    result_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    candidate_count BIGINT NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMPTZ,
    CONSTRAINT ck_storage_gc_job_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_storage_gc_job_scope CHECK (tenant_id >= 0 AND organization_id >= 0),
    CONSTRAINT ck_storage_gc_job_values CHECK (candidate_count >= 0 AND length(job_type) > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_storage_gc_job_idempotency ON storage_gc_job (tenant_id, organization_id, idempotency_key);
CREATE INDEX IF NOT EXISTS ix_storage_gc_job_scope_created ON storage_gc_job (tenant_id, organization_id, status, id);
CREATE INDEX IF NOT EXISTS ix_storage_gc_job_uuid ON storage_gc_job (uuid);

CREATE TABLE IF NOT EXISTS storage_generation_delivery_policy (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    scope_type VARCHAR(32) NOT NULL,
    scope_id VARCHAR(128) NOT NULL,
    media_kind VARCHAR(16) NOT NULL DEFAULT 'all',
    delivery_mode VARCHAR(16) NOT NULL,
    drive_space_id VARCHAR(128),
    drive_folder_node_id VARCHAR(128),
    download_deadline_seconds INTEGER,
    vendor_expiry_action VARCHAR(16) NOT NULL DEFAULT 'keep_reference',
    delete_remote_after_download BOOLEAN NOT NULL DEFAULT TRUE,
    reason VARCHAR(512),
    request_id VARCHAR(128) NOT NULL DEFAULT '',
    CONSTRAINT ck_storage_generation_delivery_policy_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_storage_generation_delivery_policy_scope CHECK (tenant_id >= 0 AND organization_id >= 0),
    CONSTRAINT ck_storage_generation_delivery_policy_values CHECK (scope_type IN ('organization', 'tenant', 'user') AND media_kind IN ('all', 'image', 'video', 'audio') AND delivery_mode IN ('remote_only', 'to_drive') AND vendor_expiry_action IN ('delete_remote', 'fail_job', 'keep_reference') AND (download_deadline_seconds IS NULL OR download_deadline_seconds > 0) AND length(scope_id) > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_storage_generation_delivery_policy_scope ON storage_generation_delivery_policy (tenant_id, organization_id, scope_type, scope_id, media_kind);
CREATE INDEX IF NOT EXISTS ix_storage_generation_delivery_policy_scope_status ON storage_generation_delivery_policy (tenant_id, organization_id, status, media_kind, id);

CREATE TABLE IF NOT EXISTS storage_provider (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    name VARCHAR(128) NOT NULL DEFAULT '',
    supplier_code VARCHAR(64) NOT NULL,
    provider_type VARCHAR(64) NOT NULL,
    endpoint_url VARCHAR(512) NOT NULL DEFAULT '',
    region VARCHAR(64) NOT NULL DEFAULT '',
    CONSTRAINT ck_storage_provider_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_storage_provider_scope CHECK (tenant_id >= 0 AND organization_id >= 0),
    CONSTRAINT ck_storage_provider_values CHECK (length(supplier_code) > 0 AND length(provider_type) > 0 AND length(endpoint_url) <= 512 AND length(region) <= 64)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_storage_provider_scope_code ON storage_provider (tenant_id, organization_id, supplier_code);
CREATE INDEX IF NOT EXISTS ix_storage_provider_scope_status ON storage_provider (tenant_id, organization_id, status, supplier_code);

CREATE TABLE IF NOT EXISTS storage_quota_policy (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    scope_type VARCHAR(32) NOT NULL,
    scope_id VARCHAR(128) NOT NULL,
    quota_limit_bytes BIGINT NOT NULL,
    single_file_limit_bytes BIGINT,
    enforcement VARCHAR(16) NOT NULL DEFAULT 'hard',
    idempotency_key VARCHAR(128) NOT NULL,
    request_id VARCHAR(128) NOT NULL DEFAULT '',
    CONSTRAINT ck_storage_quota_policy_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_storage_quota_policy_scope CHECK (tenant_id >= 0 AND organization_id >= 0),
    CONSTRAINT ck_storage_quota_policy_values CHECK (quota_limit_bytes >= 0 AND (single_file_limit_bytes IS NULL OR single_file_limit_bytes >= 0) AND enforcement IN ('hard', 'soft') AND length(scope_type) > 0 AND length(scope_id) > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_storage_quota_policy_scope ON storage_quota_policy (tenant_id, organization_id, scope_type, scope_id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_storage_quota_policy_idempotency ON storage_quota_policy (tenant_id, organization_id, idempotency_key);
CREATE INDEX IF NOT EXISTS ix_storage_quota_policy_scope_status ON storage_quota_policy (tenant_id, organization_id, scope_type, status, id);

CREATE TABLE IF NOT EXISTS storage_reconciliation_run (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    provider_id BIGINT,
    bucket_id BIGINT,
    run_type VARCHAR(32) NOT NULL,
    dry_run BOOLEAN NOT NULL DEFAULT TRUE,
    requested_by BIGINT NOT NULL DEFAULT 0,
    idempotency_key VARCHAR(128) NOT NULL,
    request_id VARCHAR(128) NOT NULL DEFAULT '',
    summary_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    status INTEGER NOT NULL DEFAULT 1,
    missing_object_count BIGINT NOT NULL DEFAULT 0,
    orphan_object_count BIGINT NOT NULL DEFAULT 0,
    checksum_mismatch_count BIGINT NOT NULL DEFAULT 0,
    started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_storage_reconciliation_run_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_storage_reconciliation_run_scope CHECK (tenant_id >= 0 AND organization_id >= 0),
    CONSTRAINT ck_storage_reconciliation_run_values CHECK (missing_object_count >= 0 AND orphan_object_count >= 0 AND checksum_mismatch_count >= 0 AND length(run_type) > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_storage_reconciliation_run_idempotency ON storage_reconciliation_run (tenant_id, organization_id, idempotency_key);
CREATE INDEX IF NOT EXISTS ix_storage_reconciliation_run_scope_created ON storage_reconciliation_run (tenant_id, organization_id, status, id);
CREATE INDEX IF NOT EXISTS ix_storage_reconciliation_run_uuid ON storage_reconciliation_run (uuid);

CREATE TABLE IF NOT EXISTS storage_usage_counter (
    id BIGINT NOT NULL PRIMARY KEY,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    scope_type VARCHAR(32) NOT NULL,
    scope_id VARCHAR(128) NOT NULL,
    used_logical_bytes BIGINT NOT NULL DEFAULT 0,
    reserved_bytes BIGINT NOT NULL DEFAULT 0,
    file_count BIGINT NOT NULL DEFAULT 0,
    version BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT ck_storage_usage_counter_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_storage_usage_counter_scope CHECK (tenant_id >= 0 AND organization_id >= 0),
    CONSTRAINT ck_storage_usage_counter_values CHECK (used_logical_bytes >= 0 AND reserved_bytes >= 0 AND file_count >= 0 AND length(scope_type) > 0 AND length(scope_id) > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_storage_usage_counter_scope ON storage_usage_counter (tenant_id, organization_id, scope_type, scope_id);
CREATE INDEX IF NOT EXISTS ix_storage_usage_counter_scope_id ON storage_usage_counter (tenant_id, organization_id, scope_type, id);

CREATE TABLE IF NOT EXISTS storage_vendor_asset_ttl (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    vendor_code VARCHAR(64) NOT NULL,
    media_kind VARCHAR(16) NOT NULL,
    ttl_seconds INTEGER NOT NULL,
    source VARCHAR(16) NOT NULL DEFAULT 'default',
    reason VARCHAR(512),
    request_id VARCHAR(128) NOT NULL DEFAULT '',
    CONSTRAINT ck_storage_vendor_asset_ttl_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_storage_vendor_asset_ttl_scope CHECK (tenant_id >= 0 AND organization_id >= 0),
    CONSTRAINT ck_storage_vendor_asset_ttl_values CHECK (media_kind IN ('image', 'video', 'audio') AND source IN ('default', 'operator', 'upstream') AND ttl_seconds > 0 AND length(vendor_code) > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_storage_vendor_asset_ttl_scope ON storage_vendor_asset_ttl (tenant_id, organization_id, vendor_code, media_kind);
CREATE INDEX IF NOT EXISTS ix_storage_vendor_asset_ttl_scope_status ON storage_vendor_asset_ttl (tenant_id, organization_id, status, media_kind, id);


-- runtime objects from migrations/postgres/0085_cloudrouter_baseline_reconcile.up.sql
ALTER TABLE ai_upstream_supplier_endpoint
    ADD COLUMN IF NOT EXISTS vendor_codes JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE ai_upstream_supplier
    ADD COLUMN IF NOT EXISTS default_base_url VARCHAR(2048);

ALTER TABLE ai_upstream_account
    ADD COLUMN IF NOT EXISTS default_base_url VARCHAR(2048);

ALTER TABLE ai_upstream_account
    ADD COLUMN IF NOT EXISTS protocols JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_user_occurred
    ON ai_metering_usage (tenant_id, organization_id, user_id, occurred_at, id);

ALTER TABLE ai_upstream_account_group
    ADD COLUMN IF NOT EXISTS group_type VARCHAR(32) NOT NULL DEFAULT 'mixed';
ALTER TABLE ai_upstream_account_group
    ADD COLUMN IF NOT EXISTS modalities JSONB NOT NULL DEFAULT '[]'::jsonb;

-- The pre-modality constraint allowed exactly one default group per tenant and
-- organization, which made per-modality default pools unrepresentable.
DROP INDEX IF EXISTS uk_ai_upstream_account_group_default_per_tenant;
DROP INDEX IF EXISTS uk_ai_upstream_account_group_default_per_modality;

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_account_group_default_per_modality
    ON ai_upstream_account_group (tenant_id, organization_id, group_type)
    WHERE is_default AND deleted_at IS NULL;

--   as a keyset seek instead of a tenant-wide scan plus sort. The list orders by
--   `(started_at DESC, id DESC)` and scopes on either the authorization
--   organization (falling back to the owning organization) or, for
--   billing-visibility, `billing_organization_id`. Before this migration no index
--   terminated in `started_at, id` for the authorization-organization predicate,
--   and no index covered `billing_organization_id` at all, so PostgreSQL scanned
--   the tenant slice and sorted every qualifying row before applying LIMIT.
--   The two `user`/`token`/`model` free-text filters are case-insensitive
--   substring searches; they are served by trigram indexes when `pg_trgm` is
--   available. That part is optional and skipped when the extension cannot be
--   created, so the migration stays runnable on managed clusters where the
--   extension must be provisioned by the platform owner.
--   design assumes 1e8 rows per large tenant is possible, so every index is a
--   single sequential build per table rather than per tenant.
--   Schedule during a low-traffic window; each build is a single pass.
--   `pg_stat_all_indexes` for the new indexes after deploy.

-- Authorization-organization scope, ordered exactly as the API sorts.
-- `COALESCE(authorization_organization_id, organization_id)` cannot use a leading
-- indexed column, so the list query is rewritten to test both branches explicitly.
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_authorization_started
    ON ai_metering_request_trace (tenant_id, authorization_organization_id, status, started_at DESC, id DESC);

-- Billing-organization visibility branch, which previously had no index at all.
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_billing_started
    ON ai_metering_request_trace (tenant_id, billing_organization_id, status, started_at DESC, id DESC)
    WHERE billing_organization_id IS NOT NULL;

-- Owning-organization fallback branch for rows whose authorization organization
-- is still unresolved.
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_org_status_started
    ON ai_metering_request_trace (tenant_id, organization_id, status, started_at DESC, id DESC);

-- `billable_usage` projects the request id as
-- `COALESCE(NULLIF(request_id, ''), invocation_id)`. The admin record list joins
-- the ledger on exactly that expression, and an expression predicate cannot use
-- a plain-column index, so the ledger is scanned in full for every page. These
-- expression indexes make the projection sargable.
CREATE INDEX IF NOT EXISTS idx_cloudrouter_charge_line_effective_request
    ON cloudrouter_charge_line (tenant_id, organization_id, (COALESCE(NULLIF(request_id, ''), invocation_id)));

CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_effective_request
    ON ai_metering_usage (tenant_id, organization_id, (COALESCE(NULLIF(request_id, ''), CAST(id AS TEXT))));

-- `billable_usage` is now joined per request id instead of aggregating the whole
-- tenant. This index serves those point lookups on the charge-line ledger.
CREATE INDEX IF NOT EXISTS idx_cloudrouter_charge_line_request
    ON cloudrouter_charge_line (tenant_id, organization_id, request_id);

-- Administrative seat/enterprise-order filtering on the same ordered keyset.
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_order_status_started
    ON ai_metering_request_trace (tenant_id, enterprise_order_id, status, started_at DESC, id DESC)
    WHERE enterprise_order_id IS NOT NULL;

-- Optional full-text support for the user/token/model filters. Each branch of
-- those predicates is `lower(COALESCE(col, '')) LIKE '%needle%'`, which only a
-- trigram index can serve.
DO $$
BEGIN
    BEGIN
        CREATE EXTENSION IF NOT EXISTS pg_trgm;
    EXCEPTION WHEN insufficient_privilege OR feature_not_supported THEN
        RAISE NOTICE 'pg_trgm unavailable; record free-text filters stay unindexed until it is provisioned';
        RETURN;
    END;
    CREATE INDEX IF NOT EXISTS gin_ai_metering_request_trace_owner_name
        ON ai_metering_request_trace USING gin (lower(COALESCE(owner_name_snapshot, '')) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS gin_ai_metering_request_trace_api_key_name
        ON ai_metering_request_trace USING gin (lower(COALESCE(api_key_name_snapshot, '')) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS gin_ai_metering_request_trace_account_group
        ON ai_metering_request_trace USING gin (lower(COALESCE(account_group_snapshot, '')) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS gin_ai_metering_request_trace_requested_model
        ON ai_metering_request_trace USING gin (lower(COALESCE(requested_model, '')) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS gin_ai_metering_request_trace_provider_model
        ON ai_metering_request_trace USING gin (lower(COALESCE(provider_model, '')) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS gin_ai_metering_request_trace_request_id
        ON ai_metering_request_trace USING gin (lower(COALESCE(request_id, '')) gin_trgm_ops);
END
$$;

ANALYZE ai_metering_request_trace;
ANALYZE cloudrouter_charge_line;

--   fields from `ops_audit_log`.
--
--   The transaction-center provider-account projection issues three correlated
--   subqueries per account row, each filtering on
--   `(tenant_id, organization_id, action, target_uuid)` and taking the newest row
--   by `id DESC`:
--
--       SELECT audit.change_summary->>'accountRole'
--       FROM ops_audit_log audit
--       WHERE audit.tenant_id = ... AND audit.organization_id = ...
--         AND audit.action IN ('payments.provider_account.create',
--                              'payments.provider_account.update')
--         AND audit.target_uuid = <account id>
--       ORDER BY audit.id DESC LIMIT 1
--
--   `target_uuid` carried no usable index: the existing
--   `ux_ops_audit_log_idempotency (tenant_id, organization_id, action,
--   target_uuid, request_id)` cannot serve it because `action` is matched with
--   `IN (...)` and `request_id` follows `target_uuid`. Without a supporting
--   index each subquery walked the primary key backwards and discarded tens of
--   thousands of rows. Measured on 2 M audit rows: the 50-account projection
--   took 845 ms before this index and 1.3 ms after it.
--   expect 1e7+ rows on a long-lived install.
--   build. Audit inserts happen on every admin write, so build in a
--   low-traffic window.

CREATE INDEX IF NOT EXISTS idx_ops_audit_log_target_uuid_created
    ON ops_audit_log (tenant_id, organization_id, target_uuid, id DESC);

ANALYZE ops_audit_log;

--   /backend/v3/api/system/dashboard/admin/overview`) from index range scans
--   instead of tenant-wide ledger scans.
--
--   The overview composes one `billable_usage` union shared by five section
--   queries. Before this migration neither branch could terminate on the time
--   window: `cloudrouter_charge_line` only had a dashboard index whose leading
--   columns are `(tenant_id, organization_id, user_id, charge_status, ...)`, so
--   the 90-day `charged_at` predicate could not drive an index range and the
--   rating-decision / usage-measurement joins were paid for every historical
--   charge line; `ai_metering_usage` had a `(tenant_id, occurred_at)` index but
--   no `(tenant_id, organization_id, occurred_at)` form for the organization
--   scoped legacy branch. The request-trace lateral join that resolves the
--   owner name per charge line matched `(tenant_id, organization_id,
--   request_id)` through the unique attempt index, then filtered `status` and
--   sorted attempts.
--
--   These three indexes make each of those steps a bounded index read.
--   request volume; expect 1e8 rows per large tenant over the retention window.
--   build. Schedule during a low-traffic window; each build is a single pass.
--   `pg_stat_user_indexes.idx_scan` for the new indexes afterwards.

-- 90-day billable charge lines for one organization, in charged_at order.
CREATE INDEX IF NOT EXISTS idx_cloudrouter_charge_line_billable_charged
    ON cloudrouter_charge_line (tenant_id, organization_id, charge_status, charged_at, id)
    WHERE status = 1;

-- Legacy (pre-ledger) billable usage for one organization, in occurred_at order.
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_billable_org_occurred
    ON ai_metering_usage (tenant_id, organization_id, occurred_at, id)
    WHERE status = 1;

-- Per-request owner snapshot lookup: the dashboard resolves the owner name for
-- each charge line through `request_id`, filtered to successful traces and the
-- newest attempt.
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_request_status_started
    ON ai_metering_request_trace (tenant_id, organization_id, request_id, status, started_at DESC, id DESC);

ANALYZE cloudrouter_charge_line;
ANALYZE ai_metering_usage;
ANALYZE ai_metering_request_trace;

--   ordered index instead of a tenant slice plus sort.
--
--   `GET /backend/v3/api/billing/referrals/stats` orders
--   `ops_referral_stat_snapshot` by `(snapshot_at DESC, id DESC)` filtered on
--   `(tenant_id, organization_id, status)`; `GET
--   /backend/v3/api/billing/referral_strategies` does the same on
--   `ops_referral_strategy` by `(updated_at DESC, id DESC)`. Neither table had
--   an index whose trailing columns match that order, so PostgreSQL read the
--   tenant slice and sorted it before applying LIMIT/OFFSET. `COUNT(*) OVER()`
--   forces the whole filtered slice to be read regardless of the page, which
--   makes the sort the dominant cost as snapshots accumulate.
--   expect 1e5+ rows on a long-lived install.
--   build; both tables are low-write, so the build is short.

CREATE INDEX IF NOT EXISTS idx_ops_referral_stat_snapshot_list
    ON ops_referral_stat_snapshot (tenant_id, organization_id, status, snapshot_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_ops_referral_strategy_list
    ON ops_referral_strategy (tenant_id, organization_id, status, updated_at DESC, id DESC);

ANALYZE ops_referral_stat_snapshot;
ANALYZE ops_referral_strategy;

CREATE INDEX IF NOT EXISTS idx_ai_upstream_supplier_supported_vendors
    ON ai_upstream_supplier USING GIN (supported_vendor_codes);
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_admin_recent
    ON ai_metering_request_trace (tenant_id, organization_id, status, started_at DESC, id DESC)
    INCLUDE (request_id, user_id, owner_name_snapshot, api_key_name_snapshot,
             provider_model, requested_model, prompt_tokens, completion_tokens, http_status, error_type,
             provider_error_code, created_at)
    WHERE status = 1;
-- Membership-seat attribution index hardening final shapes (retiring old full indexes).
DROP INDEX IF EXISTS idx_ai_metering_usage_membership_seat;
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_membership_seat
    ON ai_metering_usage (tenant_id, membership_seat_assignment_id, occurred_at, id)
    WHERE membership_seat_assignment_id IS NOT NULL;
DROP INDEX IF EXISTS idx_ai_metering_usage_attribution_seat;
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_attribution_seat
    ON ai_metering_usage (tenant_id, seat_id, occurred_at, id)
    WHERE seat_id IS NOT NULL;
DROP INDEX IF EXISTS idx_ai_metering_usage_attribution_order;
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_attribution_order
    ON ai_metering_usage (tenant_id, enterprise_order_id, occurred_at, id)
    WHERE enterprise_order_id IS NOT NULL;
DROP INDEX IF EXISTS idx_ai_metering_request_trace_membership_seat;
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_membership_seat
    ON ai_metering_request_trace (tenant_id, membership_seat_assignment_id, started_at, id)
    WHERE membership_seat_assignment_id IS NOT NULL;
DROP INDEX IF EXISTS idx_ai_metering_request_trace_attribution_seat;
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_attribution_seat
    ON ai_metering_request_trace (tenant_id, seat_id, started_at, id)
    WHERE seat_id IS NOT NULL;
DROP INDEX IF EXISTS idx_ai_metering_request_trace_attribution_order;
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_attribution_order
    ON ai_metering_request_trace (tenant_id, enterprise_order_id, started_at, id)
    WHERE enterprise_order_id IS NOT NULL;
DROP INDEX IF EXISTS idx_ai_chat_message_membership_seat;
CREATE INDEX IF NOT EXISTS idx_ai_chat_message_membership_seat
    ON ai_chat_message (tenant_id, organization_id, membership_seat_assignment_id, id)
    WHERE membership_seat_assignment_id IS NOT NULL;
