// 통일 미리보기 94페이지 중 방(원장·수의사·기업·관리자) 관련 페이지 아래에 붙는 안내 배지.
// 이 페이지들은 v653 RPC/room-service 가 있어야 로그인·목록이 채워진다 → 연동 화면으로 안내한다.
(function () {
  'use strict';
  if (document.getElementById('c-room-banner')) return;
  var a = document.createElement('a');
  a.id = 'c-room-banner';
  a.href = '/unified-1225/connected/';
  a.textContent = '🔌 DEV 연동 로그인 · 방 화면 보기';
  a.style.cssText = 'position:fixed;left:50%;bottom:calc(12px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147483000;'
    + 'display:inline-block;padding:10px 14px;border-radius:999px;background:#1D4FD7;color:#fff;font-size:13px;font-weight:800;'
    + 'text-decoration:none;box-shadow:0 6px 20px rgba(21,41,110,.35);white-space:nowrap';
  document.body.appendChild(a);
})();
