// Fields taken from 032 v238 signup-review, not an invented server contract.
export const ROLE_FIELDS=Object.freeze({
 HOSPITAL_OWNER:{nameLabel:'원장 이름',organizationLabel:'동물병원 이름',stage2:'동물병원·면허 확인',organizationRequired:true,addressRequired:true,licenseRequired:true},
 VET:{nameLabel:'수의사 이름',organizationLabel:'소속 동물병원 (선택)',stage2:'소속·면허 확인',organizationRequired:false,addressRequired:false,licenseRequired:true},
 ENTERPRISE_USER:{nameLabel:'담당자 이름',organizationLabel:'기업명',stage2:'기업 정보',organizationRequired:true,addressRequired:false,licenseRequired:false}
});
export function assertSupportedSubmission(values,role,manualReferralEnabled=false){
 if(values.referralMethod==='name'){
   if(!manualReferralEnabled)throw Error('추천정보를 포함한 신청은 아직 접수할 수 없습니다. 입력한 정보는 전송하지 않았습니다.');
   const name=values.referrerName?.trim(),hospital=values.referrerHospital?.trim();
   if(!name||name.length>80||(hospital?.length??0)>120)throw Error('추천인 이름과 선택 병원명을 확인해 주세요.');
 }
 if(role==='VET'&&(values.organizationName?.trim()||values.address?.trim()||values.hospitalManagementId?.trim())&&!/^[0-9]{18}$/.test(values.hospitalManagementId?.trim()||''))throw Error('소속 병원은 검색 결과에서 선택하거나 선택을 지워 주세요.');
}
