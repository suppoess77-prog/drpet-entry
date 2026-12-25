import {OPERATING_ORIGIN,PUBLISHABLE_KEY} from '../config.mjs';
import {readCompanySlug,readPublicProfile,renderCompany,PROFILE_UUID,mediaAddress} from '../enterprise-site/profile.mjs?v=20261202-enterprise-apply';
import {CATEGORIES,CAMPAIGNS,businessLink} from '../enterprise-business/shared.mjs?v=20261124-business2';
const host=document.getElementById('company-page');let generation=0,controller=null;
const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;};
function unavailable(title,description,retry=false){const box=el('section',undefined,'trial-entry');box.append(el('p','닥터펫 기업 파트너','trial-eyebrow'),el('h1',title),el('p',description));if(retry){const button=el('button','다시 불러오기','trial-button primary');button.type='button';button.addEventListener('click',()=>void load());box.append(button);}host.replaceChildren(box);}
function inquiryLink(label,profile,item,kind){const a=el('a',label,'trial-button primary');a.href=businessLink({enterpriseId:profile.enterpriseId,...(item?.type?{campaignId:item.id}:item?{productId:item.id}:{}),inquiryKind:kind});return a;}
function catalogue(profile,result){
 if(!profile.enterpriseId)return;
 for(const [key,label]of [['products','제품·서비스'],['campaigns','진행 중인 캠페인']]){const rows=Array.isArray(result[key])?result[key].filter(item=>item?.enterpriseId===profile.enterpriseId&&PROFILE_UUID.test(item.id||'')&&(key==='products'?item.published===true:item.status==='APPROVED')):[];if(!rows.length)continue;const section=el('section',undefined,'company-body');section.append(el('h2',label));const grid=el('div',undefined,'business-grid');for(const item of rows){const card=el('article',undefined,'business-card'),asset=Array.isArray(item.media)?item.media.find(m=>m?.kind==='IMAGE'&&PROFILE_UUID.test(m.assetId||'')):null;if(asset){const image=el('img');image.src=mediaAddress(asset.assetId);image.alt=asset.alt||item.name;image.loading='lazy';image.className='business-photo';card.append(image);}const body=el('div',undefined,'business-card-body');body.append(el('p',key==='products'?CATEGORIES[item.category]||item.category||'제품·서비스':CAMPAIGNS[item.type]||'캠페인','business-category'),el('h3',item.name||item.title),el('p',[...String(item.description||'')].slice(0,220).join(''),'business-description'));if(item.priceText)body.append(el('p',item.priceText,'business-meta'));if(item.benefits)body.append(el('p',[...String(item.benefits)].slice(0,220).join(''),'business-description'));const actions=el('div',undefined,'trial-actions');actions.append(inquiryLink(key==='products'?'제품 문의':'참여·문의',profile,item,key==='products'?'PRODUCT':'CAMPAIGN'));if(key==='products')actions.append(inquiryLink('견적 요청',profile,item,'QUOTE'));body.append(actions);card.append(body);grid.append(card);}section.append(grid);host.append(section);}
 const panel=el('section',undefined,'company-body');panel.append(el('h2','제품 문의와 견적 상담'),el('p','닥터펫이 먼저 문의를 확인하고 답변합니다. 직접 수신 권한이 있는 기업에는 담당 기업이 응답합니다.'));const actions=el('div',undefined,'trial-actions');actions.append(inquiryLink('제품 문의하기',profile,null,'PRODUCT'),inquiryLink('견적 요청하기',profile,null,'QUOTE'));const hall=el('a','기업관 둘러보기','trial-button');hall.href='/unified-1225/enterprise-hall/';actions.append(hall);panel.append(actions);host.append(panel);
}
async function load(){
 const slug=readCompanySlug(location.href);if(!slug){unavailable('기업 소개 주소를 확인해 주세요','기업에서 받은 소개 페이지 링크 전체로 다시 접속해 주세요.');return;}
 const run=++generation;controller?.abort();controller=new AbortController();
 try{
  const response=await fetch(OPERATING_ORIGIN+'/rest/v1/rpc/doctorpet_enterprise_profile',{method:'POST',headers:{apikey:PUBLISHABLE_KEY,'content-type':'application/json'},body:JSON.stringify({p_slug:slug}),credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])});
  if(run!==generation)return;
  if(response.status===404){unavailable('현재 공개된 소개 페이지가 없습니다','기업에서 공개를 준비 중이거나 공개를 중단한 페이지입니다.');return;}
  if(!response.ok)throw Error('기업 소개를 불러오지 못했습니다. 잠시 후 다시 확인해 주세요.');
  const value=await response.json();if(run!==generation)return;const profile=readPublicProfile(value?.profile,slug);renderCompany(host,profile);catalogue(profile,value);document.title=profile.displayName+' | 닥터펫 기업 파트너';
 }catch(error){if(run===generation&&error.name!=='AbortError')unavailable('연결을 잠시 확인해 주세요',error.message||'기업 소개를 불러오지 못했습니다.',true);}
}
window.addEventListener('pagehide',()=>{generation++;controller?.abort();});window.addEventListener('pageshow',event=>{if(event.persisted)void load();});void load();
