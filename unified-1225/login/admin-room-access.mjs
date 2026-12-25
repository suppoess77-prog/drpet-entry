// Reuses the existing onboarding reviewer decision. A visible link never grants
// access: /admin/ and every administrative request still authorize independently.
export function isAdminRoomAccess(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === 1 && Object.hasOwn(value, 'canEnterAdmin')
    && value.canEnterAdmin === true;
}

export function mountAdminRoomLink({
  client, host, anchor = null, menu = null, isActive = () => true,
  navigate = path => host.ownerDocument.defaultView.location.assign(path),
  intervalMs = 30_000, setTimer = globalThis.setTimeout, clearTimer = globalThis.clearTimeout,
}) {
  const document = host.ownerDocument;
  const view = document.defaultView;
  let disposed = false, pageHidden = false, revision = 0, link = null;
  let pending = null, timer = null, navigating = false;
  const listeners = [];
  const eligible = () => !disposed && !pageHidden && client.signedIn === true
    && typeof client.adminRoomAccess === 'function' && document.visibilityState !== 'hidden'
    && host.isConnected !== false && !host.hidden && isActive()
    && (!anchor || host.contains(anchor));

  function removeLink() {
    link?.remove();
    link = null;
  }
  function stopTimer() {
    if (timer !== null) clearTimer(timer);
    timer = null;
  }
  function clear() {
    revision++;
    pending = null;
    stopTimer();
    removeLink();
  }
  function listen(target, type, handler) {
    if (!target?.addEventListener) return;
    target.addEventListener(type, handler);
    listeners.push(() => target.removeEventListener(type, handler));
  }
  function schedule() {
    stopTimer();
    // This is a bounded UI freshness check, not instantaneous revocation push.
    // Hidden/inactive pages and denied accounts do not keep polling.
    if (link && eligible()) timer = setTimer(() => {
      timer = null;
      void refresh();
    }, Math.max(1000, Number.isFinite(intervalMs) ? intervalMs : 30_000));
  }
  async function activate(event) {
    if (event.type === 'auxclick' && event.button !== 1) return;
    event.preventDefault();
    if (navigating) return;
    if (!eligible()) { clear(); return; }
    navigating = true;
    try {
      const allowed = await refresh();
      if (allowed && link && eligible()) {
        clear();
        navigate('/unified-1225/admin/');
      }
    } finally { navigating = false; }
  }
  function showLink() {
    removeLink();
    link = document.createElement('a');
    link.href = '/unified-1225/admin/';
    link.textContent = '관리자방';
    link.className = 'operating-admin-room-link';
    link.addEventListener('click', activate);
    link.addEventListener('auxclick', activate);
    if (anchor) anchor.after(link);
    else host.append(link);
  }
  function refresh() {
    stopTimer();
    removeLink();
    if (!eligible()) { clear(); return Promise.resolve(false); }
    // Focus, pageshow and menu-open events may arrive together. Reuse only this
    // current check; clear/dispose invalidate it and all of its late responses.
    if (pending) return pending.promise;
    const run = ++revision;
    const check = { promise: null };
    pending = check;
    check.promise = Promise.resolve().then(() => {
      if (run !== revision || !eligible()) return null;
      return client.adminRoomAccess();
    }).then(access => {
      if (run !== revision || !eligible() || !isAdminRoomAccess(access)) return false;
      showLink();
      return true;
    }).catch(() => false).finally(() => {
      if (pending === check) pending = null;
      if (run === revision) schedule();
    });
    return check.promise;
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    clear();
    listeners.splice(0).forEach(remove => remove());
  }

  listen(view, 'pagehide', () => { pageHidden = true; clear(); });
  listen(view, 'pageshow', () => { pageHidden = false; void refresh(); });
  listen(view, 'focus', () => { if (!pageHidden) void refresh(); });
  listen(document, 'visibilitychange', () => {
    if (document.visibilityState === 'hidden') clear();
    else if (!pageHidden) void refresh();
  });
  listen(menu, 'toggle', () => { if (menu.open) void refresh(); });
  void refresh();
  return Object.freeze({ refresh, clear, dispose });
}
