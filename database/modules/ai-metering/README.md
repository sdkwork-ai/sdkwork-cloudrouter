# ai-metering

Cloud Router AI metering database module (table prefix `ai_metering_`).
Owns metering facts (`ai_metering_usage`) and request traces (`ai_metering_request_trace`), co-located with `acct_*` on the federated commerce pool for single-transaction usage settlement.

The schema authority is `docs/schema-registry/tables/ai-metering.yaml` and the generated module baseline under `ddl/baseline/postgres/`. Post-baseline changes are versioned under `database/migrations/postgres/` at the repository root.

## Reconciliation

Verify settlement bookkeeping with:

```sql
-- Settlement state coverage: every fact must carry a terminal status with a
-- settlement id and, for successful settlements, a completion time.
SELECT settlement_status, COUNT(1) AS facts,
       COUNT(settlement_id) AS with_settlement_id,
       COUNT(settled_at) AS with_settled_at
FROM ai_metering_usage
GROUP BY settlement_status
ORDER BY settlement_status;
```
