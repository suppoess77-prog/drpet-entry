// Fixed allowlist. Authentication supplies the account email.
function enterpriseInput(values,notice,consented){
 if(notice?.version!==1||notice.role!=='ENTERPRISE_USER'||notice.noticeSha256!=='2d5d6334cc3e501c82a6ef2ef7013049b05226d802f3330eeae79121c36c6066'||consented!==true)throw Error('기업 가입 안내를 확인하고 동의해 주세요.');
 const text=key=>typeof values[key]==='string'?values[key].trim():'';
 const displayName=text('displayName'),organizationName=text('organizationName'),phone=text('phone');
 if(displayName.length<2||displayName.length>80||!organizationName||organizationName.length>120||phone.length>30||!/^01[016789]\d{7,8}$/.test(phone.replace(/[ -]/g,'')))throw Error('기업명과 담당자 이름·휴대전화를 확인해 주세요.');
 return {role:'ENTERPRISE_USER',displayName,organizationName,phone,privacyConsent:true,policyVersionId:notice.policyVersionId,noticeSha256:notice.noticeSha256};
}
export function buildApplicationInput(values,{role,notice,consented}) {
 if(role==='ENTERPRISE_USER')return enterpriseInput(values,notice,consented);
 if(!['HOSPITAL_OWNER','VET'].includes(role)||notice?.version!==4||consented!==true)throw Error('회원가입 안내를 확인하고 동의해 주세요.');
 const text=key=>typeof values[key]==='string'?values[key].trim():'';
 const displayName=text('displayName'),phone=text('phone'),licenseNumber=text('licenseNumber');
 if(displayName.length<2||displayName.length>80||!phone||phone.length>30||!licenseNumber||licenseNumber.length>80)throw Error('필수 정보를 확인해 주세요.');
 const hospitalManagementId=text('hospitalManagementId');
 if(role==='HOSPITAL_OWNER'&&!/^\d{18}$/.test(hospitalManagementId))throw Error('병원을 검색하고 선택해 주세요.');
 let hospital={};
 if(role==='HOSPITAL_OWNER')hospital={hospitalManagementId};
 else if(hospitalManagementId){
  if(!/^\d{18}$/.test(hospitalManagementId)||!['on','true'].includes(text('affiliationConsent')))throw Error('소속 병원을 선택하고 소속 정보 수집·이용 안내를 확인해 주세요.');
  hospital={affiliationHospitalManagementId:hospitalManagementId,affiliationConsent:true};
 }
 return {role,displayName,phone,licenseNumber,...hospital,privacyConsent:true,policyVersionId:notice.policyVersionId,noticeSha256:notice.noticeSha256};
}
