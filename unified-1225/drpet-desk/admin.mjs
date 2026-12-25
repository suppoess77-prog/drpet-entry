// Run inside the gated admin room only. The server checks live permissions on every call.
export function adminDesk(client) {
  const call=async(path,opts)=>(await client.deskRequest('/unified-1225/admin/'+path,opts)).result
  return Object.freeze({
    summary:signal=>call('summary',{signal}),
    inquiry:(id,signal)=>call('inquiry',{query:{id},signal}),
    triage:({id,state,reply},signal)=>call('triage',{
      method:'POST',body:{id,state,...(reply === undefined ? {} : {reply})},signal
    }),
    alerts:(query={},signal)=>call('alerts',{query,signal}),
    applications:(query={},signal)=>call('applications',{query,signal}),
    markRead:(id,signal)=>call('alerts/read',{method:'POST',body:{id},signal}),
    decide:({id,status,reason},signal)=>call('decision',{method:'POST',body:{id,status,reason},signal})
  })
}
