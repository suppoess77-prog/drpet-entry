import {publicOrigin} from '../shared/customer-links.mjs';
import {renderLinkQr} from '../shared/link-share.mjs?v=20261124-workspace2';
import {downloadVCard} from '../enterprise-business/shared.mjs?v=20261124-business2';
export const PROFILE_UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const PROFILE_SLUG=/^[0-9a-f]{24}$/;
const fail=message=>{throw Error(message||'기업 소개 정보를 확인하지 못했습니다.');};
const object=value=>value&&typeof value==='object'&&!Array.isArray(value);
function content(value,max,required=false){if(typeof value!=='string'||[...value].length>max||required&&!value.trim()||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(value))fail();return value;}
export function publicHttps(value){if(value===undefined||value===null||value==='')return '';if(typeof value!=='string'||value.length>2048||/[\u0000-\u0020]/u.test(value))fail('https://로 시작하는 홈페이지·문의 링크를 확인해 주세요.');let url;try{url=new URL(value);}catch{fail('홈페이지·문의 링크를 확인해 주세요.');}if(url.protocol!=='https:'||!url.hostname||url.username||url.password)fail('https://로 시작하는 홈페이지·문의 링크를 확인해 주세요.');return url.href;}
export const ENTERPRISE_MEDIA_ORIGIN='https://drpet.kr';
export const MEDIA_ROLES={LOGO:'회사 로고',COVER:'대표 사진',PRODUCT:'제품 사진',VIDEO:'소개 동영상',CATALOG:'PDF 카탈로그'};
export function mediaAddress(assetId){if(!PROFILE_UUID.test(assetId||''))fail('첨부 자료 주소를 확인해 주세요.');return ENTERPRISE_MEDIA_ORIGIN+'/api/enterprise/media/'+assetId;}
export function mediaDraft(value){
 if(value===undefined)return [];if(!Array.isArray(value)||value.length>16)fail('첨부 자료는 16개까지 등록할 수 있습니다.');
 const ids=new Set(),counts={IMAGE:0,VIDEO:0,PDF:0},roles={};
 return value.map(item=>{if(!object(item)||!PROFILE_UUID.test(item.assetId||'')||ids.has(item.assetId)||!['IMAGE','VIDEO','PDF'].includes(item.kind)||!Object.hasOwn(MEDIA_ROLES,item.role)||item.kind==='IMAGE'&&!['LOGO','COVER','PRODUCT'].includes(item.role)||item.kind==='VIDEO'&&item.role!=='VIDEO'||item.kind==='PDF'&&item.role!=='CATALOG')fail('첨부 자료 종류와 역할을 확인해 주세요.');
 ids.add(item.assetId);counts[item.kind]++;roles[item.role]=(roles[item.role]||0)+1;if(counts.IMAGE>12||counts.VIDEO>1||counts.PDF>3||roles.LOGO>1||roles.COVER>1)fail('사진 12장, 동영상 1개, PDF 3개까지 등록할 수 있어요. 로고와 대표 사진은 각각 1장입니다.');
 return {assetId:item.assetId,kind:item.kind,role:item.role,name:content(item.name||'',180,true),alt:content(item.alt||'',300)};});
}
export function profileDraft(value){
 if(!object(value))fail();const result={displayName:content(value.displayName,120,true).trim(),summary:content(value.summary,2000).trim(),products:content(value.products,2000).trim(),websiteUrl:publicHttps(value.websiteUrl),contactUrl:publicHttps(value.contactUrl)};
 for(const [key,max]of [['category',80],['managerName',80],['publicPhone',40]])if(value[key]!==undefined)result[key]=content(value[key],max).trim();
 if(result.publicPhone&&!/^[+0-9() -]{5,40}$/.test(result.publicPhone))fail('공개할 전화번호를 확인해 주세요.');
 if(value.shopUrl!==undefined)result.shopUrl=publicHttps(value.shopUrl);if(value.media!==undefined)result.media=mediaDraft(value.media);return result;
}
export function readPrivateProfile(value,enterpriseId){
 if(value===null)return null;
 if(!object(value)||value.enterpriseId!==enterpriseId||!PROFILE_UUID.test(enterpriseId)||!PROFILE_SLUG.test(value.slug||'')||!Number.isSafeInteger(value.version)||value.version<1||typeof value.published!=='boolean')fail();
 return {enterpriseId,slug:value.slug,version:value.version,draft:profileDraft(value.draft),published:value.published,publishedAt:value.publishedAt||null,updatedAt:value.updatedAt||null};
}
export function readPublicProfile(value,slug){if(!object(value)||value.slug!==slug||!PROFILE_SLUG.test(slug))fail();return {slug,...(PROFILE_UUID.test(value.enterpriseId||'')?{enterpriseId:value.enterpriseId}:{}),enterpriseName:content(value.enterpriseName,500,true),...profileDraft(value),publishedAt:value.publishedAt||null};}
export function profileAddress(slug){if(!PROFILE_SLUG.test(slug||''))fail();return '/unified-1225/company/?id='+slug;}
export function publicProfileUrl(slug){return new URL(profileAddress(slug),publicOrigin).href;}
export function readCompanySlug(href){const query=new URL(href).searchParams;return query.getAll('id').length===1&&PROFILE_SLUG.test(query.get('id')||'')?query.get('id'):null;}
export function renderCompany(host,value,{preview=false,example=false,assetPreviews=new Map()}={}){
 const d=host.ownerDocument,el=(tag,text,cls)=>{const node=d.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;};
 const profile=profileDraft(value);host.replaceChildren();host.className=[...new Set((host.className||'').split(/\s+/).filter(Boolean).concat('company-presentation'))].join(' ');const media=profile.media||[];const source=item=>preview?(assetPreviews.get(item.assetId)||''):mediaAddress(item.assetId);
 const hero=el('section',undefined,'company-hero'),copy=el('div',undefined,'company-hero-copy');
 if(example)copy.append(el('span','양식 예시 · 실제 기업의 공개 자료가 아닙니다','company-preview-badge'));
 else if(preview)copy.append(el('span','나만 보는 미리보기','company-preview-badge'));
 const identity=el('div',undefined,'company-identity');
 const logoAsset=media.find(item=>item.role==='LOGO'),logoUrl=logoAsset?source(logoAsset):'';
 if(logoUrl){const logo=el('div',undefined,'company-logo'),image=el('img');logo.setAttribute('aria-hidden','true');image.src=logoUrl;image.alt='';image.addEventListener('error',()=>logo.remove(),{once:true});logo.append(image);identity.append(logo);}
 const title=el('div');title.append(el('p','닥터펫 기업 파트너','trial-eyebrow'),el(example||preview?'h3':'h1',profile.displayName));identity.append(title);copy.append(identity);
 if(value.enterpriseName&&value.enterpriseName!==profile.displayName)copy.append(el('p',value.enterpriseName,'company-registered-name'));
 copy.append(el('p','제품과 서비스를 만나고, 필요한 협업을 시작하세요.','company-lead'));
 const links=el('nav',undefined,'trial-actions company-links');links.setAttribute('aria-label','기업 홈페이지와 문의');
 for(const [label,href]of [['문의·상담',profile.contactUrl],['공식 홈페이지',profile.websiteUrl],['쇼핑몰',profile.shopUrl]])if(href){const a=el('a',label,'trial-button'+(label==='문의·상담'?' primary':''));a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';links.append(a);}
 if(links.children.length)copy.append(links);
 if(profile.managerName||profile.publicPhone){const contact=el('section',undefined,'company-contact-card');contact.setAttribute('aria-label','공개 담당자 명함');const contactCopy=el('div');contactCopy.append(el('span','비즈니스 연락처','company-contact-label'));if(profile.managerName)contactCopy.append(el('p',profile.managerName+' 담당자'));contact.append(contactCopy);if(profile.publicPhone){const phone=el('a',profile.publicPhone,'company-phone');phone.href='tel:'+profile.publicPhone.replace(/[^+0-9]/g,'');contact.append(phone);}copy.append(contact);}
 const tools=el('nav',undefined,'company-share-tools');tools.setAttribute('aria-label','기업 정보 저장과 공유');
 if(!preview&&(profile.managerName||profile.publicPhone)){const save=el('button','연락처 저장','trial-button');save.type='button';save.addEventListener('click',()=>downloadVCard(profile));tools.append(save);}
 if(!preview&&PROFILE_SLUG.test(value.slug||'')){const share=el('button','주소 공유','trial-button');share.type='button';share.addEventListener('click',async()=>{const url=publicProfileUrl(value.slug);try{if(navigator.share)await navigator.share({title:profile.displayName,url});else{await navigator.clipboard.writeText(url);share.textContent='주소를 복사했어요';}}catch(error){if(error.name!=='AbortError')share.textContent='주소창의 링크를 복사해 주세요';}});const qr=el('button','QR 코드','trial-button'),qrHost=el('div',undefined,'business-qr');qr.type='button';qrHost.hidden=true;qr.addEventListener('click',()=>{qrHost.hidden=!qrHost.hidden;if(!qrHost.hidden)renderLinkQr(qrHost,publicProfileUrl(value.slug),{label:profile.displayName+' 홈페이지 QR 코드'});});tools.append(share,qr);copy.append(qrHost);}
 if(tools.children.length)copy.append(tools);hero.append(copy);
 const cover=media.find(item=>item.role==='COVER');if(cover&&source(cover)){const figure=el('figure',undefined,'company-cover-wrap'),image=el('img');image.src=source(cover);image.alt=cover.alt||profile.displayName+' 대표 사진';image.className='company-cover';image.decoding='async';figure.append(image);hero.append(figure);hero.className+=' has-cover';}
 host.append(hero);
 for(const [label,text]of [['기업 소개',profile.summary],['제품·서비스',profile.products]])if(text){const section=el('section',undefined,'company-body');section.append(el('p',label,'trial-section-title'),el('h2',label==='기업 소개'?'함께할 기업을 소개합니다':'필요한 제품과 서비스를 만나보세요'),el('p',text,'company-body-copy'));host.append(section);}
 const photos=media.filter(item=>item.role==='PRODUCT');if(photos.length){const section=el('section',undefined,'company-body');section.append(el('p','제품 사진','trial-section-title'),el('h2','사진으로 살펴보세요'));const gallery=el('div',undefined,'company-gallery');for(const item of photos){const figure=el('figure');if(source(item)){const image=el('img');image.src=source(item);image.alt=item.alt||item.name;image.loading='lazy';image.decoding='async';figure.append(image);}else figure.append(el('div','사진을 확인하고 있습니다.','company-media-empty'));if(item.alt)figure.append(el('figcaption',item.alt));gallery.append(figure);}section.append(gallery);host.append(section);}
 const video=media.find(item=>item.kind==='VIDEO');if(video){const section=el('section',undefined,'company-body');section.append(el('h2','기업·제품 소개 영상'));if(source(video)){const node=el('video');node.src=source(video);node.controls=true;node.preload='metadata';node.className='company-video';node.setAttribute('playsinline','');section.append(node);}else section.append(el('p','동영상 미리보기를 확인하고 있습니다.','trial-note'));host.append(section);}
 const documents=media.filter(item=>item.kind==='PDF');if(documents.length){const section=el('section',undefined,'company-body');section.append(el('p','더 자세히 알아보기','trial-section-title'),el('h2','카탈로그·소개 자료'));const list=el('div',undefined,'company-documents');for(const item of documents){const href=source(item);if(href){const a=el('a',item.alt||item.name,'trial-button');a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';list.append(a);}else list.append(el('p',item.name+' · 자료 확인 중','trial-note'));}section.append(list);host.append(section);}
 if(!profile.summary&&!profile.products&&preview)host.append(el('p','소개와 제품·서비스 내용을 적으면 여기에 표시됩니다.','trial-note'));
 return host;
}

// A public, static example: no account, private draft, company record or network request.
export function renderEnterpriseExample(host){
 return renderCompany(host,{
  displayName:'우리 기업 이름',enterpriseName:'닥터펫 기업 홍보 홈페이지 예시',
  summary:'우리 기업을 소개하는 공간입니다.\n기업의 강점, 동물병원과 함께하고 싶은 협력 방향을 자유롭게 적을 수 있습니다.',
  products:'주요 제품 소개\n제품의 특징과 공급 안내를 정리해 보세요.\n\n서비스·협력 제안\n동물병원과 나누고 싶은 서비스와 제휴 내용을 소개할 수 있습니다.',
  websiteUrl:'',contactUrl:'',
 },{example:true});
}
