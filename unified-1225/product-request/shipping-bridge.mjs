// Local isolated reuse of existing care-order name/phone/address UX validation.
// Does not call /api/orders, copy orders, reuse paid-order notice, or collect pet/depositor.
// Distinct from timed CAMPAIGN enrollment and from PROMOTION.
export const PRODUCT_REQUEST_TYPE='PETCURELAY_PRODUCT_REQUEST';
export function validateProductRequest(body,notice){
 if(!notice?.approved||notice.purpose!==PRODUCT_REQUEST_TYPE)throw Error('PRODUCT_NOTICE_NOT_APPROVED');
 if(!body||body.type!==PRODUCT_REQUEST_TYPE||body.noticeVersion!==notice.version||body.consent!==true)throw Error('PRODUCT_CONSENT_REQUIRED');
 if(Object.keys(body).some(k=>!['type','noticeVersion','consent','shipping'].includes(k)))throw Error('UNEXPECTED_PRODUCT_FIELD');
 const s=body.shipping;if(!s||Object.keys(s).some(k=>!['recipientName','phone','postalCode','addressLine1','addressLine2'].includes(k)))throw Error('INVALID_SHIPPING');
 for(const k of ['recipientName','phone','postalCode','addressLine1'])if(typeof s[k]!=='string'||!s[k].trim()||s[k].length>200)throw Error('INVALID_SHIPPING');
 if(s.addressLine2!==undefined&&(typeof s.addressLine2!=='string'||s.addressLine2.length>200))throw Error('INVALID_SHIPPING');
 return {type:PRODUCT_REQUEST_TYPE,noticeVersion:notice.version,consent:true,shipping:Object.fromEntries(Object.entries(s).map(([k,v])=>[k,v.trim()]))};
}

export const fields=Object.freeze([
 {name:'name',label:'받으실 분 성함',autocomplete:'name',maxLength:50},
 {name:'phone',label:'연락처',autocomplete:'tel',maxLength:20},
 {name:'postalCode',label:'우편번호',autocomplete:'postal-code',maxLength:20},
 {name:'address',label:'배송받으실 주소',autocomplete:'street-address',maxLength:200}
]);
export function mapExistingShippingForm(input,notice){
 if(!input||Object.keys(input).some(k=>!['name','phone','postalCode','address','consent','website'].includes(k)))throw Error('PAID_ORDER_FIELDS_NOT_ALLOWED');
 if(input.website)throw Error('FORM_REJECTED');
 const str=(v,n)=>{if(typeof v!=='string'||!v.trim()||v.length>n)throw Error('INVALID_FIELD');return v.trim()};
 const phone=str(input.phone,20);if(!/^\+?[\d\s()-]{8,20}$/.test(phone))throw Error('INVALID_PHONE');
 const body={type:'PETCURELAY_PRODUCT_REQUEST',noticeVersion:notice?.version,consent:input.consent==='yes',shipping:{recipientName:str(input.name,50),phone,postalCode:str(input.postalCode,20),addressLine1:str(input.address,200),addressLine2:''}};
 return validateProductRequest(body,notice);
}
