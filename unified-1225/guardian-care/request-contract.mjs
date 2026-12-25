export const GUARDIAN_REQUEST_RPC = '/rest/v1/rpc/doctorpet_guardian_requests';
export const REQUEST_SCHEMA = 'DP_GUARDIAN_REQUESTS_V1';
const uuid = x => typeof x === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
const hash = x => typeof x === 'string' && /^[0-9a-f]{64}$/.test(x);
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const keys = (x, required, optional = []) => object(x) && required.every(k => Object.hasOwn(x,k)) && Object.keys(x).every(k => [...required,...optional].includes(k));
const text = x => typeof x === 'string' && x.trim().length > 0 && x.length <= 3000;
const rev = x => Number.isSafeInteger(x) && x > 0 && x < 2147483647;
const date = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x+'T00:00:00Z')) && new Date(x+'T00:00:00Z').toISOString().slice(0,10) === x;
const time = x => typeof x === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(x);

export function verifyGuardianRequest(operation, payload) {
  let valid=false;
  if(operation==='context') valid=keys(payload,[]);
  if(operation==='own_list') valid=keys(payload,[],['beforeId']) && (!Object.hasOwn(payload,'beforeId') || uuid(payload.beforeId));
  if(operation==='own_record') valid=keys(payload,['requestId']) && uuid(payload.requestId);
  if(operation==='inbox') valid=keys(payload,['hospitalId','roomId'],['beforeId']) && uuid(payload.hospitalId) && uuid(payload.roomId) && (!Object.hasOwn(payload,'beforeId') || uuid(payload.beforeId));
  if(operation==='owner_record') valid=keys(payload,['hospitalId','roomId','requestId']) && ['hospitalId','roomId','requestId'].every(k=>uuid(payload[k]));
  if(operation==='submit') {
    const c=payload?.consent;
    valid=keys(payload,['hospitalId','kind','text','requestKey','consent'],['desiredDate','desiredTime']) &&
      uuid(payload.hospitalId) && uuid(payload.requestKey) && text(payload.text) && ['INQUIRY','BOOKING'].includes(payload.kind) &&
      keys(c,['accepted','replyDisclosure','policyVersionId','noticeSha256']) && c.accepted===true && c.replyDisclosure===true && uuid(c.policyVersionId) && hash(c.noticeSha256) &&
      (payload.kind==='BOOKING' ? date(payload.desiredDate) && time(payload.desiredTime) : !Object.hasOwn(payload,'desiredDate') && !Object.hasOwn(payload,'desiredTime'));
  }
  if(operation==='acknowledge' || operation==='reply') valid=keys(payload,
    ['hospitalId','roomId','requestId','revision','requestKey',...(operation==='reply'?['text','confirmed']:[])]) &&
    ['hospitalId','roomId','requestId','requestKey'].every(k=>uuid(payload[k])) && rev(payload.revision) &&
    (operation!=='reply' || text(payload.text) && payload.confirmed===true);
  if(operation==='cancel') valid=keys(payload,['requestId','revision','requestKey']) && uuid(payload.requestId) && uuid(payload.requestKey) && rev(payload.revision);
  if(operation==='withdraw') valid=keys(payload,['requestId','requestKey']) && uuid(payload.requestId) && uuid(payload.requestKey);
  if(!valid) throw new TypeError('GUARDIAN_REQUEST_INPUT_INVALID');
  return {p_operation:operation,p_payload:payload};
}

export function createGuardianRequestClient(client) {
  if(typeof client?.featureRequest!=='function') throw new TypeError('GUARDIAN_REQUEST_SESSION_REQUIRED');
  return async (operation,payload={},signal) => {
    const response=await client.featureRequest('guardianRequests',GUARDIAN_REQUEST_RPC,{method:'POST',body:verifyGuardianRequest(operation,payload),signal});
    if(response?.schema!==REQUEST_SCHEMA || response.appointmentConfirmed!==false) throw new TypeError('GUARDIAN_REQUEST_RESPONSE_INVALID');
    return response;
  };
}

export function guardianRequestLoginLink({view='requests',hospitalId,roomId}={}) {
  const p=new URLSearchParams({community:'1',view:'guardian-care',careView:view==='health'?'health':'requests'});
  for(const [key,value] of Object.entries({hospitalId,roomId})) if(value!==undefined) {if(!uuid(value))throw new TypeError('GUARDIAN_REQUEST_SCOPE_INVALID');p.set(key,value.toLowerCase());}
  return '/unified-1225/login/?'+p;
}
