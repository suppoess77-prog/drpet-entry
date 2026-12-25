import {mergeCalendar,readPublicFeed} from '../vet-information/public-feed.mjs?v=1';
// Public editorial dates only. Do not fetch or expose member board data.
export function mountCalendar(document,clock=Date.now) {
const {location}=document;
const kst=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'});
let today=kst.format(clock());
const cards=[...document.querySelectorAll('[data-event]')];
const controls=document.querySelector('[data-calendar-controls]');
const year=controls.querySelector('[data-calendar-year]'),months=controls.querySelector('[data-calendar-months]');
const summary=controls.querySelector('[data-calendar-summary]');
const allMonths=controls.querySelector('[data-calendar-all-months]');
const listYears=()=>[...new Set(cards.flatMap(e=>Array.from({length:Number(e.dataset.end.slice(0,4))-Number(e.dataset.start.slice(0,4))+1},(_,i)=>String(Number(e.dataset.start.slice(0,4))+i))))].sort().reverse();
let years=[];
function setYears(){
 const old=year.value;years=listYears();
 while(year.options.length>1)year.remove(1);
 for(const y of years){const opt=document.createElement('option');opt.value=y;opt.textContent=y+'년';year.append(opt);}
 if(years.includes(old))year.value=old;
}
setYears();
let picked=0;
const group=e=>e.dataset.start>today?'upcoming':e.dataset.end<today?'past':'current';
const endpoint=(y,m)=>new Date(Date.UTC(Number(y),m,0)).toISOString().slice(0,10);
const overlap=(e,y,m)=>m ? e.dataset.start<=endpoint(y,m)&&e.dataset.end>=y+'-'+String(m).padStart(2,'0')+'-01' : e.dataset.start<=y+'-12-31'&&e.dataset.end>=y+'-01-01';
const filtered=(m)=>cards.filter(e=>(year.value?[year.value]:years).some(y=>overlap(e,y,m)));
const rebuildMonths=()=>{
 months.replaceChildren();
 allMonths.textContent='전체 월 · '+filtered(0).length+'건';
 for(let m=1;m<=12;m++){
  const total=filtered(m).length;
  const b=document.createElement('button');b.type='button';b.dataset.month=String(m);b.setAttribute('aria-pressed',String(m===picked));
  const name=document.createElement('span'),count=document.createElement('strong');
  name.textContent=m+'월';count.textContent=total+'건';
  b.append(name,count);b.disabled=!total;months.append(b);
 }
};
const limits=new Map(),size=15;
const render=()=>{
 today=kst.format(clock());
 allMonths.setAttribute('aria-pressed',String(picked===0));
 for(const b of months.children)b.setAttribute('aria-pressed',String(Number(b.dataset.month)===picked));
 const entries=filtered(picked);
 for(const section of document.querySelectorAll('[data-period]')){
  const name=section.dataset.period;
  const ordered=entries.filter(e=>group(e)===name).sort((a,b)=>{
   const order=a.dataset.start.localeCompare(b.dataset.start)||a.id.localeCompare(b.id);
   return name==='past'?-order:order;
  });
  const list=section.querySelector('[data-events]');
  let next=section.querySelector('[data-event-more]');
  if(!next){next=document.createElement('button');next.type='button';next.textContent='더 보기';next.setAttribute('data-event-more','');list.after(next);next.addEventListener('click',()=>{limits.set(name,(limits.get(name)??size)+size);render();});}
  const target=ordered.findIndex(item=>item.id===location.hash.slice(1));
  const limit=Math.max(limits.get(name)??size,target+1);
  // A link to an event deep in the archive should advance the next page from that event.
  if(target>=size)limits.set(name,limit);
  next.hidden=ordered.length<=limit;
  list.replaceChildren(...ordered.slice(0,limit));
  section.querySelector('[data-count]').textContent=String(ordered.length);
  section.querySelector('[data-empty]').hidden=ordered.length>0;
 }
 summary.textContent=(year.value?year.value+'년':'전체 연도')+' · '+(picked?picked+'월':'전체 월')+' · '+entries.length+'건';
 updateRegistration();
};
year.addEventListener('change',()=>{picked=0;limits.clear();rebuildMonths();render();});
allMonths.addEventListener('click',()=>{picked=0;limits.clear();render();});
months.addEventListener('click',e=>{const b=e.target.closest('button[data-month]');if(!b||b.disabled)return;picked=Number(b.dataset.month);limits.clear();render();});
const updateRegistration=()=>{
 const now=clock();
 for(const row of document.querySelectorAll('[data-registration-until]'))row.hidden=!(now>=Date.parse(row.dataset.registrationFrom)&&now<Date.parse(row.dataset.registrationUntil));
 for(const row of document.querySelectorAll('[data-organizer-until]'))row.hidden=!(now<Date.parse(row.dataset.organizerUntil));
 const empty=document.querySelector('[data-registration-empty]');
 if(empty)empty.hidden=[...document.querySelectorAll('#registration li[data-registration-until]')].some(row=>!row.hidden);
};
controls.hidden=false;rebuildMonths();render();
const window=document.defaultView;
window.addEventListener('pageshow',render);
window.addEventListener('hashchange',()=>{
 const hash=location.hash.slice(1);
 if(cards.some(c=>c.id===hash)&&!filtered(picked).some(c=>c.id===hash)){
  year.value='';picked=0;limits.clear();rebuildMonths();
 }
 render();
 document.getElementById(hash)?.scrollIntoView?.();
});

const make = (tag,text)=>{const el=document.createElement(tag);if(text)el.textContent=text;return el;};
function updatedCard(e){
 const article=make('article');article.id=e.id;
 Object.assign(article.dataset,{event:'',start:e.start,end:e.end});
 const format=d=>d.replaceAll('-','.');
 const dates=make('p');dates.className='date';
 const start=make('time',format(e.start));start.dateTime=e.start;dates.append(start);
 if(e.end!==e.start){const end=make('time',format(e.end));end.dateTime=e.end;dates.append(' ~ ',end);}
 const kind=make('p',e.type);kind.className='kind';
 const details=make('p',[e.organizer,e.venue].filter(Boolean).join(' · '));details.className='facts';
 const source=make('a','공식 안내');source.href=e.source;source.rel='noreferrer';source.className='source';
 article.append(dates,kind,make('h3',e.title),details,source);
 return article;
}
return rows=>{
 if(!rows.length)return;
 const base=cards.map(el=>({id:el.id, start:el.dataset.start,end:el.dataset.end,
  title:el.querySelector('h3')?.textContent??'',source:el.querySelector('a.source')?.href??'',el}));
 const merged=mergeCalendar(base,rows);
 if(merged.length===base.length && !merged.some(e=>e.automatic))return;
 const kept=new Set(merged.filter(e=>!e.automatic).map(e=>e.id));
 for(const entry of base){
  if(kept.has(entry.id))continue;
  entry.el.remove();
  for(const reg of document.querySelectorAll('#registration li')){
   if(reg.querySelector('a')?.getAttribute('href')==='#'+entry.id)reg.remove();
  }
 }
 cards.splice(0,cards.length,...merged.map(e=>e.automatic?updatedCard(e):e.el));
 setYears();rebuildMonths();render();
 const hash=location.hash.slice(1);
 if(hash&&merged.some(e=>e.automatic&&e.id===hash))document.getElementById(hash)?.scrollIntoView?.();
};
}
if(typeof document!=='undefined'&&document.querySelector('[data-calendar-controls]')){
 const update=mountCalendar(document);
 readPublicFeed('event').then(update);
}
