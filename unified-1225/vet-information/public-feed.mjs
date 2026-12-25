import {OPERATING_ORIGIN,PUBLISHABLE_KEY} from '../config.mjs';
const keyOk=/^[a-z0-9-]{1,100}$/;
const dayOk=/^20\d\d-\d\d-\d\d$/;
const publicQuery=kind=>kind==='event'
 ? 'kind=eq.event&order=sort_date.desc&limit=500'
 : 'kind=eq.'+kind+'&order=sort_date.desc&limit=150';
const publicColumns='record_key,title,source_name,source_url,display_date,end_date,event_type,venue,cancelled';
const sourceUrl=value=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}};
export async function readPublicFeed(kind,fetcher=fetch) {
 if(!['news','research','event'].includes(kind))return [];
 try{
  const res=await fetcher(OPERATING_ORIGIN+'/rest/v1/dp_vet_public_feed?select='+publicColumns+(kind==='research'?',summary_ko':'')+'&'+publicQuery(kind),{
   credentials:'omit',headers:{apikey:PUBLISHABLE_KEY},signal:AbortSignal.timeout(4500)});
  if(!res.ok)return [];
  const rows=await res.json();return Array.isArray(rows)?rows:[];
 }catch{return [];}
}
export function mergeCalendar(base,rows) {
 const out=new Map((Array.isArray(base)?base:[]).map(e=>[e.id,e]));
 for(const row of rows??[]){
  const {record_key:id,display_date:start,end_date:end,title,source_name:organizer,source_url,venue,event_type:type,cancelled}=row??{};
  const source=sourceUrl(source_url);
  if(!keyOk.test(id??'')||!dayOk.test(start??'')||!dayOk.test(end??'')||end<start||typeof title!=='string'||!title.trim()||!source)continue;
  if(cancelled){out.delete(id);continue;}
  const existing=out.get(id);
  if(existing && existing.source===source && existing.start===start && existing.end===end){
   // Existing official registration and organizer metadata remain authoritative.
   continue;
  }
  const already=[...out.values()].some(e=>e.id!==id&&(e.source===source||(e.title===title&&e.start===start)));
  if(!already)out.set(id,{id,start,end,title,organizer,source,venue:venue??'',type:type??'학술행사',credit:organizer,automatic:true});
 }
 return [...out.values()];
}
export async function loadPublicCalendar(signal,fetcher=fetch){
 const [base,updates]=await Promise.all([
   fetcher('/unified-1225/academic-calendar/events.json',{credentials:'omit',cache:'no-cache',signal}).then(r=>r.ok?r.json():[]).catch(()=>[]),
   readPublicFeed('event',fetcher)]);
 return mergeCalendar(base,updates);
}
export function feedArticles(rows) {
 return (rows??[]).filter(r=>r&&keyOk.test(r.record_key??'')&&typeof r.title==='string'&&sourceUrl(r.source_url))
   .map(r=>({title:r.title,source:r.source_name,date:String(r.display_date??'').replaceAll('-','.'),url:r.source_url,summaryKo:typeof r.summary_ko==='string'?r.summary_ko.trim():''}));
}
