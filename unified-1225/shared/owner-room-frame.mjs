import {careServiceRoute} from '../operating-rooms/pinned-care-service.mjs?v=20261130-owner-navigation';

// This marker selects the embedded layout. The service still restores its own
// authenticated session and checks every resource through its normal API.
export function isOwnerRoomFrame(win=window) {
  try {
    return win.parent !== win && win.frameElement?.dataset.ownerRoomService === 'true'
      && win.parent.location.origin === win.location.origin;
  } catch {
    return false;
  }
}

export function signalOwnerRoom(action, path) {
  if (!isOwnerRoomFrame()) return false;
  const message = {type:'doctorpet:owner-service', action};
  if (action === 'navigate') {
    const route = careServiceRoute(path, location.origin, window.frameElement.dataset.ownerRoomId);
    if (!route) return false;
    message.path = route;
  } else if (!['ready','home','close-search','owner-applications'].includes(action)) {
    return false;
  }
  window.parent.postMessage(message, location.origin);
  return true;
}

if (typeof window !== 'undefined' && isOwnerRoomFrame()) {
  document.documentElement.dataset.ownerRoomService = 'true';
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target?.closest?.('a[href]');
    if (!link || link.hasAttribute('download') || !['','_self'].includes(link.target)) return;
    let url;
    try { url = new URL(link.href, location.href); } catch { return; }
    if (url.origin !== location.origin || url.username || url.password) return;
    // A table of contents or in-page section stays within this document.
    if (url.href.includes('#') && url.pathname === location.pathname && url.search === location.search) return;
    const home = ['/unified-1225/home/','/unified-1225/home','/unified-1225/login/','/unified-1225/login'].includes(url.pathname);
    if (home ? signalOwnerRoom('home') : signalOwnerRoom('navigate',url.pathname+url.search+url.hash)) {
      event.preventDefault();
      event.stopPropagation();
    } else {
      // Standalone internal services retain their native page navigation, and
      // leave the current owner room available in the original tab.
      link.target = '_blank';
      link.relList.add('noopener','noreferrer');
    }
  }, true);
}
