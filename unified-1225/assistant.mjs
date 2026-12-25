import {attachDictation} from './assets/care25-r1/dictation-v108.mjs';
import {voiceSchedule,upcomingEvents} from './assistant-voice-schedule.mjs?v=1';
const api = '/functions/v1/personal-assistant-core/assistant';
const kinds = { EVENT: '일정', TASK: '할 일', PERSON: '중요한 사람' };
const states = { ACTIVE: '진행 중', COMPLETED: '완료', CANCELLED: '취소' };

export async function mount(panel, client) {
  panel.innerHTML = `
    <h3>내 개인비서</h3>
    <p><a href="/unified-1225/community/?view=desk">소모임 일정·저장한 자료 모아보기</a></p>
    <section class="assistant-voice-card" aria-label="음성 일정 등록">
      <h4>말로 일정 등록</h4>
      <p>“내일 오후 두 시에 장비 데모”처럼 말씀해 주세요. 글과 날짜·시간을 확인한 뒤 저장할 수 있어요.</p>
      <label>말한 글 확인<textarea data-voice-draft rows="2" maxlength="500" placeholder="여기에 직접 쓰거나 키보드 마이크를 쓸 수도 있어요."></textarea></label>
      <div class="controls"><button type="button" data-voice-mic aria-pressed="false">말로 쓰기</button><button type="button" data-voice-apply>일정 칸 채우기</button></div>
      <p data-voice-status role="status">말로 쓰기는 브라우저 음성 인식을 사용해요. 음성 파일은 닥터펫에 저장하지 않아요.</p>
    </section>
    <form method="post">
      <div class="fields">
        <label>종류 <select name="kind"><option value="EVENT">일정</option><option value="TASK">할 일</option><option value="PERSON">중요한 사람</option></select></label>
        <label>제목 <input name="title" required maxlength="120"></label>
        <label>날짜 <input type="date" name="date" required></label>
        <label>시간 <input type="time" name="time" value="09:00"></label>
        <label class="wide">메모 <textarea name="notes" rows="3" maxlength="4000"></textarea></label>
        <label class="check wide"><input type="checkbox" name="confirmed" required> 나만 볼 수 있게 저장합니다.</label>
      </div>
      <div class="controls"><button type="submit" class="primary">저장</button><button type="button" id="assistant-cancel-edit" hidden>편집 취소</button></div>
    </form>
    <p class="status" role="status"></p>
    <div class="controls"><button type="button" id="assistant-reload">목록 새로고침</button></div>
    <section class="assistant-upcoming" aria-label="다가오는 일정"><h4>다가오는 일정 · 7일</h4><ul data-assistant-upcoming></ul></section>
    <ul class="records" aria-label="내 기록"></ul>
  `;
  const d=panel.ownerDocument,win=d.defaultView;
  if(!d.querySelector('[data-assistant-voice-style]')){
   const css=d.createElement('link');css.rel='stylesheet';css.href=new URL('./assistant-voice.css?v=1',import.meta.url).href;css.dataset.assistantVoiceStyle='1';d.head.append(css);
  }
  const form = panel.querySelector('form');
  const fields = form.elements;
  const status = panel.querySelector('.status');
  const list = panel.querySelector('.records');
  const save = form.querySelector('[type=submit]');
  const reload = panel.querySelector('#assistant-reload');
  const cancelEdit = panel.querySelector('#assistant-cancel-edit');
  let editing = null;
  let pending = null;
  let busy = false,voiceActive=false,voicePrepared=false,alive=true;
  const voice=panel.querySelector('[data-voice-draft]'), mic=panel.querySelector('[data-voice-mic]');
  const apply=panel.querySelector('[data-voice-apply]'), hint=panel.querySelector('[data-voice-status]');
  const agenda=panel.querySelector('[data-assistant-upcoming]');
  const hasSpeech=typeof(win.SpeechRecognition||win.webkitSpeechRecognition)==='function'&&!/SamsungBrowser|KAKAOTALK/i.test(win.navigator.userAgent);
  if(!hasSpeech){mic.hidden=true;hint.textContent='이 브라우저에서는 입력칸을 누르고 키보드 마이크로 말하거나 직접 입력해 주세요.';}
  const dictation=attachDictation({button:mic,draft:voice,api:win,
   isRecording:()=>!alive||busy||!panel.isConnected,
   hint:text=>{if(alive)hint.textContent=text;},
   setBusy:value=>{voiceActive=value;voice.readOnly=value;apply.disabled=value;save.disabled=busy||value;},
  });
  const observer=new win.MutationObserver(()=>{if(!panel.isConnected)cleanup();});
  function cleanup(){if(!alive)return;alive=false;observer.disconnect();dictation.cancel();}
  observer.observe(d.documentElement,{childList:true,subtree:true});
  apply.onclick=()=>{
   if(!alive||busy||voiceActive||!voice.value.trim())return;
   if(editing){hint.textContent='지금 편집 중인 기록이 있어요. 먼저 저장하거나 편집을 취소해 주세요.';return;}
   const x=voiceSchedule(voice.value);
   if(!voicePrepared&&[fields.title.value,fields.date.value,fields.notes.value].some(v=>v.trim())){
    hint.textContent='기존 입력을 먼저 저장하거나 비운 뒤 일정 칸을 채워 주세요.';return;
   }
   fields.kind.value='EVENT';fields.title.value=x.title;fields.date.value=x.date;fields.time.value=x.time;
   fields.confirmed.checked=false;voicePrepared=true;updateDateRequirement();
   hint.textContent=x.date&&x.time?'일정 칸을 채웠어요. 날짜·시간과 제목을 확인하고 저장해 주세요.':'확실한 항목만 넣었어요. 비어 있는 날짜·시간과 제목을 직접 확인해 주세요.';
   (x.date?(x.time?fields.title:fields.time):fields.date).focus();
  };

  function updateDateRequirement() {
    fields.date.required = fields.kind.value === 'EVENT';
    fields.time.required=voicePrepared&&fields.kind.value==='EVENT';
  }

  function reset() {
    editing = null;
    pending = null;
    voicePrepared=false;
    form.reset();
    fields.kind.disabled = false;
    save.textContent = '저장';
    cancelEdit.hidden = true;
    updateDateRequirement();
  }

  function edit(record) {
    if (busy) return;
    voicePrepared=false;editing = record;
    fields.kind.value = record.kind;
    fields.kind.disabled = true;
    fields.title.value = record.title;
    fields.date.value = record.body?.date ?? '';
    fields.time.value = record.body?.time ?? '09:00';
    fields.notes.value = record.body?.notes ?? '';
    fields.confirmed.checked = false;
    cancelEdit.hidden = false;
    save.textContent = '변경 저장';
    updateDateRequirement();
    fields.title.focus();
  }

  function render(records) {
    if(!alive)return;
    list.replaceChildren();agenda.replaceChildren();
    const upcoming=upcomingEvents(records);
    for(const record of upcoming){
     const item=d.createElement('li'),button=d.createElement('button');button.type='button';button.textContent=[record.body.date,record.body.time,record.title].filter(Boolean).join(' · ');button.addEventListener('click',()=>edit(record));item.append(button);agenda.append(item);
    }
    if(!upcoming.length){const item=d.createElement('li');item.textContent='등록된 일정이 없어요.';agenda.append(item);}
    if (!records.length) {
      const item = document.createElement('li');
      item.textContent = '저장된 기록이 없습니다.';
      list.append(item);
    }
    for (const record of records) {
      const item = document.createElement('li');
      item.className = 'record';
      const heading = document.createElement('strong');
      heading.textContent = record.title;
      const meta = document.createElement('p');
      meta.className = 'record-meta';
      meta.textContent = [
        kinds[record.kind],
        record.body?.date && [record.body.date, record.body.time].filter(Boolean).join(' '),
        states[record.state],
      ].filter(Boolean).join(' · ');
      item.append(heading, meta);
      if (record.body?.notes) {
        const notes = document.createElement('p');
        notes.textContent = record.body.notes;
        item.append(notes);
      }
      if (record.state === 'ACTIVE') {
        const actions = document.createElement('div');
        actions.className = 'controls';
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = '편집';
        button.addEventListener('click', () => edit(record));
        actions.append(button);
        item.append(actions);
      }
      list.append(item);
    }
  }

  async function read() {
    const response = await client.request(api + '/entries');
    if (!Array.isArray(response?.data)) throw new Error('기록 목록을 확인할 수 없습니다.');
    render(response.data);
  }

  async function run(work) {
    if (busy||!alive) return;
    busy = true;
    mic.disabled=true;apply.disabled=true;
    save.disabled = true;
    reload.disabled = true;
    cancelEdit.disabled = true;
    try { await work(); }
    catch (error) { status.textContent = error instanceof TypeError ? '개인비서에 연결할 수 없습니다.' : error.message; }
    finally {
      busy = false;
      save.disabled = voiceActive;
      mic.disabled=false;apply.disabled=voiceActive;
      reload.disabled = false;
      cancelEdit.disabled = false;
    }
  }

  fields.kind.addEventListener('change', updateDateRequirement);
  cancelEdit.addEventListener('click', reset);
  reload.addEventListener('click', () => run(async () => {
    await read();
    status.textContent = '목록을 불러왔습니다.';
  }));
  form.addEventListener('submit', event => {
    event.preventDefault();
    if(voiceActive||!form.reportValidity())return;
    void run(async () => {
      const body = {
        ...(editing?.body ?? {}),
        title: fields.title.value.trim(),
        date: fields.date.value || null,
        time: fields.time.value || '09:00',
        notes: fields.notes.value,
        timezone: editing?.body?.timezone ?? 'Asia/Seoul',
      };
      const command = editing
        ? { action: 'UPDATE', entryId: editing.id, expectedVersion: editing.version, confirmed: true, body }
        : { action: 'SAVE', kind: fields.kind.value, confirmed: true, body };
      const fingerprint = JSON.stringify(command);
      if (pending?.fingerprint !== fingerprint) pending = { fingerprint, key: crypto.randomUUID() };
      const response = await client.request(api + '/commands', { method: 'POST', body: command, requestKey: pending.key });
      if (!response?.data?.entryId) throw new Error('저장 결과를 확인할 수 없습니다. 같은 내용으로 다시 시도해 주세요.');
      if(voicePrepared){voice.value='';hint.textContent='일정이 저장됐어요.';}
      reset();
      status.textContent = '저장했습니다.';
      try { await read(); }
      catch { status.textContent = '저장했습니다. 목록 새로고침을 눌러 주세요.'; }
    });
  });
  await run(read);
  return cleanup;
}
