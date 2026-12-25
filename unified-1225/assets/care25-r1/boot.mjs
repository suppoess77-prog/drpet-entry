const clinic='310000001019980001';
const original=new URL('/unified-1225/care/welcome/?clinic='+clinic,'https://drpet.kr');
const query=new URLSearchParams(location.search);
if(query.get('rewards')==='tnk')original.searchParams.set('rewards','tnk');
const appointment=query.get('appointment'),revision=query.get('revision');
if(query.getAll('action').length===1&&query.get('action')==='previsit'&&
 query.getAll('appointment').length===1&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(appointment||'')&&
 query.getAll('revision').length===1&&/^[1-9][0-9]{0,14}$/.test(revision||'')){
 original.searchParams.set('action','previsit');
 original.searchParams.set('appointment',appointment);
 original.searchParams.set('revision',revision);
}
function legacy(){location.replace(original.href);}
if(location.origin!=='https://drpet.kr')legacy();
else {
 try{
  const signal=AbortSignal.timeout(4500);
  const target=new URL('/api/branded-25si/api/direct-care/notice?clinic='+clinic,location.origin);
  const r=await fetch(target,{mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',signal});
  if(!r.ok)throw Error('GUARDIAN_SERVICE_NOT_READY');
  const a=await r.json();
  if(!Number.isSafeInteger(a.version)||a.version<1||typeof a.text!=='string'||!a.text.trim())throw Error('GUARDIAN_SERVICE_NOT_READY');
  await import('./guardian-welcome.mjs?v=20261225-rooms');
 }catch{legacy();}
}
