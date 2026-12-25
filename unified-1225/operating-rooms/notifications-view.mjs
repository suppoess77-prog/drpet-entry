// Read-only personal reminders. Not the unavailable business-wide notification service.
const path='/functions/v1/personal-assistant-core/assistant/notifications';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const states=new Set(['INBOX_READY','PUSH_REQUESTED','PROVIDER_ACCEPTED','FAILED','READ']);
export function reminderRows(answer){
 if(!Array.isArray(answer?.data)||answer.data.length>200)throw Error('NOTIFICATION_RESPONSE_UNCONFIRMED');
 return answer.data.map(row=>{if(!uuid.test(row?.id??'')||typeof row.title!=='string'||!states.has(row.state)||typeof row.due_at!=='string'||!Number.isFinite(Date.parse(row.due_at)))throw Error('NOTIFICATION_RESPONSE_UNCONFIRMED');return{title:row.title,at:row.due_at,read:row.state==='READ'};});
}
export async function mountPersonalNotifications({host,client,roomBridge,roomId,isCurrent}){
 const doc=host.ownerDocument,section=doc.createElement('section');section.className='panel section';host.replaceChildren(section);
 let alive=true;const live=()=>alive&&isCurrent()&&client.signedIn===true;const dispose=()=>{alive=false;section.remove();};
 const h=doc.createElement('h1'),scope=doc.createElement('p'),status=doc.createElement('p');
 h.textContent='개인 일정 알림';scope.textContent='현재 로그인한 본인의 개인비서 일정 알림입니다. 병원 업무·전체 공지 알림은 아직 연결되지 않았습니다.';status.setAttribute('role','status');status.textContent='알림을 확인하고 있습니다.';section.append(h,scope,status);
 try{
  if(!live())return{dispose};
  const room=await roomBridge.select(roomId);if(!live())return{dispose};if(room.roomId!==roomId)throw Error('ROOM_SCOPE_CHANGED');
  const result=await client.featureRequest('notifications',path,{method:'GET'});if(!live())return{dispose};
  await roomBridge.select(roomId);if(!live())return{dispose};const rows=reminderRows(result);
  status.textContent=rows.length?'최근 최대 200건입니다. 이 화면을 열어도 읽음 상태는 바뀌지 않습니다.':'현재 조회된 개인 일정 알림이 없습니다.';
  const list=doc.createElement('ul');for(const row of rows){const li=doc.createElement('li');li.textContent=row.title+' · '+new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'short',timeStyle:'short'}).format(new Date(row.at))+(row.read?' · 읽음':'');list.append(li);}section.append(list);
 }catch{if(live())status.textContent='알림을 확인하지 못했습니다. 로그인과 이용 권한을 다시 확인해 주세요.';}
 return{dispose};
}
