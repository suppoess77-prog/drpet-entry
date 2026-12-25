import {PILOT_OWNER_ROOM} from '../login/owner-homepage-entry.mjs';

export function useSingleOwnerOfferwall(room) {
  return room?.kind === 'hospital' && room.isOwner === true && room.roomId === PILOT_OWNER_ROOM;
}

export function officialTrialUrl(answer) {
  if (answer.status !== 'OWNER_TEST_LAUNCH' || answer.mode !== 'TEST_ONLY' || answer.cashWithdrawalEnabled !== false) throw Error();
  const url = new URL(answer.url);
  if (url.origin !== 'https://api3.tnkfactory.com' || url.pathname !== '/tnk/offerwall.web.main' ||
      url.username || url.password || url.hash || [...url.searchParams].length !== 2 ||
      !/^[\w-]{1,36}$/.test(url.searchParams.get('app_id') || '') ||
      !/^ow_[a-f0-9]{32}$/.test(url.searchParams.get('md_user_nm') || '')) throw Error();
  return url.href;
}

export function mountOwnerTnkTest(host, {room, client, isCurrent}) {
  const doc = host.ownerDocument, win = doc.defaultView;
  const home = host.querySelector('.dp-main .dr-room-home, .dp-main .hospital-zip-home');
  if (!home || room.kind !== 'hospital' || !room.isOwner || !client?.signedIn || !client.accountId) return;
  const hero = home.querySelector(':scope > #hzip-welcome, :scope > #dr-room-home, :scope > .dr-home-top > #dr-room-home');
  const demo = useSingleOwnerOfferwall(room);
  const explicitTrial = new URL(win.location.href).searchParams.get('ownerTnkTest') === '1';
  if (!demo && !explicitTrial) {
    const params = new URLSearchParams({role:'HOSPITAL_OWNER',roomId:room.roomId,ownerTnkTest:'1'});
    const publicList = home.querySelector('.tnk-preview');
    const entry = doc.createElement('a');
    entry.href = '/unified-1225/login/?'+params.toString();
    entry.className = 'secondary tnk-owner-entry';
    const label = doc.createElement('span');
    const title = doc.createElement('strong');
    const detail = doc.createElement('small');
    title.textContent = '원장방 TNK 시험';
    detail.textContent = '기존에 승인된 시험 계정 전용';
    label.append(title, detail);
    const art = doc.createElement('img');
    art.src = '/unified-1225/home/assets/tnk-benefits-card.svg';
    art.alt = '';
    art.width = 88;
    art.height = 65;
    entry.append(label, art);
    if (publicList) publicList.after(entry);
    else if (hero) hero.after(entry);
    else home.prepend(entry);
    return () => entry.remove();
  }
  const panel = doc.createElement('section');
  panel.tabIndex = -1;
  panel.className = 'panel section';
  panel.setAttribute('aria-label',demo ? '나의 부업 코너' : '원장용 TNK 시험');
  const heading = doc.createElement('h2');
  heading.textContent = demo ? '나의 부업 코너' : '닥터펫 오퍼월 · 원장 시험';
  const note = doc.createElement('p');
  note.setAttribute('role','status');
  const ad = doc.createElement('button'), refresh = doc.createElement('button');
  ad.type = refresh.type = 'button';
  ad.className = 'primary'; refresh.className = 'secondary';
  const actionLabel = demo ? '부업 미션 참여하기' : 'TNK 광고 목록 열기';
  ad.textContent = actionLabel;
  refresh.textContent = demo ? '나의 적립 내역 보기' : '적립 내역 조회';
  ad.disabled = true;
  const history = doc.createElement('output');
  history.setAttribute('aria-live','polite');
  history.hidden = true;
  let historyOpen = false;
  const connection = demo ? doc.createElement('span') : null;
  const showConnection = (label,state) => {
    if (!connection) return;
    connection.textContent = label;
    connection.setAttribute('data-state',state);
  };
  if (demo) {
    panel.classList.add('dp-owner-benefit-demo');
    panel.setAttribute('data-owner-benefit-demo','');
    const layout = doc.createElement('div'), copy = doc.createElement('div');
    layout.className = 'dp-owner-benefit-layout';
    connection.className = 'dp-owner-link-status';
    connection.setAttribute('role','status');
    showConnection('시험 연결 확인 중','checking');
    const line = doc.createElement('p');
    line.textContent = '관심 있는 미션을 골라 참여하고, 쌓인 포인트를 확인해 보세요.';
    const actions = doc.createElement('div');
    actions.className = 'dp-owner-benefit-actions';
    actions.append(ad,refresh);
    copy.append(connection, heading, line, actions);
    const examples = doc.createElement('section');
    examples.className = 'dp-owner-benefit-examples';
    examples.setAttribute('aria-label','혜택 예시');
    const exampleHeading = doc.createElement('div');
    exampleHeading.className = 'dp-owner-benefit-example-head';
    const exampleTitle = doc.createElement('h3');
    exampleTitle.textContent = '혜택 예시';
    const pause = doc.createElement('button');
    pause.type = 'button';
    pause.textContent = '움직임 멈추기';
    pause.setAttribute('aria-pressed','false');
    pause.onclick = () => {
      const paused = pause.getAttribute('aria-pressed') !== 'true';
      examples.classList.toggle('is-paused',paused);
      panel.classList.toggle('is-paused',paused);
      pause.setAttribute('aria-pressed',String(paused));
      pause.textContent = paused ? '움직임 다시 켜기' : '움직임 멈추기';
    };
    exampleHeading.append(exampleTitle,pause);
    const list = doc.createElement('ul');
    for (const [symbol, title, description] of [
      ['✦','룰렛','오늘의 혜택 돌려보기'],
      ['✓','출석 체크','하루 한 번 챙기는 혜택'],
      ['◈','하루 체험','새로운 서비스 둘러보기'],
    ]) {
      const row = doc.createElement('li'), icon = doc.createElement('span');
      const text = doc.createElement('div'), name = doc.createElement('strong'), detail = doc.createElement('small');
      icon.textContent = symbol;
      icon.setAttribute('aria-hidden','true');
      name.textContent = title; detail.textContent = description;
      text.append(name,detail); row.append(icon,text); list.append(row);
    }
    const disclaimer = doc.createElement('p');
    disclaimer.className = 'dp-owner-benefit-example-note';
    disclaimer.textContent = '화면 예시입니다. 실제 혜택은 광고 목록에서 확인하세요.';
    const roulette = doc.createElement('div');
    roulette.className = 'dp-owner-roulette';
    const rouletteLabel = doc.createElement('p');
    rouletteLabel.className = 'dp-owner-roulette-label';
    rouletteLabel.textContent = '적립 룰렛 시연 · 실제 수익 아님';
    const windowEl = doc.createElement('div'), reel = doc.createElement('div');
    windowEl.className = 'dp-owner-roulette-window';
    windowEl.setAttribute('aria-hidden','true');
    reel.className = 'dp-owner-roulette-reel';
    for (const value of ['1만 원','10만 원','100만 원','1,000만 원','1억 원','1만 원']) {
      const amount = doc.createElement('span');
      amount.textContent = value;
      reel.append(amount);
    }
    windowEl.append(reel);
    roulette.append(rouletteLabel,windowEl);
    examples.append(exampleHeading,roulette,list,disclaimer);
    layout.append(copy, examples);
    history.id = 'dp-owner-benefit-history';
    refresh.setAttribute('aria-controls',history.id);
    refresh.setAttribute('aria-expanded','false');
    const style = doc.createElement('style');
    style.textContent = `.dp-owner-benefit-demo{margin:1rem 0 1.35rem;padding:clamp(1.1rem,3vw,1.85rem);border:2px solid #3b82f6;border-radius:1.35rem;background:linear-gradient(125deg,#1e3a8a 0%,#1e3a8a 100%) padding-box,conic-gradient(from var(--dp-owner-border-angle,0deg),#1d4ed8 0%,#6fa3f7 37%,#d6e4ff 49%,#3b82f6 58%,#1d4ed8 90%) border-box;border-color:transparent;animation:dp-owner-border-ring 5s linear infinite;color:#f1f6ff;box-shadow:0 10px 28px #1e3a8a20;scroll-margin-top:1rem}
.dp-owner-benefit-layout{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(16rem,.85fr);align-items:center;gap:clamp(1rem,4vw,2.5rem)}.dp-owner-benefit-demo h2{color:#fff;font-size:clamp(1.35rem,4vw,2rem);line-height:1.2;margin:.65rem 0 .4rem}.dp-owner-benefit-demo p{font-size:1rem;line-height:1.55;margin:.4rem 0;color:#e8f0ff}.dp-owner-benefit-actions{display:flex;flex-wrap:wrap;gap:.6rem;margin-top:1.1rem}.dp-owner-benefit-actions button{flex:1 1 176px;min-height:46px;border-radius:.75rem;padding:.65rem .9rem;font-size:1rem;font-weight:750}.dp-owner-benefit-actions .primary{min-height:54px;background:linear-gradient(112deg,#fde277,#ffb967 50%,#ff9fcb);color:#0b1324;border:1px solid #fff1bf;box-shadow:0 4px 18px #ffac7266;font-size:1.03rem}.dp-owner-benefit-actions .primary:not(:disabled):hover{filter:brightness(1.09)}.dp-owner-benefit-actions .secondary{background:transparent;color:#fff;border:1px solid #6fa3f7}.dp-owner-benefit-actions button:focus-visible{outline:3px solid #98f4c5;outline-offset:3px}.dp-owner-benefit-actions .primary:disabled{opacity:.55;cursor:not-allowed}.dp-owner-benefit-demo output:not([hidden]){display:block;border-top:1px solid #2563eb;color:#fff;margin-top:.8rem;padding-top:.7rem}
.dp-owner-benefit-examples{padding:1rem;border-radius:1.1rem;background:#ffffff0c;border:1px solid #ffffff32}.dp-owner-benefit-example-head{display:flex;flex-wrap:wrap;gap:.35rem .75rem;align-items:center;justify-content:space-between}.dp-owner-benefit-example-head h3{margin:0;color:#fff;font-size:1.05rem}.dp-owner-benefit-example-head button{background:transparent;border:0;color:#f1f6ff;text-decoration:underline;font-size:.875rem;padding:.55rem .2rem;cursor:pointer}.dp-owner-benefit-example-head button:focus-visible{outline:2px solid #a8eed1}.dp-owner-benefit-examples ul{margin:.45rem 0 .7rem;padding:0;list-style:none;display:grid;gap:.5rem}.dp-owner-benefit-examples li{display:flex;align-items:center;gap:.7rem;padding:.55rem .65rem;border-radius:.65rem;background:#ffffff0f;color:#fff;animation:dp-owner-benefit-spotlight 9s ease-in-out infinite}.dp-owner-benefit-examples li:nth-child(2){animation-delay:-6s}.dp-owner-benefit-examples li:nth-child(3){animation-delay:-3s}.dp-owner-benefit-examples.is-paused li,.dp-owner-benefit-examples.is-paused .dp-owner-roulette-reel{animation-play-state:paused}.dp-owner-benefit-examples li>span{display:grid;place-items:center;flex:0 0 2.1rem;height:2.1rem;border-radius:.6rem;background:#d6e4ff;color:#1e3a8a;font-weight:800}.dp-owner-benefit-examples li:nth-child(2)>span{background:#a8eed1;color:#203a33}.dp-owner-benefit-examples li:nth-child(3)>span{background:#ffe19d;color:#1e3a8a}.dp-owner-benefit-examples li small{display:block;color:#e8f0ff;font-size:.875rem}.dp-owner-benefit-demo .dp-owner-benefit-example-note{font-size:.875rem;color:#e8f0ff}.dp-owner-benefit-demo p:empty{display:none}
#app :is(.dr-owner-room,.dr-vet-room) .dr-home-top:has(>[data-owner-benefit-demo]){grid-template-columns:minmax(0,1fr)}.dr-home-top>[data-owner-benefit-demo]{min-width:0;margin:.15rem 0}.dp-owner-link-status{display:inline-flex;align-items:center;border-radius:2rem;padding:.3rem .65rem;background:#1d4ed8;color:#e8f0ff;font-size:.875rem;font-weight:750}.dp-owner-link-status[data-state=on]{background:#214840;color:#ccffe5}.dp-owner-link-status[data-state=off]{background:#51344c;color:#ffe4ef}
.dp-owner-roulette{margin:.35rem 0 .8rem;border-radius:.8rem;border:1px solid #a8c5fb;background:#1e3a8a;text-align:center;padding:.55rem .4rem .65rem}.dp-owner-benefit-demo .dp-owner-roulette-label{font-size:.875rem;color:#e8f0ff;margin:0}.dp-owner-roulette-window{height:2.8rem;overflow:hidden}.dp-owner-roulette-reel{animation:dp-owner-roulette 12s infinite}.dp-owner-roulette-reel span{display:block;height:2.8rem;line-height:2.8rem;color:#ffe7ad;font-size:clamp(1.45rem,5vw,2.05rem);font-weight:850;white-space:nowrap;font-variant-numeric:tabular-nums}@keyframes dp-owner-roulette{0%,13%{transform:translateY(0)}19%,30%{transform:translateY(-2.8rem)}36%,47%{transform:translateY(-5.6rem)}53%,64%{transform:translateY(-8.4rem)}70%,92%{transform:translateY(-11.2rem)}100%{transform:translateY(-14rem)}}
@property --dp-owner-border-angle{syntax:'<angle>';inherits:false;initial-value:0deg}@keyframes dp-owner-border-ring{to{--dp-owner-border-angle:360deg}}.dp-owner-benefit-demo.is-paused{animation-play-state:paused}@keyframes dp-owner-benefit-spotlight{0%,32%,100%{transform:translateX(0);background:#ffffff0f}10%,23%{transform:translateX(4px);background:#6fa3f745}}@media(max-width:660px){.dp-owner-benefit-layout{grid-template-columns:minmax(0,1fr)}}@media(prefers-reduced-motion:reduce){.dp-owner-benefit-demo,.dp-owner-benefit-examples li,.dp-owner-roulette-reel{animation:none}.dp-owner-benefit-example-head button{display:none}}`;
    panel.append(style,layout,note,history);
    const tile = home.querySelector('#hzip-benefits [data-page="homepage"]')?.closest('.hzip-service-card');
    const calendar = home.querySelector(':scope > .dr-home-top > [data-dr-home-calendar], :scope > [data-dr-home-calendar]');
    const after = tile || home.querySelector(':scope > .dr-home-top') || hero;
    if (calendar) calendar.before(panel);
    else if (after) after.after(panel);
    else home.prepend(panel);
  } else {
    panel.append(heading,note,ad,refresh);
    if (hero) hero.after(panel);
    else home.prepend(panel);
  }
  const life = new AbortController(), account = client.accountId;
  const current = () => !life.signal.aborted && panel.isConnected && isCurrent() && client.signedIn && client.accountId === account;
  let epoch = 0, starting = false;
  const request = operation => client.ownerTnkTestRequest(room.roomId, operation, life.signal);
  async function read() {
    if (!current() || starting) return;
    const id = ++epoch;
    ad.disabled = true;
    ad.textContent = actionLabel;
    showConnection('시험 연결 확인 중','checking');
    if (historyOpen) history.textContent = '내역을 확인하고 있습니다.';
    note.textContent = '원장 계정의 시험 적립 내역을 조회하고 있습니다.';
    try {
      const response = await request('status');
      if (!current() || id !== epoch) return;
      if (response.status === 401 || response.status === 403) {
        showConnection('시험 연결 OFF · 권한 필요','off');
        note.textContent = '이 방의 지정 시험 원장 계정으로 로그인해 주세요.';
        if (historyOpen) history.textContent = '시험 권한이 있는 계정에서만 확인할 수 있습니다.';
        return;
      }
      const data = await response.json().catch(() => null);
      if (!current() || id !== epoch) return;
      if (response.status === 503 && data?.state === 'TEST_NOT_CONFIGURED') {
        showConnection('시험 연결 OFF · 준비 중','off');
        note.textContent = '참여 가능한 광고 준비 중입니다. 시험 포인트는 아직 확인할 수 없습니다.';
        if (historyOpen) history.textContent = '시험 적립 내역을 확인할 수 없습니다.';
        return;
      }
      if (!response.ok || data?.state !== 'OWNER_TEST_STATUS' || !Number.isSafeInteger(data.records) || data.records < 0 ||
          !Number.isSafeInteger(data.points) || data.points < 0 || (data.records === 0 && data.points !== 0) || typeof data.canLaunch !== 'boolean' ||
          (data.campaignReady !== undefined && typeof data.campaignReady !== 'boolean')) throw Error();
      ad.disabled = !data.canLaunch;
      showConnection(data.canLaunch ? '시험 연결 ON · 목록 열기' : '시험 연결 OFF · 준비 중',data.canLaunch ? 'on' : 'off');
      const totals = '시험 적립 '+data.records+'건 · '+data.points+'포인트';
      if (demo) {
        note.textContent = data.canLaunch ? '' : '참여 가능한 광고 준비 중입니다.';
        if (historyOpen) history.textContent = totals;
      } else note.textContent = 'TNK '+totals;
      if (!demo && !data.canLaunch && !data.records) {
        note.append(doc.createElement('br'), '참여 가능한 광고 준비 중입니다.');
      }
      if (!ad.disabled && data.campaignReady === false) {
        if (!demo) ad.textContent = '시험 광고 목록 보기';
        if (demo) note.textContent = '지금은 목록만 확인해 주세요.';
        else note.append(doc.createElement('br'), '공식 시험 광고 확인 중입니다. 지금은 목록만 확인해 주세요.');
      }
    } catch {
      if (current() && id===epoch) {
        showConnection('시험 연결 확인 불가','checking');
        note.textContent = '시험 상태를 불러오지 못했습니다. 다시 조회해 주세요.';
        if (historyOpen) history.textContent = '시험 적립 내역을 불러오지 못했습니다.';
      }
    }
  }
  ad.onclick = async () => {
    if (ad.disabled || starting || !current()) return;
    starting = true; ++epoch; ad.disabled = true;
    try {
      const response = await request('launch');
      if (!current()) return;
      const data = await response.json().catch(() => null);
      if (!current()) return;
      if (response.status === 409 && data?.state === 'TEST_PAUSED') {
        showConnection('시험 연결 OFF · 일시 중지','off');
        note.textContent = '참여 가능한 광고 준비 중입니다.'; return;
      }
      if (!response.ok || !data) throw Error();
      const href = officialTrialUrl(data);
      if (!current()) return;
      const link = doc.createElement('a');
      link.href = href; link.rel = 'noreferrer'; link.referrerPolicy = 'no-referrer';
      panel.append(link); link.click(); link.remove();
    } catch {
      if (current()) note.textContent = '시험 광고를 열지 못했습니다. 적립 내역을 다시 조회해 주세요.';
    } finally { starting = false; }
  };
  refresh.onclick = () => {
    if (!current() || starting) return;
    if (demo) {
      historyOpen = true; history.hidden = false;
      refresh.setAttribute('aria-expanded','true');
    }
    void read();
  };
  win.addEventListener('pageshow', event => { if (event.persisted) void read(); }, {signal:life.signal});
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden) void read(); }, {signal:life.signal});
  // The explicit trial link returns to the trial panel, not the public
  // catalog. Do not open vendor pages until the authorized owner taps again.
  const reveal = explicitTrial ? win.requestAnimationFrame(() => {
    if (!current()) return;
    panel.focus({preventScroll:true});
    panel.scrollIntoView({block:'start'});
  }) : null;
  void read();
  return () => { life.abort(); if (reveal !== null) win.cancelAnimationFrame(reveal); panel.remove(); };
}
