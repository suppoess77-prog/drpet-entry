export const MODE='INTEREST_ONLY';
export function validateInterest(body,notice){
 if(!notice?.approved||notice.purpose!=='PETCURELAY_PRODUCT_REQUEST'||notice.intakeMode!==MODE)throw Error('INTEREST_NOTICE_NOT_APPROVED');
 if(!body||Object.keys(body).some(k=>!['type','intakeMode','noticeVersion','consent'].includes(k))||body.type!=='PETCURELAY_PRODUCT_REQUEST'||body.intakeMode!==MODE||body.noticeVersion!==notice.version||body.consent!==true)throw Error('INVALID_INTEREST_REQUEST');
 return{type:body.type,intakeMode:MODE,noticeVersion:notice.version,consent:true,shipping:{}};
}
