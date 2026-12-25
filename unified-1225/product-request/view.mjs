import {mountShippingFollowup} from './receipt-followup.mjs?v=20261201-compact-confirmation';
import {validateInterest} from './interest-contract.mjs';
// Reuses promotion presentation classes and operating room bridge, not promotion storage.
let noticeIndex=0;
export async function mountProductRequest({host,request,roomBridge,roomId,isCurrent=()=>true}){
 let alive=true,busy=false,clearShipping=()=>{};const doc=host.ownerDocument,root=doc.createElement('section');root.className='panel section product-request';host.replaceChildren(root);
 const live=()=>alive&&isCurrent(),el=(tag,text)=>{const n=doc.createElement(tag);n.textContent=text;return n;};
 const addClass=(node,name)=>{node.className=name;return node;};
 const message=addClass(el('p','원장 권한과 신청 안내를 확인하고 있습니다.'),'dp-petcuray-status');message.setAttribute('role','status');
 root.className='panel section product-request dp-petcuray-campaign';
 const productLink=(className='')=>{
  const link=el('a','펫큐어레이 보러 가기');link.href='/unified-1225/petcuray-campaign/';link.target='_blank';link.rel='noopener noreferrer';
  if(className)link.className=className;
  else link.style.cssText='display:inline-flex;align-items:center;min-height:44px;color:#2563eb;font-weight:700;text-decoration:underline;text-underline-offset:3px';
  link.setAttribute('aria-label','펫큐어레이 보러 가기 (새 탭)');
  return link;
 };
 const hero=addClass(el('section',''),'dp-petcuray-hero'),heroCopy=addClass(el('div',''),'dp-petcuray-hero-copy');
 const actions=addClass(el('div',''),'dp-petcuray-hero-actions');
 actions.append(productLink('dp-petcuray-action'));
 heroCopy.append(addClass(el('p','닥터펫 · 동물병원 기업 캠페인'),'dp-petcuray-eyebrow'),el('h1','펫큐어레이 체험 신청'),addClass(el('p','펫큐어레이 체험을 시작으로, 병원에 맞는 기업 캠페인과 지원 기회를 만나보세요.'),'dp-petcuray-lead'),actions,addClass(el('p','펫큐어레이 · 동물용 의료기기 · 저출력 레이저 치료기'),'dp-petcuray-product-kind'),addClass(el('p','참여 대상과 제공 조건은 캠페인별로 안내합니다.'),'dp-petcuray-caption'));
 const product=addClass(el('figure',''),'dp-petcuray-product');
 const heroImage=el('img','');heroImage.src='https://cdn.imweb.me/thumbnail/20260327/e3789bcb39605.png';heroImage.alt='펫큐어레이 제품 소개 이미지';heroImage.decoding='async';heroImage.referrerPolicy='no-referrer';
 product.append(heroImage,el('figcaption','제품 이미지는 참고용이며, 캠페인 제공품은 체험용입니다.'));
 hero.append(heroCopy,product);
 const clips=addClass(el('section',''),'dp-petcuray-clips');
 const clipsHead=addClass(el('div',''),'dp-petcuray-clips-head');
 const more=el('a','전체 영상 보기');more.href='/unified-1225/petcuray-campaign/#videos';more.target='_blank';more.rel='noopener noreferrer';
 clipsHead.append(el('h2','캠페인에 참여한 수의사 영상'),more);
 const clipGrid=addClass(el('div',''),'dp-petcuray-clip-grid');
 const clipList=[
  ['LU5xK-7jDH0','20260403/9229b7100c6d3.jpg','동물병원 현장의 PBMT 적용 사례'],
  ['0mJNzdRgs68','20260403/a1ec5225f3fb1.jpg','임상에서 보는 PBMT'],
  ['lZHwMT48ip8','20260825/7b6ae0896e1f6.jpg','병원 치료와 가정 관리의 연결']
 ];
 for(const [id,thumbnail,label] of clipList){
  const link=addClass(el('a',''),'dp-petcuray-clip');link.href='https://www.youtube.com/watch?v='+id;link.target='_blank';link.rel='noopener noreferrer';link.setAttribute('aria-label',label+' 동영상 보기 (새 탭)');
  const image=el('img','');image.src='https://cdn.imweb.me/thumbnail/'+thumbnail;image.alt='';image.loading='lazy';image.width=640;image.height=360;
  const preview=addClass(el('div',''),'dp-petcuray-clip-preview'),play=el('span','▶');play.setAttribute('aria-hidden','true');
  preview.append(image,play);link.append(preview,el('strong',label));clipGrid.append(link);
 }
 clips.append(clipsHead,clipGrid);
 root.append(hero,clips,message);
 const dispose=()=>{alive=false;clearShipping();root.remove();};
 try{
  const room=await roomBridge.select(roomId);if(!live())return{dispose};if(room.kind!=='hospital'||!room.isOwner)throw Error('OWNER_REQUIRED');
  const endpoint='/functions/v1/doctorpet-product-request';
  async function call(path,options){const r=await roomBridge.select(roomId);if(!live()||r.hospitalId!==room.hospitalId||!r.isOwner)throw Error('SCOPE_CHANGED');const a=await request(endpoint+path+'?'+new URLSearchParams({hospitalId:room.hospitalId}),options);if(!live())throw Error('DISPOSED');return a;}
  function showReceipt(r,{fresh=false}={}){
   clearShipping();
   const info=productLink('dp-petcuray-action');
   const badge=addClass(el('span',''),'dp-petcuray-received-label');
   const tick=el('span','✓');tick.setAttribute('aria-hidden','true');
   badge.append(tick,el('span','신청 완료'));
   actions.replaceChildren(info,badge);
   const delivery=addClass(el('section',''),'dp-petcuray-receipt');delivery.hidden=true;
   const saved=addClass(el('p',''),'dp-petcuray-shipping-saved');saved.setAttribute('role','status');
   actions.after(saved);
   root.replaceChildren(hero,delivery,clips);
   let openShipping=null,shippingButton=null;
   if(r.shipping_confirmed!==true){
    shippingButton=addClass(el('button','배송지 입력'),'dp-petcuray-action');shippingButton.type='button';
    delivery.id='dp-petcuray-delivery-'+(++noticeIndex);
    shippingButton.setAttribute('aria-controls',delivery.id);shippingButton.setAttribute('aria-expanded','false');
    actions.append(shippingButton);
    clearShipping=mountShippingFollowup({host:delivery,receipt:r,call,hospitalName:room.name,isCurrent:live,onSaved:()=>{
     shippingButton.remove();delivery.hidden=true;
     info.focus({preventScroll:true});saved.textContent='배송지와 수령 연락처를 저장했습니다.';
    }});
    openShipping=()=>{
     delivery.hidden=false;shippingButton.setAttribute('aria-expanded','true');
     const disclosure=delivery.querySelector('details');disclosure.open=true;
     disclosure.querySelector('summary').focus({preventScroll:true});delivery.scrollIntoView?.({block:'start'});
    };
    shippingButton.addEventListener('click',openShipping);
   }
   if(!fresh)return;
   const dialog=addClass(el('dialog',''),'dp-petcuray-receipt-dialog');
   const heading=addClass(el('h2',''),'dp-petcuray-receipt-title');
   const check=el('span','✓');check.setAttribute('aria-hidden','true');
   heading.id='dp-petcuray-success-'+(++noticeIndex);heading.append(check,el('span','신청이 완료되었습니다'));
   dialog.setAttribute('aria-labelledby',heading.id);
   const controls=addClass(el('div',''),'dp-petcuray-dialog-actions');
   const close=addClass(el('button','닫기'),'dp-petcuray-action');close.type='button';close.autofocus=true;
   let shippingChosen=false;
   close.addEventListener('click',()=>dialog.close());
   controls.append(close);
   if(openShipping){
    const enter=addClass(el('button','배송지 입력'),'dp-petcuray-action primary');enter.type='button';
    enter.addEventListener('click',()=>{shippingChosen=true;dialog.close();openShipping();});
    controls.append(enter);
   }
   dialog.addEventListener('close',()=>{dialog.remove();if(live()&&!shippingChosen)(shippingButton||info).focus({preventScroll:true});});
   dialog.append(heading,controls);root.append(dialog);hero.scrollIntoView?.({block:'start'});dialog.showModal();
  }
  const context=(await call('/context')).data;const list=(await call('/applications')).data||[];const existing=list.find(r=>r.status==='RECEIVED');if(existing){showReceipt(existing);return{dispose};}
  if(!context?.acceptingApplications||!context.notice?.approved||context.notice.intakeMode!=='INTEREST_ONLY'){message.textContent='관심 신청 개인정보 안내를 준비 중입니다. 아직 개인정보를 입력하거나 제출하지 않습니다.';return{dispose};}
  message.textContent='';
  const form=doc.createElement('form');form.className='dp7-form dp-petcuray-apply';form.id='dp-petcuray-apply-'+(++noticeIndex);
 const jump=addClass(el('a','관심 신청 안내 보기'),'dp-petcuray-action primary');jump.href='#'+form.id;actions.append(jump);
 form.append(el('h2','펫큐어레이 관심 신청'),el('p','신청 접수는 제품 선정·제공이나 배송 확정을 뜻하지 않습니다.'));
  form.append(el('p','이 관심 신청에는 추가 이름·전화번호·배송 주소를 입력하지 않습니다. 로그인한 병원과 신청 계정, 동의 및 접수 시각만 기록합니다.'));
  const notice=el('p',context.notice.text);notice.className='dp-interest-notice';notice.id='dp-interest-notice-'+(++noticeIndex);notice.hidden=true;
  const row=el('div','');row.className='dp-interest-consent-row';
  const label=el('label',''),agree=doc.createElement('input');agree.type='checkbox';agree.required=true;label.append(agree,el('span','관심 신청 개인정보 수집·이용 안내에 동의합니다.'));
  const toggle=el('button','안내 보기');toggle.type='button';toggle.className='dp-interest-notice-toggle';toggle.setAttribute('aria-controls',notice.id);toggle.setAttribute('aria-expanded','false');
  toggle.addEventListener('click',()=>{notice.hidden=!notice.hidden;toggle.textContent=notice.hidden?'안내 보기':'안내 접기';toggle.setAttribute('aria-expanded',String(!notice.hidden));});
  row.append(label,toggle);form.append(row,notice);
  const button=el('button','관심 신청 접수');button.type='submit';button.className='primary dp7-btn dp7-btn-primary';form.append(button);root.append(form);
  form.addEventListener('submit',async event=>{event.preventDefault();if(busy||!live()||!form.reportValidity())return;busy=true;button.disabled=true;message.textContent='기존 신청을 확인하고 있습니다.';
   try{const prior=(await call('/applications')).data?.find(r=>r.status==='RECEIVED');if(prior){showReceipt(prior);return;}
    const body=validateInterest({type:'PETCURELAY_PRODUCT_REQUEST',intakeMode:'INTEREST_ONLY',noticeVersion:context.notice.version,consent:agree.checked},context.notice);delete body.shipping;const saved=await call('/applications',{method:'POST',headers:{'content-type':'application/json','idempotency-key':crypto.randomUUID()},body});
    const read=(await call('/applications')).data?.find(r=>r.id===saved.data?.id);if(!read)throw Error('RECEIPT_NOT_CONFIRMED');showReceipt(read,{fresh:saved.replayed!==true});
   }catch{if(live())message.textContent='접수 완료를 확인하지 못했습니다. 내역 확인 전 다시 제출하지 마세요.';}
   // Uncertain requests remain disabled. Reload rechecks the server before offering another submit.
  });
 }catch{if(live())message.textContent='원장 권한 또는 관심 신청 연결을 확인하지 못했습니다. 개인정보는 제출되지 않았습니다.';}
 return{dispose};
}
