import {el,button,link} from '../network-workspace/ui.mjs?v=20261124-workspace2';
export const externalRoles=['수의사','수련의','동물보건사·테크니션','진료보조·입원 케어','리셉션·원무','미용','기타'];
const fields=[['모집 직종','role'],['근무 지역','region'],['담당 업무','duties'],['모집 인원','headcount'],['근무 형태','employment'],['급여 사항','pay'],['복리후생','benefits'],['자격 요건','qualifications']];
const clean=(value,max=120)=>typeof value==='string'?value.trim().slice(0,max):'';
const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const localToday=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
const allowedHosts=new Set(['www.dorus.co.kr','dorus.co.kr']);
export function normalizeExternalCareers(input,today=localToday()){
 if(!Array.isArray(input))return [];
 const seen=new Set(), rows=[];
 for(const raw of input){
  if(raw?.displayApproved!==true)continue;
  const title=clean(raw.title),hospital=clean(raw.hospital),originName=clean(raw.originName),originId=clean(raw.originId);
  let url;try{url=new URL(raw.originUrl)}catch{continue}
  if(!title||!hospital||!originName||!originId||url.protocol!=='https:'||url.username||url.password||!allowedHosts.has(url.hostname)||url.port||!/^\/work\/employ_detail\.html$/.test(url.pathname)||url.searchParams.get('no')!==originId||!/^\d+$/.test(originId))continue;
  const source=new URL(url.origin+url.pathname);source.searchParams.set('no',originId);
  const id='dorus:'+originId;if(seen.has(id))continue;seen.add(id);
  const closes=clean(raw.closes,10);
  const state=raw.state==='CLOSED'||(validDate(closes)&&closes<today)?'CLOSED':raw.state==='OPEN'&&validDate(clean(raw.checked,10))&&raw.checked===today?'OPEN':'UNKNOWN';
  const data={id,title,hospital,originName,originUrl:source.href,state,closes:validDate(closes)?closes:''};
  for(const [,key] of fields)data[key]=key==='headcount'&&Number.isSafeInteger(raw[key])&&raw[key]>0?raw[key]+'명':clean(raw[key],360);
  if(!externalRoles.includes(data.role))data.role='기타';
  rows.push(data);
 }
 return rows;
}
export const externalDetailRows=post=>fields.map(([label,key])=>[label,post[key]||'미기재']);
export function filterExternalCareers(rows,{state='OPEN',role='',query=''}={}){
 const q=clean(query).normalize('NFC').toLocaleLowerCase('ko');
 return rows.filter(row=>(state==='ALL'||row.state===state)&&(!role||row.role===role)&&(!q||[row.title,row.hospital,row.region,row.role].join(' ').normalize('NFC').toLocaleLowerCase('ko').includes(q)));
}
const statuses={OPEN:'모집 중',CLOSED:'마감',UNKNOWN:'상태 확인 필요'};
export function renderExternalCareers(rows){
 const root=el('section',undefined,'nw-panel'),controls=el('div',undefined,'career-list-filters'),results=el('div');
 root.append(el('h2','외부 채용공고'),el('p','닥터펫에서 직접 접수하지 않습니다. 자세한 내용과 지원은 원문에서 확인하세요.','nw-muted'),controls,results);
 const makeSelect=(label,items)=>{const s=el('select',undefined,'career-filter-select');s.setAttribute('aria-label',label);for(const [value,title] of items){const o=el('option',title);o.value=value;s.append(o)}controls.append(s);return s};
 const state=makeSelect('모집 상태',[['OPEN','모집 중'],['CLOSED','마감'],['UNKNOWN','확인 필요'],['ALL','마감 포함']]);
 state.value='ALL';
 const role=makeSelect('모집 직종',[['','전체 직종'],...externalRoles.map(k=>[k,k])]);
 const search=el('input');search.type='search';search.placeholder='병원명·지역·직종 검색';search.setAttribute('aria-label','외부 공고 검색');controls.append(search);
 const paint=()=>{results.replaceChildren();const items=filterExternalCareers(rows,{state:state.value,role:role.value,query:search.value});
 if(!items.length)results.append(el('p','조건에 맞는 외부 공고가 없어요.','nw-muted'));
 for(const p of items){const card=el('details',undefined,'career-post-conditions'),summary=el('summary',p.title+' · '+p.hospital+' · '+statuses[p.state]);card.append(summary);
 const facts=el('dl');for(const [k,v] of externalDetailRows(p))facts.append(el('dt',k),el('dd',v));
 if(p.closes)facts.append(el('dt','지원 마감'),el('dd',p.closes));
 const source=link(p.originName+' 원문 보기',p.originUrl);source.target='_blank';source.rel='noopener noreferrer';card.append(facts,source);results.append(card);}
 };
 state.addEventListener('change',paint);role.addEventListener('change',paint);search.addEventListener('input',paint);paint();return root;
}
export function addExternalCareers(host,{rows=[]}={}){
 const verified=normalizeExternalCareers(rows);
 if(!verified.length)return null;
 const panel=renderExternalCareers(verified);host.append(panel);return panel;
}
