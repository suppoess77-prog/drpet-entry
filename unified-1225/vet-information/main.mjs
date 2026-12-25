import {readArchive} from './archive-2026.mjs?v=20261220';
import {mountLoadedControls} from './loaded-controls.mjs?v=20261220-research-controls';
import {curatedData} from '../operating-rooms/reused/vet-hub-curated-data.mjs';
import {checkedEntries} from './dec14-snapshot.mjs';
import {readPublicFeed,feedArticles,loadPublicCalendar} from './public-feed.mjs?v=2';
export const dateKey = (value) => { const m=String(value??"").match(/(20\d{2})[.-](\d{1,2})(?:[.-](\d{1,2}))?/); return m ? Number(m[1])*10000+Number(m[2])*100+Number(m[3]??0) : 0; };
export function checkedContent(key, max=Infinity, live=[]){
  const unique=new Map();
  for(const entry of [...live, ...(checkedEntries[key]??[]), ...(curatedData[key]??[])]){
    let u;try{u=new URL(entry.url);}catch{continue;}
    if(u.protocol!=='https:'||u.username||u.password||typeof entry.title!=='string'||!entry.title.trim())continue;
    u.hash='';const previous=unique.get(u.href);if(!previous)unique.set(u.href,entry);else if(key==='research'&&!previous.summaryKo&&entry.summaryKo)unique.set(u.href,{...previous,summaryKo:entry.summaryKo});
  }
  return [...unique.values()].sort((a,b)=>dateKey(b.date)-dateKey(a.date)).slice(0,max);
}
export const koreaDate = (now = new Date()) => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(now);
export function publishedEvents(items, today) {
  return (Array.isArray(items) ? items : []).filter(e => e && e.datePrecision !== 'month' &&
    typeof e.title === 'string' && /^[a-z0-9-]+$/.test(e.id) &&
    /^\d{4}-\d{2}-\d{2}$/.test(e.start) && /^\d{4}-\d{2}-\d{2}$/.test(e.end) && e.end >= today)
    .sort((a,b)=>a.start.localeCompare(b.start)||a.id.localeCompare(b.id))
    .slice(0,3).map(e=>({title:e.title,source:e.organizer,date:e.start===e.end?e.start:e.start+' ~ '+e.end,url:'/unified-1225/academic-calendar/#'+e.id}));
}
function draw(key, items) {
  const section=document.querySelector('#'+key), container=section.querySelector('[data-content]');
  container.replaceChildren();
  for(const item of items){
    let url;try{url=new URL(item.url,location.href);}catch{continue;}
    if(url.protocol!=='https:'||url.username||url.password||typeof item.title!=='string'||!item.title.trim())continue;
    const row=document.createElement('li'),title=document.createElement('a'),meta=document.createElement('p');
    title.textContent=item.title;title.href=url.href;title.rel='noreferrer';
    meta.textContent=[item.date,item.source].filter(Boolean).join(' · ');
    row.append(title);
    if(key==='research'&&typeof item.summaryKo==='string'&&item.summaryKo.trim()){
      const summary=document.createElement('p');summary.className='paper-summary';summary.textContent=item.summaryKo;row.append(summary);
    }
    row.append(meta);container.append(row);
  }
  section.querySelector('[data-empty]').hidden=container.children.length>0;
}
if (typeof document !== 'undefined') {
  for(const key of ['news','research']){
    const section=document.getElementById(key);
    if(!section)continue;
    const max=section.hasAttribute('data-full')?Infinity:3;
    const pagination=Number.isFinite(max)?null:mountLoadedControls(document,section,section.querySelector('[data-content]'),rows=>draw(key,rows),15,section.hasAttribute('data-no-date-filters')?{showYear:false,showMonth:false}:undefined);
    const redraw=items=>pagination?pagination(items):draw(key,items);
    redraw(checkedContent(key,max));
    let live=[],historical=[];const refresh=()=>redraw(checkedContent(key,max,[...checkedContent(key,Infinity,live),...historical]));
    readPublicFeed(key).then(rows=>{if(rows.length){live=feedArticles(rows);refresh();}});
    if(key==='research'&&section.hasAttribute('data-no-date-filters'))readArchive('research').then(rows=>{if(rows.length){historical=rows;refresh();}});
  }
  if(document.getElementById('academic'))loadPublicCalendar()
    .then(items=>draw('academic',publishedEvents(items,koreaDate())),()=>draw('academic',[]));
}
