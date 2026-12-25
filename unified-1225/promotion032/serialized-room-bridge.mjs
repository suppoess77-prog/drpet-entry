// Serialize this feature's read-only room checks. Do not change the global bridge or auth policy.
export function serializeRoomChecks(roomBridge,isCurrent){
 let tail=Promise.resolve();
 return Object.freeze({select(roomId){
  const run=tail.catch(()=>{}).then(()=>{if(!isCurrent())throw Error('PROMOTION_SCOPE_CHANGED');return roomBridge.select(roomId);}).then(room=>{if(!isCurrent())throw Error('PROMOTION_SCOPE_CHANGED');return room;});
  tail=run.catch(()=>{});return run;
 }});
}
