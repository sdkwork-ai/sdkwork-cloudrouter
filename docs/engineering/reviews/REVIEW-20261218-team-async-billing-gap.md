# Team async billing admission gap

## Current behavior (safe, fail-closed)

Commercial team traffic is admitted synchronously by `TeamSeatAdmissionBillingSubjectResolver`
(membership login trigger + seat resolver) and `TeamServiceCreditInterceptor` (credits/BYOK).
Background/deferred creates are a separate path:

- `AsyncUsageRegistrationInterceptor` / `AsyncUsageTaskWorker` persist only route/upstream/pricing
  metadata (`async_usage_registration.rs`, `domain/async_usage_task.rs`).
- `ReplayAsyncUsageSettler::invocation` previously reconstructed a personal/org-0 subject and did
  not run the seat/credits/BYOK gate.
- `BillingMode::Free` routes can defer charging until task completion.

To prevent unpaid provider work and wrong-wallet settlement, this tree now:

1. rejects organization `BillingMode::Free` POST creation before provider dispatch with
   `team_credits_required` ("deferred or asynchronous usage is not admitted without a persisted
   team billing context");
2. rejects organization async task settlement in `ReplayAsyncUsageSettler::invocation` unless
   durable admission context exists (currently all such tasks fail closed);
3. keeps personal async behavior unchanged.

This is a deliberate functional gap for **organization team** batch/media/vector-store/background
traffic, not a claim that the commercial asynchronous path is complete.

## Required implementation

1. Persist server-resolved team context on `AsyncUsageTask.metadata` at creation, sourced only
   from the verified billing subject and admission result:
   - billing owner (`organization`), billing organization id, tenant/user/API key id;
   - membership subscription/seat assignment evidence ids (or an immutable admission receipt id);
   - server billing-mode/BYOK classification and creation time; never trust request fields.
2. Allow organization deferred/Free create only when the route is actually handled by async usage
   registration and the admission context above was committed.
3. At completion, reconstruct organization subject (not Personal/org0) and re-run authoritative
   membership seat admission plus account Credits/BYOK availability before pricing/precharge/
   provider result settlement. A revoked seat or zero usable Credits after create must fail closed
   with no wallet debit; an explicit BYOK policy must persist/skip debit without charge.
4. Persist the completion decision/waiver so retries cannot flip wallets or bypass gates; include
   org/subscription/seat attribution in usage facts.
5. Tests must exercise the real `AsyncUsageTaskWorker`/`ReplayAsyncUsageSettler`, not only normal
   invocation settlement:
   - valid team seat + Credits: correct org debit and attribution;
   - zero Credits at create: denied before provider;
   - seat revoked between create and completion: completion fails closed, no debit;
   - zero Credits after create: completion fails closed, no debit;
   - server BYOK with seat: allowed, no debit; spoof fields ignored;
   - personal async path unchanged.

## Relevant files

- `services/sdkwork-cloudrouter-router-service/src/application/async_usage_registration.rs`
- `services/sdkwork-cloudrouter-router-service/src/domain/async_usage_task.rs`
- `services/sdkwork-cloudrouter-router-service/src/application/async_usage_settlement.rs`
- `services/sdkwork-cloudrouter-router-service/src/application/async_usage_task_worker.rs`
- `services/sdkwork-cloudrouter-router-service/src/application/team_service_credit.rs`
- `services/sdkwork-cloudrouter-router-service/src/application/team_seat_admission.rs`
- `services/sdkwork-cloudrouter-router-service/src/ports/gateway_billing_store.rs`
- `crates/sdkwork-cloudrouter-edge-runtime/src/async_usage_wiring.rs`
- `crates/sdkwork-cloudrouter-edge-runtime/src/runtime.rs`

## Validation boundary

Synchronous team gate, BYOK, seat/credit ordering, and org Free-POST fail-closed have focused
tests (`team_service_credit`, router lib). The full team async path above is **not** implemented
or verified and must not be marketed as supported until this document's implementation/tests pass.
