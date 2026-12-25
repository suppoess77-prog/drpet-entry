import {namedHref} from './public.mjs?v=3';
import {mountVetInbox} from './individual-care.mjs?v=1';
import {OPERATING_ORIGIN,PUBLISHABLE_KEY} from '../config.mjs';
import {createOnboardingClient} from '../login/client.mjs?v=20261216-vet-inbox';
const $=id=>document.getElementById(id);
const fields=['intro','areas','postTitle','post'];
let storage;try{storage=sessionStorage;}catch{}
const client=createOnboardingClient({origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,storage,onExpire:()=>close('로그인이 만료됐어요. 다시 로그인해 주세요.')});
let data=null,busy=false,careView=null,careGeneration=0;
const root=$('preview').attachShadow({mode:'open'});
root.addEventListener('click',e=>{const link=e.target.closest?.('a[href^="#"]');const target=link&&root.getElementById(link.getAttribute('href').slice(1));if(!target)return;e.preventDefault();const menu=link.closest('details');if(menu)menu.open=false;target.scrollIntoView({block:'start'});});
function clearCare(){careGeneration++;careView?.dispose?.();careView=null;$('careInboxHost').replaceChildren();}
function close(msg){clearCare();data=null;$('workspace').hidden=true;root.replaceChildren();for(const k of fields)$(k).value='';$('editName').value='';$('gate').hidden=false;$('gateStatus').textContent=msg;}
function screen(name){
 if(!data||busy)return;
 for(const k of ['management','edit','review','careSection'])$(k).hidden=k!==name;
 for(const [id,k] of [['homeTab','management'],['editTab','edit'],['viewTab','review'],['careTab','careSection']])$(id).setAttribute('aria-pressed',String(k===name));
 if(name==='careSection'){showCare();return;}
 clearCare();
 if(name==='review'){renderPublication();
  root.replaceChildren($('previewTemplate').content.cloneNode(true));
  for(const n of root.querySelectorAll('[data-person]'))n.textContent=data.name;
  root.querySelector('[data-intro]').textContent=data.publicContent.intro||'보호자와 함께 반려동물의 건강한 일상을 이어갑니다.';
  const areas=data.publicContent.areas.split(',').map(x=>x.trim()).filter(Boolean);
  root.querySelector('[data-areas-section]').hidden=!areas.length;
  for(const a of root.querySelectorAll('[data-interest-link]'))a.hidden=!areas.length;
  for(const word of areas){const c=document.createElement('div'),h=document.createElement('h3');c.className='care-card';h.textContent=word;c.append(h);root.querySelector('[data-areas]').append(c);}
  root.querySelector('[data-post-section]').hidden=!data.publicContent.postTitle||!data.publicContent.post;
  root.querySelector('[data-post-title]').textContent=data.publicContent.postTitle;
  root.querySelector('[data-post]').textContent=data.publicContent.post;
  if(data.publication?.publishedAt)for(const a of root.querySelectorAll('a[href="./care/"]'))a.href=namedHref(data.publication.slug,true);
 }
}
function showCare(){
 clearCare();
 const run=careGeneration, account=client.accountId;
 const current=()=>run===careGeneration&&client.signedIn&&client.accountId===account&&!$('careSection').hidden;
 careView=mountVetInbox($('careInboxHost'),{request:input=>client.vetCare(input),isCurrent:current});
 const link=$('careShareLink');
 link.hidden=!data.publication?.publishedAt;
 if(!link.hidden)link.href=namedHref(data.publication.slug,true);else link.removeAttribute('href');
}
function renderPublication(){
 const pub=data?.publication,on=Boolean(pub?.publishedAt);
 $('publicationLabel').textContent=on?'공유할 수 있어요':'첫 저장 전';
 $('publicationSummary').textContent=on?'두 주소는 로그인 없이 열려요. 공유는 직접 선택할 수 있어요.':'홈페이지를 저장하면 별도 공개 버튼 없이 공유 주소가 생겨요.';
 $('firstSave').hidden=on;$('publishConsent').required=!on;$('publicationStatus').textContent='';
 $('missingLinks').hidden=on;$('publicLinks').hidden=!on;$('withdrawLinks').hidden=!on;
 if(on){$('publishedHome').href=namedHref(pub.slug);$('publishedCare').href=namedHref(pub.slug,true);}
}
function apply(result){
 data=result;
 $('accountName').textContent=result.name;
 for(const n of document.querySelectorAll('[data-name]'))n.textContent=result.name;
 $('editName').value=result.name;
 for(const k of fields)$(k).value=result.publicContent[k];
 $('savedAt').textContent=result.publication?.publishedAt?'마지막 저장: '+new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'short'}).format(new Date(result.publication.publishedAt)):'소개 없이도 시작할 수 있어요.';
}
$('homeTab').onclick=()=>screen('management');
$('frontEdit').onclick=$('reviewEdit').onclick=$('editTab').onclick=()=>screen('edit');
$('frontPreview').onclick=$('viewTab').onclick=$('managePublication').onclick=()=>screen('review');
$('frontCare').onclick=$('careTab').onclick=()=>{if($('careSection').hidden)screen('careSection');};
$('editor').onsubmit=async event=>{
 event.preventDefault();if(!data||busy)return;
 const run=generation;busy=true;$('save').disabled=true;$('status').textContent='홈페이지를 저장하고 있어요.';
 try{
  const draft=Object.fromEntries(fields.map(k=>[k,$(k).value]));
  const result=await client.vetPersonalHome({op:'savePublic',draft,consent:$('publishConsent').checked});
  if(run!==generation)return;
  apply(result);$('publishConsent').checked=false;busy=false;screen('review');$('status').textContent='저장했어요. 홈페이지와 24시 건강관리실 링크가 열려요.';
 }catch(e){if(run===generation)$('status').textContent=e.message||'저장하지 못했어요.';}finally{busy=false;$('save').disabled=false;}
};
$('unpublish').onclick=async()=>{
 if(!data||busy)return;
 const run=generation;busy=true;$('unpublish').disabled=true;
 try{
  const result=await client.vetPersonalHome({op:'unpublish'});
  if(run!==generation)return;
  apply(result);renderPublication();$('publicationStatus').textContent='두 링크를 닫았어요.';
 }catch(e){if(run===generation)$('publicationStatus').textContent=e.message||'링크를 닫지 못했어요.';}
 finally{busy=false;$('unpublish').disabled=false;}
};
function bindCopy(button,link,label){
 $(button).onclick=async()=>{try{await navigator.clipboard.writeText($(link).href);$('publicationStatus').textContent=label+' 주소를 복사했어요.';}catch{$('publicationStatus').textContent='복사가 안 됐어요. 링크를 열어 주소를 복사해 주세요.';}};
}
bindCopy('copyPublished','publishedHome','홈페이지');
bindCopy('copyCare','publishedCare','24시 건강관리실');
let generation=0;
async function open(){
 const run=++generation;
 close('승인된 수의사 계정을 확인하고 있어요.');
 try{
  if(!await client.restore())throw Error('닥터펫에 로그인한 뒤 수의사방에서 열어 주세요.');
  const result=await client.vetPersonalHome({op:'load'});
  if(run!==generation)return;
  $('gate').hidden=true;$('workspace').hidden=false;$('status').textContent='';apply(result);renderPublication();screen(new URL(location.href).searchParams.get('view')==='care'?'careSection':'management');
 }catch(e){if(run===generation)close(e.message||'내 홈페이지를 열 수 없어요.');}
}
window.addEventListener('pagehide',()=>{generation++;close('승인된 수의사 계정을 확인하고 있어요.');});
window.addEventListener('pageshow',ev=>{if(ev.persisted)void open();});
void open();
