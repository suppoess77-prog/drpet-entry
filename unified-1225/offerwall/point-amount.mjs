// One basis point of a whole POINT is the smallest possible share of an
// integer point pool under an integer-basis-point allocation policy.
const amountPattern = /^(-?)(0|[1-9][0-9]{0,39})(?:\.([0-9]{1,4}))?$/;

export function validPointAmount(value, signed = false, wholeDigitLimit = 40) {
  if (typeof value !== 'string') return false;
  const match = amountPattern.exec(value);
  if (!match || match[2].length > wholeDigitLimit) return false;
  return !match[1] || (signed && /[1-9]/.test(value));
}

export function pointUnits(value) {
  if (!validPointAmount(value, true)) throw Error('INVALID_POINT_AMOUNT');
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole + fraction.padEnd(4, '0'));
}

export function formatPoints(value) {
  if (!validPointAmount(value, true)) throw Error('INVALID_POINT_AMOUNT');
  const [whole, fraction = ''] = value.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const remainder = fraction.replace(/0+$/, '');
  return remainder ? grouped + '.' + remainder : grouped;
}
