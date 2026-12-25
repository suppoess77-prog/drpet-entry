import {REGISTERED_CLINIC_MAPS} from '../clinic-map-registry-20261123.mjs';
import {sharedPublishedClinicHref,generatedClinicListings} from '../clinic-public-navigation.mjs?v=20261217-clinic-discovery';
import {readDirectoryShareProof} from '../clinic-share/clinic-link.mjs?v=20261217-clinic-discovery';
const compact=value=>typeof value==='string'?value.normalize('NFC').toLocaleLowerCase('ko-KR').replace(/[\s.]+/gu,''):'';
const street=value=>compact(typeof value==='string'?value.split(/[,（(]/u,1)[0]:'');
const identity=(region,name,address)=>[region,compact(name),street(address)].join('~');
export function createDirectoryClinicMatcher(registry=REGISTERED_CLINIC_MAPS){
 const ids=new Map();
 for(const [id,item] of Object.entries(registry)){
  if(!/^[0-9]{18}$/.test(id)||!item?.[0]||!street(item?.[1]))continue;
  const key=identity(id.slice(0,7),item[0],item[1]);
  ids.set(key,ids.has(key)?null:id);
 }
 return row=>/^[0-9]{7}$/.test(row?.region_code||'')&&row.hospital_name&&street(row.road_address||row.lot_address)?
  ids.get(identity(row.region_code,row.hospital_name,row.road_address||row.lot_address))??null:null;
}
const match=createDirectoryClinicMatcher({...REGISTERED_CLINIC_MAPS,...Object.fromEntries(Object.entries(generatedClinicListings).map(([id,v])=>[id,[v.name,v.address]]))});
export async function attachPublishedHomepageLinks(rows,articles,{active=()=>true,lookup=readDirectoryShareProof,resolve=match}={}){
 const jobs=rows.flatMap((row,i)=>{const id=resolve(row);return id&&articles[i]?[{id,article:articles[i]}]:[];});
 await Promise.all(Array.from({length:Math.min(4,jobs.length)},async()=>{
  while(jobs.length&&active()){
   const {id,article}=jobs.shift();let result;try{result=await lookup(id);}catch{}
   if(!active()||!article.isConnected||result?.managementId!==id||result.publiclyAvailable!==true)continue;
   let href;try{href=new URL(result.url);}catch{continue;}
   const official=sharedPublishedClinicHref(id);
   const aliasOk=Boolean(official&&href.href===new URL(official).href);
   const legacyOk=href.origin==='https://doctorpet-hospital-directory.suppoess77.chatgpt.site'&&href.pathname==='/unified-1225/public-clinic/'&&href.search==='?clinic='+id&&!href.hash;
   if(!official||(!aliasOk&&!legacyOk))continue;
   const link=article.ownerDocument.createElement('a');link.className='map-link';link.href=new URL(official).href;
   link.textContent='홈페이지 보기';link.setAttribute('aria-label',article.querySelector('h2').textContent+' 홈페이지 보기');
   article.lastElementChild?.append(link);
  }
 }));
}
