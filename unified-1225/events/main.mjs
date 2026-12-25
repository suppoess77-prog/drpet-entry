import {renderHQ,selectHQ} from '../shared/hq-spotlight.mjs?v=1';
import {mountHQAdmin} from './hq-admin.mjs?v=1';
import {showOwnerServiceAccess,ownerServiceReady} from '../shared/owner-service-entry.mjs';
import {createOnboardingClient} from '../login/client.mjs?v=20261214-hq-notices';
import {OPERATING_ORIGIN,PUBLISHABLE_KEY,careerPublicLaunch} from '../config.mjs?v=20261201-career-public1';
import {openPublicCareers,openCareerInbox,openGuestCareerInbox,openMyCareerApplications,fetchPublicCareers,memberApplicationForm,readCareerClinic,renderCareerClinic,renderCareerCover,careerListFilters,renderCareerDetail,showCareerClinicOnDetail,districtFromClinicAddress,openFullCareerPreview,validCareerMobile} from './public-careers.mjs?v=20261201-career-guest-chat2';
import {el,button,link,field,check,empty,status,panel,actions,UUID,date,downloadBlob,requestKey} from '../network-workspace/ui.mjs?v=20261124-workspace2';
import {renderBlobPreview} from '../network-workspace/library.mjs?v=20261124-expansion1';
import {uploadWorkspaceMedia,fetchWorkspaceMedia,workspaceFileIssue} from '../network-workspace/media.mjs?v=20261124-workspace2';
import {JOB_TYPES,EVENT_TYPES,AUDIENCES,STATES,EMPLOYMENT,ERRORS,dayKey,dayShift,localInput,toKstInstant,localInstant,calendarRange,monthDays,occursOn,boardUrl,loginUrl,safeHttp,eventIcs} from './model.mjs?v=20261201-career-ui';

import {canPublishClinicalEvent,clinicalAudience,publishClinicalDraft} from './clinical-publish.mjs';
import {academicOnDay,loadPublicAcademic} from './public-academic.mjs?v=2';

const host=document.getElementById('board'),kind=document.body.dataset.board==='JOB'?'JOB':'EVENT',query=new URL(location.href).searchParams;
const enterpriseEventEntry=kind==='EVENT'&&query.get('view')==='enterprise-events';
const enterpriseEventOrgs=()=>context?.organizations?.filter(o=>o.type==='ENTERPRISE'&&o.permissions?.includes('EVENTS_CREATE'))??[];
const initialPost=UUID.test(query.get('postId')||'')?query.get('postId'):null,adminRequested=query.get('admin')==='1';
let context,controller=new AbortController(),generation=0,objectUrls=[],observers=[];let storage;try{storage=sessionStorage;}catch{storage=null;}
const client=createOnboardingClient({origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,storage,onExpire:()=>signIn('로그인 시간이 만료되었습니다. 다시 로그인해 주세요.')});
const state={hq:[],view:'ALL',layout:kind==='EVENT'?'MONTH':'LIST',day:dayKey(),focusDay:null,search:'',region:'',category:'',status:'',reported:false,rows:[],cursor:null,admin:adminRequested,roomId:UUID.test(query.get('roomId')||'')?query.get('roomId'):null};
const reset=()=>{generation++;controller.abort();controller=new AbortController();for(const u of objectUrls)URL.revokeObjectURL(u);objectUrls=[];for(const o of observers)o.disconnect();observers=[];return generation;};
const message=e=>ERRORS[e?.code]||ERRORS[e?.message]||e?.message||'잠시 후 다시 확인해 주세요.';
function notice(node,text,error=false){node.textContent=text;node.classList.toggle('board-error',error);}
const req=(op,payload={})=>client.communityMembership(op,payload,{signal:controller.signal});
const careerEnabled=typeof careerPublicLaunch!=='undefined'&&careerPublicLaunch;
const careerConditionExampleMark='(예시 · 수정)';
const realCareerCondition=value=>typeof value==='string'&&value.includes(careerConditionExampleMark)?'':value;
const hasCareerExample=body=>body?.description?.includes('근무 예시(확인 후 수정):')||body?.description?.includes(' 등 (예시)');
const hiringOwners=()=>hiringOrganizations().filter(o=>o.role==='OWNER');
const hiringOrganizations=()=>context?.organizations.filter(o=>o.type==='HOSPITAL'&&o.permissions?.includes('JOBS_PUBLISH'))||[];
function showPublicCareer(postId,member=false,onBack=null){return openPublicCareers({host,origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,postId,signal:controller.signal,client:member?client:null,onBack});}
let careerReadingFromList=false;
function openCareerFromBrowse(id,{push=true}={}){
 const path=boardUrl('JOB',id)+'&public=1';
 reset();careerReadingFromList=true;
 if(push)history.pushState({careerNavigation:'detail',postId:id},'',path);
 window.scrollTo?.(0,0);
 return showPublicCareer(id,true,()=>history.back());
}
function careerBrowseHistory(event){
 if(!context||kind!=='JOB'||!careerEnabled||state.admin||state.roomId)return;
 if(event.state?.careerNavigation==='detail'&&UUID.test(event.state.postId||'')){
  void openCareerFromBrowse(event.state.postId,{push:false});return;
 }
 if(event.state?.careerNavigation==='list'||careerReadingFromList){
  const params=new URL(location.href).searchParams;
  if(params.has('postId'))return;
  careerReadingFromList=false;state.view='ALL';window.scrollTo?.(0,0);void showList();
 }
}
function signIn(msg='승인된 회원 계정으로 행사와 구인구직을 확인하고 이어서 이용할 수 있습니다.'){reset();if(showOwnerServiceAccess(host))return;const card=empty(host,'닥터펫 회원으로 로그인해 주세요',msg);card.append(link('기존 계정으로 로그인',loginUrl(kind,initialPost,adminRequested,state.roomId),'primary'),link('닥터펫 홈','/unified-1225/home/'));}
function frame(subtitle,{list=false}={}){const h=el('header',undefined,'nw-heading'),text=el('div');if(kind==='JOB'&&!state.admin){
 h.classList.add('jobs-hero');
 text.append(el('h1',subtitle?'구인구직 등록':'동물병원 구인구직'),
  el('p',subtitle||'회원가입 없이 지원할 수 있어요. 회원으로 지원하면 병원과 1:1 채팅으로 이야기할 수 있어요.','nw-subtitle'));
 if(list&&careerEnabled&&state.view==='MINE'&&hiringOrganizations().length===1)text.append(el('p',hiringOrganizations()[0].name+' · 내 공고','nw-muted'));
 h.append(text);
 if(list){
  const access=el('div',undefined,'jobs-quick');
  const browse=button('구인구직 보기',()=>{if(state.view==='ALL'){host.querySelector('.board-toolbar input[type=search]')?.focus();return;}state.view='ALL';void showList();});
  access.append(browse);
  if(careerEnabled){
   access.append(link('공개 채용공고','/unified-1225/jobs/?public=1'),button('내 지원 내역',()=>void showMyApplications()));
  }
  if(canCreate())access.append(button('구인구직 등록',()=>void editPost(null),'primary'));
  else access.append(el('small','등록은 승인된 회원 권한에 따라 이용할 수 있어요.','jobs-access-note'));
  h.append(access);
 }
}else{text.append(el('p',state.admin?'닥터펫 · 게시물 관리':'닥터펫 · 함께하는 기회','nw-eyebrow'),el('h1',kind==='EVENT'?'공동 행사 캘린더':'동물병원 구인구직'),el('p',subtitle||'관심 있는 소식을 저장하고, 필요한 사람들과 이어지세요.','nw-subtitle'));h.append(text,link(kind==='EVENT'?'구인구직 보기':'공동 행사 보기',kind==='EVENT'?'/unified-1225/jobs/':'/unified-1225/events/'));}const nav=el('nav',undefined,'nw-tabs');nav.setAttribute('aria-label','게시판 목록');for(const[v,label]of(careerEnabled&&kind==='JOB'?[['ALL','전체 공고'],['MINE','내 공고']]:[['ALL',kind==='EVENT'?'모든 행사':'전체 공고'],['SAVED','관심 목록'],['MINE','내가 등록한 글']])){const b=button(label,()=>{state.view=v;state.admin=false;void showList();});b.setAttribute('aria-current',!state.admin&&state.view===v?'page':'false');nav.append(b);}if(careerEnabled&&kind==='JOB'&&hiringOwners().length){nav.append(button('받은 지원자',()=>void showCareersInbox()));}if(context.isAdmin){const b=button('관리자 검토',()=>{state.admin=true;void showList();});b.setAttribute('aria-current',state.admin?'page':'false');nav.append(b);}if(kind==='EVENT'&&context.isAdmin)nav.append(button('본사 공지·추천',()=>{const run=reset();const target=frame();mountHQAdmin({host:target,call:client.hqSpotlight.bind(client),active:()=>generation===run&&client.signedIn&&target.isConnected});}));const content=el('section');host.replaceChildren(h,nav,content);return content;}
function actionButton(label,op,payload,onSuccess,feedback,cls=''){let key;const b=button(label,async()=>{if(b.disabled)return;b.disabled=true;const run=generation;key=requestKey(key,op,payload);try{const result=await req(op,{...payload,requestId:key.id});if(run===generation)await onSuccess?.(result);}catch(error){if(run===generation&&error.name!=='AbortError')notice(feedback,message(error),true);}finally{if(run===generation)b.disabled=false;}},cls);return b;}
async function start(){const run=reset();try{if(!await client.restore()){if(run===generation){if(careerEnabled&&kind==='JOB'&&!adminRequested&&!state.roomId&&!showOwnerServiceAccess(host))await showPublicCareer(initialPost);else signIn();}return;}context=await req('board_context');if(run!==generation)return;if(!UUID.test(context.personId||'')||!Array.isArray(context.organizations)||!Array.isArray(context.groups))throw Error('회원 공간을 확인하지 못했습니다.');if(adminRequested&&!context.isAdmin){const n=empty(host,'관리자 권한을 확인해 주세요','게시물 관리는 닥터펫 관리자 계정으로 이용할 수 있습니다.');n.append(link('회원 게시판',boardUrl(kind)));return;}if(careerEnabled&&kind==='JOB'&&query.get('public')==='1'&&!adminRequested&&!state.roomId)await showPublicCareer(initialPost,true);else if(careerEnabled&&kind==='JOB'&&!adminRequested&&!state.roomId&&query.get('view')==='applications')await showMyApplications();else if(enterpriseEventEntry&&!adminRequested&&!state.roomId&&enterpriseEventOrgs().length&&!initialPost)await editPost(null);else if(initialPost){if(kind==='JOB'&&query.get('manage')==='1')state.view='MINE';await showDetail(initialPost);}else await showList();}catch(error){if(run!==generation||error.name==='AbortError')return;if((error.status===401 && error.authRequired !== false)){signIn();return;}const n=empty(host,'연결을 확인해 주세요',message(error));n.append(button('다시 확인',()=>void start()));}}
function canCreate(){return context.canCreatePersonal||(kind==='JOB'&&context.canSeekJob)||context.organizations.some(o=>o.permissions?.includes(kind==='EVENT'?'EVENTS_CREATE':'JOBS_CREATE'));}
function listPayload(){const p={kind,...(state.search?{search:state.search}:{}),...(state.cursor?{cursor:state.cursor}:{})};if(state.admin){if(state.status)p.status=state.status;if(state.reported)p.reported=true;}else{p.view=state.view;if(state.category)p.category=state.category;if(state.region)p.region=state.region;if(state.roomId)p.roomId=state.roomId;if(kind==='EVENT'&&state.view==='ALL'&&state.layout!=='LIST')Object.assign(p,calendarRange(state.day,state.layout));}return p;}
async function showList(append=false,successMessage=''){const run=reset();const browsing=careerEnabled&&kind==='JOB'&&!state.admin&&!state.roomId&&state.view==='ALL';careerReadingFromList=false;history.replaceState(browsing?{careerNavigation:'list'}:null,'',boardUrl(kind,null,state.admin,state.roomId));if(!append){state.rows=[];state.cursor=null;}const content=frame(undefined,{list:true}),simpleFilters=careerEnabled&&kind==='JOB'&&!state.admin&&!state.roomId&&state.view==='ALL',tools=el('form',undefined,'board-toolbar'),search=el('input');search.type='search';search.placeholder=kind==='EVENT'?'행사·주최기관 검색':'공고·병원·기업 검색';search.setAttribute('aria-label',search.placeholder);search.value=state.search;tools.append(search);const region=el('input');region.placeholder='지역';region.setAttribute('aria-label','지역 검색');region.value=state.region;region.size=10;if(!state.admin)tools.append(region);const submit=button('검색',()=>{});submit.type='submit';tools.append(submit);if(canCreate()&&(kind==='EVENT'||state.admin))tools.append(button(kind==='EVENT'?'행사 등록':'공고 등록',()=>void editPost(null),'primary'));tools.addEventListener('submit',e=>{e.preventDefault();state.search=search.value.trim();state.region=region.value.trim();void showList();});if(simpleFilters){state.search='';if(!['VET','HOSPITAL_STAFF'].includes(state.category))state.category='';content.append(careerListFilters({region:state.region,category:state.category,onSaved:()=>{state.view='SAVED';state.region='';state.category='';state.search='';void showList();},onChange:({region,category})=>{state.region=region;state.category=category;void showList();}}));}else content.append(tools);
 if(state.admin){const bar=el('div',undefined,'board-toolbar'),select=el('select');select.setAttribute('aria-label','게시 상태');for(const[k,v]of Object.entries({'':'모든 상태',...STATES})){const o=el('option',v);o.value=k;select.append(o);}select.value=state.status;select.addEventListener('change',()=>{state.status=select.value;void showList();});bar.append(select);const report=check(bar,'미처리 신고만',state.reported);report.addEventListener('change',()=>{state.reported=report.checked;void showList();});bar.append(button('기업 게시·광고 권한',()=>void showGrants()),link('기존 관리자 현황','/unified-1225/admin/network/'));content.append(bar);const metrics=el('div',undefined,'board-summary');content.append(metrics);void req('admin_board_metrics').then(r=>{if(run!==generation)return;for(const[k,label]of[['events','행사'],['jobs','구인구직'],['pending','검토 대기'],['openReports','신고']])metrics.append(el('span',`${label} ${r[k]??0}`));}).catch(()=>{});
 }else if(!simpleFilters){const filters=el('div',undefined,'board-select-tabs');for(const[k,label]of Object.entries({'':'전체',...(kind==='EVENT'?EVENT_TYPES:JOB_TYPES)})){const b=button(label,()=>{state.category=k;void showList();});b.setAttribute('aria-pressed',String(state.category===k));filters.append(b);}content.append(filters);if(kind==='EVENT'&&state.view==='ALL'){const bar=el('div',undefined,'board-toolbar');for(const[m,label]of[['MONTH','월간'],['WEEK','주간'],['DAY','하루'],['LIST','목록']]){const b=button(label,()=>{state.layout=m;state.focusDay=null;void showList();});b.setAttribute('aria-pressed',String(state.layout===m));bar.append(b);}const d=el('input');d.type='date';d.value=state.day;d.setAttribute('aria-label','기준 날짜');d.addEventListener('change',()=>{if(d.value){state.day=d.value;state.focusDay=null;void showList();}});bar.append(d,button('오늘',()=>{state.day=dayKey();state.focusDay=null;void showList();}));if(state.layout!=='LIST'){bar.append(button('이전',()=>{moveDate(-1);void showList();}),button('다음',()=>{moveDate(1);void showList();}));}content.append(bar);}}
 if(careerEnabled&&kind==='JOB'&&!state.admin&&['ALL','SAVED'].includes(state.view)&&!simpleFilters){const saved=state.view==='SAVED';content.append(button(saved?'전체 공고로 돌아가기':'저장한 공고',()=>{state.view=saved?'ALL':'SAVED';void showList();}));}
 const feedback=status(content,'목록을 확인하고 있습니다.'),calendar=el('div'),list=el('div',undefined,'board-grid'),foot=el('div',undefined,'board-shell-footer');content.append(calendar,list,foot);
 if(simpleFilters){
  list.classList.add('career-compact-grid');
  try{
   const signal=controller.signal,options={origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,signal};
   const page=await fetchPublicCareers({...options,region:state.region,category:state.category,cursor:state.cursor});
   if(run!==generation)return;
   state.rows=[...new Map([...state.rows,...page].map(p=>[p.id,p])).values()];
   state.cursor=page.length===24?page.at(-1):null;
   notice(feedback,state.rows.length?successMessage:'조건에 맞는 공개 채용공고가 없어요.');
   const photos=new Map();
   for(const post of state.rows){
    const card=el('article',undefined,'career-compact-card'),open=el('a',undefined,'career-list-open'),path=boardUrl('JOB',post.id)+'&public=1';
    open.href=path;
    const clinicId=post.clinicManagementId;
    open.append(renderCareerCover(post,{loadClinic:clinicId?()=>{if(!photos.has(clinicId))photos.set(clinicId,readCareerClinic(clinicId,options));return photos.get(clinicId);}:undefined}));
    open.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();void openCareerFromBrowse(post.id);});
    card.append(open);list.append(card);
   }
   if(state.cursor)foot.append(button('더 불러오기',()=>void showList(true)));
  }catch(error){if(run===generation&&!controller.signal.aborted){notice(feedback,'공개 채용공고를 불러오지 못했어요.',true);foot.append(button('다시 확인',()=>void showList()));}}
  return;
 }
 try{const sharedEvents=kind==='EVENT'&&!state.admin&&!state.roomId&&state.view==='ALL';const [result,academic,hq]=await Promise.all([req(state.admin?'admin_board_list':'board_list',listPayload()),sharedEvents?loadPublicAcademic(controller.signal):Promise.resolve([]),sharedEvents?client.hqSpotlight('list').catch(()=>[]):Promise.resolve([])]);if(run!==generation)return;state.academic=academic;state.hq=Array.isArray(hq)?hq:[];state.rows=[...new Map([...state.rows,...result.posts].map(p=>[p.id,p])).values()];state.cursor=result.nextCursor;notice(feedback,successMessage);renderResults(list,calendar,foot);if(state.cursor)foot.append(button('더 불러오기',()=>void showList(true)));}catch(error){if(run===generation&&error.name!=='AbortError'){notice(feedback,message(error),true);list.append(button('다시 확인',()=>void showList()));}}
}
function moveDate(step){if(state.layout==='MONTH'){const d=new Date(state.day+'T12:00:00+09:00');d.setUTCMonth(d.getUTCMonth()+step,1);state.day=dayKey(d);}else state.day=dayShift(state.day,step*(state.layout==='WEEK'?7:1));state.focusDay=null;}
const isClinicHiring=post=>careerEnabled&&kind==='JOB'&&!post.roomId&&!!post.organizationId&&post.body?.listingType==='HIRING'&&['VET','HOSPITAL_STAFF'].includes(post.body.category);
const removedCareer=post=>!state.admin&&isClinicHiring(post)&&post.status==='CANCELLED';
async function registeredCareerClinic(post,signal){
 if(!post.organizationId||post.roomId||signal.aborted)return null;
 const options={origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,signal};
 const owner=hiringOrganizations().some(o=>o.organizationId===post.organizationId);
 const id=owner?await client.careers('previewClinic',{p_org:post.organizationId},{signal}):post.status==='PUBLISHED'?(await fetchPublicCareers({...options,postId:post.id}))[0]?.clinicManagementId:null;
 return readCareerClinic(id,options);
}
function renderResults(list,calendar,foot){list.replaceChildren();calendar.replaceChildren();foot.replaceChildren();const sorted=[...state.rows].sort((a,b)=>Number(b.featured)-Number(a.featured)||(kind==='EVENT'?Date.parse(a.startsAt)-Date.parse(b.startsAt):Date.parse(b.createdAt)-Date.parse(a.createdAt)));if(kind==='EVENT'&&!state.admin&&state.view==='ALL'&&state.layout==='MONTH'){const grid=el('div',undefined,'board-calendar');grid.setAttribute('aria-label',state.day.slice(0,7)+' 행사 달력');for(const day of['일','월','화','수','목','금','토'])grid.append(el('div',day,'board-weekday'));for(const day of monthDays(state.day)){const rows=sorted.filter(p=>p.status==='PUBLISHED'&&occursOn(p,day)),b=button('',()=>{state.focusDay=state.focusDay===day?null:day;renderResults(list,calendar,foot);if(state.cursor)foot.append(button('더 불러오기',()=>void showList(true)));});b.className='board-day'+(day.slice(0,7)!==state.day.slice(0,7)?' outside':'')+(day===dayKey()?' today':'');b.setAttribute('aria-pressed',String(day===state.focusDay));const academic=academicOnDay(state.academic,day,state.category,state.search);b.setAttribute('aria-label',`${day}, 행사 ${rows.length}개, 공개 학술행사 ${academic.length}개`);b.append(el('span',Number(day.slice(-2))));if(rows.length)b.append(el('small',`${rows.length}개 행사`));if(academic.length)b.append(el('small',`학술 ${academic.length}`));const notices=selectHQ(state.hq,{day,onlyDated:true});if(notices.some(n=>n.mode!=='EVENT'))b.append(el('small','운영 공지'));grid.append(b);}calendar.append(grid);if(state.focusDay){const publicEvents=academicOnDay(state.academic,state.focusDay,state.category,state.search);if(publicEvents.length){const group=el('section',undefined,'nw-panel');group.append(el('h2','닥터펫 공개 학술행사'));const ul=el('ul');for(const e of publicEvents){const li=el('li');li.append(link(e.title,'/unified-1225/academic-calendar/#'+e.id));ul.append(li);}group.append(ul);calendar.append(group);}}if(state.focusDay&&canCreate())calendar.append(button('이 날짜에 행사 등록',()=>void editPost(null),'primary'));if(state.focusDay)calendar.append(button(state.focusDay+' 선택 해제',()=>{state.focusDay=null;renderResults(list,calendar,foot);}));}
 if(kind==='EVENT'&&!state.admin&&!state.roomId&&state.view==='ALL'&&!state.search&&!state.category)renderHQ({host:calendar,items:state.hq,zone:'calendar',day:state.focusDay||undefined});
 const photoSignal=controller.signal,clinicPhotos=new Map();
 const compact=careerEnabled&&kind==='JOB'&&!state.admin&&state.view==='ALL'&&!state.roomId;
 if(compact)list.classList.add('career-compact-grid');
 const rows=(state.focusDay?sorted.filter(p=>occursOn(p,state.focusDay)):sorted).filter(p=>!removedCareer(p));if(!rows.length){const n=el('section',undefined,'nw-empty');n.append(el('h2',state.view==='MINE'?'아직 등록한 글이 없어요':state.view==='SAVED'?'관심 목록을 만들어 보세요':'선택한 조건에 등록된 소식이 없어요'),el('p',canCreate()?'필요한 소식을 직접 등록하거나 다른 날짜·분야를 확인해 보세요.':'다른 날짜나 분야를 선택해 보세요.'));list.append(n);}for(const post of rows){const b=post.body,c=el('article',undefined,'board-card');const cover=careerEnabled&&kind==='JOB'&&!state.admin&&!post.roomId&&!!post.organizationId&&b.listingType==='HIRING'&&['VET','HOSPITAL_STAFF'].includes(b.category);if(!cover)attachThumb(post,c);if(!(compact&&cover))c.append(el('span',post.featured?'광고·추천':post.kind==='EVENT'&&post.enterpriseId?'기업 행사 · '+(post.ended?'종료':STATES[post.status]):post.status==='PUBLISHED'&&post.ended?'종료':STATES[post.status],post.status==='PUBLISHED'&&!post.ended?'board-badge':'board-badge muted'),...(cover?[]:[el('h2',b.title),el('p',post.organizationName||b.organizer||'회원 등록','board-meta'),el('p',kind==='EVENT'?eventDates(post):`${b.listingType==='SEEKING'?'구직':'구인'} · ${JOB_TYPES[b.category]||'채용'} · ${EMPLOYMENT[b.employmentType]||''}`,'board-meta')]));if(cover){const owner=hiringOrganizations().some(o=>o.organizationId===post.organizationId);const loadClinic=()=>{if(photoSignal.aborted)return null;const key=owner?post.organizationId:post.id;if(!clinicPhotos.has(key))clinicPhotos.set(key,registeredCareerClinic(post,photoSignal));return clinicPhotos.get(key);};const tile=renderCareerCover({title:b.title,region:b.region,hospital:post.organizationName,category:b.category},{loadClinic});if(compact){const open=el('a',undefined,'career-list-open');open.href=boardUrl(kind,post.id,state.admin,state.roomId);open.append(tile);open.addEventListener('click',e=>{if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){e.preventDefault();void showDetail(post.id);}});c.classList.add('career-compact-card');c.append(open);list.append(c);continue;}c.append(tile);}if(!cover&&(b.region||b.location))c.append(el('p',[b.region,b.location].filter(Boolean).join(' · '),'board-meta'));if(kind==='JOB'&&post.deadlineAt)c.append(el('p','마감 '+date(post.deadlineAt),'board-meta'));if(state.admin&&post.reportCount)c.append(el('p',`미처리 신고 ${post.reportCount}건`,'board-error'));const f=status(c),save=actionButton(post.saved?'관심 해제':'관심 저장','board_favorite_set',{postId:post.id,saved:!post.saved},()=>showList(),f);c.append(actions(button('자세히 보기',()=>void showDetail(post.id),'primary'),save));list.append(c);}if(!compact)foot.append(el('span',`불러온 글 ${state.rows.length}개${state.cursor?' · 다음 목록이 있습니다.':''}`),link('내 자료실','/unified-1225/network-workspace/?view=files'));}

function attachThumb(post,card){if(!post.cover)return;const img=el('img');img.alt=post.cover.name;img.className='board-poster board-thumbnail';img.hidden=true;card.append(img);const run=generation;let started=false;const load=async()=>{if(started)return;started=true;try{const blob=await fetchWorkspaceMedia({client,assetId:post.cover.assetId,shareId:post.cover.shareId,signal:controller.signal});if(run!==generation||!host.contains(card))return;const u=URL.createObjectURL(blob);objectUrls.push(u);img.src=u;img.hidden=false;}catch{}};if(typeof IntersectionObserver==='function'){const observer=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting)){observer.disconnect();void load();}},{rootMargin:'100px'});observers.push(observer);observer.observe(card);}else void load();}

async function showMyApplications(){
 const run=reset(),content=frame();
 history.replaceState(null,'','/unified-1225/jobs/?view=applications');
 content.append(button('전체 공고로 돌아가기',()=>{state.view='ALL';void showList();}));
 if(run===generation)await openMyCareerApplications({client,host:content,signal:controller.signal});
}
async function showCareersInbox(){
 const run=reset(),content=frame(),orgs=hiringOwners();
 content.append(button('구인구직 전체 보기',()=>{state.view='ALL';void showList();}));
 const chooser=el('div'), rows=el('div');content.append(chooser,rows);
 let request;
 function open(id){
  request?.abort();request=new AbortController();
  const signal=AbortSignal.any([request.signal,controller.signal]);
  if(run!==generation)return;
  rows.replaceChildren();
  void openCareerInbox({client,host:rows,organizationId:id,organizationName:orgs.find(o=>o.organizationId===id)?.name,signal});
  void openGuestCareerInbox({client,host:rows,organizationId:id,signal});
 }
 if(orgs.length>1){const org=field(chooser,'employer','병원',{options:Object.fromEntries(orgs.map(o=>[o.organizationId,o.name])),value:orgs[0].organizationId});org.addEventListener('change',()=>open(org.value));}
 if(orgs.length)open(orgs[0].organizationId);
}

function confirmCareerAction(host,{title,description,label,perform}){
 const dialog=el('dialog',undefined,'career-action-dialog');
 dialog.setAttribute('aria-label',title);
 const feedback=status(dialog);
 const cancel=button('취소',()=>dialog.close());
 const accept=button(label,async()=>{
  if(accept.disabled)return;
  accept.disabled=cancel.disabled=true;notice(feedback,'처리하고 있어요.');
  try{await perform(dialog);}catch(error){if(dialog.open)notice(feedback,message(error),true);}
  finally{accept.disabled=cancel.disabled=false;}
 },'primary');
 dialog.prepend(el('h2',title),el('p',description));dialog.append(actions(cancel,accept));
 dialog.addEventListener('cancel',event=>{if(accept.disabled)event.preventDefault();});
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});host.append(dialog);dialog.showModal();cancel.focus();
}
const eventDates=post=>post.body.allDay?`${dayKey(post.startsAt)}${dayKey(post.startsAt)!==dayKey(new Date(Date.parse(post.endsAt)-1))?' ~ '+dayKey(new Date(Date.parse(post.endsAt)-1)):''} · 종일`:`${date(post.startsAt)} ~ ${date(post.endsAt)}`;
async function showDetail(id,successMessage=""){const run=reset();history.replaceState(null,'',boardUrl(kind,id,state.admin,state.roomId)+(kind==='JOB'&&state.view==='MINE'?'&manage=1':''));const content=frame(),feedback=status(content,'글을 확인하고 있습니다.');if(kind==='JOB')feedback.scrollIntoView?.({block:'start'});content.append(button('목록으로',()=>void showList()));try{const result=await req('board_detail',{postId:id});if(run!==generation)return;const post=result.post;if(post.kind!==kind){location.assign(boardUrl(post.kind,id,state.admin));return;}if(removedCareer(post)){notice(feedback,'삭제된 공고예요.');return;}const b=post.body,clinicHiring=isClinicHiring(post),canManage=post.canEdit&&(!clinicHiring||state.view==='MINE'),section=panel();if(clinicHiring){
 const signal=controller.signal;
 const address=b.address||b.location||undefined,name=post.organizationName||b.organizer;
 const hero=renderCareerDetail({...b,hospital:name,deadline:post.deadlineAt});
 if(canManage)section.append(el('p',STATES[post.status],'board-badge'));
 section.append(hero);
 const info=el('div');
 const paint=(clinic,mobile)=>{if(run!==generation||signal.aborted)return;renderCareerClinic(info,clinic,address,name,mobile);showCareerClinicOnDetail(hero,info);};
 paint(null,null);
 const owner=hiringOrganizations().some(o=>o.organizationId===post.organizationId);
 const options={origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,signal};
 let clinic=null,mobile=null;
 const draw=()=>paint(clinic,mobile);
 void registeredCareerClinic(post,signal).then(value=>{clinic=value;draw();}).catch(()=>{});
 const phone=owner?client.careers('mobileOptions',{p_org:post.organizationId,p_post:id}).then(data=>data?.configured):
  post.status==='PUBLISHED'?fetchPublicCareers({...options,postId:id}).then(rows=>rows[0]?.hiringMobile):Promise.resolve(null);
 void phone.then(value=>{mobile=value;draw();}).catch(()=>{});
}else{section.classList.add('board-detail');section.append(el('span',post.featured?'광고·추천':post.kind==='EVENT'&&post.enterpriseId?'기업 행사 · '+STATES[post.status]:STATES[post.status],'board-badge'),el('h1',b.title),el('p',post.organizationName||b.organizer||'회원 등록','board-meta'));const dl=el('dl'),add=(label,value)=>{if(value){dl.append(el('dt',label),el('dd',value));}};add(kind==='EVENT'?'행사 일정':'모집 직종',kind==='EVENT'?eventDates(post):JOB_TYPES[b.category]);if(kind==='EVENT'){add('참가 대상',b.audienceNote);add('참가비',b.feeLabel);add('접수 마감',post.deadlineAt?date(post.deadlineAt):'');add('방식',{ONSITE:'오프라인',ONLINE:'온라인',HYBRID:'온라인·오프라인'}[b.mode]);}else{add('등록 유형',b.listingType==='SEEKING'?'구직':'구인');add('근무 형태',EMPLOYMENT[b.employmentType]);add('모집 인원',b.headcount?b.headcount+'명':'');add('근무 시간',b.workHours);add('급여·조건',b.salary);add('지원 자격',b.qualifications);add('복리후생',b.benefits);add('모집 마감',post.deadlineAt?date(post.deadlineAt):'');}add('지역·장소',[b.region,b.location,b.address].filter(Boolean).join(' · '));add('주최·소속',b.organizer);add('담당자',b.contactName);section.append(dl,el('p',b.description,'board-description'));const links=el('div',undefined,'board-links');for(const[k,label]of[['officialUrl','공식 홈페이지'],['detailUrl','상세 안내'],['applyUrl',kind==='EVENT'?'참가 신청 페이지':'지원 신청 페이지'],['onlineUrl','온라인 행사 안내']])if(safeHttp(b[k])&&!(clinicHiring&&k==='applyUrl')&&(k!=='applyUrl'||post.status==='PUBLISHED'&&!post.ended&&(!post.deadlineAt||Date.parse(post.deadlineAt)>Date.now()))){const a=link(label,safeHttp(b[k]));a.target='_blank';a.rel='noopener noreferrer';links.append(a);}if(b.address||b.location){const address=b.address||b.location;const a=link('지도에서 장소 보기','https://map.naver.com/p/search/'+encodeURIComponent(address));a.target='_blank';a.rel='noopener noreferrer';links.append(a);}if(!clinicHiring&&b.phone){const phone=b.phone.replace(/[^+0-9]/g,'');if(phone)links.append(link('전화 문의 · '+b.phone,'tel:'+phone));}if(!clinicHiring&&b.email&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email))links.append(link('이메일 문의','mailto:'+b.email));section.append(links);}const af=status(section),publicPath=boardUrl(kind,id)+'&public=1';let sharePath=boardUrl(kind,id);const buttons=actions(actionButton(post.saved?'관심 해제':'관심 저장','board_favorite_set',{postId:id,saved:!post.saved},()=>showDetail(id),af),button('링크 복사',()=>copyLink(sharePath,af)),button('공유하기',()=>sharePost(post,af,sharePath)));if(kind==='EVENT')buttons.append(button('내 캘린더에 담기',()=>{downloadBlob(new Blob([eventIcs(post)],{type:'text/calendar;charset=utf-8'}),b.title+'.ics');notice(af,'캘린더 파일을 저장했습니다. 기기의 캘린더에서 열어 추가할 수 있습니다.');}));section.append(buttons);if(canManage){
 const edit=button('내용 수정',()=>void editPost(result)),controls=actions(edit);
 if(!clinicHiring)controls.append(actionButton(kind==='EVENT'?'행사 취소':'모집 마감','board_state',{postId:id,expectedVersion:post.version,action:kind==='EVENT'?'CANCEL':'CLOSE'},()=>showDetail(id),af));
 else if(hiringOrganizations().some(o=>o.organizationId===post.organizationId)){
  const stateButton=(label,title,description,action,expected,after,style='')=>{
   let key;
   return button(label,()=>confirmCareerAction(content,{title,description,label,perform:async dialog=>{
    const payload={postId:id,expectedVersion:post.version,action};key=requestKey(key,'board_state',payload);
    const outcome=await req('board_state',{...payload,requestId:key.id});
    if(run!==generation)return;
    if(outcome.post?.status!==expected)throw Error('처리 결과를 확인하지 못했어요. 목록에서 상태를 확인해 주세요.');
    dialog.close();await after();
   }}),style);
  };
  if(['DRAFT','PENDING','PUBLISHED'].includes(post.status))controls.append(stateButton('모집 마감','모집을 마감할까요?','새 지원을 받지 않고, 공고는 내 공고에 남아요.','CLOSE','CLOSED',()=>showDetail(id,'모집을 마감했어요.')));
  if(post.status==='CLOSED')controls.append(button('모집 재개',()=>confirmCareerAction(content,{title:'모집을 재개할까요?',description:'마감 전 공개 범위로 돌아가요. 이전에 공개하지 않은 공고는 자동으로 외부 공개되지 않아요.',label:'모집 재개',perform:async dialog=>{
   try{
    const result=await client.careers('reopen',{p_post:id,p_version:post.version});
    if(run!==generation)return;
    if(!['PUBLISHED','DRAFT'].includes(result?.status))throw Error('재개 결과를 확인하지 못했어요.');
    dialog.close();await showDetail(id,result.status==='DRAFT'?'작성 중으로 되돌렸어요. 공고는 아직 공개되지 않았어요.':'모집을 재개했어요.');
   }catch(error){
    if(error?.status===409)throw Error('공고 상태가 바뀌었거나 모집 날짜가 지났어요. 공고를 다시 열어 확인해 주세요.');
    throw error;
   }
  }}),'primary'));
  if(['DRAFT','PENDING','PUBLISHED','CLOSED'].includes(post.status))controls.append(stateButton('공고 삭제','공고를 삭제할까요?','공개 목록과 내 공고에서 내려가고 새 지원을 받을 수 없어요.','CANCEL','CANCELLED',async()=>{state.view='MINE';await showList(false,'공고를 삭제했어요.');},'career-delete-button'));
 }
 section.append(controls);
}
if(['DRAFT','PENDING'].includes(post.status)&&canManage){
 if(kind==='JOB'&&post.status==='DRAFT')section.append(el('p','내 공고에 등록됐어요. 내용을 확인한 뒤 게시를 요청할 수 있어요.','jobs-form-note'));
 if(clinicHiring&&hasCareerExample(b))
  section.append(button('게시 요청',()=>notice(af,'내용 수정에서 예시 요일·시간과 담당 업무를 실제 조건으로 바꾼 뒤 게시해 주세요.',true),'primary'));
 else section.append(actionButton(kind==='JOB'?'게시 요청':'등록·공개 요청','board_submit',{postId:id,expectedVersion:post.version},()=>showDetail(id),af,'primary'));
}
 if(careerEnabled&&kind==='JOB'&&b.listingType==='HIRING'&&post.status==='PUBLISHED'&&!post.roomId){
  const canHire=hiringOrganizations().some(o=>o.organizationId===post.organizationId);
  if(canHire&&canManage){
   const signal=controller.signal,publicStatus=el('p','외부 공개 여부를 확인하고 있어요.','jobs-form-note');
   publicStatus.setAttribute('role','status');
   const publicLink=link('공개 공고 보기',publicPath);publicLink.target='_blank';publicLink.rel='noopener noreferrer';publicLink.hidden=true;
   let publicConfirmed=false;
   const markPublished=()=>{publicConfirmed=true;sharePath=publicPath;publicStatus.textContent='공개 중 · 로그인하지 않아도 이 공고를 볼 수 있어요.';publicButton.hidden=true;publicLink.hidden=false;};
   const publicButton=button('공고 공개하기',async()=>{
    if(publicButton.disabled)return;
    if(hasCareerExample(b)){
     notice(af,'내용 수정에서 예시 요일·시간과 담당 업무를 실제 조건으로 바꾼 뒤 공개해 주세요.',true);return;
    }
    publicButton.disabled=true;
    try{
     const ok=await client.careers('publish',{p_post:id,p_version:post.version});
     if(run===generation){if(ok===true)markPublished();else notice(af,'공개 결과를 확인하지 못했어요.',true);}
    }catch(error){if(run===generation)notice(af,message(error),true);}
    finally{publicButton.disabled=false;}
   },'primary');
   const inbox=button('이 공고 지원자',()=>{inbox.disabled=true;void openCareerInbox({client,host:section,organizationId:post.organizationId,organizationName:post.organizationName,postId:id,signal:controller.signal});void openGuestCareerInbox({client,host:section,organizationId:post.organizationId,postId:id,signal:controller.signal});});
   const publicControls=actions(publicButton,publicLink,...(hiringOwners().some(o=>o.organizationId===post.organizationId)?[inbox]:[]));publicControls.classList.add('career-public-actions');section.append(publicStatus,publicControls);
   void fetchPublicCareers({origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,postId:id,signal}).then(rows=>{
    if(run!==generation||publicConfirmed)return;
    if(rows.some(row=>row.id===id))markPublished();
    else publicStatus.textContent='외부에 아직 공개되지 않았어요. 공고 공개하기를 누르면 로그인 없이 볼 수 있어요.';
   }).catch(()=>{if(run===generation&&!publicConfirmed)publicStatus.textContent='외부 공개 여부를 확인하지 못했어요.';});
  }else if(!state.admin){
   const signal=controller.signal;
   void fetchPublicCareers({origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,postId:id,signal}).then(rows=>{
    if(run===generation&&rows[0]){sharePath=publicPath;section.append(memberApplicationForm({client,post:rows[0],signal}));}
   }).catch(()=>{});
  }
 }
 content.append(section);notice(feedback,successMessage);const attachmentPanel=panel('사진·자료');if(result.attachments.length)content.append(attachmentPanel);for(const attachment of result.attachments){const row=el('div',undefined,'nw-row'),f=status(row),preview=el('div');row.append(el('strong',attachment.asset.name),button('자료 열기',()=>openAsset(attachment,f,preview)),preview);attachmentPanel.append(row);if(attachment.asset.kind==='IMAGE'){void fetchWorkspaceMedia({client,assetId:attachment.assetId,shareId:attachment.shareId,signal:controller.signal}).then(blob=>{if(run!==generation)return;const u=URL.createObjectURL(blob);objectUrls.push(u);const img=el('img');img.src=u;img.alt=attachment.asset.name;img.className='board-poster';row.prepend(img);}).catch(e=>{if(run===generation&&e.name!=='AbortError')notice(f,message(e),true);});}}
 if(result.isAdmin)renderReview(content,post,result);else{const report=el('details'),summary=el('summary','게시물 신고');report.append(summary);const form=el('form',undefined,'nw-form'),reason=field(form,'reason','신고 사유',{type:'textarea',required:true,max:1000}),f=status(form),send=button('운영팀에 신고',()=>{});send.type='submit';form.append(send);let key;form.addEventListener('submit',async e=>{e.preventDefault();send.disabled=true;const p={postId:id,reason:reason.value.trim()};key=requestKey(key,'board_report',p);try{await req('board_report',{...p,requestId:key.id});notice(f,'신고가 접수되었습니다. 닥터펫 운영팀이 확인합니다.');}catch(error){notice(f,message(error),true);}finally{send.disabled=false;}});report.append(form);content.append(report);}if(result.history.length){const d=el('details'),s=el('summary','등록·수정 이력'),ul=el('ul',undefined,'board-audit');for(const item of result.history)ul.append(el('li',`${date(item.at)} · ${historyLabel(item.operation)}${item.reason?' · '+item.reason:''}`));d.append(s,ul);content.append(d);}
 }catch(error){if(run===generation&&error.name!=='AbortError'){
  if(careerEnabled&&kind==='JOB'&&!state.admin&&!state.roomId&&error.status===404)await showPublicCareer(id,true);
  else notice(feedback,message(error),true);
 }}}
function historyLabel(op){return{board_save:'작성·수정',board_submit:'등록 요청',board_state:'상태 변경',admin_board_review:'관리자 검토'}[op]||'처리 기록';}
async function openAsset(a,feedback,preview){const run=generation;try{notice(feedback,'자료를 불러오고 있습니다.');const blob=await fetchWorkspaceMedia({client,assetId:a.assetId,shareId:a.shareId,signal:controller.signal});if(run!==generation||!host.contains(feedback))return;const u=URL.createObjectURL(blob);objectUrls.push(u);renderBlobPreview(preview,blob,u,{name:a.asset.name});preview.append(button('파일 내려받기',()=>downloadBlob(blob,a.asset.name)));notice(feedback,'');}catch(e){if(run===generation&&e.name!=='AbortError')notice(feedback,message(e),true);}}
async function copyLink(path,feedback){const url=new URL(path,location.origin).href;try{await navigator.clipboard.writeText(url);notice(feedback,'링크를 복사했습니다.');}catch{notice(feedback,url);}}
async function sharePost(post,feedback,path=boardUrl(kind,post.id)){const url=new URL(path,location.origin).href;try{if(navigator.share)await navigator.share({title:post.body.title,url});else await copyLink(path,feedback);}catch(e){if(e.name!=='AbortError')notice(feedback,message(e),true);}}

async function editPost(detail){const run=reset(),post=detail?.post,b=post?.body||{};
 const ownerHospitals=kind==='JOB'&&careerEnabled&&!post&&!state.roomId?context.organizations.filter(o=>o.type==='HOSPITAL'&&o.role==='OWNER'&&o.permissions?.includes('JOBS_CREATE')):[];
 const ownerCreate=ownerHospitals.length>0,enterpriseCreate=enterpriseEventEntry&&kind==='EVENT'&&!post&&!state.admin&&!state.roomId&&enterpriseEventOrgs().length>0;
 history.replaceState(null,'',boardUrl(kind,post?.id,state.admin,state.roomId));const content=frame(kind==='JOB'?(ownerCreate?'병원 명의로 채용공고를 작성하세요.':'제목과 공개 대상을 정하고, 필요한 내용만 추가하세요.'):enterpriseCreate?'제품 설명회·장비 시연·후원·협찬 일정을 등록하세요.':'제목과 기본 일정부터 적고, 필요한 안내와 자료를 더해 주세요.');if(enterpriseCreate){content.prepend(el('h2','기업 행사·지원 등록'));const note=panel('첫 게시 1건 무료');note.append(el('p','무료 게시권 1건을 닥터펫 운영팀이 부여합니다. 권한이 있으면 게시하고, 모두 사용한 뒤에는 추가 게시권을 요청해 주세요.'),link('게시권 문의','/unified-1225/partnership/'));content.append(note);}content.append(button(kind==='JOB'?'구인구직 보기':'목록으로',()=>void showList()));const form=el('form',undefined,'nw-form board-form'),grid=el('div',undefined,'nw-form-grid');if(kind==='JOB')form.append(el('p','* 표시된 항목은 필수예요. 연락처와 첨부는 선택 사항입니다.','jobs-form-note'));form.append(grid);const organizations=enterpriseCreate?enterpriseEventOrgs():ownerCreate?ownerHospitals:context.organizations.filter(o=>o.permissions?.includes(kind==='EVENT'?'EVENTS_CREATE':'JOBS_CREATE')),orgOptions={...((!ownerCreate&&!enterpriseCreate&&(context.canCreatePersonal||kind==='JOB'&&context.canSeekJob))?{'':kind==='JOB'?'개인 구직':'수의사 개인'}:{}),...Object.fromEntries(organizations.map(o=>[o.organizationId,o.name]))};const hospitals=organizations.filter(o=>o.type==='HOSPITAL');
const preferredOrg=kind==='JOB'&&context.kind==='HOSPITAL'&&hospitals.length===1?hospitals[0].organizationId:Object.keys(orgOptions)[0];
const org=field(grid,'organizationId','등록 명의',{options:orgOptions,value:post?(post.organizationId||''):(Object.hasOwn(orgOptions,query.get('organizationId'))?query.get('organizationId'):preferredOrg)||''});org.disabled=!!post;const groupOptions={'':'설정한 회원 유형에게 공개',...Object.fromEntries(context.groups.filter(g=>['OWNER','MODERATOR'].includes(g.role)).map(g=>[g.roomId,'소모임 · '+g.name]))},group=field(grid,'roomId','공개 공간',{options:groupOptions,value:post?.roomId||state.roomId||''});group.disabled=!!post||enterpriseCreate;if(enterpriseCreate){group.value='';group.parentElement.hidden=true;}const title=field(grid,'title',kind==='EVENT'?'행사 제목':ownerCreate?'채용 제목':'채용·구직 제목',{value:b.title,required:true,max:160,wide:true});const category=field(grid,'category','분류',{options:kind==='EVENT'?EVENT_TYPES:ownerCreate?{VET:JOB_TYPES.VET,HOSPITAL_STAFF:JOB_TYPES.HOSPITAL_STAFF}:JOB_TYPES,value:b.category||(kind==='EVENT'?'SEMINAR':'VET'),required:kind==='JOB'});const region=field(grid,'region','지역',{value:b.region,max:80});const dateFields={};if(kind==='JOB'){const selectJobCategory=()=>{if(post)return;const selected=context.organizations.find(o=>o.organizationId===org.value);category.value=selected?.type==='ENTERPRISE'||(!selected&&context.kind==='ENTERPRISE')?'ENTERPRISE':!selected&&context.kind==='STAFF'?'HOSPITAL_STAFF':'VET';};org.addEventListener('change',selectJobCategory);selectJobCategory();
 }
 let titleWasEdited=false,previousSuggestedTitle='';
 function refreshTitleSuggestion(){
  if(!ownerCreate)return;
  const base=category.value==='HOSPITAL_STAFF'?'동물병원 직원 모집':'봉직 수의사 모집';
  const district=region.value.trim().replace(/[\[\]\r\n]+/g,' ').trim().slice(0,80);
  title.placeholder=category.value==='HOSPITAL_STAFF'?'예: [지역] 동물병원 접수 직원 모집':'예: [지역] 봉직 수의사 모집';
  if(titleWasEdited||(title.value&&title.value!==previousSuggestedTitle))return;
  previousSuggestedTitle=district?'['+district+'] '+base:base;
  title.value=previousSuggestedTitle;
 }
 if(ownerCreate){
  title.addEventListener('input',()=>{titleWasEdited=true;});
  category.addEventListener('change',refreshTitleSuggestion);region.addEventListener('input',refreshTitleSuggestion);
  org.addEventListener('change',refreshTitleSuggestion);refreshTitleSuggestion();
 }
 if(kind==='EVENT'){dateFields.startDay=field(grid,'startDay','시작 날짜',{type:'date',value:b.startAt?dayKey(b.startAt):(state.focusDay||state.day),required:true});dateFields.startTime=field(grid,'startTime','시작 시간',{type:'time',value:b.startAt?localInput(b.startAt).slice(11):'09:00'});dateFields.endDay=field(grid,'endDay','종료 날짜',{type:'date',value:b.endAt?dayKey(b.allDay?new Date(Date.parse(b.endAt)-1):b.endAt):(state.focusDay||state.day)});dateFields.endTime=field(grid,'endTime','종료 시간',{type:'time',value:b.endAt?localInput(b.endAt).slice(11):'10:00'});dateFields.allDay=check(grid,'종일 행사',!!b.allDay);dateFields.mode=field(grid,'mode','진행 방식',{options:{ONSITE:'오프라인',ONLINE:'온라인',HYBRID:'온라인·오프라인'},value:b.mode||'ONSITE'});const updateTimes=()=>{dateFields.startTime.disabled=dateFields.endTime.disabled=dateFields.allDay.checked;};dateFields.allDay.addEventListener('change',updateTimes);updateTimes();}
 const description=field(grid,'description',kind==='EVENT'?'행사 소개':'업무·모집 소개',{type:'textarea',value:b.description,max:6000,wide:true});const audienceSet=el('fieldset',undefined,'nw-wide');audienceSet.append(el('legend',kind==='JOB'?'공개 대상 (한 개 이상)':'공개 대상'));const audiences={};for(const[k,label]of Object.entries(AUDIENCES).filter(([k])=>k!=='GUARDIAN'||context.guardianAudienceAvailable))audiences[k]=check(audienceSet,label,post?post.audience.includes(k):['HOSPITAL','VET','STAFF'].includes(k));grid.append(audienceSet);if(enterpriseCreate){audienceSet.hidden=true;grid.append(el('p','게시되면 동물병원·수의사·기업·직원 회원 달력에 기업 행사로 표시돼요.','nw-wide nw-muted'));}
 const usesPublicRegistration=()=>careerEnabled&&kind==='JOB'&&!post&&!state.roomId&&
  organizations.some(item=>item.organizationId===org.value&&item.type==='HOSPITAL');
 const publicNote=el('p','등록한 공고는 내 공고에서 확인할 수 있어요. 등록만 하면 아직 공개되지 않아요.','nw-wide nw-muted');
 if(careerEnabled&&kind==='JOB')grid.append(publicNote);
 if(ownerCreate){
  let introEdited=false,lastTemplate='';
  const introExample=()=>[
   category.value==='HOSPITAL_STAFF'?'동물병원에서 함께 일할 직원을 모집합니다.':'함께 진료할 봉직 수의사를 모집합니다.',
   '근무 예시(확인 후 수정): 월요일~토요일, 09:00~18:00',
   category.value==='HOSPITAL_STAFF'?'담당 업무: 접수·예약 안내 등 (예시)':'담당 업무: 외래 진료 등 (예시)'
  ].join('\n');
  const refreshExample=()=>{
   description.placeholder=introExample();
   if(introEdited||(description.value&&description.value!==lastTemplate))return;
   lastTemplate=introExample();description.value=lastTemplate;
  };
  description.addEventListener('input',()=>{introEdited=true;});
  category.addEventListener('change',refreshExample);refreshExample();
  description.rows=7;description.classList.add('career-job-intro');
 }
 const toggleAudience=()=>{
  const simple=usesPublicRegistration();
  if(group.parentElement)group.parentElement.hidden=simple;
  if(simple)group.value='';
  audienceSet.hidden=simple||!!group.value;
  publicNote.hidden=!simple;
 };
 org.addEventListener('change',toggleAudience);
 group.addEventListener('change',toggleAudience);toggleAudience();const extra=el('details'),summary=el('summary',kind==='JOB'?(ownerCreate?'근무 조건 (선택)':'추가 정보 입력 (선택)'):'장소·연락처·신청 링크·추가 안내'),extraGrid=el('div',undefined,'nw-form-grid');extra.append(summary,extraGrid);
 const editableClinicAddress=ownerCreate||(careerEnabled&&kind==='JOB'&&!!post&&!post.roomId&&hospitals.some(o=>o.organizationId===post.organizationId&&o.role==='OWNER'));
 const jobExtras=el('section',undefined,'jobs-optional'),jobExtrasGrid=el('div',undefined,'nw-form-grid');
 if(kind==='JOB'&&!editableClinicAddress){jobExtras.append(el('h2','장소·연락처·지원 링크 (선택)'),jobExtrasGrid);form.append(jobExtras);}
 const addressBox=el('div',undefined,'nw-wide career-address-box'), legacyFields=el('div');
 const quickFields=new Set(['location','phone','email','applyUrl']);const values={};for(const[name,label,max]of[['organizer','주최·소속 이름',160],['contactName','담당자 이름',100],['location','장소명',200],['address','주소',300],['phone','공개 문의 전화',40],['email','공개 문의 이메일',254],['officialUrl','공식 홈페이지',2048],['detailUrl','상세 안내 링크',2048],['applyUrl',kind==='EVENT'?'참가 신청 링크':'지원 신청 링크',2048],['onlineUrl','온라인 행사 안내 링크',2048]])values[name]=field(name==='address'&&editableClinicAddress?addressBox:editableClinicAddress?legacyFields:kind==='JOB'&&quickFields.has(name)?jobExtrasGrid:extraGrid,name,name==='address'&&editableClinicAddress?'공고에 공개할 병원 주소':label,{type:name.endsWith('Url')?'url':name==='email'?'email':'text',value:b[name],max});
 if(kind==='EVENT'){values.audienceNote=field(extraGrid,'audienceNote','참가 대상 안내',{value:b.audienceNote,max:1000});values.feeLabel=field(extraGrid,'feeLabel','참가비 안내',{value:b.feeLabel,max:300,help:'무료 또는 참가비·조건을 직접 적어 주세요.'});values.applicationDeadline=field(extraGrid,'applicationDeadline','참가 신청 마감',{type:'datetime-local',value:b.applicationDeadline?localInput(b.applicationDeadline):''});values.seriesKey=field(extraGrid,'seriesKey','정기 행사 이름',{value:b.seriesKey,max:80,help:'매월 교육처럼 이어지는 행사라면 같은 이름을 사용할 수 있습니다.'});}
 else{values.employmentType=field(extraGrid,'employmentType','근무 형태',{options:EMPLOYMENT,value:b.employmentType||'FULL_TIME'});values.headcount=field(extraGrid,'headcount','모집 인원',{type:'number',value:b.headcount||''});values.headcount.min='1';values.headcount.max='1000';values.deadline=field(ownerCreate?legacyFields:extraGrid,'deadline','모집 마감',{type:'datetime-local',value:b.deadline?localInput(b.deadline):''});for(const[name,label]of[['workHours','근무 요일·시간'],['salary','급여 조건'],['qualifications','지원 자격'],['benefits','복리후생']])values[name]=field(extraGrid,name,label,{type:'textarea',value:b[name],max:2000,help:name==='salary'?'금액이나 급여 협의 여부만 적어 주세요.':undefined});}
 let mobileInput,mobileCheck,mobileChanged=false,mobileSection,previewPanel,refreshMobilePreview=()=>{};
 if(ownerCreate){
   extra.open=true;
   values.headcount.value='1';
   const conditionSamples=()=>({
    workHours:'월요일~토요일 09:00~18:00 '+careerConditionExampleMark,
    salary:'급여는 경력과 근무 조건에 따라 협의 '+careerConditionExampleMark,
    qualifications:category.value==='VET'?'수의사 면허 소지자 '+careerConditionExampleMark:'동물병원 근무 경험 우대 '+careerConditionExampleMark,
    benefits:'식사 지원, 교육 지원 등 실제 제공 항목을 적어 주세요. '+careerConditionExampleMark
   });
   const lastSamples={},edited=new Set();
   function fillConditions(){
    for(const [key,value] of Object.entries(conditionSamples())){
     const item=values[key];if(edited.has(key)||(item.value&&item.value!==lastSamples[key]))continue;
     item.value=value;lastSamples[key]=value;
    }
   }
   for(const key of Object.keys(conditionSamples()))values[key].addEventListener('input',()=>edited.add(key));
   category.addEventListener('change',fillConditions);fillConditions();
   extraGrid.prepend(el('p','상시 채용 · 채용이 끝나면 내 공고에서 모집 마감을 눌러 주세요.','nw-wide nw-muted career-hiring-note'));
   extraGrid.prepend(el('p','모집 인원과 실제 근무 조건을 확인해 주세요. 예시 표시를 남긴 항목은 공고에 싣지 않아요.','nw-wide nw-muted career-hiring-note'));
  }
 if(editableClinicAddress){
  if(!ownerCreate)summary.textContent='근무 조건 (선택)';
  const place=values.address,clear=button('×',()=>{place.value='';place.dispatchEvent(new Event('input'));place.focus();},'career-address-clear');
  clear.setAttribute('aria-label','공고 병원 주소 지우기');addressBox.append(clear);
  const info=el('p','주소를 바꿔도 병원 홈페이지 주소는 그대로예요.','nw-muted');
  addressBox.append(info);grid.append(addressBox);
  const mobileBox=el('section',undefined,'nw-wide career-mobile-box');
  mobileInput=field(mobileBox,'hiringMobile','채용 담당 휴대폰 (선택)',{type:'tel',max:20});
  mobileInput.placeholder='예: 010-1234-5678';
  mobileCheck=check(mobileBox,'공고에 표시',false);
  const toggleMobile=()=>refreshMobilePreview();
  mobileCheck.addEventListener('change',()=>{mobileChanged=true;toggleMobile();});
  mobileInput.addEventListener('input',()=>{mobileChanged=true;refreshMobilePreview();});
  org.addEventListener('change',()=>{if(!post){mobileCheck.checked=false;mobileInput.value='';mobileChanged=false;toggleMobile();}});
  mobileBox.append(el('p','공고에 표시를 체크한 경우에만 번호가 저장되고 공개 후 방문자에게 보여요. 병원 대표번호와 별개예요.','nw-muted'));
  mobileSection=mobileBox;toggleMobile();
  if(post)void client.careers('mobileOptions',{p_org:org.value,p_post:post.id}).then(data=>{
   if(run!==generation||mobileChanged)return;
   const value=validCareerMobile(data?.configured);
   if(value){mobileInput.value=value;mobileCheck.checked=true;toggleMobile();}
  }).catch(()=>{});
 }
 form.append(extra);if(mobileSection)form.append(mobileSection);
 if(careerEnabled&&kind==='JOB'){
  const preview=panel('공고 미리보기'),summary=el('div'),publicClinic=el('div',undefined,'career-inline-clinic');
  preview.append(summary,publicClinic);
  let pendingPreview,clinicReady,clinicRecord=null,addressEdited=!!post,regionEdited=!!post;
  const drawClinic=()=>renderCareerClinic(publicClinic,clinicRecord,editableClinicAddress?values.address.value:undefined,
   organizations.find(item=>item.organizationId===org.value)?.name,mobileCheck?.checked?mobileInput.value:undefined);
  refreshMobilePreview=drawClinic;
  if(editableClinicAddress){values.address.addEventListener('input',()=>{addressEdited=true;drawClinic();});region.addEventListener('input',()=>{regionEdited=true;});}
  function previewText(){
   const selected=organizations.find(item=>item.organizationId===org.value);
   summary.replaceChildren(el('h3',title.value.trim()||'공고 제목'),
    el('p',[selected?.name,JOB_TYPES[category.value],region.value.trim()].filter(Boolean).join(' · '),'nw-muted'),
    el('p',description.value.trim()||'공고 소개를 입력하면 여기에 표시돼요.'));
  }
  async function previewClinic(){
   pendingPreview?.abort();pendingPreview=new AbortController();
   const signal=AbortSignal.any([pendingPreview.signal,controller.signal]);
   publicClinic.replaceChildren();clinicRecord=null;
   const selected=organizations.find(item=>item.organizationId===org.value&&item.type==='HOSPITAL');
   if(!selected)return;
   try{
    const id=await client.careers('previewClinic',{p_org:selected.organizationId});
    const clinic=await readCareerClinic(id,{origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,signal});
    if(run!==generation||signal.aborted)return;
    clinicRecord=clinic;
    if(editableClinicAddress&&!addressEdited)values.address.value=clinic?.address||'';
    if(editableClinicAddress&&!regionEdited)region.value=districtFromClinicAddress(clinic?.address);
    refreshTitleSuggestion();previewText();drawClinic();
   }catch{}
  }
  for(const input of [title,category,region,description])input.addEventListener('input',previewText);
  org.addEventListener('change',()=>{if(editableClinicAddress&&!post){addressEdited=regionEdited=false;values.address.value=region.value='';}refreshTitleSuggestion();previewText();clinicReady=previewClinic();});
  if(!post)preview.prepend(button('봉직 수의사 모집 양식',()=>{
   const selected=organizations.find(item=>item.organizationId===org.value&&item.type==='HOSPITAL');
   if(!selected)return;
   category.value='VET';refreshTitleSuggestion();if(!title.value.trim())title.value='봉직 수의사 모집';previewText();title.focus();
  }));
  preview.append(button('전체 미리보기',()=>{
   const selected=organizations.find(item=>item.organizationId===org.value);
   const end=values.deadline?.value;
   openFullCareerPreview({parent:content,clinicInfo:publicClinic,clinicReady,post:{
    title:title.value.trim(),hospital:selected?.name,category:category.value,description:description.value.trim(),
    region:region.value.trim(),employmentType:values.employmentType?.value,headcount:values.headcount?.value,
    workHours:realCareerCondition(values.workHours?.value),salary:realCareerCondition(values.salary?.value),qualifications:realCareerCondition(values.qualifications?.value),
    benefits:realCareerCondition(values.benefits?.value),deadline:end?localInstant(end):null
   }});
  },'primary'));
  previewText();clinicReady=previewClinic();previewPanel=preview;
 }
 const media=panel(kind==='JOB'?'사진·자료 첨부 (선택)':'포스터·사진·자료'),fileInput=el('input');fileInput.type='file';fileInput.multiple=true;fileInput.accept='image/jpeg,image/png,image/webp,image/gif,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv';fileInput.setAttribute('aria-label','사진·자료 첨부');media.append(el('p',editableClinicAddress?'공고를 외부 공개하면 첨부한 사진과 자료도 로그인 없이 열 수 있어요. 공개해도 되는 파일만 선택해 주세요. (최대 10개)':'등록할 글에 첨부하면 해당 글의 공개 대상이 자료를 볼 수 있습니다. 최대 10개까지 선택할 수 있어요.','nw-muted'),fileInput);let attachments=(detail?.attachments||[]).map(a=>({assetId:a.assetId,name:a.asset.name})),pendingFiles=[];const fileList=el('div',undefined,'board-file-list'),fileFeedback=status(media),fileRequests=new WeakMap();media.append(fileList);function paintFiles(){fileList.replaceChildren();for(const a of attachments){const r=el('div');r.append(el('span',a.name),button('제외',()=>{attachments=attachments.filter(x=>x.assetId!==a.assetId);paintFiles();}));fileList.append(r);}for(const file of pendingFiles){const r=el('div');r.append(el('span',file.name),button('제외',()=>{pendingFiles=pendingFiles.filter(x=>x!==file);paintFiles();}));fileList.append(r);}}fileInput.addEventListener('change',()=>{
 const errors=[];
 for(const file of fileInput.files){
  const issue=workspaceFileIssue(file);
  if(issue){errors.push(file.name+': '+issue);continue;}
  if(attachments.length+pendingFiles.length>=10){errors.push('첨부는 최대 10개까지 선택할 수 있어요.');break;}
  fileRequests.set(file,crypto.randomUUID());pendingFiles.push(file);
 }
 fileInput.value='';paintFiles();
 notice(fileFeedback,errors.length?errors.join(' '):pendingFiles.length?'선택한 '+pendingFiles.length+'개 파일은 공고를 저장할 때 함께 올라가요.':'',errors.length>0);
});paintFiles();if(previewPanel)form.append(previewPanel);form.append(media);const feedback=status(form),save=button(ownerCreate?'채용공고 등록하기':editableClinicAddress?'변경 내용 저장':'초안 저장',()=>{},'primary');save.type='submit';form.append(actions(save,button('취소',()=>post?void showDetail(post.id):void showList())));let key,publishKey;
 const publishNow=button(enterpriseCreate?'기업 행사 게시':'전체 회원 달력에 바로 게시',()=>{},'primary');
 publishNow.type='submit';publishNow.hidden=true;
 const publishNote=el('p','이 버튼을 누르면 동물병원·수의사·기업·직원 회원 모두가 행사와 첨부 자료를 볼 수 있어요. 로그인 없는 공개 페이지에는 노출되지 않습니다.','nw-wide nw-muted');
 publishNote.hidden=true;
 const canPublish=()=>enterpriseCreate||canPublishClinicalEvent({kind,member:context,organization:organizations.find(x=>x.organizationId===org.value),roomId:group.value||state.roomId,admin:state.admin,editing:!!post});
 const showPublish=()=>{publishNow.hidden=!canPublish();publishNote.hidden=publishNow.hidden;};
 if(kind==='EVENT'){form.append(publishNote,publishNow);org.addEventListener('change',showPublish);group.addEventListener('change',showPublish);showPublish();}
 form.addEventListener('submit',async e=>{e.preventDefault();if(save.disabled)return;
 const immediate=e.submitter===publishNow&&canPublish();
 if(e.submitter===publishNow&&!immediate)return;
 if(kind==='JOB'&&!title.value.trim()){notice(feedback,'채용·구직 제목을 입력해 주세요.',true);title.focus();return;}
 const selectedAudience=immediate||enterpriseCreate?clinicalAudience():usesPublicRegistration()?['HOSPITAL','VET','STAFF','ENTERPRISE']:group.value?['GROUP']:Object.keys(audiences).filter(k=>audiences[k].checked);
 const publicNumber=mobileCheck?.checked?validCareerMobile(mobileInput.value):null;
 if(mobileCheck?.checked&&!publicNumber){notice(feedback,'공개할 휴대폰 번호를 010으로 시작하는 번호로 입력해 주세요.',true);mobileInput.focus();return;}
 if(kind==='JOB'&&!selectedAudience.length){notice(feedback,'공개 대상을 한 개 이상 선택해 주세요.',true);Object.values(audiences)[0]?.focus();return;}
 save.disabled=true;publishNow.disabled=true;try{if(attachments.length+pendingFiles.length>10)throw Error('자료는 최대 10개까지 첨부할 수 있습니다.');const body={title:title.value.trim(),description:description.value,category:category.value,region:region.value,...(kind==='JOB'?{listingType:org.value?'HIRING':'SEEKING'}:{})};for(const[k,input]of Object.entries(values)){if(['applicationDeadline','deadline'].includes(k))body[k]=input.value?localInstant(input.value):null;else if(k==='headcount'){if(input.value)body[k]=Number(input.value);}else body[k]=editableClinicAddress&&['workHours','salary','qualifications','benefits'].includes(k)?realCareerCondition(input.value):input.value;}
   if(kind==='EVENT'){const allDay=dateFields.allDay.checked;body.allDay=allDay;body.startAt=toKstInstant(dateFields.startDay.value,allDay?'00:00':dateFields.startTime.value||'09:00');body.endAt=allDay?toKstInstant(dayShift(dateFields.endDay.value||dateFields.startDay.value,1)):toKstInstant(dateFields.endDay.value||dateFields.startDay.value,dateFields.endTime.value||'10:00');body.mode=dateFields.mode.value;}
   const organization=context.organizations.find(x=>x.organizationId===org.value);for(const file of [...pendingFiles]){notice(feedback,file.name+' 저장 중…');let uploaded;try{uploaded=await uploadWorkspaceMedia({client,scope:organization?.enterpriseId?'ENTERPRISE':'PERSONAL',...(organization?.enterpriseId?{enterpriseId:organization.enterpriseId}:{}),file,requestId:fileRequests.get(file),signal:controller.signal});}catch(error){if(error instanceof TypeError&&/fetch|network/i.test(error.message))throw Error('첨부 서버에 연결하지 못했어요. 입력한 내용과 선택한 파일은 이 화면에 남아 있으니 잠시 뒤 다시 시도해 주세요.');throw error;}if(run!==generation)return;attachments.push({assetId:uploaded.assetId,name:uploaded.name});pendingFiles=pendingFiles.filter(x=>x!==file);paintFiles();}
   const payload={kind,...(post?{postId:post.id,expectedVersion:post.version}:{}),...(org.value?{organizationId:org.value}:{}),...(group.value?{roomId:group.value}:{}),audience:selectedAudience,body,assetIds:attachments.map(a=>a.assetId)};key=requestKey(key,'board_save',payload);notice(feedback,ownerCreate?'내 공고에 등록하고 있어요.':'초안을 저장하고 있습니다.');const result=await req('board_save',{...payload,requestId:key.id});
   if(run!==generation)return;
   if(immediate){
    notice(feedback,'전체 회원 달력에 게시하고 있습니다.');
    try{
     const published=await publishClinicalDraft(req,result.post,payload=>{publishKey=requestKey(publishKey,'board_submit',payload);return publishKey.id;});
     if(run!==generation)return;
     if(published?.post?.status!=='PUBLISHED')throw Error('자동 게시가 완료되지 않았습니다.');
     try{const events=new BroadcastChannel('doctorpet-shared-calendar');events.postMessage('published');events.close();}catch{}
     state.focusDay=dayKey(result.post.startsAt);state.day=state.focusDay;
     await showList(false,'행사를 전체 회원 달력에 게시했습니다.');
    }catch(error){
     if(run===generation)await showDetail(result.post.id,enterpriseCreate?'행사는 초안으로 저장했어요. 게시가 안 된 경우 무료 1건 또는 추가 게시권을 운영팀에 요청해 주세요.':'행사는 저장했습니다. 게시가 끝났는지 상태를 확인해 주세요.');
    }
    return;
   }
   if(mobileCheck&&(mobileChanged||mobileCheck.checked)){
    const ok=await client.careers('setMobile',{p_post:result.post.id,p_version:result.post.version,p_phone:publicNumber});
    if(ok!==true)throw Error('초안은 저장됐지만 휴대폰 공개 설정은 저장되지 않았어요. 다시 시도해 주세요.');
   }
   if(run===generation){if(ownerCreate)state.view='MINE';await showDetail(result.post.id);}
  }catch(error){if(run===generation&&error.name!=='AbortError')notice(feedback,message(error),true);}finally{if(run===generation){save.disabled=false;publishNow.disabled=false;}}});content.append(form);title.focus();}

function renderReview(content,post,detail){const section=panel('관리자 검토'),form=el('form',undefined,'nw-form'),reason=field(form,'reason','처리 사유',{type:'textarea',required:true,max:1000}),feedback=status(form);const doReview=action=>{if(!reason.reportValidity())return;const payload={postId:post.id,expectedVersion:post.version,action,reason:reason.value.trim()},btn=actionButton('처리 중','admin_board_review',payload,()=>showDetail(post.id),feedback);btn.click();};form.append(actions(button('공개 승인',()=>doReview('PUBLISH'),'primary'),button('게시물 숨김',()=>doReview('HIDE')),button('마감 처리',()=>doReview('CLOSE'))));section.append(form);for(const report of detail.reports||[])section.append(el('p',`${report.status==='OPEN'?'미처리':'확인'} 신고 · ${report.reason}`,'board-admin-note'));const limits=el('details'),s=el('summary','등록자 게시 횟수 관리'),lf=el('form',undefined,'nw-form'),daily=field(lf,'dailyLimit','24시간 게시 가능 건수',{type:'number',value:5,required:true}),until=field(lf,'until','적용 종료 날짜',{type:'date',value:dayShift(dayKey(),7),required:true}),why=field(lf,'reason','변경 사유',{required:true,max:1000}),statusNode=status(lf),set=button('제한 적용',()=>{});set.type='submit';daily.min='0';daily.max='100';lf.append(set);let key;lf.addEventListener('submit',async e=>{e.preventDefault();set.disabled=true;try{const payload={personId:post.authorPersonId,until:toKstInstant(until.value,'23:59'),dailyLimit:Number(daily.value),reason:why.value.trim()};key=requestKey(key,'admin_board_limit',payload);await req('admin_board_limit',{...payload,requestId:key.id});notice(statusNode,'등록자의 게시 횟수 설정을 저장했습니다.');}catch(error){notice(statusNode,message(error),true);}finally{set.disabled=false;}});limits.append(s,lf);section.append(limits);content.append(section);}
async function showGrants(){const run=reset(),content=frame('기업의 기본 게시와 추가 광고 노출 권한을 각각 관리합니다.'),feedback=status(content,'기업 권한을 불러오고 있습니다.');content.append(button('관리 목록으로',()=>void showList()));try{const result=await req('admin_board_grants');if(run!==generation)return;notice(feedback,'');const section=panel('기업 권한 부여'),form=el('form',undefined,'nw-form'),grid=el('div',undefined,'nw-form-grid'),ent=field(grid,'enterpriseId','기업',{required:true,options:Object.fromEntries(result.enterprises.map(e=>[e.enterpriseId,e.name])),value:result.enterprises[0]?.enterpriseId||''}),cap=field(grid,'capability','기능',{value:'EVENT_POST',options:{EVENT_POST:'공동 행사 등록',JOB_POST:'기업 채용 등록',FEATURED_EVENT:'행사 광고·추천 노출',FEATURED_JOB:'채용 광고·추천 노출'}}),postSelect=field(grid,'postId','광고·추천할 글',{options:{'':'게시물을 선택해 주세요'}}),expires=field(grid,'expires','권한 종료 날짜',{type:'date',value:dayShift(dayKey(),30),required:true}),quota=field(grid,'quota','게시 가능 건수',{type:'number',value:5,required:true}),fee=field(grid,'feeKrw','협의 금액 (원)',{type:'number',value:0,required:true,help:'무료는 0원. 계약 조건 기록이며 결제 처리와 구분합니다.'}),plan=field(grid,'planLabel','혜택·계약 이름',{value:'무료 체험',required:true,max:100}),reason=field(grid,'reason','부여 사유',{type:'textarea',required:true,max:1000,wide:true}),f=status(form),save=button('권한 부여',()=>{},'primary');quota.min='1';quota.max='1000';fee.min='0';save.type='submit';form.prepend(grid);form.append(button('첫 기업 행사 무료 1건 설정',()=>{cap.value='EVENT_POST';cap.dispatchEvent(new Event('change'));quota.value='1';fee.value='0';plan.value='첫 기업 행사 무료 1건';reason.value='기업별 첫 무료 행사 게시권 · 기존 무료 부여 여부 확인';}));form.append(save);section.append(form);content.append(section);let postsRun=0;async function loadPosts(){const n=++postsRun,isFeatured=cap.value.startsWith('FEATURED_');postSelect.parentElement.hidden=!isFeatured;postSelect.disabled=!isFeatured;postSelect.required=isFeatured;quota.disabled=isFeatured;if(!isFeatured){if(quota.value==='1')quota.value='5';save.disabled=!ent.value;notice(f,'');return;}quota.value='1';postSelect.replaceChildren();const first=el('option','게시물을 불러오는 중');first.value='';postSelect.append(first);save.disabled=true;try{let cursor=null,rows=[];do{const r=await req('admin_board_list',{enterpriseId:ent.value,kind:cap.value==='FEATURED_EVENT'?'EVENT':'JOB',status:'PUBLISHED',...(cursor?{cursor}:{})});if(run!==generation||n!==postsRun)return;rows.push(...r.posts.filter(x=>!x.ended));cursor=r.nextCursor;}while(cursor);postSelect.replaceChildren();const blank=el('option',rows.length?'광고·추천할 글을 선택해 주세요':'현재 공개 중인 글이 없습니다');blank.value='';postSelect.append(blank);for(const row of rows){const option=el('option',row.body.title);option.value=row.id;postSelect.append(option);}}catch(error){if(run===generation&&n===postsRun)notice(f,message(error),true);}finally{if(run===generation&&n===postsRun)save.disabled=false;}}cap.addEventListener('change',()=>void loadPosts());ent.addEventListener('change',()=>void loadPosts());void loadPosts();let key;form.addEventListener('submit',async e=>{e.preventDefault();save.disabled=true;try{const payload={enterpriseId:ent.value,capability:cap.value,...(cap.value.startsWith('FEATURED_')?{postId:postSelect.value}:{}),expiresAt:toKstInstant(expires.value,'23:59'),quota:Number(quota.value),feeKrw:Number(fee.value),planLabel:plan.value.trim(),reason:reason.value.trim()};key=requestKey(key,'admin_board_grant',payload);await req('admin_board_grant',{...payload,requestId:key.id});if(run===generation)await showGrants();}catch(error){if(run===generation)notice(f,message(error),true);}finally{if(run===generation)save.disabled=false;}});const list=el('div',undefined,'board-grid');for(const grant of result.grants){const c=el('article',undefined,'board-card'),f=status(c);c.append(el('h2',grant.enterpriseName),el('p',`${{EVENT_POST:'공동 행사 등록',JOB_POST:'기업 채용 등록',FEATURED_EVENT:'행사 광고·추천',FEATURED_JOB:'채용 광고·추천'}[grant.capability]} · ${grant.plan_label}`),el('p',`${date(grant.expires_at)}까지${grant.postTitle?' · '+grant.postTitle:' · '+grant.used+'/'+grant.quota+'건'}`),el('p',grant.revoked_at?'회수됨':Date.parse(grant.expires_at)<Date.now()?'기간 종료':'이용 가능','board-meta'));if(!grant.revoked_at){const input=el('input');input.placeholder='회수 사유';input.setAttribute('aria-label','권한 회수 사유');input.maxLength=1000;c.append(input,button('권한 회수',async()=>{if(!input.value.trim()){notice(f,'회수 사유를 적어 주세요.',true);return;}const btn=actionButton('회수','admin_board_revoke',{grantId:grant.id,reason:input.value.trim()},()=>showGrants(),f);btn.click();}));}list.append(c);}content.append(list);}catch(error){if(run===generation&&error.name!=='AbortError')notice(feedback,message(error),true);}}
window.addEventListener('popstate',careerBrowseHistory);
window.addEventListener('pagehide',()=>{reset();context=null;host.replaceChildren();});window.addEventListener('pageshow',e=>{if(e.persisted)void start();});void start().then(ownerServiceReady);
