// Same-document bridge: reuse authenticated operating login client, never export a token.
import {createOperatingRoomsAdapter} from './operating-rooms-adapter.mjs?v=20261203-smooth';
const RPC='/rest/v1/rpc/doctorpet_onboarding06';
export function createOnboardingRoomBridge(client){
 if(!client||typeof client.status!=='function')throw Error('OPERATING_CLIENT_REQUIRED');
 const adapter=createOperatingRoomsAdapter({
  get loggedIn(){return client.signedIn===true;},
  request(path,options){
   if(path!==RPC||options?.method!=='POST'||options?.body?.p_operation!=='status'||Object.keys(options.body.p_payload??{}).length)throw Error('STATUS_ONLY_BRIDGE');
   return client.status();
  }
 });
 return Object.freeze({load:adapter.load,loadSnapshot:adapter.loadSnapshot,select:adapter.select,clear:adapter.clear});
}
