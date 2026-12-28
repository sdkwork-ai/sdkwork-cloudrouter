# REVIEW-20261228 — Generations pricing estimate uses the scope default account group

Status: passed
Owner: SDKWork maintainers
Surface: Cloud Router generation pricing port / `POST /app/v3/api/generations/pricing/estimate`
Owning module: `sdkwork-cloudrouter`

## 1. Symptom

Production gateway logs (`sdkwork-api-cloud-gateway:0.1.293`, 2026-12-28
12:57:30–12:57:37 UTC) recorded six `POST
/app/v3/api/generations/pricing/estimate` failures with HTTP 503 / `50301`:

```text
pricing resolution failed for meter video_output_second/image_result:
account group id is required when no API key backs the pricing session
```

The caller was signed in with an ORGANIZATION credential (`organization_id =
2904049576270590581`, tenant `100001`); no API key exists on an app session.

## 2. Root Cause

`SqlGenerationsPricingEstimator::estimate` built its `ResourceDefinition` with
`api_key_id = 0` and `account_group_id = None`. The models pricing resolver treats
a session without an API key as needing an explicit account group (it cannot
derive one from a gateway key), so every priced estimate failed at the first
meter.

## 3. Fix

- Map `GenerationModality` to the routing catalog's
  `SessionAccountGroupModality` (`Image`/`Video`/`Music`/`Audio`, with
  `Sfx`/`Voice` on the audio pool).
- Resolve the exact `(tenant_id, organization_id)` scope default with
  `select_default_session_account_group(&catalog.list_session_account_groups(),
  tenant_id, organization_id, Some(modality))`. A TENANT login binds `0`; an
  ORGANIZATION login binds only its own positive organization id and never falls
  back to tenant-global groups.
- Attach `with_pricing_subject(0, Some(account_group_id))` to the
  `ResourceDefinition`. When the scoped default group is not configured yet,
  return a non-error `priced=false` diagnosis instead of a 503; the routing
  side still fails closed with `organization_account_group_unavailable` until
  migration `0080_organization_default_account_group_backfill` / initialized
  organization defaults exist.

## 4. Verification

```bash
cargo check -p sdkwork-cloudrouter-router-service --lib
# Finished `dev` profile ... (pre-existing warnings only)
cargo test -p sdkwork-cloudrouter-router-service --lib \
  application::generations_pricing_estimate::tests::generation_modalities_map_to_the_matching_account_group_pool
# test result: ok. 1 passed; 0 failed; 0 ignored; 0 measured; 1136 filtered out
```

Unit coverage added in `generations_pricing_estimate::tests`:

- `generation_modalities_map_to_the_matching_account_group_pool` covers the
  Image/Video/Music/Audio mapping for all six `GenerationModality` values.

The default-group selection itself is the shared routing rule covered by
`upstream_account_group_selection` tests (TENANT `0` vs exact ORGANIZATION id,
modality default / mixed default / default-group code / single group scope).
