import{projectHospitalPromotion}from'./exact/hospital-only.mjs';
import{simplifyHospitalPromotionHeader}from'./exact/embedded-header.mjs?v=20261203-owner-align';
import{serializeRoomChecks}from'./serialized-room-bridge.mjs';
import{createOperatingSubmitView}from'./submit-view.mjs';
import{createSubmitVerified}from'./submit-contract.mjs';
import{createOperatingPromotionReader}from'./read-contract.mjs?v=20261218-owner-room';
import{createPromotionDraft}from'./ui/rooms/influencer-model.mjs';
import{mountPromotionApplications}from'./application-list.mjs';
import{template}from'./exact/template.mjs';
import{mountPresentation}from'./exact/presentation.mjs?v=20261202-owner-promo-only';
import{mountExactDirectory}from'./exact/directory-adapter.mjs';
import{connectExactHospitalForm}from'./exact/form-bridge.mjs?v=20261202-owner-promo-only';
import{publicSources}from'./exact/public-sources.mjs';
export async function mountOriginalPromotion({host,client,roomBridge,roomId,onOpenApplications,onLayoutReady,isCurrent=()=>true}){
 let alive=true,directory=null,applicationView=null,listReader=null;const live=()=>alive&&isCurrent()&&client.signedIn===true;
 const readBridge=serializeRoomChecks(roomBridge,live),reader=createOperatingPromotionReader({client,roomBridge:readBridge,roomId});
 const doc=host.ownerDocument,container=doc.createElement('div');host.replaceChildren(container);
 const dispose=()=>{alive=false;directory?.dispose();reader.clear();applicationView?.dispose();listReader?.clear();container.remove();};
 const intro=doc.createElement('section');intro.className='owner-page-head';
 const title=doc.createElement('h1'),description=doc.createElement('p');
 title.textContent='인플루언서 병원 홍보 신청';description.textContent='홍보체험단을 살펴보고 병원 홍보를 신청할 수 있어요.';
 intro.append(title,description);container.append(intro);
 if(live())onLayoutReady?.();
 try{
  const {room,canRequest,contextUnavailable}=await reader.initial();if(!live())return{dispose};
  if(!live())return{dispose};container.innerHTML=template;const root=container.querySelector('#dp7-root');
  if(room.kind==='hospital'&&room.isOwner===true){const heading=root.querySelector('#dp7-title');if(heading)heading.textContent='인플루언서 병원 홍보 신청';}
  const style=doc.createElement('link');style.rel='stylesheet';style.href=new URL('./exact/supporters.css',import.meta.url).href;root.prepend(style);
  // Existing verified submission styling is confined to its required notice/error controls.
  const consentStyle=doc.createElement('link');consentStyle.rel='stylesheet';consentStyle.href=new URL('./exact/live-controls.css?v=20261218-owner-room',import.meta.url).href;root.prepend(consentStyle);
  root.querySelectorAll('img[src]').forEach(n=>n.src=new URL('./exact/'+n.getAttribute('src'),import.meta.url).href);
  const banner=root.querySelector('.dp7-preview-bar');banner.firstElementChild.textContent='닥터펫 서포터즈 홍보 지원';banner.lastElementChild.textContent=canRequest?'확인된 병원 명의 신청 · 기존 개인정보 안내와 접수 절차 유지':'명단 열람 · 병원 신청은 승인된 원장 권한 확인 후 이용';
  root.querySelectorAll('[data-fill]').forEach(n=>n.hidden=true);
  root.querySelectorAll('[data-dialog="guide"]').forEach(n=>{if(n.firstChild?.nodeType===3)n.firstChild.textContent='서비스 이용 안내 ';});
  root.querySelector('#dp7-enterprise-form .dp7-form-privacy p').textContent='기업 명의 신청과 개인정보 동의는 운영 연결 준비 중입니다. 현재 기업 양식은 전송하지 않습니다.';
  if(!canRequest)root.querySelector('#dp7-hospital-form .dp7-form-privacy p').textContent='현재 방의 병원 명의 신청 권한이 확인되지 않았습니다. 개인정보를 전송하지 않습니다.';
  root.querySelectorAll('[data-clear]').forEach(n=>n.addEventListener('click',()=>{if(live())n.closest('form')?.reset();}));
  root.querySelector('.dp7-aside-note').textContent='기본 홍보 지원과 별도 비용을 구분합니다. 개인정보 안내·권한·접수 결과는 실제 연결 상태를 확인해 주세요.';
  if(!canRequest)root.querySelector('#dp7-hospital-disconnected').textContent=contextUnavailable?'신청 권한 확인 서버에 연결하지 못했습니다. 잠시 후 이 메뉴를 다시 열어 주세요.':'현재 방에서는 병원 명의 신청 권한이 확인되지 않았습니다. 승인된 병원방의 원장 권한으로 이용해 주세요.';
  root.querySelector('#dp7-enterprise-disconnected').textContent='기업 명의 접수는 운영 연결 준비 중입니다. 병원 명의로 대신 전송하지 않습니다.';
  if(contextUnavailable&&room.kind==='hospital'&&room.isOwner===true){
   const retry=doc.createElement('button');retry.type='button';retry.className='dp7-btn';retry.textContent='병원 신청 권한 다시 확인';
   retry.addEventListener('click',async()=>{
    if(!live()||retry.disabled)return;
    retry.disabled=true;
    try{
     const verified=await reader.initial();if(!live())return;
     if(verified.canRequest){doc.defaultView.location.reload();return;}
     retry.textContent='신청 권한을 확인하지 못했습니다. 다시 확인';
    }catch{if(live())retry.textContent='연결을 확인한 뒤 다시 시도해 주세요.';}
    finally{if(live())retry.disabled=false;}
   });
   root.querySelector('#dp7-hospital-form').before(retry);
  }
  const pill=root.querySelector('#dp7-apply .dp7-pill');pill.textContent=canRequest?'병원 명의 확인됨':'병원 신청 권한 확인 필요';
  if(!canRequest)root.querySelectorAll('#dp7-subject-badge,#dp7-hospital-panel .dp7-pill,#dp7-hospital-form .dp7-pill').forEach(item=>{item.textContent='병원 신청 권한 확인 필요';});
  const hospitalHint=root.querySelector('#dp7-subject-hint');hospitalHint.textContent=canRequest?room.name+' · 서버에서 확인된 병원 명의로 신청합니다.':'수의사 개인방이나 다른 방의 권한으로 병원 명의 신청을 할 수 없습니다.';
  const businessNote=root.querySelector('.dp7-business-note');if(businessNote)businessNote.textContent='기업 가입·입점·홍보 신청은 각각 별도 절차이며 현재 기업 접수는 연결 준비 중입니다.';
  const listHost=doc.createElement('section');listHost.className='dp7-live-list';listHost.hidden=true;root.querySelector('#dp7-apply').append(listHost);
  const openApplications=receiptId=>{if(!live())return;if(canRequest&&typeof onOpenApplications==='function'){onOpenApplications(receiptId);return;}listHost.hidden=false;if(!canRequest){listHost.textContent=contextUnavailable?'권한 확인에 연결하지 못해 신청 내역은 표시하지 않았습니다.':'현재 방에서 확인할 수 있는 신청 내역이 없습니다. 병원 명의 권한을 확인한 뒤 다시 열어 주세요.';}listHost.scrollIntoView({block:'start'});};
  simplifyHospitalPromotionHeader(root,room);
  const hospitalOnly=projectHospitalPromotion(root,room);
  mountPresentation(root,{onApplications:openApplications,isCurrent:live,hospitalOnly});
  directory=mountExactDirectory(root,publicSources,{assetBase:new URL('../influencers032/rooms/',import.meta.url).href,isCurrent:live});
  if(canRequest){listReader=createOperatingPromotionReader({client,roomBridge:readBridge,roomId});applicationView=mountPromotionApplications({host:listHost,reader:listReader,subjectId:room.hospitalId,isCurrent:live});}
  const submitVerified=createSubmitVerified({client,reader,subjectId:room.hospitalId,isCurrent:live});
  await connectExactHospitalForm(root,{room,canRequest,client,hospitalOnly,isCurrent:live,createDraft:createPromotionDraft,readFields:form=>Object.fromEntries(new FormData(form)),createView:()=>createOperatingSubmitView({client,reader,subjectId:room.hospitalId,isCurrent:live,submitVerified,refreshApplications:id=>applicationView?.refresh(id),onOpenApplications:openApplications})});
 }catch{if(live())container.textContent='이 공간의 이용 권한을 확인하지 못했습니다. 내 방을 다시 확인해 주세요.';}
 return{dispose};
}
