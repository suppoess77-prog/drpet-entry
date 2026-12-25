import {element as el,button,dateLabel} from './ui.mjs?v=20261124-community3';
import {numberLabel,referralMetricsCsv} from './network-model.mjs?v=20261124-expansion1';
export function renderReferralMetrics(host,data){
 const card=el('section',undefined,'network-card'),counts=el('div',undefined,'network-grid');
 card.append(el('p','집계 시작: '+dateLabel(data.windowStart)+' · 최대 최근 90일','network-note'));
 for(const [key,label]of [['clickEvents','링크 방문 기록'],['signupMembers','가입 신청 회원'],['approvedMembers','승인 회원'],['activeMembers','현재 활성 회원']]){const item=el('article',undefined,'network-metric');item.append(el('p',label),el('strong',numberLabel(data[key])));counts.append(item);}card.append(counts);
 card.append(el('p','방문은 같은 브라우저 탭의 중복을 제외한 익명 기록이며, 사람 수가 아닙니다. 가입·승인은 같은 기간에 실제 추천으로 접수한 회원을 한 명씩 집계합니다. 방문 기록과 개별 회원을 연결하지 않으므로 방문 대비 가입률로 계산하지 않습니다.','network-note'));
 if(data.capped)card.append(el('p','일부 날짜에 방문 집계 한도에 도달했습니다. 방문 수는 실제보다 적게 집계될 수 있습니다.','network-status'));
 card.append(button('추천 집계 CSV',()=>{const url=URL.createObjectURL(new Blob([referralMetricsCsv(data)],{type:'text/csv;charset=utf-8'})),a=el('a');a.href=url;a.download='doctorpet-referral-counts.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}));host.append(card);
}
