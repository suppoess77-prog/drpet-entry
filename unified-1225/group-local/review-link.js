// Owner-private synthetic review. No external invitation delivery, auth, or API.
(()=>{
 const accept=actions['accept-invites']; actions['accept-invites']=()=>{accept();go('room',{selected:S.selected,tab:'chat'});};
 const key=GROUP_LOCAL_KEY;
 function target(){const m=location.hash.match(/^#review-invite=([^&]+)$/);if(!m)return null;try{return S.groups.find(g=>g.id===decodeURIComponent(m[1]));}catch{return null;}}
 function showInvite(){const g=target();if(!g)return;S.selected=g.id;showDialog(`<h2>검수용 초대 수락</h2><p>${escape(g.name)}</p><div class="notice">같은 브라우저에 저장된 가상 그룹입니다. 실제 동료에게 초대가 발송되거나 다른 기기와 연결되지 않습니다.</div>${btn('가상 회원 수락 화면','accept-invite-screen')}${btn('닫기','close','secondary')}`);}
 actions['review-link']=()=>{const g=group();if(!g.owner)return;const url=location.origin+location.pathname+location.search+'#review-invite='+encodeURIComponent(g.id);showDialog(`<h2>검수용 초대 링크</h2><p>같은 브라우저에서 초대 수락 흐름을 확인하는 링크입니다. 실제 초대는 발송하지 않습니다.</p><label class="field">검수 주소<input readonly value="${escape(url)}" aria-label="검수용 초대 주소"></label><p>먼저 ‘동료 초대’에서 가상 회원을 선택해 초대 대기를 만드세요.</p>${btn('수락 흐름 열기','review-open-invite')}${btn('닫기','close','secondary')}`);};
 actions['review-open-invite']=()=>{location.hash='review-invite='+encodeURIComponent(group().id);showInvite();};
 window.addEventListener('hashchange',showInvite);
 window.addEventListener('pagehide',()=>{try{localStorage.setItem(key,JSON.stringify(S));}catch{}});
 showInvite();
})();
