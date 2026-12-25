import {createNationalIndustryController} from './national-industry-ui.mjs';
// Read-only national archive. No member writes, DEV backend, or local fallback.
export async function mountNationalIndustry({host,client,roomBridge,roomId,isCurrent=()=>false,onHome=()=>{}}){
 const container=host.ownerDocument.createElement('div');
 let alive=true,controller=null,verifiedRoom=null;
 const live=()=>alive&&isCurrent()&&client.signedIn===true;
 const dispose=()=>{alive=false;verifiedRoom=null;controller?.clear();container.remove();};
 if(!live())return {dispose};
 host.replaceChildren(container);container.textContent='본인 공간의 공개자료 조회 권한을 확인하고 있습니다.';
 try{
  const room=await roomBridge.select(roomId);
  if(!live())return {dispose};
  if(!room||room.roomId!==roomId||!['hospital','vet','enterprise'].includes(room.kind))throw Error('ROOM_ACCESS_DENIED');
  verifiedRoom=room;
  // Each mount has its own controller; stale generation/logged-out mounts have no scope.
  controller=createNationalIndustryController({enabled:true,getScope:()=>live()&&verifiedRoom?roomId:null,
   canOpenApprovedDirectory:()=>false,onHome:()=>{if(live())onHome();}});
  container.innerHTML=controller.slot();controller.bind(container);
  const directoryLink=host.ownerDocument.createElement('a');directoryLink.href='/unified-1225/enterprise-hall/';directoryLink.textContent='회원 기업 입점관 · 상품·캠페인 보기';directoryLink.style.cssText='display:block;padding:16px;margin:0 0 18px;border:1px solid #a8c5fb;border-radius:12px;background:#f1f5ff;color:#1d4ed8;font-size:16px;font-weight:700';container.prepend(directoryLink);
 }catch{
  if(live())container.textContent='이 공간의 이용 권한을 확인하지 못했습니다. 내 방을 다시 확인해 주세요.';
 }
 return {dispose};
}
