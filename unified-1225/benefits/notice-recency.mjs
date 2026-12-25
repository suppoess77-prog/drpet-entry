const date=value=>/^\d{4}-\d{2}-\d{2}/.test(String(value||''))?String(value).slice(0,10):'';
export function compareRecency(a,b){
 return (date(b.sourceUpdatedAt)||date(b.startDate)).localeCompare(date(a.sourceUpdatedAt)||date(a.startDate));
}
function sourceKey(input){
 const u=new URL(input);
 if(u.searchParams.has('pblancId'))return 'bizinfo:'+u.searchParams.get('pblancId');
 return u.hostname.replace(/^www\./,'')+u.pathname+u.search;
}
export function mergeRecent(base,recent,safeUrl){
 const byLink=new Map(base.map(row=>[sourceKey(row.sourceUrl),row]));
 const byId=new Map(base.map(row=>[row.id,row]));
 for(const r of recent){
  const url=safeUrl(r?.url);
  if(!url||!r?.title||!r?.id||!date(r.posted)||!date(r.from)||!date(r.through)||r.from>r.through)continue;
  const id='recent:'+r.id,key=sourceKey(url),old=byId.get(id)??byLink.get(key);
  const newer={id,sourceUrl:url,title:r.title,agency:r.agency,sourceName:r.agency,region:r.region,province:r.province,district:r.district,
   categories:r.categories||[],target:r.note,period:r.from+' ~ '+r.through,startDate:r.from,endDate:r.through,
   sourceUpdatedAt:r.posted,checkedAt:'2026-12-03',verificationLevel:r.level||'detail',detailVerified:r.level!=='list',recordType:'notice',
   statusKind:'window',statusBasis:'공식 공고에 적힌 접수기간 기준입니다. 현재 접수 여부는 원문에서 확인해 주세요.'};
  const row=old?{...newer,...old,sourceUpdatedAt:r.posted,startDate:r.from,endDate:r.through,period:newer.period,checkedAt:newer.checkedAt}:newer;
  byId.set(row.id,row);byLink.set(key,row);
 }
 return [...byId.values()].sort(compareRecency);
}
export async function loadRecent(){
 const batches=await Promise.all(['open','upcoming'].map(async status=>{
  const r=await fetch('/api/benefits?limit=100&status='+status,{cache:'no-store'});
  if(!r.ok)throw Error('RECENT_NOT_AVAILABLE');
  const result=await r.json();if(!Array.isArray(result.items))throw Error('BAD_RESPONSE');
  return result.items;
 }));
 return batches.flat();
}
