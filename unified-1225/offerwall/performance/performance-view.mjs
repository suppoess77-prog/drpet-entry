// Shared server/browser read contract. Keep operating counts separate from the
// DEV ledger and do not turn an unconnected points source into a zero balance.
const monthPattern = /^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$/;
const count = value => Number.isSafeInteger(value) && value >= 0;
const seoul = new Intl.DateTimeFormat('en-CA', {
  timeZone:'Asia/Seoul', year:'numeric', month:'2-digit', day:'2-digit',
  hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23',
});

export function validPerformanceMonth(value) {
  return typeof value === 'string' && monthPattern.test(value) && value.slice(0,4) <= '9998';
}

function boundary(value, expectedMonth) {
  if (typeof value !== 'string' || !/[T ]\d{2}:\d{2}:\d{2}(?:\.0+)?(?:Z|[+-]\d{2}:?\d{2})$/.test(value)) return false;
  const at = Date.parse(value);
  if (!Number.isFinite(at)) return false;
  const parts = Object.fromEntries(seoul.formatToParts(new Date(at)).map(part => [part.type,part.value]));
  return parts.year.padStart(4,'0')+'-'+parts.month === expectedMonth &&
    parts.day === '01' && parts.hour === '00' && parts.minute === '00' && parts.second === '00';
}

export function readOperatingPerformance(value, {month} = {}) {
  if (!validPerformanceMonth(month) || !value || value.scope !== 'offerwall-operating' ||
      value.dataMode !== 'OPERATING' || value.timeZone !== 'Asia/Seoul' || value.month !== month ||
      value.rewardsEnabled !== false || value.payoutsEnabled !== false) return null;
  const [year,number] = month.split('-').map(Number);
  const nextMonth = number === 12 ? String(year+1).padStart(4,'0')+'-01' :
    String(year).padStart(4,'0')+'-'+String(number+1).padStart(2,'0');
  if (!boundary(value.startsAt,month) || !boundary(value.endsAt,nextMonth)) return null;
  const source = value.referrals;
  if (!Array.isArray(source?.tiers) || source.tiers.length !== 4) return null;
  const tiers = [];
  const totals = {totalMembers:0,monthJoinedMembers:0,unknownJoinedAtMembers:0};
  for (const [index,row] of source.tiers.entries()) {
    if (!row || row.level !== index+1 || !count(row.totalMembers) || !count(row.monthJoinedMembers) ||
        !count(row.unknownJoinedAtMembers) || row.monthJoinedMembers > row.totalMembers-row.unknownJoinedAtMembers) return null;
    const clean = {level:row.level,totalMembers:row.totalMembers,
      monthJoinedMembers:row.monthJoinedMembers,unknownJoinedAtMembers:row.unknownJoinedAtMembers};
    for (const key of Object.keys(totals)) {
      totals[key] += clean[key];
      if (!count(totals[key])) return null;
    }
    tiers.push(clean);
  }
  if (Object.keys(totals).some(key => source.totals?.[key] !== totals[key]) ||
      source.state !== (totals.unknownJoinedAtMembers > 0 ? 'partial' : 'available')) return null;
  const points = value.points;
  if (points?.state !== 'not-connected' || points.monthEarnedPoints !== null ||
      points.lifetimeEarnedPoints !== null || points.currentPoints !== null) return null;
  return {
    scope:'offerwall-operating',dataMode:'OPERATING',timeZone:'Asia/Seoul',month,
    startsAt:value.startsAt,endsAt:value.endsAt,
    referrals:{state:source.state,tiers,totals},
    points:{state:'not-connected',monthEarnedPoints:null,lifetimeEarnedPoints:null,currentPoints:null},
    rewardsEnabled:false,payoutsEnabled:false,
  };
}
