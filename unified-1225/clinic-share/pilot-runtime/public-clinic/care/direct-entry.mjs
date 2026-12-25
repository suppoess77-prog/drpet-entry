// Server-side eligibility supplies a separate decision for each published clinic.
const clinicIdPattern=/^[0-9]{18}$/;
const chatOrigin='https://drpet.kr';
async function readLiveAvailability(managementId){
 const endpoint=new URL('/api/direct-care/availability',chatOrigin);
 endpoint.searchParams.set('clinic',managementId);
 const response=await fetch(endpoint,{cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(4000)});
 return response.ok?response.json():null;
}
export async function publicDirectEntry(managementId, readAvailability = readLiveAvailability) {
  if (typeof managementId!=='string' || !clinicIdPattern.test(managementId) || typeof readAvailability!=='function') return null;
  try {
    const state=await readAvailability(managementId);
    if(state?.clinic!==managementId || state.homepagePublished!==true || state.enabled!==true || state.ownerRoleReady!==true) return null;
    const target=new URL('/unified-1225/care/welcome/','https://drpet.kr');
    target.searchParams.set('clinic',managementId);
    return target.href;
  } catch { return null; }
}
