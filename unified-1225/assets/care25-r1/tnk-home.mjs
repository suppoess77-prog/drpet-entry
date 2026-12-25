const clinic = '310000001019980001';
const placement = /^(?:[A-Za-z0-9_-]{1,32}|[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/i;

function confirmedDestination(data) {
  if (data?.provider !== 'tnk' || data.mode !== 'TEST_PILOT' || data.status !== 'TEST_PILOT' ||
      typeof data.url !== 'string' || data.url.length > 512) return null;
  try {
    const url = new URL(data.url), query = url.searchParams;
    if (url.origin !== 'https://api3.tnkfactory.com' || url.pathname !== '/tnk/offerwall.web.main' ||
        url.username || url.password || url.hash || [...query.keys()].sort().join(',') !== 'app_id,md_user_nm' ||
        !placement.test(query.get('app_id') || '') || !/^dp_[A-Za-z0-9_-]{32}$/.test(query.get('md_user_nm') || '')) return null;
    return url.href;
  } catch { return null; }
}

export function showTnkHomeFallback(win) {
  const fallback = win.document.getElementById('welcome-tnk-recover');
  if (!fallback) return fallback;
  const anchor = fallback.querySelector('a');
  const selection = new URLSearchParams(win.location.search).getAll('rewards');
  fallback.hidden = !anchor || selection.length !== 1 || selection[0] !== 'tnk';
  if (anchor) {
    // Never hand a private guardian session back to a retired trial origin.
    anchor.removeAttribute('href');
    if (!fallback.hidden) {
      anchor.href = new URL('/unified-1225/care/welcome/?clinic=' + clinic, win.location.origin).href;
      anchor.referrerPolicy = 'no-referrer';
    }
  }
  return fallback;
}

export function mountTnkHome({win, panel, token, room, navigate = href => win.location.assign(href)}) {
  if (!panel || !/^[0-9a-f]{64}$/.test(token || '') || !/^pair-[0-9a-f]{32}$/.test(room || '')) return;
  const fallback = showTnkHomeFallback(win);
  const find = key => panel.querySelector('[data-tnk-' + key + ']');
  const consent = find('consent'), launch = find('launch'), refresh = find('refresh');
  const note = find('note'), points = find('points'), form = find('form');
  const desktop = win.matchMedia('(hover: hover) and (pointer: fine)').matches && !win.navigator.maxTouchPoints;
  const query = new URLSearchParams({clinic, room, side:'guardian'});
  let busy = false, eligible = false;

  function draw() {
    consent.disabled = busy || !eligible;
    launch.disabled = busy || !eligible || !consent.checked;
    refresh.disabled = busy;
    form.hidden = desktop || !eligible;
  }

  async function run(operation) {
    const opening = operation === 'launch';
    if (busy || (opening && (desktop || !eligible || !consent.checked))) return;
    busy = true;
    draw();
    try {
      const headers = {authorization:'Bearer ' + token, 'X-DrPet-TNK-Pilot':'enrolled'};
      const options = {method:opening ? 'POST' : 'GET', headers, mode:'cors', credentials:'omit',
        cache:'no-store', redirect:'error', referrerPolicy:'no-referrer'};
      if (opening) {
        headers['content-type'] = 'application/json';
        options.body = JSON.stringify({consent:true});
      }
      const response = await win.fetch(win.location.origin + '/api/branded-25si/api/direct-care/chat/rewards/' + operation + '?' + query, options);
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) panel.hidden = true;
        throw Error('REWARDS_UNAVAILABLE');
      }
      const data = await response.json();
      if (opening) {
        const href = confirmedDestination(data);
        if (!href) throw Error('INVALID_DESTINATION');
        consent.checked = false;
        navigate(href);
        return;
      }
      eligible = data?.provider === 'tnk' && data.available === false && data.status === 'WAITING_FOR_CONFIGURATION' &&
        data.pilotAvailable === true && typeof data.testBalancePoints === 'string' && /^(?:0|[1-9][0-9]{0,39})$/.test(data.testBalancePoints);
      panel.hidden = !eligible;
      if (eligible && fallback) fallback.hidden = true;
      if (!eligible) showTnkHomeFallback(win);
      consent.checked = false;
      if (eligible) {
        points.textContent = BigInt(data.testBalancePoints).toLocaleString('ko-KR') + ' P';
        note.textContent = desktop ? '테스트에 참여할 휴대폰에서 이 보호자 링크를 열어 주세요.' :
          '광고 목록에서 Tnk Reward Test (Web)을 완료한 뒤 여기에서 적립을 확인하세요.';
      }
    } catch {
      showTnkHomeFallback(win);
      eligible = false;
      consent.checked = false;
      points.textContent = '확인 중';
      note.textContent = 'TNK 연결을 확인하지 못했어요. 잠시 후 적립 새로고침을 눌러 주세요.';
    } finally {
      busy = false;
      draw();
    }
  }

  consent.onchange = draw;
  launch.onclick = () => run('launch');
  refresh.onclick = () => run('status');
  win.addEventListener('pageshow', event => { if (event.persisted && !panel.hidden) void run('status'); });
  return run('status');
}
