import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { CommunityMediaImage } from './CommunityMediaImage';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); cleanup(); });
// Guard the component's policy: a Drive reference that cannot be exchanged for an actual
// display address is never handed to the image element.
describe('CloudRouter community media display', () => {
  it('keeps the non-drive image source and never swaps it for an empty staged value', async () => {
    const sdk = { drive: { openShareLinksDownloadUrlsCreate: vi.fn(async () => ({ item: { downloadUrl: 'https://cdn.example.test/read/photo.png?sig=one', expiresAtEpochMs: String(Date.now()+300000) } })) } };
    vi.spyOn(globalThis, 'fetch').mockImplementation((async () => new Response(JSON.stringify({code:0,data:{item:{downloadUrl:'https://cdn.example.test/read/photo.png?sig=one',expiresAtEpochMs:String(Date.now()+300000)}}}),{status:200,headers:{'content-type':'application/json'}})) as unknown as typeof fetch);
    vi.stubGlobal('__SDKWORK_CLOUDROUTER_ROUTER_DRIVE_OPEN_SDK_CLIENT__',sdk);
    render(<CommunityMediaImage uri="https://cdn.example.test/direct-cover.png" alt="post image" />);
    const img=await waitFor(()=>screen.getByAltText('post image'));
    expect(img.getAttribute('src')).toBe('https://cdn.example.test/direct-cover.png');
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('does not pass a Drive reference directly to the image element', async () => {
    vi.stubGlobal('__SDKWORK_CLOUDROUTER_ROUTER_DRIVE_OPEN_SDK_CLIENT__',{drive:{openShareLinksDownloadUrlsCreate:vi.fn(async()=>({item:{downloadUrl:'',expiresAtEpochMs:String(Date.now()+300000)}}))}});
    render(<CommunityMediaImage uri="drive://spaces/community-space/nodes/unavailable" alt="post image" />);
    await waitFor(()=>expect(screen.queryByAltText('post image')).toBeNull());
    expect(document.querySelector('img[src^="drive://"]')).toBeNull();
  });
});
