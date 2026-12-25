import {mountR3Owner} from '../r3-owner/owner-integration.mjs?v=20261201-clinic-pilot';
import {STAFF_SITE_API,createStaffEditorContract,selectStaffContext} from './contract.mjs';
import {loadStaffContext,createStaffFeatureAdapter} from './adapter.mjs';

// Reuses the approved editor layout. Permission and receipt contracts stay staff-specific.
export async function mountClinicStaffEditor({host,client,entry={},isCurrent=()=>true,enabled=false,signal,onDenied=()=>{},loadAddressRows}={}){
 if(!enabled)throw Error('STAFF_SITE_INTEGRATION_OFF');
 let alive=true,view,adapter;
 const current=()=>alive&&isCurrent()&&!signal?.aborted;
 const dispose=()=>{alive=false;adapter?.invalidate();view?.dispose();};
 try{
  const context=await loadStaffContext({client,entry,isCurrent:current,signal});
  if(!current())return{dispose};
  const scope=selectStaffContext(context.contexts,entry);
  adapter=createStaffFeatureAdapter({client,scope,actorAuthId:context.actorAuthId,isCurrent:current,signal,onDenied:()=>{if(alive)onDenied();}});
  const contract=createStaffEditorContract({scope,actorAuthId:context.actorAuthId});
  view=await mountR3Owner(host,adapter,{enabled:true,editorContract:contract,loadAddressRows});
  if(!current())dispose();
  return {dispose,scope,actorAuthId:context.actorAuthId,revalidate:()=>adapter.request(STAFF_SITE_API+'/context?'+new URLSearchParams({hospitalId:scope.hospitalId,roomId:scope.roomId}))};
 }catch(error){dispose();throw error;}
}
