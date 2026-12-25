import {readStaffEntry,staffSitePath,staffSiteLogin,selectStaffContext} from './contract.mjs';
import {loadStaffContext} from './adapter.mjs';
import {mountClinicStaffEditor} from './member-entry.mjs?v=20261201-clinic-pilot';

// Page lifecycle only; the existing authenticated client and staff server own
// identity and authorization. No password form or new token storage is created.
export function createStaffPage({host,client,window:win=host.ownerDocument.defaultView,entry:initialEntry,mountEditor=mountClinicStaffEditor}={}){
 const doc=host.ownerDocument;let entry=initialEntry??{},generation=0,abort,view,disposed=false,rechecking=false;
 const node=(tag,text)=>{const el=doc.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
 function reset(){generation++;abort?.abort();abort=new AbortController();view?.dispose();view=null;host.inert=false;host.hidden=false;host.replaceChildren();return generation;}
 function panel(title,message){const outer=node('section'),box=node('div');outer.className='nw-shell';box.className='nw-empty';box.append(node('h1',title),node('p',message));outer.append(box);host.replaceChildren(outer);return box;}
 function link(label,href){const a=node('a',label);a.href=href;a.className='action';return a;}
 function button(label,handler){const b=node('button',label);b.type='button';b.addEventListener('click',handler);return b;}
 function signIn(message='기존 계정으로 로그인한 뒤 승인된 병원 홈페이지를 이용해 주세요.'){
  if(disposed)return;reset();const box=panel('로그인해 주세요',message);box.append(link('기존 계정으로 로그인',staffSiteLogin(entry)),link('직원·권한 관리','/unified-1225/organization/'));
 }
 function unavailable(error){
  if(disposed)return;if((error?.status===401 && error.authRequired !== false)){signIn();return;}reset();
  const off=['STAFF_SITE_RELEASE_OFF','STAFF_SITE_NOT_ADMITTED','SITE_NOT_ADMITTED','STAFF_SITE_INTEGRATION_OFF'].includes(error?.code)||[404,503].includes(error?.status);
  const box=panel(off?'홈페이지 담당자 연결을 확인해 주세요':'현재 병원 권한을 확인해 주세요',off?'현재 이용 가능한 담당자 승인을 확인하지 못했습니다. 병원 원장 또는 운영 담당자에게 확인해 주세요.':'선택한 병원의 소속과 홈페이지 담당자 권한을 다시 확인해 주세요. 저장 결과가 불확실한 요청 기록은 보존합니다.');
  box.append(button('다시 확인',()=>void start()),link('직원·권한 관리','/unified-1225/organization/'));
 }
 async function open(scope,run){
  if(disposed||run!==generation)return;
  const editorRun=reset();
  entry={hospitalId:scope.hospitalId,roomId:scope.roomId,approvalId:scope.approvalId};
  win.history.replaceState(null,'',staffSitePath(entry));const editor=node('section');host.replaceChildren(editor);
  try{
   const mounted=await mountEditor({host:editor,client,entry,enabled:true,signal:abort.signal,isCurrent:()=>!disposed&&editorRun===generation,onDenied:()=>{if(editorRun===generation)unavailable({status:403});}});
   if(disposed||editorRun!==generation){mounted.dispose();return;}view=mounted;
  }catch(error){if(editorRun===generation&&error.name!=='AbortError')unavailable(error);}
 }
 async function start(){
  if(disposed)return;const run=reset();panel('병원 홈페이지를 확인하고 있습니다','현재 소속과 승인된 담당 업무를 불러옵니다.');
  try{
   if(initialEntry===undefined)entry=readStaffEntry(win.location.search);
   if(!await client.restore()){if(run===generation)signIn();return;}
   if(run!==generation)return;
   const context=await loadStaffContext({client,entry,isCurrent:()=>run===generation&&!disposed,signal:abort.signal});
   if(run!==generation)return;
   if(context.contexts.length===0){unavailable({code:'STAFF_SITE_NOT_ADMITTED'});return;}
   if(entry.hospitalId||context.contexts.length===1){await open(selectStaffContext(context.contexts,entry),run);return;}
   const box=panel('담당할 병원을 선택해 주세요','병원에서 승인한 홈페이지만 표시됩니다. 편집과 공개는 각각 부여된 권한으로 이용합니다.');
   for(const scope of context.contexts){const row=node('p'),rights=[scope.permissions.edit?'편집':'',scope.permissions.publish?'공개':''].filter(Boolean).join(' · ');row.append(button(scope.hospitalName+' · '+rights,()=>void open(scope,run).catch(e=>{if(run===generation)unavailable(e);})));box.append(row);}
  }catch(error){if(run!==generation||error.name==='AbortError')return;unavailable(error);}
 }
 async function verifyVisible(){
  if(disposed||!view||rechecking||doc.visibilityState==='hidden')return;
  const run=generation,current=view;rechecking=true;host.inert=true;host.hidden=true;
  try{
   if(!await client.restore()||client.accountId!==current.actorAuthId){if(run===generation)signIn('계정 또는 로그인 상태가 바뀌었습니다. 현재 계정의 병원 권한을 다시 확인해 주세요.');return;}
   if(run===generation)await current.revalidate();
  }catch(error){if(run===generation)unavailable(error);}
  finally{rechecking=false;if(run===generation){host.inert=false;host.hidden=false;}}
 }
 const hide=()=>{if(!disposed){reset();host.inert=false;}};
 const show=event=>{if(event.persisted)void start();};
 const visible=()=>{if(doc.visibilityState!=='hidden')void verifyVisible();};
 win.addEventListener('pagehide',hide);win.addEventListener('pageshow',show);win.addEventListener('focus',verifyVisible);doc.addEventListener('visibilitychange',visible);
 return {start,signIn,verifyVisible,dispose(){if(disposed)return;disposed=true;reset();win.removeEventListener('pagehide',hide);win.removeEventListener('pageshow',show);win.removeEventListener('focus',verifyVisible);doc.removeEventListener('visibilitychange',visible);}};
}
