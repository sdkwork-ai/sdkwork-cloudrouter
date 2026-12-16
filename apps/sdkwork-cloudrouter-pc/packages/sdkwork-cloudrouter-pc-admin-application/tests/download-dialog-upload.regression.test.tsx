/* @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createPortal } from 'react-dom';
import type { DownloadCatalogMessages } from '../src/types/download-catalog-messages';
const fixture = {sourceKinds:{url:'URL',drive:'Drive'},fields:{uploadError:'上传失败',uploadHint:'提示',uploadInvalidType:'类型无效'}};
const copy=new Proxy({sourceKinds:fixture.sourceKinds,fields:fixture.fields,statuses:{} as Record<string,string>,platforms:{} as Record<string,string>,architectures:{} as Record<string,string>,providers:{} as Record<string,string>}, {get:(target,key)=>key in target?target[key]:''}) as unknown as DownloadCatalogMessages;
function Provider({children}:{children:React.ReactNode}){return <>{children}</>;}

const uploadCtl: { upload: ReturnType<typeof vi.fn>; reset: ReturnType<typeof vi.fn>; progress: {percent:number}|null } = { upload: vi.fn(), reset: vi.fn(), progress: null };
vi.mock('@sdkwork/cloudroutes-pc-commons/runtime', async (importOriginal) => ({...(await importOriginal<typeof import('@sdkwork/cloudroutes-pc-commons/runtime')>()),useCloudRouterUpload:()=>({...uploadCtl,isUploading:false,error:null})}));
// The installed UI primitives are prebundled from a resolved shared pnpm store. Only the
// portal-owning Modal is made synchronous in this test without touching other primitives.
vi.mock('@sdkwork/ui-pc-react', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  const PortalContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(function PortalContent(props, ref) {
    return createPortal(<div ref={ref} role="dialog" {...props} />, document.body);
  });
  const Plain = ({as:Tag='div',children,...props}:any)=>React.createElement(Tag,props,children);
  return { ...actual, Modal:({children}:{children:React.ReactNode})=><>{children}</>, ModalContent:PortalContent, ModalOverlay:()=>null, ModalTitle:React.forwardRef<HTMLHeadingElement,React.HTMLAttributes<HTMLHeadingElement>>((props,ref)=><h2 ref={ref} {...props}/>), ModalDescription:React.forwardRef<HTMLParagraphElement,React.HTMLAttributes<HTMLParagraphElement>>((props,ref)=><p ref={ref} {...props}/>), ModalClose:Plain };
});
import { DownloadItemEditorDialog } from '../src/components/DownloadCatalogDialogs';

afterEach(() => { cleanup(); uploadCtl.upload.mockReset(); uploadCtl.reset.mockReset(); });
const fixtureUploaded = {drive:{nodeId:'installer-node',shareToken:'installer-grant',spaceId:'installer-space'},file:{sizeBytes:7,name:'CloudRouter-Setup.exe',contentType:'application/octet-stream'}};
async function renderDialog(){const onSubmit=vi.fn();const {baseElement}=render(<Provider><DownloadItemEditorDialog open mode="create" surface="desktop" busy={false} messages={copy} existingItems={[]} onClose={()=>{}} onSubmit={onSubmit}/></Provider>);return {onSubmit,baseElement};}
function pick(input:HTMLInputElement, name:string){const f=new File(['install'],name,{type:'application/octet-stream'});Object.defineProperty(input,'files',{configurable:true,value:[f]});input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));}

describe('installer dialog upload timing and source', () => {
 it('does not leak a late upload into a URL-mode draft', async () => {
   let resolve!: (value: typeof fixtureUploaded) => void;
   uploadCtl.upload.mockReturnValue(new Promise(r=>{resolve=r}));
   const {baseElement}=await renderDialog();const source=fixture.sourceKinds.drive;
   await act(async()=>{await Promise.resolve()});
   await act(async()=>{fireEvent.click(screen.getByRole('radio',{name:source}))});
   const input=screen.getByRole('radio',{name:source}).closest('.space-y-3')?.querySelector<HTMLInputElement>('input[type="file"]');
   if(!input)throw Error('the visible Drive source did not expose an upload input');
   pick(input,'CloudRouter-Setup.exe');await waitFor(()=>expect(uploadCtl.upload).toHaveBeenCalledTimes(1));
   fireEvent.click(screen.getByRole('radio',{name:fixture.sourceKinds.url}));resolve(fixtureUploaded);
   await waitFor(()=>expect(baseElement.querySelectorAll('input[type="radio"]').length).toBe(2));
   expect(baseElement.querySelectorAll('input[type="file"]').length).toBe(0);
   expect((screen.getByRole('radio',{name:fixture.sourceKinds.url}) as HTMLInputElement).checked).toBe(true);
   expect((baseElement.querySelector('input[value="installer-node"]') as HTMLInputElement|null)).toBeNull();
 });
 it('drops a failed in-flight upload when the source is switched so a later retry does not show its error',async()=>{
   let reject!: (error: Error) => void;
   uploadCtl.upload.mockReturnValue(new Promise((_resolve,rejectOld)=>{reject=rejectOld}));
   const {baseElement}=await renderDialog();const drive=fixture.sourceKinds.drive;
   await act(async()=>{fireEvent.click(screen.getByRole('radio',{name:drive}))});
   const input=screen.getByRole('radio',{name:drive}).closest('.space-y-3')?.querySelector<HTMLInputElement>('input[type="file"]');
   if(!input)throw Error('no Drive upload input');pick(input,'CloudRouter-Setup.exe');
   await waitFor(()=>expect(uploadCtl.upload).toHaveBeenCalledTimes(1));
   await act(async()=>{fireEvent.click(screen.getByRole('radio',{name:fixture.sourceKinds.url}))});
   await act(async()=>{reject(new Error('old upload failed'))});
   await act(async()=>{fireEvent.click(screen.getByRole('radio',{name:drive}))});
   expect(baseElement.querySelector('[role="alert"]')).toBeNull();
 });
 it('accepts the same selected compatibility file again in Drive mode',async()=>{
   const uploaded=fixtureUploaded;
   uploadCtl.upload.mockResolvedValue(uploaded);
   const {baseElement}=await renderDialog();
   await act(async()=>{await Promise.resolve()});
   const source=fixture.sourceKinds.drive;
   await act(async()=>{fireEvent.click(screen.getByRole('radio',{name:source}))});
   const getInput=()=>screen.getByRole('radio',{name:source}).closest('.space-y-3')?.querySelector<HTMLInputElement>('input[type="file"]');
   let input=getInput();if(!input)throw Error('no upload input');pick(input,'CloudRouter-Setup.exe');
   await waitFor(()=>expect(baseElement.querySelector('input[value="installer-node"]')).not.toBeNull());
   expect(input.value).toBe('');
   input=getInput()!;pick(input,'CloudRouter-Setup.exe');
   await waitFor(()=>expect(uploadCtl.upload).toHaveBeenCalledTimes(2));
   await waitFor(()=>expect(uploadCtl.reset).toHaveBeenCalledTimes(2));
 });
});
