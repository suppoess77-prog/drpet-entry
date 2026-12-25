import {verifiedClinicSlug} from './clinic-public-navigation.mjs?v=20261202-clinic-aliases';

export const CARE_PUBLIC_SHORT_CLINICS=Object.freeze([
 '310000001019980001','386000001020110005','307000001020160001','303000001020040004',
 '310000001019940001','310000001020250003','318000001020070002'
]);
export const CARE_REGISTRATION_ORIGIN='https://drpet.kr';
export function clinicCareRegistrationHref(id){
 return typeof id==='string'&&/^[0-9]{18}$/.test(id)?CARE_REGISTRATION_ORIGIN+'/unified-1225/care/welcome/?clinic='+id:null;
}
export function clinicCareShareHref(id){
 if(!CARE_PUBLIC_SHORT_CLINICS.includes(id))return clinicCareRegistrationHref(id);
 return 'https://drpet.kr/'+verifiedClinicSlug(id)+'/건강관리실';
}
