import {createPartnersProgressPanel} from './partners-progress.mjs?v=partners-100d-1';

const referralCode = /^[a-f0-9]{64}$/i;
const vendor = 'https://api3.tnkfactory.com/tnk/offerwall.web.main';

export function readOperatingReferral(params) {
  const values = params.getAll('ref');
  if (values.length === 0) return {token:null,invalid:false};
  if (values.length === 1 && referralCode.test(values[0])) return {token:values[0].toLowerCase(),invalid:false};
  return {token:null,invalid:true};
}

const activityAnchor = '#tnk-member-activity';
function entryQuery(referral, extra={}) {
  const params = new URLSearchParams(extra);
  if (referralCode.test(referral??'')) params.set('ref',referral.toLowerCase());
  return params;
}
export const operatingOfferwallPath = (referral, activity) => {
  const query = entryQuery(referral).toString();
  return '/unified-1225/offerwall/'+(query?'?'+query:'')+(activity==='tnk'?activityAnchor:'');
};
export const operatingOfferwallSignupPath = (referral, mode, activity) => {
  const query = entryQuery(referral,['email','link','quick'].includes(mode)?{mode}:{});
  if (activity==='tnk') query.set('activity','tnk');
  return '/unified-1225/offerwall/signup/'+(query.size?'?'+query:'');
};
export const operatingOfferwallLoginPath = (referral, activity) => {
  const query = entryQuery(referral,{offerwall:'1'});
  if (activity==='tnk') query.set('activity','tnk');
  return '/unified-1225/login/?'+query;
};

export function officialOperatingTnkUrl(value) {
  if (value?.state !== 'MEMBER_OFFERWALL_READY' || typeof value.url !== 'string') return null;
  try {
    const url = new URL(value.url);
    if (url.origin+url.pathname!==vendor || url.username || url.password || url.hash ||
        [...url.searchParams].length!==2 || !/^[a-z0-9_-]{1,36}$/i.test(url.searchParams.get('app_id')??'') ||
        !/^dp_[a-z0-9_-]{32}$/i.test(url.searchParams.get('md_user_nm')??'')) return null;
    return url.href;
  } catch { return null; }
}

const messages = {
  AGE_NOT_ELIGIBLE:'이 서비스의 가입 연령 조건을 충족하지 않습니다.',
  AGE_NOTICE_REQUIRED:'가입 연령 안내를 확인해 주세요.',
  INVALID_REFERRAL_CODE:'추천 링크가 유효하지 않습니다. 추천 없이 가입하려면 링크를 해제해 주세요.',
  SELF_REFERRAL_DENIED:'내 추천 링크로는 본인을 추천할 수 없습니다.',
  REFERRAL_REVIEW_REQUIRED:'이미 등록된 추천 관계를 확인해야 합니다.',
  REFERRAL_CYCLE_DENIED:'서로를 추천인으로 등록할 수 없습니다.',
  MFA_REQUIRED:'계정 보안을 위해 기존 로그인에서 추가 인증을 마쳐 주세요.',
};

const tnkMessages = {
  MEDIA_NOT_ENABLED:'닥터펫에서 TNK 광고 목록 연결을 준비 중입니다.',
  MEMBER_SESSION_REQUIRED:'기존 닥터펫 계정으로 다시 로그인해 주세요.',
  SESSION_REQUIRED:'기존 닥터펫 계정으로 다시 로그인해 주세요.',
  REGISTERED_ACCOUNT_REQUIRED:'사용 중인 닥터펫 계정의 인증 상태를 확인해 주세요.',
  MFA_REQUIRED:messages.MFA_REQUIRED,
};

export function mountOperatingMemberPane({root, client, request, location=root.ownerDocument.defaultView.location}) {
  const doc = root.ownerDocument, win = doc.defaultView;
  const status = root.querySelector('[role="status"]');
  const join = root.querySelector('form');
  const submit = join.querySelector('button[type="submit"]');
  const defaultJoinLabel = submit.textContent;
  const skip = root.querySelector('[data-clear-referral]');
  const open = root.querySelector('[data-open-tnk]');
  const activity = root.querySelector('#tnk-member-activity');
  const tnkStatus = root.querySelector('[data-tnk-status]') ?? status;
  const accrual = root.querySelector('#tnk-rewards-pending');
  const refreshAccrual = root.querySelector('[data-refresh-accrual]');
  let expiryTimer, accrualRead = 0;
  function showAccrual(value) {
    if (!accrual) return;
    clearTimeout(expiryTimer);
    const expires = typeof value?.expiresAt==='string' ? Date.parse(value.expiresAt) : NaN;
    if (value?.mode==='first' && expires>Date.now()) {
      const time=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'}).format(expires);
      accrual.textContent=time+'(한국시간)까지 완료한 새 광고 1건은 TNK 확인 후 적립돼요.';
      expiryTimer=setTimeout(()=>showAccrual({mode:'off'}),Math.max(0,expires-Date.now()));
    } else if (value?.mode==='general') {
      accrual.textContent='참여 조건을 충족한 광고는 TNK에서 완료를 확인하면 적립돼요.';
    } else if (value?.mode==='completed') {
      accrual.textContent='첫 광고 적립이 확정됐어요. 아래 내 포인트에서 실적을 새로고침해 주세요.';
    } else if (value?.mode==='off' || (value?.mode==='first' && Number.isFinite(expires))) {
      accrual.textContent='이 계정의 신규 광고 적립은 현재 꺼져 있어요. TNK 광고 목록은 볼 수 있어요.';
    } else {
      accrual.textContent='지금은 적립 상태를 확인할 수 없어요. 적립 상태 확인을 눌러 주세요.';
    }
  }
  const panels = root.querySelector('[data-dashboard-panels]');
  const referralStatus = root.querySelector('[data-referral-status]');
  const share = root.querySelector('[data-own-referral]');
  const copy = root.querySelector('[data-copy-referral]');
  const counts = root.querySelector('[data-referral-tiers]');
  const partnersPending = root.querySelector('[data-partners-pending]');
  const partners = createPartnersProgressPanel(doc);
  counts.after(partners.host);
  const signin = root.querySelector('[data-offerwall-signin]');
  const signup = root.querySelector('[data-offerwall-signup]');
  const currentAccount = () => client.signedIn && client.accountId;
  let referral = readOperatingReferral(new URL(location.href).searchParams), controller, disposed = false;
  const setLoginLink = () => {
    const intent = new URL(location.href).hash===activityAnchor?'tnk':null;
    signin.href = operatingOfferwallLoginPath(referral.token,intent);
    if (signup) signup.href = operatingOfferwallSignupPath(referral.token,null,intent);
  };
  function clear() {
    controller?.abort();
    clearTimeout(expiryTimer);
    accrualRead++;
    if (accrual) accrual.textContent='내 계정의 적립 상태를 확인하고 있어요.';
    if (refreshAccrual) {refreshAccrual.onclick=null; refreshAccrual.disabled=false;}
    partners.reset();
    if (partnersPending) partnersPending.hidden=true;
    share.removeAttribute('href'); share.hidden=true; copy.hidden=true;
    join.hidden=true; skip.hidden=true; skip.disabled=false; open.hidden=true; open.disabled=false; open.onclick=null; counts.replaceChildren();
    if (panels) panels.hidden=true;
    if (activity) activity.hidden=true;
    if (referralStatus) referralStatus.textContent='';
    status.textContent=''; tnkStatus.textContent=''; signin.hidden=true; submit.disabled=false;
    if (signup) signup.hidden=true;
  }
  function showPartners(value) {
    partners.render(value);
    if (partnersPending) partnersPending.hidden=!partners.host.hidden;
  }
  function showProfile(profile) {
    if (typeof profile?.enrolled !== 'boolean' || !Array.isArray(profile.referralTiers) ||
        profile.referralTiers.length!==4 || profile.referralTiers.some((row,index)=>
          row?.level!==index+1 || !Number.isSafeInteger(row.members) || row.members<0)) throw Error();
    if (profile.enrolled && !referralCode.test(profile.referralToken??'')) throw Error();
    accrualRead++;
    if (refreshAccrual) refreshAccrual.disabled=false;
    showAccrual(profile.tnkAccrual);
    counts.replaceChildren(...profile.referralTiers.map(({level,members})=>{
      const row=doc.createElement('li'); row.textContent=level+'차 가입 '+members+'명'; return row;
    }));
    if (profile.enrolled) showPartners(profile.partners100d);
    join.hidden=profile.enrolled;
    open.hidden=!profile.enrolled && Boolean(referral.token || referral.invalid);
    submit.textContent=!profile.enrolled && referral.token ? '추천 가입하고 TNK 광고 목록 열기' : defaultJoinLabel;
    if (referralStatus) referralStatus.textContent='';
    skip.hidden=profile.enrolled || !(referral.invalid || referral.token);
    submit.disabled=referral.invalid;
    if (profile.enrolled) {
      share.href='https://drpet.kr'+operatingOfferwallPath(profile.referralToken);
      share.hidden=false; copy.hidden=false;
      status.textContent=panels?'':'내 추천 가입과 TNK 광고 목록을 확인하세요.';
    } else {
      status.textContent=referral.invalid?'추천 링크를 확인하거나 추천 없이 가입할 수 있습니다.':
        referral.token?'아래에서 추천 가입하면 이 링크의 추천인이 등록되고 TNK 광고 목록이 열립니다.':'같은 계정으로 추천 링크를 만들거나 광고 목록을 열 수 있습니다.';
    }
  }
  async function load() {
    clear(); setLoginLink();
    const active = new AbortController(); controller=active;
    const account = currentAccount();
    if (!account || referral.invalid) signin.hidden=Boolean(account)||referral.invalid;
    if (signup) signup.hidden=Boolean(account)||referral.invalid;
    if (!account) {
      skip.hidden=!referral.invalid;
      status.textContent=referral.invalid?'추천 링크를 다시 열거나 해제해 주세요.':signup?
        '기존 계정으로 로그인하거나 일반 계정을 만들어 주세요.':'기존 닥터펫 계정으로 로그인해 주세요.';
      return;
    }
    if (panels) {
      panels.hidden=false;
      referralStatus.textContent='내 추천 가입 현황을 확인하고 있어요.';
    }
    const current=()=>!disposed && !active.signal.aborted && currentAccount()===account && root.isConnected;
    const run=async (path,body)=>{
      const result=await request(path,{body,signal:active.signal});
      return current()?result:null;
    };
    if (refreshAccrual) refreshAccrual.disabled=true;
    if (refreshAccrual) refreshAccrual.onclick=async()=>{
      if (!current() || refreshAccrual.disabled) return;
      const read=++accrualRead;
      refreshAccrual.disabled=true;
      try {
        const profile=await run('profile');
        if (current() && read===accrualRead) showAccrual(profile?.tnkAccrual);
      } catch {
        if (current() && read===accrualRead) showAccrual(null);
      } finally {
        if (current() && read===accrualRead) refreshAccrual.disabled=false;
      }
    };
    function handleError(error) {
      if (!current()) return;
      status.textContent=Object.hasOwn(messages,error?.code)?messages[error.code]:'회원 서비스를 지금 확인할 수 없습니다.';
    }
    join.onsubmit=async e=>{
      e.preventDefault();
      if (!current() || join.hidden || referral.invalid || submit.disabled) return;
      const invited = Boolean(referral.token);
      submit.disabled=true;
      skip.disabled=true;
      try {
        const profile=await run('join',{referralToken:referral.token});
        if (profile?.enrolled === true && current()) {
          showProfile(profile);
          referral={token:null,invalid:false};
          win.history.replaceState(null,'',operatingOfferwallPath(null)+location.hash);
          if (invited) await launch();
          if (!Object.hasOwn(profile,'partners100d')) {
            try {
              const refreshed = await run('profile');
              if (refreshed?.enrolled === true) showPartners(refreshed.partners100d);
            } catch { /* Enrollment remains visible if the optional progress refresh fails. */ }
          }
        }
      } catch(error) { handleError(error); }
      finally { if (current()) { submit.disabled=referral.invalid; skip.disabled=false; } }
    };
    async function launch() {
      if (!current() || open.hidden || open.disabled) return;
      open.disabled=true;
      tnkStatus.textContent='TNK 광고 목록을 확인하고 있습니다.';
      try {
        const result=await run('tnk');
        if (!current()) return;
        const href=officialOperatingTnkUrl(result);
        if (!href) throw Error();
        location.assign(href);
      } catch(error) {
        if (current()) tnkStatus.textContent=Object.hasOwn(tnkMessages,error?.code)?tnkMessages[error.code]:
          'TNK 광고 목록 연결을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.';
      } finally { if (current()) open.disabled=false; }
    }
    open.onclick=launch;
    open.hidden=Boolean(referral.token || referral.invalid);
    const focusActivity = new URL(location.href).hash===activityAnchor;
    if (activity) {
      activity.hidden=false;
      if (focusActivity && !open.hidden) {
        open.focus({preventScroll:true});
        activity.scrollIntoView?.({block:'center'});
      }
    }
    try {
      const profile=await run('profile');
      if (profile && current()) {
        showProfile(profile);
        if (focusActivity && (referral.token || referral.invalid)) {
          const action = profile.enrolled ? open : referral.invalid ? skip : submit;
          action.focus({preventScroll:true});
          action.scrollIntoView?.({block:'center'});
        }
      }
    }
    catch(error) {
      if (!current()) return;
      showAccrual(null);
      if (refreshAccrual) refreshAccrual.disabled=false;
      if (referralStatus) referralStatus.textContent=Object.hasOwn(messages,error?.code)?messages[error.code]:
        referral.token?'추천 가입 현황을 불러오지 못했어요. 이 페이지를 새로고침하면 같은 추천 링크로 다시 확인할 수 있어요.':
        '추천 가입 현황을 불러오지 못했어요.';
      else handleError(error);
    }
  }
  skip.onclick=()=>{
    if (skip.disabled) return;
    referral={token:null,invalid:false};
    win.history.replaceState(null,'',operatingOfferwallPath(null)+location.hash);
    void load();
  };
  copy.onclick=async ()=>{
    const account=currentAccount(), active=controller, url=share.getAttribute('href');
    if (!account || !url || !active || active.signal.aborted) return;
    let copied=false;
    try { await win.navigator.clipboard.writeText(url); copied=true; } catch { share.focus(); }
    if (!disposed && !active.signal.aborted && currentAccount()===account)
      status.textContent=copied?'내 추천 링크를 복사했습니다.':'내 추천 링크를 길게 누르거나 우클릭해 복사해 주세요.';
  };
  return {load,clear,dispose(){disposed=true;clear();partners.host.remove();join.onsubmit=open.onclick=skip.onclick=copy.onclick=null;}};
}
