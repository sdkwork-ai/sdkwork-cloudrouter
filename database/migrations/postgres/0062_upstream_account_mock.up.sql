-- sdkwork:migration
-- id: 0062_upstream_account_mock
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Allow one upstream account to answer vendor calls with the
--   vendor-aligned mock provider instead of a real outbound request. The flag
--   is off by default so administrator-created accounts always reach the real
--   vendor until an operator opts in; the bundled development seed enables it
--   on the default account of every group so media generation and the whole
--   billing chain can be exercised without paying per test.
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: lightweight
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

ALTER TABLE ai_upstream_account
    ADD COLUMN IF NOT EXISTS mock_enabled BOOLEAN NOT NULL DEFAULT FALSE;

-- Only mock accounts are indexed; the partial predicate keeps the index small
-- in a deployment that never enables the feature.
CREATE INDEX IF NOT EXISTS idx_ai_upstream_account_mock_enabled
    ON ai_upstream_account (tenant_id, organization_id)
    WHERE mock_enabled AND deleted_at IS NULL;

COMMIT;
