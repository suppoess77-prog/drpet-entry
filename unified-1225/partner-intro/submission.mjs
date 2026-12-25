// Accept an existing, authorized transport only. No browser storage or implicit network fallback.
export const FORM_URL = 'https://drpet.kr/partner-intro/';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
export function sessionBatch(transport, notice, random=()=>crypto.randomUUID()){
  if(typeof transport!=='function'||!notice?.policyId||!/^[a-f0-9]{64}$/.test(notice.noticeSha256)) throw Error('CLOSED');
  const {policyId,noticeSha256}=notice;
  let pending=null,active=null,finished=null,epoch=0;
  return Object.freeze({
    submit(serialized,confirmed) {
      if(confirmed!==true)throw Error('CONSENT_REQUIRED');
      if(pending&&pending.snapshot!==serialized)throw Error('UNCONFIRMED_PRIOR_REQUEST');
      if(active)return active;
      if(finished)return Promise.resolve(finished);
      const snapshot=JSON.parse(serialized);
      if(!Array.isArray(snapshot[1])||!snapshot[1].length||snapshot[1].length>200||
         !snapshot[1].every(r=>Array.isArray(r)&&r.length===6&&r[5]===true))throw Error('INVALID_BATCH');
      pending??={snapshot:serialized,id:random()};
      if(!uuid.test(pending.id))throw Error('INVALID_REQUEST_ID');
      const id=pending.id, n=snapshot[1].length, version=epoch;
      active=Promise.resolve().then(()=>{
        if(version!==epoch)throw Error('CLEARED');
        return transport({requestId:id,body:{snapshot,privacyConsent:true,policyId,noticeSha256}});
      }).then(r=>{
        if(version!==epoch||!r||r.ok!==true||r.committed!==true||!uuid.test(r.receiptId)||
           r.requestId!==id||r.count!==n)throw Error('UNCONFIRMED');
        finished=Object.freeze({count:n,receiptId:r.receiptId});
        return finished;
      }).finally(()=>{if(version===epoch)active=null});
      return active;
    },
    clear(){epoch++;active=null;pending=null;finished=null;}
  });
}
