--
-- PostgreSQL database dump
--


-- Dumped from database version 18.6 (Debian 18.6-1.pgdg12+2)
-- Dumped by pg_dump version 18.6 (Debian 18.6-1.pgdg12+2)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: ai_account_group_tag; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_account_group_tag (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    tag_code character varying(64) NOT NULL,
    label_i18n jsonb DEFAULT '{}'::jsonb NOT NULL,
    color_token character varying(32) DEFAULT 'slate'::character varying NOT NULL,
    sort_order integer DEFAULT 100 NOT NULL,
    system boolean DEFAULT false NOT NULL,
    CONSTRAINT ck_ai_account_group_tag_code CHECK ((((tag_code)::text ~ '^[a-z][a-z0-9_]{0,63}$'::text) AND (sort_order >= 0))),
    CONSTRAINT ck_ai_account_group_tag_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0))))
);


--
-- Name: ai_chat_context_snapshot; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_chat_context_snapshot (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    user_id bigint NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    status character varying(32) DEFAULT 'active'::character varying NOT NULL,
    conversation_id bigint NOT NULL,
    turn_id bigint NOT NULL,
    runtime_invocation_id bigint,
    snapshot_no bigint NOT NULL,
    strategy character varying(64) NOT NULL,
    included_item_ids jsonb DEFAULT '[]'::jsonb NOT NULL,
    excluded_item_ids jsonb DEFAULT '[]'::jsonb NOT NULL,
    included_memory_ids jsonb DEFAULT '[]'::jsonb NOT NULL,
    excluded_memory_ids jsonb DEFAULT '[]'::jsonb NOT NULL,
    memory_pack jsonb DEFAULT '{}'::jsonb NOT NULL,
    memory_token_count bigint DEFAULT 0 NOT NULL,
    provider_conversation_id character varying(128),
    previous_response_id character varying(128),
    input_token_estimate bigint DEFAULT 0 NOT NULL,
    truncation_reason character varying(128),
    context_json jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT ck_ai_chat_context_snapshot_status CHECK (((status)::text = ANY ((ARRAY['active'::character varying, 'superseded'::character varying, 'deleted'::character varying])::text[]))),
    CONSTRAINT ck_ai_chat_context_snapshot_subject_scope CHECK (((tenant_id > 0) AND (organization_id >= 0) AND (user_id > 0))),
    CONSTRAINT ck_ai_chat_context_snapshot_tenant_scope CHECK (((tenant_id > 0) AND (organization_id >= 0))),
    CONSTRAINT ck_ai_chat_context_snapshot_values CHECK (((snapshot_no > 0) AND (memory_token_count >= 0) AND (input_token_estimate >= 0) AND (length(TRIM(BOTH FROM strategy)) > 0)))
);


--
-- Name: ai_chat_conversation; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_chat_conversation (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    user_id bigint NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    data_scope integer DEFAULT 1 NOT NULL,
    status character varying(32) DEFAULT 'active'::character varying NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    conversation_code character varying(64) NOT NULL,
    title character varying(256) NOT NULL,
    source_surface character varying(64) DEFAULT 'chat'::character varying NOT NULL,
    default_provider character varying(128),
    default_model character varying(128),
    agent_id character varying(128),
    agent_session_id character varying(128),
    memory_space_id character varying(128),
    last_message_preview character varying(1024),
    message_count bigint DEFAULT 0 NOT NULL,
    turn_count bigint DEFAULT 0 NOT NULL,
    item_count bigint DEFAULT 0 NOT NULL,
    input_token_total bigint DEFAULT 0 NOT NULL,
    output_token_total bigint DEFAULT 0 NOT NULL,
    cached_token_total bigint DEFAULT 0 NOT NULL,
    reasoning_token_total bigint DEFAULT 0 NOT NULL,
    cost_amount_total numeric(38,12) DEFAULT 0 NOT NULL,
    currency character varying(10),
    last_turn_id bigint,
    last_item_id bigint,
    CONSTRAINT ck_ai_chat_conversation_currency CHECK (((currency IS NULL) OR ((length(TRIM(BOTH FROM currency)) >= 3) AND (length(TRIM(BOTH FROM currency)) <= 10)))),
    CONSTRAINT ck_ai_chat_conversation_last_ids CHECK ((((last_turn_id IS NULL) OR (last_turn_id > 0)) AND ((last_item_id IS NULL) OR (last_item_id > 0)))),
    CONSTRAINT ck_ai_chat_conversation_non_negative_counts CHECK (((message_count >= 0) AND (turn_count >= 0) AND (item_count >= 0) AND (input_token_total >= 0) AND (output_token_total >= 0) AND (cached_token_total >= 0) AND (reasoning_token_total >= 0) AND (cost_amount_total >= (0)::numeric) AND (version >= 0))),
    CONSTRAINT ck_ai_chat_conversation_status CHECK (((status)::text = ANY ((ARRAY['active'::character varying, 'archived'::character varying, 'deleted'::character varying])::text[]))),
    CONSTRAINT ck_ai_chat_conversation_subject_scope CHECK (((tenant_id > 0) AND (organization_id >= 0) AND (user_id > 0))),
    CONSTRAINT ck_ai_chat_conversation_tenant_scope CHECK (((tenant_id > 0) AND (organization_id >= 0)))
);


--
-- Name: ai_chat_item; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_chat_item (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    user_id bigint NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    conversation_id bigint NOT NULL,
    turn_id bigint NOT NULL,
    sequence_no bigint NOT NULL,
    item_type character varying(64) NOT NULL,
    role character varying(32),
    direction character varying(16) NOT NULL,
    status character varying(32) NOT NULL,
    content_text text,
    content_json jsonb,
    provider character varying(128),
    model character varying(128),
    runtime_invocation_id character varying(128),
    completed_at timestamp with time zone,
    CONSTRAINT ck_ai_chat_item_sequence CHECK ((sequence_no > 0)),
    CONSTRAINT ck_ai_chat_item_subject_scope CHECK (((tenant_id > 0) AND (organization_id >= 0) AND (user_id > 0))),
    CONSTRAINT ck_ai_chat_item_tenant_scope CHECK (((tenant_id > 0) AND (organization_id >= 0))),
    CONSTRAINT ck_ai_chat_item_values CHECK (((length(TRIM(BOTH FROM item_type)) > 0) AND ((direction)::text = ANY ((ARRAY['input'::character varying, 'output'::character varying, 'internal'::character varying])::text[])) AND ((role IS NULL) OR ((role)::text = ANY ((ARRAY['system'::character varying, 'developer'::character varying, 'user'::character varying, 'assistant'::character varying, 'tool'::character varying])::text[]))) AND ((status)::text = ANY ((ARRAY['pending'::character varying, 'running'::character varying, 'streaming'::character varying, 'completed'::character varying, 'failed'::character varying, 'cancelled'::character varying, 'deleted'::character varying])::text[]))))
);


--
-- Name: ai_chat_message; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_chat_message (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    user_id bigint NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    conversation_id bigint NOT NULL,
    turn_id bigint NOT NULL,
    item_id bigint NOT NULL,
    message_no bigint NOT NULL,
    role character varying(32) NOT NULL,
    message_kind character varying(64) NOT NULL,
    direction character varying(16) NOT NULL,
    status character varying(32) NOT NULL,
    content_text text NOT NULL,
    content_json jsonb,
    model character varying(128),
    provider character varying(128),
    runtime character varying(128),
    runtime_invocation_id character varying(128),
    usage_link_id character varying(64),
    membership_subscription_id character varying(64),
    membership_seat_assignment_id character varying(64),
    membership_seat_no bigint,
    membership_subscription_status character varying(32),
    CONSTRAINT ck_ai_chat_message_membership_seat CHECK ((((membership_seat_no IS NULL) OR (membership_seat_no > 0)) AND ((membership_subscription_id IS NULL) OR ((length(TRIM(BOTH FROM membership_subscription_id)) >= 1) AND (length(TRIM(BOTH FROM membership_subscription_id)) <= 64))) AND ((membership_seat_assignment_id IS NULL) OR ((length(TRIM(BOTH FROM membership_seat_assignment_id)) >= 1) AND (length(TRIM(BOTH FROM membership_seat_assignment_id)) <= 64))) AND ((membership_subscription_status IS NULL) OR ((length(TRIM(BOTH FROM membership_subscription_status)) >= 1) AND (length(TRIM(BOTH FROM membership_subscription_status)) <= 32))) AND ((membership_seat_no IS NULL) OR (membership_seat_assignment_id IS NOT NULL)) AND ((membership_seat_assignment_id IS NULL) OR (membership_subscription_id IS NOT NULL)) AND ((membership_subscription_status IS NULL) OR (membership_subscription_id IS NOT NULL)))),
    CONSTRAINT ck_ai_chat_message_sequence CHECK ((message_no > 0)),
    CONSTRAINT ck_ai_chat_message_subject_scope CHECK (((tenant_id > 0) AND (organization_id >= 0) AND (user_id > 0))),
    CONSTRAINT ck_ai_chat_message_tenant_scope CHECK (((tenant_id > 0) AND (organization_id >= 0))),
    CONSTRAINT ck_ai_chat_message_values CHECK ((((role)::text = ANY ((ARRAY['system'::character varying, 'developer'::character varying, 'user'::character varying, 'assistant'::character varying, 'tool'::character varying])::text[])) AND ((direction)::text = ANY ((ARRAY['input'::character varying, 'output'::character varying, 'internal'::character varying])::text[])) AND (length(TRIM(BOTH FROM message_kind)) > 0) AND ((status)::text = ANY ((ARRAY['pending'::character varying, 'running'::character varying, 'streaming'::character varying, 'completed'::character varying, 'failed'::character varying, 'cancelled'::character varying, 'deleted'::character varying])::text[]))))
);


--
-- Name: ai_chat_message_part; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_chat_message_part (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    user_id bigint NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    message_id bigint NOT NULL,
    item_id bigint NOT NULL,
    part_no bigint NOT NULL,
    part_type character varying(64) NOT NULL,
    text_content text,
    json_content jsonb,
    CONSTRAINT ck_ai_chat_message_part_subject_scope CHECK (((tenant_id > 0) AND (organization_id >= 0) AND (user_id > 0))),
    CONSTRAINT ck_ai_chat_message_part_tenant_scope CHECK (((tenant_id > 0) AND (organization_id >= 0))),
    CONSTRAINT ck_ai_chat_message_part_values CHECK (((part_no > 0) AND (length(TRIM(BOTH FROM part_type)) > 0) AND ((text_content IS NOT NULL) OR (json_content IS NOT NULL))))
);


--
-- Name: ai_chat_turn; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_chat_turn (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    user_id bigint NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    conversation_id bigint NOT NULL,
    turn_no bigint NOT NULL,
    mode character varying(64),
    status character varying(32) DEFAULT 'queued'::character varying NOT NULL,
    completed_at timestamp with time zone,
    provider character varying(128),
    model character varying(128),
    agent_id character varying(128),
    agent_session_id character varying(128),
    final_output_item_id bigint,
    input_token_total bigint DEFAULT 0 NOT NULL,
    output_token_total bigint DEFAULT 0 NOT NULL,
    cached_token_total bigint DEFAULT 0 NOT NULL,
    reasoning_token_total bigint DEFAULT 0 NOT NULL,
    cost_amount numeric(38,12),
    currency character varying(10),
    response_snapshot jsonb,
    usage_snapshot jsonb,
    context_snapshot_id bigint,
    context_snapshot_count bigint DEFAULT 0 NOT NULL,
    CONSTRAINT ck_ai_chat_turn_currency CHECK (((currency IS NULL) OR ((length(TRIM(BOTH FROM currency)) >= 3) AND (length(TRIM(BOTH FROM currency)) <= 10)))),
    CONSTRAINT ck_ai_chat_turn_non_negative_values CHECK (((turn_no > 0) AND (input_token_total >= 0) AND (output_token_total >= 0) AND (cached_token_total >= 0) AND (reasoning_token_total >= 0) AND ((cost_amount IS NULL) OR (cost_amount >= (0)::numeric)) AND (context_snapshot_count >= 0) AND ((final_output_item_id IS NULL) OR (final_output_item_id > 0)) AND ((context_snapshot_id IS NULL) OR (context_snapshot_id > 0)))),
    CONSTRAINT ck_ai_chat_turn_status CHECK (((status)::text = ANY ((ARRAY['queued'::character varying, 'running'::character varying, 'streaming'::character varying, 'requires_action'::character varying, 'completed'::character varying, 'failed'::character varying, 'cancelled'::character varying, 'deleted'::character varying])::text[]))),
    CONSTRAINT ck_ai_chat_turn_subject_scope CHECK (((tenant_id > 0) AND (organization_id >= 0) AND (user_id > 0))),
    CONSTRAINT ck_ai_chat_turn_tenant_scope CHECK (((tenant_id > 0) AND (organization_id >= 0)))
);


--
-- Name: ai_collection; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_collection (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    collection_key character varying(128) NOT NULL,
    name character varying(255) NOT NULL,
    summary character varying(1024) DEFAULT ''::character varying NOT NULL,
    description character varying(8000) DEFAULT ''::character varying NOT NULL,
    icon_ref character varying(512) DEFAULT ''::character varying NOT NULL,
    cover_ref character varying(512) DEFAULT ''::character varying NOT NULL,
    screenshot_refs jsonb DEFAULT '[]'::jsonb NOT NULL,
    collection_kind character varying(32) NOT NULL,
    category_id bigint,
    visibility character varying(32) DEFAULT 'organization'::character varying NOT NULL,
    publish_status character varying(32) DEFAULT 'draft'::character varying NOT NULL,
    published_at timestamp with time zone,
    item_count bigint DEFAULT 0 NOT NULL,
    tags jsonb DEFAULT '[]'::jsonb NOT NULL,
    featured boolean DEFAULT false NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    owner_user_id bigint DEFAULT 0 NOT NULL,
    created_by bigint DEFAULT 0 NOT NULL,
    updated_by bigint DEFAULT 0 NOT NULL,
    CONSTRAINT ck_ai_collection_kind CHECK (((collection_kind)::text = ANY ((ARRAY['mixed'::character varying, 'skill'::character varying, 'mcp'::character varying, 'agent'::character varying, 'plugin'::character varying])::text[]))),
    CONSTRAINT ck_ai_collection_publish_status CHECK (((publish_status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'archived'::character varying])::text[]))),
    CONSTRAINT ck_ai_collection_screenshot_refs_array CHECK ((jsonb_typeof(screenshot_refs) = 'array'::text)),
    CONSTRAINT ck_ai_collection_tags_array CHECK ((jsonb_typeof(tags) = 'array'::text)),
    CONSTRAINT ck_ai_collection_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_ai_collection_values CHECK (((length(TRIM(BOTH FROM collection_key)) > 0) AND (length(TRIM(BOTH FROM name)) > 0) AND (item_count >= 0) AND (sort_order >= 0) AND (((publish_status)::text <> 'published'::text) OR (published_at IS NOT NULL)))),
    CONSTRAINT ck_ai_collection_visibility CHECK (((visibility)::text = ANY ((ARRAY['private'::character varying, 'organization'::character varying, 'public'::character varying])::text[])))
);


--
-- Name: ai_collection_category; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_collection_category (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    collection_kind character varying(32) NOT NULL,
    category_code character varying(128) NOT NULL,
    name character varying(255) NOT NULL,
    description character varying(4000) DEFAULT ''::character varying NOT NULL,
    icon_ref character varying(512) DEFAULT ''::character varying NOT NULL,
    parent_id bigint,
    sort_order integer DEFAULT 0 NOT NULL,
    CONSTRAINT ck_ai_collection_category_code CHECK ((((category_code)::text ~ '^[a-z0-9][a-z0-9_-]{0,127}$'::text) OR ((category_code)::text ~ '^[a-z0-9][a-z0-9_-]{0,99}#deleted-[0-9]{1,19}$'::text))),
    CONSTRAINT ck_ai_collection_category_kind CHECK (((collection_kind)::text = ANY ((ARRAY['mixed'::character varying, 'skill'::character varying, 'mcp'::character varying, 'agent'::character varying, 'plugin'::character varying])::text[]))),
    CONSTRAINT ck_ai_collection_category_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_ai_collection_category_values CHECK (((length(TRIM(BOTH FROM name)) > 0) AND (sort_order >= 0) AND ((parent_id IS NULL) OR (parent_id > 0))))
);


--
-- Name: ai_collection_item; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_collection_item (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    collection_id bigint NOT NULL,
    collection_kind character varying(32) NOT NULL,
    capability_type character varying(32) NOT NULL,
    capability_key character varying(191) NOT NULL,
    capability_name character varying(255) DEFAULT ''::character varying NOT NULL,
    capability_version character varying(64) DEFAULT ''::character varying NOT NULL,
    capability_icon_ref character varying(512) DEFAULT ''::character varying NOT NULL,
    config jsonb DEFAULT '{}'::jsonb NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    CONSTRAINT ck_ai_collection_item_capability_type CHECK (((capability_type)::text = ANY ((ARRAY['skill'::character varying, 'mcp'::character varying, 'agent'::character varying, 'plugin'::character varying])::text[]))),
    CONSTRAINT ck_ai_collection_item_config_object CHECK ((jsonb_typeof(config) = 'object'::text)),
    CONSTRAINT ck_ai_collection_item_kind_matches CHECK ((((collection_kind)::text = ANY ((ARRAY['mixed'::character varying, 'skill'::character varying, 'mcp'::character varying, 'agent'::character varying, 'plugin'::character varying])::text[])) AND (((collection_kind)::text = 'mixed'::text) OR ((collection_kind)::text = (capability_type)::text)))),
    CONSTRAINT ck_ai_collection_item_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_ai_collection_item_values CHECK (((length(TRIM(BOTH FROM capability_key)) > 0) AND (sort_order >= 0)))
);


--
-- Name: ai_collection_release; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_collection_release (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    collection_id bigint NOT NULL,
    release_no integer NOT NULL,
    name character varying(255) DEFAULT ''::character varying NOT NULL,
    item_count bigint DEFAULT 0 NOT NULL,
    item_snapshot jsonb DEFAULT '[]'::jsonb NOT NULL,
    release_status character varying(32) DEFAULT 'published'::character varying NOT NULL,
    notes character varying(1024) DEFAULT ''::character varying NOT NULL,
    published_by bigint DEFAULT 0 NOT NULL,
    published_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_ai_collection_release_snapshot_array CHECK ((jsonb_typeof(item_snapshot) = 'array'::text)),
    CONSTRAINT ck_ai_collection_release_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_ai_collection_release_values CHECK (((release_no > 0) AND (item_count >= 0) AND ((release_status)::text = ANY ((ARRAY['published'::character varying, 'revoked'::character varying])::text[]))))
);


--
-- Name: ai_config_change_event; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_config_change_event (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    user_id bigint,
    request_id character varying(128),
    trace_id character varying(128),
    payload_hash character varying(128),
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    retention_until timestamp with time zone,
    legal_hold boolean DEFAULT false NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    config_scope character varying(64) NOT NULL,
    changed_object_type character varying(64),
    changed_object_id bigint,
    config_version bigint NOT NULL,
    event_status character varying(32) DEFAULT 'pending'::character varying NOT NULL,
    event_payload jsonb,
    published_at timestamp with time zone,
    publish_attempts integer DEFAULT 0 NOT NULL,
    last_error_message character varying(512),
    CONSTRAINT ck_ai_config_change_event_tenant_scope CHECK (((tenant_id > 0) AND (organization_id >= 0)))
);


--
-- Name: ai_config_version; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_config_version (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    config_scope character varying(64) NOT NULL,
    config_version bigint DEFAULT 0 NOT NULL,
    changed_object_type character varying(64),
    changed_object_id bigint,
    published_at timestamp with time zone,
    CONSTRAINT ck_ai_config_version_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0))))
);


--
-- Name: ai_metering_async_task; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_metering_async_task (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    user_id bigint,
    request_id character varying(128) NOT NULL,
    api_key_id bigint NOT NULL,
    task_kind character varying(32) NOT NULL,
    upstream_id character varying(256) NOT NULL,
    catalog_key character varying(256),
    supplier_code character varying(64) NOT NULL,
    account_id bigint NOT NULL,
    region_code character varying(64) NOT NULL,
    task_status character varying(32) DEFAULT 'pending'::character varying NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    next_poll_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    last_error character varying(1024),
    billing_request_id character varying(160),
    usage_snapshot jsonb,
    settled_at timestamp with time zone,
    CONSTRAINT ck_ai_metering_async_task_attempts CHECK ((attempts >= 0)),
    CONSTRAINT ck_ai_metering_async_task_kind CHECK (((task_kind)::text = ANY ((ARRAY['openai_batch'::character varying, 'anthropic_batch'::character varying, 'background_response'::character varying, 'thread_run'::character varying])::text[]))),
    CONSTRAINT ck_ai_metering_async_task_status CHECK (((task_status)::text = ANY ((ARRAY['pending'::character varying, 'running'::character varying, 'settled'::character varying, 'failed'::character varying, 'expired'::character varying])::text[]))),
    CONSTRAINT ck_ai_metering_async_task_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0))))
);


--
-- Name: ai_metering_request_trace; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_metering_request_trace (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    user_id bigint,
    request_id character varying(128) NOT NULL,
    trace_id character varying(128),
    payload_hash character varying(128),
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    retention_until timestamp with time zone,
    legal_hold boolean DEFAULT false NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    authorization_organization_id bigint,
    billing_organization_id bigint,
    application_id character varying(128),
    enterprise_order_id character varying(64),
    enterprise_order_no character varying(64),
    seat_id character varying(64),
    seat_name_snapshot character varying(128),
    seat_assigned_at_epoch_millis bigint,
    seat_allocation_method character varying(32),
    seat_policy_id character varying(64),
    user_name_snapshot character varying(200),
    authorization_organization_name_snapshot character varying(200),
    billing_organization_name_snapshot character varying(200),
    usage_attribution_status character varying(32) NOT NULL,
    seat_attribution_status character varying(32) NOT NULL,
    attribution_reason_code character varying(96),
    attribution_resolved_at_epoch_millis bigint,
    commerce_order_id character varying(64),
    commerce_subscription_id character varying(64),
    commerce_payment_id character varying(64),
    billing_wallet_id character varying(64),
    membership_subscription_id character varying(64),
    membership_seat_assignment_id character varying(64),
    membership_seat_no bigint,
    membership_subscription_status character varying(32),
    usage_attribution_schema_version character varying(16) CONSTRAINT ai_metering_request_trace_usage_attribution_schema_ver_not_null NOT NULL,
    usage_attribution_snapshot jsonb,
    attempt_no integer NOT NULL,
    decision_log_id bigint,
    api_key_id bigint,
    api_key_name_snapshot character varying(128),
    account_group_id bigint,
    account_group_snapshot character varying(128),
    owner_type integer,
    owner_id bigint,
    owner_name_snapshot character varying(128),
    supplier_id bigint,
    account_id bigint,
    account_name_snapshot character varying(128),
    requested_model character varying(256),
    requested_model_catalog_key character varying(256),
    provider_model character varying(256),
    provider_native_model character varying(256),
    gateway_instance_id bigint,
    gateway_instance_code_snapshot character varying(128),
    gateway_region_code_snapshot character varying(64),
    gateway_node_name_snapshot character varying(128),
    region_code character varying(64),
    endpoint character varying(256),
    request_path character varying(256),
    http_method character varying(16),
    http_status integer,
    provider_error_code character varying(128),
    error_type character varying(128),
    started_at timestamp with time zone NOT NULL,
    ended_at timestamp with time zone,
    latency_ms integer,
    ttft_ms integer,
    streaming boolean,
    request_bytes bigint,
    response_bytes bigint,
    prompt_tokens bigint,
    completion_tokens bigint,
    cached_tokens bigint,
    total_tokens bigint,
    request_payload_hash character varying(128),
    response_payload_hash character varying(128),
    error_message_masked character varying(1024),
    reasoning_effort character varying(64),
    client_ip_hash character varying(128),
    client_ip_masked character varying(64),
    client_ip_region character varying(128),
    user_agent_hash character varying(128),
    CONSTRAINT ck_ai_metering_request_trace_attempt CHECK ((attempt_no >= 1)),
    CONSTRAINT ck_ai_metering_request_trace_attribution CHECK ((((usage_attribution_status)::text = ANY ((ARRAY['resolved'::character varying, 'unresolved'::character varying, 'not_applicable'::character varying, 'legacy_unresolved'::character varying])::text[])) AND ((seat_attribution_status)::text = ANY ((ARRAY['resolved'::character varying, 'unresolved'::character varying, 'not_applicable'::character varying, 'legacy_unresolved'::character varying])::text[])) AND ((length(TRIM(BOTH FROM usage_attribution_schema_version)) >= 1) AND (length(TRIM(BOTH FROM usage_attribution_schema_version)) <= 16)) AND ((authorization_organization_id IS NULL) OR (authorization_organization_id >= 0)) AND ((billing_organization_id IS NULL) OR (billing_organization_id >= 0)) AND ((seat_assigned_at_epoch_millis IS NULL) OR (seat_assigned_at_epoch_millis >= 0)) AND ((attribution_resolved_at_epoch_millis IS NULL) OR (attribution_resolved_at_epoch_millis >= 0)) AND (((usage_attribution_status)::text <> 'resolved'::text) OR ((attribution_resolved_at_epoch_millis IS NOT NULL) AND (authorization_organization_id IS NOT NULL) AND (billing_organization_id IS NOT NULL))) AND (((usage_attribution_status)::text = 'legacy_unresolved'::text) OR (usage_attribution_snapshot IS NOT NULL)) AND ((usage_attribution_snapshot IS NULL) OR ((jsonb_typeof(usage_attribution_snapshot) = 'object'::text) AND (usage_attribution_snapshot ?& ARRAY['schemaVersion'::text, 'status'::text, 'seatStatus'::text]) AND ((usage_attribution_snapshot ->> 'schemaVersion'::text) IS NOT NULL) AND ((usage_attribution_snapshot ->> 'status'::text) IS NOT NULL) AND ((usage_attribution_snapshot ->> 'seatStatus'::text) IS NOT NULL) AND ((usage_attribution_snapshot ->> 'schemaVersion'::text) = (usage_attribution_schema_version)::text) AND ((usage_attribution_snapshot ->> 'status'::text) = (usage_attribution_status)::text) AND ((usage_attribution_snapshot ->> 'seatStatus'::text) = (seat_attribution_status)::text))) AND (((seat_attribution_status)::text <> 'resolved'::text) OR ((usage_attribution_status)::text = 'resolved'::text)) AND (((seat_attribution_status)::text <> 'resolved'::text) OR ((application_id IS NOT NULL) AND (enterprise_order_id IS NOT NULL) AND (seat_id IS NOT NULL) AND (seat_assigned_at_epoch_millis IS NOT NULL) AND (seat_allocation_method IS NOT NULL))) AND (((seat_attribution_status)::text = 'resolved'::text) OR (seat_id IS NULL)) AND ((seat_allocation_method IS NULL) OR ((seat_allocation_method)::text = ANY ((ARRAY['manual'::character varying, 'department_auto'::character varying, 'department_login'::character varying])::text[]))) AND (((seat_allocation_method)::text <> 'manual'::text) OR (seat_policy_id IS NULL)) AND (((seat_allocation_method)::text <> ALL ((ARRAY['department_auto'::character varying, 'department_login'::character varying])::text[])) OR (seat_policy_id IS NOT NULL)))),
    CONSTRAINT ck_ai_metering_request_trace_http_status CHECK (((http_status IS NULL) OR ((http_status >= 100) AND (http_status <= 599)))),
    CONSTRAINT ck_ai_metering_request_trace_membership_seat CHECK ((((membership_seat_no IS NULL) OR (membership_seat_no > 0)) AND ((membership_subscription_id IS NULL) OR ((length(TRIM(BOTH FROM membership_subscription_id)) >= 1) AND (length(TRIM(BOTH FROM membership_subscription_id)) <= 64))) AND ((membership_seat_assignment_id IS NULL) OR ((length(TRIM(BOTH FROM membership_seat_assignment_id)) >= 1) AND (length(TRIM(BOTH FROM membership_seat_assignment_id)) <= 64))) AND ((membership_subscription_status IS NULL) OR ((length(TRIM(BOTH FROM membership_subscription_status)) >= 1) AND (length(TRIM(BOTH FROM membership_subscription_status)) <= 32))) AND ((membership_seat_no IS NULL) OR (membership_seat_assignment_id IS NOT NULL)) AND ((membership_seat_assignment_id IS NULL) OR (membership_subscription_id IS NOT NULL)) AND ((membership_subscription_status IS NULL) OR (membership_subscription_id IS NOT NULL)))),
    CONSTRAINT ck_ai_metering_request_trace_non_negative_metrics CHECK ((((latency_ms IS NULL) OR (latency_ms >= 0)) AND ((ttft_ms IS NULL) OR (ttft_ms >= 0)) AND ((prompt_tokens IS NULL) OR (prompt_tokens >= 0)) AND ((completion_tokens IS NULL) OR (completion_tokens >= 0)) AND ((cached_tokens IS NULL) OR (cached_tokens >= 0)) AND ((total_tokens IS NULL) OR (total_tokens >= 0)))),
    CONSTRAINT ck_ai_metering_request_trace_tenant_scope CHECK (((tenant_id > 0) AND (organization_id >= 0)))
);


--
-- Name: ai_metering_request_trace_detail; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_metering_request_trace_detail (
    request_trace_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    usage_attribution_snapshot jsonb,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_ai_metering_request_trace_detail_tenant_scope CHECK (((tenant_id > 0) AND (organization_id >= 0)))
);


--
-- Name: ai_metering_usage; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_metering_usage (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    user_id bigint,
    request_id character varying(128) NOT NULL,
    trace_id character varying(128),
    payload_hash character varying(128),
    idempotency_key character varying(128) NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    retention_until timestamp with time zone,
    legal_hold boolean DEFAULT false NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    authorization_organization_id bigint,
    billing_organization_id bigint,
    application_id character varying(128),
    enterprise_order_id character varying(64),
    enterprise_order_no character varying(64),
    seat_id character varying(64),
    seat_name_snapshot character varying(128),
    seat_assigned_at_epoch_millis bigint,
    seat_allocation_method character varying(32),
    seat_policy_id character varying(64),
    user_name_snapshot character varying(200),
    authorization_organization_name_snapshot character varying(200),
    billing_organization_name_snapshot character varying(200),
    usage_attribution_status character varying(32) NOT NULL,
    seat_attribution_status character varying(32) NOT NULL,
    attribution_reason_code character varying(96),
    attribution_resolved_at_epoch_millis bigint,
    commerce_order_id character varying(64),
    commerce_subscription_id character varying(64),
    commerce_payment_id character varying(64),
    billing_wallet_id character varying(64),
    membership_subscription_id character varying(64),
    membership_seat_assignment_id character varying(64),
    membership_seat_no bigint,
    membership_subscription_status character varying(32),
    usage_attribution_schema_version character varying(16) NOT NULL,
    usage_attribution_snapshot jsonb,
    decision_log_id bigint,
    api_key_id bigint,
    api_key_name_snapshot character varying(128),
    account_group_id bigint,
    account_group_snapshot character varying(128),
    owner_type integer,
    owner_id bigint,
    owner_name_snapshot character varying(128),
    catalog_key character varying(256) NOT NULL,
    requested_model_catalog_key character varying(256),
    model character varying(256),
    provider_native_model character varying(256),
    region_code character varying(64),
    supplier_id bigint,
    account_id bigint,
    modality integer,
    usage_type integer NOT NULL,
    billing_type integer,
    billing_mode integer,
    billing_meter_id bigint,
    billing_meter_code character varying(64) NOT NULL,
    billing_tier character varying(64),
    billable_quantity numeric(38,12) NOT NULL,
    billable_unit integer,
    prompt_tokens bigint,
    completion_tokens bigint,
    cached_tokens bigint,
    total_tokens bigint,
    request_count bigint,
    result_count bigint,
    item_count bigint,
    character_count bigint,
    image_count bigint,
    audio_seconds numeric(38,12),
    video_seconds numeric(38,12),
    storage_byte_hours numeric(38,12),
    bandwidth_bytes bigint,
    base_input_unit_price numeric(38,12),
    base_output_unit_price numeric(38,12),
    cache_read_unit_price numeric(38,12),
    rate_multiplier numeric(38,12),
    reference_multiplier numeric(38,12),
    official_reference_amount numeric(38,12),
    upstream_cost_amount numeric(38,12),
    customer_charge_amount numeric(38,12),
    currency character varying(10) NOT NULL,
    pricing_id bigint,
    pricing_plan_id bigint,
    pricing_plan_code character varying(64),
    pricing_rule_id bigint,
    pricing_tier_id bigint,
    pricing_snapshot jsonb,
    reasoning_effort character varying(64),
    occurred_at timestamp with time zone NOT NULL,
    settlement_status integer NOT NULL,
    settlement_id bigint,
    settled_at timestamp with time zone,
    failure_code character varying(64),
    failure_message character varying(1024),
    debit_points bigint,
    original_currency_amount numeric(38,12),
    original_currency_code character varying(10),
    unit_size numeric(38,12),
    CONSTRAINT ck_ai_metering_usage_attribution CHECK ((((usage_attribution_status)::text = ANY ((ARRAY['resolved'::character varying, 'unresolved'::character varying, 'not_applicable'::character varying, 'legacy_unresolved'::character varying])::text[])) AND ((seat_attribution_status)::text = ANY ((ARRAY['resolved'::character varying, 'unresolved'::character varying, 'not_applicable'::character varying, 'legacy_unresolved'::character varying])::text[])) AND ((length(TRIM(BOTH FROM usage_attribution_schema_version)) >= 1) AND (length(TRIM(BOTH FROM usage_attribution_schema_version)) <= 16)) AND ((authorization_organization_id IS NULL) OR (authorization_organization_id >= 0)) AND ((billing_organization_id IS NULL) OR (billing_organization_id >= 0)) AND ((seat_assigned_at_epoch_millis IS NULL) OR (seat_assigned_at_epoch_millis >= 0)) AND ((attribution_resolved_at_epoch_millis IS NULL) OR (attribution_resolved_at_epoch_millis >= 0)) AND (((usage_attribution_status)::text <> 'resolved'::text) OR ((attribution_resolved_at_epoch_millis IS NOT NULL) AND (authorization_organization_id IS NOT NULL) AND (billing_organization_id IS NOT NULL))) AND (((usage_attribution_status)::text = 'legacy_unresolved'::text) OR (usage_attribution_snapshot IS NOT NULL)) AND ((usage_attribution_snapshot IS NULL) OR ((jsonb_typeof(usage_attribution_snapshot) = 'object'::text) AND (usage_attribution_snapshot ?& ARRAY['schemaVersion'::text, 'status'::text, 'seatStatus'::text]) AND ((usage_attribution_snapshot ->> 'schemaVersion'::text) IS NOT NULL) AND ((usage_attribution_snapshot ->> 'status'::text) IS NOT NULL) AND ((usage_attribution_snapshot ->> 'seatStatus'::text) IS NOT NULL) AND ((usage_attribution_snapshot ->> 'schemaVersion'::text) = (usage_attribution_schema_version)::text) AND ((usage_attribution_snapshot ->> 'status'::text) = (usage_attribution_status)::text) AND ((usage_attribution_snapshot ->> 'seatStatus'::text) = (seat_attribution_status)::text))) AND (((seat_attribution_status)::text <> 'resolved'::text) OR ((usage_attribution_status)::text = 'resolved'::text)) AND (((seat_attribution_status)::text <> 'resolved'::text) OR ((application_id IS NOT NULL) AND (enterprise_order_id IS NOT NULL) AND (seat_id IS NOT NULL) AND (seat_assigned_at_epoch_millis IS NOT NULL) AND (seat_allocation_method IS NOT NULL))) AND (((seat_attribution_status)::text = 'resolved'::text) OR (seat_id IS NULL)) AND ((seat_allocation_method IS NULL) OR ((seat_allocation_method)::text = ANY ((ARRAY['manual'::character varying, 'department_auto'::character varying, 'department_login'::character varying])::text[]))) AND (((seat_allocation_method)::text <> 'manual'::text) OR (seat_policy_id IS NULL)) AND (((seat_allocation_method)::text <> ALL ((ARRAY['department_auto'::character varying, 'department_login'::character varying])::text[])) OR (seat_policy_id IS NOT NULL)))),
    CONSTRAINT ck_ai_metering_usage_currency CHECK (((length(TRIM(BOTH FROM currency)) >= 3) AND (length(TRIM(BOTH FROM currency)) <= 10))),
    CONSTRAINT ck_ai_metering_usage_membership_seat CHECK ((((membership_seat_no IS NULL) OR (membership_seat_no > 0)) AND ((membership_subscription_id IS NULL) OR ((length(TRIM(BOTH FROM membership_subscription_id)) >= 1) AND (length(TRIM(BOTH FROM membership_subscription_id)) <= 64))) AND ((membership_seat_assignment_id IS NULL) OR ((length(TRIM(BOTH FROM membership_seat_assignment_id)) >= 1) AND (length(TRIM(BOTH FROM membership_seat_assignment_id)) <= 64))) AND ((membership_subscription_status IS NULL) OR ((length(TRIM(BOTH FROM membership_subscription_status)) >= 1) AND (length(TRIM(BOTH FROM membership_subscription_status)) <= 32))) AND ((membership_seat_no IS NULL) OR (membership_seat_assignment_id IS NOT NULL)) AND ((membership_seat_assignment_id IS NULL) OR (membership_subscription_id IS NOT NULL)) AND ((membership_subscription_status IS NULL) OR (membership_subscription_id IS NOT NULL)))),
    CONSTRAINT ck_ai_metering_usage_non_negative_amounts CHECK (((billable_quantity >= (0)::numeric) AND ((audio_seconds IS NULL) OR (audio_seconds >= (0)::numeric)) AND ((video_seconds IS NULL) OR (video_seconds >= (0)::numeric)) AND ((storage_byte_hours IS NULL) OR (storage_byte_hours >= (0)::numeric)) AND ((official_reference_amount IS NULL) OR (official_reference_amount >= (0)::numeric)) AND ((upstream_cost_amount IS NULL) OR (upstream_cost_amount >= (0)::numeric)) AND ((customer_charge_amount IS NULL) OR (customer_charge_amount >= (0)::numeric)))),
    CONSTRAINT ck_ai_metering_usage_non_negative_counts CHECK ((((prompt_tokens IS NULL) OR (prompt_tokens >= 0)) AND ((completion_tokens IS NULL) OR (completion_tokens >= 0)) AND ((cached_tokens IS NULL) OR (cached_tokens >= 0)) AND ((total_tokens IS NULL) OR (total_tokens >= 0)) AND ((request_count IS NULL) OR (request_count >= 0)) AND ((result_count IS NULL) OR (result_count >= 0)) AND ((item_count IS NULL) OR (item_count >= 0)) AND ((character_count IS NULL) OR (character_count >= 0)) AND ((image_count IS NULL) OR (image_count >= 0)))),
    CONSTRAINT ck_ai_metering_usage_tenant_scope CHECK (((tenant_id > 0) AND (organization_id >= 0)))
);


--
-- Name: ai_metering_usage_detail; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_metering_usage_detail (
    usage_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    pricing_snapshot jsonb,
    usage_attribution_snapshot jsonb,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_ai_metering_usage_detail_tenant_scope CHECK (((tenant_id > 0) AND (organization_id >= 0)))
);


--
-- Name: ai_metering_usage_ledger_link; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_metering_usage_ledger_link (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    usage_id bigint NOT NULL,
    settlement_id bigint NOT NULL,
    request_id character varying(128) NOT NULL,
    ledger_entry_id character varying(64) NOT NULL,
    ledger_account_id character varying(64) NOT NULL,
    transaction_no character varying(128) NOT NULL,
    relation_type character varying(16) NOT NULL,
    CONSTRAINT ck_ai_metering_usage_ledger_link_relation CHECK (((relation_type)::text = ANY ((ARRAY['charge'::character varying, 'adjustment'::character varying, 'recovery'::character varying])::text[]))),
    CONSTRAINT ck_ai_metering_usage_ledger_link_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0))))
);


--
-- Name: ai_model_access_policy; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_model_access_policy (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    scope_type character varying(32) NOT NULL,
    scope_id bigint NOT NULL,
    scope_code character varying(64),
    effect character varying(16) NOT NULL,
    vendor_code character varying(64),
    model_pattern character varying(256),
    modalities jsonb DEFAULT '[]'::jsonb NOT NULL,
    priority integer DEFAULT 100 NOT NULL,
    description character varying(512),
    CONSTRAINT ck_ai_model_access_policy_effect CHECK ((((effect)::text = ANY ((ARRAY['allow'::character varying, 'deny'::character varying])::text[])) AND (priority >= 0))),
    CONSTRAINT ck_ai_model_access_policy_scope CHECK (((scope_type)::text = ANY ((ARRAY['supplier'::character varying, 'account_group'::character varying, 'account'::character varying])::text[]))),
    CONSTRAINT ck_ai_model_access_policy_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0))))
);


--
-- Name: ai_model_provider_setting; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_model_provider_setting (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    download_strategy character varying(32) DEFAULT 'organization_pool'::character varying NOT NULL,
    CONSTRAINT ck_ai_model_provider_setting_strategy CHECK (((download_strategy)::text = ANY ((ARRAY['organization_pool'::character varying, 'per_upstream'::character varying])::text[]))),
    CONSTRAINT ck_ai_model_provider_setting_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0))))
);


--
-- Name: ai_model_mapping_rule; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_model_mapping_rule (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    source_vendor_id bigint,
    source_vendor_code character varying(64) DEFAULT ''::character varying NOT NULL,
    target_vendor_id bigint,
    target_vendor_code character varying(64) DEFAULT ''::character varying NOT NULL,
    mapping_mode character varying(32) DEFAULT 'alias'::character varying NOT NULL,
    match_type character varying(32) DEFAULT 'exact'::character varying NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    CONSTRAINT ck_ai_model_mapping_rule_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0))))
);


--
-- Name: ai_model_mapping_rule_binding; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_model_mapping_rule_binding (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    rule_id bigint DEFAULT 0 NOT NULL,
    rule_uuid character varying(128),
    binding_type character varying(32) DEFAULT 'global'::character varying NOT NULL,
    binding_id bigint,
    binding_code character varying(128),
    binding_name_snapshot character varying(256),
    sort_order integer DEFAULT 100 NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    CONSTRAINT ck_ai_model_mapping_rule_binding_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0))))
);


--
-- Name: ai_model_mapping_rule_item; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_model_mapping_rule_item (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    rule_id bigint DEFAULT 0 NOT NULL,
    rule_uuid character varying(128),
    source_model character varying(256) DEFAULT ''::character varying NOT NULL,
    source_catalog_key character varying(256),
    target_model character varying(256) DEFAULT ''::character varying NOT NULL,
    target_catalog_key character varying(256),
    target_provider_model character varying(256),
    target_provider_native_model character varying(256),
    sort_order integer DEFAULT 100 NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    CONSTRAINT ck_ai_model_mapping_rule_item_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0))))
);


--
-- Name: ai_quota_policy; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_quota_policy (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    policy_code character varying(64),
    name character varying(128),
    subject_type integer,
    subject_id bigint,
    subject_ref_hash character varying(128),
    subject_ref_masked character varying(128),
    scope_type integer,
    scope_id bigint,
    account_group_id bigint,
    model character varying(256),
    quota_period integer,
    quota_unit integer,
    quota_limit numeric(38,12),
    requests_per_second bigint,
    requests_per_minute bigint,
    requests_per_day bigint,
    tokens_per_minute bigint,
    burst_limit numeric(38,12),
    block_duration_seconds bigint,
    reset_mode integer,
    exhausted_at timestamp with time zone,
    effective_from timestamp with time zone,
    effective_to timestamp with time zone,
    CONSTRAINT ck_ai_quota_policy_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0))))
);


--
-- Name: ai_resource_binding; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_resource_binding (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    binding_scope character varying(32) NOT NULL,
    supplier_id bigint,
    supplier_code character varying(64),
    account_group_id bigint,
    account_group_code character varying(64),
    account_id bigint,
    account_code character varying(64),
    resource_id bigint,
    resource_code character varying(192),
    resource_group_code character varying(128),
    grant_type character varying(16) DEFAULT 'allow'::character varying NOT NULL,
    priority integer DEFAULT 100 NOT NULL,
    effective_from timestamp with time zone,
    effective_to timestamp with time zone,
    CONSTRAINT ck_ai_resource_binding_grant CHECK ((((grant_type)::text = ANY ((ARRAY['allow'::character varying, 'deny'::character varying])::text[])) AND (priority >= 0))),
    CONSTRAINT ck_ai_resource_binding_scope CHECK (((binding_scope)::text = ANY ((ARRAY['supplier'::character varying, 'account_group'::character varying, 'account'::character varying])::text[]))),
    CONSTRAINT ck_ai_resource_binding_target CHECK (((NULLIF((resource_code)::text, ''::text) IS NOT NULL) <> (NULLIF((resource_group_code)::text, ''::text) IS NOT NULL))),
    CONSTRAINT ck_ai_resource_binding_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0))))
);


--
-- Name: ai_routing_decision_log; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_routing_decision_log (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    user_id bigint,
    request_id character varying(128),
    trace_id character varying(128),
    payload_hash character varying(128),
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    retention_until timestamp with time zone,
    legal_hold boolean DEFAULT false NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    api_key_id bigint,
    requested_model character varying(256),
    resolved_model character varying(256),
    capability integer,
    selected_supplier_id bigint,
    selected_account_id bigint,
    selected_credential_id bigint,
    decision_mode integer,
    decision_reason jsonb,
    candidate_snapshot jsonb,
    fallback_chain jsonb,
    decision_latency_ms integer,
    CONSTRAINT ck_ai_routing_decision_log_tenant_scope CHECK (((tenant_id > 0) AND (organization_id >= 0)))
);


--
-- Name: ai_runtime_artifact; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_runtime_artifact (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    user_id bigint NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    conversation_id character varying(128) DEFAULT ''::character varying NOT NULL,
    chat_turn_id character varying(128) DEFAULT ''::character varying NOT NULL,
    chat_item_id character varying(128),
    agent_session_id character varying(128) DEFAULT ''::character varying NOT NULL,
    agent_run_id character varying(128),
    agent_run_step_id character varying(128),
    runtime_invocation_id bigint NOT NULL,
    artifact_type character varying(64) NOT NULL,
    name character varying(512),
    mime_type character varying(128),
    content_text character varying(262144),
    content_json jsonb,
    drive_uri character varying(1024),
    resource_snapshot jsonb,
    sha256 character varying(64),
    size_bytes bigint,
    CONSTRAINT ck_ai_runtime_artifact_subject_scope CHECK (((tenant_id > 0) AND (organization_id >= 0) AND (user_id > 0))),
    CONSTRAINT ck_ai_runtime_artifact_tenant_scope CHECK (((tenant_id > 0) AND (organization_id >= 0))),
    CONSTRAINT ck_ai_runtime_artifact_type CHECK ((length(TRIM(BOTH FROM artifact_type)) > 0))
);


--
-- Name: ai_runtime_invocation; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_runtime_invocation (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    user_id bigint NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    conversation_id character varying(128) DEFAULT ''::character varying NOT NULL,
    chat_turn_id character varying(128) DEFAULT ''::character varying NOT NULL,
    chat_item_id character varying(128),
    agent_session_id character varying(128) DEFAULT ''::character varying NOT NULL,
    agent_run_id character varying(128),
    agent_run_step_id character varying(128),
    invocation_no bigint NOT NULL,
    invocation_type character varying(128) NOT NULL,
    runtime character varying(128) NOT NULL,
    endpoint character varying(128),
    attempt_no bigint DEFAULT 1 NOT NULL,
    status character varying(32) DEFAULT 'running'::character varying NOT NULL,
    request_id character varying(128),
    trace_id character varying(128),
    provider_response_id character varying(128),
    provider_session_id character varying(128),
    provider_conversation_id character varying(128),
    provider_step_id character varying(128),
    model character varying(128),
    provider character varying(128),
    tool_name character varying(128),
    tool_call_id character varying(128),
    cwd character varying(2048),
    sandbox_policy character varying(128),
    approval_policy character varying(128),
    permission_mode character varying(128),
    streaming boolean DEFAULT false NOT NULL,
    started_at timestamp with time zone NOT NULL,
    completed_at timestamp with time zone,
    latency_ms bigint,
    ttft_ms bigint,
    exit_code bigint,
    finish_reason character varying(128),
    error_type character varying(128),
    error_code character varying(128),
    error_message_masked character varying(1024),
    request_json jsonb DEFAULT '{}'::jsonb NOT NULL,
    response_json jsonb,
    usage_json jsonb,
    CONSTRAINT ck_ai_runtime_invocation_metrics CHECK ((((latency_ms IS NULL) OR (latency_ms >= 0)) AND ((ttft_ms IS NULL) OR (ttft_ms >= 0)))),
    CONSTRAINT ck_ai_runtime_invocation_runtime CHECK (((length(TRIM(BOTH FROM invocation_type)) > 0) AND (length(TRIM(BOTH FROM runtime)) > 0))),
    CONSTRAINT ck_ai_runtime_invocation_sequence CHECK (((invocation_no > 0) AND (attempt_no > 0))),
    CONSTRAINT ck_ai_runtime_invocation_status CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'running'::character varying, 'streaming'::character varying, 'completed'::character varying, 'failed'::character varying, 'cancelled'::character varying])::text[]))),
    CONSTRAINT ck_ai_runtime_invocation_subject_scope CHECK (((tenant_id > 0) AND (organization_id >= 0) AND (user_id > 0))),
    CONSTRAINT ck_ai_runtime_invocation_tenant_scope CHECK (((tenant_id > 0) AND (organization_id >= 0)))
);


--
-- Name: ai_runtime_invocation_detail; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_runtime_invocation_detail (
    invocation_id bigint NOT NULL,
    tenant_id bigint NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    user_id bigint NOT NULL,
    request_json jsonb DEFAULT '{}'::jsonb NOT NULL,
    response_json jsonb,
    usage_json jsonb,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_ai_runtime_invocation_detail_scope CHECK (((tenant_id > 0) AND (organization_id >= 0) AND (user_id > 0)))
);


--
-- Name: ai_runtime_invocation_event; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_runtime_invocation_event (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    user_id bigint NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    invocation_id bigint NOT NULL,
    conversation_id character varying(128) DEFAULT ''::character varying NOT NULL,
    chat_turn_id character varying(128) DEFAULT ''::character varying NOT NULL,
    agent_session_id character varying(128) DEFAULT ''::character varying NOT NULL,
    agent_run_id character varying(128),
    agent_run_step_id character varying(128),
    event_no bigint NOT NULL,
    event_type character varying(64) NOT NULL,
    event_source character varying(64) NOT NULL,
    payload_json jsonb DEFAULT '{}'::jsonb NOT NULL,
    text_delta character varying(16384),
    CONSTRAINT ck_ai_runtime_invocation_event_sequence CHECK ((event_no > 0)),
    CONSTRAINT ck_ai_runtime_invocation_event_subject_scope CHECK (((tenant_id > 0) AND (organization_id >= 0) AND (user_id > 0))),
    CONSTRAINT ck_ai_runtime_invocation_event_tenant_scope CHECK (((tenant_id > 0) AND (organization_id >= 0))),
    CONSTRAINT ck_ai_runtime_invocation_event_type CHECK (((length(TRIM(BOTH FROM event_type)) > 0) AND (length(TRIM(BOTH FROM event_source)) > 0)))
);


--
-- Name: ai_runtime_usage_link; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_runtime_usage_link (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    user_id bigint NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    conversation_id character varying(128),
    chat_turn_id character varying(128),
    message_id character varying(128),
    runtime_invocation_id character varying(128),
    usage_fact_id bigint,
    usage_type character varying(64) NOT NULL,
    provider character varying(128),
    model character varying(128),
    input_tokens bigint DEFAULT 0 NOT NULL,
    output_tokens bigint DEFAULT 0 NOT NULL,
    cached_tokens bigint DEFAULT 0 NOT NULL,
    reasoning_tokens bigint DEFAULT 0 NOT NULL,
    total_tokens bigint DEFAULT 0 NOT NULL,
    cost_amount numeric(38,12),
    currency character varying(10),
    occurred_at timestamp with time zone NOT NULL,
    CONSTRAINT ck_ai_runtime_usage_link_currency CHECK (((currency IS NULL) OR ((length(TRIM(BOTH FROM currency)) >= 3) AND (length(TRIM(BOTH FROM currency)) <= 10)))),
    CONSTRAINT ck_ai_runtime_usage_link_non_negative_values CHECK (((input_tokens >= 0) AND (output_tokens >= 0) AND (cached_tokens >= 0) AND (reasoning_tokens >= 0) AND (total_tokens >= 0) AND ((cost_amount IS NULL) OR (cost_amount >= (0)::numeric)) AND ((usage_fact_id IS NULL) OR (usage_fact_id > 0)))),
    CONSTRAINT ck_ai_runtime_usage_link_subject_scope CHECK (((tenant_id > 0) AND (organization_id >= 0) AND (user_id > 0))),
    CONSTRAINT ck_ai_runtime_usage_link_tenant_scope CHECK (((tenant_id > 0) AND (organization_id >= 0))),
    CONSTRAINT ck_ai_runtime_usage_link_usage_type CHECK ((length(TRIM(BOTH FROM usage_type)) > 0))
);


--
-- Name: ai_upstream_account; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_upstream_account (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    supplier_id bigint NOT NULL,
    supplier_code character varying(64) NOT NULL,
    preferred_endpoint_id bigint,
    account_code character varying(64) NOT NULL,
    account_name character varying(128) NOT NULL,
    account_type character varying(32) DEFAULT 'standard'::character varying NOT NULL,
    auth_method_code character varying(64) NOT NULL,
    external_account_id character varying(128),
    credential_rotation_policy jsonb,
    credential_rotation_strategy character varying(64) DEFAULT 'default'::character varying NOT NULL,
    environment integer,
    region_code character varying(64),
    quota_unit integer,
    quota_limit numeric(38,12),
    quota_used numeric(38,12),
    upstream_balance_amount numeric(38,12),
    upstream_balance_currency character varying(10),
    contract_cost_multiplier numeric(38,12) DEFAULT 1 NOT NULL,
    billing_mode character varying(32) DEFAULT 'prepay'::character varying NOT NULL,
    mock_enabled boolean DEFAULT false NOT NULL,
    last_balance_checked_at timestamp with time zone,
    last_rotated_at timestamp with time zone,
    next_rotate_at timestamp with time zone,
    rpm_limit bigint,
    timeout_ms integer,
    retry_policy jsonb,
    circuit_breaker_policy jsonb,
    proxy_id bigint,
    risk_level integer,
    default_base_url character varying(2048),
    protocols jsonb DEFAULT '[]'::jsonb NOT NULL,
    CONSTRAINT ck_ai_upstream_account_billing_mode CHECK (((billing_mode)::text = ANY ((ARRAY['prepay'::character varying, 'postpay'::character varying])::text[]))),
    CONSTRAINT ck_ai_upstream_account_financial_values CHECK (((contract_cost_multiplier > (0)::numeric) AND ((quota_limit IS NULL) OR (quota_limit >= (0)::numeric)) AND ((quota_used IS NULL) OR (quota_used >= (0)::numeric)) AND ((upstream_balance_amount IS NULL) OR (upstream_balance_amount >= (0)::numeric)))),
    CONSTRAINT ck_ai_upstream_account_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_ai_upstream_account_timeout CHECK (((timeout_ms IS NULL) OR (timeout_ms > 0)))
);


--
-- Name: ai_upstream_account_credential; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_upstream_account_credential (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    account_id bigint NOT NULL,
    auth_method_code character varying(64) NOT NULL,
    credential_name character varying(128) NOT NULL,
    secret_ciphertext text NOT NULL,
    secret_key_id character varying(64) NOT NULL,
    secret_fingerprint character varying(128) NOT NULL,
    masked_label character varying(128),
    credential_version bigint DEFAULT 1 NOT NULL,
    priority integer DEFAULT 100 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    expires_at timestamp with time zone,
    last_rotated_at timestamp with time zone,
    last_verified_at timestamp with time zone,
    last_used_at timestamp with time zone,
    CONSTRAINT ck_ai_upstream_account_credential_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_ai_upstream_account_credential_version CHECK (((credential_version > 0) AND (priority >= 0)))
);


--
-- Name: ai_upstream_account_group; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_upstream_account_group (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    group_code character varying(64) NOT NULL,
    group_name character varying(128) NOT NULL,
    group_name_i18n jsonb,
    description character varying(512),
    group_type character varying(32) DEFAULT 'mixed'::character varying NOT NULL,
    routing_strategy character varying(32) DEFAULT 'least_cost'::character varying NOT NULL,
    fallback_mode character varying(32) DEFAULT 'sequential'::character varying NOT NULL,
    priority integer DEFAULT 100 NOT NULL,
    quota_policy_id bigint,
    rate_limit_policy_id bigint,
    environment integer,
    pricing_plan_id bigint,
    pricing_plan_code character varying(64),
    sale_multiplier numeric(38,12) DEFAULT 1 NOT NULL,
    billing_type integer,
    capacity_limit bigint,
    allowed_origin jsonb,
    vendor_code character varying(64),
    supported_vendors jsonb DEFAULT '[]'::jsonb NOT NULL,
    supported_models jsonb DEFAULT '[]'::jsonb NOT NULL,
    modalities jsonb DEFAULT '[]'::jsonb NOT NULL,
    tags jsonb DEFAULT '[]'::jsonb NOT NULL,
    is_default boolean DEFAULT false NOT NULL,
    billing_time_zone character varying(64) DEFAULT ''::character varying NOT NULL,
    billing_peak_windows jsonb DEFAULT '[]'::jsonb NOT NULL,
    billing_holiday_dates jsonb DEFAULT '[]'::jsonb NOT NULL,
    CONSTRAINT ck_ai_upstream_account_group_billing_schedule_shape CHECK (((jsonb_typeof(billing_peak_windows) = 'array'::text) AND (jsonb_typeof(billing_holiday_dates) = 'array'::text))),
    CONSTRAINT ck_ai_upstream_account_group_billing_time_zone CHECK ((((billing_time_zone)::text = ''::text) OR (((billing_time_zone)::text ~ '^[A-Za-z][A-Za-z0-9_+-]*(/[A-Za-z0-9_+-]+)*$'::text) AND (char_length((billing_time_zone)::text) <= 64)))),
    CONSTRAINT ck_ai_upstream_account_group_fallback_mode CHECK (((fallback_mode)::text = ANY ((ARRAY['none'::character varying, 'sequential'::character varying, 'same_supplier'::character varying, 'cross_supplier'::character varying])::text[]))),
    CONSTRAINT ck_ai_upstream_account_group_financial_values CHECK (((sale_multiplier > (0)::numeric) AND (priority >= 0) AND ((capacity_limit IS NULL) OR (capacity_limit >= 0)))),
    CONSTRAINT ck_ai_upstream_account_group_routing_strategy CHECK (((routing_strategy)::text = ANY ((ARRAY['weighted'::character varying, 'round_robin'::character varying, 'least_latency'::character varying, 'least_cost'::character varying, 'quality_first'::character varying, 'failover'::character varying])::text[]))),
    CONSTRAINT ck_ai_upstream_account_group_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_ai_upstream_account_group_type CHECK (((group_type)::text = ANY ((ARRAY['mixed'::character varying, 'llm'::character varying, 'image'::character varying, 'video'::character varying, 'audio'::character varying, 'music'::character varying, 'other'::character varying])::text[])))
);


--
-- Name: ai_upstream_account_group_member; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_upstream_account_group_member (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    account_group_id bigint NOT NULL,
    account_id bigint NOT NULL,
    priority integer DEFAULT 100 NOT NULL,
    routing_weight integer DEFAULT 100 NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    supported_models jsonb DEFAULT '[]'::jsonb NOT NULL,
    effective_from timestamp with time zone,
    effective_to timestamp with time zone,
    CONSTRAINT ck_ai_upstream_account_group_member_effective_interval CHECK (((effective_to IS NULL) OR (effective_from IS NULL) OR (effective_to > effective_from))),
    CONSTRAINT ck_ai_upstream_account_group_member_non_negative_weighting CHECK (((priority >= 0) AND (routing_weight >= 0))),
    CONSTRAINT ck_ai_upstream_account_group_member_supported_models CHECK ((jsonb_typeof(supported_models) = 'array'::text)),
    CONSTRAINT ck_ai_upstream_account_group_member_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0))))
);


--
-- Name: ai_upstream_account_group_metric_snapshot; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_upstream_account_group_metric_snapshot (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 CONSTRAINT ai_upstream_account_group_metric_snaps_organization_id_not_null NOT NULL,
    source_type character varying(128),
    source_id bigint,
    source_version bigint CONSTRAINT ai_upstream_account_group_metric_snapsh_source_version_not_null NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    rebuild_version bigint DEFAULT 0 CONSTRAINT ai_upstream_account_group_metric_snaps_rebuild_version_not_null NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    account_group_id bigint CONSTRAINT ai_upstream_account_group_metric_snap_account_group_id_not_null NOT NULL,
    group_code character varying(64),
    account_available_count bigint,
    account_total_count bigint,
    capacity_used numeric(38,12),
    capacity_limit numeric(38,12),
    request_count_today bigint,
    request_count_total bigint,
    usage_amount_today numeric(38,12),
    usage_amount_total numeric(38,12),
    health_status integer,
    snapshot_at timestamp with time zone NOT NULL,
    CONSTRAINT ck_ai_upstream_account_group_metric_amounts CHECK ((((capacity_used IS NULL) OR (capacity_used >= (0)::numeric)) AND ((capacity_limit IS NULL) OR (capacity_limit >= (0)::numeric)) AND ((usage_amount_today IS NULL) OR (usage_amount_today >= (0)::numeric)) AND ((usage_amount_total IS NULL) OR (usage_amount_total >= (0)::numeric)))),
    CONSTRAINT ck_ai_upstream_account_group_metric_counts CHECK ((((account_available_count IS NULL) OR (account_available_count >= 0)) AND ((account_total_count IS NULL) OR (account_total_count >= 0)) AND ((request_count_today IS NULL) OR (request_count_today >= 0)) AND ((request_count_total IS NULL) OR (request_count_total >= 0)))),
    CONSTRAINT ck_ai_upstream_account_group_metric_snapshot_tenant_scope CHECK (((tenant_id > 0) AND (organization_id >= 0)))
);


--
-- Name: ai_upstream_account_health_state; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_upstream_account_health_state (
    id bigint NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    account_id bigint NOT NULL,
    health_status integer DEFAULT 0 NOT NULL,
    last_latency_ms integer,
    consecutive_error_count bigint DEFAULT 0 CONSTRAINT ai_upstream_account_health_sta_consecutive_error_count_not_null NOT NULL,
    last_verified_at timestamp with time zone,
    last_used_at timestamp with time zone,
    last_success_at timestamp with time zone,
    last_failure_at timestamp with time zone,
    CONSTRAINT ck_ai_upstream_account_health_state_identity CHECK ((id = account_id)),
    CONSTRAINT ck_ai_upstream_account_health_state_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_ai_upstream_account_health_state_values CHECK (((health_status = ANY (ARRAY[0, 1, 2])) AND ((last_latency_ms IS NULL) OR (last_latency_ms >= 0)) AND (consecutive_error_count >= 0)))
);


--
-- Name: ai_upstream_object_route; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_upstream_object_route (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    api_key_id bigint,
    account_group_id bigint,
    object_type character varying(64) NOT NULL,
    object_id character varying(256) NOT NULL,
    object_key_hash character varying(128) NOT NULL,
    parent_object_type character varying(64),
    parent_object_id character varying(256),
    supplier_code character varying(64),
    account_id bigint NOT NULL,
    vendor_code character varying(64),
    api_code character varying(128),
    catalog_key character varying(256),
    provider_model character varying(256),
    region_code character varying(64),
    sticky_scope character varying(64),
    expires_at timestamp with time zone,
    last_seen_at timestamp with time zone,
    CONSTRAINT ck_ai_upstream_object_route_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0))))
);


--
-- Name: ai_upstream_supplier; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_upstream_supplier (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    supplier_code character varying(64) NOT NULL,
    supplier_name character varying(128) NOT NULL,
    display_name character varying(128) NOT NULL,
    display_name_i18n jsonb,
    description character varying(512),
    icon_drive_uri character varying(512),
    icon_resource_snapshot jsonb,
    color_token character varying(64),
    docs_url character varying(512),
    website_url character varying(512),
    default_vendor_code character varying(64),
    supported_vendor_codes jsonb DEFAULT '[]'::jsonb NOT NULL,
    supplier_type character varying(32) DEFAULT 'official'::character varying NOT NULL,
    adapter_code character varying(64) NOT NULL,
    protocol_code character varying(64) NOT NULL,
    protocols jsonb DEFAULT '[]'::jsonb NOT NULL,
    owner_kind character varying(32),
    region_code character varying(64),
    environment integer DEFAULT 1 NOT NULL,
    metadata_schema_version character varying(32),
    sort_order integer DEFAULT 100 NOT NULL,
    supported_resources jsonb DEFAULT '[]'::jsonb NOT NULL,
    default_base_url character varying(2048),
    CONSTRAINT ck_ai_upstream_supplier_supported_vendor_codes CHECK ((jsonb_typeof(supported_vendor_codes) = 'array'::text)),
    CONSTRAINT ck_ai_upstream_supplier_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_ai_upstream_supplier_type CHECK (((supplier_type)::text = ANY ((ARRAY['official'::character varying, 'relay'::character varying])::text[])))
);


--
-- Name: ai_upstream_supplier_auth_method; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_upstream_supplier_auth_method (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    supplier_id bigint NOT NULL,
    supplier_code character varying(64) NOT NULL,
    auth_method_code character varying(64) NOT NULL,
    auth_method_name character varying(128) NOT NULL,
    auth_type character varying(64) NOT NULL,
    config_schema jsonb DEFAULT '{}'::jsonb NOT NULL,
    runtime_auth_config jsonb NOT NULL,
    priority integer DEFAULT 100 NOT NULL,
    CONSTRAINT ck_ai_upstream_supplier_auth_method_runtime_auth_config CHECK ((jsonb_typeof(runtime_auth_config) = 'object'::text)),
    CONSTRAINT ck_ai_upstream_supplier_auth_method_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_ai_upstream_supplier_auth_method_type CHECK ((((auth_type)::text = ANY ((ARRAY['api_key'::character varying, 'bearer_token'::character varying, 'custom'::character varying])::text[])) AND (priority >= 0)))
);


--
-- Name: ai_upstream_supplier_endpoint; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_upstream_supplier_endpoint (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    supplier_id bigint NOT NULL,
    supplier_code character varying(64) NOT NULL,
    endpoint_code character varying(64) NOT NULL,
    endpoint_name character varying(128) NOT NULL,
    base_url character varying(512) NOT NULL,
    protocol_code character varying(64),
    region_code character varying(64),
    environment integer DEFAULT 1 NOT NULL,
    priority integer DEFAULT 100 NOT NULL,
    routing_weight integer DEFAULT 100 NOT NULL,
    timeout_ms integer,
    vendor_codes jsonb DEFAULT '[]'::jsonb NOT NULL,
    CONSTRAINT ck_ai_upstream_supplier_endpoint_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_ai_upstream_supplier_endpoint_values CHECK (((priority >= 0) AND (routing_weight >= 0) AND ((timeout_ms IS NULL) OR (timeout_ms > 0))))
);


--
-- Name: ai_upstream_supplier_endpoint_health_state; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_upstream_supplier_endpoint_health_state (
    id bigint NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 CONSTRAINT ai_upstream_supplier_endpoint_health_s_organization_id_not_null NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    supplier_id bigint NOT NULL,
    endpoint_id bigint NOT NULL,
    health_status integer DEFAULT 0 CONSTRAINT ai_upstream_supplier_endpoint_health_sta_health_status_not_null NOT NULL,
    last_latency_ms integer,
    consecutive_error_count bigint DEFAULT 0 CONSTRAINT ai_upstream_supplier_endpoint__consecutive_error_count_not_null NOT NULL,
    last_checked_at timestamp with time zone,
    last_success_at timestamp with time zone,
    last_failure_at timestamp with time zone,
    CONSTRAINT ck_ai_upstream_supplier_endpoint_health_state_identity CHECK ((id = endpoint_id)),
    CONSTRAINT ck_ai_upstream_supplier_endpoint_health_state_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_ai_upstream_supplier_endpoint_health_state_values CHECK (((health_status = ANY (ARRAY[0, 1, 2])) AND ((last_latency_ms IS NULL) OR (last_latency_ms >= 0)) AND (consecutive_error_count >= 0)))
);


--
-- Name: ai_user_account_group_route; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.ai_user_account_group_route (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    user_id bigint NOT NULL,
    scope_type character varying(16) NOT NULL,
    modality character varying(32) DEFAULT ''::character varying NOT NULL,
    vendor_code character varying(128) DEFAULT ''::character varying NOT NULL,
    model character varying(200) DEFAULT ''::character varying NOT NULL,
    account_group_id bigint NOT NULL,
    account_group_code character varying(128) DEFAULT ''::character varying NOT NULL,
    priority integer DEFAULT 100 NOT NULL,
    CONSTRAINT ck_ai_user_account_group_route_scope CHECK ((((scope_type)::text = ANY ((ARRAY['model'::character varying, 'vendor'::character varying, 'modality'::character varying])::text[])) AND ((modality)::text = ANY ((ARRAY[''::character varying, 'text'::character varying, 'image'::character varying, 'video'::character varying, 'audio'::character varying, 'music'::character varying])::text[])) AND (priority >= 0) AND ((((scope_type)::text = 'modality'::text) AND ((vendor_code)::text = ''::text) AND ((model)::text = ''::text) AND ((modality)::text <> ''::text)) OR (((scope_type)::text = 'vendor'::text) AND ((vendor_code)::text <> ''::text) AND ((model)::text = ''::text)) OR (((scope_type)::text = 'model'::text) AND ((model)::text <> ''::text))))),
    CONSTRAINT ck_ai_user_account_group_route_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_ai_user_account_group_route_user CHECK ((user_id > 0))
);


--
-- Name: dc_audit_log; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.dc_audit_log (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    user_id bigint,
    request_id character varying(128),
    trace_id character varying(128),
    payload_hash character varying(128),
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    retention_until timestamp with time zone,
    legal_hold boolean DEFAULT false NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    actor character varying(128) DEFAULT ''::character varying NOT NULL,
    audit_action character varying(24) NOT NULL,
    object_type character varying(32) DEFAULT ''::character varying NOT NULL,
    object_key character varying(256) DEFAULT ''::character varying NOT NULL,
    row_count bigint DEFAULT 0 NOT NULL,
    audit_result character varying(16) NOT NULL,
    detail character varying(512) DEFAULT ''::character varying NOT NULL,
    CONSTRAINT ck_dc_audit_log_action CHECK (((audit_action)::text = ANY ((ARRAY['connect'::character varying, 'query'::character varying, 'download'::character varying, 'ddl'::character varying, 'dml'::character varying, 'publish'::character varying, 'approve'::character varying, 'rollback'::character varying])::text[]))),
    CONSTRAINT ck_dc_audit_log_result CHECK (((audit_result)::text = ANY ((ARRAY['success'::character varying, 'failure'::character varying])::text[]))),
    CONSTRAINT ck_dc_audit_log_tenant_scope CHECK (((tenant_id > 0) AND (organization_id >= 0))),
    CONSTRAINT ck_dc_audit_log_values CHECK ((row_count >= 0))
);


--
-- Name: dc_data_source; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.dc_data_source (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    name character varying(128) NOT NULL,
    source_kind character varying(32) NOT NULL,
    endpoint_host character varying(256) DEFAULT ''::character varying NOT NULL,
    endpoint_port integer DEFAULT 0 NOT NULL,
    database_name character varying(128) DEFAULT ''::character varying NOT NULL,
    username character varying(128) DEFAULT ''::character varying NOT NULL,
    secret_version integer DEFAULT 0 NOT NULL,
    ssl_mode character varying(16) DEFAULT 'prefer'::character varying NOT NULL,
    read_only boolean DEFAULT true NOT NULL,
    health character varying(16) DEFAULT 'unknown'::character varying NOT NULL,
    table_count bigint DEFAULT 0 NOT NULL,
    last_tested_at timestamp with time zone,
    last_test_error character varying(512) DEFAULT ''::character varying NOT NULL,
    owner_name character varying(128) DEFAULT ''::character varying NOT NULL,
    CONSTRAINT ck_dc_data_source_health CHECK (((health)::text = ANY ((ARRAY['unknown'::character varying, 'healthy'::character varying, 'warning'::character varying, 'error'::character varying])::text[]))),
    CONSTRAINT ck_dc_data_source_kind CHECK (((source_kind)::text = ANY ((ARRAY['postgresql'::character varying, 'mysql'::character varying, 'platform'::character varying, 'file'::character varying])::text[]))),
    CONSTRAINT ck_dc_data_source_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_dc_data_source_values CHECK (((length((name)::text) > 0) AND (length((endpoint_host)::text) <= 256) AND (endpoint_port >= 0) AND (endpoint_port <= 65535) AND (table_count >= 0) AND (secret_version >= 0)))
);


--
-- Name: dc_data_source_credential; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.dc_data_source_credential (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    data_source_id bigint NOT NULL,
    secret_version integer NOT NULL,
    secret_ciphertext text DEFAULT ''::text NOT NULL,
    secret_digest character varying(128) DEFAULT ''::character varying NOT NULL,
    rotated_at timestamp with time zone,
    CONSTRAINT ck_dc_data_source_credential_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_dc_data_source_credential_values CHECK (((data_source_id > 0) AND (secret_version >= 1)))
);


--
-- Name: dc_data_source_test_log; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.dc_data_source_test_log (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    user_id bigint,
    request_id character varying(128),
    trace_id character varying(128),
    payload_hash character varying(128),
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    retention_until timestamp with time zone,
    legal_hold boolean DEFAULT false NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    data_source_id bigint NOT NULL,
    stage character varying(32) DEFAULT 'connect'::character varying NOT NULL,
    result character varying(16) NOT NULL,
    latency_ms bigint DEFAULT 0 NOT NULL,
    CONSTRAINT ck_dc_data_source_test_log_result CHECK (((result)::text = ANY ((ARRAY['success'::character varying, 'failure'::character varying])::text[]))),
    CONSTRAINT ck_dc_data_source_test_log_tenant_scope CHECK (((tenant_id > 0) AND (organization_id >= 0))),
    CONSTRAINT ck_dc_data_source_test_log_values CHECK (((data_source_id > 0) AND (latency_ms >= 0)))
);


--
-- Name: dc_dataset; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.dc_dataset (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    dataset_key character varying(128) NOT NULL,
    display_name character varying(128) DEFAULT ''::character varying NOT NULL,
    table_id bigint,
    row_filter character varying(1024) DEFAULT ''::character varying NOT NULL,
    lifecycle_state character varying(16) DEFAULT 'draft'::character varying NOT NULL,
    owner_name character varying(128) DEFAULT ''::character varying NOT NULL,
    description character varying(512) DEFAULT ''::character varying NOT NULL,
    CONSTRAINT ck_dc_dataset_state CHECK (((lifecycle_state)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'retired'::character varying])::text[]))),
    CONSTRAINT ck_dc_dataset_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_dc_dataset_values CHECK ((length((dataset_key)::text) > 0))
);


--
-- Name: dc_dataset_field; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.dc_dataset_field (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    dataset_id bigint NOT NULL,
    field_name character varying(128) NOT NULL,
    alias character varying(128) DEFAULT ''::character varying NOT NULL,
    semantic character varying(64) DEFAULT ''::character varying NOT NULL,
    ordinal integer DEFAULT 0 NOT NULL,
    sensitive boolean DEFAULT false NOT NULL,
    CONSTRAINT ck_dc_dataset_field_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_dc_dataset_field_values CHECK (((dataset_id > 0) AND (length((field_name)::text) > 0) AND (ordinal >= 0)))
);


--
-- Name: dc_export_job; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.dc_export_job (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    dataset_id bigint,
    dataset_name character varying(128) NOT NULL,
    export_format character varying(16) DEFAULT 'csv'::character varying NOT NULL,
    purpose character varying(512) DEFAULT ''::character varying NOT NULL,
    export_status character varying(24) DEFAULT 'pending_approval'::character varying NOT NULL,
    row_count bigint DEFAULT 0 NOT NULL,
    requested_by character varying(128) DEFAULT ''::character varying NOT NULL,
    approved_by character varying(128) DEFAULT ''::character varying NOT NULL,
    expires_at timestamp with time zone,
    completed_at timestamp with time zone,
    failure_reason character varying(512) DEFAULT ''::character varying NOT NULL,
    CONSTRAINT ck_dc_export_job_format CHECK (((export_format)::text = ANY ((ARRAY['csv'::character varying, 'xlsx'::character varying])::text[]))),
    CONSTRAINT ck_dc_export_job_status CHECK (((export_status)::text = ANY ((ARRAY['pending_approval'::character varying, 'running'::character varying, 'succeeded'::character varying, 'failed'::character varying, 'expired'::character varying])::text[]))),
    CONSTRAINT ck_dc_export_job_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_dc_export_job_values CHECK (((row_count >= 0) AND (length((dataset_name)::text) > 0)))
);


--
-- Name: dc_table; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.dc_table (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    table_key character varying(128) NOT NULL,
    display_name character varying(128) DEFAULT ''::character varying NOT NULL,
    table_kind character varying(16) DEFAULT 'landed'::character varying NOT NULL,
    data_source_id bigint,
    physical_schema character varying(64) DEFAULT 'dc_data'::character varying NOT NULL,
    physical_name character varying(128) DEFAULT ''::character varying NOT NULL,
    row_count bigint DEFAULT 0 NOT NULL,
    column_count integer DEFAULT 0 NOT NULL,
    storage_bytes bigint DEFAULT 0 NOT NULL,
    owner_name character varying(128) DEFAULT ''::character varying NOT NULL,
    description character varying(512) DEFAULT ''::character varying NOT NULL,
    last_landed_at timestamp with time zone,
    CONSTRAINT ck_dc_table_kind CHECK (((table_kind)::text = ANY ((ARRAY['landed'::character varying, 'external'::character varying, 'view'::character varying])::text[]))),
    CONSTRAINT ck_dc_table_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_dc_table_values CHECK (((length((table_key)::text) > 0) AND (row_count >= 0) AND (column_count >= 0) AND (storage_bytes >= 0)))
);


--
-- Name: dc_table_column; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.dc_table_column (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    table_id bigint NOT NULL,
    column_name character varying(128) NOT NULL,
    data_type character varying(64) NOT NULL,
    nullable boolean DEFAULT true NOT NULL,
    ordinal integer DEFAULT 0 NOT NULL,
    is_primary_key boolean DEFAULT false NOT NULL,
    sensitivity character varying(16) DEFAULT 'public'::character varying NOT NULL,
    description character varying(512) DEFAULT ''::character varying NOT NULL,
    CONSTRAINT ck_dc_table_column_sensitivity CHECK (((sensitivity)::text = ANY ((ARRAY['public'::character varying, 'internal'::character varying, 'confidential'::character varying, 'restricted'::character varying])::text[]))),
    CONSTRAINT ck_dc_table_column_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_dc_table_column_values CHECK (((table_id > 0) AND (length((column_name)::text) > 0) AND (ordinal >= 0)))
);


--
-- Name: dc_workspace; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.dc_workspace (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    name character varying(128) DEFAULT ''::character varying NOT NULL,
    description character varying(512) DEFAULT ''::character varying NOT NULL,
    storage_quota_bytes bigint DEFAULT '5368709120'::bigint NOT NULL,
    instance_concurrency_quota integer DEFAULT 4 NOT NULL,
    daily_export_row_quota bigint DEFAULT 10000 NOT NULL,
    audit_retention_days integer DEFAULT 30 NOT NULL,
    CONSTRAINT ck_dc_workspace_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0))))
);


--
-- Name: iam_user_preference; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.iam_user_preference (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT '0'::bigint NOT NULL,
    user_id bigint NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    owner_type integer DEFAULT 1 NOT NULL,
    owner_id bigint NOT NULL,
    data_scope integer DEFAULT 1 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    language character varying(32) DEFAULT ''::character varying NOT NULL,
    timezone character varying(64) DEFAULT ''::character varying NOT NULL,
    notification_preferences jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT ck_iam_user_preference_subject_scope CHECK (((tenant_id > 0) AND (organization_id >= 0) AND (user_id > 0))),
    CONSTRAINT ck_iam_user_preference_tenant_scope CHECK (((tenant_id > 0) AND (organization_id >= 0))),
    CONSTRAINT ck_iam_user_preference_values CHECK (((length((language)::text) <= 32) AND (length((timezone)::text) <= 64) AND (version >= 0)))
);


--
-- Name: integration_webhook_endpoint; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.integration_webhook_endpoint (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT '0'::bigint NOT NULL,
    user_id bigint NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    owner_type integer DEFAULT 1 NOT NULL,
    owner_id bigint NOT NULL,
    data_scope integer DEFAULT 1 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    endpoint_code character varying(128) NOT NULL,
    name character varying(128) NOT NULL,
    target_url character varying(1024) DEFAULT ''::character varying NOT NULL,
    event_types jsonb DEFAULT '[]'::jsonb NOT NULL,
    signing_alg character varying(64) DEFAULT 'hmac-sha256'::character varying NOT NULL,
    retry_policy jsonb DEFAULT '{}'::jsonb NOT NULL,
    failure_count bigint DEFAULT 0 NOT NULL,
    CONSTRAINT ck_integration_webhook_endpoint_subject_scope CHECK (((tenant_id > 0) AND (organization_id >= 0) AND (user_id > 0))),
    CONSTRAINT ck_integration_webhook_endpoint_tenant_scope CHECK (((tenant_id > 0) AND (organization_id >= 0))),
    CONSTRAINT ck_integration_webhook_endpoint_values CHECK (((length((endpoint_code)::text) > 0) AND (length((name)::text) > 0) AND (length((target_url)::text) <= 1024) AND (failure_count >= 0) AND (version >= 0)))
);


--
-- Name: storage_bucket; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.storage_bucket (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    provider_id bigint NOT NULL,
    bucket_name character varying(128) NOT NULL,
    bucket_region character varying(64) DEFAULT ''::character varying NOT NULL,
    logical_scope character varying(64) NOT NULL,
    CONSTRAINT ck_storage_bucket_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND (provider_id > 0))),
    CONSTRAINT ck_storage_bucket_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_storage_bucket_values CHECK (((length((bucket_name)::text) > 0) AND (length((logical_scope)::text) > 0) AND (length((bucket_region)::text) <= 64)))
);


--
-- Name: storage_default_bucket_policy; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.storage_default_bucket_policy (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    logical_scope character varying(64) NOT NULL,
    bucket_id bigint NOT NULL,
    bucket_logical_scope character varying(64) NOT NULL,
    updated_by bigint DEFAULT 0 NOT NULL,
    reason character varying(512) DEFAULT ''::character varying NOT NULL,
    request_id character varying(128) DEFAULT ''::character varying NOT NULL,
    CONSTRAINT ck_storage_default_bucket_policy_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_storage_default_bucket_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0))),
    CONSTRAINT ck_storage_default_bucket_values CHECK (((length((logical_scope)::text) > 0) AND (length((bucket_logical_scope)::text) > 0) AND (bucket_id > 0) AND (length((reason)::text) <= 512)))
);


--
-- Name: storage_gc_job; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.storage_gc_job (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    job_type character varying(32) NOT NULL,
    dry_run boolean DEFAULT true NOT NULL,
    requested_by bigint DEFAULT 0 NOT NULL,
    idempotency_key character varying(128) NOT NULL,
    request_id character varying(128) DEFAULT ''::character varying NOT NULL,
    criteria_json jsonb DEFAULT '{}'::jsonb NOT NULL,
    result_json jsonb DEFAULT '{}'::jsonb NOT NULL,
    candidate_count bigint DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    completed_at timestamp with time zone,
    CONSTRAINT ck_storage_gc_job_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0))),
    CONSTRAINT ck_storage_gc_job_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_storage_gc_job_values CHECK (((candidate_count >= 0) AND (length((job_type)::text) > 0)))
);


--
-- Name: storage_generation_delivery_policy; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.storage_generation_delivery_policy (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    scope_type character varying(32) NOT NULL,
    scope_id character varying(128) NOT NULL,
    media_kind character varying(16) DEFAULT 'all'::character varying NOT NULL,
    delivery_mode character varying(16) NOT NULL,
    drive_space_id character varying(128),
    drive_folder_node_id character varying(128),
    download_deadline_seconds integer,
    vendor_expiry_action character varying(16) DEFAULT 'keep_reference'::character varying CONSTRAINT storage_generation_delivery_polic_vendor_expiry_action_not_null NOT NULL,
    delete_remote_after_download boolean DEFAULT true CONSTRAINT storage_generation_delivery_delete_remote_after_downlo_not_null NOT NULL,
    reason character varying(512),
    request_id character varying(128) DEFAULT ''::character varying NOT NULL,
    CONSTRAINT ck_storage_generation_delivery_policy_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0))),
    CONSTRAINT ck_storage_generation_delivery_policy_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_storage_generation_delivery_policy_values CHECK ((((scope_type)::text = ANY ((ARRAY['organization'::character varying, 'tenant'::character varying, 'user'::character varying])::text[])) AND ((media_kind)::text = ANY ((ARRAY['all'::character varying, 'image'::character varying, 'video'::character varying, 'audio'::character varying])::text[])) AND ((delivery_mode)::text = ANY ((ARRAY['remote_only'::character varying, 'to_drive'::character varying])::text[])) AND ((vendor_expiry_action)::text = ANY ((ARRAY['delete_remote'::character varying, 'fail_job'::character varying, 'keep_reference'::character varying])::text[])) AND ((download_deadline_seconds IS NULL) OR (download_deadline_seconds > 0)) AND (length((scope_id)::text) > 0)))
);


--
-- Name: storage_provider; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.storage_provider (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    name character varying(128) DEFAULT ''::character varying NOT NULL,
    supplier_code character varying(64) NOT NULL,
    provider_type character varying(64) NOT NULL,
    endpoint_url character varying(512) DEFAULT ''::character varying NOT NULL,
    region character varying(64) DEFAULT ''::character varying NOT NULL,
    CONSTRAINT ck_storage_provider_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0))),
    CONSTRAINT ck_storage_provider_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_storage_provider_values CHECK (((length((supplier_code)::text) > 0) AND (length((provider_type)::text) > 0) AND (length((endpoint_url)::text) <= 512) AND (length((region)::text) <= 64)))
);


--
-- Name: storage_quota_policy; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.storage_quota_policy (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    scope_type character varying(32) NOT NULL,
    scope_id character varying(128) NOT NULL,
    quota_limit_bytes bigint NOT NULL,
    single_file_limit_bytes bigint,
    enforcement character varying(16) DEFAULT 'hard'::character varying NOT NULL,
    idempotency_key character varying(128) NOT NULL,
    request_id character varying(128) DEFAULT ''::character varying NOT NULL,
    CONSTRAINT ck_storage_quota_policy_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0))),
    CONSTRAINT ck_storage_quota_policy_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_storage_quota_policy_values CHECK (((quota_limit_bytes >= 0) AND ((single_file_limit_bytes IS NULL) OR (single_file_limit_bytes >= 0)) AND ((enforcement)::text = ANY ((ARRAY['hard'::character varying, 'soft'::character varying])::text[])) AND (length((scope_type)::text) > 0) AND (length((scope_id)::text) > 0)))
);


--
-- Name: storage_reconciliation_run; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.storage_reconciliation_run (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    provider_id bigint,
    bucket_id bigint,
    run_type character varying(32) NOT NULL,
    dry_run boolean DEFAULT true NOT NULL,
    requested_by bigint DEFAULT 0 NOT NULL,
    idempotency_key character varying(128) NOT NULL,
    request_id character varying(128) DEFAULT ''::character varying NOT NULL,
    summary_json jsonb DEFAULT '{}'::jsonb NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    missing_object_count bigint DEFAULT 0 NOT NULL,
    orphan_object_count bigint DEFAULT 0 NOT NULL,
    checksum_mismatch_count bigint DEFAULT 0 NOT NULL,
    started_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_storage_reconciliation_run_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0))),
    CONSTRAINT ck_storage_reconciliation_run_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_storage_reconciliation_run_values CHECK (((missing_object_count >= 0) AND (orphan_object_count >= 0) AND (checksum_mismatch_count >= 0) AND (length((run_type)::text) > 0)))
);


--
-- Name: storage_usage_counter; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.storage_usage_counter (
    id bigint NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    scope_type character varying(32) NOT NULL,
    scope_id character varying(128) NOT NULL,
    used_logical_bytes bigint DEFAULT 0 NOT NULL,
    reserved_bytes bigint DEFAULT 0 NOT NULL,
    file_count bigint DEFAULT 0 NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    CONSTRAINT ck_storage_usage_counter_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0))),
    CONSTRAINT ck_storage_usage_counter_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_storage_usage_counter_values CHECK (((used_logical_bytes >= 0) AND (reserved_bytes >= 0) AND (file_count >= 0) AND (length((scope_type)::text) > 0) AND (length((scope_id)::text) > 0)))
);


--
-- Name: storage_vendor_asset_ttl; Type: TABLE; Schema: sdkwork_ai_prod; Owner: -
--

CREATE TABLE sdkwork_ai_prod.storage_vendor_asset_ttl (
    id bigint NOT NULL,
    uuid character varying(64) NOT NULL,
    tenant_id bigint DEFAULT 0 NOT NULL,
    organization_id bigint DEFAULT 0 NOT NULL,
    data_scope integer DEFAULT 0 NOT NULL,
    status integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by bigint,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    vendor_code character varying(64) NOT NULL,
    media_kind character varying(16) NOT NULL,
    ttl_seconds integer NOT NULL,
    source character varying(16) DEFAULT 'default'::character varying NOT NULL,
    reason character varying(512),
    request_id character varying(128) DEFAULT ''::character varying NOT NULL,
    CONSTRAINT ck_storage_vendor_asset_ttl_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0))),
    CONSTRAINT ck_storage_vendor_asset_ttl_tenant_scope CHECK (((tenant_id >= 0) AND (organization_id >= 0) AND ((tenant_id > 0) OR (organization_id = 0)))),
    CONSTRAINT ck_storage_vendor_asset_ttl_values CHECK ((((media_kind)::text = ANY ((ARRAY['image'::character varying, 'video'::character varying, 'audio'::character varying])::text[])) AND ((source)::text = ANY ((ARRAY['default'::character varying, 'operator'::character varying, 'upstream'::character varying])::text[])) AND (ttl_seconds > 0) AND (length((vendor_code)::text) > 0)))
);


--
-- Name: ai_account_group_tag ai_account_group_tag_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_account_group_tag
    ADD CONSTRAINT ai_account_group_tag_pkey PRIMARY KEY (id);


--
-- Name: ai_chat_context_snapshot ai_chat_context_snapshot_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_chat_context_snapshot
    ADD CONSTRAINT ai_chat_context_snapshot_pkey PRIMARY KEY (id);


--
-- Name: ai_chat_conversation ai_chat_conversation_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_chat_conversation
    ADD CONSTRAINT ai_chat_conversation_pkey PRIMARY KEY (id);


--
-- Name: ai_chat_item ai_chat_item_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_chat_item
    ADD CONSTRAINT ai_chat_item_pkey PRIMARY KEY (id);


--
-- Name: ai_chat_message_part ai_chat_message_part_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_chat_message_part
    ADD CONSTRAINT ai_chat_message_part_pkey PRIMARY KEY (id);


--
-- Name: ai_chat_message ai_chat_message_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_chat_message
    ADD CONSTRAINT ai_chat_message_pkey PRIMARY KEY (id);


--
-- Name: ai_chat_turn ai_chat_turn_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_chat_turn
    ADD CONSTRAINT ai_chat_turn_pkey PRIMARY KEY (id);


--
-- Name: ai_collection_category ai_collection_category_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_collection_category
    ADD CONSTRAINT ai_collection_category_pkey PRIMARY KEY (id);


--
-- Name: ai_collection_item ai_collection_item_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_collection_item
    ADD CONSTRAINT ai_collection_item_pkey PRIMARY KEY (id);


--
-- Name: ai_collection ai_collection_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_collection
    ADD CONSTRAINT ai_collection_pkey PRIMARY KEY (id);


--
-- Name: ai_collection_release ai_collection_release_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_collection_release
    ADD CONSTRAINT ai_collection_release_pkey PRIMARY KEY (id);


--
-- Name: ai_config_change_event ai_config_change_event_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_config_change_event
    ADD CONSTRAINT ai_config_change_event_pkey PRIMARY KEY (id);


--
-- Name: ai_config_version ai_config_version_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_config_version
    ADD CONSTRAINT ai_config_version_pkey PRIMARY KEY (id);


--
-- Name: ai_metering_async_task ai_metering_async_task_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_metering_async_task
    ADD CONSTRAINT ai_metering_async_task_pkey PRIMARY KEY (id);


--
-- Name: ai_metering_request_trace_detail ai_metering_request_trace_detail_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_metering_request_trace_detail
    ADD CONSTRAINT ai_metering_request_trace_detail_pkey PRIMARY KEY (request_trace_id);


--
-- Name: ai_metering_request_trace ai_metering_request_trace_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_metering_request_trace
    ADD CONSTRAINT ai_metering_request_trace_pkey PRIMARY KEY (id);


--
-- Name: ai_metering_usage_detail ai_metering_usage_detail_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_metering_usage_detail
    ADD CONSTRAINT ai_metering_usage_detail_pkey PRIMARY KEY (usage_id);


--
-- Name: ai_metering_usage_ledger_link ai_metering_usage_ledger_link_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_metering_usage_ledger_link
    ADD CONSTRAINT ai_metering_usage_ledger_link_pkey PRIMARY KEY (id);


--
-- Name: ai_metering_usage ai_metering_usage_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_metering_usage
    ADD CONSTRAINT ai_metering_usage_pkey PRIMARY KEY (id);


--
-- Name: ai_model_access_policy ai_model_access_policy_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_model_access_policy
    ADD CONSTRAINT ai_model_access_policy_pkey PRIMARY KEY (id);


--
-- Name: ai_model_provider_setting ai_model_provider_setting_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_model_provider_setting
    ADD CONSTRAINT ai_model_provider_setting_pkey PRIMARY KEY (id);


--
-- Name: ai_model_mapping_rule_binding ai_model_mapping_rule_binding_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_model_mapping_rule_binding
    ADD CONSTRAINT ai_model_mapping_rule_binding_pkey PRIMARY KEY (id);


--
-- Name: ai_model_mapping_rule_item ai_model_mapping_rule_item_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_model_mapping_rule_item
    ADD CONSTRAINT ai_model_mapping_rule_item_pkey PRIMARY KEY (id);


--
-- Name: ai_model_mapping_rule ai_model_mapping_rule_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_model_mapping_rule
    ADD CONSTRAINT ai_model_mapping_rule_pkey PRIMARY KEY (id);


--
-- Name: ai_quota_policy ai_quota_policy_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_quota_policy
    ADD CONSTRAINT ai_quota_policy_pkey PRIMARY KEY (id);


--
-- Name: ai_resource_binding ai_resource_binding_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_resource_binding
    ADD CONSTRAINT ai_resource_binding_pkey PRIMARY KEY (id);


--
-- Name: ai_routing_decision_log ai_routing_decision_log_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_routing_decision_log
    ADD CONSTRAINT ai_routing_decision_log_pkey PRIMARY KEY (id);


--
-- Name: ai_runtime_artifact ai_runtime_artifact_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_runtime_artifact
    ADD CONSTRAINT ai_runtime_artifact_pkey PRIMARY KEY (id);


--
-- Name: ai_runtime_invocation_detail ai_runtime_invocation_detail_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_runtime_invocation_detail
    ADD CONSTRAINT ai_runtime_invocation_detail_pkey PRIMARY KEY (invocation_id);


--
-- Name: ai_runtime_invocation_event ai_runtime_invocation_event_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_runtime_invocation_event
    ADD CONSTRAINT ai_runtime_invocation_event_pkey PRIMARY KEY (id);


--
-- Name: ai_runtime_invocation ai_runtime_invocation_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_runtime_invocation
    ADD CONSTRAINT ai_runtime_invocation_pkey PRIMARY KEY (id);


--
-- Name: ai_runtime_usage_link ai_runtime_usage_link_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_runtime_usage_link
    ADD CONSTRAINT ai_runtime_usage_link_pkey PRIMARY KEY (id);


--
-- Name: ai_upstream_account_credential ai_upstream_account_credential_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_upstream_account_credential
    ADD CONSTRAINT ai_upstream_account_credential_pkey PRIMARY KEY (id);


--
-- Name: ai_upstream_account_group_member ai_upstream_account_group_member_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_upstream_account_group_member
    ADD CONSTRAINT ai_upstream_account_group_member_pkey PRIMARY KEY (id);


--
-- Name: ai_upstream_account_group_metric_snapshot ai_upstream_account_group_metric_snapshot_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_upstream_account_group_metric_snapshot
    ADD CONSTRAINT ai_upstream_account_group_metric_snapshot_pkey PRIMARY KEY (id);


--
-- Name: ai_upstream_account_group ai_upstream_account_group_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_upstream_account_group
    ADD CONSTRAINT ai_upstream_account_group_pkey PRIMARY KEY (id);


--
-- Name: ai_upstream_account_health_state ai_upstream_account_health_state_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_upstream_account_health_state
    ADD CONSTRAINT ai_upstream_account_health_state_pkey PRIMARY KEY (id);


--
-- Name: ai_upstream_account ai_upstream_account_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_upstream_account
    ADD CONSTRAINT ai_upstream_account_pkey PRIMARY KEY (id);


--
-- Name: ai_upstream_object_route ai_upstream_object_route_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_upstream_object_route
    ADD CONSTRAINT ai_upstream_object_route_pkey PRIMARY KEY (id);


--
-- Name: ai_upstream_supplier_auth_method ai_upstream_supplier_auth_method_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_upstream_supplier_auth_method
    ADD CONSTRAINT ai_upstream_supplier_auth_method_pkey PRIMARY KEY (id);


--
-- Name: ai_upstream_supplier_endpoint_health_state ai_upstream_supplier_endpoint_health_state_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_upstream_supplier_endpoint_health_state
    ADD CONSTRAINT ai_upstream_supplier_endpoint_health_state_pkey PRIMARY KEY (id);


--
-- Name: ai_upstream_supplier_endpoint ai_upstream_supplier_endpoint_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_upstream_supplier_endpoint
    ADD CONSTRAINT ai_upstream_supplier_endpoint_pkey PRIMARY KEY (id);


--
-- Name: ai_upstream_supplier ai_upstream_supplier_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_upstream_supplier
    ADD CONSTRAINT ai_upstream_supplier_pkey PRIMARY KEY (id);


--
-- Name: ai_user_account_group_route ai_user_account_group_route_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_user_account_group_route
    ADD CONSTRAINT ai_user_account_group_route_pkey PRIMARY KEY (id);


--
-- Name: dc_audit_log dc_audit_log_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.dc_audit_log
    ADD CONSTRAINT dc_audit_log_pkey PRIMARY KEY (id);


--
-- Name: dc_data_source_credential dc_data_source_credential_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.dc_data_source_credential
    ADD CONSTRAINT dc_data_source_credential_pkey PRIMARY KEY (id);


--
-- Name: dc_data_source dc_data_source_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.dc_data_source
    ADD CONSTRAINT dc_data_source_pkey PRIMARY KEY (id);


--
-- Name: dc_data_source_test_log dc_data_source_test_log_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.dc_data_source_test_log
    ADD CONSTRAINT dc_data_source_test_log_pkey PRIMARY KEY (id);


--
-- Name: dc_dataset_field dc_dataset_field_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.dc_dataset_field
    ADD CONSTRAINT dc_dataset_field_pkey PRIMARY KEY (id);


--
-- Name: dc_dataset dc_dataset_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.dc_dataset
    ADD CONSTRAINT dc_dataset_pkey PRIMARY KEY (id);


--
-- Name: dc_export_job dc_export_job_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.dc_export_job
    ADD CONSTRAINT dc_export_job_pkey PRIMARY KEY (id);


--
-- Name: dc_table_column dc_table_column_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.dc_table_column
    ADD CONSTRAINT dc_table_column_pkey PRIMARY KEY (id);


--
-- Name: dc_table dc_table_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.dc_table
    ADD CONSTRAINT dc_table_pkey PRIMARY KEY (id);


--
-- Name: dc_workspace dc_workspace_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.dc_workspace
    ADD CONSTRAINT dc_workspace_pkey PRIMARY KEY (id);


--
-- Name: iam_user_preference iam_user_preference_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.iam_user_preference
    ADD CONSTRAINT iam_user_preference_pkey PRIMARY KEY (id);


--
-- Name: integration_webhook_endpoint integration_webhook_endpoint_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.integration_webhook_endpoint
    ADD CONSTRAINT integration_webhook_endpoint_pkey PRIMARY KEY (id);


--
-- Name: storage_bucket storage_bucket_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.storage_bucket
    ADD CONSTRAINT storage_bucket_pkey PRIMARY KEY (id);


--
-- Name: storage_default_bucket_policy storage_default_bucket_policy_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.storage_default_bucket_policy
    ADD CONSTRAINT storage_default_bucket_policy_pkey PRIMARY KEY (id);


--
-- Name: storage_gc_job storage_gc_job_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.storage_gc_job
    ADD CONSTRAINT storage_gc_job_pkey PRIMARY KEY (id);


--
-- Name: storage_generation_delivery_policy storage_generation_delivery_policy_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.storage_generation_delivery_policy
    ADD CONSTRAINT storage_generation_delivery_policy_pkey PRIMARY KEY (id);


--
-- Name: storage_provider storage_provider_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.storage_provider
    ADD CONSTRAINT storage_provider_pkey PRIMARY KEY (id);


--
-- Name: storage_quota_policy storage_quota_policy_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.storage_quota_policy
    ADD CONSTRAINT storage_quota_policy_pkey PRIMARY KEY (id);


--
-- Name: storage_reconciliation_run storage_reconciliation_run_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.storage_reconciliation_run
    ADD CONSTRAINT storage_reconciliation_run_pkey PRIMARY KEY (id);


--
-- Name: storage_usage_counter storage_usage_counter_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.storage_usage_counter
    ADD CONSTRAINT storage_usage_counter_pkey PRIMARY KEY (id);


--
-- Name: storage_vendor_asset_ttl storage_vendor_asset_ttl_pkey; Type: CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.storage_vendor_asset_ttl
    ADD CONSTRAINT storage_vendor_asset_ttl_pkey PRIMARY KEY (id);


--
-- Name: gin_ai_metering_request_trace_account_group; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX gin_ai_metering_request_trace_account_group ON sdkwork_ai_prod.ai_metering_request_trace USING gin (lower((COALESCE(account_group_snapshot, ''::character varying))::text) sdkwork_ai_prod.gin_trgm_ops);


--
-- Name: gin_ai_metering_request_trace_api_key_name; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX gin_ai_metering_request_trace_api_key_name ON sdkwork_ai_prod.ai_metering_request_trace USING gin (lower((COALESCE(api_key_name_snapshot, ''::character varying))::text) sdkwork_ai_prod.gin_trgm_ops);


--
-- Name: gin_ai_metering_request_trace_owner_name; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX gin_ai_metering_request_trace_owner_name ON sdkwork_ai_prod.ai_metering_request_trace USING gin (lower((COALESCE(owner_name_snapshot, ''::character varying))::text) sdkwork_ai_prod.gin_trgm_ops);


--
-- Name: gin_ai_metering_request_trace_provider_model; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX gin_ai_metering_request_trace_provider_model ON sdkwork_ai_prod.ai_metering_request_trace USING gin (lower((COALESCE(provider_model, ''::character varying))::text) sdkwork_ai_prod.gin_trgm_ops);


--
-- Name: gin_ai_metering_request_trace_request_id; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX gin_ai_metering_request_trace_request_id ON sdkwork_ai_prod.ai_metering_request_trace USING gin (lower((COALESCE(request_id, ''::character varying))::text) sdkwork_ai_prod.gin_trgm_ops);


--
-- Name: gin_ai_metering_request_trace_requested_model; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX gin_ai_metering_request_trace_requested_model ON sdkwork_ai_prod.ai_metering_request_trace USING gin (lower((COALESCE(requested_model, ''::character varying))::text) sdkwork_ai_prod.gin_trgm_ops);


--
-- Name: idx_ai_account_group_tag_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_account_group_tag_status ON sdkwork_ai_prod.ai_account_group_tag USING btree (tenant_id, organization_id, status, sort_order, id) WHERE (deleted_at IS NULL);


--
-- Name: idx_ai_chat_context_snapshot_conversation_created; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_chat_context_snapshot_conversation_created ON sdkwork_ai_prod.ai_chat_context_snapshot USING btree (tenant_id, organization_id, user_id, conversation_id, created_at, id);


--
-- Name: idx_ai_chat_context_snapshot_invocation; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_chat_context_snapshot_invocation ON sdkwork_ai_prod.ai_chat_context_snapshot USING btree (tenant_id, organization_id, user_id, runtime_invocation_id, id);


--
-- Name: idx_ai_chat_conversation_user_status_updated; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_chat_conversation_user_status_updated ON sdkwork_ai_prod.ai_chat_conversation USING btree (tenant_id, organization_id, user_id, status, updated_at, id);


--
-- Name: idx_ai_chat_item_turn_direction_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_chat_item_turn_direction_status ON sdkwork_ai_prod.ai_chat_item USING btree (tenant_id, organization_id, user_id, conversation_id, turn_id, direction, role, status, sequence_no, id);


--
-- Name: idx_ai_chat_message_membership_seat; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_chat_message_membership_seat ON sdkwork_ai_prod.ai_chat_message USING btree (tenant_id, organization_id, membership_seat_assignment_id, id) WHERE (membership_seat_assignment_id IS NOT NULL);


--
-- Name: idx_ai_chat_message_part_item; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_chat_message_part_item ON sdkwork_ai_prod.ai_chat_message_part USING btree (tenant_id, organization_id, user_id, item_id, message_id, part_no, id);


--
-- Name: idx_ai_chat_message_turn_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_chat_message_turn_status ON sdkwork_ai_prod.ai_chat_message USING btree (tenant_id, organization_id, user_id, conversation_id, turn_id, role, direction, status, message_no, id);


--
-- Name: idx_ai_chat_turn_conversation_created; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_chat_turn_conversation_created ON sdkwork_ai_prod.ai_chat_turn USING btree (tenant_id, organization_id, user_id, conversation_id, created_at, id);


--
-- Name: idx_ai_chat_turn_conversation_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_chat_turn_conversation_status ON sdkwork_ai_prod.ai_chat_turn USING btree (tenant_id, organization_id, user_id, conversation_id, status, updated_at, id);


--
-- Name: idx_ai_collection_category_parent; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_collection_category_parent ON sdkwork_ai_prod.ai_collection_category USING btree (parent_id);


--
-- Name: idx_ai_collection_category_scope_kind; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_collection_category_scope_kind ON sdkwork_ai_prod.ai_collection_category USING btree (tenant_id, organization_id, collection_kind, sort_order, id);


--
-- Name: idx_ai_collection_item_order; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_collection_item_order ON sdkwork_ai_prod.ai_collection_item USING btree (collection_id, sort_order, id);


--
-- Name: idx_ai_collection_release_published; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_collection_release_published ON sdkwork_ai_prod.ai_collection_release USING btree (collection_id, published_at, id);


--
-- Name: idx_ai_collection_scope_category; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_collection_scope_category ON sdkwork_ai_prod.ai_collection USING btree (tenant_id, organization_id, category_id, sort_order, id);


--
-- Name: idx_ai_collection_scope_featured; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_collection_scope_featured ON sdkwork_ai_prod.ai_collection USING btree (tenant_id, organization_id, featured, sort_order, id);


--
-- Name: idx_ai_collection_scope_kind_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_collection_scope_kind_status ON sdkwork_ai_prod.ai_collection USING btree (tenant_id, organization_id, collection_kind, publish_status, updated_at, id);


--
-- Name: idx_ai_config_change_event_pending; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_config_change_event_pending ON sdkwork_ai_prod.ai_config_change_event USING btree (tenant_id, organization_id, event_status, created_at, id);


--
-- Name: idx_ai_config_change_event_retention; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_config_change_event_retention ON sdkwork_ai_prod.ai_config_change_event USING btree (retention_until, id);


--
-- Name: idx_ai_config_change_event_scope_version; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_config_change_event_scope_version ON sdkwork_ai_prod.ai_config_change_event USING btree (tenant_id, organization_id, config_scope, config_version, id);


--
-- Name: idx_ai_config_version_scope_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_config_version_scope_status ON sdkwork_ai_prod.ai_config_version USING btree (config_scope, status, deleted_at, id);


--
-- Name: idx_ai_config_version_scope_updated; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_config_version_scope_updated ON sdkwork_ai_prod.ai_config_version USING btree (tenant_id, organization_id, config_scope, updated_at, id);


--
-- Name: idx_ai_metering_async_task_due; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_async_task_due ON sdkwork_ai_prod.ai_metering_async_task USING btree (next_poll_at, id) WHERE ((task_status)::text = ANY ((ARRAY['pending'::character varying, 'running'::character varying])::text[]));


--
-- Name: idx_ai_metering_async_task_tenant_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_async_task_tenant_status ON sdkwork_ai_prod.ai_metering_async_task USING btree (tenant_id, organization_id, task_status, next_poll_at, id);


--
-- Name: idx_ai_metering_request_trace_api_key_started; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_request_trace_api_key_started ON sdkwork_ai_prod.ai_metering_request_trace USING btree (tenant_id, organization_id, api_key_id, started_at, id);


--
-- Name: idx_ai_metering_request_trace_attribution_order; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_request_trace_attribution_order ON sdkwork_ai_prod.ai_metering_request_trace USING btree (tenant_id, enterprise_order_id, started_at, id) WHERE (enterprise_order_id IS NOT NULL);


--
-- Name: idx_ai_metering_request_trace_attribution_seat; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_request_trace_attribution_seat ON sdkwork_ai_prod.ai_metering_request_trace USING btree (tenant_id, seat_id, started_at, id) WHERE (seat_id IS NOT NULL);


--
-- Name: idx_ai_metering_request_trace_attribution_user; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_request_trace_attribution_user ON sdkwork_ai_prod.ai_metering_request_trace USING btree (tenant_id, authorization_organization_id, user_id, started_at, id);


--
-- Name: idx_ai_metering_request_trace_authorization_started; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_request_trace_authorization_started ON sdkwork_ai_prod.ai_metering_request_trace USING btree (tenant_id, authorization_organization_id, status, started_at DESC, id DESC);


--
-- Name: idx_ai_metering_request_trace_billing_started; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_request_trace_billing_started ON sdkwork_ai_prod.ai_metering_request_trace USING btree (tenant_id, billing_organization_id, status, started_at DESC, id DESC) WHERE (billing_organization_id IS NOT NULL);


--
-- Name: idx_ai_metering_request_trace_commerce_order; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_request_trace_commerce_order ON sdkwork_ai_prod.ai_metering_request_trace USING btree (tenant_id, commerce_order_id, started_at, id);


--
-- Name: idx_ai_metering_request_trace_detail_scope; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_request_trace_detail_scope ON sdkwork_ai_prod.ai_metering_request_trace_detail USING btree (tenant_id, organization_id, request_trace_id);


--
-- Name: idx_ai_metering_request_trace_membership_seat; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_request_trace_membership_seat ON sdkwork_ai_prod.ai_metering_request_trace USING btree (tenant_id, membership_seat_assignment_id, started_at, id) WHERE (membership_seat_assignment_id IS NOT NULL);


--
-- Name: idx_ai_metering_request_trace_model_started; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_request_trace_model_started ON sdkwork_ai_prod.ai_metering_request_trace USING btree (tenant_id, organization_id, requested_model, started_at, id);


--
-- Name: idx_ai_metering_request_trace_order_status_started; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_request_trace_order_status_started ON sdkwork_ai_prod.ai_metering_request_trace USING btree (tenant_id, enterprise_order_id, status, started_at DESC, id DESC) WHERE (enterprise_order_id IS NOT NULL);


--
-- Name: idx_ai_metering_request_trace_org_status_started; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_request_trace_org_status_started ON sdkwork_ai_prod.ai_metering_request_trace USING btree (tenant_id, organization_id, status, started_at DESC, id DESC);


--
-- Name: idx_ai_metering_request_trace_payment; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_request_trace_payment ON sdkwork_ai_prod.ai_metering_request_trace USING btree (tenant_id, commerce_payment_id, started_at, id);


--
-- Name: idx_ai_metering_request_trace_request_status_started; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_request_trace_request_status_started ON sdkwork_ai_prod.ai_metering_request_trace USING btree (tenant_id, organization_id, request_id, status, started_at DESC, id DESC);


--
-- Name: idx_ai_metering_request_trace_retention; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_request_trace_retention ON sdkwork_ai_prod.ai_metering_request_trace USING btree (retention_until, id);


--
-- Name: idx_ai_metering_request_trace_subscription; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_request_trace_subscription ON sdkwork_ai_prod.ai_metering_request_trace USING btree (tenant_id, commerce_subscription_id, started_at, id);


--
-- Name: idx_ai_metering_request_trace_tenant_status_started; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_request_trace_tenant_status_started ON sdkwork_ai_prod.ai_metering_request_trace USING btree (tenant_id, organization_id, status, started_at, id);


--
-- Name: idx_ai_metering_request_trace_tenant_trace; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_request_trace_tenant_trace ON sdkwork_ai_prod.ai_metering_request_trace USING btree (tenant_id, organization_id, trace_id);


--
-- Name: idx_ai_metering_request_trace_user_status_started; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_request_trace_user_status_started ON sdkwork_ai_prod.ai_metering_request_trace USING btree (tenant_id, organization_id, user_id, status, started_at, id);


--
-- Name: idx_ai_metering_request_trace_wallet; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_request_trace_wallet ON sdkwork_ai_prod.ai_metering_request_trace USING btree (tenant_id, billing_wallet_id, started_at, id);


--
-- Name: idx_ai_metering_usage_api_key_occurred; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_api_key_occurred ON sdkwork_ai_prod.ai_metering_usage USING btree (tenant_id, organization_id, api_key_id, occurred_at, id);


--
-- Name: idx_ai_metering_usage_attribution_order; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_attribution_order ON sdkwork_ai_prod.ai_metering_usage USING btree (tenant_id, enterprise_order_id, occurred_at, id) WHERE (enterprise_order_id IS NOT NULL);


--
-- Name: idx_ai_metering_usage_attribution_seat; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_attribution_seat ON sdkwork_ai_prod.ai_metering_usage USING btree (tenant_id, seat_id, occurred_at, id) WHERE (seat_id IS NOT NULL);


--
-- Name: idx_ai_metering_usage_attribution_user; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_attribution_user ON sdkwork_ai_prod.ai_metering_usage USING btree (tenant_id, authorization_organization_id, user_id, occurred_at, id);


--
-- Name: idx_ai_metering_usage_billable_org_occurred; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_billable_org_occurred ON sdkwork_ai_prod.ai_metering_usage USING btree (tenant_id, organization_id, occurred_at, id) WHERE (status = 1);


--
-- Name: idx_ai_metering_usage_commerce_order; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_commerce_order ON sdkwork_ai_prod.ai_metering_usage USING btree (tenant_id, commerce_order_id, occurred_at, id);


--
-- Name: idx_ai_metering_usage_commerce_subscription; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_commerce_subscription ON sdkwork_ai_prod.ai_metering_usage USING btree (tenant_id, commerce_subscription_id, occurred_at, id);


--
-- Name: idx_ai_metering_usage_detail_scope; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_detail_scope ON sdkwork_ai_prod.ai_metering_usage_detail USING btree (tenant_id, organization_id, usage_id);


--
-- Name: idx_ai_metering_usage_effective_request; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_effective_request ON sdkwork_ai_prod.ai_metering_usage USING btree (tenant_id, organization_id, COALESCE(NULLIF((request_id)::text, ''::text), (id)::text));


--
-- Name: idx_ai_metering_usage_ledger_link_entry; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_ledger_link_entry ON sdkwork_ai_prod.ai_metering_usage_ledger_link USING btree (tenant_id, ledger_entry_id, usage_id);


--
-- Name: idx_ai_metering_usage_ledger_link_request; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_ledger_link_request ON sdkwork_ai_prod.ai_metering_usage_ledger_link USING btree (tenant_id, organization_id, request_id, relation_type);


--
-- Name: idx_ai_metering_usage_ledger_link_settlement; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_ledger_link_settlement ON sdkwork_ai_prod.ai_metering_usage_ledger_link USING btree (tenant_id, organization_id, settlement_id, usage_id);


--
-- Name: idx_ai_metering_usage_ledger_link_usage; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_ledger_link_usage ON sdkwork_ai_prod.ai_metering_usage_ledger_link USING btree (tenant_id, organization_id, usage_id, relation_type);


--
-- Name: idx_ai_metering_usage_membership_seat; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_membership_seat ON sdkwork_ai_prod.ai_metering_usage USING btree (tenant_id, membership_seat_assignment_id, occurred_at, id) WHERE (membership_seat_assignment_id IS NOT NULL);


--
-- Name: idx_ai_metering_usage_meter_occurred; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_meter_occurred ON sdkwork_ai_prod.ai_metering_usage USING btree (tenant_id, organization_id, billing_meter_code, occurred_at, id);


--
-- Name: idx_ai_metering_usage_model_occurred; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_model_occurred ON sdkwork_ai_prod.ai_metering_usage USING btree (tenant_id, organization_id, catalog_key, occurred_at, id);


--
-- Name: idx_ai_metering_usage_payment; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_payment ON sdkwork_ai_prod.ai_metering_usage USING btree (tenant_id, commerce_payment_id, occurred_at, id);


--
-- Name: idx_ai_metering_usage_pricing_plan_occurred; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_pricing_plan_occurred ON sdkwork_ai_prod.ai_metering_usage USING btree (tenant_id, organization_id, pricing_plan_id, occurred_at, id);


--
-- Name: idx_ai_metering_usage_retention; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_retention ON sdkwork_ai_prod.ai_metering_usage USING btree (retention_until, id);


--
-- Name: idx_ai_metering_usage_settlement_claim; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_settlement_claim ON sdkwork_ai_prod.ai_metering_usage USING btree (settlement_status, occurred_at, id);


--
-- Name: idx_ai_metering_usage_settlement_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_settlement_status ON sdkwork_ai_prod.ai_metering_usage USING btree (tenant_id, organization_id, settlement_status, occurred_at, id);


--
-- Name: idx_ai_metering_usage_tenant_occurred; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_tenant_occurred ON sdkwork_ai_prod.ai_metering_usage USING btree (tenant_id, occurred_at, id);


--
-- Name: idx_ai_metering_usage_tenant_owner_occurred; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_tenant_owner_occurred ON sdkwork_ai_prod.ai_metering_usage USING btree (tenant_id, organization_id, owner_type, owner_id, occurred_at, id);


--
-- Name: idx_ai_metering_usage_user_occurred; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_user_occurred ON sdkwork_ai_prod.ai_metering_usage USING btree (tenant_id, organization_id, user_id, occurred_at, id);


--
-- Name: idx_ai_metering_usage_wallet; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_metering_usage_wallet ON sdkwork_ai_prod.ai_metering_usage USING btree (tenant_id, billing_wallet_id, occurred_at, id);


--
-- Name: idx_ai_model_access_policy_scope_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_model_access_policy_scope_status ON sdkwork_ai_prod.ai_model_access_policy USING btree (tenant_id, organization_id, scope_type, scope_id, status, priority, id);


--
-- Name: idx_ai_model_mapping_rule_binding_account_group_lookup; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_model_mapping_rule_binding_account_group_lookup ON sdkwork_ai_prod.ai_model_mapping_rule_binding USING btree (tenant_id, organization_id, binding_type, binding_code, status, enabled, id);


--
-- Name: idx_ai_model_mapping_rule_binding_global_lookup; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_model_mapping_rule_binding_global_lookup ON sdkwork_ai_prod.ai_model_mapping_rule_binding USING btree (tenant_id, organization_id, binding_type, status, enabled, id);


--
-- Name: idx_ai_model_mapping_rule_binding_rule_lookup; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_model_mapping_rule_binding_rule_lookup ON sdkwork_ai_prod.ai_model_mapping_rule_binding USING btree (tenant_id, organization_id, rule_id, status, enabled, sort_order, id);


--
-- Name: idx_ai_model_mapping_rule_binding_target_lookup; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_model_mapping_rule_binding_target_lookup ON sdkwork_ai_prod.ai_model_mapping_rule_binding USING btree (tenant_id, organization_id, binding_type, binding_id, binding_code, status, enabled, id);


--
-- Name: idx_ai_model_mapping_rule_binding_vendor_lookup; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_model_mapping_rule_binding_vendor_lookup ON sdkwork_ai_prod.ai_model_mapping_rule_binding USING btree (tenant_id, organization_id, binding_type, binding_code, status, enabled, id);


--
-- Name: idx_ai_model_mapping_rule_enabled; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_model_mapping_rule_enabled ON sdkwork_ai_prod.ai_model_mapping_rule USING btree (tenant_id, organization_id, status, enabled, id);


--
-- Name: idx_ai_model_mapping_rule_item_rule_lookup; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_model_mapping_rule_item_rule_lookup ON sdkwork_ai_prod.ai_model_mapping_rule_item USING btree (tenant_id, organization_id, rule_id, status, enabled, sort_order, id);


--
-- Name: idx_ai_model_mapping_rule_item_source_lookup; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_model_mapping_rule_item_source_lookup ON sdkwork_ai_prod.ai_model_mapping_rule_item USING btree (tenant_id, organization_id, source_model, status, enabled, id);


--
-- Name: idx_ai_model_mapping_rule_item_target_lookup; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_model_mapping_rule_item_target_lookup ON sdkwork_ai_prod.ai_model_mapping_rule_item USING btree (tenant_id, organization_id, target_catalog_key, target_model, status, id);


--
-- Name: idx_ai_model_mapping_rule_source_vendor; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_model_mapping_rule_source_vendor ON sdkwork_ai_prod.ai_model_mapping_rule USING btree (tenant_id, organization_id, status, enabled, source_vendor_code, id);


--
-- Name: idx_ai_model_mapping_rule_target_vendor; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_model_mapping_rule_target_vendor ON sdkwork_ai_prod.ai_model_mapping_rule USING btree (tenant_id, organization_id, status, enabled, target_vendor_code, id);


--
-- Name: idx_ai_quota_policy_model_account_group; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_quota_policy_model_account_group ON sdkwork_ai_prod.ai_quota_policy USING btree (tenant_id, organization_id, model, account_group_id, status);


--
-- Name: idx_ai_quota_policy_subject_ref; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_quota_policy_subject_ref ON sdkwork_ai_prod.ai_quota_policy USING btree (tenant_id, organization_id, subject_type, subject_ref_hash, status);


--
-- Name: idx_ai_resource_binding_resource_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_resource_binding_resource_status ON sdkwork_ai_prod.ai_resource_binding USING btree (tenant_id, organization_id, resource_code, status, id);


--
-- Name: idx_ai_resource_binding_scope_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_resource_binding_scope_status ON sdkwork_ai_prod.ai_resource_binding USING btree (tenant_id, organization_id, binding_scope, status, priority, id);


--
-- Name: idx_ai_routing_decision_log_retention; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_routing_decision_log_retention ON sdkwork_ai_prod.ai_routing_decision_log USING btree (retention_until, id);


--
-- Name: idx_ai_routing_decision_tenant_model_created; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_routing_decision_tenant_model_created ON sdkwork_ai_prod.ai_routing_decision_log USING btree (tenant_id, organization_id, requested_model, created_at, id);


--
-- Name: idx_ai_runtime_artifact_invocation_created; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_runtime_artifact_invocation_created ON sdkwork_ai_prod.ai_runtime_artifact USING btree (tenant_id, organization_id, user_id, runtime_invocation_id, created_at, id);


--
-- Name: idx_ai_runtime_artifact_user_created; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_runtime_artifact_user_created ON sdkwork_ai_prod.ai_runtime_artifact USING btree (tenant_id, organization_id, user_id, created_at, id);


--
-- Name: idx_ai_runtime_invocation_chat_created; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_runtime_invocation_chat_created ON sdkwork_ai_prod.ai_runtime_invocation USING btree (tenant_id, organization_id, user_id, conversation_id, chat_turn_id, created_at, id);


--
-- Name: idx_ai_runtime_invocation_detail_scope; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_runtime_invocation_detail_scope ON sdkwork_ai_prod.ai_runtime_invocation_detail USING btree (tenant_id, organization_id, user_id, invocation_id);


--
-- Name: idx_ai_runtime_invocation_event_invocation_created; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_runtime_invocation_event_invocation_created ON sdkwork_ai_prod.ai_runtime_invocation_event USING btree (tenant_id, organization_id, user_id, invocation_id, created_at, id);


--
-- Name: idx_ai_runtime_invocation_runtime_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_runtime_invocation_runtime_status ON sdkwork_ai_prod.ai_runtime_invocation USING btree (tenant_id, organization_id, user_id, runtime, status, created_at, id);


--
-- Name: idx_ai_runtime_invocation_user_created; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_runtime_invocation_user_created ON sdkwork_ai_prod.ai_runtime_invocation USING btree (tenant_id, organization_id, user_id, created_at, id);


--
-- Name: idx_ai_runtime_usage_link_invocation; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_runtime_usage_link_invocation ON sdkwork_ai_prod.ai_runtime_usage_link USING btree (tenant_id, organization_id, user_id, runtime_invocation_id, occurred_at, id);


--
-- Name: idx_ai_runtime_usage_link_message; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_runtime_usage_link_message ON sdkwork_ai_prod.ai_runtime_usage_link USING btree (tenant_id, organization_id, user_id, message_id, occurred_at, id);


--
-- Name: idx_ai_runtime_usage_link_usage_fact; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_runtime_usage_link_usage_fact ON sdkwork_ai_prod.ai_runtime_usage_link USING btree (tenant_id, organization_id, user_id, usage_fact_id, id);


--
-- Name: idx_ai_upstream_account_credential_account; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_account_credential_account ON sdkwork_ai_prod.ai_upstream_account_credential USING btree (tenant_id, organization_id, account_id, status, is_active, priority, id);


--
-- Name: idx_ai_upstream_account_group_member_account; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_account_group_member_account ON sdkwork_ai_prod.ai_upstream_account_group_member USING btree (tenant_id, organization_id, account_id, status, id);


--
-- Name: idx_ai_upstream_account_group_member_active_account; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_account_group_member_active_account ON sdkwork_ai_prod.ai_upstream_account_group_member USING btree (tenant_id, organization_id, account_id, account_group_id) WHERE (deleted_at IS NULL);


--
-- Name: idx_ai_upstream_account_group_member_active_group; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_account_group_member_active_group ON sdkwork_ai_prod.ai_upstream_account_group_member USING btree (tenant_id, organization_id, account_group_id, priority, routing_weight DESC, id) WHERE ((deleted_at IS NULL) AND (status = 1) AND enabled);


--
-- Name: idx_ai_upstream_account_group_member_group; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_account_group_member_group ON sdkwork_ai_prod.ai_upstream_account_group_member USING btree (tenant_id, organization_id, account_group_id, status, priority, routing_weight, id);


--
-- Name: idx_ai_upstream_account_group_member_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_account_group_member_status ON sdkwork_ai_prod.ai_upstream_account_group_member USING btree (tenant_id, organization_id, status, account_group_id, priority, id);


--
-- Name: idx_ai_upstream_account_group_metric_tenant_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_account_group_metric_tenant_status ON sdkwork_ai_prod.ai_upstream_account_group_metric_snapshot USING btree (tenant_id, organization_id, status, snapshot_at, id);


--
-- Name: idx_ai_upstream_account_group_pricing; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_account_group_pricing ON sdkwork_ai_prod.ai_upstream_account_group USING btree (tenant_id, organization_id, pricing_plan_id, status, updated_at, id);


--
-- Name: idx_ai_upstream_account_group_supported_vendors; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_account_group_supported_vendors ON sdkwork_ai_prod.ai_upstream_account_group USING btree (supported_vendors);


--
-- Name: idx_ai_upstream_account_group_tags; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_account_group_tags ON sdkwork_ai_prod.ai_upstream_account_group USING btree (tags);


--
-- Name: idx_ai_upstream_account_group_tenant_status_updated; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_account_group_tenant_status_updated ON sdkwork_ai_prod.ai_upstream_account_group USING btree (tenant_id, organization_id, status, updated_at, id);


--
-- Name: idx_ai_upstream_account_group_vendor; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_account_group_vendor ON sdkwork_ai_prod.ai_upstream_account_group USING btree (tenant_id, organization_id, vendor_code, status, id);


--
-- Name: idx_ai_upstream_account_health_state_health; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_account_health_state_health ON sdkwork_ai_prod.ai_upstream_account_health_state USING btree (tenant_id, organization_id, health_status, updated_at, account_id);


--
-- Name: idx_ai_upstream_account_mock_enabled; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_account_mock_enabled ON sdkwork_ai_prod.ai_upstream_account USING btree (tenant_id, organization_id) WHERE (mock_enabled AND (deleted_at IS NULL));


--
-- Name: idx_ai_upstream_account_preferred_endpoint; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_account_preferred_endpoint ON sdkwork_ai_prod.ai_upstream_account USING btree (tenant_id, organization_id, preferred_endpoint_id, status, id);


--
-- Name: idx_ai_upstream_account_supplier_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_account_supplier_status ON sdkwork_ai_prod.ai_upstream_account USING btree (tenant_id, organization_id, supplier_id, status, id);


--
-- Name: idx_ai_upstream_object_route_account; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_object_route_account ON sdkwork_ai_prod.ai_upstream_object_route USING btree (tenant_id, organization_id, account_group_id, account_id, status, id);


--
-- Name: idx_ai_upstream_object_route_expiry; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_object_route_expiry ON sdkwork_ai_prod.ai_upstream_object_route USING btree (tenant_id, organization_id, expires_at, status, id);


--
-- Name: idx_ai_upstream_object_route_fast; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_object_route_fast ON sdkwork_ai_prod.ai_upstream_object_route USING btree (tenant_id, organization_id, object_key_hash, status, id);


--
-- Name: idx_ai_upstream_object_route_parent; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_object_route_parent ON sdkwork_ai_prod.ai_upstream_object_route USING btree (tenant_id, organization_id, parent_object_type, parent_object_id, status, id);


--
-- Name: idx_ai_upstream_supplier_adapter_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_supplier_adapter_status ON sdkwork_ai_prod.ai_upstream_supplier USING btree (tenant_id, organization_id, adapter_code, protocol_code, status, id);


--
-- Name: idx_ai_upstream_supplier_auth_method_supplier_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_supplier_auth_method_supplier_status ON sdkwork_ai_prod.ai_upstream_supplier_auth_method USING btree (tenant_id, organization_id, supplier_id, status, priority, id);


--
-- Name: idx_ai_upstream_supplier_auth_method_type_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_supplier_auth_method_type_status ON sdkwork_ai_prod.ai_upstream_supplier_auth_method USING btree (tenant_id, organization_id, auth_type, status, id);


--
-- Name: idx_ai_upstream_supplier_endpoint_health_state_health; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_supplier_endpoint_health_state_health ON sdkwork_ai_prod.ai_upstream_supplier_endpoint_health_state USING btree (tenant_id, organization_id, health_status, updated_at, endpoint_id);


--
-- Name: idx_ai_upstream_supplier_endpoint_supplier_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_supplier_endpoint_supplier_status ON sdkwork_ai_prod.ai_upstream_supplier_endpoint USING btree (tenant_id, organization_id, supplier_id, status, priority, routing_weight, id);


--
-- Name: idx_ai_upstream_supplier_status_sort; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_supplier_status_sort ON sdkwork_ai_prod.ai_upstream_supplier USING btree (tenant_id, organization_id, status, sort_order, id);


--
-- Name: idx_ai_upstream_supplier_supported_vendors; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_ai_upstream_supplier_supported_vendors ON sdkwork_ai_prod.ai_upstream_supplier USING gin (supported_vendor_codes);


--
-- Name: idx_dc_audit_log_retention; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_dc_audit_log_retention ON sdkwork_ai_prod.dc_audit_log USING btree (retention_until, id);


--
-- Name: idx_dc_audit_log_scope_created; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_dc_audit_log_scope_created ON sdkwork_ai_prod.dc_audit_log USING btree (tenant_id, organization_id, created_at, id);


--
-- Name: idx_dc_data_source_credential_source; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_dc_data_source_credential_source ON sdkwork_ai_prod.dc_data_source_credential USING btree (tenant_id, organization_id, data_source_id, created_at);


--
-- Name: idx_dc_data_source_scope_health; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_dc_data_source_scope_health ON sdkwork_ai_prod.dc_data_source USING btree (tenant_id, organization_id, health, id);


--
-- Name: idx_dc_data_source_test_log_retention; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_dc_data_source_test_log_retention ON sdkwork_ai_prod.dc_data_source_test_log USING btree (retention_until, id);


--
-- Name: idx_dc_data_source_test_log_source; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_dc_data_source_test_log_source ON sdkwork_ai_prod.dc_data_source_test_log USING btree (tenant_id, organization_id, data_source_id, created_at, id);


--
-- Name: idx_dc_dataset_field_dataset; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_dc_dataset_field_dataset ON sdkwork_ai_prod.dc_dataset_field USING btree (tenant_id, organization_id, dataset_id, ordinal);


--
-- Name: idx_dc_dataset_scope_state; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_dc_dataset_scope_state ON sdkwork_ai_prod.dc_dataset USING btree (tenant_id, organization_id, lifecycle_state, updated_at, id);


--
-- Name: idx_dc_export_job_scope_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_dc_export_job_scope_status ON sdkwork_ai_prod.dc_export_job USING btree (tenant_id, organization_id, export_status, created_at, id);


--
-- Name: idx_dc_table_column_table; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_dc_table_column_table ON sdkwork_ai_prod.dc_table_column USING btree (tenant_id, organization_id, table_id, ordinal);


--
-- Name: idx_dc_table_scope_kind; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_dc_table_scope_kind ON sdkwork_ai_prod.dc_table USING btree (tenant_id, organization_id, table_kind, updated_at, id);


--
-- Name: idx_dc_workspace_scope_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_dc_workspace_scope_status ON sdkwork_ai_prod.dc_workspace USING btree (tenant_id, organization_id, status, id);


--
-- Name: idx_iam_user_preference_user_updated; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_iam_user_preference_user_updated ON sdkwork_ai_prod.iam_user_preference USING btree (tenant_id, organization_id, user_id, updated_at, id);


--
-- Name: idx_integration_webhook_endpoint_scope_code; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX idx_integration_webhook_endpoint_scope_code ON sdkwork_ai_prod.integration_webhook_endpoint USING btree (tenant_id, organization_id, endpoint_code, id);


--
-- Name: ix_ai_user_account_group_route_group; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX ix_ai_user_account_group_route_group ON sdkwork_ai_prod.ai_user_account_group_route USING btree (account_group_id, id) WHERE (deleted_at IS NULL);


--
-- Name: ix_ai_user_account_group_route_user; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX ix_ai_user_account_group_route_user ON sdkwork_ai_prod.ai_user_account_group_route USING btree (tenant_id, organization_id, user_id, id) WHERE (deleted_at IS NULL);


--
-- Name: ix_storage_bucket_scope_scope; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX ix_storage_bucket_scope_scope ON sdkwork_ai_prod.storage_bucket USING btree (tenant_id, organization_id, logical_scope, bucket_name);


--
-- Name: ix_storage_default_bucket_scope_updated; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX ix_storage_default_bucket_scope_updated ON sdkwork_ai_prod.storage_default_bucket_policy USING btree (tenant_id, organization_id, status, updated_at);


--
-- Name: ix_storage_gc_job_scope_created; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX ix_storage_gc_job_scope_created ON sdkwork_ai_prod.storage_gc_job USING btree (tenant_id, organization_id, status, id);


--
-- Name: ix_storage_gc_job_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX ix_storage_gc_job_uuid ON sdkwork_ai_prod.storage_gc_job USING btree (uuid);


--
-- Name: ix_storage_generation_delivery_policy_scope_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX ix_storage_generation_delivery_policy_scope_status ON sdkwork_ai_prod.storage_generation_delivery_policy USING btree (tenant_id, organization_id, status, media_kind, id);


--
-- Name: ix_storage_provider_scope_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX ix_storage_provider_scope_status ON sdkwork_ai_prod.storage_provider USING btree (tenant_id, organization_id, status, supplier_code);


--
-- Name: ix_storage_quota_policy_scope_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX ix_storage_quota_policy_scope_status ON sdkwork_ai_prod.storage_quota_policy USING btree (tenant_id, organization_id, scope_type, status, id);


--
-- Name: ix_storage_reconciliation_run_scope_created; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX ix_storage_reconciliation_run_scope_created ON sdkwork_ai_prod.storage_reconciliation_run USING btree (tenant_id, organization_id, status, id);


--
-- Name: ix_storage_reconciliation_run_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX ix_storage_reconciliation_run_uuid ON sdkwork_ai_prod.storage_reconciliation_run USING btree (uuid);


--
-- Name: ix_storage_usage_counter_scope_id; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX ix_storage_usage_counter_scope_id ON sdkwork_ai_prod.storage_usage_counter USING btree (tenant_id, organization_id, scope_type, id);


--
-- Name: ix_storage_vendor_asset_ttl_scope_status; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE INDEX ix_storage_vendor_asset_ttl_scope_status ON sdkwork_ai_prod.storage_vendor_asset_ttl USING btree (tenant_id, organization_id, status, media_kind, id);


--
-- Name: uk_ai_account_group_tag_code; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_account_group_tag_code ON sdkwork_ai_prod.ai_account_group_tag USING btree (tenant_id, organization_id, tag_code) WHERE (deleted_at IS NULL);


--
-- Name: uk_ai_chat_context_snapshot_scope_id; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_chat_context_snapshot_scope_id ON sdkwork_ai_prod.ai_chat_context_snapshot USING btree (tenant_id, organization_id, user_id, id);


--
-- Name: uk_ai_chat_context_snapshot_scope_turn_no; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_chat_context_snapshot_scope_turn_no ON sdkwork_ai_prod.ai_chat_context_snapshot USING btree (tenant_id, organization_id, user_id, turn_id, snapshot_no);


--
-- Name: uk_ai_chat_context_snapshot_scope_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_chat_context_snapshot_scope_uuid ON sdkwork_ai_prod.ai_chat_context_snapshot USING btree (tenant_id, organization_id, user_id, uuid);


--
-- Name: uk_ai_chat_conversation_scope_code; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_chat_conversation_scope_code ON sdkwork_ai_prod.ai_chat_conversation USING btree (tenant_id, organization_id, user_id, conversation_code);


--
-- Name: uk_ai_chat_conversation_scope_id; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_chat_conversation_scope_id ON sdkwork_ai_prod.ai_chat_conversation USING btree (tenant_id, organization_id, user_id, id);


--
-- Name: uk_ai_chat_conversation_scope_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_chat_conversation_scope_uuid ON sdkwork_ai_prod.ai_chat_conversation USING btree (tenant_id, organization_id, user_id, uuid);


--
-- Name: uk_ai_chat_item_scope_conversation_sequence; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_chat_item_scope_conversation_sequence ON sdkwork_ai_prod.ai_chat_item USING btree (tenant_id, organization_id, user_id, conversation_id, sequence_no);


--
-- Name: uk_ai_chat_item_scope_id; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_chat_item_scope_id ON sdkwork_ai_prod.ai_chat_item USING btree (tenant_id, organization_id, user_id, id);


--
-- Name: uk_ai_chat_item_scope_turn_id; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_chat_item_scope_turn_id ON sdkwork_ai_prod.ai_chat_item USING btree (tenant_id, organization_id, user_id, conversation_id, turn_id, id);


--
-- Name: uk_ai_chat_item_scope_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_chat_item_scope_uuid ON sdkwork_ai_prod.ai_chat_item USING btree (tenant_id, organization_id, user_id, uuid);


--
-- Name: uk_ai_chat_message_part_scope_id; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_chat_message_part_scope_id ON sdkwork_ai_prod.ai_chat_message_part USING btree (tenant_id, organization_id, user_id, id);


--
-- Name: uk_ai_chat_message_part_scope_message_no; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_chat_message_part_scope_message_no ON sdkwork_ai_prod.ai_chat_message_part USING btree (tenant_id, organization_id, user_id, message_id, part_no);


--
-- Name: uk_ai_chat_message_part_scope_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_chat_message_part_scope_uuid ON sdkwork_ai_prod.ai_chat_message_part USING btree (tenant_id, organization_id, user_id, uuid);


--
-- Name: uk_ai_chat_message_scope_conversation_no; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_chat_message_scope_conversation_no ON sdkwork_ai_prod.ai_chat_message USING btree (tenant_id, organization_id, user_id, conversation_id, message_no);


--
-- Name: uk_ai_chat_message_scope_id; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_chat_message_scope_id ON sdkwork_ai_prod.ai_chat_message USING btree (tenant_id, organization_id, user_id, id);


--
-- Name: uk_ai_chat_message_scope_item_id; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_chat_message_scope_item_id ON sdkwork_ai_prod.ai_chat_message USING btree (tenant_id, organization_id, user_id, item_id, id);


--
-- Name: uk_ai_chat_message_scope_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_chat_message_scope_uuid ON sdkwork_ai_prod.ai_chat_message USING btree (tenant_id, organization_id, user_id, uuid);


--
-- Name: uk_ai_chat_turn_scope_conversation_id; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_chat_turn_scope_conversation_id ON sdkwork_ai_prod.ai_chat_turn USING btree (tenant_id, organization_id, user_id, conversation_id, id);


--
-- Name: uk_ai_chat_turn_scope_conversation_no; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_chat_turn_scope_conversation_no ON sdkwork_ai_prod.ai_chat_turn USING btree (tenant_id, organization_id, user_id, conversation_id, turn_no);


--
-- Name: uk_ai_chat_turn_scope_id; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_chat_turn_scope_id ON sdkwork_ai_prod.ai_chat_turn USING btree (tenant_id, organization_id, user_id, id);


--
-- Name: uk_ai_chat_turn_scope_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_chat_turn_scope_uuid ON sdkwork_ai_prod.ai_chat_turn USING btree (tenant_id, organization_id, user_id, uuid);


--
-- Name: uk_ai_collection_category_scope_code; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_collection_category_scope_code ON sdkwork_ai_prod.ai_collection_category USING btree (tenant_id, organization_id, collection_kind, category_code);


--
-- Name: uk_ai_collection_item_capability; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_collection_item_capability ON sdkwork_ai_prod.ai_collection_item USING btree (collection_id, capability_type, capability_key);


--
-- Name: uk_ai_collection_release_order; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_collection_release_order ON sdkwork_ai_prod.ai_collection_release USING btree (collection_id, release_no);


--
-- Name: uk_ai_collection_scope_key; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_collection_scope_key ON sdkwork_ai_prod.ai_collection USING btree (tenant_id, organization_id, collection_key);


--
-- Name: uk_ai_config_change_event_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_config_change_event_uuid ON sdkwork_ai_prod.ai_config_change_event USING btree (uuid);


--
-- Name: uk_ai_config_version_scope; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_config_version_scope ON sdkwork_ai_prod.ai_config_version USING btree (tenant_id, organization_id, config_scope);


--
-- Name: uk_ai_config_version_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_config_version_uuid ON sdkwork_ai_prod.ai_config_version USING btree (uuid);


--
-- Name: uk_ai_metering_async_task_billing_request; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_metering_async_task_billing_request ON sdkwork_ai_prod.ai_metering_async_task USING btree (tenant_id, organization_id, billing_request_id) WHERE (deleted_at IS NULL);


--
-- Name: uk_ai_metering_async_task_upstream; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_metering_async_task_upstream ON sdkwork_ai_prod.ai_metering_async_task USING btree (tenant_id, organization_id, task_kind, upstream_id) WHERE (deleted_at IS NULL);


--
-- Name: uk_ai_metering_async_task_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_metering_async_task_uuid ON sdkwork_ai_prod.ai_metering_async_task USING btree (uuid) WHERE (deleted_at IS NULL);


--
-- Name: uk_ai_metering_request_trace_request_attempt; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_metering_request_trace_request_attempt ON sdkwork_ai_prod.ai_metering_request_trace USING btree (tenant_id, organization_id, request_id, attempt_no);


--
-- Name: uk_ai_metering_usage_idempotency; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_metering_usage_idempotency ON sdkwork_ai_prod.ai_metering_usage USING btree (tenant_id, organization_id, idempotency_key);


--
-- Name: uk_ai_metering_usage_ledger_link_scope; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_metering_usage_ledger_link_scope ON sdkwork_ai_prod.ai_metering_usage_ledger_link USING btree (tenant_id, organization_id, usage_id, ledger_entry_id, relation_type);


--
-- Name: uk_ai_metering_usage_ledger_link_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_metering_usage_ledger_link_uuid ON sdkwork_ai_prod.ai_metering_usage_ledger_link USING btree (uuid);


--
-- Name: uk_ai_metering_usage_request; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_metering_usage_request ON sdkwork_ai_prod.ai_metering_usage USING btree (tenant_id, organization_id, request_id, usage_type);


--
-- Name: uk_ai_metering_usage_scope_id; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_metering_usage_scope_id ON sdkwork_ai_prod.ai_metering_usage USING btree (tenant_id, organization_id, id);


--
-- Name: uk_ai_model_access_policy_scope_rule; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_model_access_policy_scope_rule ON sdkwork_ai_prod.ai_model_access_policy USING btree (tenant_id, organization_id, scope_type, scope_id, effect, vendor_code, model_pattern) WHERE (deleted_at IS NULL);


--
-- Name: uk_ai_model_provider_setting_scope; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_model_provider_setting_scope ON sdkwork_ai_prod.ai_model_provider_setting USING btree (tenant_id, organization_id) WHERE (deleted_at IS NULL);


--
-- Name: uk_ai_model_access_policy_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_model_access_policy_uuid ON sdkwork_ai_prod.ai_model_access_policy USING btree (uuid) WHERE (deleted_at IS NULL);


--
-- Name: uk_ai_model_mapping_rule_binding_target; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_model_mapping_rule_binding_target ON sdkwork_ai_prod.ai_model_mapping_rule_binding USING btree (tenant_id, organization_id, rule_id, binding_type, binding_id, binding_code) WHERE (deleted_at IS NULL);


--
-- Name: uk_ai_model_mapping_rule_binding_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_model_mapping_rule_binding_uuid ON sdkwork_ai_prod.ai_model_mapping_rule_binding USING btree (uuid) WHERE (deleted_at IS NULL);


--
-- Name: uk_ai_model_mapping_rule_item_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_model_mapping_rule_item_uuid ON sdkwork_ai_prod.ai_model_mapping_rule_item USING btree (uuid) WHERE (deleted_at IS NULL);


--
-- Name: uk_ai_model_mapping_rule_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_model_mapping_rule_uuid ON sdkwork_ai_prod.ai_model_mapping_rule USING btree (uuid) WHERE (deleted_at IS NULL);


--
-- Name: uk_ai_quota_policy_tenant_subject; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_quota_policy_tenant_subject ON sdkwork_ai_prod.ai_quota_policy USING btree (tenant_id, organization_id, subject_type, subject_id, quota_period, quota_unit) WHERE (deleted_at IS NULL);


--
-- Name: uk_ai_resource_binding_scope_resource; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_resource_binding_scope_resource ON sdkwork_ai_prod.ai_resource_binding USING btree (tenant_id, organization_id, binding_scope, supplier_id, account_group_id, account_id, resource_id, resource_code, resource_group_code);


--
-- Name: uk_ai_resource_binding_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_resource_binding_uuid ON sdkwork_ai_prod.ai_resource_binding USING btree (uuid);


--
-- Name: uk_ai_routing_decision_log_request; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_routing_decision_log_request ON sdkwork_ai_prod.ai_routing_decision_log USING btree (tenant_id, organization_id, request_id);


--
-- Name: uk_ai_runtime_artifact_scope_id; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_runtime_artifact_scope_id ON sdkwork_ai_prod.ai_runtime_artifact USING btree (tenant_id, organization_id, user_id, id);


--
-- Name: uk_ai_runtime_artifact_scope_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_runtime_artifact_scope_uuid ON sdkwork_ai_prod.ai_runtime_artifact USING btree (tenant_id, organization_id, user_id, uuid);


--
-- Name: uk_ai_runtime_invocation_event_scope_id; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_runtime_invocation_event_scope_id ON sdkwork_ai_prod.ai_runtime_invocation_event USING btree (tenant_id, organization_id, user_id, id);


--
-- Name: uk_ai_runtime_invocation_event_scope_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_runtime_invocation_event_scope_uuid ON sdkwork_ai_prod.ai_runtime_invocation_event USING btree (tenant_id, organization_id, user_id, uuid);


--
-- Name: uk_ai_runtime_invocation_event_sequence; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_runtime_invocation_event_sequence ON sdkwork_ai_prod.ai_runtime_invocation_event USING btree (tenant_id, organization_id, user_id, invocation_id, event_no);


--
-- Name: uk_ai_runtime_invocation_scope_id; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_runtime_invocation_scope_id ON sdkwork_ai_prod.ai_runtime_invocation USING btree (tenant_id, organization_id, user_id, id);


--
-- Name: uk_ai_runtime_invocation_scope_sequence; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_runtime_invocation_scope_sequence ON sdkwork_ai_prod.ai_runtime_invocation USING btree (tenant_id, organization_id, user_id, conversation_id, chat_turn_id, agent_session_id, invocation_no);


--
-- Name: uk_ai_runtime_invocation_scope_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_runtime_invocation_scope_uuid ON sdkwork_ai_prod.ai_runtime_invocation USING btree (tenant_id, organization_id, user_id, uuid);


--
-- Name: uk_ai_runtime_usage_link_scope_id; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_runtime_usage_link_scope_id ON sdkwork_ai_prod.ai_runtime_usage_link USING btree (tenant_id, organization_id, user_id, id);


--
-- Name: uk_ai_runtime_usage_link_scope_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_runtime_usage_link_scope_uuid ON sdkwork_ai_prod.ai_runtime_usage_link USING btree (tenant_id, organization_id, user_id, uuid);


--
-- Name: uk_ai_upstream_account_credential_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_account_credential_uuid ON sdkwork_ai_prod.ai_upstream_account_credential USING btree (uuid);


--
-- Name: uk_ai_upstream_account_credential_version; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_account_credential_version ON sdkwork_ai_prod.ai_upstream_account_credential USING btree (tenant_id, organization_id, account_id, credential_version);


--
-- Name: uk_ai_upstream_account_group_default_per_modality; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_account_group_default_per_modality ON sdkwork_ai_prod.ai_upstream_account_group USING btree (tenant_id, organization_id, group_type) WHERE (is_default AND (deleted_at IS NULL));


--
-- Name: uk_ai_upstream_account_group_member; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_account_group_member ON sdkwork_ai_prod.ai_upstream_account_group_member USING btree (tenant_id, organization_id, account_group_id, account_id);


--
-- Name: uk_ai_upstream_account_group_member_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_account_group_member_uuid ON sdkwork_ai_prod.ai_upstream_account_group_member USING btree (uuid);


--
-- Name: uk_ai_upstream_account_group_metric_snapshot; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_account_group_metric_snapshot ON sdkwork_ai_prod.ai_upstream_account_group_metric_snapshot USING btree (tenant_id, organization_id, account_group_id, snapshot_at);


--
-- Name: uk_ai_upstream_account_group_metric_snapshot_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_account_group_metric_snapshot_uuid ON sdkwork_ai_prod.ai_upstream_account_group_metric_snapshot USING btree (uuid);


--
-- Name: uk_ai_upstream_account_group_scope_id; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_account_group_scope_id ON sdkwork_ai_prod.ai_upstream_account_group USING btree (tenant_id, organization_id, id);


--
-- Name: uk_ai_upstream_account_group_tenant_code; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_account_group_tenant_code ON sdkwork_ai_prod.ai_upstream_account_group USING btree (tenant_id, organization_id, group_code);


--
-- Name: uk_ai_upstream_account_group_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_account_group_uuid ON sdkwork_ai_prod.ai_upstream_account_group USING btree (uuid);


--
-- Name: uk_ai_upstream_account_health_state_scope; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_account_health_state_scope ON sdkwork_ai_prod.ai_upstream_account_health_state USING btree (tenant_id, organization_id, account_id);


--
-- Name: uk_ai_upstream_account_scope_auth_method; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_account_scope_auth_method ON sdkwork_ai_prod.ai_upstream_account USING btree (tenant_id, organization_id, id, auth_method_code);


--
-- Name: uk_ai_upstream_account_scope_id; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_account_scope_id ON sdkwork_ai_prod.ai_upstream_account USING btree (tenant_id, organization_id, id);


--
-- Name: uk_ai_upstream_account_tenant_code; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_account_tenant_code ON sdkwork_ai_prod.ai_upstream_account USING btree (tenant_id, organization_id, account_code);


--
-- Name: uk_ai_upstream_account_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_account_uuid ON sdkwork_ai_prod.ai_upstream_account USING btree (uuid);


--
-- Name: uk_ai_upstream_object_route_object; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_object_route_object ON sdkwork_ai_prod.ai_upstream_object_route USING btree (tenant_id, organization_id, object_type, object_id) WHERE (deleted_at IS NULL);


--
-- Name: uk_ai_upstream_object_route_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_object_route_uuid ON sdkwork_ai_prod.ai_upstream_object_route USING btree (uuid) WHERE (deleted_at IS NULL);


--
-- Name: uk_ai_upstream_supplier_auth_method_supplier_code; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_supplier_auth_method_supplier_code ON sdkwork_ai_prod.ai_upstream_supplier_auth_method USING btree (tenant_id, organization_id, supplier_id, auth_method_code);


--
-- Name: uk_ai_upstream_supplier_auth_method_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_supplier_auth_method_uuid ON sdkwork_ai_prod.ai_upstream_supplier_auth_method USING btree (uuid);


--
-- Name: uk_ai_upstream_supplier_endpoint_health_state_scope; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_supplier_endpoint_health_state_scope ON sdkwork_ai_prod.ai_upstream_supplier_endpoint_health_state USING btree (tenant_id, organization_id, endpoint_id);


--
-- Name: uk_ai_upstream_supplier_endpoint_scope_id; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_supplier_endpoint_scope_id ON sdkwork_ai_prod.ai_upstream_supplier_endpoint USING btree (tenant_id, organization_id, supplier_id, id);


--
-- Name: uk_ai_upstream_supplier_endpoint_tenant_code; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_supplier_endpoint_tenant_code ON sdkwork_ai_prod.ai_upstream_supplier_endpoint USING btree (tenant_id, organization_id, supplier_id, endpoint_code);


--
-- Name: uk_ai_upstream_supplier_endpoint_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_supplier_endpoint_uuid ON sdkwork_ai_prod.ai_upstream_supplier_endpoint USING btree (uuid);


--
-- Name: uk_ai_upstream_supplier_scope_id; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_supplier_scope_id ON sdkwork_ai_prod.ai_upstream_supplier USING btree (tenant_id, organization_id, id);


--
-- Name: uk_ai_upstream_supplier_scope_identity; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_supplier_scope_identity ON sdkwork_ai_prod.ai_upstream_supplier USING btree (tenant_id, organization_id, id, supplier_code);


--
-- Name: uk_ai_upstream_supplier_tenant_code; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_supplier_tenant_code ON sdkwork_ai_prod.ai_upstream_supplier USING btree (tenant_id, organization_id, supplier_code);


--
-- Name: uk_ai_upstream_supplier_uuid; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_upstream_supplier_uuid ON sdkwork_ai_prod.ai_upstream_supplier USING btree (uuid);


--
-- Name: uk_ai_user_account_group_route_scope_group; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_ai_user_account_group_route_scope_group ON sdkwork_ai_prod.ai_user_account_group_route USING btree (tenant_id, organization_id, user_id, scope_type, modality, vendor_code, model, account_group_id) WHERE (deleted_at IS NULL);


--
-- Name: uk_dc_data_source_credential_version; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_dc_data_source_credential_version ON sdkwork_ai_prod.dc_data_source_credential USING btree (tenant_id, organization_id, data_source_id, secret_version);


--
-- Name: uk_dc_data_source_scope_name; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_dc_data_source_scope_name ON sdkwork_ai_prod.dc_data_source USING btree (tenant_id, organization_id, name);


--
-- Name: uk_dc_dataset_field_name; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_dc_dataset_field_name ON sdkwork_ai_prod.dc_dataset_field USING btree (tenant_id, organization_id, dataset_id, field_name);


--
-- Name: uk_dc_dataset_scope_key; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_dc_dataset_scope_key ON sdkwork_ai_prod.dc_dataset USING btree (tenant_id, organization_id, dataset_key);


--
-- Name: uk_dc_table_column_name; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_dc_table_column_name ON sdkwork_ai_prod.dc_table_column USING btree (tenant_id, organization_id, table_id, column_name);


--
-- Name: uk_dc_table_scope_key; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_dc_table_scope_key ON sdkwork_ai_prod.dc_table USING btree (tenant_id, organization_id, table_key);


--
-- Name: uk_dc_workspace_scope_name; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_dc_workspace_scope_name ON sdkwork_ai_prod.dc_workspace USING btree (tenant_id, organization_id, name);


--
-- Name: uk_iam_user_preference_scope; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_iam_user_preference_scope ON sdkwork_ai_prod.iam_user_preference USING btree (tenant_id, organization_id, user_id) WHERE (deleted_at IS NULL);


--
-- Name: uk_integration_webhook_endpoint_scope_code; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_integration_webhook_endpoint_scope_code ON sdkwork_ai_prod.integration_webhook_endpoint USING btree (tenant_id, organization_id, endpoint_code) WHERE (deleted_at IS NULL);


--
-- Name: uk_storage_bucket_scope_name; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_storage_bucket_scope_name ON sdkwork_ai_prod.storage_bucket USING btree (tenant_id, organization_id, provider_id, bucket_name);


--
-- Name: uk_storage_default_bucket_scope; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_storage_default_bucket_scope ON sdkwork_ai_prod.storage_default_bucket_policy USING btree (tenant_id, organization_id, logical_scope);


--
-- Name: uk_storage_gc_job_idempotency; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_storage_gc_job_idempotency ON sdkwork_ai_prod.storage_gc_job USING btree (tenant_id, organization_id, idempotency_key);


--
-- Name: uk_storage_generation_delivery_policy_scope; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_storage_generation_delivery_policy_scope ON sdkwork_ai_prod.storage_generation_delivery_policy USING btree (tenant_id, organization_id, scope_type, scope_id, media_kind);


--
-- Name: uk_storage_provider_scope_code; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_storage_provider_scope_code ON sdkwork_ai_prod.storage_provider USING btree (tenant_id, organization_id, supplier_code);


--
-- Name: uk_storage_quota_policy_idempotency; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_storage_quota_policy_idempotency ON sdkwork_ai_prod.storage_quota_policy USING btree (tenant_id, organization_id, idempotency_key);


--
-- Name: uk_storage_quota_policy_scope; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_storage_quota_policy_scope ON sdkwork_ai_prod.storage_quota_policy USING btree (tenant_id, organization_id, scope_type, scope_id);


--
-- Name: uk_storage_reconciliation_run_idempotency; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_storage_reconciliation_run_idempotency ON sdkwork_ai_prod.storage_reconciliation_run USING btree (tenant_id, organization_id, idempotency_key);


--
-- Name: uk_storage_usage_counter_scope; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_storage_usage_counter_scope ON sdkwork_ai_prod.storage_usage_counter USING btree (tenant_id, organization_id, scope_type, scope_id);


--
-- Name: uk_storage_vendor_asset_ttl_scope; Type: INDEX; Schema: sdkwork_ai_prod; Owner: -
--

CREATE UNIQUE INDEX uk_storage_vendor_asset_ttl_scope ON sdkwork_ai_prod.storage_vendor_asset_ttl USING btree (tenant_id, organization_id, vendor_code, media_kind);


--
-- Name: ai_chat_context_snapshot fk_ai_chat_context_snapshot_invocation; Type: FK CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_chat_context_snapshot
    ADD CONSTRAINT fk_ai_chat_context_snapshot_invocation FOREIGN KEY (tenant_id, organization_id, user_id, runtime_invocation_id) REFERENCES sdkwork_ai_prod.ai_runtime_invocation(tenant_id, organization_id, user_id, id) ON DELETE RESTRICT;


--
-- Name: ai_chat_context_snapshot fk_ai_chat_context_snapshot_turn; Type: FK CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_chat_context_snapshot
    ADD CONSTRAINT fk_ai_chat_context_snapshot_turn FOREIGN KEY (tenant_id, organization_id, user_id, conversation_id, turn_id) REFERENCES sdkwork_ai_prod.ai_chat_turn(tenant_id, organization_id, user_id, conversation_id, id) ON DELETE CASCADE;


--
-- Name: ai_chat_item fk_ai_chat_item_turn; Type: FK CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_chat_item
    ADD CONSTRAINT fk_ai_chat_item_turn FOREIGN KEY (tenant_id, organization_id, user_id, conversation_id, turn_id) REFERENCES sdkwork_ai_prod.ai_chat_turn(tenant_id, organization_id, user_id, conversation_id, id) ON DELETE CASCADE;


--
-- Name: ai_chat_message fk_ai_chat_message_item; Type: FK CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_chat_message
    ADD CONSTRAINT fk_ai_chat_message_item FOREIGN KEY (tenant_id, organization_id, user_id, conversation_id, turn_id, item_id) REFERENCES sdkwork_ai_prod.ai_chat_item(tenant_id, organization_id, user_id, conversation_id, turn_id, id) ON DELETE CASCADE;


--
-- Name: ai_chat_message_part fk_ai_chat_message_part_message_item; Type: FK CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_chat_message_part
    ADD CONSTRAINT fk_ai_chat_message_part_message_item FOREIGN KEY (tenant_id, organization_id, user_id, item_id, message_id) REFERENCES sdkwork_ai_prod.ai_chat_message(tenant_id, organization_id, user_id, item_id, id) ON DELETE CASCADE;


--
-- Name: ai_chat_turn fk_ai_chat_turn_conversation; Type: FK CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_chat_turn
    ADD CONSTRAINT fk_ai_chat_turn_conversation FOREIGN KEY (tenant_id, organization_id, user_id, conversation_id) REFERENCES sdkwork_ai_prod.ai_chat_conversation(tenant_id, organization_id, user_id, id) ON DELETE CASCADE;


--
-- Name: ai_collection fk_ai_collection_category; Type: FK CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_collection
    ADD CONSTRAINT fk_ai_collection_category FOREIGN KEY (category_id) REFERENCES sdkwork_ai_prod.ai_collection_category(id) ON DELETE RESTRICT;


--
-- Name: ai_collection_category fk_ai_collection_category_parent; Type: FK CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_collection_category
    ADD CONSTRAINT fk_ai_collection_category_parent FOREIGN KEY (parent_id) REFERENCES sdkwork_ai_prod.ai_collection_category(id) ON DELETE SET NULL;


--
-- Name: ai_collection_item fk_ai_collection_item_collection; Type: FK CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_collection_item
    ADD CONSTRAINT fk_ai_collection_item_collection FOREIGN KEY (collection_id) REFERENCES sdkwork_ai_prod.ai_collection(id) ON DELETE CASCADE;


--
-- Name: ai_collection_release fk_ai_collection_release_collection; Type: FK CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_collection_release
    ADD CONSTRAINT fk_ai_collection_release_collection FOREIGN KEY (collection_id) REFERENCES sdkwork_ai_prod.ai_collection(id) ON DELETE CASCADE;


--
-- Name: ai_upstream_account fk_ai_upstream_account_auth_method; Type: FK CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_upstream_account
    ADD CONSTRAINT fk_ai_upstream_account_auth_method FOREIGN KEY (tenant_id, organization_id, supplier_id, auth_method_code) REFERENCES sdkwork_ai_prod.ai_upstream_supplier_auth_method(tenant_id, organization_id, supplier_id, auth_method_code) ON DELETE RESTRICT;


--
-- Name: ai_upstream_account_credential fk_ai_upstream_account_credential_account; Type: FK CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_upstream_account_credential
    ADD CONSTRAINT fk_ai_upstream_account_credential_account FOREIGN KEY (tenant_id, organization_id, account_id, auth_method_code) REFERENCES sdkwork_ai_prod.ai_upstream_account(tenant_id, organization_id, id, auth_method_code) ON DELETE RESTRICT;


--
-- Name: ai_upstream_account_group_member fk_ai_upstream_account_group_member_account; Type: FK CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_upstream_account_group_member
    ADD CONSTRAINT fk_ai_upstream_account_group_member_account FOREIGN KEY (tenant_id, organization_id, account_id) REFERENCES sdkwork_ai_prod.ai_upstream_account(tenant_id, organization_id, id) ON DELETE RESTRICT;


--
-- Name: ai_upstream_account_group_member fk_ai_upstream_account_group_member_group; Type: FK CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_upstream_account_group_member
    ADD CONSTRAINT fk_ai_upstream_account_group_member_group FOREIGN KEY (tenant_id, organization_id, account_group_id) REFERENCES sdkwork_ai_prod.ai_upstream_account_group(tenant_id, organization_id, id) ON DELETE RESTRICT;


--
-- Name: ai_upstream_account_health_state fk_ai_upstream_account_health_state_account; Type: FK CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_upstream_account_health_state
    ADD CONSTRAINT fk_ai_upstream_account_health_state_account FOREIGN KEY (tenant_id, organization_id, account_id) REFERENCES sdkwork_ai_prod.ai_upstream_account(tenant_id, organization_id, id) ON DELETE CASCADE;


--
-- Name: ai_upstream_account fk_ai_upstream_account_preferred_endpoint; Type: FK CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_upstream_account
    ADD CONSTRAINT fk_ai_upstream_account_preferred_endpoint FOREIGN KEY (tenant_id, organization_id, supplier_id, preferred_endpoint_id) REFERENCES sdkwork_ai_prod.ai_upstream_supplier_endpoint(tenant_id, organization_id, supplier_id, id) ON DELETE RESTRICT;


--
-- Name: ai_upstream_account fk_ai_upstream_account_supplier; Type: FK CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_upstream_account
    ADD CONSTRAINT fk_ai_upstream_account_supplier FOREIGN KEY (tenant_id, organization_id, supplier_id, supplier_code) REFERENCES sdkwork_ai_prod.ai_upstream_supplier(tenant_id, organization_id, id, supplier_code) ON DELETE RESTRICT;


--
-- Name: ai_upstream_supplier_auth_method fk_ai_upstream_supplier_auth_method_supplier; Type: FK CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_upstream_supplier_auth_method
    ADD CONSTRAINT fk_ai_upstream_supplier_auth_method_supplier FOREIGN KEY (tenant_id, organization_id, supplier_id, supplier_code) REFERENCES sdkwork_ai_prod.ai_upstream_supplier(tenant_id, organization_id, id, supplier_code) ON DELETE RESTRICT;


--
-- Name: ai_upstream_supplier_endpoint_health_state fk_ai_upstream_supplier_endpoint_health_state_endpoint; Type: FK CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_upstream_supplier_endpoint_health_state
    ADD CONSTRAINT fk_ai_upstream_supplier_endpoint_health_state_endpoint FOREIGN KEY (tenant_id, organization_id, supplier_id, endpoint_id) REFERENCES sdkwork_ai_prod.ai_upstream_supplier_endpoint(tenant_id, organization_id, supplier_id, id) ON DELETE CASCADE;


--
-- Name: ai_upstream_supplier_endpoint fk_ai_upstream_supplier_endpoint_supplier; Type: FK CONSTRAINT; Schema: sdkwork_ai_prod; Owner: -
--

ALTER TABLE ONLY sdkwork_ai_prod.ai_upstream_supplier_endpoint
    ADD CONSTRAINT fk_ai_upstream_supplier_endpoint_supplier FOREIGN KEY (tenant_id, organization_id, supplier_id, supplier_code) REFERENCES sdkwork_ai_prod.ai_upstream_supplier(tenant_id, organization_id, id, supplier_code) ON DELETE RESTRICT;


--
-- PostgreSQL database dump complete
--
