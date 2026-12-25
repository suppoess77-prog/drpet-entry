export const POLICY_PATH = '/functions/v1/offerwall-policy-admin/tnk';

const uuidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const nilUuid = '00000000-0000-0000-0000-000000000000';
const policyKeys = ['providerRateBps', 'companyBps', 'participantBps', 'referralBps', 'promotionReserveBps'];
const snapshotKeys = ['provider', 'basis', 'versionId', 'revision', 'providerFeeBps', 'policy', 'recordedAt', 'sourceKind'];
const payloadKeys = ['requestId', 'expectedVersionId', 'providerFeeBps', 'policy'];

function exactObject(value, keys) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return (prototype === Object.prototype || prototype === null) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

function uuid(value) {
  return typeof value === 'string' && uuidPattern.test(value) && value !== nilUuid
    ? value.toLowerCase() : null;
}

const bps = value => Number.isSafeInteger(value) && value >= 0 && value <= 10000;

// Parse the digits as integers; floating point multiplication cannot round a
// three-decimal input into an apparently valid hundredth of a percent.
export function parsePercentToBps(value) {
  if (typeof value !== 'string' || !/^(?:0|[1-9][0-9]{0,2})(?:\.[0-9]{1,2})?$/.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return bps(result) ? result : null;
}

export function formatBpsAsPercent(value) {
  if (!bps(value)) return null;
  const fraction = value % 100;
  return String(Math.floor(value / 100)) + (fraction ? '.' + String(fraction).padStart(2, '0').replace(/0$/, '') : '');
}

function allocation(value, providerFeeBps) {
  if (!bps(providerFeeBps) || !exactObject(value, policyKeys) ||
      !bps(value.providerRateBps) || value.providerRateBps !== 10000 - providerFeeBps ||
      !bps(value.companyBps) || !bps(value.participantBps) || !bps(value.promotionReserveBps) ||
      !Array.isArray(value.referralBps) || value.referralBps.length !== 4 ||
      !Array.from({length: 4}, (_, i) => value.referralBps[i]).every(bps) ||
      value.companyBps + value.participantBps + value.promotionReserveBps +
        value.referralBps.reduce((total, amount) => total + amount, 0) !== 10000) return null;
  return Object.freeze({
    providerRateBps: value.providerRateBps,
    companyBps: value.companyBps,
    participantBps: value.participantBps,
    referralBps: Object.freeze([...value.referralBps]),
    promotionReserveBps: value.promotionReserveBps,
  });
}

function recordedAt(value) {
  if (typeof value !== 'string') return false;
  const parts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})\.\d{6}Z$/.exec(value);
  if (!parts) return false;
  const [year, month, day, hour, minute, second] = parts.slice(1).map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return year > 0 && month >= 1 && month <= 12 && day >= 1 && day <= days[month - 1] &&
    hour < 24 && minute < 60 && second < 60 && Number.isFinite(Date.parse(value));
}

export function validatePolicySnapshot(value) {
  if (!exactObject(value, snapshotKeys) || value.provider !== 'tnk' || value.basis !== 'confirmed-net' ||
      !uuid(value.versionId) || typeof value.revision !== 'string' ||
      !/^[1-9][0-9]{0,18}$/.test(value.revision) || BigInt(value.revision) > 9223372036854775807n ||
      !recordedAt(value.recordedAt) || !['representative-decision', 'manager'].includes(value.sourceKind)) return null;
  const policy = allocation(value.policy, value.providerFeeBps);
  if (!policy) return null;
  return Object.freeze({
    provider: 'tnk', basis: 'confirmed-net', versionId: uuid(value.versionId), revision: value.revision,
    providerFeeBps: value.providerFeeBps, policy, recordedAt: value.recordedAt, sourceKind: value.sourceKind,
  });
}

export function validatePolicyPayload(value) {
  if (!exactObject(value, payloadKeys) || !uuid(value.requestId) || !uuid(value.expectedVersionId)) return null;
  const policy = allocation(value.policy, value.providerFeeBps);
  if (!policy) return null;
  return Object.freeze({
    requestId: uuid(value.requestId), expectedVersionId: uuid(value.expectedVersionId),
    providerFeeBps: value.providerFeeBps, policy,
  });
}

export function validatePolicyWriteResult(value) {
  if (!exactObject(value, ['state', 'policy']) || !['saved', 'duplicate'].includes(value.state)) return null;
  const policy = validatePolicySnapshot(value.policy);
  return policy ? Object.freeze({state: value.state, policy}) : null;
}
