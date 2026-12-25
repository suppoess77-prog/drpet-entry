import { customerFeatures } from './config.mjs';
import { createCustomerClient } from './client.mjs?v=20261125-homepage-photo1';

const client = createCustomerClient();
const features = {
  homepage: { label: '내 동물병원 홈페이지', open: () => import('./homepage.mjs?v=20261201-clinic-pilot') },
  health: { label: '개인 건강수첩', open: () => import('./health.mjs?v=20261225-rooms') },
  assistant: { label: '내 개인비서', open: () => import('./assistant.mjs?v=20261215-voice-schedule') },
  promotion: { label: '홍보체험단 신청', open: () => import('./promotion.mjs') },
};
const pilotRoutes = new Map([
  ['homepage-pilot', {
    id: 'homepage',
    loginMessage: '병원 홈페이지를 관리하려면 승인된 병원 원장 계정으로 로그인해 주세요.',
  }],
  ['promotion-pilot', {
    id: 'promotion',
    loginMessage: '홍보체험단 운영 확인은 승인된 병원 원장 계정으로 로그인해 주세요.',
  }],
]);
const menu = document.querySelector('#member-menu');
const member = document.querySelector('#member');
const memberNav = document.querySelector('#member-nav');
const account = document.querySelector('#account');
const form = document.querySelector('#login-form');
const logout = document.querySelector('#logout');
const accountStatus = document.querySelector('#account-status');
const panel = document.querySelector('#feature-panel');
let displayVersion = 0;
let dispose = null;

function showSession(message = '') {
  form.hidden = client.loggedIn;
  logout.hidden = !client.loggedIn;
  accountStatus.textContent = message;
}

function closePanel() {
  displayVersion++;
  if (dispose) dispose();
  dispose = null;
  panel.replaceChildren();
  panel.hidden = true;
}

function showMessage(message) {
  panel.replaceChildren();
  const paragraph = document.createElement('p');
  paragraph.setAttribute('role', 'status');
  paragraph.textContent = message;
  panel.append(paragraph);
  panel.hidden = false;
}

async function openRoute() {
  const route = window.location.hash.slice(1);
  const pilot = pilotRoutes.get(route);
  const id = pilot?.id ?? route;
  closePanel();
  if (!Object.hasOwn(features, id) || (!customerFeatures[id] && !pilot)) return;
  if (!client.loggedIn) {
    showSession(pilot?.loginMessage ?? '기존 닥터펫 계정으로 로그인해 주세요.');
    account.scrollIntoView({ block: 'start' });
    return;
  }
  const current = displayVersion;
  showMessage('불러오고 있습니다.');
  panel.scrollIntoView({ block: 'start' });
  try {
    const module = await features[id].open();
    if (current !== displayVersion || !client.loggedIn) return;
    const featureRoot = document.createElement('div');
    panel.replaceChildren(featureRoot);
    const cleanup = await module.mount(featureRoot, client);
    if (typeof cleanup === 'function') {
      if (current === displayVersion) dispose = cleanup;
      else cleanup();
    }
  } catch (error) {
    if (current === displayVersion && client.loggedIn) {
      showMessage(error.status ? error.message : '서비스에 연결할 수 없습니다. 다시 시도해 주세요.');
    }
  }
}

for (const [id, feature] of Object.entries(features)) {
  if (!customerFeatures[id]) continue;
  const link = document.createElement('a');
  link.className = 'card';
  link.href = '#' + id;
  link.textContent = feature.label;
  link.addEventListener('click', () => {
    if (window.location.hash === link.hash) void openRoute();
  });
  menu.append(link);
}
member.hidden = menu.children.length === 0;
memberNav.hidden = member.hidden;
for (const link of document.querySelectorAll('[data-member-route]')) {
  link.addEventListener('click', event => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (window.location.hash !== link.hash) return;
    const destination = client.loggedIn && !panel.hidden ? panel : account;
    destination.scrollIntoView({ block: 'start' });
  });
}
client.setExpiryHandler(() => {
  closePanel();
  showSession('로그인이 만료됐습니다. 다시 로그인해 주세요.');
});
logout.addEventListener('click', () => {
  void client.logout();
  closePanel();
  showSession('로그아웃했습니다.');
});
form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = form.querySelector('button');
  if (button.disabled || client.loggedIn) return;
  button.disabled = true;
  accountStatus.textContent = '로그인 중입니다.';
  const email = form.elements.email.value.trim();
  const password = form.elements.password.value;
  form.elements.password.value = '';
  try {
    if (!(await client.login(email, password))) return;
    showSession('로그인했습니다.');
    await openRoute();
  } catch (error) {
    showSession(error instanceof TypeError ? '로그인 서버에 연결할 수 없습니다.' : error.message);
  } finally {
    button.disabled = false;
  }
});
window.addEventListener('hashchange', openRoute);
if (!member.hidden) void openRoute();
