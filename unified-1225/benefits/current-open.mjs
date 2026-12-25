import {loadRecent} from './notice-recency.mjs?v=20261203-upcoming';
export function kstDate(date=new Date()) {
 const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
 const d=Object.fromEntries(p.map(x=>[x.type,x.value]));
 return d.year+'-'+d.month+'-'+d.day;
}
const plainDate=r=>/^\d{4}-\d{2}-\d{2}$/.test(r.from)&&/^\d{4}-\d{2}-\d{2}$/.test(r.through)&&r.from<=r.through;
const boundary=(d,t)=>Date.parse(d+'T'+t+':00+09:00')/1000;
const when=now=>now instanceof Date?Math.floor(now.getTime()/1000):null;
export function listCurrent(rows,day,now) {
 const sec=when(now);
 return rows.filter(r=>plainDate(r)&&r.from<=day&&day<=r.through
  &&(sec===null||!r.startTime||sec>=boundary(r.from,r.startTime))
  &&(sec===null||!r.endTime||sec<=boundary(r.through,r.endTime)))
  .sort((a,b)=>String(b.posted||b.from).localeCompare(String(a.posted||a.from))||a.through.localeCompare(b.through));
}
export function listUpcoming(rows,day,now) {
 const sec=when(now);
 return rows.filter(r=>plainDate(r)&&(r.from>day||(sec!==null&&r.from===day&&r.startTime&&sec<boundary(r.from,r.startTime))))
  .sort((a,b)=>a.from.localeCompare(b.from)||(a.startTime||'').localeCompare(b.startTime||'')||a.through.localeCompare(b.through));
}
function addRows(rows,out,count,empty){
 const cards=[];
 for(const row of rows){
  let url;try{url=new URL(row.url)}catch{continue}
  if(url.protocol!=='https:')continue;
  const card=document.createElement('article');card.className='dp-current-card';
  const region=document.createElement('span');region.textContent=row.region+(row.audience?' · '+row.audience:'');
  const heading=document.createElement('h4');heading.textContent=row.title;
  const dates=document.createElement('strong');dates.textContent=row.from+(row.startTime?' '+row.startTime:'')+' ~ '+row.through+(row.endTime?' '+row.endTime:'');
  const note=document.createElement('p');note.textContent=row.note;
  const link=document.createElement('a');link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';link.textContent='공식 공고 보기 ↗';
  card.append(region,heading,dates,note,link);cards.push(card);
 }
 count.textContent=cards.length+'건';
 if(cards.length)out.append(...cards);
 else {const p=document.createElement('p');p.textContent=empty;out.append(p);}
}
async function show(){
 const out=document.querySelector('#current-open-list');if(!out)return;
 const archive=document.querySelector('#benefit-archive');
 function revealArchive(){if(['#benefit-search','#results-heading','#notice-list'].includes(location.hash))archive.open=true;}
 window.addEventListener('hashchange',revealArchive);revealArchive();
 document.querySelectorAll('[data-dp-quick]').forEach(b=>b.addEventListener('click',()=>{archive.open=true;},{capture:true}));
 const message=document.querySelector('#current-open-status');
 try{
  const data=await loadRecent(),now=new Date(),day=kstDate(now);
  const active=listCurrent(data,day,now),upcoming=listUpcoming(data,day,now);
  addRows(active,out,document.querySelector('#current-open-count'),'현재 표시할 확인 공고가 없어요.');
  addRows(upcoming,document.querySelector('#upcoming-list'),document.querySelector('#upcoming-count'),'아직 표시할 접수 예정 공고가 없어요.');
  message.textContent=day+' 한국 시간 · 공식 공고에 적힌 접수기간 기준';
 }catch{message.textContent='공고를 불러오지 못했어요. 아래 전체 자료 검색 또는 공식 포털을 이용해 주세요.'}
}
if(typeof document!=='undefined')void show();
