#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (relative) => readFileSync(path.join(ROOT, relative), 'utf8');

const controlPlaneBaseline = read('database/modules/payment-control-plane/ddl/baseline/postgres/0001_payment_control_plane_baseline.sql');
const controlPlaneMigration = read('database/modules/payment-control-plane/migrations/postgres/0001_owner_inclusive_keys.up.sql');
const reconciliationBaseline = read('database/modules/payment-reconciliation/ddl/baseline/postgres/0001_payment_reconciliation_baseline.sql');
const reconciliationMigration = read('database/modules/payment-reconciliation/migrations/postgres/0002_owner_inclusive_keys.up.sql');
const rootBaseline = read('database/ddl/baseline/postgres/0001_cloudrouter_baseline.sql');
const controlPlaneContract = read('database/modules/payment-control-plane/contract/schema.yaml');
const reconciliationContract = read('database/modules/payment-reconciliation/contract/schema.yaml');
const runtimeStore = read('services/sdkwork-cloudrouter-router-service/src/infrastructure/sql/postgres/payment_intent_runtime_store.rs');

const requiredIndexes = [
  'ux_commerce_payment_operation_attempt_idempotency',
  'ux_commerce_refund_attempt_no',
  'ux_commerce_refund_attempt_out_refund_no',
  'ux_commerce_refund_item_refund_order_item',
  'ux_commerce_payment_statement_idempotency',
  'ux_commerce_payment_statement_item_row',
  'ux_commerce_payment_reconciliation_run_no',
  'ux_commerce_payment_reconciliation_run_idempotency',
];

for (const name of requiredIndexes) {
  assert.ok(rootBaseline.includes(name), `root baseline missing ${name}`);
  assert.ok(
    controlPlaneMigration.includes(name) || reconciliationMigration.includes(name),
    `module migration missing ${name}`,
  );
}
for (const name of [
  'ux_commerce_payment_operation_attempt_idempotency',
  'ux_commerce_refund_attempt_no',
  'ux_commerce_refund_attempt_out_refund_no',
  'ux_commerce_refund_item_refund_order_item',
]) {
  assert.ok(controlPlaneBaseline.includes(name), `payment-control-plane baseline missing ${name}`);
}
for (const name of [
  'ux_commerce_payment_statement_idempotency',
  'ux_commerce_payment_statement_item_row',
  'ux_commerce_payment_reconciliation_run_no',
  'ux_commerce_payment_reconciliation_run_idempotency',
]) {
  assert.ok(reconciliationBaseline.includes(name), `payment-reconciliation baseline missing ${name}`);
}

assert.ok(
  controlPlaneMigration.includes('idx_commerce_payment_route_decision_intent\n    ON commerce_payment_route_decision (tenant_id, organization_id, payment_intent_id)'),
  'route decision supporting index must be owner-inclusive',
);
assert.ok(
  reconciliationMigration.includes('ON commerce_payment_statement (tenant_id, organization_id, idempotency_key)'),
  'statement idempotency index must be owner-inclusive',
);
assert.ok(
  !reconciliationBaseline.includes('ON commerce_payment_statement (tenant_id, idempotency_key)'),
  'payment-reconciliation baseline must not retain tenant-only statement idempotency',
);
assert.equal(
  (reconciliationContract.match(/organization_id: \{ type: string\(64\), required: true/g) || []).length,
  3,
  'payment-reconciliation contract organization_id columns must be required NOT NULL',
);
assert.ok(controlPlaneContract.includes('ux_commerce_payment_operation_attempt_idempotency'), 'control-plane contract missing operation attempt idempotency key');
assert.ok(runtimeStore.includes('ON CONFLICT (tenant_id, organization_id, order_id, idempotency_key) WHERE deleted_at IS NULL'), 'refund insert must match the owner-inclusive federated refund arbiter');
assert.ok(!runtimeStore.includes('ON CONFLICT (tenant_id, order_id, idempotency_key)'), 'refund insert must not target the old tenant-only arbiter');

process.stdout.write('payment-owner-inclusive-keys.contract.test.mjs passed\n');
