/* 닥터펫 통일 디자인 미리보기(/unified-1225/) 읽기 전용 가드.
   미리보기에서는 운영 DB·외부로 나가는 쓰기(POST/PUT/PATCH/DELETE) 요청, sendBeacon,
   POST 폼 전송을 브라우저에서 모두 막는다. 읽기(GET)만 그대로 통과한다. */
(function () {
  'use strict';
  if (window.__dpUnifiedPreviewGuard) return;
  window.__dpUnifiedPreviewGuard = true;
  var W = window;
  function isWrite(m) { m = String(m || 'GET').toUpperCase(); return !(m === 'GET' || m === 'HEAD' || m === 'OPTIONS'); }
  function deny(method, url) {
    try { console.warn('[unified-1225 미리보기] 읽기 전용 모드라 저장 요청을 막았습니다:', method, url); } catch (e) {}
    try {
      return new Response(JSON.stringify({ preview: true, blocked: true, message: '미리보기 읽기 전용 모드에서는 저장할 수 없습니다.' }),
        { status: 403, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
    } catch (e) { return null; }
  }
  var origFetch = W.fetch;
  if (origFetch) {
    W.fetch = function (input, init) {
      var url = '', method = 'GET';
      try {
        if (typeof input === 'string') url = input;
        else if (input && typeof input === 'object') { url = input.url || ''; method = input.method || 'GET'; }
        if (init && init.method) method = init.method;
      } catch (e) {}
      if (isWrite(method)) { var r = deny(method, url); if (r) return Promise.resolve(r); return Promise.reject(new Error('preview-readonly')); }
      return origFetch.apply(this, arguments);
    };
  }
  if (W.XMLHttpRequest && W.XMLHttpRequest.prototype) {
    var XO = W.XMLHttpRequest.prototype.open, XS = W.XMLHttpRequest.prototype.send, XH = W.XMLHttpRequest.prototype.setRequestHeader;
    W.XMLHttpRequest.prototype.open = function (method, url) {
      this.__dpBlocked = isWrite(method); this.__dpBlockMsg = String(method) + ' ' + String(url);
      return XO.apply(this, arguments);
    };
    W.XMLHttpRequest.prototype.setRequestHeader = function () { if (this.__dpBlocked) return; return XH.apply(this, arguments); };
    W.XMLHttpRequest.prototype.send = function () {
      if (this.__dpBlocked) {
        try { console.warn('[unified-1225 미리보기] 읽기 전용 모드라 저장 요청을 막았습니다:', this.__dpBlockMsg); } catch (e) {}
        try { Object.defineProperty(this, 'readyState', { value: 4, configurable: true }); } catch (e) {}
        try { this.dispatchEvent(new Event('error')); this.dispatchEvent(new Event('loadend')); } catch (e) {}
        return;
      }
      return XS.apply(this, arguments);
    };
  }
  if (navigator.sendBeacon) {
    navigator.sendBeacon = function (url) { try { console.warn('[unified-1225 미리보기] sendBeacon 차단:', url); } catch (e) {} return false; };
  }
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (!f || String(f.tagName).toUpperCase() !== 'FORM') return;
    var m = String(f.getAttribute('method') || 'get').toLowerCase();
    if (m === 'post') {
      e.preventDefault(); e.stopImmediatePropagation();
      try { console.warn('[unified-1225 미리보기] 읽기 전용 모드라 POST 폼 전송을 막았습니다.'); } catch (x) {}
    }
  }, true);
})();
