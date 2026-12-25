/* Candidate only. No storage, telemetry or authentication changes. */
(function(root){
'use strict';
const config=Object.freeze({intakeEnabled:true,endpoint:'https://clgpzcjmchuingefjqfy.supabase.co/functions/v1/public-enterprise-inquiry',policyId:'doctorpet-enterprise-inquiry-v1-20261117',noticeSha256:'8bf300750c176f83b1a9f55299b90e0b798d424b73b459d3dcd9e16242aefcae'});
function createClient({settings=config,fetcher=(...a)=>fetch(...a),uuid=()=>crypto.randomUUID()}={}){
 let lastBody=null,key=null,pending=false;
 return {clear(){lastBody=null;key=null;},async submit(values){
  if(!settings.intakeEnabled)throw Error('INTAKE_CLOSED');
  if(pending)throw Error('REQUEST_PENDING');
  const data={};for(const name of ['companyName','contactName','email','phone','category','title','description'])data[name]=String(values[name]||'').trim();
  data.email=data.email.toLowerCase();data.phone=data.phone||null;
  data.privacyConsent=values.privacyConsent===true;data.policyId=settings.policyId;data.noticeSha256=settings.noticeSha256;
  if(!data.privacyConsent)throw Error('CONSENT_REQUIRED');
  const body=JSON.stringify(data);if(body!==lastBody){lastBody=body;key=uuid();}
  if(new TextEncoder().encode(body).length>16384)throw Error('BODY_TOO_LARGE');
  pending=true;const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),20000);
  try{const response=await fetcher(settings.endpoint,{method:'POST',headers:{'Content-Type':'application/json','X-Idempotency-Key':key,'X-Bot-Guard':String(values.website||'')},body,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});
   const result=await response.json();if(!response.ok)throw Error(response.status===429?'TRY_LATER':response.status===409?'POLICY_CHANGED':'INTAKE_UNAVAILABLE');
   if(result.ok!==true||typeof result.receiptId!=='string'||!result.receiptId.trim())throw Error('NO_DURABLE_RECEIPT');
   return {receiptId:result.receiptId,replayed:result.replayed===true};
  }finally{clearTimeout(timer);pending=false;}
 }};
}
root.DP_INTAKE={config,createClient};
if(typeof module==='object')module.exports=root.DP_INTAKE;
})(typeof window==='object'?window:globalThis);
