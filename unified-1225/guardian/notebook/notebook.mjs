import { createCustomerClient } from './operating/client.mjs';
import { mount } from './operating/health.mjs';

const auth = createCustomerClient();
const form = document.querySelector('#login-form');
const logout = document.querySelector('#logout');
const heading = document.querySelector('#account-heading');
const status = document.querySelector('#account-status');
const panel = document.querySelector('#notebook-panel');
const submit = form.querySelector('button[type="submit"]');

function showLogin(message) {
  panel.replaceChildren();
  panel.hidden = true;
  form.reset();
  form.hidden = false;
  logout.hidden = true;
  heading.textContent = '보호자 로그인';
  status.textContent = message;
}

const notebookClient = {
  get loggedIn() {
    return auth.loggedIn;
  },
  request(path, options) {
    const allowed = path === '/rest/v1/rpc/doctorpet_health02' ||
      path === '/rest/v1/rpc/doctorpet_health02_enroll';
    if (!allowed || options?.method !== 'POST') throw new Error('건강수첩 요청 경로를 확인해 주세요.');
    return auth.request(path, options);
  },
};

auth.setExpiryHandler(() => showLogin('로그인이 만료됐습니다. 다시 로그인해 주세요.'));
logout.addEventListener('click', () => {
  void auth.logout();
  showLogin('로그아웃했습니다.');
});
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled || auth.loggedIn) return;
  submit.disabled = true;
  status.textContent = '로그인 중입니다.';
  const email = form.elements.email.value.trim();
  const password = form.elements.password.value;
  form.elements.password.value = '';
  try {
    if (!await auth.login(email, password)) return;
  } catch (error) {
    status.textContent = error instanceof TypeError || error instanceof DOMException
      ? '로그인 서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.'
      : error.message;
    return;
  } finally {
    submit.disabled = false;
  }
  form.hidden = true;
  logout.hidden = false;
  heading.textContent = '보호자 계정';
  status.textContent = '로그인했습니다.';
  try {
    await mount(panel, notebookClient);
  } catch {
    if (auth.loggedIn) status.textContent = '건강수첩을 열지 못했습니다. 다시 로그인해 주세요.';
  }
});

window.addEventListener('pagehide', event => {
  if (!event.persisted) return;
  void auth.logout();
  showLogin('건강수첩을 보려면 다시 로그인해 주세요.');
});

showLogin('기존 닥터펫 계정으로 로그인해 주세요.');
