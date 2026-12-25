// Local-only candidate. Keep false until server contract and reviewer checks pass.
export const MANUAL_PURGE_ENABLED=true;
export const SCOPE='CLOSED_AND_30_DAYS_ELAPSED';
export function validateSummary(result){
 const s=result?.data;
 if(result?.ok!==true||!s||s.scope!==SCOPE||!Number.isSafeInteger(s.expiredCount)||s.expiredCount<0||!/^[a-f0-9]{64}$/.test(s.targetSetHash||'')||typeof s.asOf!=='string'||!Number.isFinite(Date.parse(s.asOf)))throw Error('만료 대상 응답을 확인할 수 없습니다. 삭제는 잠겨 있습니다.');
 for(const k of ['minExpiresAt','maxExpiresAt','minClosedAt','maxClosedAt'])if(s.expiredCount>0&&!Number.isFinite(Date.parse(s[k])))throw Error('대상 기간을 확인할 수 없습니다.');
 return {...s};
}
export function sameTargets(a,b){return a.expiredCount===b.expiredCount&&a.targetSetHash===b.targetSetHash;}
export function deletionBody(summary){return {action:'PURGE_EXPIRED',expectedCount:summary.expiredCount,targetSetHash:summary.targetSetHash,confirmation:'DELETE_EXPIRED_INQUIRIES'};}
export function installManualPurge({client,path,by,load,lock,isBusy,enabled=MANUAL_PURGE_ENABLED,confirmFinal=message=>window.confirm(message)}){
 let snapshot=null;
 const summaryURL=path+'?view=expiry_summary';
 const date=value=>new Date(value).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'});
 function gate(){by('purge-review').disabled=!enabled||isBusy();by('purge-execute').disabled=!enabled||isBusy()||!snapshot||snapshot.expiredCount===0||!by('purge-ack').checked;}
 function reset(){snapshot=null;by('purge-ack').checked=false;by('purge-confirmation').hidden=true;by('purge-summary').textContent='';gate();}
 function show(s){snapshot=s;by('purge-ack').checked=false;by('purge-confirmation').hidden=s.expiredCount===0;by('purge-summary').textContent=`삭제 대상 ${s.expiredCount}건 · 서버 확인 시각 ${date(s.asOf)} (한국시간). 기준: 상담 종료 후 30일이 경과한 문의. 종료일 ${date(s.minClosedAt)} ~ ${date(s.maxClosedAt)} / 보유기한 ${date(s.minExpiresAt)} ~ ${date(s.maxExpiresAt)} (한국시간).`;by('purge-status').textContent=s.expiredCount?'대상과 경고를 확인한 뒤 체크하고 삭제 버튼을 눌러 주세요. 아직 삭제하지 않았습니다.':'보유기간이 지난 문의가 없습니다. 삭제하지 않았습니다.';gate();}
 by('purge-review').textContent=enabled?'만료 대상 확인':'만료 대상 확인 · 연결 준비 중';
 by('purge-ack').addEventListener('change',gate);
 by('purge-cancel').addEventListener('click',()=>{if(isBusy())return;reset();by('purge-status').textContent='삭제를 취소했습니다. 삭제 요청을 보내지 않았습니다.';});
 by('purge-review').addEventListener('click',async()=>{
  if(!enabled||isBusy())return;reset();lock(true);
  try{show(validateSummary(await client.request(summaryURL)));}catch{reset();by('purge-status').textContent='대상 확인에 실패했습니다. 권한 또는 서버 연결을 확인한 후 다시 시도해 주세요. 삭제하지 않았습니다.';}finally{lock(false);gate();}
 });
 by('purge-execute').addEventListener('click',async()=>{
  if(!enabled||isBusy()||!snapshot||!snapshot.expiredCount||!by('purge-ack').checked)return;
  lock(true);let requestStarted=false;
  try{
   const latest=validateSummary(await client.request(summaryURL));
   if(!sameTargets(snapshot,latest)){show(latest);by('purge-status').textContent='삭제 대상이 변경됐습니다. 새 건수와 기준을 다시 확인해 주세요. 삭제하지 않았습니다.';return;}
   by('purge-summary').textContent=`삭제 대상 ${latest.expiredCount}건 · 최종 서버 확인 ${date(latest.asOf)} (한국시간). 상담 종료 후 30일이 지난 문의만 해당합니다.`;
   if(!confirmFinal(`최종 확인: 상담 종료 후 30일이 경과한 문의 ${latest.expiredCount}건을 영구 삭제할까요?\n서버 확인: ${date(latest.asOf)} (한국시간)\n종료일: ${date(latest.minClosedAt)} ~ ${date(latest.maxClosedAt)}\n보유기한: ${date(latest.minExpiresAt)} ~ ${date(latest.maxExpiresAt)} (한국시간)\n이 관리자 화면에서 복구할 수 없습니다. 취소하면 삭제하지 않습니다.`)){reset();by('purge-status').textContent='삭제를 취소했습니다. 삭제 요청을 보내지 않았습니다.';return;}
   requestStarted=true;
   const r=await client.request(path,{method:'POST',body:deletionBody(latest)});
   if(r?.ok!==true||r.data?.scope!==SCOPE||r.data?.deletedCount!==latest.expiredCount||!Number.isFinite(Date.parse(r.data?.executedAt)))throw Error('UNVERIFIED_DELETE');
   reset();by('purge-status').textContent=`만료 문의 ${r.data.deletedCount}건 삭제를 서버에서 확인했습니다. 처리 시각: ${date(r.data.executedAt)} (한국시간).`;
   try{await load();}catch{by('status').textContent='삭제는 확인했지만 문의 목록 새로고침에 실패했습니다. 새로고침해 주세요.';}
  }catch(e){reset();by('purge-status').textContent=requestStarted?'삭제 완료를 확인하지 못했습니다. 자동 재시도하지 않습니다. 만료 대상과 문의 목록을 새로 확인해 주세요. 대상이 변경된 경우 새 확인이 필요합니다.':'최종 대상 확인에 실패했습니다. 삭제 요청을 보내지 않았습니다.';}
  finally{lock(false);gate();}
 });
 reset();return {reset,gate};
}
