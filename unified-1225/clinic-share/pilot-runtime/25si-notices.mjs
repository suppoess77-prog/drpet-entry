import {TWENTY_FIVE_NEWS,twentyFiveNews} from './25si-welcome.mjs?v=20261202';
const prefix='DP25-NOTICES:1\n';
export const MAX_CLINIC_NOTICES=20;
export function readClinicNotices(value){
 const text=value.trim();
 if(!text||twentyFiveNews(text)===TWENTY_FIVE_NEWS)return [];
 if(text.startsWith(prefix)){
  try{
   const rows=JSON.parse(text.slice(prefix.length));
   if(Array.isArray(rows)&&rows.length<=MAX_CLINIC_NOTICES&&new Set(rows.map(x=>x?.id)).size===rows.length&&rows.every(x=>x&&typeof x.id==='string'&&/^[a-z0-9-]{1,64}$/.test(x.id)&&typeof x.title==='string'&&x.title.trim()&&typeof x.body==='string'&&x.body.trim()&&Number.isSafeInteger(x.created)&&x.created>=0&&x.created<=8640000000000000))return [...rows].sort((a,b)=>b.created-a.created);
  }catch{}
 }
 return [{id:'legacy',title:'병원 안내',body:value,created:0}];
}
export function writeClinicNotices(rows){
 if(!rows.length)return '';
 const text=prefix+JSON.stringify(rows.map(({id,title,body,created})=>({id,title,body,created})));
 return text.length<=4000&&rows.length<=MAX_CLINIC_NOTICES?text:null;
}
