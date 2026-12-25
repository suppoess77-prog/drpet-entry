// Local integration candidate. Not mounted in 032; no DEV session reuse.
const RPC='/rest/v1/rpc/doctorpet_onboarding06';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ORIGIN='https://drpet.kr';
const fail=code=>Object.assign(new Error(code),{code});
export function parseOperatingRooms(status){
 if(!status||typeof status.emailVerified!=='boolean'||!Array.isArray(status.rooms))throw fail('INVALID_OPERATING_STATUS');
 if(status.personStatus!=='ACTIVE'||status.membershipState!=='ACTIVE')return Object.freeze([]);
 if(!UUID.test(status.personId))throw fail('INVALID_OPERATING_PERSON');
 const seen=new Set();
 const result=status.rooms.map(room=>{
  if(!room||!UUID.test(room.id)||seen.has(room.id)||typeof room.name!=='string'||!room.name.trim()||!['HOSPITAL_PRIVATE','VET_PRIVATE','ENTERPRISE_PRIVATE'].includes(room.room_type))throw fail('INVALID_OPERATING_ROOM');
  seen.add(room.id);
  const hospital=room.room_type==='HOSPITAL_PRIVATE';
  if(room.room_type==='ENTERPRISE_PRIVATE'&&!UUID.test(room.organization_id))throw fail('INVALID_OPERATING_ENTERPRISE');
  if(hospital&&!UUID.test(room.hospital_id))throw fail('INVALID_OPERATING_HOSPITAL');
  if(typeof room.membership_role!=='string'||!room.membership_role)throw fail('INVALID_OPERATING_MEMBERSHIP');
  return Object.freeze({source:'OPERATING_STATUS',personId:status.personId,roomId:room.id,kind:hospital?'hospital':room.room_type==='ENTERPRISE_PRIVATE'?'enterprise':'vet',name:room.name,hospitalId:hospital?room.hospital_id:null,organizationId:room.room_type==='ENTERPRISE_PRIVATE'?room.organization_id:null,isOwner:hospital&&room.membership_role==='OWNER'});
 });
 return Object.freeze(result);
}
export function createOperatingRoomsAdapter(operatingClient){
 let generation=0,rooms=Object.freeze([]);
 function clear(){generation++;rooms=Object.freeze([]);}
 async function loadSnapshot(){
  const run=++generation;rooms=Object.freeze([]);
  if(!operatingClient.loggedIn)throw fail('OPERATING_LOGIN_REQUIRED');
  const result=await operatingClient.request(RPC,{method:'POST',body:{p_operation:'status',p_payload:{}}});
  if(run!==generation||!operatingClient.loggedIn)throw fail('STALE_OPERATING_SESSION');
  rooms=parseOperatingRooms(result);return {rooms,status:result};
 }
 async function load(){return (await loadSnapshot()).rooms;}
 async function select(roomId){
  const current=await load();const room=current.find(x=>x.roomId===roomId);
  if(!room)throw fail('OPERATING_ROOM_ACCESS_DENIED');
  return room;
 }
 async function destination(roomId,feature){
  const room=await select(roomId);
  const routes={homepage:'#homepage-pilot',promotion:'#promotion',assistant:'#assistant',health:'#health'};
  if(!Object.hasOwn(routes,feature))throw fail('UNSUPPORTED_OPERATING_FEATURE');
  if(['homepage','promotion'].includes(feature)&&!room.isOwner)throw fail('OPERATING_OWNER_REQUIRED');
  const url=new URL(routes[feature],ORIGIN+'/');
  if(feature==='homepage'){url.searchParams.set('hospitalId',room.hospitalId);url.searchParams.set('roomId',room.roomId);}
  return url.href;
 }
 return Object.freeze({load,loadSnapshot,select,destination,clear});
}
