import {validPointAmount, pointUnits} from '../../offerwall/point-amount.mjs';
export const OVERVIEW_PATH = '/functions/v1/offerwall-policy-admin/tnk/overview';

const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const exact = (value, keys) => object(value) && Object.keys(value).sort().join(',') === [...keys].sort().join(',');
const decimal = value => typeof value === 'string' && /^(0|[1-9][0-9]{0,39})$/.test(value);
const positive = value => decimal(value) && value !== '0';
const utc = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/.test(value) && Number.isFinite(Date.parse(value));
const timeOrNull = value => value === null || utc(value);
const version = value => exact(value, ['revision', 'recordedAt']) &&
  ((value.revision === null && value.recordedAt === null) || (positive(value.revision) && utc(value.recordedAt)));

// Invalid or missing data is never converted into a zero result.
export function validateTnkOverview(value) {
  if (!exact(value, ['provider','scope','asOf','members','receipts','settlements','points','posting','policy']) ||
      value.provider !== 'tnk' || value.scope !== 'operating' || !utc(value.asOf)) return null;
  const {members, receipts, settlements, points, posting, policy} = value;
  if (!exact(members, ['registered','tnkLinked']) || !decimal(members.registered) || !decimal(members.tnkLinked) ||
      !exact(receipts, ['received','pending','lastReceivedAt']) || !decimal(receipts.received) || !decimal(receipts.pending) || !timeOrNull(receipts.lastReceivedAt) ||
      !exact(settlements, ['confirmed','lastConfirmedAt']) || !decimal(settlements.confirmed) || !timeOrNull(settlements.lastConfirmedAt) ||
      !exact(points, ['participant','referralLevels','total']) || !validPointAmount(points.participant) || !validPointAmount(points.total) ||
      !Array.isArray(points.referralLevels) || points.referralLevels.length !== 4 || !points.referralLevels.every(value => validPointAmount(value)) ||
      !exact(posting, ['enabled','revision','recordedAt']) || typeof posting.enabled !== 'boolean' ||
      !version({revision:posting.revision,recordedAt:posting.recordedAt}) ||
      (posting.revision === null && posting.enabled) || !version(policy)) return null;
  // TNK-linked Auth accounts and optional offerwall enrollments are independent sets.
  if (BigInt(receipts.pending) > BigInt(receipts.received) ||
      pointUnits(points.total) !== [points.participant,...points.referralLevels].reduce((sum, amount) => sum + pointUnits(amount),0n)) return null;
  if ((receipts.received === '0') !== (receipts.lastReceivedAt === null) ||
      (settlements.confirmed === '0') !== (settlements.lastConfirmedAt === null)) return null;
  return value;
}

export function formatOverviewCount(value) {
  if (!decimal(value)) throw Error('INVALID_OVERVIEW_COUNT');
  return value.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
