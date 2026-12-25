// Snapshot counts are display data, not currently open applications or live enrollments.
const mounted = new WeakSet();
export function mountCounters(root) {
  const win = root.ownerDocument?.defaultView ?? root.defaultView;
  if (!win?.IntersectionObserver || win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;
  const format = new Intl.NumberFormat('ko-KR');
  for (const group of root.querySelectorAll('[data-dp-count-group]')) {
    if (mounted.has(group)) continue;
    const nodes = [...group.querySelectorAll('[data-count]')].map(el => [el, Number(el.dataset.count)]).filter(([,count]) => Number.isSafeInteger(count) && count > 0);
    const toggle = group.querySelector('[data-dp-count-toggle]');
    if (!nodes.length || !toggle) continue;
    mounted.add(group);
    let visible = false, paused = false, frame = 0, timer = 0;
    const write = progress => nodes.forEach(([el,n]) => { el.textContent = format.format(Math.round(n*progress)); });
    const stop = () => { win.cancelAnimationFrame(frame); win.clearTimeout(timer); write(1); };
    const run = () => {
      if (!visible || paused || !group.isConnected) return;
      const start = win.performance.now();
      write(0);
      const tick = now => {
        if (!group.isConnected) { observer.disconnect(); return; }
        const p = Math.min(1, Math.max(0,(now-start)/1100));
        write(1-(1-p)**3);
        if (p < 1) frame = win.requestAnimationFrame(tick);
        else timer = win.setTimeout(run, 11000);
      };
      frame = win.requestAnimationFrame(tick);
    };
    const observer = new win.IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      stop();
      if (visible) run();
      else if (!group.isConnected) observer.disconnect();
    }, { threshold: .2 });
    toggle.hidden = false;
    toggle.addEventListener('click', () => {
      paused = !paused;
      toggle.textContent = paused ? '숫자 효과 다시 시작' : '숫자 효과 일시정지';
      stop();
      if (!paused) run();
    });
    observer.observe(group);
  }
}
