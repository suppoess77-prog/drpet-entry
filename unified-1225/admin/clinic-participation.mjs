const labels={activity:'참여 이력',access:'기회 우선',draw:'추첨',sample:'샘플',demo:'현장 데모',meeting:'미팅',visit:'방문 상담'};
const formatDate=(iso)=>iso?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric'}).format(new Date(iso)):'–';
export function mountClinicParticipation({host,fetchData,isCurrent}){
 const d=host.ownerDocument,el=(tag,text)=>{const n=d.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const box=el('section'),form=el('form'),metrics=el('div'),recommendations=el('div'),notice=el('p');
 const campaign=el('select'),kind=el('select'),seats=el('input'),submit=el('button','배정 추천 보기'),title=el('h3','병원별 참여 분석');
 box.className='clinic-participation';box.setAttribute('aria-labelledby','clinic-participation-title');title.id='clinic-participation-title';
 const css=el('link');css.rel='stylesheet';css.href='/unified-1225/admin/clinic-participation.css?v=1';box.append(css,title,
  el('p','최근 30일 세미나에서 병원 정보 제공에 동의한 참여 기록을 집계합니다. 사이트 방문, 출석·룰렛 점수는 집계하지 않습니다.'));
 const opt=(value,text)=>{const o=el('option',text);o.value=value;return o;};
 campaign.append(opt('','회차 선택'));campaign.required=true;
 for(const k of ['sample','demo','meeting','visit'])kind.append(opt(k,labels[k]));kind.value='demo';
 seats.type='number';seats.min='1';seats.max='500';seats.required=true;seats.value='30';submit.type='submit';
 for(const [caption,field] of [['세미나 회차',campaign],['혜택 유형',kind],['배정할 수량',seats]]){const l=el('label',caption);l.append(field);form.append(l);}
 form.append(submit);notice.setAttribute('role','status');box.append(notice,metrics,el('h3','한정 혜택 배정 추천'),
 el('p','해당 회차에 이 혜택을 실제로 요청했고 아직 처리 중인 병원만 후보입니다. 추천은 예약·배정·알림을 실행하지 않습니다.'),form,recommendations);
 host.append(box);let generation=0,disposed=false;
 const current=()=>!disposed&&isCurrent();
 const scoreInfo=el('details');scoreInfo.append(el('summary','추천 기준 보기'),el('p','기본 배분은 참여 이력 60%, 기회 우선 30%, 추첨 10%입니다. 기회 우선은 최근 30일 다른 회차 참여가 없거나 같은 혜택의 기업 처리 완료 기록이 없는 병원부터입니다. 참여 이력 점수는 다른 회차 수료·리포트 제출·수료율로 정하고, 후보 부족분은 이력 순으로 채웁니다. 추첨 순서는 같은 회차·혜택에서 고정됩니다.'));
 form.after(scoreInfo);
 function table(headers,entries){
  const wrap=el('div');wrap.className='clinic-participation-table';const t=el('table'),head=el('thead'),tr=el('tr'),body=el('tbody');
  for(const h of headers){const th=el('th',h);th.scope='col';tr.append(th);}head.append(tr);t.append(head,body);
  for(const entry of entries){const r=el('tr');entry.forEach((v,i)=>{const c=el(i===0?'th':'td',String(v));if(i===0)c.scope='row';r.append(c);});body.append(r);}
  wrap.append(t);return wrap;
 }
 function renderSummary(x){
  metrics.replaceChildren(el('p',formatDate(x.start)+'~'+formatDate(x.end)+' · 참여 병원 '+x.hospitals.length+'곳'));
  if(!x.hospitals.length){metrics.append(el('p','최근 30일에 집계할 병원 참여 기록이 없어요.'));return;}
  metrics.append(table(['병원','활동일','신청','열람','리포트','수료','후속 요청','최근 활동'],x.hospitals.map(h=>[h.hospital,h.days,h.joins,h.opened,h.submitted,h.completed,h.followups,formatDate(h.lastActive)])));
 }
 function renderRecommendations(x){
  const q=x.quotas;
  recommendations.replaceChildren(el('p','대상 '+x.eligible+'곳 · 추천 '+x.recommended.length+'곳 · 대기 '+x.waitlist.length+'곳'),
   el('p','기본 배정: 참여 이력 '+q.activity+' · 기회 우선 '+q.access+' · 추첨 '+q.draw));
  if(!x.eligible){recommendations.append(el('p','선택한 회차와 혜택에 해당하는 미처리 요청이 없어요.'));return;}
  if(x.recommended.length)recommendations.append(table(['병원','추천 경로','점수','이전 수료','이전 리포트','같은 혜택 처리 완료'],x.recommended.map(h=>[h.hospital,labels[h.lane],h.score,h.previousCompleted,h.previousSubmitted,formatDate(h.recentHandled)])));
  if(x.waitlist.length){const more=el('details');more.append(el('summary','대기 후보 '+x.waitlist.length+'곳'),table(['병원','대기 순번','점수'],x.waitlist.map((h,i)=>[h.hospital,i+1,h.score])));recommendations.append(more);}
 }
 function reset(){recommendations.replaceChildren();}
 for(const field of [campaign,kind,seats])field.addEventListener('input',()=>{generation++;reset();notice.textContent='';submit.disabled=false;});
 async function load(params){
  const seq=++generation;
  submit.disabled=true;notice.textContent='병원 참여 기록을 불러오는 중이에요.';
  try{
   const x=await fetchData(params);
   if(!current()||seq!==generation)return;
   const prior=campaign.value;
   campaign.replaceChildren(opt('','회차 선택'),...x.campaigns.map(c=>opt(c.id,c.title+(c.state==='withdrawn'?' · 종료':''))));
   if(x.campaigns.some(c=>c.id===prior))campaign.value=prior;
   renderSummary(x);
   if(params.id)renderRecommendations(x);
   notice.textContent=x.campaigns.length?'':'추천할 수 있는 공개 세미나 회차가 아직 없어요.';
  }catch(e){if(current()&&seq===generation){metrics.replaceChildren();reset();notice.textContent=e.message||'참여 기록을 불러오지 못했어요.';}}
  finally{if(current()&&seq===generation)submit.disabled=false;}
 }
 form.onsubmit=e=>{e.preventDefault();if(current()&&form.reportValidity()){reset();void load({id:campaign.value,kind:kind.value,seats:Number(seats.value)});}};
 const reload=el('button','참여 현황 새로고침');reload.type='button';reload.onclick=()=>{reset();void load({});};form.before(reload);
 void load({});
 return {dispose(){disposed=true;generation++;box.remove();}};
}
