import { describe, expect, it } from 'vitest';
import { itemDraftFrom, mapCatalog, buildDownloadSource } from '../src/services/download-catalog-admin';
import { applyResolvedDownloadUrls, createCloudRouterDownloadCards, readDownloadActionDriveRefs } from '../../sdkwork-cloudrouter-pc-home/src/downloads/cloudRouterDownloads';

describe('Drive installer mapping at service boundaries', () => {
  it('keeps the Drive source on a mapped record and its customer view', () => {
    const source={drive:{nodeId:'node-1',shareToken:'grant-1',spaceId:'space-1'}};
    const mapped=mapCatalog({catalogKey:'fixture',cards:[{id:'c1',cardKey:'desktop',title:'Desktop',kind:'desktop',primaryStrategy:'detected-platform',sortOrder:0,items:[{id:'i1',cardId:'c1',itemKey:'win',label:'Windows',platform:'windows',architecture:'x64',version:'1.0.0',primaryAction:true,disabled:false,sortOrder:0,downloadSource:source,fileName:'setup.exe',sizeBytes:'1024',contentType:'application/octet-stream'}]}]});
    const item=mapped?.cards[0]?.items[0];
    if(!item) throw new Error('fixture did not map');
    expect(itemDraftFrom(item)).toMatchObject({sourceKind:'drive',driveNodeId:'node-1',driveSpaceId:'space-1',driveShareToken:'grant-1'});
    const raw={version:'v1',product:{id:'desktop',name:'Desktop',version:'1.0.0'},schemaVersion:'2026-05-18.sdkwork-download-catalog.v1',cards:[{id:'c1',title:'Desktop',description:'Desktop downloads',kind:'desktop',primaryActionStrategy:'detected-platform',actions:[{id:'win',label:'Windows',platform:'windows',architecture:'x64',version:'1.0.0',primary:true,href:'drive://spaces/space-1/nodes/node-1',drive:source.drive,fileName:'setup.exe',sizeBytes:1024}]}]};
    const published=JSON.parse(JSON.stringify(raw));
    const refs=readDownloadActionDriveRefs(published);
    expect(refs.size).toBe(1);
    expect(refs.get('c1/win')).toMatchObject({nodeId:'node-1',shareToken:'grant-1',spaceId:'space-1'});
    const cards=applyResolvedDownloadUrls(createCloudRouterDownloadCards((_key,fallback)=>typeof fallback==='string'?fallback:fallback?.defaultValue??'',{catalog:published}),new Map([['c1/win','https://signed.example.test/installer']]),refs);
    expect(cards[0]?.actions[0]?.href).toBe('https://signed.example.test/installer');
    expect(buildDownloadSource({...itemDraftFrom(item)})).toEqual(source);
  });
});
