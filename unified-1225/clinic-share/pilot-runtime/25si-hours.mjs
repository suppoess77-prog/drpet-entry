// Standard hours confirmed for this pilot. Explicit edits always win.
export function twentyFiveClinicHours(value=''){
 const hours=value.trim();
 if(hours&&!/^진료\s*시간은\s*(?:동물)?병원에\s*문의해\s*주세요[.!]?$/.test(hours))return value;
 return '09:00~18:00\n요일별 진료시간은 방문 전 병원에 확인해 주세요.';
}
