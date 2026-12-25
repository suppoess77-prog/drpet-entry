// Owner-room presentation only. Keep the shared template for the other rooms.
export function projectHospitalPromotion(root, room) {
  if (room?.kind !== 'hospital' || room.isOwner !== true) return false;
  const $ = selector => root.querySelector(selector);
  const set = (selector, value) => { const node = $(selector); if (node) node.textContent = value; };
  const remove = selector => root.querySelectorAll(selector).forEach(node => node.remove());
  const attr = (selector, key, value) => $(selector)?.setAttribute(key, value);
  root.dataset.hospitalOnly = 'true';
  remove('#dp7-business, [href="#dp7-business"], .dp7-role-card.enterprise, .dp7-role-footnote, .dp7-apply-tabs, #dp7-enterprise-panel, [data-apply="enterprise"], [data-dialog="enterprise-paths"], [data-dialog="join-enterprise"], [data-dialog="enter-enterprise"], [data-dialog="vet"]');
  remove('.dp7-role-card.hospital [data-dialog="join-hospital"]');
  const kicker = $('.dp7-hero .dp7-kicker');
  if (kicker?.lastChild?.nodeType === 3) kicker.lastChild.textContent = ' 동물병원을 위한 무료 홍보 혜택';
  set('.dp7-breadcrumb .dp7-pill', '우리 동물병원의 좋은 경험을 알려요');
  set('.dp7-hero-copy > p', '우리 병원의 검진과 체험 이야기를 닥터펫 서포터즈와 함께 전해 보세요.');
  set('.dp7-hero-note', '기본 홍보·매칭 지원 무료 · 검진·체험은 병원에서 준비');
  set('.dp7-stat-free small', '동물병원 기본 홍보 지원');
  set('#dp7-start-title', '우리 병원 홍보를 시작해 볼까요?');
  set('#dp7-start .dp7-section-head > p', '알리고 싶은 이야기와 제공할 체험을 정해 보세요.');
  set('.dp7-role-card.hospital .dp7-role-label', '동물병원');
  $('.dp7-role-grid')?.style.setProperty('grid-template-columns', 'minmax(0, 1fr)');
  set('#dp7-together .dp7-subtitle', '동물병원이 준비한 경험을 닥터펫 서포터즈와 연결합니다.');
  set('.dp7-benefit-card:first-child .dp7-number', '01 · 동물병원');
  set('.dp7-benefit-card:first-child h3', '우리 병원에서 어떤 체험을 준비할까요?');
  set('.dp7-benefit-card:first-child p', '건강검진·상담 등 제공할 체험과 알리고 싶은 우리 병원의 이야기를 정리해요.');
  set('.dp7-benefit-card:first-child .dp7-bottom-label', '동물병원은 검진·체험을 준비해요');
  set('.dp7-benefit-card:last-child p', '서포터즈가 우리 병원 방문과 체험 이야기를 합의한 채널에 전해요. 제공받은 혜택도 함께 알립니다.');
  set('.dp7-story-copy > p', '우리 병원에서 경험한 이야기가 닥터펫 서포터즈의 일상 속에서 진솔하게 이어지도록 연결해요.');
  set('.dp7-cost-note p', '병원은 합의한 검진·체험을 준비해요. 추가 제작이나 별도 광고는 사전에 협의하고, 참여 인원이나 홍보 성과를 보장하지는 않아요.');
  set('#dp7-process .dp7-subtitle', '병원의 신청 내용과 서포터즈의 참여 조건을 확인한 뒤 진행합니다.');
  set('.dp7-steps li:nth-child(1) span', '우리 병원에서 제공할 검진·체험을 정리해요.');
  set('.dp7-steps li:nth-child(2) span', '병원 명의와 진행 조건을 확인해요.');
  set('#dp7-apply-title', '우리 병원 무료 홍보 신청');
  set('#dp7-apply .dp7-subtitle', '알리고 싶은 우리 병원 이야기와 체험 내용을 남겨 주세요.');
  attr('#dp7-hospital-panel', 'aria-labelledby', 'dp7-hospital-heading');
  $('#dp7-hospital-panel')?.removeAttribute('role');
  const faq = [...root.querySelectorAll('.dp7-faq-list details')];
  for (const item of faq) {
    const summary = item.querySelector('summary');
    const question = summary?.textContent ?? '';
    if (/기업관|수의사방/.test(question)) { item.remove(); continue; }
    if (question.includes('기업도')) {
      summary.textContent = '우리 병원 홍보는 무료인가요?';
      item.querySelector('p').textContent = '네. 닥터펫의 기본 홍보·매칭 지원은 무료예요. 병원은 합의한 검진·체험을 준비하고, 추가 제작이나 광고 비용은 사전에 협의해요.';
    }
    if (question.includes('새로운 보호자')) item.querySelector('p').textContent = '아니요. 이곳은 동물병원의 홍보 신청을 위한 공간이에요. 기존 닥터펫 서포터즈와 연결하며 신규 서포터즈 모집은 진행하지 않아요.';
    if (question.includes('홍보 결과')) item.querySelector('p').textContent = '신청만으로 매칭이 확정되지는 않아요. 지역·일정·체험 조건을 확인하고 참여자를 연결해요. 인원, 횟수, 홍보 성과는 보장하지 않아요.';
    if (question.includes('SNS')) item.querySelector('p').textContent = '서포터즈가 실제 방문 경험을 전하고 제공받은 체험도 함께 밝혀요. 특정 별점이나 긍정 후기를 요구하지 않으며, 게시 범위는 사전에 협의해요.';
    if (question.includes('이 파일')) { summary.textContent = '신청이 접수됐는지 어디서 확인하나요?'; item.querySelector('p').textContent = '신청 후에는 상단의 ‘내 신청’에서 접수 내역을 확인할 수 있어요.'; }
  }
  set('.dp7-end h2', '우리 병원의 진심을, 더 가까운 보호자에게.');
  set('.dp7-footer > div:nth-child(2) p', '동물병원 무료 홍보 지원 · 이미지는 실제 참여 사례가 아닌 연출 이미지입니다.');
  attr('.dp7-mobile-cta', 'aria-label', '동물병원 무료 홍보 신청');
  return true;
}
