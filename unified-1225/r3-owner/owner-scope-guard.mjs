// Lifecycle guard only. The existing member adapter remains the authority for permissions.
export function createOwnerScopeGuard(client,{onDenied=()=>{},onRetryable=()=>{}}={}){
 let state='active';
 const active=()=>state==='active'&&client.loggedIn;
 const invalidate=error=>{if(state!=='active')return;state='denied';onDenied(error);};
 const suspend=error=>{if(state!=='active')return;state='suspended';onRetryable(error);};
 const adapter=Object.freeze({get loggedIn(){return active();},async request(...args){
  if(!active())throw Error('R3_SCOPE_INACTIVE');
  try{const result=await client.request(...args);if(!active())throw Error('R3_SCOPE_INACTIVE');return result;}
  catch(error){
   // A valid Auth session does not prove owner authorization. Stop this editor
   // and require a fresh owner context on explicit retry; never replay its write.
   if(error?.status===401&&error.authRequired===false&&error.identityChanged!==true)suspend(error);
   else if(error?.identityChanged===true||error?.status===401)invalidate(error);
   else if(error?.status===403){
    let photoOnly=false;try{photoOnly=new URL(args[0],'https://doctorpet.invalid').pathname==='/functions/v1/clinic-homepage-media';}catch{}
    if(!photoOnly)invalidate(error);
   }
   throw error;
  }
 }});
 return{adapter,active,invalidate,dispose(){state='disposed';}};
}
