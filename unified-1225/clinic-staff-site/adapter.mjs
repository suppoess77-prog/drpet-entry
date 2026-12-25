import {verifyStaffHomepageRequest} from '../login/staff-homepage-contract.mjs';
import {STAFF_SITE_API,uuid,readStaffContexts,selectStaffContext,assertSameStaffContext} from './contract.mjs';
const failure=(code,status=403)=>Object.assign(new Error(code),{code,status});
export async function loadStaffContext({client,entry={},isCurrent=()=>true,signal}){
 const auth=client?.accountId;
 const active=()=>client?.signedIn===true&&client.accountId===auth&&isCurrent()&&!signal?.aborted;
 if(!uuid(auth)||!active())throw failure('STAFF_SITE_LOGIN_REQUIRED',401);
 const status=await client.status();
 if(!active())throw failure('STAFF_SITE_SCOPE_INACTIVE',401);
 if(status?.emailVerified!==true||status.personStatus!=='ACTIVE'||status.membershipState!=='ACTIVE'||!uuid(status.personId))throw failure('STAFF_SITE_MEMBER_REQUIRED');
 const hint=entry.hospitalId?{hospitalId:entry.hospitalId,roomId:entry.roomId}:{};
 const query=new URLSearchParams(hint),response=await client.featureRequest('homepage_staff',STAFF_SITE_API+'/context'+(query.size?'?'+query:''),{signal});
 if(!active())throw failure('STAFF_SITE_SCOPE_INACTIVE',401);
 return {actorAuthId:auth,actorPersonId:status.personId,contexts:readStaffContexts(response,{actorPersonId:status.personId,hint})};
}

export function createStaffFeatureAdapter({client,scope,actorAuthId,isCurrent=()=>true,signal,onDenied=()=>{}}){
 let alive=true;
 const active=()=>alive&&client.signedIn===true&&client.accountId===actorAuthId&&isCurrent()&&!signal?.aborted;
 const invalidate=()=>{if(alive){alive=false;onDenied();}};
 async function refresh(){
  if(!active())throw failure('STAFF_SITE_SCOPE_INACTIVE',401);
  const query=new URLSearchParams({hospitalId:scope.hospitalId,roomId:scope.roomId});
  const response=await client.featureRequest('homepage_staff',STAFF_SITE_API+'/context?'+query,{signal});
  if(!active())throw failure('STAFF_SITE_SCOPE_INACTIVE',401);
  assertSameStaffContext(selectStaffContext(readStaffContexts(response,{actorPersonId:scope.actorPersonId,hint:scope}),scope),scope);
  return response;
 }
 return Object.freeze({invalidate,get loggedIn(){return active();},async request(path,options={}){
  if(!active()){invalidate();throw failure('STAFF_SITE_SCOPE_INACTIVE',401);}
  const method=options.method??'GET',url=new URL(path,'https://mabvxdcpmfdzrqlgkxqn.supabase.co');
  let publicationRead=false;
  try{
   verifyStaffHomepageRequest(path,options);
   if(url.pathname===STAFF_SITE_API+'/context'){
    if(method!=='GET'||['hospitalId','roomId'].some(k=>url.searchParams.has(k)&&url.searchParams.get(k)!==scope[k]))throw failure('STAFF_SITE_SCOPE_MISMATCH');
    return await refresh();
   }
   if(url.pathname!==STAFF_SITE_API||method==='POST'&&url.search)throw failure('STAFF_SITE_PATH_INVALID');
   for(const key of ['hospitalId','roomId','approvalId'])if((method==='POST'?options.body?.[key]:url.searchParams.get(key))!==scope[key])throw failure('STAFF_SITE_SCOPE_MISMATCH');
   publicationRead=method==='GET'&&url.searchParams.get('publication')==='1';
   await refresh();
   if(method==='POST'){
    const operation=options.body?.operation;
    if(['SAVE','RECONCILE_SAVE'].includes(operation)?!scope.permissions.edit:!scope.permissions.publish)throw failure('STAFF_SITE_PERMISSION_REQUIRED');
   }
   const result=await client.featureRequest('homepage_staff',path,{...options,signal});
   if(!active())throw failure('STAFF_SITE_SCOPE_INACTIVE',401);
   return result;
  }catch(error){
   if(error.status===403&&publicationRead&&active()){
    try{await refresh();throw Object.assign(error,{retainStaffEditor:true});}
    catch(recheck){if(recheck.retainStaffEditor===true)throw recheck;invalidate();throw recheck;}
   }
   if(error.status===401||error.status===403||!active())invalidate();
   throw error;
  }
 }});
}
