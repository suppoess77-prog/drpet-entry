export const sourceStripMarkup="<section class=\"dp-source-list\" aria-label=\"닥터펫 공식 정보 제공처 바로가기\" data-dp-source-strip><div class=\"dp-source-heading\"><h2>닥터펫 공식 정보 제공처 바로가기</h2><button type=\"button\" hidden data-dp-source-toggle>링크 흐름 일시정지</button></div><div class=\"dp-source-window\"><div class=\"dp-source-belt\"><div class=\"dp-source-row\"><a href=\"https://mafra.go.kr/home/index.do\" target=\"_blank\" rel=\"noopener noreferrer\">농림축산식품부</a><a href=\"https://motir.go.kr/\" target=\"_blank\" rel=\"noopener noreferrer\">산업통상부</a><a href=\"https://kvma.or.kr/\" target=\"_blank\" rel=\"noopener noreferrer\">대한수의사회</a><a href=\"https://dailyvet.co.kr/\" target=\"_blank\" rel=\"noopener noreferrer\">데일리벳</a><a href=\"https://kaha.or.kr/\" target=\"_blank\" rel=\"noopener noreferrer\">한국동물병원협회</a><a href=\"https://kbvp.org/\" target=\"_blank\" rel=\"noopener noreferrer\">한국수의임상포럼</a><a href=\"https://mss.go.kr/site/smba/main.do\" target=\"_blank\" rel=\"noopener noreferrer\">중소벤처기업부</a><a href=\"https://ksvc.or.kr/\" target=\"_blank\" rel=\"noopener noreferrer\">한국임상수의학회</a><a href=\"https://dailygaewon.com/\" target=\"_blank\" rel=\"noopener noreferrer\">데일리개원</a><a href=\"https://data.go.kr/\" target=\"_blank\" rel=\"noopener noreferrer\">공공데이터포털</a><a href=\"https://mfds.go.kr/index.do\" target=\"_blank\" rel=\"noopener noreferrer\">식품의약품안전처</a><a href=\"https://nias.go.kr/front/main.do\" target=\"_blank\" rel=\"noopener noreferrer\">국립축산과학원</a><a href=\"https://bizinfo.go.kr/web/index.do\" target=\"_blank\" rel=\"noopener noreferrer\">기업마당</a><a href=\"https://www.ksvs.or.kr/index.do\" target=\"_blank\" rel=\"noopener noreferrer\">대한수의학회</a></div></div></div></section>";
export const ownerStatsMarkup="<section class=\"dr-public-stats\" aria-label=\"닥터펫 정보 한눈에\" data-dp-count-group><div class=\"dr-public-stat-grid\"><div class=\"dr-public-stat\"><span>전국 동물병원</span><strong><span data-count=\"5497\" aria-hidden=\"true\">5,497</span><small aria-hidden=\"true\">곳</small><span class=\"dp-count-sr\">5,497곳</span></strong></div><div class=\"dr-public-stat\"><span>지역별 지원사업</span><strong><span data-count=\"19070\" aria-hidden=\"true\">19,070</span><small aria-hidden=\"true\">건</small><span class=\"dp-count-sr\">19,070건</span></strong></div><div class=\"dr-public-stat\"><span>수의정보·사이트</span><strong><span data-count=\"2000\" aria-hidden=\"true\">2,000</span><small aria-hidden=\"true\">개</small><span class=\"dp-count-sr\">2,000개</span></strong></div></div><button type=\"button\" class=\"dp-count-toggle\" hidden data-dp-count-toggle>숫자 효과 일시정지</button></section>";

export function mountSourceStrips(root) {
  const win=root.ownerDocument?.defaultView??root.defaultView;
  if (!win) return;
  for (const strip of root.querySelectorAll('[data-dp-source-strip]')) {
    if (!strip.dataset.edgeReady) {
      strip.dataset.edgeReady='true';
      const parent=strip.parentElement;
      const frame=strip.closest('.dr-refreshed-room')??strip.ownerDocument.documentElement;
      const sidebar=frame.querySelector('.hzip-sidebar,.vr-sidebar,.dp-sidebar');
      const setEdges=()=>{
        if(!strip.isConnected){resize?.disconnect();return;}
        if(!strip.getClientRects().length)return;
        const baseline=strip.getBoundingClientRect(), bounds=frame.getBoundingClientRect();
        const oldLeft=Number.parseFloat(strip.style.getPropertyValue('--dp-strip-left'))||0;
        const oldRight=Number.parseFloat(strip.style.getPropertyValue('--dp-strip-right'))||0;
        const nav=sidebar?.getBoundingClientRect();
        const contentStart=nav&&nav.width>0&&nav.right<=baseline.left+oldLeft?Math.max(bounds.left,nav.right):bounds.left;
        const left=Math.max(0,Math.floor(baseline.left+oldLeft-contentStart));
        const right=Math.max(0,Math.floor(bounds.right-baseline.right+oldRight));
        if(left!==oldLeft)strip.style.setProperty('--dp-strip-left',left+'px');
        if(right!==oldRight)strip.style.setProperty('--dp-strip-right',right+'px');
      };
      const resize=win.ResizeObserver?new win.ResizeObserver(setEdges):null;
      resize?.observe(parent);if(frame!==parent)resize?.observe(frame);if(sidebar)resize?.observe(sidebar);
      setEdges();
    }
    if (strip.dataset.enhanced||!win.IntersectionObserver||win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) continue;
    const belt=strip.querySelector('.dp-source-belt'), row=belt?.firstElementChild;
    const toggle=strip.querySelector('[data-dp-source-toggle]');
    if (!row||!toggle) continue;
    const clone=row.cloneNode(true);
    clone.setAttribute('aria-hidden','true');
    clone.querySelectorAll('a').forEach(a=>a.tabIndex=-1);
    belt.append(clone);
    strip.dataset.enhanced='true';
    const observer=new win.IntersectionObserver(([entry])=>{
      if(!strip.isConnected){observer.disconnect();return;}
      strip.dataset.inView=String(entry.isIntersecting);
    });
    observer.observe(strip);
    toggle.hidden=false;
    toggle.addEventListener('click',()=>{
      const paused=strip.dataset.paused!=='true';
      strip.dataset.paused=String(paused);
      toggle.textContent=paused?'링크 흐름 다시 시작':'링크 흐름 일시정지';
    });
  }
}
