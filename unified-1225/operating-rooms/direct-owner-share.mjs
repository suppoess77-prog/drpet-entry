import {clinicCareShareHref} from '../clinic-care-share-links.mjs?v=20261203-care-noslash';
const eziClinic='386000001020110005';
const site='https://drpet.kr';
export async function verifyEziGuardianShare(fetcher=fetch,{signal,clinic=eziClinic,hospitalName='이지동물의료센터'}={}){
 if(!/^[0-9]{18}$/.test(clinic))return null;
 const endpoint=site+'/api/direct-care/availability?clinic='+clinic;
 const response=await fetcher(endpoint,{cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal});
 if(!response.ok)return null;
 const state=await response.json();
 if(state?.clinic!==clinic||state.homepagePublished!==true||state.ownerRoleReady!==true||state.enabled!==true)return null;
 const url=clinicCareShareHref(clinic);
 return {url,notice:['안녕하세요, '+hospitalName+'입니다.','24시 보호자 건강관리실에서 우리 아이 상태나 진료·예약 질문을 남겨 주세요. 병원에서 확인하고 답해드려요.','처음 이용하신다면 보호자 이름과 휴대전화 번호, 반려동물 정보를 등록해 주세요.',url].join('\n\n')};
}
export function mountEziGuardianShare(section,{isCurrent,signal,fetcher,clipboard,navigate,clinic=eziClinic,hospitalName='이지동물의료센터',publicationPending=false}={}){
 const doc=section.ownerDocument,create=(tag,text,parent)=>{const el=doc.createElement(tag);el.textContent=text;parent.append(el);return el;};
 const box=create('section','',section);box.className='gc-panel';
 create('small','보호자 안내',box);create('h2','보호자 건강관리실 공유',box);
 const label=create('label','공개 건강관리실 주소',box),field=create('input','',label);
 field.type='url';field.readOnly=true;field.hidden=true;
 const guide=create('p','',box);guide.className='gc-owner-share-preview';guide.dataset.gcSharePreview='';guide.hidden=true;
 const actions=create('div','',box);actions.className='gc-actions';
 const button=title=>{const b=create('button',title,actions);b.className='gc-button';b.type='button';b.disabled=true;return b;};
 const link=button('링크 복사'),note=button('안내 문구 복사'),open=button('공개 건강관리실 열기');
 const preview=button('보호자 화면 미리보기');preview.disabled=preview.hidden=clinic!==eziClinic;
 const modal=create('dialog','',box);modal.setAttribute('aria-label','이지 보호자 화면 미리보기');
 modal.style.cssText='padding:10px;width:min(98vw,900px);max-width:none;max-height:95dvh;border:1px solid #d6e4ff;border-radius:16px';
 preview.onclick=()=>{
  if(!live()||modal.open)return;
  const close=create('button','미리보기 닫기',modal);close.type='button';close.className='gc-button';close.onclick=()=>modal.close();
  const frame=create('iframe','',modal);frame.title='이지동물의료센터 보호자 화면';frame.setAttribute('sandbox','');
  frame.referrerPolicy='no-referrer';frame.src='/unified-1225/guardian-care/ezi-preview/';
  frame.style.cssText='display:block;width:100%;height:72dvh;border:0;margin-top:8px';
  modal.showModal();
 };
 modal.addEventListener('close',()=>{modal.replaceChildren();if(live())preview.focus();});
 const status=create('p','등록 링크를 확인하고 있어요.',box);status.setAttribute('role','status');
 if(publicationPending){status.textContent='홈페이지를 공개하면 이곳에 병원별 보호자 등록 주소가 표시돼요.';preview.hidden=true;return;}
 const manual=create('textarea','',box);manual.readOnly=true;manual.hidden=true;manual.setAttribute('aria-label','직접 복사할 안내 문구');
 let share=null,checkedAt=0;
 const live=()=>isCurrent()&&!signal?.aborted;
 function update(result){
  if(!live())return;
  share=result;checkedAt=Date.now();field.value=share?.url||'';if(!share)manual.hidden=true;field.hidden=!share;
  guide.textContent=share?.notice||'';guide.hidden=!share;
  for(const control of [link,note,open])control.disabled=!share;
  if(!share)status.textContent='공개 등록이 열리면 이곳에서 주소를 복사할 수 있어요.';
  else if(status.textContent==='등록 링크를 확인하고 있어요.'||status.textContent==='공개 등록이 열리면 이곳에서 주소를 복사할 수 있어요.')status.textContent='';
 }
 async function read(){
  try{return await verifyEziGuardianShare(fetcher,{clinic,hospitalName,signal:signal?AbortSignal.any([signal,AbortSignal.timeout(5000)]):AbortSignal.timeout(5000)});}
  catch{return null;}
 }
 async function perform(mode){
  if(!live()||!share)return;
  if(Date.now()-checkedAt>30000){update(null);void read().then(update);return;}
  const verified=share;
  if(mode==='open'){navigate(verified.url);return;}
  const text=mode==='note'?verified.notice:verified.url;
  try{
   await clipboard.writeText(text);
   if(live()){manual.hidden=true;status.textContent=mode==='note'?'안내 문구와 주소를 복사했어요.':'공개 건강관리실 주소를 복사했어요.';}
  }catch{if(live()){
   const target=mode==='note'?manual:field;target.value=text;target.hidden=false;target.focus();target.select();
   status.textContent=mode==='note'?'선택된 안내 문구를 직접 복사해 주세요.':'선택된 주소를 직접 복사해 주세요.';
  }}
 }
 link.onclick=()=>perform('link');note.onclick=()=>perform('note');open.onclick=()=>perform('open');
 void read().then(update);
 const timer=doc.defaultView?.setInterval(()=>void read().then(update),15000);
 if(timer)signal?.addEventListener('abort',()=>doc.defaultView.clearInterval(timer),{once:true});
}
