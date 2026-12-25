/* 닥터펫 통일 디자인 미리보기(/unified-1225/) 연결 가드 v2 (2026-12-25).
   - v1: 미리보기의 모든 쓰기(POST/PUT/PATCH/DELETE)·sendBeacon·POST 폼 전송을 차단(GET만 통과).
   - v2(로그인·데이터 연동): DEV Supabase Auth(mabvxdcpmfdzrqlgkxqn)의
     로그인·가입·로그아웃·토큰 갱신 POST(/auth/v1/token, /auth/v1/signup, /auth/v1/logout)만 허용한다.
   - 운영 Supabase(clgpzcjmchuingefjqfy)로 나가는 요청은 메서드와 무관하게 전부 차단한다(네트워크로 보내지 않음).
   - 그 밖의 쓰기 요청은 v1과 같이 403으로 막는다. */
(function () {
  'use strict';
  if (window.__dpUnifiedPreviewGuard) return;
  window.__dpUnifiedPreviewGuard = true;
  window.__dpUnifiedPreviewGuardVersion = 'connected-20261225';
  var W = window;
  var DEV_HOST = 'mabvxdcpmfdzrqlgkxqn.supabase.co';
  var PROD_HOST = 'clgpzcjmchuingefjqfy.supabase.co';
  var DEV_AUTH_POST = { '/auth/v1/token': true, '/auth/v1/signup': true, '/auth/v1/logout': true };
  window.__dpUnifiedPreviewPolicy = { devHost: DEV_HOST, prodHost: PROD_HOST, allowedDevAuthPost: Object.keys(DEV_AUTH_POST) };

  function toUrl(u) { try { return new URL(String(u), location.href); } catch (e) { return null; } }
  function hostOf(u) { var x = toUrl(u); return x ? x.hostname.toLowerCase() : ''; }
  function pathOf(u) { var x = toUrl(u); return x ? x.pathname : ''; }
  function isWrite(m) { m = String(m || 'GET').toUpperCase(); return !(m === 'GET' || m === 'HEAD' || m === 'OPTIONS'); }
  function allowedDevAuthWrite(method, url) {
    return String(method || '').toUpperCase() === 'POST'
      && hostOf(url) === DEV_HOST
      && DEV_AUTH_POST[pathOf(url)] === true;
  }
  function blockReason(method, url) {
    if (hostOf(url) === PROD_HOST) return 'production-supabase-blocked';
    if (isWrite(method) && !allowedDevAuthWrite(method, url)) return 'readonly-preview';
    return '';
  }
  function blockedResponse(reason, memo) {
    try { console.warn('[unified-1225 미리보기] 차단(' + reason + '):', memo); } catch (e) {}
    try {
      window.__dpUnifiedPreviewBlocked = (window.__dpUnifiedPreviewBlocked || 0) + 1;
      return new Response(JSON.stringify({ preview: true, blocked: true, reason: reason, message: memo }),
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
      var reason = blockReason(method, url);
      if (reason) {
        var r = blockedResponse(reason, method + ' ' + url);
        if (r) return Promise.resolve(r);
        return Promise.reject(new Error('preview-guard:' + reason));
      }
      return origFetch.apply(this, arguments);
    };
  }

  if (W.XMLHttpRequest && W.XMLHttpRequest.prototype) {
    var XO = W.XMLHttpRequest.prototype.open, XS = W.XMLHttpRequest.prototype.send, XH = W.XMLHttpRequest.prototype.setRequestHeader;
    W.XMLHttpRequest.prototype.open = function (method, url) {
      this.__dpBlockReason = blockReason(method, url);
      this.__dpBlockMsg = String(method) + ' ' + String(url);
      return XO.apply(this, arguments);
    };
    W.XMLHttpRequest.prototype.setRequestHeader = function () { if (this.__dpBlockReason) return; return XH.apply(this, arguments); };
    W.XMLHttpRequest.prototype.send = function () {
      if (this.__dpBlockReason) {
        try { console.warn('[unified-1225 미리보기] 차단(' + this.__dpBlockReason + '):', this.__dpBlockMsg); } catch (e) {}
        try { window.__dpUnifiedPreviewBlocked = (window.__dpUnifiedPreviewBlocked || 0) + 1; } catch (e) {}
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
      try { console.warn('[unified-1225 미리보기] POST 폼 전송을 막았습니다.'); } catch (x) {}
    }
  }, true);
})();
