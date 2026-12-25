const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export async function mountLocalGroup({host,client,bridge,roomId,isCurrent=()=>true,onHome}){
 const room=await bridge.select(roomId);
 if(!isCurrent()||!client.signedIn)return {dispose(){}};
 if(!uuid.test(room.personId)||!uuid.test(room.roomId)||!['hospital','vet'].includes(room.kind))throw Error('VERIFIED_LOCAL_GROUP_SCOPE_REQUIRED');
 const doc=host.ownerDocument,section=doc.createElement('section'),title=doc.createElement('h1'),note=doc.createElement('p'),back=doc.createElement('button'),frame=doc.createElement('iframe');
 title.textContent='동료 초대 · 그룹방 · 소모임방';
 note.setAttribute('role','status');note.textContent='임시 기능: 이 브라우저에만 저장됩니다. 가상 멤버 초대·채팅·일정·추억·장소를 사용할 수 있지만 실제 친구에게 전달되거나 다른 기기와 공유되지 않습니다. 기존 비공개 방의 기록은 옮기지 않으며 그 원래 링크에 그대로 남습니다.';
 back.type='button';back.textContent=room.kind==='vet'?'수의사 홈으로':'동물병원 홈으로';back.addEventListener('click',()=>{if(client.signedIn&&isCurrent())onHome?.();});
 frame.title='내 브라우저 임시 그룹방 · 공동 서버 미연결';frame.referrerPolicy='no-referrer';
 frame.src='/unified-1225/group-local/index.html?localScope='+encodeURIComponent(room.personId+'_'+room.roomId)+'#room';
 frame.style.cssText='width:100%;height:80vh;min-height:600px;border:1px solid #ddd;border-radius:16px;';
 section.append(title,note,back,frame);host.replaceChildren(section);
 return {dispose(){frame.src='about:blank';section.remove();}};
}
