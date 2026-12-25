export const summaryLabels={activeMembers:'활성 회원',clinicalMembers:'수의사 회원',enterpriseMembers:'기업 회원',activeGroups:'운영 소모임',activeContacts:'기업 1:1 연결',pendingServiceRequests:'처리 중인 서비스 신청',pendingCommercialApplications:'승인 대기 기업 신청',orderRequests:'공동구매 신청 건수',requestedQuantity:'신청 수량',recordedRevenueKrw:'확인된 수납액 (원)'};
export function summaryCsv(value){
  const quote=value=>'"'+String(value??'').replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"';
  return '\uFEFF'+[['구분','집계'],...Object.entries(summaryLabels).filter(([key])=>value?.[key]!==null&&value?.[key]!==undefined&&Number.isFinite(Number(value[key]))).map(([key,label])=>[label,Number(value[key])])].map(row=>row.map(quote).join(',')).join('\r\n');
}
