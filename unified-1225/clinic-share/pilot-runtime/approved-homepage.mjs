import {formatEziDisplayName} from '../../shared/ezi-display-name.mjs?v=20261204-ezi-wrap';
import {eziPublicCare} from './ezi-confirmed-baseline.mjs?v=20261202-fixed-copy';
import {CARE_CHOICES} from './clinic-care-choices.mjs?v=20261202';
import {clinicLandingTitle,clinicLandingIntroduction,clinicLandingIntroductionBody,clinicLandingNews,hasClinicLanding,standardClinicHours} from './clinic-landing-copy.mjs?v=20261202-common-copy-v2';
import {readClinicNotices} from './25si-notices.mjs?v=20261202';
import {TWENTY_FIVE_NEWS,twentyFiveIntro} from './25si-welcome.mjs?v=20261202-fixed-copy';
import {twentyFiveClinicHours} from './25si-hours.mjs?v=20261202';
import {clinicMapForPreview,clinicMapMatches} from './clinic-map-positions.mjs?v=20261128-national-map';
import {createClinicServiceCards,hasClinicServicePhone} from './clinic-service-cards.mjs?v=20261128-service-card-parity';
export function clinicPhoneLabel(value){
  const raw=typeof value==='string'?value.trim():'';
  if(!/^[0-9()\s.-]+$/.test(raw))return raw;
  const digits=raw.replace(/\D/g,'');
  const domestic=/^(02|0[3-6][1-5]|01[016-9]|070|050[2-8]|060|080)(\d{3,4})(\d{4})$/.exec(digits);
  if(domestic)return domestic.slice(1).join('-');
  return /^(15|16|18)\d{6}$/.test(digits)?digits.slice(0,4)+'-'+digits.slice(4):raw;
}
export function clinicIntroduction(name,value){
  const text=typeof value==='string'?value.trim():'';
  if(text&&!/^병원 소개를 준비 중입니다[.!]?$/.test(text.replace(/\s+/g,' ')))return value;
  return name.trim()+'입니다. 진료 시간과 내원 문의는 병원 대표전화로 연락해 주세요.';
}

// Presentation only. Content and media arrive through the existing authorized readers.
export function homepageModel(value) {
  if (!value || typeof value !== 'object') throw Error('HOMEPAGE_DATA_REQUIRED');
  const model = {};
  for (const key of ['name','address','phone','hours','introduction','notice']) {
    if (typeof value[key] !== 'string' || value[key].length > 4000) throw Error('HOMEPAGE_TEXT_INVALID');
    model[key] = value[key];
  }
  if (!model.name.trim() || !Array.isArray(value.careAreas) || value.careAreas.length > 40 || value.careAreas.some(x => typeof x !== 'string' || x.length > 4000)) throw Error('HOMEPAGE_CONTENT_INVALID');
  model.careAreas = [...value.careAreas]; return Object.freeze(model);
}

const MEDIA_ORIGIN = 'https://clgpzcjmchuingefjqfy.supabase.co';
function photoUrl(value, mode) {
  if (typeof value !== 'string' || value.length > 4096 || /[\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.username || url.password) return null;
    if (mode === 'draft' && url.protocol === 'blob:') return url.href;
    if (url.origin === MEDIA_ORIGIN && url.pathname === '/functions/v1/clinic-homepage-media/image' && url.searchParams.getAll('clinic').length === 1 && url.searchParams.getAll('photo').length === 1 && /^\d{18}$/.test(url.searchParams.get('clinic') || '') && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(url.searchParams.get('photo') || '')) return url.href;
  } catch {}
  return null;
}

// This display model never grants access to a private photo or changes saved content.
export function homepageMedia(value, { mode = 'published' } = {}) {
  const photos = [], seen = new Set();
  if (Array.isArray(value?.photos)) for (const item of value.photos.slice(0, 20)) {
    if (!item || typeof item.id !== 'string' || !item.id || item.id.length > 160 || seen.has(item.id)) continue;
    const url = photoUrl(item.url, mode); if (!url) continue; seen.add(item.id);
    const alt = typeof item.alt === 'string' ? item.alt : typeof item.caption === 'string' ? item.caption : '';
    photos.push(Object.freeze({id:item.id, url, alt:alt.slice(0, 240)}));
  }
  return Object.freeze({photos:Object.freeze(photos), representative:photos.find(item => item.id === value?.representativePhotoId) || photos[0] || null});
}
// Only use a curated Kakao place when the clinic name and exact registered street match.
export function verifiedKakaoPlace(address,name){
  const clinic=typeof name==='string'?name.trim().replace(/\s+/g,''):'';
  const street=typeof address==='string'?address.trim().replace(/\s+/g,''):'';
  const seenAddresses=new Set(['서울특별시성동구금호산길58(금호동2가)','서울성동구금호산길58(금호동2가)','서울성동구금호산길58','서울특별시성동구금호산길58','서울성동구금호산길581층','서울특별시성동구금호산길581층']);
  let id=null;
  if(clinic==='한빛동물병원'&&seenAddresses.has(street))id='9573728';
  if((clinic==='Dr.수동물병원'||clinic==='Dr수동물병원')&&/^(서울특별시|서울)영등포구국제금융로79(?:,롯데슈퍼2층\(여의도동,한양아파트\)|2층)?$/.test(street))id='1924773070';
  if(clinic==='25시동물병원'&&/^(서울특별시|서울)노원구한글비석로8길16(?:,?102호(?:\(중계동,대림벽산상가\))?|대림벽산상가102호)?$/.test(street))id='23298367';
  if(/^(?:24시)?(?:부천)?이지동물의료센터$/.test(clinic)&&/^(경기도|경기)부천시(?:원미구)?부일로712(?:,?(?:조양시티프라자)?(?:2층)?(?:202호)?)?(?:\(역곡동(?:,조양시티프라자)?\))?$/.test(street))id='1994967973';
  if(clinic==='앙리동물병원'&&/^(서울특별시|서울시|서울)성북구성북로66(?:,?1층)?(?:\(성북동\))?$/.test(street))id='124267889';
  return id?Object.freeze({details:'https://place.map.kakao.com/'+id,pin:'https://map.kakao.com/link/map/'+id}):null;
}
export function kakaoMapHref(address, name = '') {
  const clinic=typeof name==='string'?name.trim():'';
  const street=typeof address==='string'?address.trim():'';
  const query=[clinic,street].filter(Boolean).join(' ');
  return query ? 'https://map.kakao.com/link/search/' + encodeURIComponent(query) : null;
}

// Preserve verified place details; newly published clinics need only a name and address.
export function clinicLocationHref(address,name){
  const street=typeof address==='string'?address.trim():'';
  if(!street)return null;
  const verified=verifiedKakaoPlace(street,name);
  if(verified)return verified.details;
  // KakaoMap lists the same hospital at Nowon-ro 456; keep the separate directions link unchanged.
  if(typeof name==='string'&&name.replace(/\s+/g,'')==='노원온동물병원'&&/^(서울특별시|서울시|서울)노원구노원로456(?:,?백암빌딩)?(?:,?1층)?(?:\(상계동\))?$/.test(street.replace(/\s+/g,''))){
    return 'https://place.map.kakao.com/1989072061';
  }
  // The clinic is unit 118 of the same Junggye Green complex; Kakao uses its alternative road frontage.
  if(typeof name==='string'&&name.replace(/\s+/g,'')==='롯데동물병원'&&/^(서울특별시|서울시|서울)노원구(?:동일로1279|동일로207길17)(?:,?(?:중계그린아파트B상가|시영1단지B상가|B상가))?(?:,?(?:1층|118호))?(?:\(중계동(?:,(?:중계그린아파트|시영1단지B상가))?\))?$/.test(street.replace(/\s+/g,''))){
    return 'https://place.map.kakao.com/8938256';
  }
  const road=street.split(/[,，(（]/,1)[0].trim().replace(/\s+(?:지하\s*)?\d+\s*(?:층|호)(?:\s+.*)?$/,'').trim();
  return kakaoMapHref(road||street,name);
}

// Angri's old sample number must never be used on the public clinic page.
export function publicClinicContact(value){
  if(value?.managementId==='307000001020160001'&&verifiedKakaoPlace(value.address,value.name)?.details==='https://place.map.kakao.com/124267889'){
    return {...value,address:'서울특별시 성북구 성북로 66, 1층 (성북동)',phone:'02-766-7577'};
  }
  return value;
}
// Explicit published service only. Import-generated care labels and drafts are not evidence.
export function hasPublishedGrooming(value,mode){
 const labels=new Set(['미용','반려동물미용','애견미용','반려견미용','동물미용','강아지미용','고양이미용']);
 return mode==='published'&&Array.isArray(value?.careAreas)&&value.careAreas.some(label=>typeof label==='string'&&labels.has(label.trim().replace(/\s+/g,'')));
}
export function mountApprovedHomepage(host, value, {
  mode = 'published', media = null, ownerName = '', careLink = null, readingShortcut = null, showPublicationPreview = false,
  stylesheet = new URL('./approved-homepage.css?v=20261204-ezi-wrap', import.meta.url).href,
} = {}) {
  const pilot=mode==='published'&&value.managementId==='310000001019980001';
  const sharedLanding=mode==='published'&&hasClinicLanding(value.managementId);
  const base=homepageModel(pilot?{...value,hours:twentyFiveClinicHours(value.hours),introduction:twentyFiveIntro(value.introduction)}:sharedLanding?{...value,introduction:clinicLandingIntroduction(value.name,value.introduction),careAreas:eziPublicCare(value)}:value);
  const data=mode==='published'||(mode==='draft'&&showPublicationPreview)?{...base,introduction:clinicIntroduction(base.name,base.introduction)}:base;
  const photos=homepageMedia(media,{mode}), doc=host.ownerDocument, root=host.shadowRoot||host.attachShadow({mode:'open'});
  let active=true; root.replaceChildren();
  const el=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const icon=(kind,cls='')=>{
    const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg');
    for(const [key,val] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false',class:'icon '+cls}))svg.setAttribute(key,val);
    const paths={
      phone:['M8.2 3H5a2 2 0 0 0-2 2c0 9.4 6.6 16 16 16a2 2 0 0 0 2-2v-3.2l-4.5-1-1.2 2.2a13.7 13.7 0 0 1-8.3-8.3l2.2-1.2L8.2 3Z'],
      pin:['M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z','M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z'],
      arrow:['M4 12h16','m14 6 6 6-6 6'],clock:['M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z','M12 6v6l4 2'],
      chat:['M21 11.5a9 9 0 0 1-9 9 10 10 0 0 1-4.2-.9L3 21l1.4-4.6A9 9 0 1 1 21 11.5Z','M8 11.5h.01M12 11.5h.01M16 11.5h.01'],
      plus:['M12 5v14M5 12h14'],copy:['M9 9h11v12H9z','M5 15H3V3h12v2'],menu:['M4 6h16M4 12h16M4 18h16'],
      heart:['M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z','M12 9v7M8.5 12.5h7'],
      paw:['M8.2 14.4c1.4-2.3 2.2-3.4 3.8-3.4s2.4 1.1 3.8 3.4c1.5 2.6 2.8 4 .7 5.4-1.8 1.2-2.9-.1-4.5-.1s-2.7 1.3-4.5.1c-2.1-1.4-.8-2.8.7-5.4Z','M9 6c.4 1.6 0 3-1 3.3S5.8 8.4 5.4 6.8s0-3 1-3.3S8.6 4.4 9 6Z','M15 6c-.4 1.6 0 3 1 3.3s2.2-.9 2.6-2.5 0-3-1-3.3S15.4 4.4 15 6Z','M4.5 10.8c.9 1.3 1 2.8.1 3.4s-2.2 0-3.1-1.3-1-2.8-.1-3.4 2.2 0 3.1 1.3Z','M19.5 10.8c-.9 1.3-1 2.8-.1 3.4s2.2 0 3.1-1.3 1-2.8.1-3.4-2.2 0-3.1 1.3Z']
    };
    for(const d of paths[kind]||paths.arrow){const p=doc.createElementNS(ns,'path');p.setAttribute('d',d);svg.append(p);}return svg;
  };
  const action=(label,target,cls='',symbol=null)=>{
    const a=el('a','button '+cls);a.href=target;if(symbol)a.append(icon(symbol));a.append(el('span','',label));
    if(target.startsWith('#'))a.addEventListener('click',event=>{const destination=root.getElementById(target.slice(1));if(destination){event.preventDefault();destination.scrollIntoView?.({block:'start',behavior:'auto'});}});
    if(target.startsWith('https://')){a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';}return a;
  };
  // Font faces must be registered on the document for embedded owner previews too.
  const fontPath='/unified-1225/assets/fonts/pretendard/pretendard.css';
  if(doc.head&&!Array.from(doc.head.querySelectorAll('link[rel="stylesheet"]')).some(link=>{try{return new URL(link.href,doc.baseURI).pathname===fontPath;}catch{return false;}})){
    const font=el('link');font.rel='stylesheet';font.href=fontPath+'?v=20261125-homepage-design2';font.setAttribute('data-clinic-homepage-font','');doc.head.append(font);
  }
  const style=el('link');style.rel='stylesheet';style.href=stylesheet;root.append(style);
  if(mode==='draft'||mode==='directory'){const banner=el('div','preview');banner.append(el('div','wrap',mode==='draft'?'원장 전용 미리보기 · 저장한 뒤 공개하면 홈페이지에 반영됩니다.':'공공데이터로 구성한 홈페이지 미리보기 · 동물병원에서 확인한 최신 안내와 다를 수 있습니다.'));root.append(banner);}
  const rawPhone=data.phone.trim(),phone=clinicPhoneLabel(rawPhone),dial=/^[+0-9()\s.-]{5,40}$/.test(rawPhone)?rawPhone.replace(/[^+0-9]/g,''):'',mapHref=data.address.trim()?kakaoMapHref(data.address,data.name):null,place=verifiedKakaoPlace(data.address,data.name),detailHref=clinicLocationHref(data.address,data.name);
  const matchedId=mode==='published'&&/^\d{18}$/.test(value.managementId??'')?value.managementId:clinicMapForPreview(data.address,data.name);
  const locationPoint=matchedId?clinicMapMatches(matchedId,data.address,data.name):null;
  const kakaoPinHref=place?.pin||(locationPoint?'https://map.kakao.com/link/map/'+encodeURIComponent((data.name.trim()+' · '+data.address.trim().split(/[,\uFF0C]/,1)[0]).replace(/[,\uFF0C]+/g,' ').replace(/\s+/g,' '))+','+locationPoint.lat+','+locationPoint.lng:kakaoMapHref(data.address));
  const header=el('header','site-header');header.id='home';const nav=el('div','wrap nav'),brand=action(data.name,'#home','brand');brand.title=data.name;formatEziDisplayName(brand.lastElementChild,data.name);
  const menu=el('nav','navlinks');menu.setAttribute('aria-label','동물병원 안내');
  if(data.introduction.trim())menu.append(action('소개','#about','nav-link'));
  if(sharedLanding||data.careAreas.length)menu.append(action('진료 안내','#care','nav-link'));
  menu.append(action('오시는 길','#contact','nav-link location-nav'));
  if(dial){const call=action('전화하기','tel:'+dial,'header-call','phone');call.setAttribute('aria-label',data.name+' 전화하기');menu.append(call);}
  const mobileMenu=el('details','mobile-menu'),mobileSummary=el('summary');mobileSummary.setAttribute('aria-label','동물병원 메뉴');mobileSummary.append(icon('menu'));
  const mobileMenuLinks=el('nav','mobile-menu-links');mobileMenuLinks.setAttribute('aria-label','모바일 동물병원 안내');
  const mobileSectionLink=(label,target)=>{const a=action(label,target,'mobile-menu-link');a.addEventListener('click',()=>{mobileMenu.open=false;});mobileMenuLinks.append(a);return a;};
  if(data.introduction.trim())mobileSectionLink('동물병원 소개','#about');if(sharedLanding||data.careAreas.length)mobileSectionLink('진료 안내','#care');mobileSectionLink('진료시간 · 오시는 길','#contact');
  const mobileHealthNav=mobileSectionLink('24시 보호자 건강관리실',typeof careLink==='function'?(careLink()||'#health'):'#health');if(dial)mobileSectionLink('동물병원 전화하기','tel:'+dial);
  mobileMenu.append(mobileSummary,mobileMenuLinks);nav.append(brand,menu,mobileMenu);header.append(nav);root.append(header);
  const main=el('main'),hero=el('section','hero '+(photos.representative?'has-owned-photo':'default-photo'));hero.setAttribute('aria-label',data.name+' 홈페이지');
  const heroGrid=el('div','wrap hero-grid'),intro=el('div','hero-copy');
  intro.append(el('p','eyebrow','우리 아이와 함께하는 동물병원'),el('h1','',data.name));
  if(typeof ownerName==='string'&&ownerName.trim()&&ownerName.length<=100)intro.append(el('p','owner-name',ownerName.trim()+' 원장님'));
  intro.append(el('p','lead','우리 아이의 건강한 일상,\n동물병원과 더 가까이 이어가세요.'));
  const portrait=el('figure','hero-media'),heroImage=el('img','hero-image');
  const publicationPreview=mode==='draft'&&showPublicationPreview;
  const petCover=(mode==='published'||publicationPreview)&&!photos.representative;
  heroImage.src=photos.representative?.url||(petCover?'/unified-1225/assets/clinic-homepage/care-pets-v1.webp':'/unified-1225/assets/clinic-homepage/clinic-welcome-v2.webp');heroImage.alt=photos.representative?(photos.representative.alt||data.name+'에서 등록한 대표 사진'):petCover?'보호자 곁에서 쉬는 강아지와 고양이':'반려동물과 함께하는 동물병원 공용 이미지';
  heroImage.width=1500;heroImage.height=1000;heroImage.decoding='async';heroImage.fetchPriority='high';
  const showCaption=!petCover&&!(mode==='published'&&value.managementId==='310000001019980001'&&photos.representative);
  const heroCaption=showCaption?el('figcaption','photo-caption',photos.representative?'동물병원에서 등록한 사진':'AI 공용 이미지'):null;
  heroImage.addEventListener('error',()=>{heroImage.hidden=true;if(heroCaption)heroCaption.hidden=true;portrait.classList.add('image-unavailable');});
  const fallback=el('div','image-fallback');fallback.append(icon('paw'),el('span','',data.name));portrait.append(fallback,heroImage);if(heroCaption)portrait.append(heroCaption);heroGrid.append(intro,portrait);hero.append(heroGrid);main.append(hero);
  const quick=el('div','wrap quick-links');quick.setAttribute('aria-label','빠른 이용 안내');
  const quickLink=(label,detail,href,symbol,cls='')=>{const a=action('',href,'quick-link '+cls);a.replaceChildren(icon(symbol));const copy=el('span','quick-copy');copy.append(el('strong','',label),el('span','',detail));a.append(copy,icon('arrow','quick-arrow'));return a;};
  if(dial)quick.append(quickLink('전화하기',phone,'tel:'+dial,'phone','phone-shortcut'));else quick.append(quickLink('진료시간 안내','내원 전에 확인해 주세요','#contact','clock'));
  if(mapHref){
    const opensAngriDetails=mode==='published'&&value.managementId==='307000001020160001'&&place?.details==='https://place.map.kakao.com/124267889';
    const mapControl=quickLink('','',opensAngriDetails?place.details:'#clinic-location','pin','map-shortcut'), label=mapControl.querySelector('strong');
    label.append(el('span','map-label-desktop','지도에서 동물병원 위치 보기'),el('span','map-label-mobile','병원 위치 보기'));
    quick.append(mapControl);
  }
  const healthHref=()=>typeof careLink==='function'?(careLink()||'#health'):'#health';
  const healthShortcut=quickLink('24시 보호자 건강관리실','보호자 채팅으로 병원에 문의하세요.',healthHref(),'heart','health-shortcut');quick.append(healthShortcut);
  if(mode==='published' && readingShortcut){
    quick.classList.add('with-reading');
    quick.append(quickLink('보호자 건강정보',readingShortcut.detail,readingShortcut.href,'copy','reading-shortcut'));
  }
  const grooming=hasPublishedGrooming(value,mode)?quickLink('미용 예약 문의','병원에 미용 가능 시간과 예약을 문의하세요.',dial?'tel:'+dial:'#health','chat','grooming-shortcut'):null;
  if(grooming){grooming.hidden=!dial;grooming.referrerPolicy='no-referrer';quick.append(grooming);}
  main.append(quick);
  const content=el('div','wrap content'),services=el('section','services');services.id='health';services.setAttribute('aria-label','24시 보호자 건강관리실');
  const serviceCopy=el('div','service-copy'),serviceBadge=el('span','service-badge');serviceBadge.append(icon('chat'),el('span','','동물병원과 보호자의 전용 소통 공간'));
  serviceCopy.append(serviceBadge,el('h2','','사진과 음성으로,\n더 편하게 이야기하세요'),el('p','','궁금한 점을 남기고 동물병원의 답변을 확인하세요.'));
  const slot=el('slot');slot.name='services';
  if(publicationPreview){
    const serviceStyles=el('link');serviceStyles.rel='stylesheet';serviceStyles.href=new URL('./clinic-service-cards.css?v=20261128-service-card-parity',import.meta.url).href;root.insertBefore(serviceStyles,root.firstChild);
    const sample=createClinicServiceCards(doc);
    sample.set({hasPhone:hasClinicServicePhone(data.phone),interactive:false});
    slot.append(sample.box);
  }
  const slotWrap=el('div','service-actions');slotWrap.append(slot);services.append(serviceCopy,slotWrap);content.append(services);
  const section=(id,eyebrow,title)=>{const s=el('section','section');s.id=id;const heading=el('div','section-head');if(eyebrow)heading.append(el('p','eyebrow',eyebrow));heading.append(el('h2','',title));s.append(heading);content.append(s);return s;};
  const twentyFivePublic=mode==='published'&&value.managementId==='310000001019980001';
  if(data.introduction.trim()){
    const about=section('about','동물병원 소개',sharedLanding?clinicLandingTitle(twentyFivePublic?'25시 동물병원':data.name):'안녕하세요,\n'+data.name+'입니다.');
    about.classList.add('about-section');
    const body=sharedLanding?clinicLandingIntroductionBody(data.name,data.introduction):data.introduction.trim();
    about.append(el('p','body-copy about-copy',body));
  }
  let newsCareLink=null,newsCopy=null,openingTitle=null,openingText=null;
  if(sharedLanding){
    const news=section('notice','','우리 병원 소식');
    news.classList.add('notice-section');
    const message=el('div');
    newsCopy=el('p','body-copy notice-copy',twentyFivePublic?TWENTY_FIVE_NEWS:clinicLandingNews(data.name));
    message.append(newsCopy);
    if(careLink){
      newsCareLink=action('건강관리실에 글 남기기',healthHref(),'primary','chat');
      newsCareLink.style.marginTop='12px';message.append(newsCareLink);
    }
    news.append(message);
    const notices=readClinicNotices(data.notice);
    {
      const board=section('clinic-notices','','병원 공지사항');
      const opening=el('article','clinic-notice-post');opening.style.cssText='padding:12px 0;border-top:1px solid var(--line)';
      openingTitle=el('h3','','홈페이지 오픈 안내');
      openingText=el('p','body-copy','새 홈페이지에서 진료시간과 오시는 길을 확인해 주세요.');
      opening.append(openingTitle,openingText);board.append(opening);
      for(const item of notices){
        const post=el('article','clinic-notice-post');post.style.cssText='padding:12px 0;border-top:1px solid var(--line)';
        post.append(el('h3','',item.title));
        if(item.created){const date=new Date(item.created);const time=el('time','',new Intl.DateTimeFormat('ko-KR',{dateStyle:'medium',timeZone:'Asia/Seoul'}).format(date));time.dateTime=date.toISOString();post.append(time);}
        post.append(el('p','body-copy',item.body));board.append(post);
      }
    }
  }
  if(sharedLanding||data.careAreas.length){
    const confirmed=data.careAreas.length>0;
    const care=section('care','진료 안내','우리 동물병원의 진료 분야');
    const grid=el('div','care-grid');
    if(confirmed)for(const item of data.careAreas){const card=el('div','care-card');card.append(icon('plus','care-icon'),el('h3','',item));grid.append(card);}
    else care.append(el('p','body-copy',dial?'진료 가능 여부와 접수 시간은 대표전화 '+phone+'로 문의해 주세요.':'진료 분야와 접수 시간은 병원에 문의해 주세요.'));
    care.append(grid);
  }
  if(photos.photos.length>1){const gallery=section('gallery','동물병원 둘러보기','사진으로 먼저 만나보세요'),grid=el('div','gallery-grid');for(const[index,photo]of photos.photos.entries()){const link=el('a','gallery-photo');link.href=photo.url;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';const img=el('img');img.src=photo.url;img.alt=photo.alt||data.name+' 사진 '+(index+1);img.loading='lazy';img.decoding='async';img.width=640;img.height=480;const caption=el('span','gallery-caption',photo.alt||'동물병원 사진 '+(index+1));caption.append(icon('arrow'));link.append(img,caption);grid.append(link);}gallery.append(grid);}
  if(!sharedLanding&&data.notice.trim()){const notice=section('notice','동물병원 소식','방문 전에 확인해 주세요');notice.classList.add('notice-section');const copy=el('div','notice-copy');copy.append(el('span','notice-label','안내'),el('p','body-copy',data.notice));notice.append(copy);}
  const contact=section('contact','진료시간 · 오시는 길','편안한 방문을 위한 안내'),contactGrid=el('div','contact-grid');
  const hours=el('article','hours-panel'),hoursHeading=el('h3');hoursHeading.append(icon('clock'),el('span','','진료시간'));hours.append(hoursHeading,el('p','hours-copy',(sharedLanding?standardClinicHours(data.hours):data.hours).trim()||'진료시간은 동물병원에 문의해 주세요.'));
  const callLine=el('div','contact-phone');callLine.append(el('span','','대표 전화'));if(dial)callLine.append(action(phone,'tel:'+dial,'phone-number','phone'));else callLine.append(el('strong','',phone||'동물병원에 문의해 주세요.'));hours.append(callLine);contactGrid.append(hours);
  const location=el('article','location-panel');location.id='clinic-location';const locationHeading=el('h3');locationHeading.append(icon('pin'),el('span','','동물병원 위치'));location.append(locationHeading);
  const address=el('p','address',data.address.trim()||'주소는 동물병원에 문의해 주세요.');location.append(address);const mapSlot=el('slot');mapSlot.name='location-map';const mapWrap=el('div','location-map');mapWrap.append(mapSlot);location.append(mapWrap);
  const locationActions=el('div','location-actions');if(mode==='published'&&value.managementId==='307000001020160001'&&place?.details==='https://place.map.kakao.com/124267889')locationActions.append(action('카카오맵 상세 보기',place.details,'map-button','pin'));if(mapHref)locationActions.append(action('카카오맵 길찾기',kakaoPinHref,'map-button','arrow'));
  const copyStatus=el('span','copy-status');copyStatus.setAttribute('role','status');
  if(data.address.trim()){const copy=el('button','button copy-button');copy.type='button';copy.append(icon('copy'),el('span','','주소 복사'));copy.addEventListener('click',async()=>{try{if(!doc.defaultView?.navigator?.clipboard?.writeText)throw Error('CLIPBOARD_UNAVAILABLE');await doc.defaultView.navigator.clipboard.writeText(data.address.trim());if(active)copyStatus.textContent='주소를 복사했어요.';}catch{if(!active)return;const selection=doc.defaultView?.getSelection?.(),range=doc.createRange();range.selectNodeContents(address);selection?.removeAllRanges();selection?.addRange(range);copyStatus.textContent='선택된 주소를 복사해 주세요.';}});locationActions.append(copy);}
  location.append(locationActions,copyStatus);contactGrid.append(location);contact.append(contactGrid);if(!sharedLanding)content.insertBefore(contact,content.querySelector('#care')||content.querySelector('#gallery')||content.querySelector('#notice')||null);main.append(content);root.append(main);
  const footer=el('footer'),footerWrap=el('div','wrap footer-inner'),footerBrand=el('div','footer-brand');footerBrand.append(el('strong','',data.name));if(data.address.trim())footerBrand.append(el('p','',data.address));footerWrap.append(footerBrand,action('맨 위로','#home','to-top','arrow'));
  const source=el('p','wrap source',mode==='draft'&&!publicationPreview?'현재 입력한 내용의 미리보기입니다. 공개할 내용을 확인해 주세요.':'진료 시간과 내원 가능 여부는 방문 전 동물병원에 확인하세요.');footer.append(footerWrap,source);root.append(footer);
  const mobileBar=el('nav','mobile-actions');mobileBar.setAttribute('aria-label','동물병원 빠른 연락');mobileBar.hidden=mode==='draft';if(dial)mobileBar.append(action('전화하기','tel:'+dial,'mobile-call','phone'));else if(mapHref)mobileBar.append(action('길찾기',kakaoPinHref,'mobile-call','pin'));
  const mobileHealth=action('24시 건강관리실',healthHref(),'primary','chat'),mobileLocation=action('오시는 길','#contact','primary','pin');mobileBar.append(mobileHealth,mobileLocation);root.append(mobileBar);
  const syncCare=()=>{if(!careLink)return;const href=healthHref();for(const link of [healthShortcut,mobileHealth,mobileHealthNav,newsCareLink,...(grooming&&!grooming.hidden&&grooming.getAttribute('href')?.startsWith('https:')?[grooming]:[])].filter(Boolean)){link.href=href;link.referrerPolicy='no-referrer';}};
  if(careLink){doc.defaultView?.addEventListener('hashchange',syncCare);syncCare();}
  const syncServices=()=>{const visible=publicationPreview||slot.assignedElements().length>0;services.hidden=!visible;if(grooming){grooming.hidden=!visible&&!dial;grooming.href=visible?healthHref():(dial?'tel:'+dial:'#health');}if(newsCareLink)newsCareLink.hidden=!visible;if(newsCopy&&!twentyFivePublic)newsCopy.textContent=clinicLandingNews(data.name,{careEnabled:visible});if(openingTitle&&visible){openingTitle.textContent='홈페이지와 보호자 건강관리실 오픈 안내';openingText.textContent='진료시간과 오시는 길을 확인하고, 궁금한 점은 위쪽 건강관리실에 남겨주세요.';}else if(openingTitle){openingTitle.textContent='홈페이지 오픈 안내';openingText.textContent='새 홈페이지에서 진료시간과 오시는 길을 확인해 주세요.';}healthShortcut.hidden=!visible;mobileHealth.hidden=!visible;mobileHealthNav.hidden=!visible;mobileLocation.hidden=visible;quick.classList.toggle('without-health',!visible);};
  const inlineId=publicationPreview?clinicMapForPreview(data.address,data.name):null;
  if(inlineId){
    const figure=el('figure','clinic-location-map'),frame=el('iframe');
    frame.src='/unified-1225/public-clinic/map.html?'+new URLSearchParams({clinic:inlineId,v:'20261128-national-map'});
    frame.title=data.name+' 주소 위치 지도';frame.loading='lazy';frame.referrerPolicy='no-referrer';
    frame.width=600;frame.height=280;figure.append(frame,el('figcaption','','공개 주소 기준 위치 · 건물 내 동물병원 위치는 내원 전 확인해 주세요.'));mapSlot.append(figure);
  }
  if((mode==='published'||publicationPreview)&&detailHref){
    const locationControl=cls=>action('지도에서 동물병원 위치 보기',detailHref,cls,'pin');
    locationActions.prepend(locationControl('map-button map-place-button'));
    if(!inlineId)mapSlot.append(locationControl('address-map-preview'));
  }
  const syncMap=()=>{mapWrap.hidden=!mapSlot.assignedElements().length&&!mapSlot.childElementCount;};slot.addEventListener('slotchange',syncServices);mapSlot.addEventListener('slotchange',syncMap);syncServices();syncMap();
  return{clear(){active=false;if(careLink)doc.defaultView?.removeEventListener('hashchange',syncCare);slot.removeEventListener('slotchange',syncServices);mapSlot.removeEventListener('slotchange',syncMap);root.replaceChildren();}};
}
