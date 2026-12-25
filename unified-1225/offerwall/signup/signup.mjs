import {OPERATING_ORIGIN,PUBLISHABLE_KEY} from '../../config.mjs';
import {createOnboardingClient,offerwallEmailDigest} from '../../login/client.mjs?v=offerwall-password-1';
import {operatingOfferwallLoginPath,operatingOfferwallPath,operatingOfferwallSignupPath,readOperatingReferral} from '../member-pane.mjs?v=password-entry-1';
import {clearEmailSignIn,prepareEmailSignIn,readEmailReturn,readPendingEmailSignIn} from './email-flow.mjs?v=activity-entry-1';
import {createQuickStartClient} from '../quick-start/device.mjs?v=1';

const initial = new URL(location.href);
const canonical = 'https://drpet.kr';
const emailForm = document.getElementById('request-email');
const codeForm = document.getElementById('verify-email');
const status = document.getElementById('signup-status');
const quickForm = document.getElementById('quick-start-form');
const passwordForm = document.getElementById('password-signup');
const setStatus = text=>{status.textContent=text;};
const referralValue = readOperatingReferral(initial.searchParams);
let referral = referralValue.token;
let activity = initial.searchParams.get('activity')==='tnk'?'tnk':null;
const callback = readEmailReturn(initial,path=>history.replaceState(null,'',path+'?mode=link'));
const requestedMode = initial.searchParams.get('mode');
const mode = callback ? 'link' : ['email','link','quick'].includes(requestedMode) ? requestedMode : null;
const offerwall = document.getElementById('return-offerwall');
const signin = document.getElementById('existing-signin');
const method = document.getElementById('signup-method');
function setLinks(base='') {
  signin.href = base+operatingOfferwallLoginPath(referral,activity);
  offerwall.href = base+operatingOfferwallPath(referral,activity);
  if (method) method.href = base+operatingOfferwallSignupPath(referral,mode==='quick'?null:'quick',activity);
}
setLinks();

if (mode==='link') {
  document.getElementById('signup-title').textContent='메일 링크로 로그인';
  document.getElementById('signup-intro').textContent='비밀번호를 쓰지 않는 기존 계정은 메일 링크로 로그인할 수 있어요.';
  if (method) method.hidden=true;
} else if (mode==='quick') {
  document.getElementById('signup-title').textContent='이메일만 입력하고 시작';
  document.getElementById('signup-intro').textContent='이 브라우저에 시작 정보를 저장합니다. 회원 광고 목록을 보려면 계정으로 로그인하세요.';
  if (method) method.textContent='비밀번호로 일반 계정 만들기';
}

function mountPasswordSignup(client, enter) {
  const submit = passwordForm.querySelector('button');
  passwordForm.hidden=false;
  setStatus('');
  passwordForm.addEventListener('submit',async event=>{
    event.preventDefault();
    if (submit.disabled || !passwordForm.reportValidity()) return;
    submit.disabled=true;
    setStatus('일반 계정을 만들고 있습니다.');
    try {
      await client.registerOfferwallPassword(passwordForm.elements.email.value.trim(),passwordForm.elements.password.value);
    } catch(error) {
      const exists = ['user_already_exists','email_exists'].includes(error?.code);
      setStatus(exists?'이미 가입한 이메일입니다. 아래의 기존 계정으로 로그인해 주세요.':error?.message || '가입을 완료하지 못했습니다.');
      submit.disabled=false;
      return;
    } finally { passwordForm.elements.password.value=''; }
    passwordForm.hidden=true;
    try {
      const profile=await client.operatingOfferwallRequest('join',{body:{referralToken:referral}});
      if (profile?.enrolled!==true) throw Error('ENROLLMENT_UNAVAILABLE');
    } catch {
      offerwall.textContent='오퍼월에서 가입 상태 확인하기';
      setStatus('이메일 계정에 로그인했습니다. 위의 오퍼월에서 추천 가입 상태를 확인해 주세요.');
      return;
    }
    enter(referral);
  });
}

function mountQuickStart(storage, enter) {
  const quick = createQuickStartClient({origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,storage});
  const submit = quickForm.querySelector('button');
  quickForm.hidden=false;
  setStatus('');
  quickForm.addEventListener('submit',async event=>{
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled=true;
    setStatus('오퍼월을 열고 있습니다.');
    try {
      const draft=await quick.begin({email:quickForm.elements.email.value.trim(),ref:referral});
      quickForm.elements.email.value='';
      enter(draft.ref);
    } catch(error) {
      setStatus(error?.status===429?'요청이 많습니다. 잠시 후 다시 시도해 주세요.':
        '가입을 완료하지 못했습니다. 이메일 주소를 확인하고 다시 시도해 주세요.');
    } finally { submit.disabled=false; }
  });
}

async function mount() {
  if (initial.origin!==canonical) {
    setLinks(canonical);
    if (!callback) location.replace(canonical+operatingOfferwallSignupPath(referral,mode,activity));
    else setStatus('닥터펫 오퍼월에서 이메일 링크를 다시 요청해 주세요.');
    return;
  }
  if (mode==='email') { location.replace(signin.href); return; }
  let pendingStore, sessionStore;
  try { sessionStore=window.sessionStorage; if (mode==='quick'||mode==='link') pendingStore=window.localStorage; }
  catch { setStatus('브라우저에서 닥터펫의 사이트 데이터 저장을 허용해 주세요.'); return; }
  const client = createOnboardingClient({origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,storage:sessionStore});
  const enter = token=>location.replace(operatingOfferwallPath(token,activity));
  try { await client.restore(); }
  catch { setStatus('로그인 상태를 확인하지 못했습니다. 페이지를 다시 열어 주세요.'); return; }
  if (client.signedIn) {
    if (!callback) enter(referral);
    else setStatus('이미 로그인된 계정이 있습니다. 위의 닥터펫 오퍼월로 돌아가거나 다른 계정으로 로그인해 주세요.');
    return;
  }
  if (referralValue.invalid) { setStatus('추천 링크를 다시 열거나 오퍼월에서 일반 계정을 만들어 주세요.'); return; }
  if (mode==='quick') { mountQuickStart(pendingStore,enter); return; }
  if (mode!=='link') { mountPasswordSignup(client,enter); return; }

  let active, busy=false;
  const controls = [emailForm.querySelector('button'),codeForm.querySelector('button')];
  const setBusy = value=>{busy=value; for(const control of controls)control.disabled=value;};
  if (callback) {
    const pending = readPendingEmailSignIn(pendingStore);
    if (pending) {
      referral=pending.referral;
      activity=pending.activity==='tnk'?'tnk':null;
      setLinks();
      history.replaceState(null,'',operatingOfferwallSignupPath(referral,'link',activity));
    }
    if (callback.valid && pending) {
      setStatus('이메일을 확인하고 있습니다.');
      try {
        await client.finishOfferwallEmail({code:callback.code,verifier:pending.verifier,emailDigest:pending.emailDigest});
        clearEmailSignIn(pendingStore,pending.verifier);
        enter(referral);
        return;
      }
      catch { setStatus('인증 링크를 확인하지 못했습니다. 같은 브라우저에서 새 링크를 요청해 주세요.'); }
    } else setStatus('인증 링크를 요청한 브라우저에서 열거나 새 링크를 받아 주세요.');
  } else setStatus('');
  emailForm.hidden=false;

  emailForm.addEventListener('submit',async event=>{
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    codeForm.hidden=true;
    active=null;
    let attempt;
    try {
      const email=emailForm.elements.email.value.trim();
      const emailDigest=await offerwallEmailDigest(email);
      attempt=await prepareEmailSignIn({storage:pendingStore,referral,activity,emailDigest,crypto:window.crypto});
      await client.startOfferwallEmail(email,attempt.challenge);
      active={...attempt,email};
      codeForm.elements.otp.value='';
      codeForm.hidden=false;
      setStatus('받은 메일의 링크를 이 브라우저에서 열어 주세요. 메일에 인증번호가 있다면 아래에 입력해도 됩니다.');
    } catch(error) {
      if (attempt) clearEmailSignIn(pendingStore,attempt.verifier);
      setStatus(error?.status===429?'요청이 많습니다. 잠시 후 다시 시도해 주세요.':
        '이메일 링크를 보내지 못했습니다. 주소를 확인하고 다시 시도해 주세요.');
    } finally { setBusy(false); }
  });

  codeForm.addEventListener('submit',async event=>{
    event.preventDefault();
    if (busy||!active) return;
    setBusy(true);
    try {
      await client.finishOfferwallEmail({email:active.email,otp:codeForm.elements.otp.value.trim()});
      clearEmailSignIn(pendingStore,active.verifier);
      enter(referral);
    } catch { setStatus('인증번호를 확인하지 못했습니다. 받은 번호를 확인하거나 새 링크를 요청해 주세요.'); }
    finally { setBusy(false); }
  });
}

void mount().catch(()=>setStatus('가입 화면을 연결하지 못했습니다. 페이지를 다시 열어 주세요.'));
