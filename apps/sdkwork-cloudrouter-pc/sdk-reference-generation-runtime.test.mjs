import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function readPortalFile(relativePath) {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

function readWorkspaceFile(relativePath) {
  return readFileSync(new URL(`../../${relativePath}`, import.meta.url), "utf8");
}

function readSiblingWorkspaceFile(relativePath) {
  return readFileSync(new URL(`../../../${relativePath}`, import.meta.url), "utf8");
}

test("sdk reference generation calls documents app SDK public routes", () => {
  const pageSource = readSiblingWorkspaceFile(
    "sdkwork-documents/apps/sdkwork-documents-pc/packages/sdkwork-documents-pc-sdk-reference/src/pages/SdkReference.tsx",
  );
  const serviceSource = readSiblingWorkspaceFile(
    "sdkwork-documents/apps/sdkwork-documents-pc/packages/sdkwork-documents-pc-sdk-reference/src/sdkReferenceGenerationService.ts",
  );
  const documentsAppSdkInput = readWorkspaceFile(
    "../sdkwork-documents/sdks/sdkwork-documents-app-sdk/openapi/documents-app-api.openapi.json",
  );

  for (const source of [pageSource, serviceSource]) {
    assert.equal(source.includes("fetch('/api/sdk-readme'"), false);
    assert.equal(source.includes('fetch("/api/sdk-readme"'), false);
    assert.equal(source.includes("fetch('/api/generate-sdk'"), false);
    assert.equal(source.includes('fetch("/api/generate-sdk"'), false);
  }

  assert.match(serviceSource, /getDocumentsAppSdkClient/u);
  assert.match(serviceSource, /documents\.sdkReference\.documentationCreate/u);
  assert.match(serviceSource, /documents\.sdkReference\.archivesCreate/u);
  assert.match(documentsAppSdkInput, /"\/app\/v3\/api\/sdk_reference\/documentation"/u);
  assert.match(documentsAppSdkInput, /"\/app\/v3\/api\/sdk_reference\/archives"/u);
});
