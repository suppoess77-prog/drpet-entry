// Public navigation context only: never grants hospital/guardian access.
const clinics=new Map([['386000001020110005','이지동물의료센터'],['310000001019980001','25시동물병원']]);
const healthOrigin='https://drpet.kr';
export function buildHealthEntry(managementId){if(!clinics.has(managementId))return null;const url=new URL('/unified-1225/guardian/',healthOrigin);url.searchParams.set('fromClinic',managementId);return url.href;}
export function readEntryContext(search){const params=new URLSearchParams(search),ids=params.getAll('fromClinic');if(ids.length!==1||!clinics.has(ids[0]))return null;return {managementId:ids[0],clinicName:clinics.get(ids[0]),informationalOnly:true};}
export function renderEntryContext(doc,host,search){host.replaceChildren();const context=readEntryContext(search);if(!context)return;const title=doc.createElement('h2');title.textContent=context.clinicName+' 홈페이지에서 오셨습니다';const note=doc.createElement('p');note.textContent='24시 보호자 건강관리방 이용 안내입니다. 병원 선택 안내이며 접수·저장 완료나 의료진 연결을 뜻하지 않습니다.';host.append(title,note);}
