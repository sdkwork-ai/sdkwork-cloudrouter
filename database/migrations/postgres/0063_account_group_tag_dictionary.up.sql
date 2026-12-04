-- sdkwork:migration
-- id: 0063_account_group_tag_dictionary
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Turn account-group tags into a tenant-owned dictionary instead of a
--   hard-coded enum. Until now `tags()` in the backend rejected anything outside
--   10 built-in codes and the frontend carried its own copy of that list, so an
--   operator could not invent a label and a new built-in meant editing code.
--   The dictionary row carries the translated label (`label_i18n`) and a colour
--   token, which is the same i18n + customisation shape already used by
--   `ai_upstream_account_group.group_name_i18n`.
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: lightweight
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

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
    CONSTRAINT ck_ai_account_group_tag_tenant_scope CHECK (
        tenant_id >= 0 AND organization_id >= 0
        AND (tenant_id > 0 OR organization_id = 0)
    ),
    CONSTRAINT ck_ai_account_group_tag_code CHECK (
        tag_code ~ '^[a-z][a-z0-9_]{0,63}$' AND sort_order >= 0
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_account_group_tag_code
    ON ai_account_group_tag (tenant_id, organization_id, tag_code)
    WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_ai_account_group_tag_status
    ON ai_account_group_tag (tenant_id, organization_id, status, sort_order, id)
    WHERE deleted_at IS NULL;

-- Seed the 10 historical built-in tags for every tenant that already owns
-- account groups, so existing `group.tags` values keep resolving to a label.
-- `system = TRUE` marks them undeletable (they may be disabled, not removed),
-- because historical group rows still reference these codes.
INSERT INTO ai_account_group_tag (
    id, uuid, tenant_id, organization_id, data_scope, status,
    created_at, updated_at, version, metadata,
    tag_code, label_i18n, color_token, sort_order, system
)
SELECT
    seeded.id,
    seeded.uuid,
    seeded.tenant_id,
    seeded.organization_id,
    seeded.data_scope,
    seeded.status,
    seeded.created_at,
    seeded.updated_at,
    seeded.version,
    seeded.metadata,
    seeded.tag_code,
    seeded.label_i18n,
    seeded.color_token,
    seeded.sort_order,
    seeded.system
FROM (
    SELECT
        -- Deterministic, collision-free id: a dense sequence over the (tenant,
        -- organisation, tag_code) row set, offset into the object id space.
        --
        -- An earlier draft hashed the scope key with HASHTEXT, which returns
        -- int4: ~4.3e9 possible values mapped into a 9e11 window, so two tenants
        -- colliding is possible and a single collision aborts the whole
        -- migration on the primary key. A row sequence cannot collide, and
        -- `ON CONFLICT ... DO NOTHING` still makes a re-run idempotent.
        920000000000
            + (ROW_NUMBER() OVER (ORDER BY scope.tenant_id, scope.organization_id, seed.tag_code))::BIGINT
            AS id,
        'account-group-tag-' || scope.tenant_id || '-' || scope.organization_id || '-' || seed.tag_code
            AS uuid,
        scope.tenant_id,
        scope.organization_id,
        0 AS data_scope,
        1 AS status,
        CURRENT_TIMESTAMP AS created_at,
        CURRENT_TIMESTAMP AS updated_at,
        0 AS version,
        '{"schemaVersion":1,"source":"builtin"}'::jsonb AS metadata,
        seed.tag_code,
        seed.label_i18n::jsonb AS label_i18n,
        seed.color_token,
        seed.sort_order,
        TRUE AS system
    FROM (
        SELECT DISTINCT tenant_id, organization_id
        FROM ai_upstream_account_group
        WHERE deleted_at IS NULL
    ) AS scope
    CROSS JOIN (
        VALUES
            ('stable',      '{"zh-CN":"稳定","en-US":"Stable"}',              'emerald',  10),
            ('hot',         '{"zh-CN":"热门","en-US":"Hot"}',                 'orange',   20),
            ('recommended', '{"zh-CN":"推荐","en-US":"Recommended"}',         'indigo',   30),
            ('promotion',   '{"zh-CN":"低价促销","en-US":"On sale"}',         'red',      40),
            ('new',         '{"zh-CN":"新上线","en-US":"New"}',               'sky',      50),
            ('premium',     '{"zh-CN":"高品质","en-US":"Premium"}',           'amber',    60),
            ('high_value',  '{"zh-CN":"高性价比","en-US":"Best value"}',      'teal',     70),
            ('official',    '{"zh-CN":"官方直供","en-US":"Official"}',        'blue',     80),
            ('beta',        '{"zh-CN":"测试","en-US":"Beta"}',                'slate',    90),
            ('limited',     '{"zh-CN":"限量特惠","en-US":"Limited offer"}',   'purple',  100)
    ) AS seed(tag_code, label_i18n, color_token, sort_order)
) AS seeded
ON CONFLICT (tenant_id, organization_id, tag_code) WHERE deleted_at IS NULL DO NOTHING;

COMMIT;
