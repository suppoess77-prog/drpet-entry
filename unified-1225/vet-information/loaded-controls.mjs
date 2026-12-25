export function publicationMonth(value){
 const m=String(value??'').match(/^\s*(20\d{2})[.\-/](\d{1,2})(?:[.\-/](\d{1,2}))?(?:\s|$|T)/);
 if(!m)return null;
 const month=Number(m[2]),day=m[3]?Number(m[3]):undefined;
 if(month<1||month>12||(day!==undefined&&(day<1||day>new Date(Date.UTC(Number(m[1]),month,0)).getUTCDate())))return null;
 return m[1]+'-'+String(month).padStart(2,'0');
}
export function datedRows(rows,year,month){
 return rows.filter(item=>{if(!year&&!month)return true;const k=publicationMonth(item.date);return !!k&&(!year||k.slice(0,4)===year)&&(!month||k.slice(5,7)===month);});
}
export function coverageOptions(rows,year=''){
 const periods=[...new Set(rows.map(r=>publicationMonth(r.date)).filter(Boolean))].sort();
 const years=[...new Set(periods.map(x=>x.slice(0,4)))].reverse();
 const months=[...new Set(periods.filter(x=>!year||x.startsWith(year+'-')).map(x=>x.slice(5)))].sort();
 return {periods,years,months};
}
export function mountLoadedControls(doc,host,container,render,pageSize=15,{showYear=true,showMonth=true}={}){
 const top=doc.createElement('div'),tail=doc.createElement('div'),year=doc.createElement('select'),month=doc.createElement('select'),next=doc.createElement('button'),status=doc.createElement('p'),coverage=doc.createElement('p');
 top.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:.7rem;margin-block:.75rem';tail.style.cssText=top.style.cssText;
 coverage.style.cssText='font-size:.94rem;line-height:1.65;margin:.65rem 0;color:inherit';
 for(const control of [year,month,next]) control.style.cssText='font:inherit;color:inherit;min-height:44px;max-width:100%;padding:.35rem .65rem;border:1px solid #aab9ca;border-radius:.55rem;background:transparent';
 status.style.margin='0';
 function field(label,select){const l=doc.createElement('label');l.append(label+' ',select);return l;}
 const yearField=field('연도',year),monthField=field('월',month);if(showYear)top.append(yearField);if(showMonth)top.append(monthField);next.type='button';next.textContent='더 보기';status.setAttribute('aria-live','polite');tail.append(next,status);
 host.insertBefore(coverage,container);host.insertBefore(top,container);container.after(tail);
 let rows=[],limit=pageSize;
 function choices(el,keys,label,view=x=>x){
  const previous=el.value;el.replaceChildren();
  for(const [value,text] of [['',label],...keys.map(x=>[x,view(x)])]){const o=doc.createElement('option');o.value=value;o.textContent=text;el.append(o);}
  if(keys.includes(previous))el.value=previous;
 }
 function update(){
  const {years,periods}=coverageOptions(rows);
  choices(year,years,'전체 연도',x=>x+'년');
  yearField.hidden=!showYear||years.length<2;
  if(yearField.hidden)year.value='';
  const {months}=coverageOptions(rows,year.value);
  choices(month,months,'전체 월',x=>Number(x)+'월');
  monthField.hidden=!showMonth||months.length<2;
  if(monthField.hidden)month.value='';
  top.hidden=yearField.hidden&&monthField.hidden;
  top.style.display=top.hidden?'none':'flex';
  const period=x=>x.slice(0,4)+'년 '+Number(x.slice(5))+'월';
  const first=periods.at(0),last=periods.at(-1);
  coverage.textContent=first?'닥터펫에서 볼 수 있는 자료: '+(first===last?period(first):period(first)+' ~ '+period(last))+' · '+rows.length+'건':rows.length?'닥터펫에서 볼 수 있는 자료: '+rows.length+'건 · 날짜 미확인':'현재 닥터펫에서 볼 수 있는 자료가 없습니다.';

  const matches=datedRows(rows,year.value,month.value);render(matches.slice(0,limit));next.hidden=matches.length<=limit;
  status.textContent=matches.length>limit||limit>pageSize?'표시 '+Math.min(limit,matches.length)+' / '+matches.length+'건':''; status.hidden=!status.textContent;tail.style.display=next.hidden&&status.hidden?'none':'flex';
 }
 year.addEventListener('change',()=>{month.value='';limit=pageSize;update();});
 month.addEventListener('change',()=>{limit=pageSize;update();});
 next.addEventListener('click',()=>{limit+=pageSize;update();});
 return (nextRows,reset=false)=>{rows=nextRows;if(reset){year.value='';month.value='';limit=pageSize;}update();};
}
