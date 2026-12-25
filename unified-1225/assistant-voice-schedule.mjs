const DAY=86400000;
const days='일월화수목금토';
const spoken={한:1,두:2,세:3,네:4,다섯:5,여섯:6,일곱:7,여덟:8,아홉:9,열:10,열한:11,열두:12};
const pad=n=>String(n).padStart(2,'0');
export const kstDay=(now=new Date())=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
const iso=t=>new Date(t).toISOString().slice(0,10);
function verifiedDay(y,m,d){
 const t=Date.UTC(y,m-1,d);
 const x=iso(t);
 return x===y+'-'+pad(m)+'-'+pad(d)?x:'';
}
export function voiceSchedule(input,now=new Date()){
 const s=String(input??'').normalize('NFC').trim().replace(/\s+/g,' ');
 const today=kstDay(now),base=Date.parse(today+'T00:00:00Z'), year=Number(today.slice(0,4));
 const weekday=new Date(base).getUTCDay();
 const dateMatches=[...s.matchAll(/(?:\d{4}년\s*)?\d{1,2}월\s*\d{1,2}일|(?<!\d)\d{4}[-./]\d{1,2}[-./]\d{1,2}(?!\d)|(?<![가-힣])(오늘|내일|모레)(?=$|\s|[,.!?에이와과랑])|(?:(다음|이번)\s*주\s*)?([일월화수목금토])요일/g)];
 const exact=[...s.matchAll(/(?<![\d:])(오전\s*|오후\s*)?(\d{1,2}):(\d{2})(?![\d:])/g)];
 const clock=[...s.matchAll(/(?<![가-힣\d])(오전\s*|오후\s*)?(열\s*두|열\s*한|여덟|일곱|아홉|다섯|여섯|열|한|두|세|네|\d{1,2})\s*시(?:\s*(반|\d{1,2}\s*분))?(?=$|\s|[,.!?에이와과랑])/g)];
 const special=[...s.matchAll(/(?<![가-힣])(정오|자정)(?=$|\s|[,.!?에이와과랑])/g)];
 const cut=(a)=>[a.index,a.index+a[0].length+(s[a.index+a[0].length]==='에'?1:0)];
 const timeMatches=[...exact,...clock,...special];
 let date='',time='';
 if(dateMatches.length===1){
  const a=dateMatches[0];
  if(a[1])date=iso(base+DAY*({오늘:0,내일:1,모레:2}[a[1]]));
  else if(a[3]){
   const target=days.indexOf(a[3]);
   const monday=(weekday+6)%7;
   const day=(target+6)%7;
   const offset=a[2]==='다음'?7-monday+day:a[2]==='이번'?day-monday:((target-weekday+7)%7||7);
   date=iso(base+offset*DAY);
  }else{
   const groups=a[0].match(/\d+/g).map(Number);
   const [y,m,d]=groups.length===3?groups:[year,...groups];
   date=verifiedDay(y,m,d);
   if(date&&groups.length===2&&date<today)date='';
  }
 }
 if(timeMatches.length===1){
  const a=timeMatches[0];
  if(special.includes(a))time=a[1]==='정오'?'12:00':'00:00';
  else{
   const p=a[1]?.trim(),h=Number(a[2])||spoken[a[2].replace(/\s/g,'')]||(a[2]==='0'||a[2]==='00'?0:NaN);
   const minutes=a[3]==='반'?30:a[3]?Number(a[3].replace(/분|\s/g,'')):0;
   const hh=p&&h>=1&&h<=12?h%12+(p==='오후'?12:0):!p&&(h===0||h>12||exact.includes(a))?h:NaN;
   if(hh>=0&&hh<24&&minutes>=0&&minutes<60)time=pad(hh)+':'+pad(minutes);
  }
 }
 let title=s;
 if(dateMatches.length<=1&&timeMatches.length<=1)for(const [start,end] of [...dateMatches,...timeMatches].map(cut).sort((a,b)=>b[0]-a[0]))title=title.slice(0,start)+' '+title.slice(end);
 else title='';
 title=title.replace(/^[\s,.:\-]+|[\s,.:\-]+$/g,'').replace(/\s+/g,' ').replace(/\s+(?:일정\s*)?(?:등록|추가|저장)(?:해\s*줘(?:요)?|해\s*주세요)?[.!?]?$/u,'').trim();
 return {title:title.slice(0,120),date,time};
}
export function upcomingEvents(records,now=new Date()){
 const today=kstDay(now),limit=iso(Date.parse(today+'T00:00:00Z')+7*DAY);
 return records.filter(x=>x.kind==='EVENT'&&x.state==='ACTIVE'&&/^\d{4}-\d{2}-\d{2}$/.test(x.body?.date||'')&&x.body.date>=today&&x.body.date<=limit)
  .sort((a,b)=>(a.body.date+' '+(a.body.time||'')).localeCompare(b.body.date+' '+(b.body.time||''))).slice(0,5);
}
