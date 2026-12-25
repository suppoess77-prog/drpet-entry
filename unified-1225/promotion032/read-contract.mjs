// Read-only operating contract; no token, endpoint origin, writes or DEV fallback.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const endpoint='/functions/v1/doctorpet-promotion07/promotions/applications';
export function promotionReadPath(operation,{subjectId}={}){
 if(operation==='context'&&subjectId===undefined)return endpoint+'/context';
 if(!uuid.test(subjectId??''))throw Error('INVALID_PROMOTION_SUBJECT');
 if(operation==='notice')return endpoint+'/notice?'+new URLSearchParams({subjectId});
 if(operation==='list')return endpoint+'?'+new URLSearchParams({subjectId,count:'30'});
 throw Error('PROMOTION_READ_ONLY');
}
export function createOperatingPromotionReader({client,roomBridge,roomId}){
 let generation=0;
 async function read(operation){
  const run=++generation;
  const room=await roomBridge.select(roomId);
  if(room.kind!=='hospital'||room.isOwner!==true||!uuid.test(room.hospitalId??''))throw Error('PROMOTION_OWNER_REQUIRED');
  const result=await client.promotionRead('context');
  const contexts=result?.data;
  if(!Array.isArray(contexts)||!contexts.some(r=>r.subjectId===room.hospitalId))throw Error('PROMOTION_CONTEXT_DENIED');
  if(run!==generation)throw Error('PROMOTION_SCOPE_CHANGED');
  if(operation==='context')return contexts.filter(r=>r.subjectId===room.hospitalId);
  const answer=await client.promotionRead(operation,{subjectId:room.hospitalId});
  if(run!==generation)throw Error('PROMOTION_SCOPE_CHANGED');
  await roomBridge.select(roomId);
  if(run!==generation)throw Error('PROMOTION_SCOPE_CHANGED');
  return answer;
 }
 async function initial(){
  const run=++generation;
  const room=await roomBridge.select(roomId);
  if(run!==generation)throw Error('PROMOTION_SCOPE_CHANGED');
  if(room.kind!=='hospital'||room.isOwner!==true||!uuid.test(room.hospitalId??'')||typeof client.promotionRead!=='function')return {room,canRequest:false};
  let canRequest=false,contextUnavailable=false;
  try{const rows=(await client.promotionRead('context'))?.data;contextUnavailable=!Array.isArray(rows);canRequest=!contextUnavailable&&rows.some(row=>row?.subjectId===room.hospitalId);}catch{contextUnavailable=true;}
  if(run!==generation)throw Error('PROMOTION_SCOPE_CHANGED');
  return {room,canRequest,contextUnavailable};
 }
 return Object.freeze({read,initial,clear(){generation++;}});
}
