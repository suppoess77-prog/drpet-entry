import {enterpriseUxPilotActive,updateEnterprisePilotGuide} from './enterprise-pilot.mjs?v=20261202-ux-pilot';
// Presentation marker only. Never grants a role, selects a company, or changes a data request.
export const enterpriseInteriorPages=Object.freeze({
 '/unified-1225/enterprise-site/':'기업 홈페이지 관리','/unified-1225/enterprise-business/':'제품·캠페인·혜택',
 '/unified-1225/support-center/':'병원 지원 요청·매칭','/unified-1225/community/':'병원·수의사 소통',
 '/unified-1225/work-hub/':'내 업무','/unified-1225/organization/':'기업 소속·팀원',
 '/unified-1225/enterprise-sales/':'거래처·영업 활동','/unified-1225/network-workspace/':'명함·거래처·자료',
 '/unified-1225/events/':'공동 행사','/unified-1225/jobs/':'구인구직'
});
const local='https://doctorpet.invalid';
export function enterpriseInteriorHref(path){
 if(typeof path!=='string'||!path.startsWith('/')||path.startsWith('//'))return path;
 const url=new URL(path,local);
 if(url.origin!==local||!Object.hasOwn(enterpriseInteriorPages,url.pathname))return path;
 url.searchParams.set('enterpriseUi','1');
 return url.pathname+url.search+url.hash;
}
export function enterpriseInteriorPage(href){
 const url=new URL(href,local);
 const always=['/unified-1225/enterprise-site/','/unified-1225/enterprise-sales/'].includes(url.pathname);
 return (always||url.searchParams.getAll('enterpriseUi').length===1&&url.searchParams.get('enterpriseUi')==='1')&&Object.hasOwn(enterpriseInteriorPages,url.pathname)?enterpriseInteriorPages[url.pathname]:null;
}
export function groupCampaignLabels(form,fields){
 const d=form.ownerDocument;
 for(const [title,names] of [['기본 정보',['title','type','productId']],['모집 일정·규모',['capacity','startsAt','endsAt']],['소개와 혜택',['description','benefits']]]){
  const group=d.createElement('fieldset'),layout=d.createElement('div'),legend=d.createElement('legend');
  group.className='ei-fields';layout.className='business-form-grid ei-form-block';legend.textContent=title;
  group.append(legend,layout);
  for(const name of names){const label=fields.querySelector('[name="'+name+'"]')?.closest('label');if(label)layout.append(label);}
  form.append(group);
 }
 if(fields.childNodes.length)form.append(fields);
}
export function mountEnterpriseInterior(win){
 const label=enterpriseInteriorPage(win.location.href);
 if(!label)return;
 const doc=win.document;
 if(doc.documentElement.dataset.enterpriseInterior==='true'||doc.documentElement.dataset.ownerRoomService==='true'||win.top!==win.self)return;
 doc.documentElement.dataset.enterpriseInterior='true';
 const marker=doc.createElement('nav');marker.className='dp-enterprise-trail';marker.setAttribute('aria-label','기업방 현재 위치');
 const back=doc.createElement('a');back.href='/unified-1225/login/';back.textContent='기업방 돌아가기';
 const where=doc.createElement('span');where.textContent=label;marker.append(back,where);
 const css=doc.createElement('link');css.rel='stylesheet';css.href='/unified-1225/shared/enterprise-interior.css?v=20261202-ux-pilot';
 doc.head.append(css);doc.body.prepend(marker);
 if(enterpriseUxPilotActive(win)){
  const guide=doc.createElement('section');guide.className='dp-enterprise-pilot-guide';guide.setAttribute('aria-label','이 화면에서 할 일');
  guide.append(doc.createElement('strong'),doc.createElement('p'));marker.after(guide);updateEnterprisePilotGuide(win);
 }
 // Existing view switchers replace query strings. Reapply the visual marker to their same-origin URL only.
 const state=win.history.replaceState.bind(win.history);
 win.history.replaceState=(data,title,url)=>{
  if(url==null)return state(data,title,url);
  let next;
  try{next=new URL(url,win.location.href);}catch{return state(data,title,url);}
  if(next.origin!==win.location.origin||next.pathname!==win.location.pathname)return state(data,title,url);
  const result=state(data,title,enterpriseInteriorHref(next.pathname+next.search+next.hash));updateEnterprisePilotGuide(win);return result;
 };
}
if(typeof window!=='undefined'&&window.document?.body)mountEnterpriseInterior(window);
