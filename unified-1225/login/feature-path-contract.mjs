import {PLATFORM_PATH,verifyPlatformRequest} from '../platform/request-contract.mjs?v=20261122-platform-runtime';
import {GUARDIAN_REQUEST_RPC,verifyGuardianRequest} from '../guardian-care/request-contract.mjs?v=20261124-service-completion2';
import {verifyClinicRequest} from '../guardian-care/health/contract.mjs?v=20261124-service-completion2';
import {verifyStaffHomepageRequest} from './staff-homepage-contract.mjs?v=20261124-service-completion2';
import {HOMEPAGE_MEDIA_PATH,verifyHomepageMediaRequest} from './homepage-media-request-contract.mjs?v=20261125-homepage-photo1';
import {POLICY_PATH,validatePolicyPayload} from '../admin/offerwall/policy-contract.mjs?v=tnk-policy-v1';
import {OVERVIEW_PATH} from '../admin/offerwall/overview-contract.mjs?v=tnk-overview-v1';
const roots={homepage:'/functions/v1/clinic-owner-site/site',assistant:'/functions/v1/personal-assistant-core/assistant'};
export function verifyFeatureRequest(feature,path,{method='GET',body,requestKey}={}){
 if(typeof path!=='string'||!path.startsWith('/')||path.startsWith('//'))throw Error('INVALID_PATH');const url=new URL(path,'https://clgpzcjmchuingefjqfy.supabase.co');if(url.origin!=='https://clgpzcjmchuingefjqfy.supabase.co'||url.hash)throw Error('INVALID_PATH');
 if(feature==='demand'){
  if(path!=='/functions/v1/doctorpet-demand-board'||method!=='POST'||!['list','submit','interest','apply','admin_list','review'].includes(body?.op))throw Error('INVALID_DEMAND_PATH');
 }else if(feature==='homepage'){
  if(url.pathname===HOMEPAGE_MEDIA_PATH)verifyHomepageMediaRequest(path,{method,body,requestKey});
  else if(![roots.homepage,roots.homepage+'/context'].includes(url.pathname)||!['GET','POST'].includes(method)||method==='POST'&&(url.pathname!==roots.homepage||url.search)||[...url.searchParams.keys()].some(k=>!['hospitalId','roomId','publication'].includes(k)))throw Error('INVALID_OWNER_PATH');
 }else if(feature==='homepage_staff'){
  verifyStaffHomepageRequest(path,{method,body,requestKey});
 }else if(feature==='assistant'){
  if(url.search||!((method==='GET'&&url.pathname===roots.assistant+'/entries')||(method==='POST'&&url.pathname===roots.assistant+'/commands')))throw Error('INVALID_ASSISTANT_PATH');
 }else if(feature==='notifications'){
  if(url.search||method!=='GET'||url.pathname!==roots.assistant+'/notifications')throw Error('INVALID_NOTIFICATIONS_PATH');
 }else if(feature==='guardianInbox'){
  const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
  if(url.search||method!=='POST'||url.pathname!=='/rest/v1/rpc/doctorpet_owner_inbox'||requestKey!==undefined||!body||Object.keys(body).sort().join()!=='p_hospital_id,p_room_id'||!uuid(body.p_hospital_id)||!uuid(body.p_room_id))throw Error('INVALID_INBOX_PATH');
 }else if(feature==='healthClinic'){
  verifyClinicRequest(path,{method,body,requestKey});
 }else if(feature==='guardianRequests'){
  if(url.search||method!=='POST'||url.pathname!==GUARDIAN_REQUEST_RPC||requestKey!==undefined||!body||Object.keys(body).sort().join()!=='p_operation,p_payload')throw Error('INVALID_GUARDIAN_REQUEST_PATH');
  verifyGuardianRequest(body.p_operation,body.p_payload);
 }else if(feature==='offerwallOverview'){
  if(path!==OVERVIEW_PATH||url.search||method!=='GET'||body!==undefined||requestKey!==undefined)throw Error('INVALID_OFFERWALL_OVERVIEW_PATH');
 }else if(feature==='offerwallPolicy'){
  if(path!==POLICY_PATH||url.search||requestKey!==undefined||!['GET','POST'].includes(method)||
    (method==='POST'&&!validatePolicyPayload(body)))throw Error('INVALID_OFFERWALL_POLICY_PATH');
 }else if(feature==='platform'){
  if(url.pathname!==PLATFORM_PATH||url.search||method!=='POST')throw Error('INVALID_PLATFORM_PATH');
  verifyPlatformRequest(body,requestKey);
 }else if(feature==='health'){
  if(url.search||method!=='POST'||!['/rest/v1/rpc/doctorpet_health02','/rest/v1/rpc/doctorpet_health02_enroll'].includes(url.pathname))throw Error('INVALID_HEALTH_PATH');
 }else throw Error('INVALID_FEATURE');
 if(method==='GET'&&(body!==undefined||requestKey!==undefined))throw Error('INVALID_GET_BODY');return{path:url.pathname+url.search,method,body,requestKey};
}
