import {verifiedKakaoPlace} from '../../clinic-kakao-place.mjs';
import {clinicMapForPreview,clinicMapMatches} from '../../clinic-map-positions.mjs?v=20261128-national-map';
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

const MEDIA_ORIGIN = 'https://mabvxdcpmfdzrqlgkxqn.supabase.co';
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
export {verifiedKakaoPlace};
export function kakaoMapHref(address, name = '') {
  const clinic=typeof name==='string'?name.trim():'';
  const street=typeof address==='string'?address.trim():'';
  const query=[clinic,street].filter(Boolean).join(' ');
  return query ? 'https://map.kakao.com/link/search/' + encodeURIComponent(query) : null;
}

export function mountApprovedHomepage(host, value, {
  mode = 'published', media = null, ownerName = '', careLink = null, showPublicationPreview = false, hideDraftNotice=false,
  stylesheet = new URL('./approved-homepage.css?v=20261128-owner-reading-parity', import.meta.url).href,
} = {}) {
  const base=homepageModel(value);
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
  if((mode==='draft'&&!hideDraftNotice)||mode==='directory'){const banner=el('div','preview');banner.append(el('div','wrap',mode==='draft'?'원장 전용 미리보기 · 저장한 뒤 공개하면 홈페이지에 반영됩니다.':'공공데이터로 구성한 홈페이지 미리보기 · 동물병원에서 확인한 최신 안내와 다를 수 있습니다.'));root.append(banner);}
  const rawPhone=data.phone.trim(),phone=clinicPhoneLabel(rawPhone),dial=/^[+0-9()\s.-]{5,40}$/.test(rawPhone)?rawPhone.replace(/[^+0-9]/g,''):'',mapHref=data.address.trim()?kakaoMapHref(data.address,data.name):null,place=verifiedKakaoPlace(data.address,data.name);
  const matchedId=mode==='published'&&/^\d{18}$/.test(value.managementId??'')?value.managementId:clinicMapForPreview(data.address,data.name);
  const locationPoint=matchedId?clinicMapMatches(matchedId,data.address,data.name):null;
  const kakaoPinHref=place?.pin||(locationPoint?'https://map.kakao.com/link/map/'+encodeURIComponent((data.name.trim()+' · '+data.address.trim().split(/[,\uFF0C]/,1)[0]).replace(/[,\uFF0C]+/g,' ').replace(/\s+/g,' '))+','+locationPoint.lat+','+locationPoint.lng:kakaoMapHref(data.address));
  const header=el('header','site-header');header.id='home';const nav=el('div','wrap nav'),brand=action(data.name,'#home','brand');brand.title=data.name;brand.prepend(icon('paw','brand-mark'));
  const menu=el('nav','navlinks');menu.setAttribute('aria-label','동물병원 안내');
  if(data.introduction.trim())menu.append(action('소개','#about','nav-link'));
  if(data.careAreas.length)menu.append(action('진료 안내','#care','nav-link'));
  menu.append(action('오시는 길','#contact','nav-link location-nav'));
  if(dial){const call=action('전화하기','tel:'+dial,'header-call','phone');call.setAttribute('aria-label',data.name+' 전화하기');menu.append(call);}
  const mobileMenu=el('details','mobile-menu'),mobileSummary=el('summary');mobileSummary.setAttribute('aria-label','동물병원 메뉴');mobileSummary.append(icon('menu'));
  const mobileMenuLinks=el('nav','mobile-menu-links');mobileMenuLinks.setAttribute('aria-label','모바일 동물병원 안내');
  const mobileSectionLink=(label,target)=>{const a=action(label,target,'mobile-menu-link');a.addEventListener('click',()=>{mobileMenu.open=false;});mobileMenuLinks.append(a);return a;};
  if(data.introduction.trim())mobileSectionLink('동물병원 소개','#about');if(data.careAreas.length)mobileSectionLink('진료 안내','#care');mobileSectionLink('진료시간 · 오시는 길','#contact');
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
  const heroCaption=el('figcaption','photo-caption',photos.representative?'동물병원에서 등록한 사진':'AI 공용 이미지');
  heroImage.addEventListener('error',()=>{heroImage.hidden=true;heroCaption.hidden=true;portrait.classList.add('image-unavailable');});
  const fallback=el('div','image-fallback');fallback.append(icon('paw'),el('span','',data.name));portrait.append(fallback,heroImage);if(!petCover)portrait.append(heroCaption);heroGrid.append(intro,portrait);hero.append(heroGrid);main.append(hero);
  const quick=el('div','wrap quick-links');quick.setAttribute('aria-label','빠른 이용 안내');
  const quickLink=(label,detail,href,symbol,cls='')=>{const a=action('',href,'quick-link '+cls);a.replaceChildren(icon(symbol));const copy=el('span','quick-copy');copy.append(el('strong','',label),el('span','',detail));a.append(copy,icon('arrow','quick-arrow'));return a;};
  if(dial)quick.append(quickLink('전화하기',phone,'tel:'+dial,'phone','phone-shortcut'));else quick.append(quickLink('진료시간 안내','내원 전에 확인해 주세요','#contact','clock'));
  if(mapHref){
    const mapControl=quickLink('','','#clinic-location','pin','map-shortcut'), label=mapControl.querySelector('strong');
    label.append(el('span','map-label-desktop','지도에서 동물병원 위치 보기'),el('span','map-label-mobile','병원 위치 보기'));
    quick.append(mapControl);
  }
  const healthHref=()=>typeof careLink==='function'?(careLink()||'#health'):'#health';
  const healthShortcut=quickLink('24시 보호자 건강관리실','보호자 채팅으로 병원에 문의하세요.',healthHref(),'heart','health-shortcut');quick.append(healthShortcut);
  if(publicationPreview){
    quick.classList.add('with-reading');
    quick.append(quickLink('보호자 건강정보','강아지·고양이 건강정보 770편','https://drpet.kr/public-clinic/guardian-reading/?v=mobile-reset','copy','reading-shortcut'));
  }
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
  const section=(id,eyebrow,title)=>{const s=el('section','section');s.id=id;const heading=el('div','section-head');heading.append(el('p','eyebrow',eyebrow),el('h2','',title));s.append(heading);content.append(s);return s;};
  if(data.introduction.trim()){const about=section('about','동물병원 소개','안녕하세요,\n'+data.name+'입니다.');about.classList.add('about-section');about.append(el('p','body-copy about-copy',data.introduction));}
  if(data.careAreas.length){const care=section('care','진료 안내','우리 동물병원의 진료 분야'),grid=el('div','care-grid');for(const item of data.careAreas){const card=el('div','care-card');card.append(icon('plus','care-icon'),el('h3','',item));grid.append(card);}care.append(grid);}
  if(photos.photos.length>1){const gallery=section('gallery','동물병원 둘러보기','사진으로 먼저 만나보세요'),grid=el('div','gallery-grid');for(const[index,photo]of photos.photos.entries()){const link=el('a','gallery-photo');link.href=photo.url;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';const img=el('img');img.src=photo.url;img.alt=photo.alt||data.name+' 사진 '+(index+1);img.loading='lazy';img.decoding='async';img.width=640;img.height=480;const caption=el('span','gallery-caption',photo.alt||'동물병원 사진 '+(index+1));caption.append(icon('arrow'));link.append(img,caption);grid.append(link);}gallery.append(grid);}
  if(data.notice.trim()){const notice=section('notice','동물병원 소식','방문 전에 확인해 주세요');notice.classList.add('notice-section');const copy=el('div','notice-copy');copy.append(el('span','notice-label','안내'),el('p','body-copy',data.notice));notice.append(copy);}
  const contact=section('contact','진료시간 · 오시는 길','편안한 방문을 위한 안내'),contactGrid=el('div','contact-grid');
  const hours=el('article','hours-panel'),hoursHeading=el('h3');hoursHeading.append(icon('clock'),el('span','','진료시간'));hours.append(hoursHeading,el('p','hours-copy',data.hours.trim()||'진료시간은 동물병원에 문의해 주세요.'));
  const callLine=el('div','contact-phone');callLine.append(el('span','','대표 전화'));if(dial)callLine.append(action(phone,'tel:'+dial,'phone-number','phone'));else callLine.append(el('strong','',phone||'동물병원에 문의해 주세요.'));hours.append(callLine);contactGrid.append(hours);
  const location=el('article','location-panel');location.id='clinic-location';const locationHeading=el('h3');locationHeading.append(icon('pin'),el('span','','동물병원 위치'));location.append(locationHeading);
  const address=el('p','address',data.address.trim()||'주소는 동물병원에 문의해 주세요.');location.append(address);const mapSlot=el('slot');mapSlot.name='location-map';const mapWrap=el('div','location-map');mapWrap.append(mapSlot);location.append(mapWrap);
  const locationActions=el('div','location-actions');if(mapHref)locationActions.append(action('카카오맵 길찾기',kakaoPinHref,'map-button','arrow'));
  const copyStatus=el('span','copy-status');copyStatus.setAttribute('role','status');
  if(data.address.trim()){const copy=el('button','button copy-button');copy.type='button';copy.append(icon('copy'),el('span','','주소 복사'));copy.addEventListener('click',async()=>{try{if(!doc.defaultView?.navigator?.clipboard?.writeText)throw Error('CLIPBOARD_UNAVAILABLE');await doc.defaultView.navigator.clipboard.writeText(data.address.trim());if(active)copyStatus.textContent='주소를 복사했어요.';}catch{if(!active)return;const selection=doc.defaultView?.getSelection?.(),range=doc.createRange();range.selectNodeContents(address);selection?.removeAllRanges();selection?.addRange(range);copyStatus.textContent='선택된 주소를 복사해 주세요.';}});locationActions.append(copy);}
  location.append(locationActions,copyStatus);contactGrid.append(location);contact.append(contactGrid);content.insertBefore(contact,content.querySelector('#care')||content.querySelector('#gallery')||content.querySelector('#notice')||null);main.append(content);root.append(main);
  const footer=el('footer'),footerWrap=el('div','wrap footer-inner'),footerBrand=el('div','footer-brand');footerBrand.append(el('strong','',data.name));if(data.address.trim())footerBrand.append(el('p','',data.address));footerWrap.append(footerBrand,action('맨 위로','#home','to-top','arrow'));
  const source=el('p','wrap source',mode==='draft'&&!publicationPreview?'현재 입력한 내용의 미리보기입니다. 공개할 내용을 확인해 주세요.':'진료 시간과 내원 가능 여부는 방문 전 동물병원에 확인하세요.');footer.append(footerWrap,source);root.append(footer);
  const mobileBar=el('nav','mobile-actions');mobileBar.setAttribute('aria-label','동물병원 빠른 연락');mobileBar.hidden=mode==='draft';if(dial)mobileBar.append(action('전화하기','tel:'+dial,'mobile-call','phone'));else if(mapHref)mobileBar.append(action('길찾기',kakaoPinHref,'mobile-call','pin'));
  const mobileHealth=action('24시 건강관리실',healthHref(),'primary','chat'),mobileLocation=action('오시는 길','#contact','primary','pin');mobileBar.append(mobileHealth,mobileLocation);root.append(mobileBar);
  const syncCare=()=>{if(!careLink)return;const href=healthHref();for(const link of [healthShortcut,mobileHealth,mobileHealthNav]){link.href=href;link.referrerPolicy='no-referrer';}};
  if(careLink){doc.defaultView?.addEventListener('hashchange',syncCare);syncCare();}
  const syncServices=()=>{const visible=publicationPreview||slot.assignedElements().length>0;services.hidden=!visible;healthShortcut.hidden=!visible;mobileHealth.hidden=!visible;mobileHealthNav.hidden=!visible;mobileLocation.hidden=visible;quick.classList.toggle('without-health',!visible);};
  const inlineId=publicationPreview?clinicMapForPreview(data.address,data.name):null;
  if(inlineId){
    const figure=el('figure','clinic-location-map'),frame=el('iframe');
    frame.src='/unified-1225/public-clinic/map.html?'+new URLSearchParams({clinic:inlineId,v:'20261128-national-map'});
    frame.title=data.name+' 주소 위치 지도';frame.loading='lazy';frame.referrerPolicy='no-referrer';
    frame.width=600;frame.height=280;figure.append(frame,el('figcaption','','공개 주소 기준 위치 · 건물 내 동물병원 위치는 내원 전 확인해 주세요.'));mapSlot.append(figure);
  }
  if((mode==='published'||publicationPreview)&&mapHref&&data.address.trim()){
    const detailsId='clinic-location-details';
    if(!place){
      const detail=el('dialog','clinic-map-detail');detail.id=detailsId;detail.setAttribute('aria-label',data.name+' 위치 상세');
      const close=el('button','button clinic-map-detail-close','닫기');close.type='button';
      close.addEventListener('click',()=>{if(typeof detail.close==='function')detail.close();else detail.removeAttribute('open');});
      detail.append(close,el('h2','',data.name),el('p','address',data.address.trim()));
      if(locationPoint){
       const frame=el('iframe');frame.title=data.name+' 주소 위치 지도';frame.loading='lazy';frame.referrerPolicy='no-referrer';
       frame.src='/unified-1225/public-clinic/map.html?'+new URLSearchParams({clinic:matchedId,v:'20261128-national-map'});detail.append(frame);
      }
      location.append(detail);
    }
    const locationControl=cls=>{
     const target=place?.details||'#'+detailsId;
     const link=action('지도에서 동물병원 위치 보기',target,cls,'pin');
     if(!place)link.addEventListener('click',event=>{event.preventDefault();const detail=root.getElementById(detailsId);if(detail&&!detail.open){if(typeof detail.showModal==='function')detail.showModal();else detail.setAttribute('open','');}});
     return link;
    };
    locationActions.prepend(locationControl('map-button map-place-button'));
    if(!inlineId)mapSlot.append(locationControl('address-map-preview'));
  }
  const syncMap=()=>{mapWrap.hidden=!mapSlot.assignedElements().length&&!mapSlot.childElementCount;};slot.addEventListener('slotchange',syncServices);mapSlot.addEventListener('slotchange',syncMap);syncServices();syncMap();
  return{clear(){active=false;if(careLink)doc.defaultView?.removeEventListener('hashchange',syncCare);slot.removeEventListener('slotchange',syncServices);mapSlot.removeEventListener('slotchange',syncMap);root.replaceChildren();}};
}
