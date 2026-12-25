// 통일 미리보기 94페이지 중 방(원장·수의사·기업·관리자) 관련 페이지 아래에 붙는 안내 배지.
// 투박한 connected/ 연동 화면 대신 예쁜 로그인 화면으로 보낸다 → 로그인 후 고른 방 시안 미리보기로 이동.
(function () {
  'use strict';
  if (document.getElementById('c-room-banner')) return;
  var p = location.pathname;
  var room = 'clinic';
  if (p.indexOf('/unified-1225/admin') === 0) room = 'admin';
  else if (p.indexOf('/unified-1225/vet-personal-home') === 0) room = 'vet';
  else if (p.indexOf('/unified-1225/enterprise-business') === 0) room = 'enterprise';
  var a = document.createElement('a');
  a.id = 'c-room-banner';
  a.href = '/unified-1225/login/?room=' + room;
  a.textContent = '🔑 로그인하고 방 시안 보기';
  a.style.cssText = 'position:fixed;left:50%;bottom:calc(12px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147483000;'
    + 'display:inline-block;padding:10px 14px;border-radius:999px;background:#1D4FD7;color:#fff;font-size:13px;font-weight:800;'
    + 'text-decoration:none;box-shadow:0 6px 20px rgba(21,41,110,.35);white-space:nowrap';
  document.body.appendChild(a);
})();
