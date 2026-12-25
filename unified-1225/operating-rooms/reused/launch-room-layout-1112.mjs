// Presentation only. Reorders existing service nodes; never creates an action or reads account state.
export const layoutPriorities = Object.freeze({
 hospital:['business:CAMPAIGN','business:SUPPORT','business:APPLICATION','business:requests','hospitalHomepage','business:benefits','influencers','business:assistant','space','business:directory'],
 vet:['vetHub','vetNewsExternal','business:assistant','vetGroups','space','business:CAMPAIGN','business:SUPPORT'],
 guardian:['pets','health','guardianInformation','guardianHospital','guardianReturnCare','business:assistant','campaign'],
 enterprise:['business:LISTING','business:CAMPAIGN','business:APPLICATION','business:SUPPORT','business:PROPOSAL','business:AD','business:assistant']
});
const copy={hospital:['동물병원방','병원 운영 · 홍보와 혜택 · 나의 업무'],vet:['수의사방','수의정보와 뉴스 · 개인 업무 · 동료와 연결'],guardian:['보호자 공간','내 반려동물 · 건강기록 · 연결 병원'],enterprise:['기업방','입점·제품 · 캠페인 운영 · 제안 현황']};
export function arrangeRoomHome(root){
 const shell=root.querySelector('.dp-shell[data-role]');if(!shell)return;
 const role=shell.dataset.role,priorities=layoutPriorities[role],main=shell.querySelector('.dp-main[data-current-page="home"]');
 if(!priorities||!main)return; // Runtime alone decides when an authenticated room is rendered.
 if(!main.querySelector('[data-launch-room-guide]')){
  const guide=main.ownerDocument.createElement('header');guide.className='launch-room-guide';guide.dataset.launchRoomGuide=role;
  const label=main.ownerDocument.createElement('span');label.textContent=copy[role][0];const text=main.ownerDocument.createElement('p');text.textContent=copy[role][1];guide.append(label,text);main.prepend(guide);
 }
 for(const grid of main.querySelectorAll('.product-services,.hr-services')){
  if(grid.dataset.launchRoomSorted)continue;
  const original=[...grid.children],rank=node=>{const index=priorities.indexOf(node.dataset.page);return index<0?priorities.length:index;};
  const sorted=[...original].sort((a,b)=>rank(a)-rank(b));grid.dataset.launchRoomSorted='true';
  if(sorted.some((node,index)=>node!==original[index]))grid.append(...sorted);
 }
}
if(typeof document!=='undefined'){
 const root=document.getElementById('app');if(root){arrangeRoomHome(root);new MutationObserver(()=>arrangeRoomHome(root)).observe(root,{childList:true,subtree:true});}
}
