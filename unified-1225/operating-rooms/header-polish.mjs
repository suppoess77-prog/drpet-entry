// Presentation only: preserve all room selector values, profile nodes and handlers.
import {icon} from './reused/original-icons.mjs';
function keepHospitalGlyph(control,before){
 const original=control?.querySelector('svg.hzip-icon');if(!original){before();return;}
 const slot=control.ownerDocument.createElement('span');
 slot.className='dp-care-original-glyph';slot.hidden=true;slot.setAttribute('aria-hidden','true');
 before();slot.append(original);control.prepend(slot);
}
export function polishRoomHeader(host,room){
 host.querySelector('.hzip-preview-ribbon')?.remove();
 host.querySelector('.hzip-breadcrumb')?.remove();
 const vetCrumb=host.querySelector('.vr-breadcrumb');
 if(vetCrumb){vetCrumb.replaceChildren();vetCrumb.setAttribute('aria-hidden','true');}
 const actions=host.querySelector('.hzip-header-actions,.vr-header-actions');
 if(!actions)return;
 actions.classList.add('dp-unified-actions');
 if(room.kind==='hospital'){
  const identity=actions.querySelector('.hzip-hospital-name');
  if(identity){identity.title='내 병원';const small=identity.querySelector('small');if(small)small.textContent=room.isOwner?'원장님':'병원 회원';const symbol=identity.querySelector('.hzip-hospital-symbol');if(symbol)symbol.innerHTML=icon('user');}
  const notice=actions.querySelector('[data-page="business:notifications"]');
  if(notice){notice.className='dp-header-action';keepHospitalGlyph(notice,()=>{notice.innerHTML=icon('bell')+'<span>알림</span>';});}
  for(const [selector,symbol,label]of [['.workspace-switch','grid','내 방 전환'],['.workspace-profile','user','프로필']]){
   const detail=actions.querySelector(selector);if(!detail)continue;
   detail.className='workspace-popover '+selector.slice(1);
   const summary=detail.querySelector('summary');summary.className='';keepHospitalGlyph(summary,()=>{summary.innerHTML=icon(symbol)+'<span class="workspace-action-label">'+label+'</span>';});
   const panel=detail.querySelector('.hzip-popover-panel');panel?.classList.replace('hzip-popover-panel','workspace-popover-panel');
  }
  const panel=actions.querySelector('.workspace-switch .workspace-popover-panel');
  if(panel&&!panel.querySelector('.workspace-selected')){const p=host.ownerDocument.createElement('p');p.className='workspace-selected';const strong=host.ownerDocument.createElement('strong'),role=host.ownerDocument.createElement('span');strong.textContent=room.name;role.textContent=room.isOwner?'원장님':'병원 회원';p.append(strong,role);panel.prepend(p);}
 }
 if(room.kind==='vet'){
  host.querySelector('.vr-identity small')?.remove();
  const name=host.querySelector('.vr-identity [data-vet-name]');if(name)name.textContent=room.name+' 수의사님';
 }
}
