import {mountR3MemberHomepage} from '../r3-owner/member-entry.mjs?v=20261225-rooms';
import{createMemberFeatureAdapter}from'./feature-adapter.mjs?v=20261125-homepage-entry2';
const loaders={homepage:()=>import('../homepage.mjs?v=20261202-fixed-copy'),health:()=>import('../health.mjs?v=20261225-rooms'),assistant:()=>import('../assistant.mjs?v=20261215-voice-schedule')};
export async function mountMemberFeature({host,client,bridge,roomId,feature,isCurrent,onLayoutReady,editOnly=false}){
 if(feature==='homepage')return mountR3MemberHomepage({host,client,bridge,roomId,isCurrent,enabled:true,onLayoutReady,editOnly});
 let alive=true,cleanup=null;const container=host.ownerDocument.createElement('section');container.className='panel section operating-member-feature';host.replaceChildren(container);const current=()=>alive&&isCurrent()&&client.signedIn;
 const dispose=()=>{alive=false;cleanup?.();container.remove();};
 const adapter=createMemberFeatureAdapter({client,bridge,roomId,feature,isCurrent:current});
 container.textContent='기존 운영 서비스를 연결하고 있습니다.';
 try{if(!loaders[feature])throw Error();await bridge.select(roomId);if(!current())return{dispose};const module=await loaders[feature]();if(!current())return{dispose};cleanup=await module.mount(container,adapter);if(current()){const note=container.ownerDocument.createElement('p');note.className='operating-feature-note';note.textContent=feature==='health'?'개인 건강수첩입니다. 병원에 문진·사진을 접수하는 24시 건강관리실과는 별도입니다.':'기존 운영 서비스입니다. 현재 로그인으로 본인 권한을 확인해 이용합니다.';container.prepend(note);}if(!current()){cleanup?.();container.remove();}}
 catch{if(current())container.textContent='현재 운영 서비스 연결을 확인하지 못했습니다. 기존 자료는 변경하지 않았습니다.';}
 return{dispose};
}
