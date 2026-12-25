// Inject the v653 signup-review client, its original input validator and the
// exact privacy notice displayed by the host. No password enters the desk API.
export async function registerV653Enterprise({signupClient,buildApplicationInput,notice,
  consented,values,credentials,mode='signup'}) {
  const role='ENTERPRISE_USER'
  if(consented!==true || notice?.role!==role || !['signup','login'].includes(mode)) throw Error('CONSENT_REQUIRED')
  const data=buildApplicationInput(values,{role,notice,consented})
  const current=await signupClient.enable()
  if(current.role!==role || current.policyVersionId!==notice.policyVersionId ||
      current.noticeSha256!==notice.noticeSha256) throw Error('NOTICE_CHANGED')
  if(!signupClient.signedIn){
    const {email,password}=credentials
    if(mode==='signup') await signupClient.register({email,password,role,
      policyVersionId:notice.policyVersionId,noticeSha256:notice.noticeSha256})
    else await signupClient.login(email,password)
  }
  return signupClient.submit(data)
}

// The native approval path and desk-only application path are alternatives.
// For an already approved enterprise use its org_context enterpriseId directly.
export function enterpriseDesk(client) {
  const submit=async(path,body,requestKey,signal)=>{
    if(!requestKey) throw Error('REQUEST_KEY_REQUIRED')
    return (await client.deskRequest('/enterprise/'+path,{method:'POST',body,requestKey,signal})).result
  }
  return Object.freeze({
    signup:(body,key,signal)=>submit('signup',body,key,signal),
    entry:(body,key,signal)=>submit('entry',body,key,signal),
    banner:(body,key,signal)=>submit('banner',body,key,signal),
    reapply:(body,key,signal)=>submit('reapply',body,key,signal),
    async availability(query,signal){return (await client.deskRequest('/enterprise/availability',{query,signal})).result},
    async list(query={},signal){return (await client.deskRequest('/enterprise/applications',{query,signal})).result}
  })
}
