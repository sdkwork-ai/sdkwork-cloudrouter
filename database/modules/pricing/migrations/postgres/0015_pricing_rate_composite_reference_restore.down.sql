-- sdkwork:migration
-- id: 0015_pricing_rate_composite_reference_restore
-- engine: postgres
-- module: pricing
-- reversible: true
-- transactional: true

-- Down scripts are a layout pair for upgrades, not a production rollback
-- remedy: dropping these indexes makes every cloudrouter_rating_decision
-- insert fail its foreign key again.
DROP INDEX IF EXISTS uq_pricing_rate_scope_book_reference;
DROP INDEX IF EXISTS uq_pricing_price_book_rate_dimensions;
