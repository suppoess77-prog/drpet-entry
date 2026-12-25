// Presentation only. Call only after server-backed bridge selection succeeds.
export function roomIdentity(room){
 if(room?.source!=='OPERATING_STATUS')return null;
 const role=room.kind==='hospital'?(room.isOwner?'원장님':'동물병원 회원'):room.kind==='vet'?'수의사님':room.kind==='enterprise'?'기업 회원':'';
 if(!role||typeof room.name!=='string'||!room.name.trim())return null;
 return Object.freeze({role,name:room.name.trim()});
}
export function mountAccountIdentity(host,{room,rooms=[],email}){
 const identity=roomIdentity(room);if(!identity)return;
 const create=(tag,cls,text)=>{const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;};
 const card=create('section','dp-verified-identity','');card.setAttribute('aria-label','내 공간');
 card.append(create('strong','dp-identity-name',identity.name),create('span','dp-identity-role',identity.role));
 const sidebar=host.querySelector('.hzip-sidebar,.dp-sidebar');
 const menu=sidebar?.querySelector('.hzip-side-item,.dp-nav');if(menu)menu.before(card);
 const profile=host.querySelector('.workspace-profile .hzip-popover-panel,.workspace-profile .workspace-popover-panel');
 if(profile){const info=create('div','dp-profile-identity','');info.append(create('span','dp-identity-label','로그인 계정'));
 if(typeof email==='string'&&email)info.append(create('strong','dp-identity-email',email));
 else info.append(create('strong','dp-identity-email','로그인된 계정'));
 info.append(create('span','dp-identity-label','현재 선택한 방'),create('strong','dp-identity-name',identity.name),create('span','dp-identity-role',identity.role));
 const permitted=rooms.map(roomIdentity).filter(Boolean);if(permitted.length){info.append(create('span','dp-identity-label','이용 가능한 승인된 방'));const list=create('ul','dp-identity-rooms','');for(const item of permitted)list.append(create('li','',item.name+' · '+item.role));info.append(list);}
 profile.prepend(info);}
}
