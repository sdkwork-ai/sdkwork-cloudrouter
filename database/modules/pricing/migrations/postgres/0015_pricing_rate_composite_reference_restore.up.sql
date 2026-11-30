-- sdkwork:migration
-- id: 0015_pricing_rate_composite_reference_restore
-- engine: postgres
-- module: pricing
-- purpose: Restore the composite reference indexes that rating decisions
--   depend on. `cloudrouter_rating_decision` declares
--   `fk_cloudrouter_rating_decision_rate` on
--   `(price_book_tenant_id, price_book_organization_id, rate_id, price_book_id)`
--   and `fk_cloudrouter_rating_decision_book` on
--   `(price_book_tenant_id, price_book_organization_id, price_book_id)`.
--   PostgreSQL requires a unique index whose key columns are exactly the
--   referenced columns, and the module baseline never declared both of them,
--   so creating the billing-keyed baseline failed with
--   `column "price_book_id" does not exist` (42703) and every rating-decision
--   write path was blocked on a database built from this module's baseline.
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: share
-- lock_timeout: 5s
-- statement_timeout: 60s
-- contract_version: 0.5.0

-- `uq_pricing_price_book_rate_dimensions` already exists in the sibling
-- `0002_pricing_integrity_guards` migration, so it is declared here as a
-- duplicate of the baseline's own contract rather than re-created.
CREATE UNIQUE INDEX IF NOT EXISTS uq_pricing_price_book_rate_dimensions
    ON pricing_price_book (
        tenant_id, organization_id, id, vendor_code, region_code, currency_code
    );

CREATE UNIQUE INDEX IF NOT EXISTS uq_pricing_rate_scope_book_reference
    ON pricing_rate (tenant_id, organization_id, id, price_book_id);
