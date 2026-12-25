import{NOTICE_VERSION,NOTICE_SHA}from'./submit-state.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function verifyReceipt(record,subjectId){const r=record?.receipt;if(record?.subjectType!=='HOSPITAL'||record.subjectId!==subjectId||!uuid.test(record.id??'')||!['RECEIVED','REVIEWING','ON_HOLD','CONTACTED','COMPLETED','CANCELLED'].includes(record.state)||typeof record.title!=='string'||!record.title.trim()||!uuid.test(r?.consentId??'')||!uuid.test(r?.policyVersionId??'')||r.policyCode!=='DOCTORPET_PROMOTION_APPLICATION_PRIVACY'||r.policyVersion!==1||r.noticeVersion!==NOTICE_VERSION||r.noticeSha256!==NOTICE_SHA||r.status!=='AGREED'||!Number.isFinite(Date.parse(r.agreedAt))||r.withdrawnAt!=null)throw Error('RECEIPT_UNCONFIRMED');return{id:record.id,consentId:r.consentId};}
export function createSubmitVerified({client,reader,subjectId,isCurrent}){
 return async(draft,claimRequestKey)=>{
  await reader.read('context');
  if(!isCurrent()||!client.signedIn||draft.subjectType!=='HOSPITAL'||draft.subjectId!==subjectId)throw Error('SCOPE_CHANGED');
  const body=Object.fromEntries(['title','description','capacity','region','startsAt','endsAt','benefits','requestedBudget'].map(k=>[k,draft.body[k]]));
  const result=await client.promotionSubmit({requestKey:claimRequestKey(),body:{subjectType:'HOSPITAL',subjectId,body,privacyAccepted:true,privacyNoticeVersion:NOTICE_VERSION}});
  return verifyReceipt(result?.data,subjectId);
 };
}
