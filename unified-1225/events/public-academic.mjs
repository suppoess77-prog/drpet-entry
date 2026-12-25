import {loadPublicCalendar} from '../vet-information/public-feed.mjs?v=1';
const date=/^\d{4}-\d{2}-\d{2}$/;
const id=/^[a-z0-9-]{1,100}$/;
export function academicRows(input){
 if(!Array.isArray(input))return [];
 const out=new Map();
 for(const e of input){
  if(!id.test(e?.id??'')||!date.test(e.start??'')||!date.test(e.end??'')||e.start>e.end||typeof e.title!=='string'||!e.title.trim()||out.has(e.id))continue;
  if(e.datePrecision==='month')continue;
  out.set(e.id,{id:e.id,start:e.start,end:e.end,title:e.title.trim(),type:String(e.type??''),organizer:String(e.organizer??'')});
 }
 return [...out.values()];
}
export function academicOnDay(rows,day,category='',search=''){
 if(category||!date.test(day)||!Array.isArray(rows))return [];
 const q=search.trim().toLowerCase();
 return rows.filter(e=>e.start<=day&&day<=e.end&&(!q||[e.title,e.organizer,e.type].some(v=>v.toLowerCase().includes(q))));
}
export async function loadPublicAcademic(signal){
 try{
  return academicRows(await loadPublicCalendar(signal));
 }catch{return [];}
}
