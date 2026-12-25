import {bookingExportBlob} from './booking-export-files.mjs?v=20261129-booking-files';

const states = {pending:'확인 대기', proposed:'시간 제안 중', confirmed:'예약 확정', cancelled:'예약 취소'};
const views = {pending:'확인 대기', today:'오늘 확정', all:'전체 예약'};
const localSlot = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const roomId = /^pair-[a-f0-9]{32}$/;
const formatSlot = value => localSlot.test(value || '') ? value.replace('T',' ') : '';
const matches = (values, value) => Object.hasOwn(values, value);
const postedDate = new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul', year:'numeric',month:'long',day:'numeric'});

function bookingFields(row) {
  const lines = [['아이 이름',row.petName], ['예약 상태',states[row.status]]];
  function addTime(label, value) {
    const time = formatSlot(value);
    if (time) lines.push([label,time]);
  }
  switch (row.status) {
    case 'confirmed':
      addTime('확정 일시', row.confirmedAt || row.slotAt);
      break;
    case 'proposed':
      if (row.confirmedAt) addTime('기존 확정 일시', row.confirmedAt);
      else addTime('희망 일시', row.requestedAt);
      addTime('제안 일시', row.slotAt);
      break;
    case 'cancelled':
      if (row.confirmedAt) addTime('취소된 일시', row.confirmedAt);
      else addTime('희망 일시', row.requestedAt);
      break;
    default:
      addTime('희망 일시', row.requestedAt);
  }
  lines.push(['방문 이유',row.reason]);
  return lines;
}

const speciesNames = {dog:'강아지',cat:'고양이',other:'기타'};
const sexNames = {female:'암컷',male:'수컷',unknown:'잘 모름'};
const neuterNames = {yes:'했어요',no:'안 했어요',unknown:'잘 모름'};
const localDateTime = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});

function includeRecordedTime(rows, label, epoch) {
  if (Number.isSafeInteger(epoch) && epoch > 0 && epoch <= 8640000000000000) {
    rows.push([label,localDateTime.format(epoch)]);
  }
}

function exportSections(row, profiles) {
  if (!Array.isArray(profiles?.pets) || profiles.pets.some(pet=>!pet || typeof pet.name!=='string' || !pet.name.trim())) {
    throw new Error('INVALID_PET_PROFILES');
  }
  const booking = bookingFields(row);
  const requested = formatSlot(row.requestedAt);
  if (requested && !booking.some(([label])=>label==='희망 일시')) booking.splice(2,0,['처음 희망한 일시',requested]);
  includeRecordedTime(booking,'예약 접수 일시',row.createdAt);
  includeRecordedTime(booking,'마지막 변경 일시',row.updatedAt);
  const sections = [
    {title:'진료예약',rows:booking},
    {title:'보호자 정보',rows:[['보호자 이름',row.guardianName],['휴대전화 번호',row.phone]]}
  ];
  for (const [index,pet] of profiles.pets.entries()) {
    const fields = [
      ['아이 이름',pet.name],['종류',speciesNames[pet.species] || '미입력'],
      ['품종',pet.breed || '미입력'],['나이',pet.age ? pet.age+'세' : '미입력'],
      ['성별',sexNames[pet.sex] || '미입력'],['중성화 여부',neuterNames[pet.neuter] || '미입력'],
      ['체중',pet.weight ? pet.weight+'kg' : '미입력']
    ];
    includeRecordedTime(fields,'아이 등록 일시',profiles.registeredAt?.[pet.id]);
    sections.push({title:profiles.pets.length===1?'우리 아이 정보':'우리 아이 정보 '+(index+1),rows:fields});
  }
  if (!profiles.pets.length) sections.push({title:'우리 아이 정보',rows:[['예약에 등록된 아이',row.petName],['상세 정보','공유된 아이 정보가 없습니다.']]});
  return sections;
}

export function mountOwnerCareManagement({host, badge, request, readPets, active, openChat}) {
  const doc = host.ownerDocument;
  function node(tag, label, parent) {
    const el = doc.createElement(tag);
    if (label !== '') el.textContent = label;
    parent.append(el);
    return el;
  }
  function button(label, parent, onClick, primary=false) {
    const el = node('button', label, parent);
    el.type = 'button';
    el.className = primary ? 'gc-button gc-main' : 'gc-button';
    el.onclick = onClick;
    return el;
  }
  function group(parent) {
    const el = node('div','',parent);
    el.className = 'care-management-actions';
    return el;
  }
  function labelField(label, input, parent) {
    const el = node('label',label,parent);
    el.append(input);
    return input;
  }
  function card(parent) {
    const el = node('article','',parent);
    el.className = 'care-management-card';
    return el;
  }
  host.className = 'care-management';
  host.hidden = true;
  node('style',`
    .care-management[hidden]{display:none!important}
    .care-management{margin-block:12px;min-width:0;overflow-wrap:anywhere}
    .care-management h2{margin:8px 0;font-size:1.25rem}
    .care-management h3,.care-management h4{margin:0;font-size:1.03rem}
    .care-management p{margin:.35rem 0}
    .care-management-actions{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:7px 0}
    .care-management .gc-button{margin:0;min-height:44px;white-space:normal}
    .care-management-card,.care-management form{padding:12px;border:1px solid #cbded7;border-radius:10px;background:#fff;margin:8px 0}
    .care-management form{display:grid;gap:8px}
    .care-management label{display:grid;gap:4px;font-weight:600}
    .care-management :is(textarea,input,select){box-sizing:border-box;width:100%;min-width:0;max-width:100%;min-height:44px;padding:8px;border:1px solid #a4b6b0;border-radius:6px;font:inherit;font-size:1rem;background:white;color:#18382f}
    .care-management textarea{resize:vertical}
    .care-management .care-management-state{display:block;color:#1c5d48;font-size:.92rem;font-weight:700}
    .care-management .care-management-body{white-space:pre-wrap}
    .care-management .care-export-label{display:block;margin-top:10px;color:#365748;font-size:.9rem;font-weight:650}
    .care-management [role=status]{color:#26513f}
  `,host);
  const content = node('div','',host);
  const copyResult = doc.createElement('div');
  let copyAttempt = 0;
  let page = '', view = 'pending', feedback, list, pager, filters;
  let generation = 0, badgeGeneration = 0, rows = [], cursor = null, busy = false, draft = null, pendingPost = null;
  let appended = false, firstSnapshot = null, reading = 0;
  function setFeedback(text) { if (feedback) feedback.textContent = text; }
  function updateBadge(records, more) {
    badge.textContent = records.length ? ' ' + records.length + (more ? '+' : '') + '건' : '';
    badge.hidden = records.length === 0;
  }
  async function response(path, options) {
    const res = await request(path, options);
    const payload = await res.json();
    if (!res.ok) {
      const error = new Error(typeof payload?.error === 'string' ? payload.error : 'REQUEST_FAILED');
      error.status = res.status;
      throw error;
    }
    return payload;
  }
  async function refreshBadge() {
    const ticket = ++badgeGeneration, screen=generation;
    try {
      const data = await response('/bookings', {view:'pending'});
      if (!active() || ticket !== badgeGeneration || !Array.isArray(data.bookings)) return;
      updateBadge(data.bookings, data.nextCursor);
      if (page !== 'bookings' || host.hidden || screen!==generation || busy || reading===screen || firstSnapshot===null) return;
      const visible = view === 'pending' ? data : await response('/bookings',{view});
      if (!active() || host.hidden || screen!==generation || ticket!==badgeGeneration || busy || !Array.isArray(visible.bookings)) return;
      if (snapshot(visible)===firstSnapshot) return;
      if (appended || list.contains(doc.activeElement) || list.querySelector('form') || doc.activeElement===pager) {
        setFeedback('예약 목록이 변경됐습니다. 새로고침하면 최신 내역을 볼 수 있습니다.');
        return;
      }
      present(visible,false,true);
    } catch { /* A failed background read must not change the last known count. */ }
  }
  async function load(more=false) {
    if (!page || !active() || (more && !cursor)) return;
    const ticket = ++generation, booking = page === 'bookings';
    reading = ticket;
    setFeedback('불러오는 중…');
    pager.hidden = true;
    try {
      const data = await response(booking ? '/bookings' : '/news', booking ? {view, cursor:more ? cursor : undefined} : {before:more ? cursor : undefined});
      if (!active() || ticket !== generation) return;
      present(data,more,booking);
    } catch {
      if (active() && ticket === generation) {
        setFeedback('목록을 불러오지 못했습니다. 새로고침해 주세요.');
        pager.hidden = !cursor;
      }
    } finally { if (reading===ticket) reading=0; }
  }
  function snapshot(data){return JSON.stringify([data.bookings,data.nextCursor||null]);}
  function present(data,more,booking){
    const entries = booking ? data.bookings : data.items;
    if (!Array.isArray(entries)) throw Error('INVALID_RESPONSE');
    appended=more;
    if (booking&&!more) firstSnapshot=snapshot(data);
    const initial = more ? rows : [];
    rows = [...new Map([...initial, ...entries].map(row => [row.id, row])).values()];
    cursor = booking ? data.nextCursor || null : Number.isSafeInteger(data.nextBefore) ? data.nextBefore : null;
    if (booking && view === 'pending' && !more) {
      badgeGeneration++;updateBadge(rows, cursor);
    }
    list.replaceChildren();
    for (const row of rows) {
      if (booking) showBooking(row);
      else showNews(row);
    }
    pager.hidden = !cursor;
    setFeedback(rows.length ? '' : booking ? (view==='today' ? '오늘 확정된 예약이 없습니다.' : view==='pending' ? '확인 대기 중인 예약이 없습니다.' : '접수된 예약이 없습니다.') : '게시한 병원 소식이 없습니다.');
  }
  function showBooking(row) {
    if (!row || !matches(states,row.status) || !roomId.test(row.roomId)) return;
    const item = card(list);
    node('strong', states[row.status], item).className = 'care-management-state';
    node('h3', row.petName + ' · ' + row.guardianName + ' 보호자님', item);
    node('p','희망 일시 '+formatSlot(row.requestedAt),item);
    if (row.confirmedAt) node('p','확정 일시 '+formatSlot(row.confirmedAt),item);
    if (row.status==='proposed') node('p','제안 일시 '+formatSlot(row.slotAt),item);
    node('p',row.reason,item).className='care-management-body';
    const actions=group(item);
    if (row.status==='pending') button('예약 확정',actions,()=>mutate(row,'confirm'),true);
    if (row.status!=='cancelled') {
      button(row.status==='confirmed'?'시간 변경 제안':'다른 시간 제안',actions,()=>editAction(row,'propose',item));
      button('예약 취소',actions,()=>editAction(row,'cancel',item));
    }
    const chat=button('보호자와 채팅',actions,()=>openChat(row,chat));
    chat.dataset.bookingChat=row.id;
    button('예약 내용 복사',actions,()=>copyBooking(row,item));
    node('span','예약 · 보호자 · 우리 아이 정보',item).className='care-export-label';
    const files=group(item);
    files.setAttribute('role','group');
    files.setAttribute('aria-label','예약·보호자·우리 아이 정보 저장');
    const notice=node('p','',item);
    notice.setAttribute('role','status');
    notice.hidden=true;
    const excel=button('엑셀 저장',files,()=>saveFile('xlsx'));
    const txt=button('텍스트 저장',files,()=>saveFile('txt'));
    async function saveFile(format) {
      const visible=()=>active() && page==='bookings' && !host.hidden && item.isConnected;
      if (!visible() || excel.disabled) return;
      excel.disabled=txt.disabled=true;
      notice.hidden=false;
      notice.textContent='보호자와 아이 정보를 불러오는 중입니다.';
      try {
        const profiles=await readPets(row.roomId);
        if (!visible()) return;
        const file=bookingExportBlob(format,exportSections(row,profiles));
        const win=doc.defaultView;
        const href=win.URL.createObjectURL(file);
        const when=formatSlot(row.requestedAt).replace(/[-: ]/g,'');
        notice.textContent='다운로드가 시작되지 않으면 ';
        const link=node('a','파일 내려받기',notice);
        link.href=href;
        const petName=String(row.petName||'').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,40);
        link.download=['진료예약',petName,when].filter(Boolean).join('_')+'.'+format;
        link.onclick=event=>{if(!visible())event.preventDefault();};
        notice.append('를 눌러 주세요.');
        win.setTimeout(()=>{
          win.URL.revokeObjectURL(href);
          if (notice.contains(link)) { notice.replaceChildren();notice.hidden=true; }
        },60000);
        link.click();
      } catch {
        if (visible()) notice.textContent='예약 파일을 만들지 못했습니다. 저장 버튼을 다시 눌러 주세요.';
      } finally {
        excel.disabled=txt.disabled=false;
      }
    }
  }
  async function copyBooking(row, item) {
    const visible = () => active() && page==='bookings' && !host.hidden && item.isConnected;
    if (!visible()) return;
    const attempt = ++copyAttempt;
    const text = bookingFields(row).map(field=>field.join(' · ')).join('\n');
    copyResult.replaceChildren();
    item.append(copyResult);
    const notice = node('p','',copyResult);
    notice.setAttribute('role','status');
    try {
      await doc.defaultView.navigator.clipboard.writeText(text);
      if (attempt===copyAttempt && visible()) notice.textContent='예약 내용을 복사했습니다.';
    } catch {
      if (attempt!==copyAttempt || !visible()) return;
      notice.textContent='아래 선택된 예약 내용을 직접 복사해 주세요.';
      const field = node('textarea','',copyResult);
      field.setAttribute('aria-label','직접 복사할 예약 내용');
      field.readOnly=true;
      field.rows=5;
      field.value=text;
      field.focus();
      field.select();
    }
  }
  function editAction(row, action, item) {
    item.querySelector('form')?.remove();
    const form=node('form','',item);
    let input;
    if (action==='propose') {
      input=doc.createElement('input');input.type='datetime-local';input.required=true;
      input.value=formatSlot(row.slotAt||row.requestedAt).replace(' ','T');
      labelField('제안할 날짜·시간 (한국 시간)',input,form);
    } else node('p','이 예약을 취소할까요? 보호자에게도 취소로 표시됩니다.',form);
    const actions=group(form);
    const submit=button(action==='propose'?'시간 제안 보내기':'취소 확정',actions,null,true);
    submit.type='submit';
    button('닫기',actions,()=>form.remove());
    form.onsubmit=e=>{e.preventDefault();if(!input||form.reportValidity())void mutate(row,action,input?.value);};
    (input||submit).focus();
  }
  async function mutate(row, action, slotAt) {
    if (!active() || busy) return;
    const ticket=generation;
    busy=true;setFeedback('예약 정보를 저장하는 중…');
    try {
      const payload={action,id:row.id,version:row.version};
      if (action==='propose') payload.slotAt=slotAt;
      await response('/bookings',{method:'POST',body:JSON.stringify(payload),headers:{'content-type':'application/json'}});
      if (!active()) return;
      void refreshBadge();
      if (ticket===generation) {
        await load();
        if (active()&&page==='bookings') setFeedback(action==='confirm'?'예약을 확정했습니다.':action==='cancel'?'예약을 취소했습니다.':'보호자에게 변경 시간을 제안했습니다.');
      }
    } catch (error) {
      if (!active()||ticket!==generation) return;
      if (error.status===409) await load();
      if (active()&&page==='bookings') setFeedback(error.message==='SLOT_TAKEN'?'이미 확정된 예약이 있는 시간입니다. 다른 시간을 제안해 주세요.':error.status===409?'예약 상태가 바뀌었습니다. 최신 내용을 확인해 주세요.':error.status===400?'날짜와 시간을 확인해 주세요.':'예약 처리 결과를 확인하지 못했습니다. 새로고침해 확인해 주세요.');
    } finally { busy=false; }
  }
  function showNews(row) {
    const item=card(list);
    node('strong',row.category,item).className='care-management-state';
    node('h3',row.title,item);
    if (Number.isFinite(row.publishedAt)) node('time',postedDate.format(row.publishedAt),item);
    node('p',row.body,item).className='care-management-body';
  }
  function newsForm() {
    const form=node('form','',content);
    const category=labelField('소식 종류',doc.createElement('select'),form);
    for (const label of ['공지','행사','혜택']) node('option',label,category).value=label;
    const title=labelField('제목',doc.createElement('input'),form);
    title.maxLength=80;title.required=true;
    const body=labelField('내용',doc.createElement('textarea'),form);
    body.maxLength=1000;body.rows=4;body.required=true;
    if (draft) { category.value=draft.category;title.value=draft.title;body.value=draft.body; }
    function remember(){draft={category:category.value,title:title.value,body:body.value};}
    form.oninput=remember;
    const actions=group(form);
    const send=button('병원 소식 게시',actions,null,true);
    send.type='submit';
    form.onsubmit=async e=>{
      e.preventDefault();
      if (!active()||busy||!form.reportValidity()) return;
      remember();
      const data={category:draft.category,title:draft.title.trim(),body:draft.body.trim()};
      if (!data.title||!data.body) {setFeedback('제목과 내용을 입력해 주세요.');return;}
      const fingerprint=JSON.stringify(data);
      if (pendingPost?.fingerprint!==fingerprint) pendingPost={fingerprint,requestId:doc.defaultView.crypto.randomUUID()};
      const requestId=pendingPost.requestId;
      busy=true;send.disabled=category.disabled=title.disabled=body.disabled=true;
      const ticket=generation;
      try {
        await response('/news',{method:'POST',body:JSON.stringify({action:'publish',requestId,...data}),headers:{'content-type':'application/json'}});
        if (!active()) return;
        draft=null;pendingPost=null;
        if (page==='news') {
          open('news');setFeedback('병원 소식을 게시했습니다.');
        }
      } catch {
        if (active()&&ticket===generation) setFeedback('게시 결과를 확인하지 못했습니다. 다시 누르면 같은 글의 게시 여부를 확인합니다.');
      } finally {busy=false;send.disabled=category.disabled=title.disabled=body.disabled=false;}
    };
  }
  function open(next) {
    generation++;page=next;host.hidden=!page;
    content.replaceChildren();rows=[];cursor=null;firstSnapshot=null;appended=false;
    if (!page) return;
    const booking=page==='bookings';
    node('h2',booking?'예약 관리':'우리 병원 소식',content);
    if (booking) {
      filters=group(content);
      filters.setAttribute('aria-label','예약 구분');
      for (const [key,label] of Object.entries(views)) {
        const item=button(label,filters,()=>{if(view!==key){view=key;open('bookings');}});
        item.setAttribute('aria-pressed',String(view===key));
        item.classList.toggle('gc-main',view===key);
      }
    } else newsForm();
    feedback=node('p','',content);feedback.setAttribute('role','status');
    list=node('div','',content);
    pager=button('더 보기',content,()=>{void load(true);});pager.hidden=true;
    void load();
  }
  return {open, refresh:()=>load(), refreshBadge};
}
