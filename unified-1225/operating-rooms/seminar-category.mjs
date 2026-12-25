import {mountSeminarLaunch} from './seminar-launch-pane.mjs?v=20261225-rooms';
export const isApprovedHospitalRoom=room=>room?.source==='OPERATING_STATUS'&&room.kind==='hospital'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(room.hospitalId||'');
export const SEMINAR_CATEGORY='enterpriseSeminar';
export const canOpenSeminarCategory=kind=>['hospital','vet','enterprise'].includes(kind);
export async function mountSeminarCategory({host,client,roomBridge,roomId,isCurrent,onHome}){
 let panel; let enabled=true;
 const current=()=>enabled&&isCurrent()&&client.signedIn===true;
 const view={dispose:()=>{enabled=false;panel?.dispose();}};
 if(!current())return view;
 const room=await roomBridge.select(roomId);
 if(!current())return view;
 if(room?.roomId!==roomId||!canOpenSeminarCategory(room.kind)||(room.kind==='hospital'&&!isApprovedHospitalRoom(room)))throw Error('SEMINAR_ROOM_DENIED');
 const d=host.ownerDocument;
 const el=(tag,copy)=>{const node=d.createElement(tag);if(copy)node.textContent=copy;return node;};
 const section=el('section');section.className='dr-seminar-room';section.setAttribute('aria-label','기업 세미나');
 const header=el('header');header.className='dr-seminar-head';
 const title=el('h1','기업 세미나'),back=el('button','내 방으로');
 back.type='button';back.onclick=()=>{if(current())onHome();};header.append(title,back);section.append(header);
 const sheet=el('link');sheet.rel='stylesheet';sheet.href=new URL('./styles/seminar-category.css?v=2',import.meta.url);
 host.replaceChildren(sheet,section);
 if(typeof client.seminarLaunch==='function'){
  panel=mountSeminarLaunch({host:section,client,room,isCurrent:current});
 }else{
  const empty=el('p','이 방에서 참여할 수 있는 세미나가 아직 없어요.');
  empty.className='dr-seminar-empty';section.append(empty);
 }
 return view;
}
