-- sdkwork:migration
-- id: 0063_account_group_tag_dictionary
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Revert the tag dictionary. `ai_upstream_account_group.tags` stays
--   untouched (it never depended on the table), so groups keep their codes and
--   simply fall back to the built-in enum validation. Custom tag codes are not
--   rewritten: dropping data on rollback would silently narrow what groups
--   advertise.
-- reversible: true
-- rollback: up-migration
-- transactional: true
-- lock: lightweight
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

DROP INDEX IF EXISTS idx_ai_account_group_tag_status;
DROP INDEX IF EXISTS uk_ai_account_group_tag_code;
DROP TABLE IF EXISTS ai_account_group_tag;

COMMIT;
