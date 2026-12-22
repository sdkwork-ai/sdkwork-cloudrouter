-- sdkwork:migration
-- id: 0074_model_access_policy_active_unique
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Make ai_model_access_policy natural keys unique among active rows only, so replacing a scope's model access rules can re-insert unchanged vendor/model rules after the previous set was soft-deleted.
-- reversible: false
-- rollback: forward-fix
-- transactional: true
-- lock: exclusive
-- lock_timeout: 2s
-- statement_timeout: 30s
--
-- Model access rules are a replaceable per-scope set: the store soft-deletes
-- the old rules and inserts the new set (keeping the old rows as audit
-- history). The natural-key unique index previously covered soft-deleted rows
-- too, so any update that kept an unchanged vendor/model rule hit 23505 and
-- rolled back. Rule matching is case-insensitive in the router, so the index
-- is rebuilt on the same normalized columns among active rows only.
DROP INDEX IF EXISTS uk_ai_model_access_policy_scope_rule;
DROP INDEX IF EXISTS uk_ai_model_access_policy_uuid;
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_model_access_policy_uuid
    ON ai_model_access_policy (uuid)
    WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_model_access_policy_scope_rule
    ON ai_model_access_policy (
        tenant_id, organization_id, scope_type, scope_id, effect, vendor_code, model_pattern
    )
    WHERE deleted_at IS NULL;
