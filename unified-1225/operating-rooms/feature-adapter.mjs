export function createMemberFeatureAdapter({client,bridge,roomId,feature,isCurrent}){
 const current=()=>client.signedIn&&isCurrent();
 const account=()=>typeof client.accountId==='string'&&client.accountId?client.accountId:null;
 const ownerAccount=account();
 let selecting=null;
 const changed=(identityChanged=false)=>Object.assign(Error('공간이나 로그인 계정이 변경되었습니다. 회원방을 다시 열어 주세요.'),{code:'STALE_MEMBER_FEATURE',authRequired:!client.signedIn,...(identityChanged?{status:401,authRequired:false,identityChanged:true}:{})});
 const denied=(message,code)=>Object.assign(Error(message),{status:403,code,authRequired:false});
 function check(identity,{allowUnknown=false,signal}={}){
  const actual=account();
  if(identity!==null&&actual!==null&&actual!==identity)throw changed(true);
  if(!current()||(identity!==null&&actual!==identity&&!(allowUnknown&&actual===null)))throw changed();
  if(signal?.aborted)throw new DOMException('요청을 취소했습니다.','AbortError');
 }
 function select(identity){
  // The publication panel and photo album share one mounted adapter. Reuse
  // only their overlapping membership read, never a completed authorization.
  if(selecting?.identity===identity)return selecting.promise;
  const flight={identity,promise:null};
  flight.promise=Promise.resolve().then(()=>{
   check(identity,{allowUnknown:true});return bridge.select(roomId);
  }).catch(error=>{
   // These exact codes follow a completed, validated membership response.
   // Network failures, malformed responses and cancelled views stay distinct.
   if(error?.code==='OPERATING_ROOM_ACCESS_DENIED'||error?.code==='OPERATING_OWNER_REQUIRED'){
    check(identity,{allowUnknown:true});
    throw denied('현재 동물병원 소속과 이용 권한을 다시 확인해 주세요.',error.code);
   }
   throw error;
  }).finally(()=>{if(selecting===flight)selecting=null;});
  selecting=flight;return flight.promise;
 }
 async function scoped(path,options={}){
  const identity=ownerAccount||account();
  check(identity,{allowUnknown:true,signal:options.signal});
  const room=await select(identity);check(identity,{signal:options.signal});
  if(feature==='homepage'){
   if(room.kind!=='hospital'||!room.isOwner)throw denied('병원 원장 권한이 필요합니다.','OPERATING_OWNER_REQUIRED');
   const url=new URL(path,'https://mabvxdcpmfdzrqlgkxqn.supabase.co');
   for(const [key,value]of[['hospitalId',room.hospitalId],['roomId',room.roomId]]){
    if(options.method==='POST'){if(options.body?.[key]!==value)throw denied('다른 병원 요청은 허용되지 않습니다.','MEMBER_FEATURE_SCOPE_MISMATCH');}
    else{if(url.searchParams.has(key)&&url.searchParams.get(key)!==value)throw denied('다른 병원 요청은 허용되지 않습니다.','MEMBER_FEATURE_SCOPE_MISMATCH');url.searchParams.set(key,value);}
   }
   path=url.pathname+url.search;
  }
  if(feature==='guardianInbox'){
   if(room.kind!=='hospital'||!room.isOwner)throw denied('병원 원장 권한이 필요합니다.','OPERATING_OWNER_REQUIRED');
   if(options.body?.p_hospital_id!==room.hospitalId||options.body?.p_room_id!==room.roomId)throw denied('다른 병원 요청은 허용되지 않습니다.','MEMBER_FEATURE_SCOPE_MISMATCH');
  }
  const answer=await client.featureRequest(feature,path,options);check(identity,{signal:options.signal});return {answer,room};
 }
 return Object.freeze({get loggedIn(){return current();},async request(path,options){return (await scoped(path,options)).answer;},readScoped(path,options){if(options?.method&&options.method!=='GET')throw Error('MEMBER_SCOPE_READ_ONLY');return scoped(path,options);}});
}
