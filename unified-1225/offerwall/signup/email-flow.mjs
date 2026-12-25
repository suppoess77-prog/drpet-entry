const pendingKey = 'doctorpet.offerwall.email-pkce.v1';
const returnPath = '/unified-1225/offerwall/signup/';
const expiry = 60 * 60 * 1000;
const codePattern = /^[A-Za-z0-9_-]{1,256}$/u;
const verifierPattern = /^[A-Za-z0-9_-]{43}$/u;
const referralPattern = /^[a-f0-9]{64}$/iu;
const digestPattern = /^[a-f0-9]{64}$/u;
const authFields = ['code','error','error_code','error_description','access_token','refresh_token','token_hash'];

function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
}

export function readEmailReturn(url, replace) {
  const fragment = new URLSearchParams(url.hash.slice(1));
  if (!authFields.some(name=>url.searchParams.has(name)||fragment.has(name))) return null;
  replace(returnPath);
  const codes = url.searchParams.getAll('code');
  if (url.hash || authFields.slice(1).some(name=>url.searchParams.has(name)) ||
      codes.length!==1 || !codePattern.test(codes[0])) return {valid:false};
  return {valid:true,code:codes[0]};
}

export async function prepareEmailSignIn({storage, referral, activity, emailDigest, crypto, now=Date.now}) {
  if (!digestPattern.test(emailDigest??'')) throw Error('INVALID_EMAIL_DIGEST');
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));
  const pending = {verifier,emailDigest,referral:referralPattern.test(referral??'')?referral.toLowerCase():null,
    activity:activity==='tnk'?'tnk':null,expiresAt:now()+expiry};
  storage.setItem(pendingKey,JSON.stringify(pending));
  return {verifier,challenge:base64url(new Uint8Array(digest))};
}

export function readPendingEmailSignIn(storage, now=Date.now) {
  let pending;
  try { pending = JSON.parse(storage.getItem(pendingKey)??'null'); }
  catch { return null; }
  if (!pending) return null;
  if (!verifierPattern.test(pending.verifier??'') || !digestPattern.test(pending.emailDigest??'') ||
      !Number.isSafeInteger(pending.expiresAt) || pending.expiresAt<=now() ||
      (pending.referral!==null && !referralPattern.test(pending.referral??''))) {
    storage.removeItem(pendingKey);
    return null;
  }
  return pending;
}

export function clearEmailSignIn(storage, verifier) {
  if (readPendingEmailSignIn(storage)?.verifier===verifier) storage.removeItem(pendingKey);
}
