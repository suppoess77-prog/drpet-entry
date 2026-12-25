// A directory selection is reference data, never proof of hospital ownership.
const managementId=/^\d{18}$/;
const sourceHash=/^[a-f0-9]{64}$/;
export function normalizeHospitalManagementId(value) {
 if(value===undefined||value===null||value==='')return null;
 if(typeof value!=='string'||!managementId.test(value))throw Object.assign(Error('HOSPITAL_SELECTION_INVALID'),{code:'HOSPITAL_SELECTION_INVALID'});
 return value;
}
export function selectedHospitalReference(row) {
 const id=normalizeHospitalManagementId(row?.management_id);
 if(!id||typeof row?.hospital_name!=='string'||!row.hospital_name.trim()||!sourceHash.test(row.source_sha256??''))throw Error('HOSPITAL_SOURCE_INVALID');
 return Object.freeze({hospitalManagementId:id,organizationName:row.hospital_name.trim(),address:row.road_address||row.lot_address||'',regionCode:row.region_code||'',sourceSha256:row.source_sha256});
}
export function createHospitalSelection() {
 let selected=null;
 return Object.freeze({
  choose(row){selected=selectedHospitalReference(row);return selected;},
  // Editing either hospital name or address invalidates exact directory binding.
  edited(){selected=null;},
  payload(){return selected?{hospitalManagementId:selected.hospitalManagementId}:{};},
  read(){return selected;}
 });
}
// Server-only: call inside the authorized onboarding transaction. Resolve the
// management identifier against the canonical public source again; reject stale
// selection instead of trusting name/address/source hash posted by a browser.
export async function resolveHospitalReference(input,{lookupOfficial}) {
 const id=normalizeHospitalManagementId(input?.hospitalManagementId);
 if(!id)return null;
 const row=await lookupOfficial(id);
 if(!row||row.management_id!==id)throw Error('HOSPITAL_SOURCE_UNAVAILABLE');
 return selectedHospitalReference(row);
}
