const publicArchives={
 dailyvet:{file:'dailyvet-2026.json',host:'www.dailyvet.co.kr',path:/^\/news\/(?:[a-z\d_-]+\/)*\d+$/i},
 research:{file:'pubmed-2026.json',host:'pubmed.ncbi.nlm.nih.gov',path:/^\/\d+\/$/}
};
export function checkArchive(key,items){
 const rules=publicArchives[key];if(!rules||!Array.isArray(items))return [];
 const out=new Map();
 for(const item of items){
  if(!item||typeof item.title!=='string'||!item.title.trim()||item.title.length>480||typeof item.date!=='string')continue;
  const m=item.date.match(/^2026\.(\d\d)(?:\.(\d\d))?$/);if(!m||Number(m[1])<1||Number(m[1])>12)continue;
  if(m[2]&&(Number(m[2])<1||Number(m[2])>new Date(Date.UTC(2026,Number(m[1]),0)).getUTCDate()))continue;
  let u;try{u=new URL(item.url);}catch{continue;}
  if(u.origin!=='https://'+rules.host||u.username||u.password||!rules.path.test(u.pathname)||u.search||u.hash)continue;
  if(!out.has(u.href))out.set(u.href,{title:item.title,date:item.date,url:u.href,source:key==='research'?'PubMed 원문 제목':'데일리벳'});
 }
 return [...out.values()];
}
const pending=new Map();
export function readArchive(key,fetcher=fetch){
 const rules=publicArchives[key];if(!rules)return Promise.resolve([]);
 if(!pending.has(key))pending.set(key,(async()=>{
  try{const response=await fetcher(new URL('./archives/'+rules.file,import.meta.url),{credentials:'omit',signal:AbortSignal.timeout(6000)});
   return response.ok?checkArchive(key,await response.json()):[];
  }catch{return [];}
 })());
 return pending.get(key);
}
