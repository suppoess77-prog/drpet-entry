import {loadPublicCalendar} from '../vet-information/public-feed.mjs?v=1';
// Read-only homepage spotlight. Reuse the signed-in board, not admin or anonymous access.
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const sharedAudience=['HOSPITAL','VET','ENTERPRISE'];
const timeFormat=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'numeric',minute:'2-digit'});
const dateFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',month:'2-digit',day:'2-digit'});
export function selectHomeEvent(posts,now=Date.now()){
 if(!Array.isArray(posts))return null;
 const eligible=[];
 for(const p of posts){
  const start=Date.parse(p?.startsAt||''),end=Date.parse(p?.endsAt||''),published=Date.parse(p?.publishedAt||'');
  if(p?.kind!=='EVENT'||p.status!=='PUBLISHED'||p.roomId!==null||p.featured===true||!UUID.test(p.id||'')||!Number.isFinite(published)||published>now||!Array.isArray(p.audience)||p.audience.includes('GROUP')||!sharedAudience.every(a=>p.audience.includes(a))||!Number.isFinite(start)||start<now||(p.endsAt&&(!Number.isFinite(end)||end<=now))||typeof p.body?.title!=='string'||!p.body.title.trim())continue;
  eligible.push({id:p.id,start,title:p.body.title.trim().slice(0,160),allDay:p.body.allDay===true,region:typeof p.body.region==='string'?p.body.region.trim().slice(0,80):''});
 }
 return eligible.sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id))[0]??null;
}
async function readHomeEventRows(read,{now=Date.now(),signal}={}){
 if(typeof read!=='function'||signal?.aborted)return null;
 const DAY=86400000;
 const from=new Date(now-1).toISOString(),to=new Date(now+365*DAY).toISOString();
 let cursor,rows=[];
 for(let page=0;page<12;page++){
  const result=await read('board_list',{kind:'EVENT',view:'ALL',from,to,...(cursor?{cursor}:{})},{signal});
  if(signal?.aborted||!Array.isArray(result?.posts))return null;
  rows.push(...result.posts);
  if(!result.nextCursor)return rows;
  if(!UUID.test(result.nextCursor)||result.nextCursor===cursor)return null;
  cursor=result.nextCursor;
 }
 return null;
}
export async function nextHomeEvent(read,{now=Date.now(),signal}={}){
 return selectHomeEvent(await readHomeEventRows(read,{now,signal}),now);
}
export function selectHomeEnterpriseEvents(posts,now=Date.now()){
 const seen=new Set(),items=[];
 for(const row of posts??[]){
  if(!UUID.test(row?.enterpriseId??'')||seen.has(row.id))continue;
  const item=selectHomeEvent([row],now);
  if(!item)continue;
  seen.add(item.id);items.push(item);
 }
 return items.sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id)).slice(0,3);
}
export async function homeCalendarHighlights(read,{now=Date.now(),signal}={}){
 const rows=await readHomeEventRows(read,{now,signal})??[];
 return {event:selectHomeEvent(rows.filter(row=>!UUID.test(row?.enterpriseId??'')),now),enterprise:selectHomeEnterpriseEvents(rows,now)};
}
export function showHomeEnterpriseEvents(card,events){
 if(!card)return;
 card.querySelector('[data-dr-enterprise-events]')?.remove();
 if(!Array.isArray(events)||!events.length)return;
 const d=card.ownerDocument,section=d.createElement('section'),heading=d.createElement('h3');
 section.dataset.drEnterpriseEvents='';heading.textContent='기업 행사·지원';section.append(heading);
 for(const event of events){
  const a=d.createElement('a'),time=d.createElement('time'),title=d.createElement('strong');
  a.className='dr-home-calendar-event';a.href='/unified-1225/events/?postId='+encodeURIComponent(event.id);
  time.dateTime=new Date(event.start).toISOString();
  const parts=Object.fromEntries(dateFormat.formatToParts(event.start).map(p=>[p.type,p.value]));
  time.textContent=Number(parts.month)+'월 '+Number(parts.day)+'일';
  title.textContent=event.title;a.append(time,title);section.append(a);
 }
 card.querySelector('.dr-home-calendar-actions')?.before(section);
}
export function homeCalendarMarkup(){return '<aside class="dr-home-calendar" data-dr-home-calendar aria-label="학술·공동행사 캘린더"><header class="dr-home-calendar-heading"><div class="dr-home-calendar-topline"><span class="dr-home-calendar-kicker">닥터펫 공식 일정</span><a href="/unified-1225/academic-calendar/#upcoming" aria-label="예정 행사 더 보기">더 보기</a></div><h2 class="dr-home-calendar-label">학술·공동행사 캘린더</h2></header><a class="dr-home-calendar-event" href="/unified-1225/academic-calendar/#upcoming" data-dr-event-detail hidden><time data-dr-event-date></time><strong data-dr-event-title></strong></a><p class="dr-home-calendar-caption" data-dr-event-meta>학회·연수교육·세미나를 날짜별로 확인하세요.</p><a class="dr-home-calendar-event dr-home-calendar-public" href="/unified-1225/academic-calendar/#upcoming" data-dr-public-event hidden><time></time><strong></strong></a><a class="dr-home-calendar-event dr-home-calendar-public" href="/unified-1225/academic-calendar/#upcoming" data-dr-public-event hidden><time></time><strong></strong></a><a class="dr-home-calendar-event dr-home-calendar-public" href="/unified-1225/academic-calendar/#upcoming" data-dr-public-event hidden><time></time><strong></strong></a><a class="dr-home-calendar-event dr-home-calendar-public" href="/unified-1225/academic-calendar/#upcoming" data-dr-public-event hidden><time></time><strong></strong></a><div class="dr-home-calendar-actions"><a class="dr-home-calendar-more" href="/unified-1225/academic-calendar/">전체 일정</a><a class="dr-home-calendar-more dr-home-calendar-register" href="/unified-1225/academic-calendar/#registration">접수 중인 행사</a></div></aside>';}
export function showHomeCalendar(card,event){
 if(!card)return;
 const link=card.querySelector('[data-dr-event-detail]');
 const meta=card.querySelector('[data-dr-event-meta]');
 const day=card.querySelector('[data-dr-event-date]');
 const title=card.querySelector('[data-dr-event-title]');
 if(!event){
  link.hidden=true;
  link.removeAttribute('href');
  day.removeAttribute('datetime');
  day.textContent='';
  title.textContent='';
  meta.textContent='학회·연수교육·세미나를 날짜별로 확인하세요.';
  renderPublicCalendarSpotlight(card);
  return;
 }
 const parts=Object.fromEntries(dateFormat.formatToParts(event.start).map(p=>[p.type,p.value]));
 day.dateTime=new Date(event.start).toISOString();day.textContent=Number(parts.month)+'월 '+Number(parts.day)+'일';
 title.textContent=event.title;
 link.setAttribute('href','/unified-1225/events/?postId='+encodeURIComponent(event.id));
 meta.textContent=[event.allDay?'종일':timeFormat.format(event.start),event.region].filter(Boolean).join(' · ');
 link.hidden=false;
 renderPublicCalendarSpotlight(card);
}

const calendarDays=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'});
const cachedPublicRows=new WeakMap();
export function publicCalendarEvents(rows,date=new Date(),memberDay=''){
 if(!Array.isArray(rows))return [];
 const today=calendarDays.format(date);
 const seen=new Set(memberDay?[memberDay]:[]),list=[];
 for(const e of rows.filter(e=>typeof e?.id==='string'&&/^[a-z0-9-]{1,100}$/.test(e.id)&&typeof e.start==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(e.start)&&e.start>today&&e.datePrecision!=='month'&&typeof e.title==='string'&&e.title.trim()).sort((a,b)=>a.start.localeCompare(b.start)||a.id.localeCompare(b.id))){
  if(seen.has(e.start))continue;
  seen.add(e.start);list.push(e);
  if(list.length===(memberDay?3:4))break;
 }
 return list;
}
export function publicCalendarSpotlight(rows,date=new Date()){return publicCalendarEvents(rows,date)[0]??null;}
function renderPublicCalendarSpotlight(card){
 const cached=cachedPublicRows.get(card);
 if(!cached)return;
 const member=card.querySelector('[data-dr-event-detail]:not([hidden])');
 const dt=member?.querySelector('time')?.dateTime;
 const memberDate=dt?new Date(dt):null;
 const day=memberDate&&Number.isFinite(+memberDate)?calendarDays.format(memberDate):'';
 const list=publicCalendarEvents(cached,new Date(),day);
 [...card.querySelectorAll('[data-dr-public-event]')].forEach((a,i)=>{
  const e=list[i];if(!e){a.hidden=true;a.removeAttribute('href');return;}
  const [,m,d]=e.start.split('-');
  const time=a.querySelector('time');time.dateTime=e.start;time.textContent=Number(m)+'월 '+Number(d)+'일';
  a.querySelector('strong').textContent=e.title;
  a.href='/unified-1225/academic-calendar/#'+e.id;
  a.hidden=false;
 });
}
export async function mountPublicCalendarSpotlight(card){
 if(!card?.querySelector('[data-dr-public-event]'))return;
 try{
  const rows=await loadPublicCalendar();
  if(!card.isConnected||!Array.isArray(rows))return;
  cachedPublicRows.set(card,rows);
  renderPublicCalendarSpotlight(card);
 }catch{/* The schedule and signup links still work if the public feed is unavailable. */}
}
