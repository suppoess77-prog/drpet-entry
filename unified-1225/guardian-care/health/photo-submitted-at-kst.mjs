// Reused from healthroom v15 a154c72c395029cc5a7672919e3bda98d9821aaa; operating context adaptation.
// Presentation only: no DTO mutation, authority, transport, or local-time inference.
// Accept an explicit ISO calendar date/time with Z or an ±HH:MM offset.
// Unknown offset -00:00, offset-free strings and invalid calendar values stay unknown.
const unknown = '날짜 확인 필요';

export function formatPhotoSubmittedAtKst(value) {
  if (typeof value !== 'string') return unknown;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!match) return unknown;
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, , zone] = match;
  const [year, month, day, hour, minute, second] =
    [yearText, monthText, dayText, hourText, minuteText, secondText ?? '0'].map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > days[month - 1] ||
      hour > 23 || minute > 59 || second > 59 || zone === '-00:00') return unknown;
  if (zone !== 'Z' && (Number(zone.slice(1, 3)) > 23 || Number(zone.slice(4, 6)) > 59)) return unknown;
  const epochMs = Date.parse(value);
  if (!Number.isFinite(epochMs)) return unknown;
  try {
    const formatter = new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul', calendar: 'gregory', numberingSystem: 'latn',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    });
    const parts = Object.fromEntries(formatter.formatToParts(epochMs).map(part => [part.type, part.value]));
    return `${parts.year.padStart(4, '0')}.${parts.month}.${parts.day} ${parts.hour}:${parts.minute} (한국시간)`;
  } catch {
    return unknown;
  }
}
