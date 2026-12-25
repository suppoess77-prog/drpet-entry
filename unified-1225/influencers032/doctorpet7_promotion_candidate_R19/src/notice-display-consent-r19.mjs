// DoctorPet 7 / R19 — candidate-only, client-side display/checkbox binding.
// Does NOT approve a privacy notice, enable a server, or create legal consent.
// The existing R14 server/DB release gate remains the authoritative barrier.
import {promotionScopeStamp} from '../../doctorpet7_promotion_candidate_R11/src/scope-fence.mjs';

const versionRe=/^[A-Za-z0-9._-]{4,64}$/;
const digestRe=/^[a-f0-9]{64}$/;
const escape=value=>String(value).replace(/[&<>"']/g,c=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;',
})[c]);
const err=code=>Object.assign(new Error(code),{code});
const assert=(truth,code)=>{if(!truth)throw err(code);};

async function sha256(value) {
  const bytes=new TextEncoder().encode(value);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))]
    .map(x=>x.toString(16).padStart(2,'0')).join('');
}

async function verifiedNotice(notice) {
  // Never infer missing approval from a filename or a syntactically valid
  // version. This trusted, host-supplied object must be backed by the signed
  // company review outside the browser. UI checks alone are not sufficient.
  assert(notice?.approved===true && notice?.source==='SERVER_APPROVED_NOTICE' &&
    typeof notice.version==='string' && versionRe.test(notice.version) &&
    typeof notice.sha256==='string' && digestRe.test(notice.sha256) &&
    typeof notice.text==='string' && notice.text.length>=30 && notice.text.length<=10000,
    'PROMOTION_NOTICE_NOT_APPROVED');
  assert(!/\[(?:대표 승인 필요|확정 필요|담당자 확인|정식.*필요)\]/.test(notice.text),
    'PROMOTION_NOTICE_HAS_PLACEHOLDERS');
  assert((await sha256(notice.text))===notice.sha256,
    'PROMOTION_NOTICE_HASH_MISMATCH');
  return {version:notice.version,sha256:notice.sha256,text:notice.text};
}

export function createPromotionNoticeConsentR19({getApprovedNotice,getScope}={}) {
  assert(typeof getApprovedNotice==='function'&&typeof getScope==='function',
    'PROMOTION_TRUSTED_NOTICE_AND_SCOPE_REQUIRED');
  let displayed=null;
  return Object.freeze({
    reset(){displayed=null;},
    assertCurrentScope() {
      assert(displayed && promotionScopeStamp(getScope())===displayed.scope,
        'PROMOTION_CONSENT_SCOPE_CHANGED');
    },
    async prepare() {
      displayed=null;
      const scope=promotionScopeStamp(getScope());
      assert(scope,'PROMOTION_CONSENT_SCOPE_UNAVAILABLE');
      const notice=await verifiedNotice(await getApprovedNotice());
      // An asynchronous notice load must never display consent pinned to a
      // room/session that was replaced while the request was pending.
      assert(promotionScopeStamp(getScope())===scope,
        'PROMOTION_CONSENT_SCOPE_CHANGED');
      displayed=Object.freeze({scope,...notice});
      // Render with actual DOM. The caller must insert this exact HTML and
      // keep the checkbox initially unchecked; no auto-consent shortcuts.
      return Object.freeze({
        html:`<section data-promotion-privacy-notice="${escape(notice.version)}" data-promotion-privacy-hash="${notice.sha256}" aria-label="홍보 신청 개인정보 안내"><h3>개인정보 수집·이용 안내</h3><p data-promotion-privacy-text>${escape(notice.text)}</p><label><input type="checkbox" data-promotion-privacy-checkbox> 위 내용을 확인하고 동의합니다.</label></section>`,
        version:notice.version,
      });
    },
    async proofFromRenderedForm(root) {
      assert(displayed,'PROMOTION_CONSENT_NOT_DISPLAYED');
      assert(promotionScopeStamp(getScope())===displayed.scope,
        'PROMOTION_CONSENT_SCOPE_CHANGED');
      const section=root?.querySelector?.('[data-promotion-privacy-notice]');
      assert(section?.dataset?.promotionPrivacyNotice===displayed.version &&
        section?.dataset?.promotionPrivacyHash===displayed.sha256,
        'PROMOTION_CONSENT_RENDER_NOT_VERIFIED');
      assert(section.querySelector?.('[data-promotion-privacy-text]')?.textContent===displayed.text,
        'PROMOTION_CONSENT_TEXT_NOT_DISPLAYED');
      const checkbox=section.querySelector?.('[data-promotion-privacy-checkbox]');
      assert(checkbox?.checked===true && checkbox?.disabled!==true,
        'PROMOTION_CONSENT_NOT_CHECKED');
      const current=await verifiedNotice(await getApprovedNotice());
      assert(current.version===displayed.version && current.sha256===displayed.sha256 &&
        promotionScopeStamp(getScope())===displayed.scope,
        'PROMOTION_CONSENT_NOTICE_OR_SCOPE_CHANGED');
      return Object.freeze({privacyAccepted:true,privacyNoticeVersion:displayed.version});
    },
  });
}

export function createPromotionNoticeBoundSubmitR19({screenPort,consent,root,
    getScreenPrivacyVersion}={}) {
  assert(typeof screenPort?.submitDraft==='function' &&
    typeof consent?.proofFromRenderedForm==='function' &&
    typeof consent?.assertCurrentScope==='function' && root &&
    typeof getScreenPrivacyVersion==='function',
    'PROMOTION_VERIFIED_SCREEN_PORT_REQUIRED');
  let pinnedDraftKey=null;
  return Object.freeze({
    async submitDraft(draft,requestKey) {
      const proof=await consent.proofFromRenderedForm(root);
      assert(getScreenPrivacyVersion()===proof.privacyNoticeVersion,
        'PROMOTION_CONSENT_AND_REQUEST_VERSION_MISMATCH');
      // Keep the same request key + draft for uncertain-response retry;
      // a different draft must start a new displayed-consent flow.
      const fingerprint=await sha256(JSON.stringify([draft,requestKey]));
      // The digest yields control. A room or session may change between
      // consent proof and the screen port's synchronous scope capture.
      assert(getScreenPrivacyVersion()===proof.privacyNoticeVersion,
        'PROMOTION_CONSENT_AND_REQUEST_VERSION_MISMATCH');
      consent.assertCurrentScope();
      assert(pinnedDraftKey===null || pinnedDraftKey===fingerprint,
        'PROMOTION_CONSENT_NEW_DRAFT_REQUIRES_REVIEW');
      pinnedDraftKey=fingerprint;
      // Only this adapter constructs the boolean. Existing server-side
      // privacy version/hash, affiliation, and RLS gates remain mandatory.
      return screenPort.submitDraft(draft,requestKey,proof.privacyAccepted);
    },
  });
}
