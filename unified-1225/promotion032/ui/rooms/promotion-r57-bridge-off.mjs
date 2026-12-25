/**
 * DoctorPet 7 / R57: Site032 v164 memory-only draft to DEV R56
 * shape adapter. Local candidate ONLY. No fetch, token, write, or consent.
 *
 * This module is intentionally not imported by Site032 and cannot submit.
 * A future owner-approved release must separately supply authenticated
 * session, actual user-displayed consent, and explicit DEV release fencing.
 */

export const R57_PROMOTION_RELEASE = Object.freeze({
  state: 'OFF',
  siteVersionCompared: 164,
  runtimeSlug: 'v1-business-runtime',
  runtimeVersionCompared: 69,
  apiPath: '/promotions/dev/synthetic-apply',
  privacyVersionCompared: 'dp-promotion-privacy-20261108-v1',
  approvedNoticeRequired: true,
  supportedSubjectType: 'HOSPITAL',
  externalMessagesEnabled: false,
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const deny = code => Object.assign(new Error(code), {code, status: 503});
const invalid = code => Object.assign(new Error(code), {code, status: 400});

function checkedText(value, max, required = false) {
  if (typeof value !== 'string') throw invalid('PROMO_DRAFT_TEXT_INVALID');
  const text = value.trim();
  if (text.length > max || (required && !text)) throw invalid('PROMO_DRAFT_TEXT_INVALID');
  return text;
}

function checkedDate(raw) {
  if (raw == null || raw === '') return null;
  if (typeof raw !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw invalid('PROMO_DRAFT_DATE_INVALID');
  const day = new Date(raw + 'T00:00:00Z');
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0,10) !== raw)
    throw invalid('PROMO_DRAFT_DATE_INVALID');
  return raw;
}

/**
 * Prepare an in-memory, non-consent payload for review only.
 * The source of subjectId is the existing verified role-room context.
 * No Auth identity, policy acceptance, contact, or sending data is inferred.
 */
export function previewR57PromotionPayload(draft, trustedRoom) {
  if (draft?.schema !== 'INFLUENCER_PROMOTION_LOCAL_DRAFT_V1' ||
      draft.state !== 'DRAFT' || draft.delivery !== 'UNCONNECTED')
    throw invalid('PROMO_DRAFT_NOT_LOCAL');
  if (trustedRoom?.kind !== 'hospital' || trustedRoom.canRequest !== true ||
      !UUID.test(String(trustedRoom.subjectId)))
    throw invalid('PROMO_VERIFIED_HOSPITAL_REQUIRED');
  if (draft.subjectType !== 'HOSPITAL' || draft.subjectId !== trustedRoom.subjectId)
    throw invalid('PROMO_DRAFT_SCOPE_MISMATCH');
  const body = draft.body;
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw invalid('PROMO_DRAFT_BODY_INVALID');
  const capacity = Number(body.capacity);
  if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 10000)
    throw invalid('PROMO_CAPACITY_INVALID');
  const startsAt = checkedDate(body.startsAt), endsAt = checkedDate(body.endsAt);
  if (startsAt && endsAt && startsAt > endsAt)
    throw invalid('PROMO_DATE_RANGE_INVALID');
  return Object.freeze({
    subjectType: 'HOSPITAL',
    subjectId: trustedRoom.subjectId,
    body: Object.freeze({
      title: checkedText(body.title, 120, true),
      description: checkedText(body.description, 4000, true),
      capacity,
      region: checkedText(body.region ?? '', 100),
      startsAt,
      endsAt,
      benefits: checkedText(body.benefits ?? '', 2000),
      requestedBudget: checkedText(body.requestedBudget ?? '', 100),
    }),
  });
}

/** GET request path contracts only; never performs a request. */
export function r57ReadPath({subjectId, requestId, history = false} = {}) {
  if (requestId != null) {
    if (!UUID.test(String(requestId))) throw invalid('PROMO_REQUEST_ID_INVALID');
    const params = new URLSearchParams({requestId});
    if (history === true) params.set('history','1');
    return R57_PROMOTION_RELEASE.apiPath + '?' + params.toString();
  }
  if (!UUID.test(String(subjectId))) throw invalid('PROMO_SUBJECT_ID_INVALID');
  return R57_PROMOTION_RELEASE.apiPath + '?' + new URLSearchParams({subjectId}).toString();
}

/** Hard OFF: no injected fetch or token source is accepted. */
export function createR57Site032PromotionBridgeOff() {
  return Object.freeze({
    contract: 'DOCTORPET7_SITE032_R57_SYNTHETIC_OWNER_OFF',
    enabled: false,
    preview: previewR57PromotionPayload,
    async submit() { throw deny('PROMO_R57_SUBMIT_OFF'); },
    async list() { throw deny('PROMO_R57_SERVER_READ_OFF'); },
    async detail() { throw deny('PROMO_R57_SERVER_READ_OFF'); },
    async history() { throw deny('PROMO_R57_SERVER_READ_OFF'); },
  });
}
