// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { MediaResource } from '@sdkwork/assets-core';
import { normalizeOptionalJsonObject } from '@sdkwork/cloudroutes-pc-commons/runtime';
import { driveUploadImageValueToCloudRouterMediaResource, siteMediaForSave } from '@sdkwork/cloudroutes-pc-commons/file-upload';
import { toSiteSettingsUpdateRequest } from './SiteSettingsService';

import { DEFAULT_SITE_SETTINGS } from './SiteSettingsService';
describe('site asset save boundary', () => {
  it('copies a freshly selected asset without optional undefined metadata', async () => {
    const metadata = { drive: {
      spaceId: 'space-1', nodeId: 'node-1', spaceType: undefined, nodeVersion: undefined,
      contentType: 'image/svg+xml', contentLength: '156', originalFileName: 'brand.svg',
      checksumSha256Hex: 'sha256:example', shareToken: undefined,
    }, uploadCategory: 'brand', uploadSlot: 'site-logo' };
    const changed = driveUploadImageValueToCloudRouterMediaResource({
      uri: 'drive://spaces/space-1/nodes/node-1', source: 'drive',
      metadata: metadata as NonNullable<Parameters<typeof driveUploadImageValueToCloudRouterMediaResource>[0]>['metadata'],
    });
    if (!changed) throw new Error('drive image converter must retain uploaded media');
    // The controller hands the copied value on; serialization does not clone it.
    const later = changed;
    const copy = normalizeOptionalJsonObject(toSiteSettingsUpdateRequest({ ...DEFAULT_SITE_SETTINGS, logo: later }).logo?.metadata, 'logo.metadata');
    expect(copy?.drive).toMatchObject({ spaceId: 'space-1', nodeId: 'node-1', checksumSha256Hex: 'sha256:example' });
    expect(JSON.stringify(copy)).not.toContain('"shareToken"');
    expect(JSON.stringify(copy)).not.toContain('"spaceType"');
    expect(metadata.drive.spaceType).toBeUndefined();
  });
  it('publishes only changed media and preserves a reference if publication fails', async () => {
    const publicLogo: MediaResource = { kind: 'image', source: 'drive', uri: 'drive://spaces/space-1/nodes/node-1', metadata: { drive: { shareToken: 'existing' } } };
    let calls = 0;
    const request = async () => ({ token: 'new' });
    expect((await siteMediaForSave(publicLogo, publicLogo, request))?.requiresReaderGrant).toBe(false);
    const unpublishedLogo: MediaResource = { ...publicLogo, metadata: {} };
    const failed = await siteMediaForSave(unpublishedLogo, publicLogo, async () => { calls++; throw new Error('unavailable'); });
    expect(failed?.media.uri).toBe(publicLogo.uri);
    expect(failed?.requiresReaderGrant).toBe(true);
    expect(calls).toBe(1);
    const published = await siteMediaForSave(unpublishedLogo, undefined, request);
    expect(published?.media.metadata?.drive).toMatchObject({ shareToken: 'new', spaceId: 'space-1', nodeId: 'node-1' });
    // The API payload is cloned, while the retained Drive locator must survive serialization.
    const payload = normalizeOptionalJsonObject(toSiteSettingsUpdateRequest({ ...DEFAULT_SITE_SETTINGS, logo: published!.media }).logo?.metadata, 'logo.metadata');
    expect(payload?.drive).toMatchObject({ shareToken: 'new', spaceId: 'space-1', nodeId: 'node-1' });
    expect(toSiteSettingsUpdateRequest({ ...DEFAULT_SITE_SETTINGS, logo: published!.media }).logo?.uri).toBe(publicLogo.uri);
  });
  it('round-trips site settings to the update request shape', async () => {
    const patch = toSiteSettingsUpdateRequest(DEFAULT_SITE_SETTINGS as unknown as Parameters<typeof toSiteSettingsUpdateRequest>[0]);
    expect(JSON.parse(JSON.stringify(patch))).toEqual(patch);
  });
});
