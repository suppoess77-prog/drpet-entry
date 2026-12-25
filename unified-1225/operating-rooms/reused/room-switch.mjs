import {exposureAllowed} from './room-feature-catalog.mjs';
// Presentation only: never mint contexts, rewrite their keys, or infer permissions.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names={hospital:'동물병원방',vet:'수의사방',enterprise:'기업방',guardian:'보호자방',student:'수의대생방',group:'그룹방',admin:'관리자방',account:'내 계정'};
export function orderedRoomSections(contexts,currentKey){
 const current=contexts.find(c=>c.key===currentKey);
 const counterpart={hospital:'vet',vet:'hospital'}[current?.kind];
 const basic=contexts.filter(c=>c!==current&&c.kind!=='group');
 // Preserve existing order within each priority, including multiple affiliations.
 const roles=[...basic.filter(c=>c.kind===counterpart),...basic.filter(c=>c.kind!==counterpart)];
 const groups=contexts.map((context,index)=>({context,index,time:typeof context.room?.joined_at==='string'?Date.parse(context.room.joined_at):NaN})).filter(x=>x.context.kind==='group'&&x.context!==current);
 // Missing timestamps retain their established positions. Sort only dated slots;
 // ties use the original server order. Never substitute group creation time.
 const dated=groups.filter(x=>Number.isFinite(x.time)).sort((a,b)=>a.time-b.time||a.index-b.index);
 let next=0;
 const orderedGroups=groups.map(x=>Number.isFinite(x.time)?dated[next++].context:x.context);
 return {current:current?[current]:[],roles,groups:orderedGroups};
}
export function roomSwitchOptions(contexts,currentKey){
 const sections=orderedRoomSections(contexts,currentKey);let groupNumber=0;
 const option=(c,isCurrent=false)=>`<option value="${esc(c.key)}"${isCurrent?' selected':''}>${isCurrent?'현재 · ':''}${c.kind==='group'?`${++groupNumber}. `:''}${esc(names[c.kind]||'공간')} · ${esc(c.name)}</option>`;
 return [sections.current.length?`<optgroup label="현재 공간">${sections.current.map(c=>option(c,true)).join('')}</optgroup>`:'',sections.roles.length?`<optgroup label="역할방">${sections.roles.map(c=>option(c)).join('')}</optgroup>`:'',sections.groups.length?`<optgroup label="소모임·그룹방">${sections.groups.map(c=>option(c)).join('')}</optgroup>`:''].join('');
}


// Same approved collection feeds loading, header switch, mobile picker and existing space cards.
export function approvedRoomContexts(contexts,me){
 if(!me||me.state!=='ACTIVE'||me.status!=='ACTIVE')return [];
 return contexts.filter(c=>c.kind==='group'?me.permissions?.includes('ROOM_READ')&&c.room?.status==='ACTIVE'&&me.rooms?.some(r=>r.id===c.room.id&&r.status==='ACTIVE'):exposureAllowed(c.kind,me,c.room));
}
