import {clinicDefaultIntroduction,clinicLandingNews} from './clinic-landing-copy.mjs?v=20261202-fixed-copy';
export const TWENTY_FIVE_INTRO=clinicDefaultIntroduction('25시 동물병원');
export const TWENTY_FIVE_NEWS=clinicLandingNews('25시 동물병원',{careEnabled:true});
const oldIntro='25시동물병원입니다. 진료시간과 내원 문의는 병원 대표전화로 연락해 주세요.';
const oldStarter='안녕하세요. 25시 동물병원입니다.\n반려동물의 평소 모습과 달라진 점이 있다면 진료 때 편하게 말씀해 주세요. 진료시간과 오시는 길은 아래에서 확인하실 수 있어요.';
export function twentyFiveIntro(value,fallback=''){
 const text=value.trim();
 return !text||text===oldIntro||text===oldStarter||text===TWENTY_FIVE_INTRO.replace('\n보호자님이',' 보호자님이')||text===fallback||/^병원 소개를 준비 중입니다[.!]?$/.test(text)?TWENTY_FIVE_INTRO:value;
}
export function twentyFiveNews(value){
 return /^보호자님[,.]?\s*안녕하세요[.!]?$/.test(value.trim())?TWENTY_FIVE_NEWS:value;
}
