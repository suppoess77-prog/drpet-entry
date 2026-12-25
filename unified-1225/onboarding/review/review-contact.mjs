export function reviewCorrectionPhone(application) {
 if(!['HOSPITAL_OWNER','VET'].includes(application?.requestedRole)||!['SUBMITTED','REVIEWING'].includes(application?.status))return null;
 const phone=typeof application.phone==='string'?application.phone.trim():'';
 if(!/^01[016789][\d -]{7,16}$/.test(phone))return null;
 const digits=phone.replace(/[ -]/g,'');
 if(!/^01[016789]\d{7,8}$/.test(digits))return null;
 return digits.replace(/^(\d{3})(\d{3,4})(\d{4})$/,'$1-$2-$3');
}
