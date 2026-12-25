import {readOperatingPerformance} from '../performance-view.mjs';

const monthPattern = /^[0-9]{4}-(0[1-9]|1[0-2])$/;

function monthBounds(value) {
  if (typeof value !== 'string' || !monthPattern.test(value)) return null;
  const year = Number(value.slice(0, 4)), month = Number(value.slice(5));
  if (year < 1 || year > 9998) return null;
  const start = new Date(0), end = new Date(0);
  start.setUTCFullYear(year, month - 1, 1); start.setUTCHours(-9, 0, 0, 0);
  end.setUTCFullYear(year, month, 1); end.setUTCHours(-9, 0, 0, 0);
  return {start:start.getTime(), end:end.getTime()};
}

function currentMonth(now) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone:'Asia/Seoul', year:'numeric', month:'2-digit',
  }).formatToParts(new Date(now()));
  const value = parts.find(p => p.type === 'year').value.padStart(4, '0') + '-' +
    parts.find(p => p.type === 'month').value;
  if (!monthBounds(value)) throw Error('INVALID_CURRENT_MONTH');
  return value;
}

// The caller supplies its existing authenticated transport and calls load/clear
// on every account transition. No member identifier is sent as a query value.
export function mountOperatingPerformancePane({root, client, request, now=Date.now} = {}) {
  if (!root?.ownerDocument || !client || typeof request !== 'function' || typeof now !== 'function')
    throw Error('INVALID_PERFORMANCE_MOUNT');
  const doc = root.ownerDocument;
  const element = (tag, text, parent, attrs={}) => {
    const node = doc.createElement(tag);
    if (text !== null) node.textContent = text;
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (parent) parent.append(node);
    return node;
  };
  const section = element('section', null, null, {'aria-label':'내 추천 실적'});

  element('h2', '내 추천 실적', section);
  const form = element('form', null, section);

  const label = element('label', '조회 월 ', form);
  const month = element('input', null, label, {
    type:'month', min:'0001-01', max:'9998-12', required:'', placeholder:'YYYY-MM',
  });
  month.value = currentMonth(now);

  const refresh = element('button', '실적 새로고침', form, {type:'submit'});

  const status = element('p', '', section, {role:'status', 'aria-live':'polite', 'aria-atomic':'true'});
  const results = element('div', null, section, {'data-performance-results':''});
  results.hidden = true;
  const table = element('table', null, results);

  const caption = element('caption', '', table);

  const header = element('tr', null, element('thead', null, table));
  for (const title of ['단계', '전체 추천 인원', '선택 월 연결', '연결 시점 미확인']) {
    element('th', title, header, {scope:'col'});

  }
  const rows = element('tbody', null, table);
  const foot = element('tfoot', null, table);
  const explanation = element('p', '', results, {'data-connection-note':''});
  element('h3', '내 포인트', results);
  element('p', '적립 내역 연결 준비 중', results);
  const points = element('dl', null, results);

  for (const title of ['선택 월 적립', '누적 적립', '현재 포인트']) {
    element('dt', title, points);
    element('dd', '—', points);
  }
  root.replaceChildren(section);
  let controller, disposed = false;
  const account = () => client.signedIn && typeof client.accountId === 'string' && client.accountId ? client.accountId : null;
  function clear() {
    controller?.abort(); controller = null;
    rows.replaceChildren(); foot.replaceChildren(); caption.textContent = ''; explanation.textContent = '';
    results.hidden = true; status.textContent = ''; refresh.disabled = false;
    section.removeAttribute('aria-busy'); month.removeAttribute('aria-invalid');
  }
  function show(view, selected) {
    const addRow = (title, data, parent) => {
      const row = element('tr', null, parent);
      element('th', title, row, {scope:'row'});
      for (const field of ['totalMembers', 'monthJoinedMembers', 'unknownJoinedAtMembers']) {
        element('td', data[field].toLocaleString('ko-KR') + '명', row);

      }
    };
    for (const tier of view.tiers) addRow(tier.level + '차', tier, rows);
    addRow('합계', view.totals, foot);
    caption.textContent = selected.slice(0, 4) + '년 ' + Number(selected.slice(5)) + '월 기준 추천 연결';
    explanation.textContent = '선택 월 연결은 현재 추천 관계에서 연결 시점을 확인한 인원입니다.' +
      (view.totals.unknownJoinedAtMembers > 0 ? ' 연결 시점 미확인 ' +
        view.totals.unknownJoinedAtMembers.toLocaleString('ko-KR') + '명은 선택 월 수에 포함하지 않았습니다.' : '');
    results.hidden = false;
    status.textContent = '추천 실적을 확인했습니다.';
  }
  async function load() {
    if (disposed) return;
    clear();
    const subject = account();
    if (!subject) { status.textContent = '내 실적을 보려면 기존 닥터펫 계정으로 로그인해 주세요.'; return; }
    const selected = month.value;
    if (!monthBounds(selected)) {
      month.setAttribute('aria-invalid', 'true');
      status.textContent = '조회할 연도와 월을 선택해 주세요.';
      month.focus();
      return;
    }
    const active = new AbortController(); controller = active;
    const current = () => !disposed && controller === active && !active.signal.aborted &&
      account() === subject && root.isConnected && month.value === selected;
    section.setAttribute('aria-busy', 'true'); refresh.disabled = true;
    status.textContent = '실적을 불러오고 있습니다.';
    try {
      const value = await request('performance', {month:selected, signal:active.signal});
      if (!current()) return;
      const view = readOperatingPerformance(value, {month:selected});
      if (!view) throw Error('INVALID_PERFORMANCE_RESPONSE');
      show(view.referrals, selected);
    } catch {
      if (current()) status.textContent = '실적을 불러오지 못했습니다. 다시 확인해 주세요.';
    } finally {
      if (current()) { section.removeAttribute('aria-busy'); refresh.disabled = false; }
    }
  }
  month.onchange = () => { void load(); };
  form.onsubmit = event => { event.preventDefault(); void load(); };
  return {
    load, clear,
    dispose() {
      disposed = true; clear();
      month.onchange = form.onsubmit = null;
      root.replaceChildren();
    },
  };
}
