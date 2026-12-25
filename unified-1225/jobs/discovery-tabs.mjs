import {addExternalCareers} from '../events/external-careers.mjs?v=20261204-dorus2';
import {externalCareerCatalog} from '../events/external-career-catalog.mjs?v=20261204-dorus2';
// Recruiting navigation preserves the existing posting, application, and owner routes.
export const tabsEnabled=params=>!['postId','admin','roomId','embed','careerApply','careerGuest','careerInbox','manage','organizationId','view'].some(k=>params.has(k));
export const sourceLists=Object.freeze({
 jobs:Object.freeze([
  {id:'native',name:'닥터펫'},
  {id:'dorus',name:'도루스',url:'https://www.dorus.co.kr/work/employ_list.html?mode=area',embed:true},
  {id:'aewanjob',name:'애완잡',url:'https://www.aewanjob.com/cms/s01.php',embed:true},
 ]),
 talent:Object.freeze([
  {id:'dorus',name:'도루스',url:'https://www.dorus.co.kr/work/resume_list.html',embed:true},
  {id:'aewanjob',name:'애완잡',url:'https://www.aewanjob.com/cms/s02_work.php',embed:true},
 ]),
});
export function mountRecruitmentTabs({doc,loc}){
 const params=new URL(loc.href).searchParams;if(!tabsEnabled(params))return null;
 const jobs=doc.getElementById('board');if(!jobs)return null;
 const el=(tag,label,css)=>{const e=doc.createElement(tag);if(label)e.textContent=label;if(css)e.className=css;return e};
 const wrap=el('div','','jobs-discovery-nav');
 const nav=el('nav','','jobs-discovery-tabs');nav.setAttribute('aria-label','구인구직 메뉴');
 const extra=el('div','','jobs-discovery-sources');addExternalCareers(extra,{rows:externalCareerCatalog});
 const bar=el('nav','','jobs-discovery-provider-bar');bar.setAttribute('aria-label','구인구직 사이트 선택');
 const toolbar=el('div','','jobs-discovery-toolbar');
 const panel=el('section','','jobs-discovery-talent nw-shell');
 const frameArea=el('div','','jobs-discovery-frame-area');
 const unavailable=el('p','','jobs-source-inline-status');unavailable.hidden=true;unavailable.setAttribute('role','status');
 panel.append(frameArea,unavailable);
 const win=doc.defaultView;
 const isOwnerDesktop=()=>{try{return win?.frameElement?.dataset?.ownerRoomService==='true'&&win?.parent?.innerWidth>=901;}catch{return false;}};
 const fitFrame=()=>{
  if(!win||frameArea.hidden||panel.hidden||!frameArea.firstElementChild)return;
  const top=Math.max(0,frameArea.getBoundingClientRect().top+win.scrollY);
  frameArea.style.setProperty('--jobs-source-height',Math.ceil(Math.max(300,win.innerHeight-top))+'px');
  if(['dorus','aewanjob'].includes(frameArea.dataset.provider)&&isOwnerDesktop()){
   const width=frameArea.getBoundingClientRect().width;
   frameArea.style.setProperty('--jobs-dorus-zoom',String(ownerProviderScale(frameArea.dataset.provider,width)));
  }else frameArea.style.removeProperty?.('--jobs-dorus-zoom');
 };
 const hire=el('button','채용정보'),people=el('button','인재정보');hire.type=people.type='button';
 const state={jobs:'native',talent:'dorus'};let tab=params.get('tab')==='talent'?'talent':'jobs';let activeKey='';
 if(sourceLists[tab].some(s=>s.id===params.get('source')))state[tab]=params.get('source');
 const update=()=>{
  const group=sourceLists[tab],source=group.find(x=>x.id===state[tab])||group[0];
  hire.setAttribute('aria-pressed',String(tab==='jobs'));people.setAttribute('aria-pressed',String(tab==='talent'));
  const isNative=source.id==='native';jobs.hidden=!isNative;extra.hidden=!isNative;panel.hidden=isNative;
  const areaName=tab==='jobs'?'채용정보':'인재정보';panel.setAttribute('aria-label',areaName+' 원본');
  const ordered=group;
  bar.replaceChildren(...ordered.map(s=>{
   const b=el('button',s.name);b.type='button';b.dataset.provider=s.id;b.setAttribute('aria-pressed',String(s.id===source.id));
   b.addEventListener('click',()=>{state[tab]=s.id;update()});
   return b;
  }));
  const key=tab+':'+source.id;if(key===activeKey)return;activeKey=key;
  frameArea.replaceChildren();frameArea.hidden=!source.embed;frameArea.dataset.provider=source.id;
  unavailable.hidden=isNative||source.embed;
  unavailable.textContent=unavailable.hidden?'':source.name+' '+areaName+'는 아직 닥터펫 화면 안에서 표시할 수 있는지 확인되지 않았습니다.';
  if(isNative)return;
  if((source.id==='dorus'||params.get('public')==='1')&&source.url){
   frameArea.hidden=true;unavailable.hidden=false;
   const open=el('a',source.name+' '+areaName+' 새 창에서 열기','trial-button primary');
   open.href=source.url;open.target='_blank';open.rel='noopener noreferrer';open.referrerPolicy='no-referrer';
   unavailable.replaceChildren(el('strong',source.name+' '+areaName),el('span','공고와 지원 조건은 해당 사이트에서 확인해 주세요.'),open);
   return;
  }
  if(source.embed){const frame=el('iframe','','jobs-discovery-frame');frame.title=source.name+' '+areaName+' 원본';frame.setAttribute('referrerpolicy','no-referrer');frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-popups');frame.src=source.url;frameArea.append(frame);fitFrame()}
 };
 hire.addEventListener('click',()=>{tab='jobs';update()});people.addEventListener('click',()=>{tab='talent';update()});
 nav.append(hire,people);toolbar.append(nav,bar);wrap.append(toolbar,panel);jobs.before(wrap);jobs.after(extra);update();
 if(win){
  win.addEventListener('resize',fitFrame);
  if(typeof win.ResizeObserver==='function'){const observer=new win.ResizeObserver(fitFrame);observer.observe(toolbar);observer.observe(panel);const header=doc.querySelector('body > header');if(header)observer.observe(header);}
 }
 return {hire,people,jobs,panel,bar,sources:extra,frameArea};
}
// The reference desktop capture shows a ~940px original centered in a wider slot.
export function ownerDorusScale(width){
 return Number.isFinite(width)?Math.min(1.48,Math.max(1,Math.floor((width-12)/1000*100)/100)):1;
}
export function ownerProviderScale(provider,width){
 if(provider==='dorus')return ownerDorusScale(width);
 if(provider==='aewanjob'&&Number.isFinite(width))return Math.min(1.4,Math.max(1,Math.floor((width-12)/1120*100)/100));
 return 1;
}
if(typeof document!=='undefined')mountRecruitmentTabs({doc:document,loc:location});
