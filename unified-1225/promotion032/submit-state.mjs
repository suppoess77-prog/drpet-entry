// One attempt per mounted authenticated client/subject. No automatic retries or durable personal data.
const sessions=new WeakMap();
export function attemptFor(client,subjectId){let scopes=sessions.get(client);if(!scopes){scopes=new Map();sessions.set(client,scopes);}if(!scopes.has(subjectId)){let blocked=false;try{blocked=sessionStorage.getItem('doctorpet.promotion.pending.'+subjectId)==='1';}catch{blocked=true;}scopes.set(subjectId,{state:blocked?'UNCONFIRMED':'READY',subjectId});}return scopes.get(subjectId);}
export function claimAttempt(attempt){if(attempt.state!=='READY')throw Error('PROMOTION_ATTEMPT_LOCKED');const key='promotion07:'+crypto.randomUUID();try{sessionStorage.setItem('doctorpet.promotion.pending.'+attempt.subjectId,'1');}catch{throw Error('PROMOTION_LOCK_UNAVAILABLE');}attempt.state='SENDING';return key;}
export function settleAttempt(attempt,receipt){
 attempt.state=receipt?'CONFIRMED':'UNCONFIRMED';
 if(receipt){attempt.receiptId=receipt.id;try{sessionStorage.removeItem('doctorpet.promotion.pending.'+attempt.subjectId);}catch{}}
}
export function releaseRejectedAttempt(attempt){
 try{sessionStorage.removeItem('doctorpet.promotion.pending.'+attempt.subjectId);attempt.state='READY';}
 catch{attempt.state='UNCONFIRMED';}
}
export const NOTICE_VERSION='dp-promotion-privacy-20261108-v1';
export const NOTICE_SHA='1c62fb844d0b08dd32d962f1a94f55d4abe694968bff4fc9231934aadf39031e';
export async function verifyNotice(raw){const n=raw?.data??raw;if(n?.approved!==true||n.source!=='SERVER_APPROVED_NOTICE'||n.version!==NOTICE_VERSION||n.sha256!==NOTICE_SHA||typeof n.text!=='string')throw Error('NOTICE_UNCONFIRMED');const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(n.text)))].map(v=>v.toString(16).padStart(2,'0')).join('');if(hash!==NOTICE_SHA)throw Error('NOTICE_CHANGED');return n;}
