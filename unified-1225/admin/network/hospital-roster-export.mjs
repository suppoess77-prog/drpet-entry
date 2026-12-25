const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const nameKey=s=>typeof s==='string'?s.normalize('NFC').trim().replace(/\s+/g,' '):'';
const PH=/^(?:02|0[3-6][1-5]|070)\d{7,8}$/;
const countLabel={ACTIVE:'활성',APPROVED:'승인',PENDING:'대기',SUSPENDED:'정지',INACTIVE:'비활성',REVOKED:'회수',WITHDRAWN:'탈퇴',CLOSED:'종료'};
export async function loadHospitalRoster(request,isCurrent){
 const found=new Map(),cursors=new Set();
 let cursor=null;
 for(let page=0;page<1000;page++){
  if(!isCurrent())return null;
  const response=await request('admin_member_list',{kind:'HOSPITAL',...(cursor?{cursor}:{})});
  if(!isCurrent())return null;
  if(!Array.isArray(response?.members)||response.members.some(row=>!UUID.test(row?.personId||'')||(row.kind||row.actorKind)!=='HOSPITAL'))throw Error('동물병원 명단을 확인하지 못했습니다.');
  for(const row of response.members)found.set(row.personId,row);
  if(response.nextCursor==null)return [...found.values()];
  if(!UUID.test(response.nextCursor)||cursors.has(response.nextCursor)||!response.members.length)throw Error('명단을 끝까지 확인하지 못했습니다.');
  cursor=response.nextCursor;cursors.add(cursor);
 }
 throw Error('명단이 커서 파일을 만들지 못했습니다.');
}
function cell(value){
 const clean=String(value??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,240);
 return '"'+(/^[\s\uFEFF]*[=+@-]/.test(clean)?"'"+clean:clean).replaceAll('"','""')+'"';
}
export function hospitalRosterCsv(rows,directory=[]){
 const publicContacts=new Map();
 for(const entry of directory){
  const name=nameKey(entry?.hospital_name),region=String(entry?.region_code??'');
  if(!name||!/^\d{7}$/.test(region))continue;
  const key=region+'|'+name,phone=String(entry.contact_phone??'').trim();
  publicContacts.set(key,publicContacts.has(key)||!/^\d[\d -]*$/.test(phone)||!PH.test(phone.replace(/\D/g,''))?'':phone);
 }
 const records=rows.map(row=>{
  const name=nameKey(row.organizationName),region=String(row.region??'');
  return [name,row.displayName,countLabel[row.membershipState]??'미확인',region,publicContacts.get(region+'|'+name)||''];
 });
 return '\uFEFF'+[['병원명','가입 회원명','회원 상태','지역 코드','공개 병원 대표번호'],...records].map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}
export function downloadHospitalRoster(rows,directory,doc=document){
 const a=doc.createElement('a'),url=URL.createObjectURL(new Blob([hospitalRosterCsv(rows,directory)],{type:'text/csv;charset=utf-8'}));
 a.href=url;a.download='닥터펫-가입-동물병원-명단.csv';doc.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
