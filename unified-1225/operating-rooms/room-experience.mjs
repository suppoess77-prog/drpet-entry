import {ROOM_NEWS_PATH} from './room-public-links.mjs';
import {mountEnterpriseNetworkDemo} from './enterprise-network-demo.mjs?v=1';
import {homeCalendarMarkup,mountPublicCalendarSpotlight} from './home-calendar-card.mjs?v=13';
import {mountOwnerHeroCarousel, ownerHeroImages} from './owner-hero-carousel.mjs?v=1';
import {mountSourceStrips, sourceStripMarkup, ownerStatsMarkup} from '../home/source-strip.mjs?v=6';
import {mountCounters} from '../home/data-counter.mjs?v=1';
import {enterpriseInteriorHref} from '../shared/enterprise-interior.mjs?v=20261202-enterprise-interiors';
// Presentation only. Called after the operating-room bridge has verified membership.
// Canonical service URLs and existing feature callbacks remain the access boundaries.
import {hospitalServices} from './hospital-menu-order.mjs?v=20261218-owner-room';
import {enterpriseWork} from './enterprise-workspace-view.mjs';
import {icon} from './reused/original-icons.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const roleNames={hospital:'동물병원방',vet:'수의사방',enterprise:'기업방'};
const plain=(id,title,description,href,symbol='grid',extra={})=>({id,title,description,href,icon:symbol,...extra});
const linkLabels={
 'enterprise-hall':['기업·제품 찾아보기','등록된 기업과 제품, 제공 혜택을 살펴보세요.','business'],
 'enterprise-site':['무료 기업 홈페이지','우리 기업의 소개와 제품을 보여주는 공간입니다.','business'],
 'enterprise-business':['제품·기업 혜택 관리','제품과 카탈로그, 동물병원 제공 혜택을 관리하세요.','campaign'],
 contacts:['내 연결·1:1 대화','서로 연결을 수락한 회원과 대화하세요.','users'],
 groups:['모임방·그룹 채팅','동문·지역·학회 모임을 만들고, 모임별로 함께 채팅하세요.','users'],
 network:['추천·거래처 초대','기존 거래처와 동료를 초대하고 연결을 확인하세요.','users'],
 inquiries:['제품 문의·견적 내역','연결된 기업과 주고받은 제품 문의와 견적을 확인하세요.','business'],
 benefits:['내 이용 혜택','현재 계정에 부여된 서비스 혜택을 확인하세요.','support'],
 desk:['소모임 일정·저장 자료','함께하는 모임의 일정과 저장한 자료를 확인하세요.','calendar'],
 services:['서비스 신청·내 문의','신청한 서비스와 내 문의의 진행을 확인하세요.','grid'],
 commerce:['광고·스폰서·공동구매 신청','원하는 홍보 방식을 상담하고 승인 조건을 확인하세요.','campaign'],
 'workspace-card':['내 전자명함','나를 소개하고 연결할 수 있는 명함을 관리하세요.','user'],
 'workspace-saved':['받은 명함','교류한 회원의 명함을 다시 찾아보세요.','users'],
 'workspace-crm':['거래 동물병원·거래처 관리','내 거래처와 초대한 동물병원을 관리하고 엑셀로 등록하세요.','business'],
 'workspace-files':['자료 라이브러리','개인·소속·그룹 권한에 맞는 자료를 모아 보세요.','grid'],
 'workspace-cases':['문의·A/S·업무 관리','제품 문의와 요청, 후속 업무의 진행을 확인하세요.','support'],
 'work-hub':['오늘의 업무','내 일정과 업무를 확인하고 자주 쓰는 기능을 설정하세요.','calendar'],
 'hospital-work':['동물병원 공동업무','직원 업무와 운영 수첩, 공동수요를 함께 관리하세요.','grid'],
 'vet-network':['수의사 Q&A','진료 분야의 질문과 임상 경험을 동료와 나누세요.','users'],
 'enterprise-sales':['영업 활동·성과','상담·방문·다음 연락과 실제 활동 기록을 관리하세요.','calendar'],
 'shared-events':['학술행사·공동 행사','학회·세미나와 함께하는 행사를 확인하세요.','calendar'],
 marketplace:['동물병원 중고장터','병원 집기·일반용품 판매, 구매 요청, 무료 나눔','support'],
 'shared-jobs':['동물병원 구인구직','수의사·동물병원 직원·반려산업 기업 채용을 살펴보세요.','business'],
 'owner-native-notes':['병원 업무서식','인수인계와 발주 메모를 작성해 운영 수첩에 남기세요.','grid'],
 'shared-demand':['공용 수요판','병원·수의사·기업의 요청에 관심을 표시하고 신청하세요.','support'],
 'shared-support':['제품·지원 요청','무료지원센터에서 필요한 제품·지원을 요청하세요.','support'],
 'organization-team':['소속·직원 권한 관리','현재 소속과 직원별 공동운영 권한을 확인하세요.','users']
};
// Owner-only launch navigation. Keep the original destinations and the hidden item in the model for restoration.
const ownerInformationShortcuts=Object.freeze(['shared-events','regional','directory','vet-info','pubmed-research']);
const ownerHiddenInformation=Object.freeze(['news']);
const ownerBusinessShortcuts=Object.freeze(['hospital-13','hospital-14']);
const hospitalShortcuts=Object.freeze(['applications','contacts','inquiries','benefits','workspace-card']);
const enterpriseShortcuts=Object.freeze(['enterprise-hall','benefits','workspace-saved','assistant']);
// These owner routes are distinct from the 24 primary actions. Each
// destination rechecks the caller's approved membership and permissions.
function ownerWorkspaceLinks(model){
 if(!model.items.get('groups')?.href)return '';
 const ids=['network','desk','workspace-saved','services','workspace-cases','enterprise-hall','shared-support','assistant'];
 const items=ids.map(id=>model.items.get(id)).filter(item=>item?.href);
 return '<nav class="dr-owner-tools" aria-label="원장 업무 및 동료 연결">'+items.map(item=>action(item,'dr-catalog-link')).join('')+'</nav>';
}
export function roomExperienceModel(room,entries=[],{inquiryVisible=false}={}){
 if(!Object.hasOwn(roleNames,room?.kind))return null;
 const owner=room.kind==='hospital'&&room.isOwner===true;
 const sharedLayout=owner||room.kind==='vet';
 const items=new Map(entries.map(entry=>{const [title,description,symbol]=linkLabels[entry.view]||[entry.label,'기존 서비스에서 내 정보를 확인하세요.','grid'];return [entry.view,plain(entry.view,title,description,entry.href,symbol)];}));
 const add=item=>(items.set(item.id,item),item.id);
 add(plain('notifications','통합 알림','내 업무와 소모임의 새로운 소식을 확인하세요.','/unified-1225/work-hub/?view=notifications','bell'));
 add(plain('search','통합 검색','내가 볼 수 있는 업무·회원·행사·자료를 찾아보세요.','/unified-1225/work-hub/?view=search','search'));
 add(plain('saved','저장한 항목','저장한 업무와 자료를 다시 확인하세요.','/unified-1225/work-hub/?view=saved','grid'));
 add(plain('assistant','내 개인비서','일정·할 일·메모를 나만의 공간에서 관리하세요.','/unified-1225/work-hub/?view=assistant','calendar'));
 add({id:'personal-health',title:'내 반려동물 건강수첩',description:'내 반려동물의 개인 건강 기록을 확인하세요.',icon:'paw',feature:'health'});
 const publicInfo=[
 ['vet-hub','수의통합관','같은 수의계 뉴스·학술논문·공개 일정을 확인하세요.','/unified-1225/vet-information/','grid'],
 ['pubmed-research','PubMed 논문','최신 임상 논문과 구글 학술검색을 한곳에서','/unified-1225/vet-information/research/','search'],
 ['news','수의계 뉴스','수의계 소식과 전문 매체를 한곳에서',ROOM_NEWS_PATH,'grid'],
 ['vet-info','수의정보 검색','수의 전문 사이트와 지역 정보를 찾아보세요.','/unified-1225/vet-information/search/','search'],
 ['directory','전국 동물병원 검색','이름과 지역으로 찾아보는 동물병원 공공정보','/unified-1225/hospitals-public/','business'],
 ['regional','지역 지원사업·혜택','공식 공고에서 나에게 맞는 지원을 찾아보세요.','/unified-1225/benefits/','support']
 ];
 const publicFeatures={regional:'regionalBenefits',directory:'hospitalDirectory','vet-info':'vetInfoSearch'};
 for(const x of publicInfo)add({...plain(...x),...(publicFeatures[x[0]]?{feature:publicFeatures[x[0]]}:{})});
 if(room.kind!=='enterprise')add({id:'campaign',title:'기업 캠페인 참여',description:'모집 중인 캠페인과 내 참여 결과를 확인하세요.',icon:'campaign',feature:'campaign'});
 let hero,featured,categories;
 if(room.kind==='hospital'){
  for(const row of hospitalServices(room)){
   if(row.number===4)continue; // No operating destination exists; keep its original stable ID in the source.
   add({id:'hospital-'+row.number,title:row.label,description:row.description,icon:({1:'campaign',2:'support',3:'business',5:'users',6:'paw',7:'calendar',8:'grid',9:'search',10:'search',11:'support',12:'calendar',13:'support',14:'support'})[row.number],href:row.href,feature:row.feature,enabled:row.enabled,note:row.enabled?'':row.status,...(row.number===1?{tag:'신청 무료'}:{})});
  }
  const chat=items.get('groups');
  if(chat?.href)items.set('hospital-5',{...items.get('hospital-5'),href:chat.href,feature:undefined});
  hero={eyebrow:'우리 동물병원을 위한 닥터펫',title:'동물병원의 성장,\n좋은 연결에서 시작해요.',description:'무료 홈페이지부터 보호자 소통, 기업 지원과 홍보까지.\n우리 동물병원에 필요한 도움을 한곳에서 만나세요.',primary:'hospital-6',secondary:'hospital-3',image:'/unified-1225/home/assets/hero.webp',imageAlt:'반려견을 돌보는 수의사와 보호자를 표현한 브랜드 이미지',caption:'보호자의 일상과 동물병원을 더 가깝게'};
  featured=owner?['hospital-13','hospital-14','hospital-work']:['hospital-3','hospital-5','marketplace','shared-jobs','hospital-13','hospital-1','hospital-14','hospital-work'];
  categories=[
   {id:'care',title:'보호자 관리·동물병원 운영',description:'우리 동물병원의 얼굴과 매일의 업무',items:owner?[]:['hospital-6','hospital-3','hospital-work','organization-team','applications']},
   {id:'benefits',title:'기업 혜택·동물병원 홍보',description:'받을 수 있는 혜택과 필요한 지원',items:owner?[]:['hospital-13','hospital-14','hospital-1','hospital-2','enterprise-hall','inquiries','benefits']},
   {id:'community',title:'대화·소모임·네트워크',description:'동료·기업과 이어가는 관계',items:owner?[]:['contacts','groups','network','desk','workspace-card','workspace-saved','services','workspace-cases']},
   {id:'information',title:'정보·행사·구인구직',description:'수의계 소식과 새로운 기회',items:['vet-hub','pubmed-research','news','vet-info','directory','regional','shared-events','shared-jobs']},
   {id:'personal',title:'내 업무·자료',description:'나에게 필요한 일을 한곳에서',items:owner?[]:['work-hub','assistant','notifications','search','saved','workspace-files']}
  ];
  add({id:'applications',title:'내 신청',description:owner?'동물병원 명의로 신청한 내역을 확인하세요.':'병원 명의 조회에는 원장 권한이 필요합니다.',icon:'grid',feature:'applications'});
  for(const [id,title] of [['contacts','1:1 대화'],['inquiries','문의/견적'],['benefits','내 혜택'],['workspace-card','전자명함']]){
   if(items.has(id))items.set(id,{...items.get(id),title});
  }
 }else if(room.kind==='vet'){
  if(room.source==='OPERATING_STATUS'){
   add(plain('vet-personal-home','내 수의사 홈페이지','내 이름으로 만든 홈페이지를 꾸미고 저장하세요.','/unified-1225/vet-personal-home/','business'));
   add(plain('vet-personal-care','수의사 홈페이지 24시 건강관리실','보호자 이용 안내와 권한이 있는 병원 상담함을 확인하세요.','/unified-1225/vet-personal-home/?view=care','paw'));
  }
  add(plain('vet-directory','동료 수의사 찾기','관심 진료 분야와 지역이 맞는 동료를 만나세요.','/unified-1225/vet-network/?view=directory','users'));
  add(plain('associations','학회·협회·동문 모임','학회와 동문, 지역 모임의 연결을 이어가세요.','/unified-1225/vet-network/?view=associations','users'));

  add({id:'promotion-directory',title:'홍보체험단 안내',description:'동물병원 명의 신청은 해당 병원의 원장 권한으로 이용합니다.',icon:'campaign',feature:'promotion'});
  // The vet room owns its navigation. Never import hospital management actions into this list.
  add({id:'applications',title:'내 신청',description:'수의사 개인 명의로 요청한 장비 데모를 확인하세요.',icon:'grid',feature:'applications'});
  add({id:'hospital-5',title:'모임방·그룹 채팅',description:'모임별로 동료와 대화하세요.',icon:'users',...(items.get('groups')?.href?{href:items.get('groups').href}:{feature:'groupLocal'})});
  if(items.has('organization-team'))items.set('organization-team',{...items.get('organization-team'),title:'내 소속·권한 확인'});
  add(plain('hospital-13','기업·제품·혜택 보기','기업이 제공하는 제품·서비스와 지원 혜택을 살펴보세요.','/unified-1225/enterprise-hall/?view=campaigns','business'));
  const events=items.get('shared-events');
  if(events)items.set('shared-events',{...events,title:'학술·공동행사 캘린더'});
  hero={eyebrow:'수의사님을 위한 닥터펫',title:'수의사의 성장,\n좋은 연결에서 시작해요.',description:'동료에게 묻고, 학회 소식을 보고, 필요한 일을 바로 시작하세요.',primary:'hospital-5',secondary:'vet-network',image:'/unified-1225/home/assets/community.webp',imageAlt:'자료를 함께 살펴보는 동료 수의사들을 표현한 브랜드 이미지',caption:'동료와 나누는 배움과 소통'};
  featured=['vet-network','shared-events','marketplace','shared-jobs','promotion-directory','news','vet-info'];
  categories=[
   {id:'care',title:'내 홈페이지·소속',description:'수의사 홈페이지와 소속을 확인하세요.',items:['vet-personal-home','vet-personal-care','organization-team']},
   {id:'benefits',title:'기업 혜택·동물병원 홍보',description:'필요한 혜택과 홍보 정보를 살펴보세요.',items:['enterprise-hall','shared-support','inquiries','benefits']},
   {id:'community',title:'대화·소모임·네트워크',description:'동료·기업과 이어가는 관계',items:['contacts','network','vet-network','vet-directory','associations','desk','workspace-card','workspace-saved','services','workspace-cases']},
   {id:'information',title:'정보·행사·구인구직',description:'수의계 소식과 새로운 기회',items:['vet-hub','pubmed-research','news','vet-info','directory','regional','shared-events']},
   {id:'personal',title:'내 업무·자료',description:'나에게 필요한 일을 한곳에서',items:['applications','work-hub','assistant','saved','workspace-files']}
  ];
 }else{
  items.delete('personal-health');
  items.set('contacts',{...items.get('contacts'),title:'내 동물병원·수의사 연결',description:'초대를 수락한 동물병원·수의사와 관계를 이어가세요.'});
  items.set('shared-support',{...items.get('shared-support'),title:'동물병원 지원 요청·매칭',description:'열람이 허용된 동물병원 수요를 살펴보고 제품·지원을 제안하세요.'});
  items.set('groups',{...items.get('groups'),title:'기업 모임방',description:'내가 참여한 모임에서 동료와 협력 기업의 소식을 나누세요.'});
  items.set('inquiries',{...items.get('inquiries'),description:'접수한 제품 문의와 견적 진행을 확인하세요.'});
  add({id:'enterprise-ads',title:'광고·스폰서 배너 신청',description:'게재 위치를 선택하고 심사 내역을 확인하세요.',icon:'campaign',page:'business:AD'});
  add({id:'original-campaigns',title:'캠페인 심사·참여·결과',description:'심사 상태와 모집 현황, 참여 결과를 확인하세요.',icon:'campaign',page:'business:CAMPAIGN'});
  add({id:'enterprise-team',title:'기업 소속·팀원',description:'현재 승인된 소속과 팀원을 확인하세요.',icon:'users',page:'enterprise'});
  if(inquiryVisible)add({id:'enterprise-inquiry',title:'기업 문의·제안 접수',description:'우리 기업의 문의와 제안 접수 내역을 확인하세요.',icon:'support',page:'enterpriseInquiry'});
  hero={eyebrow:'동물병원과 함께 성장하는 파트너',title:'동물병원을 만나고,\n새로운 협력을 시작하세요.',description:'제품을 소개하고, 필요한 지원을 제안하세요.\n새로운 연결부터 거래처 관리까지 한곳에서.',primary:'contacts',secondary:'shared-support',image:'/unified-1225/home/assets/partnership-team.webp',imageAlt:'협력을 논의하는 기업과 전문가를 표현한 브랜드 이미지',caption:'일회성 소개에서 오래가는 거래 관계로'};
  featured=['enterprise-site','enterprise-business','workspace-crm','enterprise-sales','shared-support','groups'];
  categories=[
   {id:'connections',title:'동물병원 연결·영업',description:'관계를 쌓고 다음 업무를 이어가는 곳',items:['directory','contacts','workspace-crm','enterprise-sales','network','inquiries','workspace-cases']},
   {id:'promotion',title:'기업 소개·제품·홍보',description:'우리 기업의 가치를 보여주는 곳',items:['enterprise-site','enterprise-business','enterprise-hall','original-campaigns','enterprise-ads','commerce','benefits']},
   {id:'community',title:'매칭·소모임·행사',description:'필요를 만나고 함께하는 활동',items:['vet-hub','pubmed-research','shared-events','news','vet-info','shared-support','groups','desk','shared-jobs','workspace-card','workspace-saved','services']},
   {id:'personal',title:'내 업무·팀·자료',description:'담당자와 자료를 한곳에서 관리',items:['work-hub','assistant','notifications','search','saved','workspace-files','organization-team','enterprise-team']}
  ];
 }
 if(inquiryVisible&&room.kind==='enterprise')categories[2].items.push('enterprise-inquiry');
 if(owner){
  for(const [id,title,description] of [
   ['hospital-13','기업·제품·혜택 보기','기업이 제공하는 제품·서비스와 지원 혜택을 살펴보세요.'],
   ['hospital-14','기업에 무료 지원 요청','동물병원에 필요한 제품이나 지원을 기업에 요청하세요.']
  ]){const item=items.get(id);if(item)items.set(id,{...item,title,description});}
  const events=items.get('shared-events');
  if(events)items.set('shared-events',{...events,title:'학술·공동행사 캘린더'});
  categories=categories.filter(c=>c.id!=='information');
 }
 // Owner sidebar shortcuts stay registered; only their duplicates in the service catalogue are omitted.
 const sidebarOnly=new Set(owner?['hospital-6','hospital-3','hospital-1','hospital-2','marketplace','shared-jobs',...ownerInformationShortcuts,...ownerHiddenInformation,...ownerBusinessShortcuts,'enterprise-hall']:room.kind==='vet'?['groups','marketplace','shared-jobs','regional','directory','vet-info']:[]);
 if(sidebarOnly.size)categories=categories.map(c=>({...c,items:c.items.filter(id=>!sidebarOnly.has(id))}));
 if(room.kind!=='enterprise'){add({id:'pet-industry-inline',title:'반려산업관',description:'업종과 지역으로 업체를 찾아보세요.',icon:'search',feature:'publicIndustry'});const group=categories.find(c=>c.id===(owner?'benefits':'information'));if(group&&!sharedLayout)group.items.push('pet-industry-inline');}
 add({id:'enterprise-seminar',title:'기업 세미나',description:'영상·라이브 참여와 수료 확인',icon:'campaign',feature:'enterpriseSeminar'});
 if(!sharedLayout&&room.kind!=='enterprise'){const group=categories.find(c=>c.id==='benefits');group?.items.unshift('enterprise-seminar','campaign');}
 const demandGroup=categories.find(c=>c.id==='community');if(!owner&&items.has('shared-demand'))demandGroup?.items.unshift('shared-demand');
 const assigned=new Set(categories.flatMap(c=>c.items));
 // Owner quick actions and the support entry already have dedicated links; omit their duplicate fallback rows.
 if(owner){assigned.add('shared-demand');assigned.add('owner-native-notes');assigned.add('work-hub');assigned.add('saved');assigned.add('shared-support');assigned.add('workspace-files');assigned.add('contacts');assigned.add('groups');assigned.add('workspace-card');assigned.add('workspace-saved');assigned.add('workspace-cases');assigned.add('network');assigned.add('desk');assigned.add('services');assigned.add('hospital-work');assigned.add('organization-team');assigned.add('applications');assigned.add('inquiries');assigned.add('benefits');}
 const remaining=entries.map(e=>e.view).filter(id=>items.has(id)&&!assigned.has(id)&&!sidebarOnly.has(id));
 if(remaining.length)categories[categories.length-1].items.push(...remaining);
 categories=categories.map(c=>({...c,items:c.items.filter(id=>items.has(id))})).filter(c=>c.items.length);
 return {kind:room.kind,role:roleNames[room.kind],name:room.name||roleNames[room.kind],hero,featured,categories,items,quick:sharedLayout?['work-hub','saved','workspace-files']:['work-hub','notifications','search','saved'],contact:room.kind==='enterprise'?'contacts':'groups'};
}
function action(item,cls='',label,caption){
 if(!item)return '';
 const disabled=item.enabled===false;const title=label||item.title;
 const titleId='dr-owner-tile-title-'+item.id;
 const inner=caption?`${icon(item.icon)}<span class="dr-owner-tile-copy"><strong id="${esc(titleId)}">${esc(title)}</strong><span class="dr-owner-tile-caption">${esc(caption)}</span></span>`:`${icon(item.icon)}<span>${esc(title)}</span>`;
 const labelAttr=caption?` aria-labelledby="${esc(titleId)}"`:'';
 const menuAttr=cls==='dr-side-link'&&item.feature?` data-dr-menu-page="${esc(item.feature)}"`:'';

 if(disabled)return `<button type="button" class="${cls} dr-disabled" disabled title="${esc(item.note)}">${inner}</button>`;
 if(item.href&&!['regionalBenefits','hospitalDirectory','vetInfoSearch'].includes(item.feature))return `<a class="${cls}"${labelAttr} href="${esc(item.href)}"${/^https:/.test(item.href)?' rel="noreferrer" referrerpolicy="no-referrer"':''}>${inner}</a>`;
 return `<button type="button" class="${cls}"${labelAttr} data-dr-action="${esc(item.id)}"${menuAttr}>${inner}</button>`;
}
function featureCard(item){
 if(!item)return '';
 return `<article class="dr-service-card${item.enabled===false?' dr-unavailable':''}"><div class="dr-card-top"><span class="dr-service-icon">${icon(item.icon)}</span>${item.tag?`<span class="dr-tag">${esc(item.tag)}</span>`:''}</div><h3>${esc(item.title)}</h3><p>${esc(item.description)}</p>${action(item,'dr-card-action',item.enabled===false?'원장 권한으로 이용':'이용하기')}</article>`;
}
function ownerOperations(model,mobile=false){
 const first=model.items.get('organization-team'),second=model.items.get('hospital-work');
 if(!first?.href||!second?.href)return '';
 const cls=mobile?'dr-catalog-link':'dr-side-link',shell=mobile?'dr-category dr-owner-operations':'dr-owner-operations';
 const summary=mobile?'<span class="dr-category-label"><strong>병원 운영</strong></span><span class="dr-expand" aria-hidden="true">+</span>':'';
 return `<details class="${shell}"><summary class="${mobile?'':cls}">${mobile?summary:icon('business')+'<span>병원 운영</span><span class="dr-owner-folder-chevron" aria-hidden="true"></span>'}</summary><div class="dr-owner-operations-links">${action(first,cls,'1. 직원 초대·권한 관리')}${action(second,cls,'2. 공동업무·운영 수첩')}</div></details>`;
}
const ownerTileCaptions={
 'hospital-3':'우리 병원 홈페이지 만들기','hospital-6':'보호자와 소통하고 기록 보기',
 'hospital-14':'필요한 제품과 지원 요청하기','hospital-1':'홍보체험단 신청과 내역 보기',
 'hospital-2':'치료기 체험 신청하기','hospital-5':'동료 모임과 거래처 대화',
 marketplace:'병원 물품 사고팔기·나눔','shared-jobs':'채용 공고 올리고 찾아보기',
 'shared-demand':'관심·공동구매·협력 요청','shared-events':'학회·세미나와 공동 일정','regional':'지역별 지원 공고 확인',
 directory:'병원 이름과 지역으로 검색','vet-info':'수의학 자료와 전문 사이트',
 'hospital-13':'기업 제품과 제공 혜택 확인',
 campaign:'모집 공고와 참여 결과 확인',applications:'신청 내역과 진행 상태 확인',
 contacts:'연결된 회원과 대화하기',inquiries:'요청한 견적과 답변 보기',benefits:'이용 가능한 혜택 확인',
 'workspace-card':'내 명함 관리하기','vet-network':'진료 질문과 답변 나누기','vet-directory':'동료 프로필 살펴보기',
 associations:'학회와 동문 모임 찾기','promotion-directory':'홍보체험단 안내 확인',
 'pubmed-research':'임상 논문과 학술 자료 찾기','enterprise-seminar':'영상과 라이브 강의 보기',
 'pet-industry-inline':'업종별 업체 찾기','owner-native-notes':'인수인계와 발주 메모 작성',
 'vet-personal-home':'내 소개와 진료 분야 관리','vet-personal-care':'보호자 이용 안내 보기'
};
function linkedRoomStats(model){
 const ids=['directory','regional','vet-info'];
 let index=0;
 return ownerStatsMarkup
  .replace('<span>전국 동물병원</span>','<span>닥터펫 전국 동물병원</span>')
  .replace('<span>수의정보·사이트</span>','<span>닥터펫 수의정보 사이트</span>')
  .replace(/<div class="dr-public-stat">([\s\S]*?)<\/div>/g,(card,contents)=>{
   const item=model.items.get(ids[index++]);
   if(!item?.href || item.enabled===false)return card;
   return `<a class="dr-public-stat" href="${esc(item.href)}"${/^https:/.test(item.href)?' rel="noreferrer" referrerpolicy="no-referrer"':''}>${contents}</a>`;
  });
}
export function renderOwnerCategorySource(room){
 if(room?.kind!=='hospital'||room.isOwner!==true)return '';
 return sourceStripMarkup.replace(/제공처 바로가기/g,'제공처');
}
export function mountOwnerCategorySource(main,room){
 const markup=renderOwnerCategorySource(room);
 if(!main||!markup)return;
 const footer=main.ownerDocument.createElement('div');
 footer.dataset.drOwnerCategorySource='';
 footer.innerHTML=markup;
 main.after(footer);
 mountSourceStrips(footer);
}
export function renderOwnerHomepageInfo(room){
 if(room?.kind!=='hospital'||room.isOwner!==true)return '';
 const model=roomExperienceModel(room);
 const sources=renderOwnerCategorySource(room);
 return roomBenefitsIntro('hospital',room)+linkedRoomStats(model)+sources;
}
export function mountOwnerHomepageInfo(host,room){
 const html=renderOwnerHomepageInfo(room);
 if(!html)return;
 host.innerHTML=html;
 mountCounters(host);mountSourceStrips(host);
}
function benefitCarousel(model,owner){
 const slides=favoriteServiceIds(model,owner).map(id=>{
  const item=model.items.get(id);if(!item)return '';
  const src=ownerHeroImages[id]?'/unified-1225/home/home-motion-assets/service-'+ownerHeroImages[id]+'.jpg':'/unified-1225/home/assets/community.webp';
  const slideAction=action(item,'dr-hero-slide-link');
  return `<article class="dr-hero-slide" data-dr-hero-slide data-service-id="${esc(id)}" hidden><img alt="" data-src="${esc(src)}" decoding="async"><div class="dr-hero-slide-caption"><span>닥터펫 주요 서비스</span>${slideAction}</div></article>`;
 }).join('');
 return `<div class="dr-hero-carousel" data-dr-hero-carousel hidden aria-label="닥터펫 주요 서비스 슬라이드">${slides}<div class="dr-hero-carousel-controls"><button type="button" data-dr-hero-prev aria-label="이전 서비스">‹</button><span data-dr-hero-index></span><button type="button" data-dr-hero-next aria-label="다음 서비스">›</button><button type="button" data-dr-hero-toggle aria-label="자동 넘김 일시정지">일시정지</button></div></div>`;
}
export function roomBenefitsIntro(kind,room){
 // Authenticated workspaces lead to the actual benefit ledger.
 const member=room?.roomId&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(room.roomId);
 if(member){
  const href='/unified-1225/community/?'+new URLSearchParams({view:'benefits',fromRoomId:room.roomId});
  return `<section class="dr-benefits-intro" data-dp-benefits-intro><div><h2>내 이용 혜택</h2><p>현재 이용할 수 있는 혜택과 적용 조건을 확인하세요.</p></div><a class="dr-button dr-primary" href="${esc(kind==='enterprise'?enterpriseInteriorHref(href):href)}">혜택 확인</a></section>`;
 }
 const byRole={
  hospital:['원장님을 위한 닥터펫 혜택','무료 병원 홈페이지, 보호자 소통, 기업 지원을 어떻게 쓰는지 미리 보세요.','/unified-1225/home/assets/hero.webp'],
  vet:['수의사님을 위한 닥터펫 혜택','동료 찾기, 학술·공동행사, 구인구직을 실제 이용 흐름으로 살펴보세요.','/unified-1225/home/assets/community.webp'],
  staff:['병원 직원·구성원을 위한 닥터펫 혜택','초대를 받은 뒤 내 권한 안에서 업무를 확인하고, 운영 기록을 팀과 나눠 보세요.','/unified-1225/home/assets/partnership-team.webp'],
  enterprise:['기업을 위한 닥터펫 혜택','병원 매칭부터 제품·캠페인 홍보, 보호자 브랜드 소개까지 살펴보세요.','/unified-1225/home/assets/partnership-team.webp']
 }[kind];if(!byRole)return '';
 const [title,description,photo]=byRole;
 return `<section class="dr-benefits-intro" data-dp-benefits-intro><img src="${photo}" alt="" width="120" height="78" loading="lazy"><div><span>닥터펫 시연</span><h2>${title}</h2><p>${description}</p></div><a class="dr-button dr-primary" href="/unified-1225/benefits-demo/?role=${kind}">내 혜택 체험하기</a></section>`;
}
export function renderRoomExperience(room,entries=[],options={}){
 const m=roomExperienceModel(room,entries,options);if(!m)return '';
 const owner=room.kind==='hospital'&&room.isOwner===true;
 // One owner service grid mirrors the sidebar on both PC and mobile.
 const vet=room.kind==='vet',mirrored=owner||vet;
 const tileIds=['vet-personal-home','vet-personal-care',...favoriteServiceIds(m,owner),'enterprise-seminar','pet-industry-inline','shared-demand','owner-native-notes','campaign',...(owner?hospitalShortcuts:[])].filter(id=>m.items.has(id));
 const ownerServiceGrid=mirrored?`<nav class="dr-owner-service-grid" aria-label="${owner?'원장방':'수의사방'} 주요 서비스">${owner?`<h2 class="dr-owner-grid-title"><span>원장님을 위한</span><span>닥터펫 서비스 <b>${tileIds.length}가지</b></span></h2>`:''}${tileIds.map(id=>action(m.items.get(id),'dr-owner-service-tile',undefined,ownerTileCaptions[id])).join('')}</nav>${owner?`<div class="dr-mobile-owner-services">${ownerOperations(m,true)}</div>${ownerWorkspaceLinks(m)}`:''}`:'';
 return `<div class="dr-room-home" data-room-kind="${m.kind}">${mirrored?'<div class="dr-home-top">':''}<section class="dr-hero" id="dr-room-home" aria-labelledby="dr-room-title"><div class="dr-hero-copy"><p class="dr-eyebrow">${esc(m.hero.eyebrow)}</p><h1 id="dr-room-title">${m.hero.title.split('\n').map(esc).join('<br>')}</h1><p class="dr-hero-description">${m.hero.description.split('\n').map(esc).join('<br> ')}</p><div class="dr-hero-actions">${action(m.items.get(m.hero.primary),'dr-button dr-primary')}${action(m.items.get(m.hero.secondary),'dr-button dr-secondary')}</div>${m.kind==='hospital'?'<p class="dr-hero-note">24시 건강관리실은 언제든 기록하고 소통하는 공간입니다. 답변은 동물병원 운영시간에 따라 달라집니다.</p>':''}</div><figure class="dr-hero-image"><img src="${m.hero.image}" alt="${esc(m.hero.imageAlt)}" width="800" height="600" fetchpriority="high"><figcaption>${icon('support')}<span>${esc(m.hero.caption)}</span></figcaption>${mirrored?benefitCarousel(m,owner):''}</figure></section>${mirrored?homeCalendarMarkup()+'</div>':''}<nav class="dr-quick-nav" aria-label="공통 업무 바로가기">${m.quick.map(id=>action(m.items.get(id),'dr-quick-link',owner&&id==='workspace-files'?'내 자료':undefined)).join('')}</nav>${mirrored?linkedRoomStats(m)+roomBenefitsIntro(m.kind,room):m.kind==='hospital'?roomBenefitsIntro('staff',room):''}${mirrored?'':`<section class="dr-featured" aria-labelledby="dr-featured-title"><header class="dr-section-heading"><div><p class="dr-eyebrow">${m.kind==='hospital'?'우리 동물병원을 위해':m.kind==='vet'?'수의사의 일상을 위해':'우리 기업의 성장을 위해'}</p><h2 id="dr-featured-title">먼저 만나볼 서비스</h2></div><a href="#dr-all-services" class="dr-all-link">전체 서비스 보기</a></header><div class="dr-service-grid">${m.featured.map(id=>featureCard(m.items.get(id))).join('')}</div></section>`}${mirrored?'':`<section class="dr-connect-strip"><span class="dr-connect-icon">${icon('users')}</span><div><h2>${m.kind==='enterprise'?'좋은 거래 관계는 대화에서 시작합니다.':'동물병원·수의사 모임을 한곳에서'}</h2><p>${m.kind==='enterprise'?'내 거래처를 초대하고, 연결을 수락한 동물병원과 소통하세요.':'동문·지역·학회별로 모임을 만들고, 그룹 채팅으로 소식과 자료를 나누세요.'}</p></div>${action(m.items.get(m.contact),'dr-button dr-secondary',m.kind==='enterprise'?'내 연결 보기':'모임방·그룹 채팅 열기')}</section>`}<section id="dr-all-services" class="dr-all-services${mirrored?' dr-owner-service-section':''}" ${mirrored?'aria-label="서비스 목록"':'aria-labelledby="dr-all-title"'}>${mirrored?`<h2 class="dr-owner-services-title">${owner?'원장님':'수의사님'}을 위한 닥터펫 서비스 </h2>`:`<header class="dr-section-heading"><div><p class="dr-eyebrow">필요할 때 쉽게 찾으세요</p><h2 id="dr-all-title">모든 서비스, 한곳에서</h2></div>${room.kind==='vet'?action(m.items.get('search'),'dr-all-link dr-catalog-search'):''}<a href="/unified-1225/work-hub/" class="dr-all-link">내 바로가기 설정</a></header>`}<div class="dr-catalog">${ownerServiceGrid}${m.categories.map(c=>`<details class="dr-category" id="dr-${c.id}"${vet?' open':''}><summary><span class="dr-category-label"><strong>${esc(c.title)}</strong><span>${esc(c.description)}</span></span><span class="dr-expand" aria-hidden="true">+</span></summary><nav aria-label="${esc(c.title)}">${c.items.map(id=>m.items.get(id)).filter(Boolean).map(item=>`<div class="dr-catalog-row">${action(item,'dr-catalog-link')}<p>${esc(item.enabled===false?item.note:item.description)}</p></div>`).join('')}</nav></details>`).join('')}</div></section>${room.kind==='enterprise'?linkedRoomStats(m):''}<footer class="dr-room-footer"><span>닥터펫 · 동물병원 성장 플랫폼</span><a href="/unified-1225/home/">닥터펫 홈페이지</a></footer>${(owner||room.kind==='vet'||room.kind==='enterprise')?(mirrored?sourceStripMarkup.replace('제공처 바로가기</h2>','제공처<span class="dr-source-heading-suffix"> 바로가기</span></h2>'):sourceStripMarkup):''}</div>`;
}
export function revealRoomCategory(host,id){
 if(typeof id!=='string'||!/^[a-z-]+$/.test(id))return;
 const target=host.querySelector(id==='all'?'#dr-all-services':'#dr-'+id);
 if(!target)return;
 if(id==='all'&&target.closest('.dr-room-home[data-room-kind="vet"]')){
  for(const category of target.querySelectorAll('details.dr-category'))category.open=true;
 }
 if(target.tagName==='DETAILS')target.open=true;
 target.scrollIntoView({block:'start',behavior:'instant'});
 (id==='all'&&target.querySelector('.dr-owner-service-tile')||target.querySelector('summary'))?.focus({preventScroll:true});
}
const ownerFavorites=Object.freeze(['hospital-3','hospital-6','hospital-1','hospital-2','hospital-5','marketplace','shared-jobs']);
export function favoriteServiceIds(model,owner=false){
 if(model.kind==='vet')return ['vet-network','vet-directory','associations','applications','hospital-5','marketplace','shared-jobs','promotion-directory',...ownerInformationShortcuts,'hospital-13'];
 return owner?[...ownerFavorites.slice(0,2),'hospital-14',...ownerFavorites.slice(2),...ownerInformationShortcuts,'hospital-13']:[...new Set([model.hero.primary,...model.featured.slice(0,3)])];
}
function addDesktopHomeSearch(nav,home,href){
 if(!home||!href)return;
 const d=nav.ownerDocument,row=d.createElement('div');row.className='dr-home-search-row';
 const search=d.createElement('a');search.className='dr-side-link dr-home-search';search.href=href;
 search.setAttribute('aria-label','통합 검색');search.title='통합 검색';search.innerHTML=icon('search');
 home.replaceWith(row);row.append(home,search);
}
export function renderRoomSidebar(model,{owner,sharedLayout}){
 const categoryLinks=model.categories.map(c=>`<button type="button" class="dr-side-link" data-dr-category="${c.id}">${icon(c.id==='community'?'users':c.id==='personal'?'calendar':c.id==='information'?'search':'grid')}<span>${esc(c.title)}</span></button>`).join('');
 const todayLink=action(model.items.get('work-hub'),'dr-side-link','오늘의 업무');
 const grouped=sharedLayout?(model.kind==='vet'?`<p class="dr-nav-label">기능별로 찾아보기</p>${categoryLinks}`:''):`<p class="dr-nav-label">기능별로 찾아보기</p>${categoryLinks}<div class="dr-side-tools">${todayLink}${action(model.items.get('assistant'),'dr-side-link')+action(model.items.get('search'),'dr-side-link')}</div>`;
 const favoriteIds=['vet-personal-home','vet-personal-care',...favoriteServiceIds(model,owner),'enterprise-seminar','shared-demand','owner-native-notes','campaign',...(model.kind==='hospital'?hospitalShortcuts:model.kind==='enterprise'?enterpriseShortcuts:[])];
 return `<button class="dr-side-link" type="button" data-dr-home aria-current="page">${icon('home')}<span>${sharedLayout?'내 홈':model.role+' 홈'}</span></button>${sharedLayout?'<div class="dr-owner-favorites-divider" aria-hidden="true"></div>':'<p class="dr-nav-label">자주 찾는 서비스</p>'}${favoriteIds.map(id=>action(model.items.get(id),'dr-side-link')).join('')}${owner?ownerOperations(model):''}${grouped}`;
}
export function syncRoomMenuCurrent(host,route){
 const nav=host.querySelector('.dr-side-nav');if(!nav)return;
 const buttons=[...nav.querySelectorAll('.dr-side-link')];
 const hrefKey=value=>{
  try{const url=new URL(value,host.ownerDocument.location.origin);if(url.origin!==host.ownerDocument.location.origin)return null;return [url.pathname,url.searchParams.get('view')||''];}catch{return null;}
 };
 let choice;
 if(route.page==='pinnedService'){
  const key=hrefKey(route.path);
  if(key){
   const links=buttons.map(button=>[button,hrefKey(button.getAttribute('href')||'about:blank')]).filter(([,href])=>href?.[0]===key[0]);
   choice=links.find(([,href])=>href[1]===key[1])?.[0];
   if(!choice&&links.length===1&&key[0]!=='/unified-1225/work-hub/')choice=links[0][0];
   if(!choice&&key[0]==='/unified-1225/community/'&&key[1]==='groups')choice=buttons.find(button=>button.dataset.drMenuPage==='groupLocal');
  }
 }else if(route.page==='home')choice=buttons.find(button=>button.hasAttribute('data-dr-home')||button.dataset.drEnterprisePage==='home');
 else if(route.page==='category')choice=buttons.find(button=>button.dataset.drCategory===route.category);
 else{
  const page=route.page==='guardianInbox'?'guardianIntro':route.page==='enterprisePlacement'?'business:AD':route.page;
  choice=buttons.find(button=>button.dataset.drMenuPage===page||button.dataset.drEnterprisePage===page);
  if(!choice&&['business:CAMPAIGN','business:APPLICATION'].includes(page))choice=buttons.find(button=>button.dataset.drEnterprisePage==='enterprise-work-campaign');
 }
 for(const button of buttons){
  if(button===choice)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
 }
 const parent=choice?.closest('.dr-owner-operations');
 if(parent)parent.open=true;
}
export function mountRoomExperience(host,room,{entries=[],page='home',inquiryVisible=false,onFeature,onPage,onHome,onCategory}={}){
 const model=roomExperienceModel(room,entries,{inquiryVisible});if(!model)return;
 const d=host.ownerDocument,shell=host.querySelector('.hzip-surface,#dp-vet-room,.enterprise-shell');if(!shell)return;
 shell.classList.add('dr-refreshed-room');shell.dataset.drRole=room.kind;
 if(!d.head.querySelector('link[data-room-experience-style]')){
  const style=d.createElement('link');style.dataset.roomExperienceStyle='';style.rel='stylesheet';
  style.href=new URL('./styles/room-experience.css?v=20261225-rooms-r2',import.meta.url).href;d.head.append(style);
 }
 if(!d.head.querySelector('link[data-dp-source-styles],link[data-room-shell-style="home-source-strip"]')){const style=d.createElement('link');style.dataset.dpSourceStyles='';style.dataset.roomShellStyle='home-source-strip';style.rel='stylesheet';style.href=new URL('../home/source-strip.css?v=6',import.meta.url).href;d.head.append(style);}
 const owner=room.kind==='hospital'&&room.isOwner===true,sharedLayout=owner||room.kind==='vet';
 const oldNav=host.querySelector('.hzip-sidebar,.vr-nav,.dp-sidebar .dp-nav');
 const nav=d.createElement('nav');nav.className='dr-side-nav';nav.setAttribute('aria-label',model.role+' 메뉴');
 nav.innerHTML=renderRoomSidebar(model,{owner,sharedLayout});
 if(room.kind==='enterprise'){
  shell.classList.add('dr-enterprise-workspace');
  const ad=model.items.get('enterprise-ads');
  const menus=[['home','내 홈','home'],...enterpriseWork];
  menus.splice(menus.findIndex(([key])=>key==='enterprise-work-ad')+1,0,[ad.page,ad.title,ad.icon]);
  nav.innerHTML=menus.map(([key,label,symbol])=>`<button type="button" class="dr-side-link" data-dr-enterprise-page="${esc(key)}"${(page===key||(key==='business:AD'&&page==='enterprisePlacement')||(key==='enterprise-work-campaign'&&['business:CAMPAIGN','business:APPLICATION'].includes(page)))?' aria-current="page"':''}>${icon(symbol)}<span>${esc(label)}</span></button>`).join('');
  const links=enterpriseShortcuts.map(id=>model.items.get(id)).filter(item=>item?.href)
   .map(item=>({...item,href:enterpriseInteriorHref(item.href)}));
  nav.insertAdjacentHTML('beforeend',links.map(item=>action(item,'dr-side-link')).join(''));
  const seminarShortcut=d.createElement('button');seminarShortcut.type='button';seminarShortcut.className='dr-side-link';
  seminarShortcut.innerHTML=icon('campaign')+'<span>기업 세미나</span>';seminarShortcut.onclick=()=>onFeature?.('enterpriseSeminar');
  const campaignMenu=nav.querySelector('[data-dr-enterprise-page="enterprise-work-campaign"]');
  if(campaignMenu)campaignMenu.after(seminarShortcut);else nav.append(seminarShortcut);
  seminarShortcut.insertAdjacentHTML('afterend',action(model.items.get('shared-demand'),'dr-side-link'));
  addDesktopHomeSearch(nav,nav.querySelector('[data-dr-enterprise-page="home"]'),enterpriseInteriorHref(model.items.get('search')?.href));
  for(const [href,label,symbol] of [['/unified-1225/events/','공동 행사 날짜 달력','calendar'],['/unified-1225/vet-information/','수의통합관','grid'],[ROOM_NEWS_PATH,'수의계 뉴스','grid'],['/unified-1225/vet-information/research/','PubMed 논문','search'],['/unified-1225/hospitals-public/','전국 동물병원 검색','search'],['/unified-1225/events/?view=enterprise-events','기업 행사·지원 등록','campaign']]){
   const shortcut=d.createElement('a');shortcut.className='dr-side-link';shortcut.href=href;shortcut.innerHTML=icon(symbol)+'<span>'+label+'</span>';nav.append(shortcut);
  }

  nav.addEventListener('click',event=>{const button=event.target.closest('[data-dr-enterprise-page]');if(button&&nav.contains(button))void onPage?.(button.dataset.drEnterprisePage);});
  const bottom=shell.querySelector('.dp-mobile-nav');
  const interior=id=>{const item=model.items.get(id);return item?.href?{...item,href:enterpriseInteriorHref(item.href)}:item;};
  if(bottom)bottom.innerHTML=`<button type="button" data-dr-home>${icon('home')}<span>홈</span></button>${action(interior('contacts'),'','대화')}${action(interior('work-hub'),'','내 업무')}<button type="button" data-dr-enterprise-all>${icon('menu')}<span>전체 메뉴</span></button><button type="button" data-dr-rooms>${icon('user')}<span>내 방</span></button>`;
  const all=bottom?.querySelector('[data-dr-enterprise-all]');
  all?.addEventListener('click',async()=>{if(page!=='home')await onHome?.();const menu=host.querySelector('#dr-enterprise-all');menu?.scrollIntoView?.({block:'start'});if(menu){menu.tabIndex=-1;menu.focus({preventScroll:true});}});
  bottom?.querySelector('[data-dr-home]')?.addEventListener('click',()=>onHome?.());
  const existingNav=shell.querySelector('.dp-sidebar .dp-nav');
  nav.classList.add('dp-nav');existingNav?.replaceWith(nav);
  bottom?.classList.add('dr-mobile-nav');
  shell.querySelector('.ep-header-action[href="#ep-notices"]')?.remove();
  const previous=shell.querySelector('.ep-header-action[data-page="business:notifications"]');
  if(previous){const a=d.createElement('a');a.className=previous.className;a.href='/unified-1225/work-hub/?view=notifications';a.innerHTML=previous.innerHTML;previous.replaceWith(a);}
  const profile=shell.querySelector('.dp-top-actions .dp-profile-session-actions');
  if(profile){const account=d.createElement('details');account.className='dr-account-menu';const summary=d.createElement('summary');summary.innerHTML=icon('user')+'<span>프로필</span>';const panel=d.createElement('div');panel.className='dr-account-panel';panel.append(profile);account.append(summary,panel);shell.querySelector('.dp-top-actions')?.append(account);}
  const main=shell.querySelector('.dp-main');if(main){main.dataset.currentPage=page;
   const catalog=page==='home'&&main.querySelector('#dr-enterprise-all .dr-enterprise-grid');
   if(catalog&&!catalog.querySelector('[data-dr-enterprise-shortcut]')){
    for(const item of links){
     const card=d.createElement('article');card.dataset.drEnterpriseShortcut=item.id;
     card.innerHTML=`<h3>${esc(item.title)}</h3><p>${esc(item.description)}</p>${action(item,'dr-enterprise-link',item.title+' 열기')}`;
     catalog.append(card);
    }
   }
   if(page==='home'&&!main.querySelector('[data-dr-enterprise-home-info]')){main.insertAdjacentHTML('beforeend',`<div data-dr-enterprise-home-info>${linkedRoomStats(model)}${sourceStripMarkup}</div>`);mountCounters(main);mountSourceStrips(main);}
   if(page==='home'&&model.items.has('shared-demand')&&!main.querySelector('[data-dp-enterprise-demand]')){
    const card=d.createElement('section');card.dataset.dpEnterpriseDemand='';card.className='dp-enterprise-demo-entry';
    card.innerHTML='<div><h2>공용 수요판</h2><p>병원·수의사·기업이 필요한 품목과 협력 기회를 모아요.</p></div>'+action(model.items.get('shared-demand'),'dr-button dr-primary','공용 수요판 열기');
    const hero=main.querySelector('.dr-enterprise-hero');if(hero)hero.after(card);else main.prepend(card);
   }
   if(page==='home'&&!main.querySelector('[data-dp-enterprise-calendar]')){
    const card=d.createElement('section');card.dataset.dpEnterpriseCalendar='';card.className='dp-enterprise-demo-entry';
    card.innerHTML='<div><p>닥터펫 공개 일정</p><h2>학술·공동행사 캘린더</h2><span>병원·수의사·기업이 같은 공개 일정을 볼 수 있어요.</span></div><a class="dr-button dr-primary" href="/unified-1225/academic-calendar/">전체 공개 일정 보기</a><a class="dr-button" href="/unified-1225/events/">날짜 달력</a><a class="dr-button" href="/unified-1225/vet-information/">수의통합관</a><a class="dr-button" href="/unified-1225/vet-information/research/">PubMed 논문</a><a class="dr-button" href="/unified-1225/hospitals-public/">전국 동물병원 검색</a><a class="dr-button" href="/unified-1225/events/?view=enterprise-events">기업 행사·지원 등록</a>';
    const network=main.querySelector('[data-dp-enterprise-demo]');if(network)network.after(card);else{const hero=main.querySelector('.dr-enterprise-hero');if(hero)hero.after(card);else main.prepend(card);}
   }
   if(page==='home'&&!main.querySelector('[data-dp-benefits-intro]')){
    const hero=main.querySelector('.dr-enterprise-hero');if(hero)hero.insertAdjacentHTML('afterend',roomBenefitsIntro('enterprise',room));else main.insertAdjacentHTML('afterbegin',roomBenefitsIntro('enterprise',room));
   }
   if(!room.roomId && page==='home')mountEnterpriseNetworkDemo(main,kind=>renderRoomExperience({kind,isOwner:kind==='hospital',name:'닥터펫 예시 계정'}));
   if(page!=='home'){main.querySelector('[data-dr-enterprise-home-info]')?.remove();main.querySelector('[data-dp-enterprise-demo]')?.remove();main.querySelector('[data-dp-enterprise-calendar]')?.remove();main.querySelector('[data-dp-benefits-intro]')?.remove();}
  }
  return;
 }
 if(sharedLayout)addDesktopHomeSearch(nav,nav.querySelector('[data-dr-home]'),model.items.get('search')?.href);
 if(sharedLayout){
  for(const [href,label,symbol] of [['/unified-1225/events/','공동 행사 날짜 달력','calendar'],['/unified-1225/vet-information/','수의통합관','grid'],[ROOM_NEWS_PATH,'수의계 뉴스','grid']]){
   if([...nav.querySelectorAll('a[href]')].some(a=>a.getAttribute('href')===href))continue;
   const shortcut=d.createElement('a');shortcut.className='dr-side-link';shortcut.href=href;shortcut.innerHTML=icon(symbol)+'<span>'+label+'</span>';nav.append(shortcut);
  }
 }

 if(room.kind==='hospital'&&oldNav){oldNav.querySelectorAll('.hzip-side-item,.hzip-nav-section,.hzip-sidebar-note,.dp-community-side-links').forEach(n=>n.remove());oldNav.append(nav);}
 else if(room.kind==='vet')oldNav?.replaceWith(nav);
 else oldNav?.replaceChildren(nav);
 host.querySelector('.vr-sidebar-note')?.remove();
 // Presentation-only retirement: existing personal records and direct feature routes remain intact.
 host.querySelectorAll('[data-page="health"]').forEach(node=>node.remove());
 const main=host.querySelector('.dp-main');
 if(main){main.dataset.currentPage=page;if(page==='home'){main.innerHTML=renderRoomExperience(room,entries,{inquiryVisible});if(sharedLayout){
  if(room.kind==='vet'){
   const strip=main.querySelector('.dr-room-home>[data-dp-source-strip]');
   if(strip){
    // This footer is sized by the stage scroll pane; do not measure outer-window bleed.
    strip.dataset.edgeReady='true';
    strip.dataset.drVetSourceFooter='';
    main.append(strip);
   }
  }
  mountOwnerHeroCarousel(main.querySelector('.dr-hero-image'));void mountPublicCalendarSpotlight(main.querySelector('[data-dr-home-calendar]'));mountCounters(main);mountSourceStrips(main);}}}
 const mobile=host.querySelector('.hzip-bottom-nav,.vr-bottom-nav,.dp-mobile-nav');
 if(mobile){mobile.classList.add('dr-mobile-nav');mobile.innerHTML=`<button type="button" data-dr-home aria-label="${owner?'원장방 홈':model.role+' 홈'}">${icon('home')}<span>홈</span></button>${action(model.items.get(room.kind==='enterprise'?'contacts':'groups'),'','대화')}${action(model.items.get('work-hub'),'','내 업무')}<button type="button" data-dr-category="all">${icon('grid')}<span>전체 메뉴</span></button><button type="button" data-dr-rooms>${icon('users')}<span>내 방</span></button>`;}
 const openCategory=async id=>{
  if(owner&&onCategory)return onCategory(id);
  if(host.querySelector('.dp-main')?.dataset.currentPage!=='home')await onHome?.();
  revealRoomCategory(host,id);
 };
 host.querySelectorAll('[data-dr-home]').forEach(n=>n.addEventListener('click',()=>onHome?.()));
 host.querySelectorAll('[data-dr-category]').forEach(n=>n.addEventListener('click',()=>void openCategory(n.dataset.drCategory)));
 host.querySelectorAll('[data-dr-rooms]').forEach(n=>n.addEventListener('click',()=>{if(sharedLayout&&host.querySelector('.dr-owner-room-menu'))return;const select=host.querySelector('#contextSwitch');const details=select?.closest('details');if(details)details.open=true;select?.focus();if(select?.showPicker)try{select.showPicker();}catch{}}));
 host.querySelectorAll('[data-dr-action]').forEach(n=>n.addEventListener('click',()=>{const item=model.items.get(n.dataset.drAction);if(!item||item.enabled===false)return;if(item.feature)void onFeature?.(item.feature);else if(item.page)void onPage?.(item.page);}));
 // Top bars now use one existing notification destination for every member kind.
 host.querySelectorAll('.ep-header-action[data-page="business:notifications"],.vr-header-actions [data-page="business:notifications"],.hzip-header-actions [data-page="business:notifications"]').forEach(old=>{const a=d.createElement('a');a.className=old.className;a.href='/unified-1225/work-hub/?view=notifications';a.setAttribute('aria-label','통합 알림');if(sharedLayout)a.classList.add('dr-room-notification-link');a.innerHTML=old.innerHTML;old.replaceWith(a);});

}
