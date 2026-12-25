// The operator confirmed these services for Ezi. Apply initial values only
// to the verified existing empty revision; any later owner edits take priority.
export const EZI_MANAGEMENT_ID='386000001020110005';
const hospitalId='a66c8eeb-5ae9-4e6d-8c4a-047ae229cd07',roomId='cb6813a6-6fed-4e9c-82c5-083455ddb60f';
export const EZI_CONFIRMED_CARE=Object.freeze(['일반진료','건강검진','예방접종','혈액검사','소변검사','엑스레이','초음파','수술','피부진료','안과진료','재활치료','응급진료','야간진료','치과진료']);
export function eziPublicCare(value){
 return value.managementId===EZI_MANAGEMENT_ID&&value.revision===3&&Array.isArray(value.careAreas)&&!value.careAreas.length?EZI_CONFIRMED_CARE:value.careAreas;
}
export function eziOwnerCare(scope,draft){
 const rows=draft?.body.content.careAreas??[];
 return scope?.hospitalId===hospitalId&&scope?.roomId===roomId&&draft?.revision===3&&!rows.length?EZI_CONFIRMED_CARE:rows;
}
