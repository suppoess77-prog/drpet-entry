import {validPointAmount, pointUnits} from '../../point-amount.mjs';

const amountKeys = [
  'monthEarnedPoints','lifetimeEarnedPoints','currentPoints',
  'monthReversedPoints','lifetimeReversedPoints','monthSpentPoints','lifetimeSpentPoints',
  'monthRefundedPoints','lifetimeRefundedPoints',
];
const amount = (value, signed = false) => validPointAmount(value, signed, 30);

export function emptyPointSummary(state='not-connected') {
  if (!['not-connected','unavailable'].includes(state)) throw Error('INVALID_POINT_STATE');
  return {state,monthEarnedPoints:null,lifetimeEarnedPoints:null,currentPoints:null};
}

// Point amounts are exact decimal strings, including legacy whole points. Never convert balances through Number,
// copy provider-reported amounts, or infer a posted ledger from receipt counts.
export function readPointSummary(value) {
  if (['not-connected','unavailable'].includes(value?.state)) {
    return value.monthEarnedPoints === null && value.lifetimeEarnedPoints === null &&
      value.currentPoints === null ? emptyPointSummary(value.state) : null;
  }
  if (value?.state !== 'connected' || value.source !== 'confirmed-operating-point-entries-v1' ||
      value.unit !== 'POINT') return null;
  for (const key of amountKeys) {
    if (!amount(value[key],key === 'monthEarnedPoints' || key === 'currentPoints')) return null;
  }
  const part = row => row && amount(row.monthEarnedPoints,true) && amount(row.lifetimeEarnedPoints)
    ? {monthEarnedPoints:row.monthEarnedPoints,lifetimeEarnedPoints:row.lifetimeEarnedPoints} : null;
  const direct = part(value.direct);
  if (!direct || !Array.isArray(value.referralTiers) || value.referralTiers.length !== 4) return null;
  const referralTiers = [];
  for (const [index,row] of value.referralTiers.entries()) {
    const amounts = part(row);
    if (row?.level !== index+1 || !amounts) return null;
    referralTiers.push({level:row.level,...amounts});
  }
  for (const key of ['monthEarnedPoints','lifetimeEarnedPoints']) {
    if (referralTiers.reduce((sum,row)=>sum+pointUnits(row[key]),pointUnits(direct[key])) !== pointUnits(value[key])) return null;
  }
  for (const kind of ['Reversed','Spent','Refunded']) {
    if (pointUnits(value['month'+kind+'Points']) > pointUnits(value['lifetime'+kind+'Points'])) return null;
  }
  const monthGross = pointUnits(value.monthEarnedPoints)+pointUnits(value.monthReversedPoints);
  const lifetimeGross = pointUnits(value.lifetimeEarnedPoints)+pointUnits(value.lifetimeReversedPoints);
  const negativeParts = [direct,...referralTiers].reduce((sum,row)=>{
    const net = pointUnits(row.monthEarnedPoints);
    return sum+(net < 0n ? -net : 0n);
  },0n);
  if (monthGross < 0n || monthGross > lifetimeGross ||
      negativeParts > pointUnits(value.monthReversedPoints)) return null;
  if (pointUnits(value.lifetimeRefundedPoints) > pointUnits(value.lifetimeSpentPoints) ||
      pointUnits(value.currentPoints) !== pointUnits(value.lifetimeEarnedPoints)-pointUnits(value.lifetimeSpentPoints)+
        pointUnits(value.lifetimeRefundedPoints)) return null;
  return {state:'connected',source:'confirmed-operating-point-entries-v1',unit:'POINT',
    ...Object.fromEntries(amountKeys.map(key=>[key,value[key]])),direct,referralTiers};
}
