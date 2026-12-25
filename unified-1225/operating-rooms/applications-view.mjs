import {mountPromotionApplications} from '../promotion032/application-list.mjs';
import {createOperatingPromotionReader} from '../promotion032/read-contract.mjs?v=20261218-owner-room';
import {mountMineDemoRequests} from './demo-application-status.mjs?v=20261214a';
export async function mountOwnApplications({host,client,roomBridge,roomId,focusApplicationId,isCurrent=()=>true,cardView=false}){
 const doc=host.ownerDocument,section=doc.createElement('section');section.className='panel section';host.replaceChildren(section);
 let alive=true,reader=null,listView=null;const live=()=>alive&&isCurrent()&&client.signedIn===true;
 const dispose=()=>{alive=false;listView?.dispose();reader?.clear();section.remove();};
 const title=doc.createElement('h1'),status=doc.createElement('p');title.textContent=cardView?'내 신청·업무':'내 신청 내역';status.setAttribute('role','status');status.textContent='현재 방의 신청 조회 권한을 확인하고 있습니다.';const demoHost=doc.createElement('div'),promotionHost=doc.createElement('div');section.append(title,status,demoHost,promotionHost);
 try{
  if(!live())return{dispose};const room=await roomBridge.select(roomId);if(!live())return{dispose};
  if(room.roomId!==roomId)throw Error('ROOM_SCOPE_CHANGED');
  if(room.kind==='hospital'&&room.isOwner===true){
   status.textContent='현재 병원 명의의 장비 데모와 홍보체험단 신청을 확인합니다.';
   void mountMineDemoRequests({host:demoHost,client,room,live});
   reader=createOperatingPromotionReader({client,roomBridge,roomId});
   const scope=await reader.initial();if(!live())return{dispose};
   if(scope.canRequest)listView=mountPromotionApplications({host:promotionHost,reader,subjectId:room.hospitalId,focusApplicationId,isCurrent:live,cardView});
   else{const h=doc.createElement('h2'),note=doc.createElement('p');h.textContent='내 홍보체험단 신청 내역';note.textContent=scope.contextUnavailable?'권한 확인에 연결하지 못해 신청 내역은 표시하지 않았습니다.':'현재 방에서 확인할 수 있는 홍보 신청 내역이 없습니다.';promotionHost.append(h,note);}
  }else if(room.kind==='vet'){
   status.textContent='수의사 개인 명의의 장비 데모 신청만 이곳에 표시합니다. 병원 명의 신청은 해당 동물병원방에서 확인해 주세요.';
   void mountMineDemoRequests({host:demoHost,client,room,live});
  }else status.textContent='현재 병원의 원장 권한이 있어야 병원 명의 신청을 조회할 수 있습니다. 다른 회원의 신청은 표시하지 않습니다.';
 }catch{if(live())status.textContent='신청 조회 권한을 확인하지 못했습니다. 내 방과 로그인 상태를 확인해 주세요. 저장된 신청이 없다는 뜻은 아닙니다.';}
 return{dispose};
}
