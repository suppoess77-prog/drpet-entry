// PC veterinarian welcome presentation only: no requests, storage or business actions.
const escapeText=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const VET_GREETINGS=Object.freeze([
 '오늘도 행복한 하루 보내세요!', '따뜻한 마음이 전해지는 하루 되세요.', '오늘도 선생님의 하루를 응원합니다.',
 '작은 기쁨이 함께하는 하루 되세요.', '잠깐의 여유도 챙기는 하루 되세요.', '오늘도 반갑습니다. 편안히 둘러보세요.',
 '좋은 만남이 이어지는 하루 되세요.', '선생님의 다정한 마음을 응원합니다.', '미소 짓는 순간이 많은 하루 되세요.',
 '오늘도 차근차근, 힘찬 하루 보내세요.', '새로운 소식을 함께 만나보세요.', '오늘도 나를 위한 여유를 챙겨보세요.',
 '반가운 소식이 찾아오는 하루 되세요.', '선생님의 소중한 하루를 응원합니다.', '오늘도 따뜻한 인사를 전합니다.',
 '마음에 작은 쉼표를 더하는 하루 되세요.', '좋은 에너지와 함께 하루를 시작하세요.', '오늘도 밝은 미소로 만나 뵙습니다.',
 '함께 나누는 즐거움이 가득하길 바랍니다.', '소소한 행복을 발견하는 하루 되세요.', '오늘도 수의사방에 오신 것을 환영합니다.'
]);
export function vetGreetingForDate(now=Date.now()){
 const day=Math.floor((Number(now)+9*60*60*1000)/86400000);
 return VET_GREETINGS[((day%VET_GREETINGS.length)+VET_GREETINGS.length)%VET_GREETINGS.length];
}
// Use the current authenticated profile value supplied by the existing shell.
export function vetWelcomeHeader(profileName){
 const name=typeof profileName==='string'?profileName.trim():'';
 return `<div class="vet-simple-header"><span>수의사 개인방</span><strong>${name?`${escapeText(name)} 수의사님`:'수의사님, 반갑습니다'}</strong></div>`;
}
