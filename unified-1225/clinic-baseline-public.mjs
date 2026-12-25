import {ANGRI_CLINIC_ID} from './clinic-public-navigation.mjs?v=20261202-angri';
import {OPERATING_ORIGIN,PUBLISHABLE_KEY} from './config.mjs';
export async function readClinicBaseline(id,fetchImpl=fetch){
 if(id!==ANGRI_CLINIC_ID)return null;
 const url=new URL('/rest/v1/rpc/doctorpet_angri_public_launch_v1',OPERATING_ORIGIN);
 url.searchParams.set('p_management_id',id);
 const response=await fetchImpl(url,{method:'GET',headers:{apikey:PUBLISHABLE_KEY,accept:'application/json'},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)});
 if(!response.ok)return null;
 const data=await response.json();
 if(!data||Object.keys(data).sort().join(',')!=='address,managementId,name,phone'||data.managementId!==id||typeof data.name!=='string'||!data.name.trim()||typeof data.address!=='string'||typeof data.phone!=='string')return null;
 return Object.freeze({...data,hours:'',introduction:'',careAreas:[],notice:''});
}
