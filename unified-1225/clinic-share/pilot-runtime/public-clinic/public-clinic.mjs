import {publishedIntro} from '../published-intro.mjs';
import {readClinicBaseline} from '../../../clinic-baseline-public.mjs?v=20261202-angri';
import {sharedClinicIdForSlug} from '../../../clinic-public-navigation.mjs?v=20261217-clinic-discovery';
import {bindMobileFullView} from './mobile-fullscreen.mjs?v=20261128-mobile-native-control';
import { mountApprovedHomepage, homepageModel, clinicPhoneLabel, publicClinicContact } from '../approved-homepage.mjs?v=20261218';
import { OPERATING_ORIGIN, PUBLISHABLE_KEY } from '../config.mjs';
import {appendClinicServices,appendClinicMap,clinicCareHref,readPrivateChatHash} from '../clinic-homepage-services.mjs?v=20261218';
import {publicDirectEntry} from './care/direct-entry.mjs?v=20261218';
import {readPublishedClinicMedia} from './media-reader.mjs?v=20261215-video2';
import {mountSharedHeroVideo} from './shared-hero-video.mjs?v=20261215-video';

const easyClinic = '386000001020110005';
const twentyFiveClinic = '310000001019980001';

export function publicClinicId(search) {
  const ids = new URLSearchParams(search).getAll('clinic');
  if (ids.length !== 1) return null;
  return /^[0-9]{18}$/.test(ids[0]) ? ids[0] : null;
}

// Navigation context only; never a submission or an authorization grant.
export function healthGuideHref(managementId) {
  return clinicCareHref(managementId);
}

export async function readPublicClinic(search, fetchImpl = fetch) {
  const managementId = publicClinicId(search);
  if (managementId !== easyClinic) return null;
  const url = new URL('/rest/v1/rpc/doctorpet_public_clinic_card_v1', OPERATING_ORIGIN);
  url.searchParams.set('p_management_id', managementId);
  const response = await fetchImpl(url, {
    method: 'GET',
    headers: { apikey: PUBLISHABLE_KEY, accept: 'application/json' },
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) return null;
  const card = await response.json();
  if (!card || typeof card !== 'object' || Array.isArray(card) ||
      Object.keys(card).sort().join(',') !== 'address,managementId,name,phone' ||
      card.managementId !== managementId || typeof card.name !== 'string' || !card.name.trim() ||
      typeof card.address !== 'string' || typeof card.phone !== 'string') return null;
  return card;
}

export async function readPublishedPublicClinic(search, fetchImpl = fetch) {
  const managementId = publicClinicId(search); if (!managementId) return null;
  const reader = managementId === twentyFiveClinic
    ? 'doctorpet_public_homepage_by_clinic_v1'
    : managementId === easyClinic ? 'doctorpet_public_homepage_ez_v1' : 'doctorpet_approved_care_homepage_v1';
  const url = new URL('/rest/v1/rpc/' + reader, OPERATING_ORIGIN);
  url.searchParams.set('p_management_id', managementId);
  const response = await fetchImpl(url, { method:'GET', headers:{apikey:PUBLISHABLE_KEY,accept:'application/json'}, credentials:'omit', cache:'no-store', redirect:'error', referrerPolicy:'no-referrer', signal:AbortSignal.timeout(8000) });
  if (!response.ok) return null;
  const value = await response.json();
  if (!value || Object.keys(value).sort().join(',') !== 'address,careAreas,hours,introduction,managementId,name,notice,phone,revision' || value.managementId !== managementId || !Number.isSafeInteger(value.revision) || value.revision < 1) return null;
  try { homepageModel(value); } catch { return null; }
  return value;
}

function renderPublished(doc, section, published, fetchImpl=fetch, resolveCare=publicDirectEntry,{baseline=false,mediaRead=null}={}) {
  published=publicClinicContact(publishedIntro(published));
  const host = doc.createElement('section');
  host.id = 'clinic-published-homepage';
  if(published.managementId==='303000001020040004')host.dataset.compactClinicCopy='';
  if(doc.defaultView?.location?.pathname.replace(/\/$/,'')==='/unified-1225/clinic-homepage'){
    doc.title=published.name+' | 동물병원 홈페이지';
    doc.querySelector('meta[name=description]')?.setAttribute('content',[published.name,published.address,'진료 안내와 오시는 길'].filter(Boolean).join(' · '));
  }
  host.hidden = true;
  doc.body?.classList.add('has-published-clinic');
  section.after(host);
  const directoryOrigin='https://drpet.kr';
  const stylesheet=new URL('./published.css?v=20261215-video',import.meta.url).href;
  const readingAddress=new URL('/unified-1225/public-clinic/guardian-reading/',directoryOrigin);
  readingAddress.searchParams.set('clinic',published.managementId);
  readingAddress.searchParams.set('v','public770');
  const readingShortcut={href:readingAddress.href,detail:'강아지·고양이 건강정보 770편'};
  let inviteHash=doc.defaultView?.location?.hash??'',directCareHref=null;
  const careLink=()=>{const hash=doc.defaultView?.location?.hash??'';if(!['#home','#about','#care','#health','#contact','#gallery','#notice','#clinic-notices'].includes(hash))inviteHash=hash;return (!readPrivateChatHash(inviteHash,{clinicId:published.managementId})&&directCareHref)||clinicCareHref(published.managementId,{privateHash:inviteHash});};
  const status=doc.querySelector('#clinic-status');
  let unbindFullView=()=>{};
  function renderStyled(options){
    unbindFullView();
    host.hidden=true;
    if(status)status.textContent='';
    const view=mountApprovedHomepage(host,published,{stylesheet,careLink,readingShortcut,...options});
    const css=host.shadowRoot.querySelector('link[rel=stylesheet]');
    const menu=host.shadowRoot.querySelector('.mobile-menu');
    if(menu){
      const button=doc.createElement('button'),hint=doc.createElement('p'),tools=doc.createElement('div');
      tools.className='public-mobile-fullview';button.type='button';button.hidden=true;
      hint.hidden=true;hint.setAttribute('role','status');tools.append(button,hint);
      menu.before(tools);unbindFullView=bindMobileFullView(doc,button,hint,host);
    }
    const ready=()=>{if(host.isConnected&&css?.isConnected){if(status)status.textContent='';host.hidden=false;}};
    const failed=()=>{if(host.isConnected&&css?.isConnected&&status){status.textContent='홈페이지 화면을 불러오지 못했습니다. 새로고침해 주세요.';}};
    css?.addEventListener('load',ready,{once:true});
    css?.addEventListener('error',failed,{once:true});
    return view;
  }
  let view=renderStyled({});
  const established=[twentyFiveClinic,easyClinic].includes(published.managementId);
  let services=established?appendClinicServices(host,published,{directRegistration:true}):null;appendClinicMap(host,published);
  const syncDirectLinks=()=>{
    if(!host.isConnected||!directCareHref||careLink()!==directCareHref)return;
    for(const link of [...host.shadowRoot.querySelectorAll('a[href]'),...(services?.querySelectorAll('a[href]')??[])]){
      const url=new URL(link.href);
      if(url.origin===directoryOrigin&&url.pathname==='/unified-1225/public-clinic/care/'&&url.searchParams.get('clinic')===published.managementId&&!url.hash){
        link.href=directCareHref;
        link.referrerPolicy='no-referrer';
      }
    }
  };
  const activate=()=>{
    syncDirectLinks();
    doc.defaultView?.removeEventListener('hashchange',refreshDirect);
    doc.defaultView?.addEventListener('hashchange',refreshDirect);
  };
  const refreshDirect=()=>{if(host.isConnected)activate();else doc.defaultView?.removeEventListener('hashchange',refreshDirect);};
  if(!baseline&&doc.defaultView?.location?.hostname==='drpet.kr'){
    void resolveCare(published.managementId).then(href=>{if(!host.isConnected)return;directCareHref=href;if(href){if(!services)services=appendClinicServices(host,published,{directRegistration:true});refreshDirect();}});
  }
  void (mediaRead??readPublishedClinicMedia(published.managementId,fetchImpl)).then(media=>{
    if(!host.isConnected||!media)return;
    if(!media.photos.length){mountSharedHeroVideo(doc,host.shadowRoot,media);return;}
    view.clear();view=renderStyled({media});if(directCareHref)refreshDirect();
  });
  section.hidden = true;
}

export async function showPublicClinic(doc, search, fetchImpl = fetch, resolveCare = publicDirectEntry) {
  const status = doc.querySelector('#clinic-status');
  const section = doc.querySelector('#clinic-card');
  const memberPage = doc.querySelector('#clinic-member-page');
  doc.querySelector('#clinic-first-html')?.remove();
  doc.querySelector('#clinic-published-homepage')?.remove();
  doc.body?.classList.remove('has-published-clinic');
  section.hidden = true;
  memberPage.removeAttribute('href');
  const entry=doc.querySelector('#clinic-entry');
  if(entry)entry.hidden=true;
  status.textContent='';
  const managementId=publicClinicId(search);
  // Resolve the real homepage first, never paint an intermediate directory card.
  // Start the fallback check in parallel only for the legacy Ezi card.
  const readSafe=read=>Promise.resolve().then(()=>read(search,fetchImpl)).catch(()=>null);
  const baselineCheck=readClinicBaseline(managementId,fetchImpl).catch(()=>null);
  const mediaRead=readPublishedClinicMedia(managementId,fetchImpl);
  const published=await readSafe(readPublishedPublicClinic);
  if(published){
    renderPublished(doc,section,published,fetchImpl,resolveCare,{mediaRead});
    if(entry)entry.hidden=false;
    return;
  }
  const baseline=await baselineCheck;
  if(baseline){renderPublished(doc,section,baseline,fetchImpl,resolveCare,{baseline:true,mediaRead});if(entry)entry.hidden=false;return;}
  const card=null;
  if(!card){
    status.textContent='현재 공개 정보를 확인할 수 없습니다.';
    if(entry)entry.hidden=false;
    return;
  }
  doc.querySelector('#clinic-name').textContent=card.name;
  doc.querySelector('#clinic-address').textContent=card.address||'주소 정보 없음';
  doc.querySelector('#clinic-phone').textContent=clinicPhoneLabel(card.phone)||'대표 전화 정보 없음';
  memberPage.href='/?'+new URLSearchParams({clinic:card.managementId});
  section.hidden=false;
  if(entry)entry.hidden=false;
}

// A server-rendered, verified alias always wins over untrusted ?clinic input.
export function publicClinicSearchForPage(doc,url) {
  if(url.origin!=='https://drpet.kr')return null;
  let slug;
  try{slug=decodeURIComponent(url.pathname).replace(/^\/|\/$/g,'');}catch{return null;}
  const id=doc.querySelector('#clinic-entry')?.dataset.publicManagementId;
  if(slug==='clinic-homepage'){
    const value=publicClinicId(url.search);
    return value?'?clinic='+value:null;
  }
  const known=sharedClinicIdForSlug(slug);
  if (!/^[0-9]{18}$/.test(id||'') || (known && known!==id)
      || !/^[가-힣a-z0-9_-]{1,120}$/iu.test(slug) || !/[가-힣]/u.test(slug))return null;
  return '?clinic='+id;
}

if (typeof document !== 'undefined'&&document.querySelector('#clinic-status')) {
  const search=publicClinicSearchForPage(document,new URL(location.href));
  if(search)void showPublicClinic(document,search);
  else{
    const entry=document.querySelector('#clinic-entry');
    if(entry)entry.hidden=false;
    document.querySelector('#clinic-status').textContent='현재 공개 정보를 확인할 수 없습니다.';
  }
}
