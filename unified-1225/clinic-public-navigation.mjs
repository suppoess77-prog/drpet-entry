import generatedListings from './clinic-discovery-generated.mjs';
export const generatedClinicListings = Object.freeze(generatedListings);
// These public readers already exist. This list grants no private chat access.
const directoryOrigin = 'https://drpet.kr';

export function publicClinicDestination(managementId, {care = false} = {}) {
  if (!/^[0-9]{18}$/.test(managementId||'')) return null;
  const url = new URL(care ? '/unified-1225/care/welcome/' : '/unified-1225/clinic-homepage/', directoryOrigin);
  url.searchParams.set('clinic', managementId);
  return url.href;
}

export function publishedClinicDestination(status, options) {
  if (status?.schema !== 'DP01_PUBLICATION_STATUS_V1' || status.state !== 'PUBLISHED' ||
      !Number.isSafeInteger(status.revision) || status.revision < 1) return null;
  return publicClinicDestination(status.managementId, options);
}

// Only live-verified pilot homes; the legacy public path remains for all others.
export function clinicPilotSlug(id) {
  return id==='310000001019980001'?'25시동물병원':id==='386000001020110005'?'이지동물의료센터':null;
}
export function clinicPilotHref(id) {
  const slug=clinicPilotSlug(id);
  return slug?'https://drpet.kr/'+slug:null;
}

export const ANGRI_CLINIC_ID="307000001020160001";
const additionalClinicSlugs=Object.freeze({"307000001020160001":"앙리동물병원","303000001020040004":"한빛동물병원","310000001019940001":"롯데동물병원","310000001020250003":"노원온동물병원","318000001020070002":"dr수동물병원"});
export function verifiedClinicSlug(id){return clinicPilotSlug(id)||additionalClinicSlugs[id]||generatedClinicListings[id]?.slug||null;}
export function sharedClinicIdForSlug(slug){return ['310000001019980001','386000001020110005',...Object.keys(additionalClinicSlugs),...Object.keys(generatedClinicListings)].find(id=>verifiedClinicSlug(id)===slug)||null;}
export function sharedPublishedClinicHref(id){
 if(!/^[0-9]{18}$/.test(id||''))return null;
 const slug=verifiedClinicSlug(id);
 return slug?'https://drpet.kr/'+slug:'https://drpet.kr/clinic-homepage/?clinic='+id;
}
