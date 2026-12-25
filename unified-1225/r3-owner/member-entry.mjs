import {PILOT_OWNER_ROOM} from '../login/owner-homepage-entry.mjs';
import {createMemberFeatureAdapter} from '../operating-rooms/feature-adapter.mjs?v=20261125-homepage-entry2';
import {mountR3Owner} from './owner-integration.mjs?v=20261218-draft-preview';
// Explicit isolated candidate. No automatic production enablement.
export async function mountR3MemberHomepage({host,client,bridge,roomId,isCurrent,enabled=false,onLayoutReady,editOnly=false}){
 if(!enabled)throw Error('R3_INTEGRATION_OFF');
 let alive=true,view;const initialAccount=client.accountId;
 const current=()=>alive&&client.signedIn&&isCurrent()&&(!initialAccount||!client.accountId||client.accountId===initialAccount);
 const container=host.ownerDocument.createElement('section');host.replaceChildren(container);
 const dispose=()=>{alive=false;view?.dispose();container.replaceChildren();container.remove();};
 async function verifyOwner(){
  const room=await bridge.select(roomId);
  if(!current())return;
  if(room.kind!=='hospital'||!room.isOwner)throw Error('OWNER_REQUIRED');
 }
 const adapter=createMemberFeatureAdapter({client,bridge,roomId,feature:'homepage',isCurrent:current});
 try{
  view=await mountR3Owner(container,adapter,{enabled:true,verifyOwner,onLayoutReady,compactHeader:true,editOnly,isPilot:roomId===PILOT_OWNER_ROOM});
  if(!current())dispose();
  return{dispose};
 }catch(error){dispose();throw error;}
}
