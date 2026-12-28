-- sdkwork:migration
-- id: 0080_organization_default_account_group_backfill
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Repair organization-scoped routing scopes created by one-click
--   account initialization before it created a mixed default group, its
--   memberships, and the resource grants required for signed-in sessions.
-- reversible: false
-- rollback: forward-fix
-- transactional: true
-- lock: lightweight
-- lock_timeout: 5s
-- statement_timeout: 60s
--
-- The organization scope stays exact: this migration only creates rows owned
-- by the organization itself and never copies tenant-level account groups or
-- credentials into it. Tenant-level resource-group *definitions* and their
-- grant templates are platform catalog data used to project the organization's
-- own bindings.

BEGIN;

-- Deterministic positive BIGINT IDs for backfilled rows. The shadow seed is
-- stable per natural key and 60 bits wide, staying inside signed BIGINT.
CREATE TEMP TABLE tmp_org_default_scopes ON COMMIT DROP AS
SELECT
    s.tenant_id,
    s.organization_id,
    ('x' || substr(md5('org-default-group:' || s.tenant_id::text || ':' || s.organization_id::text), 1, 15))::bit(60)::bigint AS group_id
FROM (
    SELECT g.tenant_id, g.organization_id
    FROM ai_upstream_account_group g
    WHERE g.organization_id > 0
      AND g.deleted_at IS NULL
      AND g.status = 1
      AND NOT EXISTS (
          SELECT 1
          FROM ai_upstream_account_group d
          WHERE d.tenant_id = g.tenant_id
            AND d.organization_id = g.organization_id
            AND d.deleted_at IS NULL
            AND (d.is_default OR d.group_code = 'default-group')
      )
    GROUP BY g.tenant_id, g.organization_id
) s
WHERE NOT EXISTS (
    SELECT 1
    FROM ai_upstream_account_group existing
    WHERE existing.tenant_id = s.tenant_id
      AND existing.organization_id = s.organization_id
      AND existing.group_code = 'default-group'
);

INSERT INTO ai_upstream_account_group (
    id, uuid, tenant_id, organization_id, data_scope, status,
    created_at, updated_at, version, metadata,
    group_code, group_name, group_name_i18n, description,
    group_type, routing_strategy, fallback_mode, priority,
    environment, sale_multiplier,
    supported_vendors, supported_models, modalities, tags, is_default
)
SELECT
    scope.group_id,
    md5('org-default-group-uuid:' || scope.tenant_id::text || ':' || scope.organization_id::text),
    scope.tenant_id,
    scope.organization_id,
    0,
    1,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP,
    0,
    '{}'::jsonb,
    'default-group',
    'Default Account Group',
    '{"en-US":"Default Account Group","zh-CN":"账号默认分组"}'::jsonb,
    'Default mixed group created so organization-scoped sessions route through their own accounts.',
    'mixed',
    'least_cost',
    'cross_supplier',
    100,
    1,
    1.0,
    '[]'::jsonb,
    '[]'::jsonb,
    '[]'::jsonb,
    '["default"]'::jsonb,
    TRUE
FROM tmp_org_default_scopes scope;

-- Join every active account owned by the organization to its new default group.
INSERT INTO ai_upstream_account_group_member (
    id, uuid, tenant_id, organization_id, data_scope, status,
    created_at, updated_at, version, metadata,
    account_group_id, account_id, priority, routing_weight, enabled, supported_models
)
SELECT
    ('x' || substr(md5('org-default-member:' || scope.group_id::text || ':' || account.id::text), 1, 15))::bit(60)::bigint,
    md5('org-default-member-uuid:' || scope.group_id::text || ':' || account.id::text),
    scope.tenant_id,
    scope.organization_id,
    0,
    1,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP,
    0,
    '{}'::jsonb,
    scope.group_id,
    account.id,
    100,
    100,
    TRUE,
    '[]'::jsonb
FROM tmp_org_default_scopes scope
JOIN ai_upstream_account account
  ON account.tenant_id = scope.tenant_id
 AND account.organization_id = scope.organization_id
 AND account.deleted_at IS NULL
 AND account.status = 1;

-- Project the platform default-group grant template onto each new group.
INSERT INTO ai_resource_binding (
    id, uuid, tenant_id, organization_id, data_scope, status,
    created_at, updated_at, version, metadata,
    binding_scope, account_group_id, account_group_code,
    resource_code, resource_group_code, grant_type, priority
)
SELECT
    ('x' || substr(md5('org-default-group-binding:' || scope.group_id::text || ':' || template.resource_group_code), 1, 15))::bit(60)::bigint,
    md5('org-default-group-binding-uuid:' || scope.group_id::text || ':' || template.resource_group_code),
    scope.tenant_id,
    scope.organization_id,
    0,
    1,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP,
    0,
    '{}'::jsonb,
    'account_group',
    scope.group_id,
    'default-group',
    NULL,
    template.resource_group_code,
    'allow',
    100
FROM tmp_org_default_scopes scope
JOIN (
    SELECT DISTINCT tenant_id, resource_group_code
    FROM ai_resource_binding
    WHERE organization_id = 0
      AND binding_scope = 'account_group'
      AND status = 1
      AND deleted_at IS NULL
      AND grant_type = 'allow'
      AND NULLIF(resource_group_code, '') IS NOT NULL
) template
  ON template.tenant_id = scope.tenant_id;

-- Project the supplier grant template onto each organization supplier that has
-- no active supplier-scope binding yet. Router catalog aliases map the model
-- catalog's vendor codes onto the routing catalog's supplier codes.
INSERT INTO ai_resource_binding (
    id, uuid, tenant_id, organization_id, data_scope, status,
    created_at, updated_at, version, metadata,
    binding_scope, supplier_id, supplier_code,
    resource_code, resource_group_code, grant_type, priority
)
SELECT
    ('x' || substr(md5('org-supplier-binding:' || scope.group_id::text || ':' || supplier.id::text || ':' || template.resource_group_code), 1, 15))::bit(60)::bigint,
    md5('org-supplier-binding-uuid:' || scope.group_id::text || ':' || supplier.id::text || ':' || template.resource_group_code),
    supplier.tenant_id,
    supplier.organization_id,
    0,
    1,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP,
    0,
    '{}'::jsonb,
    'supplier',
    supplier.id,
    supplier.supplier_code,
    NULL,
    template.resource_group_code,
    'allow',
    100
FROM tmp_org_default_scopes scope
JOIN ai_upstream_supplier supplier
  ON supplier.tenant_id = scope.tenant_id
 AND supplier.organization_id = scope.organization_id
 AND supplier.deleted_at IS NULL
 AND supplier.status = 1
JOIN (
    SELECT DISTINCT tenant_id, supplier_code, resource_group_code
    FROM ai_resource_binding
    WHERE organization_id = 0
      AND binding_scope = 'supplier'
      AND status = 1
      AND deleted_at IS NULL
      AND grant_type = 'allow'
      AND NULLIF(resource_group_code, '') IS NOT NULL
) template
  ON template.tenant_id = supplier.tenant_id
 AND template.supplier_code = CASE lower(COALESCE(supplier.default_vendor_code, supplier.supplier_code))
        WHEN 'google' THEN 'gemini'
        WHEN 'kuaishou' THEN 'kling'
        ELSE lower(COALESCE(supplier.default_vendor_code, supplier.supplier_code))
     END
WHERE NOT EXISTS (
    SELECT 1
    FROM ai_resource_binding active
    WHERE active.tenant_id = supplier.tenant_id
      AND active.organization_id = supplier.organization_id
      AND active.binding_scope = 'supplier'
      AND active.supplier_id = supplier.id
      AND active.deleted_at IS NULL
      AND active.status = 1
);

-- Give each initialized official/relay account group its canonical resource
-- grant when it has no active binding yet. Groups managed by an operator keep
-- their existing grants untouched.
WITH official_group_grants AS (
    SELECT
        g.tenant_id,
        g.organization_id,
        g.id AS account_group_id,
        g.group_code,
        CASE lower(COALESCE(NULLIF(g.supported_vendors ->> 0, ''), split_part(g.group_code, '.', 2)))
            WHEN 'google' THEN 'official.gemini.full'
            WHEN 'kuaishou' THEN 'official.kling.full'
            WHEN 'openai_compatible' THEN 'api.openai_compatible.all'
            WHEN 'anthropic' THEN 'official.anthropic.claude_code'
            ELSE 'official.' || lower(COALESCE(NULLIF(g.supported_vendors ->> 0, ''), split_part(g.group_code, '.', 2))) || '.full'
        END AS resource_group_code
    FROM tmp_org_default_scopes scope
    JOIN ai_upstream_account_group g
      ON g.tenant_id = scope.tenant_id
     AND g.organization_id = scope.organization_id
     AND g.deleted_at IS NULL
     AND g.status = 1
     AND (g.group_code LIKE 'official.%' OR 'official' = ANY(
            SELECT jsonb_array_elements_text(g.tags)
     ))
    WHERE NOT EXISTS (
        SELECT 1
        FROM ai_resource_binding active
        WHERE active.tenant_id = g.tenant_id
          AND active.organization_id = g.organization_id
          AND active.binding_scope = 'account_group'
          AND active.account_group_id = g.id
          AND active.deleted_at IS NULL
          AND active.status = 1
    )
),
relay_group_grants AS (
    SELECT
        g.tenant_id,
        g.organization_id,
        g.id AS account_group_id,
        g.group_code,
        grant_code.resource_group_code
    FROM tmp_org_default_scopes scope
    JOIN ai_upstream_account_group g
      ON g.tenant_id = scope.tenant_id
     AND g.organization_id = scope.organization_id
     AND g.deleted_at IS NULL
     AND g.status = 1
     AND (g.group_code LIKE 'relay.%' OR 'recommended' = ANY(
            SELECT jsonb_array_elements_text(g.tags)
     ))
    CROSS JOIN (
        VALUES
            ('api.openai_compatible.all'),
            ('api.claude.code'),
            ('relay.bytedance.media'),
            ('relay.cn.visual_generation'),
            ('relay.global.visual_generation')
    ) AS grant_code(resource_group_code)
    WHERE NOT EXISTS (
        SELECT 1
        FROM ai_resource_binding active
        WHERE active.tenant_id = g.tenant_id
          AND active.organization_id = g.organization_id
          AND active.binding_scope = 'account_group'
          AND active.account_group_id = g.id
          AND active.deleted_at IS NULL
          AND active.status = 1
    )
),
group_grants AS (
    SELECT tenant_id, organization_id, account_group_id, group_code, resource_group_code
    FROM official_group_grants
    UNION
    SELECT tenant_id, organization_id, account_group_id, group_code, resource_group_code
    FROM relay_group_grants
)
INSERT INTO ai_resource_binding (
    id, uuid, tenant_id, organization_id, data_scope, status,
    created_at, updated_at, version, metadata,
    binding_scope, account_group_id, account_group_code,
    resource_code, resource_group_code, grant_type, priority
)
SELECT
    ('x' || substr(md5('org-group-binding:' || grant_row.account_group_id::text || ':' || grant_row.resource_group_code), 1, 15))::bit(60)::bigint,
    md5('org-group-binding-uuid:' || grant_row.account_group_id::text || ':' || grant_row.resource_group_code),
    grant_row.tenant_id,
    grant_row.organization_id,
    0,
    1,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP,
    0,
    '{}'::jsonb,
    'account_group',
    grant_row.account_group_id,
    grant_row.group_code,
    NULL,
    grant_row.resource_group_code,
    'allow',
    100
FROM group_grants grant_row
JOIN ai_resource_group resource_group
  ON resource_group.tenant_id = 0
 AND resource_group.organization_id = 0
 AND resource_group.group_code = grant_row.resource_group_code
 AND resource_group.deleted_at IS NULL
 AND resource_group.status = 1;

COMMIT;
