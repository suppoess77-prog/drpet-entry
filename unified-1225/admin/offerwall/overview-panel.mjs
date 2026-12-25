import {formatPoints} from '../../offerwall/point-amount.mjs';
import {validateTnkOverview, formatOverviewCount} from './overview-contract.mjs?v=tnk-overview-v2';

const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',
});
const dateText = value => value === null ? '아직 없음' : dateFormat.format(new Date(value));

// Transport is owned by the existing administrator gate. This panel only reads.
export function mountTnkOverviewPanel({root, request} = {}) {
  if (!root?.ownerDocument || typeof request !== 'function') throw Error('INVALID_OVERVIEW_MOUNT');
  const doc = root.ownerDocument;
  const node = (tag, text, parent, attrs = {}) => {
    const element = doc.createElement(tag);
    if (text !== null) element.textContent = text;
    for (const [key,value] of Object.entries(attrs)) element.setAttribute(key,value);
    if (parent) parent.append(element);
    return element;
  };
  const section = node('section', null, null, {class:'tnk-overview', 'aria-label':'TNK 운영 현황'});
  const head = node('div', null, section, {class:'tnk-overview-heading'});
  node('h2', 'TNK 운영 현황', head);
  const refresh = node('button', '현황 새로고침', head, {type:'button','data-overview-refresh':''});
  const status = node('p', '', section, {role:'status','aria-live':'polite','data-overview-status':''});
  const content = node('div', null, section, {'data-overview-data':'',hidden:''});
  let generation = 0, disposed = false;

  function clear() {
    generation++;
    content.replaceChildren();
    content.hidden = true;
    refresh.disabled = true;
    status.textContent = '';
    section.removeAttribute('aria-busy');
  }
  function current(ticket) {
    if (disposed || ticket !== generation) return false;
    if (!root.isConnected || section.parentNode !== root) {clear(); return false;}
    return true;
  }
  function render(view) {
    content.replaceChildren();
    const control = node('div', null, content, {class:'tnk-overview-control'});
    node('strong', '적립 설정: ' + (view.posting.enabled ? '켜짐' : '꺼짐'), control, {'data-overview-posting':''});
    node('span', view.policy.revision === null ? '저장된 배분 기준 없음' :
      '저장된 배분 기준 v' + formatOverviewCount(view.policy.revision), control);
    const metrics = node('dl', null, content, {class:'tnk-overview-metrics'});
    const cards = [
      ['오퍼월 가입 회원',view.members.registered,'명','registered'],
      ['TNK 연결 회원',view.members.tnkLinked,'명','linked'],
      ['완료 통지 수신',view.receipts.received,'건','received'],
      ['확정 대기 통지',view.receipts.pending,'건','pending'],
      ['확정 정산',view.settlements.confirmed,'건','confirmed'],
      ['누적 확정 포인트',view.points.total,'P','total'],
    ];
    for (const [label,amount,unit,key] of cards) {
      const card = node('div', null, metrics);
      node('dt', label, card);
      node('dd', (unit === 'P' ? formatPoints(amount) : formatOverviewCount(amount)) + ' ' + unit, card, {'data-overview-count':key});
    }
    node('p', '완료 통지 수신과 포인트 적립은 별도입니다. 거래 검증과 정산 확정이 끝난 포인트만 아래 합계에 포함합니다.', content, {class:'tnk-overview-note'});
    const table = node('table', null, content, {class:'tnk-overview-points'});
    node('caption', '참여자·추천 단계별 누적 확정 포인트', table);
    const tr = node('tr', null, node('thead', null, table));
    node('th', '구분', tr, {scope:'col'}); node('th', '확정 포인트', tr, {scope:'col'});
    const tbody = node('tbody', null, table);
    for (const [i,amount] of [view.points.participant,...view.points.referralLevels].entries()) {
      const row = node('tr', null, tbody);
      node('th', i === 0 ? '광고 참여자' : '추천 ' + i + '차', row, {scope:'row'});
      node('td', formatPoints(amount) + ' P', row, {'data-overview-level':String(i)});
    }
    const times = node('dl', null, content, {class:'tnk-overview-times'});
    for (const [label,time] of [['마지막 완료 통지',view.receipts.lastReceivedAt],['마지막 확정 정산',view.settlements.lastConfirmedAt]]) {
      const row = node('div', null, times); node('dt',label,row); node('dd',dateText(time),row);
    }
    node('p', dateText(view.asOf) + ' 기준 · 한국 시간', content, {class:'tnk-overview-note','data-overview-as-of':''});
    content.hidden = false;
  }
  async function load() {
    if (disposed) return;
    clear();
    const ticket = generation;
    section.setAttribute('aria-busy','true');
    status.textContent = '서버에 기록된 운영 현황을 불러오고 있습니다.';
    try {
      const value = await request();
      if (!current(ticket)) return;
      const view = validateTnkOverview(value);
      if (!view) throw Error('INVALID_OVERVIEW_RESPONSE');
      render(view);
      status.textContent = '서버에 기록된 운영 현황입니다.';
      refresh.disabled = false;
    } catch (error) {
      if (!current(ticket)) return;
      content.replaceChildren(); content.hidden = true;
      const denied = [401,403].includes(error?.status ?? error?.statusCode);
      status.textContent = denied ? '관리자 계정과 인증 상태를 확인해 주세요.' :
        '운영 현황을 불러오지 못했습니다. 현황 새로고침으로 다시 확인해 주세요.';
      refresh.disabled = denied;
    } finally {
      if (current(ticket)) section.removeAttribute('aria-busy');
    }
  }
  const reload = () => {void load();};
  refresh.addEventListener('click',reload);
  root.replaceChildren(section);
  clear();
  return {load,clear,dispose(){clear();disposed=true;refresh.removeEventListener('click',reload);section.remove();}};
}
