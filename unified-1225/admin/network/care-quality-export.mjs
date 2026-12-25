const tz='Asia/Seoul';
const date=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZone:tz});
function timestamp(ms){
 const p=Object.fromEntries(date.formatToParts(ms).map(x=>[x.type,x.value]));
 return p.year+'-'+p.month+'-'+p.day+' '+p.hour+':'+p.minute+':'+p.second;
}
export function validateCareQuality(stats,expectedClinic=null){
 if(!/^[0-9]{18}$/.test(stats?.clinic||'')||(expectedClinic&&stats.clinic!==expectedClinic)||typeof stats.clinicName!=='string'||!stats.clinicName.trim()||stats.clinicName.length>120||stats.periodDays!==7||![stats.start,stats.checkedAt,stats.registrations,stats.activeConversations,stats.answered,stats.unanswered].every(v=>Number.isSafeInteger(v)&&v>=0)
  ||stats.start!==stats.checkedAt-7*86400000||stats.checkedAt>8640000000000000||stats.answered+stats.unanswered!==stats.activeConversations
  ||stats.visitors!==null||(stats.firstReplyAvgMs!==null&&(!Number.isSafeInteger(stats.firstReplyAvgMs)||stats.firstReplyAvgMs<0)))throw Error('통계 응답을 확인할 수 없습니다.');
 return stats;
}
export function careQualityCsv(data){
 const s=validateCareQuality(data);
 const rows=[['기관','기간 시작(KST)','집계 시각(KST)','신규 등록 건수','문의가 들어온 대화','답변 완료','미답변','평균 첫 답변 시간(초)','방문자 수'],
 [s.clinicName,timestamp(s.start),timestamp(s.checkedAt),s.registrations,s.activeConversations,s.answered,s.unanswered,s.firstReplyAvgMs===null?'답변 기록 없음':Math.round(s.firstReplyAvgMs/1000),'수집 전']];
 return '\uFEFF'+rows.map(row=>row.map(v=>{const raw=String(v);const safe=typeof v==='string'&&/^[\s\uFEFF]*[=+@-]/.test(raw)?"'"+raw:raw;return '"'+safe.replaceAll('"','""')+'"';}).join(',')).join('\r\n')+'\r\n';
}
export function downloadCareQualityCsv(data,doc=document){
 const blob=new Blob([careQualityCsv(data)],{type:'text/csv;charset=utf-8'});
 const url=URL.createObjectURL(blob), a=doc.createElement('a');
 const filename=validateCareQuality(data).clinicName.replace(/[^\p{L}\p{N} _.-]/gu,' ').trim().slice(0,70)||'동물병원';
 a.href=url;a.download='닥터펫-'+filename+'-건강관리실-7일-통계.csv';
 doc.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
