import {createMemberFeatureAdapter} from './feature-adapter.mjs?v=20261125-homepage-entry2';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
export function validateInbox(data){
 if(data?.schema!=='DP_OWNER_INBOX_METADATA_V1'||data.limit!==50||data.bookingConnected!==false||!Array.isArray(data.entries)||data.entries.length>50)throw Error('INBOX_RESPONSE_INVALID');
 const ids=new Set();return data.entries.map(r=>{
  if(!r||Object.keys(r).sort().join()!=='intakeId,status,submittedAt'||!uuid(r.intakeId)||ids.has(r.intakeId)||typeof r.status!=='string'||r.status.length>60||!Number.isFinite(Date.parse(r.submittedAt)))throw Error('INBOX_RESPONSE_INVALID');
  ids.add(r.intakeId);return r;
 });
}
export async function mountOwnerInbox({view,doc,room,client,bridge,roomId,isCurrent}){
 const state=view.querySelector('[data-inbox-state]'),list=view.querySelector('[data-inbox-list]');
 try{
  const adapter=createMemberFeatureAdapter({client,bridge,roomId,feature:'guardianInbox',isCurrent});
  const data=await adapter.request('/rest/v1/rpc/doctorpet_owner_inbox',{method:'POST',body:{p_hospital_id:room.hospitalId,p_room_id:room.roomId}});
  if(!isCurrent()||!client.signedIn)return;
  const rows=validateInbox(data);list.replaceChildren();
  state.textContent=rows.length?`최근 접수 ${rows.length}건을 표시합니다. 최대 50건이며 전체 건수가 아닙니다.`:'이 운영 병원에서 조회된 접수 내역이 없습니다. DEV 시험 완료 여부와는 별개입니다.';
  for(const row of rows){const card=doc.createElement('article');card.className='gc-card';card.style.marginTop='12px';
   for(const text of [`접수번호 ${row.intakeId}`,`상태 ${row.status}`,`접수시각 ${new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'short'}).format(new Date(row.submittedAt))} (한국시간)`]){const line=doc.createElement('p');line.textContent=text;card.append(line);}list.append(card);}
 }catch{if(isCurrent()&&client.signedIn){list.replaceChildren();state.textContent='접수 내역을 불러오지 못했습니다. 로그인·원장 권한 또는 연결 상태를 확인해 주세요. 조회 실패는 0건을 뜻하지 않습니다.';}}
}
