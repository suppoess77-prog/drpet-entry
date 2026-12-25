// Presentation only. All destinations retain their existing server authorization.
const sections = [
  ['회원과 운영', [
    ['/unified-1225/admin/', '관리자 홈'],
    ['/unified-1225/admin/#members', '회원가입·소속 승인'],
    ['/unified-1225/admin/network/?section=MEMBERS', '전체 회원·상담'],
    ['/unified-1225/admin/network/?section=METRICS', '회원·네트워크 현황'],
  ]],
  ['기업과 혜택', [
    ['/unified-1225/admin/network/?section=CAPABILITIES', '기업별 이용 권한'],
    ['/unified-1225/admin/campaigns/', '정규 캠페인 심사·운영'],
    ['/unified-1225/admin/network/?section=CAMPAIGNS', '기업관 혜택 심사'],
    ['/unified-1225/support-center/?view=admin', '지원 요청·기업 매칭'],
    ['/unified-1225/admin/network/?section=INQUIRIES', '문의·A/S·업무 관리'],
  ]],
];
export function mountAdminWorkspaceShell(container, {currentUrl = location.href} = {}) {
  if (!container || container.dataset.workspaceShell === 'mounted') return;
  const main = container.querySelector(':scope > main');
  if (!main) return;
  container.dataset.workspaceShell = 'mounted';
  container.classList.add('dp-admin-workspace');
  const layout = document.createElement('div'); layout.className = 'dp-admin-workspace-layout';
  const aside = document.createElement('aside'); aside.className = 'dp-admin-workspace-sidebar';
  const label = document.createElement('p'); label.className = 'dp-admin-workspace-label'; label.textContent = 'DOCTORPET';
  const title = document.createElement('h2'); title.textContent = '관리자방';
  aside.append(label, title);
  const current = new URL(currentUrl);
  for (const [heading, links] of sections) {
    const nav = document.createElement('nav'); nav.setAttribute('aria-label', heading);
    const p = document.createElement('p'); p.textContent = heading; nav.append(p);
    for (const [href, text] of links) {
      const a = document.createElement('a'); a.href = href; a.textContent = text;
      const dest = new URL(href, current.origin);
      if (current.pathname === dest.pathname && current.searchParams.get('section') === dest.searchParams.get('section') && current.hash === dest.hash) a.setAttribute('aria-current', 'page');
      nav.append(a);
    }
    aside.append(nav);
  }
  const back = document.createElement('a'); back.href = '/unified-1225/admin/'; back.textContent = '전체 운영 메뉴'; back.className = 'dp-admin-workspace-all'; aside.append(back);
  main.before(layout); layout.append(aside, main);
}
mountAdminWorkspaceShell(document.getElementById('admin-network-shell') || document.getElementById('admin-protected-content'));
