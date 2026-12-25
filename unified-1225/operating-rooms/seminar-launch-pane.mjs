import {needsFollowupAttention,orderFollowupRows} from './seminar-followup-priority.mjs';
export function safeCompanyWebsite(value){
 try{const u=new URL(String(value||'').trim());if(u.protocol!=='https:'||u.username||u.password||u.port||!u.hostname.includes('.')||u.hostname.endsWith('.local')||/^\d+\.\d+\.\d+\.\d+$/.test(u.hostname))return null;return u.href;}catch{return null;}
}
export function mountSeminarLaunch({host,client,room,admin=false,isCurrent=()=>true}){
 const isStaff=!admin&&room?.kind==='hospital'&&!room.isOwner;
 const viewer=!admin&&['hospital','vet'].includes(room?.kind);
 const d=host.ownerDocument,urls=new Set();
 if(!d.querySelector('link[data-seminar-launch-css]')){const css=d.createElement('link');css.rel='stylesheet';css.href='/unified-1225/operating-rooms/styles/seminar-launch.css?v=6';css.dataset.seminarLaunchCss='1';d.head.append(css);}let closed=false,chatTimer=null;
 const current=()=>!closed&&client.signedIn===true&&isCurrent();
 const el=(tag,text)=>{const n=d.createElement(tag);if(text)n.textContent=text;return n;};
 const pane=el('section'),status=el('p'),area=el('div'),detail=el('div'),historyBox=el('section');
 const player=el('div');player.className='dp-seminar-player';
 const catalog=el('nav');catalog.className='dp-seminar-catalog';catalog.setAttribute('aria-label','세미나 선택');
 const progress=el('div'),actions=el('div');progress.className='dp-seminar-progress';actions.className='dp-seminar-actions';
 const formatNames={live:'Zoom 라이브',recorded:'녹화본',original:'제작 영상',slides:'슬라이드'};
 let selected=null,mediaEpoch=0,listEpoch=0;
 const focus=n=>{n.focus({preventScroll:true});n.scrollIntoView({block:'nearest'});};
 pane.className='dp-seminar-launch-pane'+(viewer?' dp-seminar-viewer':'');status.className='dp-seminar-notice';status.setAttribute('role','status');
 if(!viewer)pane.append(el('h2',admin?'세미나 승인·정산':'세미나 등록·관리'));
 detail.className='dp-seminar-detail';
 if(viewer)area.append(player,progress,actions,detail);
 pane.append(status,catalog,area);
 if(!viewer)pane.append(detail);
 host.append(pane);
 if(isStaff){
  const form=el('form'),l=el('label','원장님이 만든 직원 초대 코드 '),input=el('input');
  input.required=true;input.autocomplete='off';input.maxLength=36;l.append(input);const submit=el('button','초대 수락');form.append(l,submit);pane.insertBefore(form,status);
  try{input.value=globalThis.sessionStorage?.getItem('dpSeminarInvite')||'';}catch{}
  form.onsubmit=async ev=>{ev.preventDefault();if(!current()||submit.disabled)return;submit.disabled=true;
   try{await call('staff_accept',{token:input.value.trim()});if(!current())return;input.value='';try{globalThis.sessionStorage?.removeItem('dpSeminarInvite');}catch{}status.textContent='초대를 수락했어요. 이 시청은 기업 광고비나 원장 포인트에 포함되지 않아요.';await list();}catch(e){fail(e);}finally{submit.disabled=false;}
  };
 }
 if(!admin&&room?.kind==='vet'){
  const l=el('label','관리자에게 전달할 내 검수 방 번호 '),i=el('input');i.value=room.roomId;i.readOnly=true;i.setAttribute('aria-label','내 수의사방 검수 번호');l.append(i);const setting=el('details');setting.className='dp-seminar-vet-settings';setting.append(el('summary','수의사방 배정 정보'),l);pane.append(setting);
 }
 const benefits=['sample','demo','meeting','visit'];
 const requestNames={brochure:'자료 받기',sample:'샘플 받기',demo:'현장 제품 데모',sponsor:'협찬',visit:'병원 방문 상담',meeting:'미팅 요청'};
 const identity=x=>[x?.name,x?.clinic,x?.role,x?.region].filter(Boolean).join(' · ');
 const answerLabels={takeaway:'도움이 된 내용',application:'현장 적용 계획',question:'추가로 궁금한 점'};
 const showReport=(host,x)=>{
  if(x.answers||x.report_fields){const data=x.answers||x.report_fields;for(const [key,caption] of Object.entries(answerLabels))if(data[key]){host.append(el('strong',caption),el('p',data[key]));}}
  else host.append(el('p',x.report));
 };
 const body=(o={})=>({...o,...(admin?{admin:true}:{room:room.roomId})});
 const call=(op,o)=>client.seminarLaunch(op,body(o));
 const clearDetail=()=>{if(chatTimer){clearInterval(chatTimer);chatTimer=null;}detail.replaceChildren();};
 const clearMedia=()=>{mediaEpoch++;for(const u of urls)URL.revokeObjectURL(u);urls.clear();player.replaceChildren();};
 const clear=()=>{clearDetail();clearMedia();};
 const fail=e=>{if(current())status.textContent=e.message||'세미나를 불러오지 못했어요.';};
 const button=(label,fn)=>{const n=el('button',label);n.type='button';n.onclick=async()=>{if(n.disabled||!current())return;n.disabled=true;try{await fn();}catch(e){fail(e);}finally{n.disabled=false;}};return n;};
 function companyProfileFields(initial=undefined){
  const f=el('fieldset'),opt=el('input'),l=el('label');
  opt.type='checkbox';opt.checked=Boolean(initial);l.append(opt,d.createTextNode(' 시청자에게 업무용 기업 정보를 표시합니다'));
  f.append(el('legend','기업 소개 · 선택'),l,el('p','직접 입력하고 공개에 동의한 업무용 연락처만 표시됩니다. 개인 휴대폰·로그인 이메일은 넣지 마세요. 입력한 정보는 관리자 검토 뒤 표시됩니다.'));
  const parts={};for(const [key,label,len,tag] of [['name','기업명',100,'input'],['phone','대표 업무 전화',30,'input'],['intro','기업 소개',500,'textarea'],['website','기업 공식 홈페이지 (HTTPS)',500,'input']]){
   const field=el(tag);field.maxLength=len;field.value=initial?.[key]||'';if(key==='phone')field.type='tel';if(key==='website')field.type='url';const row=el('label',label+' ');row.append(field);f.append(row);parts[key]=field;
  }
  const sync=()=>{for(const v of Object.values(parts))v.disabled=!opt.checked;parts.name.required=opt.checked;};opt.onchange=sync;sync();
  function value(){
   if(!opt.checked)return null;
   const x=Object.fromEntries(Object.entries(parts).map(([k,v])=>[k,v.value.trim()]));
   if(!x.name)throw Error('기업명을 입력해 주세요.');
   if(x.website){x.website=safeCompanyWebsite(x.website);if(!x.website)throw Error('외부에서 열 수 있는 HTTPS 기업 공식 홈페이지를 넣어 주세요.');}
   if(x.phone&&!/^[+0-9() .-]{7,30}$/.test(x.phone))throw Error('공개 가능한 대표 업무 전화만 입력해 주세요.');
   return x;
  }
  return {f,value,sync};
 }
 function companyCard(profile){
  if(!profile?.name)return null;
  const box=el('section');box.className='dp-seminar-resources';
  box.append(el('h3','세미나 주최 기업'),el('strong',profile.name));
  if(profile.intro)box.append(el('p',profile.intro));
  const web=safeCompanyWebsite(profile.website),phone=String(profile.phone||'');
  if(web){const a=el('a','기업 홈페이지 보기');a.href=web;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';box.append(a);}
  if(/^[+0-9() .-]{7,30}$/.test(phone)){
   const a=el('a','대표 업무 전화 '+phone);a.href='tel:'+phone.replace(/[^+0-9]/g,'');box.append(el('p'));box.lastChild.append(a);
  }
  return box;
 }
 async function companyProfileEditor(r){
  const x=await call('detail',{id:r.id});if(!current())return;clearDetail();
  const f=el('form'),note=el('p');note.setAttribute('role','alert');
  const fields=companyProfileFields(x.companyProfileReviewPending?x.publicCompanyProfileDraft:x.publicCompanyProfile);
  const submit=el('button','기업 정보 검토 요청');submit.className='dp-seminar-primary';
  f.append(el('h3','등록 영상의 기업 정보 수정'),el('p','영상과 참여 기록은 그대로 둡니다. 체크를 끄고 저장하면 기존 공개 표시 삭제를 요청합니다.'),fields.f,submit,note);detail.append(f);
  f.onsubmit=async event=>{event.preventDefault();if(!current()||submit.disabled)return;submit.disabled=true;try{await call('company_profile_save',{id:r.id,publicCompanyProfile:fields.value()});if(current())note.textContent='검토를 요청했어요. 승인 전에는 참여자 화면에 적용되지 않아요.';}catch(err){if(current())note.textContent=err.message;}finally{submit.disabled=false;}};
 }
 if(!admin&&room.kind==='enterprise'){
  const form=el('form');form.className='dp-seminar-publish-form';form.tabIndex=-1;
  const nav=el('nav');nav.className='dp-seminar-company-nav';nav.setAttribute('aria-label','기업 세미나 업무');
  const jumpArea=()=>{area.tabIndex=-1;focus(area);};
  nav.append(button('영상·세미나 등록',()=>focus(form)),button('등록한 세미나',jumpArea),button('회차별 결과',history));pane.prepend(nav);
  const input=(caption,tag,name,type)=>{const l=el('label',caption),f=el(tag);if(type)f.type=type;f.name=name;l.append(f);form.append(l);return [f,l];};
  const [title]=input('세미나 제목 ','input','title','text');title.required=true;title.maxLength=90;
  const [capacity]=input('통합 모집 정원 ','input','capacity','number');capacity.value='50';capacity.min='1';capacity.max='500';capacity.required=true;
  const [budget]=input('광고비 상한(원, 선택) ','input','budget','number');budget.min='1';budget.max='1000000000';
  const [format]=input('콘텐츠 형식 ','select','mode');
  const [audience]=input('시청 대상 ','select','audience');
  for(const [sel,opts] of [[format,[['original','제작 영상'],['recorded','녹화본'],['live','Zoom 라이브'],['slides','이미지 슬라이드']]],[audience,[['clinic','승인 병원 원장'],['vet','지정 수의사'],['both','승인 병원 원장 + 지정 수의사']]]]){
   for(const [val,name] of opts){const o=el('option',name);o.value=val;sel.append(o);}
  }
  const [files,fl]=input('자료 파일 (총 16MB) ','input','file','file');
  const [live,ll]=input('Zoom 참가 주소 ','input','live','url');
  const [rights,rl]=input('게시 권한 확인 ','input','rights','checkbox');rights.value='yes';
  const adapt=()=>{const a=format.value;files.disabled=fl.hidden=a==='live';files.required=!fl.hidden;files.accept=a==='slides'?'image/jpeg,image/png':'video/mp4';files.multiple=a==='slides';live.disabled=ll.hidden=a!=='live';live.required=!ll.hidden;rights.required=!(rl.hidden=!['recorded','slides'].includes(a));};
  format.onchange=()=>{files.value='';adapt();};adapt();
  const benefitsBox=el('fieldset');benefitsBox.className='dp-seminar-offers';
  benefitsBox.append(el('legend','기업이 실제로 제공하는 항목'),el('p','선택한 항목이 있으면 참여자는 그중 하나 이상 신청한 뒤 리포트를 제출해요. 영상만 제공하면 비워 두세요.'));
  for(const k of benefits){const l=el('label'),i=el('input');l.className='dp-seminar-check';i.type='checkbox';i.name='offeredFollowup';i.value=k;l.append(i,el('span',requestNames[k]));benefitsBox.append(l);}
  const fields=companyProfileFields();const submit=el('button','등록하고 심사 요청');submit.className='dp-seminar-result-entry';form.append(fields.f,benefitsBox,submit);pane.insertBefore(form,status);
  form.onsubmit=async ev=>{ev.preventDefault();if(submit.disabled||!current())return;submit.disabled=true;try{const f=new FormData(form);f.set('room',room.roomId);f.set('participationPolicy','clinic-contact-v1');const profile=fields.value();if(profile)f.set('publicCompanyProfile',JSON.stringify(profile));await client.seminarLaunch('upload',f);if(!current())return;status.textContent='등록됐어요. 관리자 승인 전에는 시청자에게 보이지 않아요.';form.reset();fields.sync();adapt();await list();}catch(e){fail(e);}finally{submit.disabled=false;}};
 }
 async function showAsset(r,i){
  const target=viewer?player:detail,epoch=++mediaEpoch;
  let blob;
  try{blob=await call('asset',{id:r.id,index:i});}catch(e){if(epoch===mediaEpoch)throw e;return;}
  if(!current()||epoch!==mediaEpoch||(viewer&&selected!==r.id))return;
  if(!viewer)clearDetail();
  for(const u of urls)URL.revokeObjectURL(u);urls.clear();target.replaceChildren();
  const url=URL.createObjectURL(blob);urls.add(url);
  const recover=()=>{if(!target.contains(note))return;note.textContent='자료를 재생하지 못했어요.';target.append(button('다시 열기',()=>showAsset(r,i)));};
  const note=el('p');note.className='dp-seminar-media-note';
  const mediaTitle=el('h2',r.title);mediaTitle.className='dp-seminar-media-title';
  if(r.mode==='slides'){
   const image=el('img');image.alt='슬라이드 '+(i+1);image.src=url;image.addEventListener('error',recover,{once:true});
   note.textContent=(i+1)+' / '+r.files;const controls=el('div');controls.className='dp-seminar-slide-controls';
   if(i>0)controls.append(button('이전 장',()=>showAsset(r,i-1)));
   if(i+1<r.files)controls.append(button('다음 장',()=>showAsset(r,i+1)));
   target.append(image,mediaTitle,note,controls);
  }else{
   const v=el('video');v.controls=true;v.playsInline=true;v.preload='metadata';v.setAttribute('aria-label',r.title);v.src=url;
   note.textContent='리포트 제출 후 관리자 확인을 거쳐 수료 처리돼요.';
   v.addEventListener('error',recover,{once:true});target.append(v,mediaTitle,note);
  }
  if(viewer){target.dataset.campaign=r.id;void list().catch(fail);}
 }
 const followupStates={received:'접수',reviewing:'검토 중',in_progress:'처리 중',completed:'기업 처리 기록 완료',declined:'진행하지 않음'};
 const readFollowupRows=x=>Array.isArray(x?.rows)?x.rows:Array.isArray(x?.followupStatuses)?x.followupStatuses:[];
 const followupDate=value=>{const x=new Date(value);return value&&!Number.isNaN(+x)?x.toLocaleString('ko-KR'):'';};
 function followupRows(rows,{r,edit=false}={}){
  const box=el('section');box.className='dp-seminar-resources';
  box.append(el('h3',edit?'후속 요청 처리 상태':'내 후속 요청 상태'),el('p','기업이 입력한 진행 메모입니다. 실제 배송·예약·결제 완료를 보장하지 않아요.'));
  if(!rows.length)box.append(el('p','표시할 후속 요청이 없어요.'));
  const now=Date.now(),filter=el('input'),control=el('label'),hits=el('p');filter.type='checkbox';hits.setAttribute('role','status');
  const tracked=[];
  function applyPriority(){
   const total=tracked.filter(row=>row.aged).length;
   for(const row of tracked){row.item.hidden=edit&&filter.checked&&!row.aged;row.badge.hidden=!row.aged;}
   if(edit)hits.textContent=total?'접수 후 48시간 이상 '+total+'건':'접수 후 48시간 이상 지난 요청이 없어요.';
  }
  if(edit){control.append(filter,d.createTextNode(' 접수 후 48시간 이상인 요청만'));filter.onchange=applyPriority;box.append(control,hits);}
  for(const q of edit?orderFollowupRows(rows,now):rows){
   if(!Object.hasOwn(requestNames,q.kind)||!Object.hasOwn(followupStates,q.status))continue;
   const item=el('article'),label=el('strong',[q.clinicLabel,requestNames[q.kind]].filter(Boolean).join(' · ')),state=el('p',followupStates[q.status]);
   const dates=[followupDate(q.requestedAt),followupDate(q.updatedAt)];if(dates[0]||dates[1])state.append(d.createTextNode(' · '+(dates[1]||dates[0])));
   const badge=el('small','접수 후 48시간 이상');const trackedRow={item,badge,aged:edit&&needsFollowupAttention(q,now)};
   if(edit){badge.hidden=!trackedRow.aged;badge.style.fontWeight='700';item.append(label,badge,state);tracked.push(trackedRow);}else item.append(label,state);
   if(edit&&q.followupRef){
    const f=el('form'),sel=el('select'),l=el('label','진행 상태 '),msg=el('p'),save=el('button','상태 저장');
    msg.setAttribute('role','status');sel.setAttribute('aria-label','진행 상태');let currentStatus=q.status;
    const options=()=>{const eligible={received:['reviewing','in_progress','completed','declined'],reviewing:['in_progress','completed','declined'],in_progress:['completed','declined'],completed:[],declined:[]};
     sel.replaceChildren();for(const key of [currentStatus,...(eligible[currentStatus]||[])]){const o=el('option',followupStates[key]);o.value=key;sel.append(o);}sel.value=currentStatus;sel.disabled=sel.options.length<=1;};
    options();l.append(sel);f.append(l,save,msg);item.append(f);
    f.onsubmit=async ev=>{ev.preventDefault();if(!current()||save.disabled||!Object.hasOwn(followupStates,sel.value))return;save.disabled=true;
     try{const updated=await call('followup_status_set',{id:r.id,followupRef:q.followupRef,kind:q.kind,status:sel.value});if(current()&&f.isConnected){const next=Object.hasOwn(followupStates,updated?.status)?updated.status:sel.value;currentStatus=next;options();state.textContent=followupStates[next];trackedRow.aged=needsFollowupAttention({...q,status:next});applyPriority();msg.textContent='진행 상태를 저장했어요. 별도 발송이나 예약은 실행되지 않았습니다.';}}catch(e){if(current())msg.textContent=e.message;}finally{save.disabled=false;}};
   }
   box.append(item);
  }
  if(edit)applyPriority();return box;
 }
 async function myFollowupStatus(r){
  const result=await call('followup_status_list',{id:r.id});if(!current()||selected!==r.id)return;
  clearDetail();const box=followupRows(readFollowupRows(result));detail.append(box);
  const h=box.querySelector('h3');h.tabIndex=-1;focus(h);
 }
 async function settlement(r){
  const x=await call('settlement',{id:r.id});if(!current())return;clear();
  const reportDate=r.created?new Date(r.created):null;
  const dateLabel=reportDate&&Number.isFinite(reportDate.getTime())?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium'}).format(reportDate):'';
  const head=el('header');head.className='dp-seminar-results-head';
  head.append(el('p',admin?'세미나 관리':'기업 캠페인 결과'),el('h3',r.title),el('p',dateLabel?'등록 '+dateLabel:'회차별 결과'));
  const stats=el('dl');stats.className='dp-seminar-result-stats';
  for(const [label,value] of [['신청',x.joined+'명'],['리포트 제출',(x.submitted??0)+'건'],['수료 병원',x.hospital+'곳'],['수료 수의사',x.vet+'명']]){
   const card=el('div');card.append(el('dt',label),el('dd',value));stats.append(card);
  }
  head.append(stats,el('p','자료 열람 '+x.started+'명 · 리포트 확인 대기 '+x.pending+'건'),el('p','예상 정산 '+x.won.toLocaleString('ko-KR')+'원'+(admin?' · 포인트 산정 '+x.points.toLocaleString('ko-KR')+'P':'')));
  detail.append(head);
  detail.append(el('p','초대 직원 '+x.staff+'명 · 시청 완료 표시 '+x.staffComplete+'명 · 과금 및 원장 포인트 제외'));
  if(x.budgetWon!==null)detail.append(el('p','약정 예산 '+x.budgetWon.toLocaleString('ko-KR')+'원'+(x.overBudget?' · 예산 초과로 정산안 확정 보류':'')));
  const k=requestNames;
  if(x.materialCounts)detail.append(el('p','소개 링크 열기 '+x.materialCounts.overview+'명 · PDF 받기 '+x.materialCounts.pdf+'명 (중복 제외)'));
  detail.append(el('p',Object.entries(x.requestCounts||{}).map(([f,n])=>k[f]+' '+n+'건').join(' · ')));
  if(x.recorded)detail.append(el('p','관리자 정산안 저장 완료 · 청구·지급 실행 아님'));
  else if(admin&&r.state==='withdrawn'&&!x.overBudget&&!x.pending&&(x.hospital+x.vet))detail.append(button('관리자 정산안 확정·저장',async()=>{
   if(!d.defaultView.confirm('현재 보고 있는 청구액과 포인트를 정산안으로 저장할까요? 실제 결제나 지급은 실행되지 않아요.'))return;
   await call('record_estimate',{id:r.id,confirmed:true});await settlement(r);
  }));
  if(Array.isArray(x.clinicSignupContacts)&&x.clinicSignupContacts.length){
   const box=el('section');box.className='dp-seminar-resources';
   box.append(el('h4','병원별 참여·후속 요청'),el('p','신청 화면에서 이번 세미나 정보 제공에 동의한 병원만 표시해요. 리포트 본문은 별도 공유 동의가 있는 경우만 포함합니다.'));
   const labels={joined:'신청',opened:'자료 열람',submitted:'리포트 제출',confirmed:'수료 확인'};
   const uses={pdf:'PDF 받기',overview:'소개 링크 열기'};
   const grid=[['병원명','사업장 주소','대표 업무번호','참여 상태','후속 요청','자료 이용','공유 리포트']];
   const wrap=el('div'),table=el('table'),thead=el('thead'),tr=el('tr'),tbody=el('tbody'),mobile=el('div');mobile.className='dp-seminar-mobile-cards';
   wrap.className='dp-seminar-report-table';wrap.tabIndex=0;wrap.setAttribute('aria-label','병원별 참여 결과 표');
   for(const h of grid[0]){const th=el('th',h);th.scope='col';tr.append(th);}thead.append(tr);table.append(thead,tbody);wrap.append(table);box.append(wrap,mobile);
   for(const q of x.clinicSignupContacts){
    const item=el('article'),requested=q.requests.map(k=>requestNames[k]).filter(Boolean).join(' · '),materials=q.materialUses.map(k=>uses[k]).filter(Boolean).join(' · ');
    const badge=el('span',labels[q.participation]);badge.className='dp-seminar-result-pill';const title=el('div');title.className='dp-seminar-mobile-title';title.append(el('h4',q.hospitalName),badge);
    item.append(title,el('p',requested?'후속 요청: '+requested:'아직 후속 요청 없음'));
    const facts=el('details');facts.append(el('summary','연락처·자료·리포트'));
    facts.append(el('p',q.address),el('p','대표 업무번호: '+q.businessPhone));
    if(materials)facts.append(el('p','받은 자료: '+materials));
    if(q.report)facts.append(el('p',q.report));
    item.append(facts);mobile.append(item);
    grid.push([q.hospitalName,q.address,q.businessPhone,labels[q.participation],requested,materials,q.report||'']);
    const row=el('tr');
    grid.at(-1).forEach((value,i)=>{const td=el(i===0?'th':'td',value||'—');if(i===0)td.scope='row';row.append(td);});tbody.append(row);
   }
   box.append(button('병원별 결과 CSV 받기',async()=>{
    const cell=v=>{let s=String(v??'').replace(/\r/g,'');if(/^[\s\u200B-\u200D\uFEFF]*[=+@-]/u.test(s)||/^[\t\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
    const contents='\uFEFF'+[grid[0].concat(['회차','등록일(한국시간)']),...grid.slice(1).map(row=>row.concat([r.title,dateLabel]))].map(row=>row.map(cell).join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob([contents],{type:'text/csv;charset=utf-8'}));
    const a=el('a');a.href=url;a.download='닥터펫-병원별-캠페인-결과.csv';d.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
   }));
   detail.append(box);
  }
  if(!admin&&room?.kind==='enterprise'&&Array.isArray(x.followupStatuses)){
   const pending=x.followupStatuses.filter(y=>y.status==='received'||y.status==='reviewing').length;
   const active=x.followupStatuses.filter(y=>y.status==='in_progress').length;
   const done=x.followupStatuses.filter(y=>y.status==='completed'||y.status==='declined').length;
   detail.append(el('p','후속 요청: 접수·검토 '+pending+'건 · 처리 중 '+active+'건 · 처리 마감 '+done+'건'),followupRows(x.followupStatuses,{r,edit:true}));
  }
  if((admin||room?.kind==='enterprise')&&Array.isArray(x.businessFollowupContacts)&&x.businessFollowupContacts.length){
   const box=el('section');box.className='dp-seminar-resources';box.append(el('h4','선택한 후속 요청의 업무용 연락처'),el('p','동의받은 해당 요청 처리에만 사용하세요.'));
   for(const q of x.businessFollowupContacts){
    if(!requestNames[q.kind]||(!q.businessPhone&&!q.personalMobile&&!q.businessAddress))continue;
    const row=el('div');row.append(el('strong',[q.hospitalName,requestNames[q.kind]].filter(Boolean).join(' · ')));
    if(q.businessPhone)row.append(el('p','병원 대표 업무 전화: '+q.businessPhone));
    if(q.personalMobile)row.append(el('p','원장이 동의한 본인 휴대폰: '+q.personalMobile));
    if(q.businessAddress)row.append(el('p','병원 사업장 주소: '+q.businessAddress));box.append(row);
   }
   detail.append(box);
  }
  if(admin&&x.requests?.length){
   detail.append(el('h4','동의한 후속 요청'));
   for(const q of x.requests){
    const row=el('div');row.append(el('p',k[q.kind]+' · '+new Date(q.requested_at).toLocaleString('ko-KR')+' · '+(q.handled_at?'처리 완료':'처리 대기')));
    if(!q.handled_at)row.append(button('처리 완료 표시',async()=>{await call('followup_mark',{id:r.id,person:q.person,kind:q.kind});await settlement(r);}));
    detail.append(row);
   }
  }
  if(!admin){
   detail.append(el('h4','공유에 동의한 참여 리포트'));
   if(!x.shared?.length)detail.append(el('p','기업 공유에 동의한 리포트가 아직 없어요. 전체 참여와 자료 이용 수는 위에서 확인할 수 있어요.'));
   for(const row of x.shared||[]){
    const item=el('article');item.append(el('h4',identity(row.profile)||(row.kind==='clinic'?'병원 원장':'수의사')));
    showReport(item,row);
    if(row.materials.length)item.append(el('p','이용한 자료: '+row.materials.map(k=>k==='pdf'?'PDF':'소개 링크').join(' · ')));
    if(row.requests.length)item.append(el('p','선택한 요청: '+row.requests.map(k=>requestNames[k]).join(' · ')));
    detail.append(item);
   }
  }
  if(admin&&!x.rows?.length)detail.append(el('p','아직 제출된 리포트가 없어요.'));
  for(const line of x.rows||[]){
   const item=el('article');item.append(el('h4',identity(line.share_profile)||(line.kind==='clinic'?'동물병원 원장':'수의사')),el('p',line.checked_at?'정산 확인 완료':'리포트 제출 완료 · 정산 확인 대기'));
   showReport(item,line);
   if(line.checked_at)item.append(el('p',line.checked_basis==='zoom'?'Zoom 출석표로 확인':'시청·리포트 확인 완료'));
   else {
    item.append(button('리포트 확인 완료',async()=>{await call('review',{id:r.id,person:line.person,confirmed:true});await settlement(r);}));
    if(r.mode==='live')item.append(button('Zoom 출석표 확인 완료',async()=>{if(!d.defaultView.confirm('이 참여자의 Zoom 출석표와 리포트를 직접 대조했나요?'))return;await call('review',{id:r.id,person:line.person,confirmed:true,basis:'zoom'});await settlement(r);}));
   }
   detail.append(item);
  }
 }
 function report(r,sharingOnly=false){
  clearDetail();
  const form=el('form'),message=el('p'),profile=el('p','회원 정보 확인 중…'), opt=el('input'), consent=el('label'),submit=el('button',sharingOnly?'동의하고 기업에 공유':'리포트 제출');
  opt.type='checkbox';opt.required=sharingOnly;consent.className='dp-seminar-check';
  consent.append(opt,el('span','리포트와 위 제출자 정보를 이 세미나를 연 기업에 공유합니다.'+(sharingOnly?'':' (선택)')));
  form.className='dp-seminar-report';message.setAttribute('role','alert');message.className='dp-seminar-form-message';submit.className='dp-seminar-primary';
  profile.className='dp-seminar-signature';
  form.append(el('h3',sharingOnly?'제출한 리포트 공유':'참여 리포트'),
    el('p',sharingOnly?'기존에 제출한 내용은 바뀌지 않아요.':'시청에서 얻은 내용을 한 항목만 적어도 제출할 수 있어요. 제출하면 병원·수의사 쪽 참여는 끝나요.'));
  const fields={};
  if(!sharingOnly){
   for(const [key,caption,limit,hint] of [['takeaway','도움이 된 내용',350,'기억에 남은 내용이나 유용했던 점'],['application','현장 적용 계획',300,'병원에서 써볼 상황이나 검토 계획'],['question','추가로 궁금한 점',250,'발표 기업에 물어보고 싶은 내용']]){
    const label=el('label',caption+(key==='takeaway'?' (필수)':' (선택)')),input=el('textarea');
    input.placeholder=hint;input.rows=key==='takeaway'?3:2;input.maxLength=limit;input.required=key==='takeaway';input.oninput=()=>input.setCustomValidity('');
    fields[key]=input;label.append(input);form.append(label);
   }
  }
  form.append(profile,consent,el('p','보호자·환자 정보는 적지 마세요. 연락처는 공유되지 않아요.'),message,submit);detail.append(form);
  opt.disabled=true;
  if(sharingOnly)submit.disabled=true;
  void call('profile',{id:r.id}).then(x=>{if(form.isConnected&&current()){profile.textContent='제출자: '+(identity(x)||'등록된 닥터펫 회원');opt.disabled=false;if(sharingOnly)submit.disabled=false;}})
  .catch(()=>{if(form.isConnected)profile.textContent='회원 정보를 불러오지 못했어요. 기업 공유 없이 제출할 수 있어요.';});
  focus(fields.takeaway||form.querySelector('button'));
  form.onsubmit=async ev=>{
   ev.preventDefault();if(!current()||submit.disabled)return;
   const answers=Object.fromEntries(Object.entries(fields).map(([key,input])=>[key,input.value.trim()]));
   if(!sharingOnly&&!answers.takeaway){fields.takeaway.setCustomValidity('도움이 된 내용을 적어 주세요.');fields.takeaway.reportValidity();return;}
   message.textContent='';submit.disabled=true;
   try{
    await (sharingOnly?call('share_report',{id:r.id,consent:opt.checked}):call('report',{id:r.id,answers,share:opt.checked}));
    if(current()&&selected===r.id){clearDetail();await list();status.textContent=sharingOnly?'제출한 리포트의 기업 공유가 저장됐어요.':'리포트 제출 완료. 내 참여가 완료됐어요.';focus(progress);}
   }catch(e){if(current())message.textContent=e.message||'저장하지 못했어요. 다시 시도해 주세요.';}finally{submit.disabled=false;}
  };
 }
 async function questions(r){
  viewer?clearDetail():clear();const self=el('div'),items=el('ol'),form=el('form'),field=el('input');field.required=true;field.maxLength=400;field.setAttribute('aria-label','세미나 질문');field.placeholder='연락처나 개인정보 없이 질문을 남겨 주세요';form.append(field,el('button','질문 올리기'));self.append(el('h3','세미나 질문'),items,form);detail.append(self);
  let pending=false;
  const refresh=async()=>{if(!current()||!self.isConnected||d.visibilityState==='hidden'||pending)return;pending=true;try{
   const x=await call('questions',{id:r.id});if(current()&&self.isConnected)items.replaceChildren(...x.rows.map(q=>el('li',q.role_label+' · '+q.message)));
  }finally{pending=false;}};
  form.onsubmit=async ev=>{ev.preventDefault();try{await call('question',{id:r.id,message:field.value});field.value='';await refresh();}catch(e){fail(e);}};
  if(viewer)focus(field);await refresh();if(self.isConnected&&current())chatTimer=setInterval(()=>void refresh().catch(()=>{}),5000);
 }
 function followup(r){
  clearDetail();const f=el('form'),group=el('fieldset'),policy=el('label'),ok=el('input'),submit=el('button','선택한 요청 보내기'),note=el('p');note.setAttribute('role','alert');
  group.append(el('legend','필요한 항목을 모두 선택하세요'));policy.className='dp-seminar-check';ok.type='checkbox';ok.required=true;
  policy.append(ok,el('span','선택한 요청을 닥터펫 운영팀에 전달하는 데 동의합니다.'));
  for(const [kind,label] of Object.entries(requestNames)){
   if(Array.isArray(r.offeredFollowups)&&benefits.includes(kind)&&!r.offeredFollowups.includes(kind))continue;
   const l=el('label'),v=el('input');l.className='dp-seminar-check';v.type='checkbox';v.name='kind';v.value=kind;l.append(v,el('span',label));group.append(l);
  }
  const canShare=room.kind==='hospital'&&room.isOwner===true;
  const phoneKinds=new Set(['sample','demo','visit','meeting']),addressKinds=new Set(['sample','demo','visit']);
  function optionalContact(label,fieldName,type,description,max){
   const container=el('fieldset'),check=el('input'),toggle=el('label'),field=el('input'),inputLabel=el('label',label);
   check.type='checkbox';toggle.className='dp-seminar-check';toggle.append(check,el('span',description));
   field.type=type;field.maxLength=max;field.autocomplete='off';field.name=fieldName;inputLabel.append(field);container.append(el('legend',label+' · 선택'),toggle,inputLabel);
   const sync=()=>{field.disabled=!check.checked;field.required=check.checked;inputLabel.hidden=!check.checked;};check.onchange=sync;sync();container.hidden=true;
   return {container,check,field,sync};
  }
  const phone=optionalContact('연락 번호','businessPhone','tel','병원명과 직접 입력한 번호를 선택한 후속 요청에만 기업에 공유합니다.',30);
  const phoneType=el('select'),phoneChoice=el('label','후속 연락 방식 ');
  for(const [v,t] of [['none','번호 없이 닥터펫으로 요청'],['office','병원 대표번호 직접 입력'],['mobile','원장 본인 휴대폰 직접 입력']]){const o=el('option',t);o.value=v;phoneType.append(o);}
  phoneChoice.append(phoneType);const phoneControls=el('div');while(phone.container.children.length>1)phoneControls.append(phone.container.children[1]);phone.container.append(phoneChoice,phoneControls);
  function syncPhoneChoice(){phoneControls.hidden=phoneType.value==='none';if(phoneControls.hidden){phone.check.checked=false;phone.field.value='';}phone.sync();}
  phoneType.onchange=()=>{phone.check.checked=false;phone.field.value='';syncPhoneChoice();};syncPhoneChoice();
  const address=optionalContact('병원 사업장 주소','businessAddress','text','샘플 배송·현장 데모·방문 요청에만 병원명과 사업장 주소를 기업에 공유합니다.',240);
  const getKinds=()=>[...group.querySelectorAll('input:checked')].map(n=>n.value);
  const scope=()=>{const selectedKinds=getKinds();for(const [item,allowed] of [[phone,phoneKinds],[address,addressKinds]]){
   item.container.hidden=!canShare||!selectedKinds.some(k=>allowed.has(k));if(item.container.hidden){item.check.checked=false;item.field.value='';if(item===phone){phoneType.value='none';syncPhoneChoice();}else item.sync();}
  }};
  group.onchange=scope;
  submit.className='dp-seminar-primary';
  f.append(el('h3','샘플·데모·미팅 요청'),el('p','기업 제품을 살펴보고 필요한 자료와 샘플·데모를 요청할 수 있어요. 시청·포인트에 연락처 공유는 필요 없어요. 후속 상담이나 거래는 당사자끼리 협의합니다.'),group,policy,...(canShare?[phone.container,address.container]:[]),note,submit);detail.append(f);focus(group.querySelector('input'));
  f.onsubmit=async ev=>{ev.preventDefault();if(!current()||submit.disabled)return;
   const kinds=getKinds();
   if(!kinds.length){note.textContent='요청 항목을 하나 이상 골라 주세요.';return;}
   if(r.offeredFollowups?.length&&!kinds.some(k=>r.offeredFollowups.includes(k))){note.textContent='기업이 제공하는 샘플·데모·미팅·방문 중 하나 이상 골라 주세요.';return;}
   submit.disabled=true;
   try{
    const payload={id:r.id,kinds,consent:ok.checked};
    if(canShare&&!phone.container.hidden&&phoneType.value!=='none'){
     if(!phone.check.checked)throw Error('번호를 공유하려면 별도 동의하거나 번호 없이 닥터펫 요청을 선택해 주세요.');
     const number=phone.field.value.trim(),digits=number.replace(/\D/g,'');
     const mobile=phoneType.value==='mobile';
     const valid=mobile?/^010\d{8}$/.test(digits):/^(?:02\d{7,8}|0[3-6][1-5]\d{7,8}|070\d{8}|1[568]\d{6})$/.test(digits);
     if(!/^[0-9() .-]+$/.test(number)||!valid)throw Error(mobile?'원장 본인의 010 휴대폰 번호를 직접 입력해 주세요.':'병원 대표 업무 전화를 직접 입력해 주세요.');
     payload.shareBusinessPhone=true;payload.businessPhone=number;payload.businessPhoneKind=phoneType.value;
    }
    if(canShare&&!address.container.hidden&&address.check.checked){const place=address.field.value.trim();if(place.length<5)throw Error('실제 배송·방문 장소인 병원 사업장 주소를 입력해 주세요.');payload.shareBusinessAddress=true;payload.businessAddress=place;}
    await call('followup_batch',payload);if(current()&&selected===r.id){clearDetail();await list();status.textContent='선택한 '+kinds.length+'개 요청이 저장됐어요.';}}catch(e){note.textContent=e.message;}finally{submit.disabled=false;}
  };
 }
 function materialsEditor(r){
  clearDetail();const f=el('form'),link=el('input'),pdf=el('input'),submit=el('button','참여자 자료 연결'),note=el('p');
  link.name='overview';link.type='url';link.placeholder='https://';link.maxLength=1600;pdf.name='pdf';pdf.type='file';pdf.accept='application/pdf,.pdf';
  const l1=el('label','제품 소개 링크'),l2=el('label','PDF 자료 (최대 8MB)');
  l1.append(link);l2.append(pdf);note.setAttribute('role','status');
  f.append(el('h3','소개 링크·PDF 관리'),el('p','신청한 참여자가 별도 요청 없이 바로 열 수 있어요. 바꿀 항목만 넣어 주세요.'),el('p','현재: 소개 링크 '+(r.hasOverview?'연결됨':'없음')+' · PDF '+(r.hasPdf?'연결됨':'없음')),l1,l2,submit,note);
  detail.append(f);focus(link);
  f.onsubmit=async ev=>{ev.preventDefault();if(!current()||submit.disabled)return;submit.disabled=true;
   try{const payload=new FormData(f);payload.set('id',r.id);payload.set('room',room.roomId);await client.seminarLaunch('materials_save',payload);
    if(current()){clearDetail();await list();status.textContent='참여자 자료가 연결됐어요.';}
   }catch(e){note.textContent=e.message;}finally{submit.disabled=false;}
  };
 }
 async function material(r,kind){
  const win=kind==='overview'?d.defaultView.open('about:blank','_blank'):null;
  if(win)win.opener=null;
  try{
   const x=await call('material',{id:r.id,kind});
   if(!current()||selected!==r.id){win?.close();return;}
   if(kind==='overview'){
    const url=new URL(x.url);if(url.protocol!=='https:')throw Error('등록된 주소를 열 수 없어요.');
    if(win)win.location.replace(url.href);else{clearDetail();const a=el('a','등록된 소개 링크 열기');a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';a.className='dp-seminar-primary';detail.append(a);focus(a);}
   }else{
    const url=URL.createObjectURL(x),a=el('a');a.href=url;a.download='세미나-소개자료.pdf';d.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);status.textContent='PDF 다운로드를 시작했어요.';
   }
  }catch(e){win?.close();throw e;}
 }
 async function invite(r){
  const x=await call('staff_invite',{id:r.id});if(!current())return;clearDetail();
  const url=new URL('/unified-1225/login/',d.defaultView.location.origin);url.hash='seminarInvite='+x.token;
  const input=el('input');input.value=url.href;input.readOnly=true;input.setAttribute('aria-label','직원 초대 링크');
  detail.append(el('h3','직원 1명 초대'),el('p','48시간 동안 유효해요. 해당 병원 직원 계정만 받을 수 있고 한 명이 수락하면 다른 사람은 사용할 수 없어요.'),input,
   button('직원 초대 링크 복사',async()=>{await d.defaultView.navigator.clipboard.writeText(url.href);status.textContent='초대 링크를 복사했어요.';}));focus(input);
 }
 function clinicSignup(r){
  clearDetail();
  const name=r.publicCompanyProfile?.name;
  if(!name){detail.append(el('p','주최 기업 정보가 승인되면 신청할 수 있어요.'));return;}
  const form=el('form'),phone=el('input'),address=el('input'),ok=el('input'),consent=el('label'),msg=el('p'),submit=el('button','동의하고 참여 신청');
  const p=el('label','병원 대표 업무번호'),a=el('label','병원 사업장 주소');
  phone.type='tel';phone.autocomplete='off';phone.required=true;phone.maxLength=24;p.append(phone);
  address.required=true;address.maxLength=200;address.autocomplete='off';a.append(address);
  ok.type='checkbox';ok.required=true;consent.className='dp-seminar-check';
  consent.append(ok,el('span','이번 세미나 안내 및 관련 후속 협의를 위해 등록된 병원명, 입력한 업무번호와 주소를 '+name+'에 제공하는 데 동의합니다.'));
  submit.className='dp-seminar-primary';msg.setAttribute('role','alert');
  form.append(el('h3','병원 참여 신청'),el('p','받는 기업: '+name+' · 병원: '+(room.name||'선택한 병원')),el('p','개인 휴대폰이나 집 주소는 입력하지 마세요. 동의하지 않으면 이 병원 자격으로 신청되지 않아요.'),p,a,consent,msg,submit);
  detail.append(form);focus(phone);
  form.onsubmit=async ev=>{ev.preventDefault();if(!current()||selected!==r.id||submit.disabled)return;submit.disabled=true;
   try{await call('join',{id:r.id,clinicSignupContact:{phone:phone.value,address:address.value,recipient:name,consent:ok.checked}});
    if(current()&&selected===r.id){clearDetail();await list();status.textContent='병원 신청이 완료됐어요. 이제 자료를 열 수 있어요.';}
   }catch(e){msg.textContent=e.message;}finally{submit.disabled=false;}
  };
 }
 function renderViewer(rows){
  catalog.replaceChildren();
  const existing=rows.find(r=>r.id===selected);
  if(!existing){clear();delete player.dataset.campaign;selected=rows[0]?.id??null;}
  const r=existing||rows[0];
  if(!r){
   progress.replaceChildren();actions.replaceChildren();player.replaceChildren(el('h2','참여 가능한 세미나가 없어요'),el('p','배정된 세미나가 열리면 여기에 표시돼요.'));return;
  }
  if(rows.length>1){
   for(const row of rows){
    const card=button('',()=>{clear();delete player.dataset.campaign;selected=row.id;status.textContent='';renderViewer(rows);});
    card.className='dp-seminar-catalog-card';card.setAttribute('aria-pressed',String(row.id===selected));
    card.append(el('span',formatNames[row.mode]||'세미나'),el('strong',row.title));catalog.append(card);
   }
  }
  const stage={available:0,joined:1,started:2,submitted:3,complete:4}[r.participation]??0;
  const requiresOffer=!isStaff&&(r.offeredFollowups?.length??0)>0;
  const closed=r.state!=='open',canOpen=stage>=1,stageLabels=isStaff?['신청','자료 열람','시청 확인','시청 완료']:requiresOffer?['참여 신청','영상·자료','혜택 신청','리포트 제출']:['참여 신청','영상·자료','리포트 제출'];
  const displayedStage=requiresOffer?(stage>=3?4:stage===2&&r.offerSelected?3:stage):stage;
  if(player.dataset.campaign!==r.id){
   player.replaceChildren();
   const card=el('div');card.className='dp-seminar-feature';
   const eyebrow=el('span',formatNames[r.mode]||'세미나');eyebrow.className='dp-seminar-eyebrow';
   card.append(eyebrow,el('h2',r.title),el('p',closed?'종료된 세미나예요.':'통합 모집 정원 '+r.capacity+'명'));
   if(!canOpen&&!closed){
    const required=Array.isArray(r.offeredFollowups)&&room.kind==='hospital'&&room.isOwner;
    if(r.offeredFollowups?.length)card.append(el('p','참여 조건: 시청 후 '+r.offeredFollowups.map(k=>requestNames[k]).join(' · ')+' 중 하나 이상 신청하고 리포트 제출'));
    else card.append(el('p','참여 조건: 시청 후 리포트 제출'));
    if(required)card.append(el('p','병원 신청 시 등록된 병원명과 입력한 업무번호·주소를 주최 기업에 제공해요.'));
    const join=button('참여 신청하기',async()=>{if(required){clinicSignup(r);return;}await call('join',{id:r.id});if(!current())return;await list();status.textContent='신청이 완료됐어요. 이제 자료를 열 수 있어요.';});
    join.className='dp-seminar-primary';card.append(join);
   }
   if(canOpen){
    const open=r.mode==='live'?button('Zoom 참가 링크 보기',async()=>{
     const epoch=++mediaEpoch,x=await call('live',{id:r.id});if(!current()||selected!==r.id||epoch!==mediaEpoch)return;
     const a=el('a','Zoom 참가하기');a.href=x.url;a.target='_blank';a.rel='noopener noreferrer';a.className='dp-seminar-primary';
     player.dataset.campaign=r.id;card.append(a);void list().catch(fail);focus(a);
    }):r.files?button(r.mode==='slides'?'슬라이드 열기':'영상 열기',()=>showAsset(r,0)):null;
    if(open){open.className='dp-seminar-primary';card.append(open);}
   }
   player.append(card);
  }
  const profile=companyCard(r.publicCompanyProfile);
  progress.replaceChildren();progress.tabIndex=-1;
  if(profile){const note=el('p','운영자가 게시를 승인한 기업 소개입니다. 제품 성능을 보증하는 표시는 아니에요.');profile.append(note);progress.append(profile);}
  else if(r.hasPublicCompanyProfile){progress.append(button('주최 기업 정보 보기',async()=>{const x=await call('detail',{id:r.id});if(!current()||selected!==r.id)return;const panel=companyCard(x.publicCompanyProfile);clearDetail();detail.append(panel||el('p','표시할 기업 정보가 없어요.'));}));}

  const states=['신청 가능','신청 완료','자료 열람 시작',isStaff?'시청 확인 대기':'참여 완료',isStaff?'직원 시청 완료':'참여 완료'];
  const top=el('div');top.className='dp-seminar-progress-head';
  top.append(el('h3','내 참여 상태'),el('strong',closed&&stage===0?'신청 종료':states[stage]));
  const steps=el('ol');steps.className='dp-seminar-steps';steps.style.setProperty('--steps',String(stageLabels.length));
  stageLabels.forEach((name,i)=>{
   const li=el('li',name);li.dataset.step=displayedStage>i?'done':displayedStage===i?'current':'next';
   if(displayedStage===i)li.setAttribute('aria-current','step');steps.append(li);
  });progress.append(top,steps);
  if(!isStaff){
   const benefit=el('div');benefit.className='dp-seminar-benefit';
   benefit.append(el('strong',room.kind==='hospital'?'원장 참여 혜택 · 10,000P':'참여 혜택'),el('p',room.kind==='hospital'?
    (stage>=3?(stage===4?'정산 확인 완료 · 아직 미지급':'리포트 제출 완료 · 적립 확인 대기'):(requiresOffer?'자료 시청과 후속 혜택 1개 이상 신청, 리포트 제출 후 1만P 지급 대상이 돼요.':'자료를 보고 리포트를 제출하면 원장 1만P 지급 대상이 돼요.')):
    '리포트 제출로 참여가 끝나요. 기업이 제공한 소개 링크와 PDF도 이 화면에서 받을 수 있어요.'));
   progress.append(benefit);
  }
  actions.replaceChildren();
  if(closed||!canOpen)return;
  if(stage===2&&requiresOffer&&!r.offerSelected){
   const lead=button('제공 혜택 먼저 신청하기',()=>followup(r));lead.className='dp-seminar-primary';actions.append(lead,el('p','선택한 혜택을 신청하면 참여 리포트를 작성할 수 있어요.'));
  }
  if(stage===2&&(!requiresOffer||r.offerSelected)){
   const next=button(isStaff?'직원 시청 완료 표시':'참여 리포트 작성',isStaff?async()=>{await call('staff_complete',{id:r.id});await list();}:()=>report(r));
   next.className='dp-seminar-primary';actions.append(next);
  }
  if(stage===1&&!isStaff)actions.append(el('p','자료를 열면 참여 리포트를 작성할 수 있어요.'));
  if(stage>=3&&!r.shared&&!isStaff)actions.append(button('제출한 리포트 기업에 공유',()=>report(r,true)));
  if(r.hasOverview||r.hasPdf){
   const box=el('section');box.className='dp-seminar-resources';
   const group=el('div');group.className='dp-seminar-extras';box.append(el('h3','세미나 자료'),el('p','별도 요청 없이 받을 수 있어요. 이용 인원은 기업 결과에 집계돼요.'),group);
   if(r.hasOverview)group.append(button('제품 소개 링크 열기',()=>material(r,'overview')));
   if(r.hasPdf)group.append(button('PDF 다운로드',()=>material(r,'pdf')));
   actions.append(box);
  }
  const more=el('details');more.className='dp-seminar-more';
  more.append(el('summary','질문·직원 초대·후속 요청'));
  const extras=el('div');extras.className='dp-seminar-extras';
  extras.append(button('세미나 질문',()=>questions(r)));
  if(!isStaff)extras.append(button('내 후속 요청 상태',()=>myFollowupStatus(r)));
  if(!isStaff){
   if(room.kind==='hospital')extras.append(button('직원 초대',()=>invite(r)));
   extras.append(button('샘플·자료·데모·미팅 요청',()=>followup(r)));
  }
  more.querySelector('summary').textContent=isStaff?'세미나 질문':room.kind==='hospital'?'질문·직원 초대·후속 요청':'질문·후속 요청';
  more.append(extras);actions.append(more);
 }
 async function list(){
  const epoch=++listEpoch,result=await call('list');if(!current()||epoch!==listEpoch)return;if(viewer){renderViewer(result.rows);return;}area.replaceChildren();
  if(!result.rows.length)area.append(el('p','아직 표시할 세미나가 없어요.'));
  for(const r of result.rows){
   const row=el('article');row.append(el('h3',r.title),el('p',({pending:'검수 대기',open:'승인',withdrawn:'종료'})[r.state]));
   const isViewer=!admin&&room?.kind!=='enterprise';
   const unjoined=isViewer&&r.participation==='available';
   if(isViewer){
    const text={available:'신청 가능',joined:'신청 완료',started:'자료 열람 시작',submitted:'리포트 제출 완료 · 확인 대기',complete:isStaff?'직원 시청 완료':'수료 확인 완료'};
    row.append(el('p',(text[r.participation]||'상태 확인 중')+' · 정원 '+r.capacity+'명'));
   }
   if(unjoined)row.append(button('참여 신청하기',async()=>{await call('join',{id:r.id});status.textContent='신청 완료. 아래에서 영상이나 자료를 열 수 있어요.';await list();}));
   if(!unjoined&&r.files)row.append(button(r.mode==='slides'?'슬라이드 보기':'영상 보기',()=>showAsset(r,0)));
   if(!unjoined&&r.mode==='live')row.append(button('Zoom 참가 주소 보기',async()=>{const x=await call('live',{id:r.id});if(!current())return;clear();const a=el('a','Zoom 열기');a.href=x.url;a.target='_blank';a.rel='noopener noreferrer';detail.append(a);if(isViewer)void list().catch(()=>{});}));
   if(admin&&r.state==='pending'){
    row.append(button('제출된 기업 정보 보기',async()=>{const x=await call('detail',{id:r.id});if(!current())return;clearDetail();detail.append(el('h3','심사 대상 기업 정보'),companyCard(x.publicCompanyProfileDraft||x.publicCompanyProfile)||el('p','제출된 공개 기업 정보가 없어요.'));}));
    const f=el('div');let input;
    if(r.audience!=='clinic'){const l=el('label','지정 수의사 방 번호 ');input=el('input');l.append(input);f.append(l);}
    f.append(button('승인',async()=>{await call('approve',{id:r.id,vetRoom:input?.value?.trim()});await list();}));row.append(f);
   }
   if(admin||room?.kind==='enterprise'){
    const results=button(admin?'제출 리포트 확인':'세미나 결과 리포트',async()=>{await settlement(r);const h=detail.querySelector('h3');if(h){h.tabIndex=-1;focus(h);}});
    results.className='dp-seminar-result-entry';row.append(results);
    if(!admin&&r.mode!=='live')row.append(cloneAction(r));
    if(!admin&&r.state!=='withdrawn')row.append(button('소개 링크·PDF 관리',()=>materialsEditor(r)),button('기업 정보 수정',()=>companyProfileEditor(r)));
    if(admin&&r.companyProfileReviewPending&&r.state==='open')row.append(button('기업 정보 검토',async()=>{const x=await call('detail',{id:r.id});if(!current())return;clearDetail();detail.append(el('h3','세미나 기업 정보 검토'),companyCard(x.publicCompanyProfileDraft)||el('p','공개 기업 정보를 숨기는 요청이에요.'),button('기업 정보 변경 승인',async()=>{await call('company_profile_approve',{id:r.id});clearDetail();await list();}));}));

    if(r.state!=='withdrawn')row.append(button('게시 종료',async()=>{if(!d.defaultView.confirm('이 세미나의 게시를 종료할까요?'))return;await call('withdraw',{id:r.id});clear();await list();}));
   }else if(!unjoined&&r.state==='open'){
    if(!isStaff&&r.participation==='started')row.append(button('참여 리포트 작성',()=>report(r)));
    if(isStaff&&r.participation==='started')row.append(button('직원 시청 완료 표시',async()=>{await call('staff_complete',{id:r.id});await list();}));
    if(!isStaff&&room.kind==='hospital'&&['joined','started','submitted','complete'].includes(r.participation))row.append(button('직원 초대 링크 만들기',()=>invite(r)));
    if(r.participation==='joined')row.append(el('p',isStaff?'자료를 열면 시청 완료를 표시할 수 있어요.':'자료를 열면 참여 리포트를 작성할 수 있어요.'));
    if(!isStaff)row.append(button('샘플·자료·데모·미팅 요청',()=>followup(r)));
   }
   if(!unjoined&&r.state==='open')row.append(button('실시간 질문 보기',()=>questions(r)));
   area.append(row);
  }
 }
 function cloneAction(r){
  let draftId;
  return button('새 회차로 복제',async()=>{
   if(!d.defaultView.confirm('기존 영상·자료·기업 소개만 복제해 새 심사 대기 건을 만들까요? 병원 명단·연락처·리포트·요청은 복제하지 않아요.'))return;
   draftId??=crypto.randomUUID();await call('clone_campaign',{id:r.id,newId:draftId});if(!current())return;
   status.textContent='새 회차를 심사 대기 상태로 만들었어요. 참가자와 결과는 복제하지 않았어요.';await list();
  });
 }
 function existingResources(){
  const box=el('details');box.className='dp-seminar-more';
  box.append(el('summary',viewer?'병원 업무·견적 바로가기':'병원 매칭·견적 바로가기'));
  const group=el('div');group.className='dp-seminar-extras';
  const choices=viewer?[['병원 업무에서 수요·견적 요청','/unified-1225/hospital-work/'],['제품 문의·견적 내역','/unified-1225/community/?view=inquiries'],['내 알림','/unified-1225/work-hub/?view=notifications']]:[['승인된 병원 지원 수요','/unified-1225/support-center/?view=enterprise'],['제품 문의·견적 내역','/unified-1225/community/?view=inquiries'],['내 알림','/unified-1225/work-hub/?view=notifications']];
  for(const [label,destination] of choices){const a=el('a',label);a.href=destination;group.append(a);}
  box.append(group);return box;
 }
 function history(){
  historyBox.replaceChildren();
  historyBox.className='dp-seminar-history';
  const title=el('h3',viewer?'내 참여 내역':'회차별 등록·결과'),label=el('label','조회 월 (선택) '),month=el('input'),results=el('div'),message=el('p');
  month.type='month';label.append(month);message.setAttribute('role','status');title.tabIndex=-1;
  let offset=null,run=0;
  const clock=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium'});
  const more=button('내역 더 보기',()=>loadHistory(false));more.hidden=true;
  const close=button('내역 닫기',()=>{run++;historyBox.replaceChildren();});
  historyBox.append(title,label,message,results,more,close);
  const reportState={joined:'신청',started:'자료 열람',submitted:'리포트 제출',complete:'수료 확인'};
  async function loadHistory(reset){
   const req=++run;if(reset){offset=null;results.replaceChildren();}
   more.hidden=true;message.textContent='내역을 불러오는 중이에요.';
   try{
    const data=await call('history',{month:month.value,offset:offset??0});
    if(!current()||req!==run)return;
    message.textContent=results.childElementCount||data.rows.length?'':'해당 기간에 저장된 내역이 없어요.';
    for(const r of data.rows){
     const item=el('article');const dt=new Date(r.joinedAt||r.created);item.append(el('h4',r.title),el('p',(Number.isFinite(dt.getTime())?clock.format(dt):'')+' · '+(viewer?reportState[r.participation]:({pending:'검토 대기',open:'게시 중',withdrawn:'게시 종료'})[r.state])));
     if(viewer){if(r.requests?.length){item.append(el('p','내 요청: '+r.requests.map(k=>requestNames[k]).filter(Boolean).join(' · ')));item.append(button('요청 처리 상태',async()=>{const x=await call('followup_status_list',{id:r.id});if(current()&&item.isConnected){item.querySelector('.dp-seminar-resources')?.remove();item.append(followupRows(readFollowupRows(x)));}}));}
      if(r.report){const notes=el('details');notes.append(el('summary','내 리포트 보기'));showReport(notes,r);item.append(notes);}
     }else{item.append(button('이 회차 결과 보기',async()=>{await settlement(r);const h=detail.querySelector('h3');if(h){h.tabIndex=-1;focus(h);}}));if(!admin&&r.mode!=='live')item.append(cloneAction(r));}
     results.append(item);
    }
    offset=data.next;more.hidden=offset==null;
   }catch(e){if(current()&&req===run)message.textContent=e.message;}
  }
  month.onchange=()=>void loadHistory(true);
  focus(title);void loadHistory(true);
 }
 if(!isStaff){const openHistory=button(viewer?'내 참여 내역':'회차별 등록·결과',history);openHistory.className='dp-seminar-refresh';pane.append(openHistory,historyBox);if(!admin)pane.append(existingResources());}
 const refresh=button(viewer?'상태 새로고침':'목록 새로고침',list);refresh.className='dp-seminar-refresh';
 if(viewer){pane.append(refresh);player.append(el('p','세미나를 불러오는 중이에요.'));}else pane.insertBefore(refresh,area);
 void list().catch(fail);
 return {dispose(){closed=true;clear();pane.remove();}};
}
