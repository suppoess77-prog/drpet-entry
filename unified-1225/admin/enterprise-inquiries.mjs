// Private public-site administrator inquiry panel. Uses the existing admin sign-in gate and scoped RPC.
const labels={CAMPAIGN:'캠페인',PARTNERSHIP:'제휴',ADVERTISING:'광고',SPONSORSHIP:'스폰서십'};
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x);
const by=(o,k)=>o&&Object.hasOwn(o,k)?o[k]:'확인 필요';
export function mountAdminEnterpriseInquiries(host,{client,hasAdminAccess}){
 const d=host.ownerDocument;const el=(tag,s)=>{const node=d.createElement(tag);if(s)node.textContent=s;return node;};
 const select=el('select'),fetch=el('button','문의 내역 조회'),status=el('p'),list=el('ul');
 select.setAttribute('aria-label','기업방 선택');fetch.type='button';status.setAttribute('role','status');
 host.append(el('h2','기업 문의 접수함'),select,fetch,status,list);
 let alive=true,run=0;
 const clear=()=>{run++;fetch.disabled=true;select.replaceChildren();list.replaceChildren();status.textContent='';host.hidden=true;};
 const permitted=n=>alive&&n===run&&hasAdminAccess()&&host.isConnected;
 async function applyRooms(){
  clear();if(!alive||!hasAdminAccess())return;
  const n=run;
  try{
   const r=await client.enterpriseInquiryAssignedRooms();if(!permitted(n))return;
   if(r?.status!=='READY'||!Array.isArray(r.rooms)||r.rooms.length>50||!r.rooms.every(x=>uuid(x?.roomId)&&typeof x?.name==='string'))return;
   const choose=el('option','기업방을 선택해 주세요');choose.value='';select.append(choose);
   for(const row of r.rooms){const option=el('option',row.name);option.value=row.roomId;select.append(option);}
   host.hidden=r.rooms.length===0;fetch.disabled=r.rooms.length===0;
  }catch{if(permitted(n))clear();}
 }
 async function read(){
  if(!hasAdminAccess()||!uuid(select.value)||!alive)return;
  const room=select.value,n=++run;fetch.disabled=true;list.replaceChildren();status.textContent='문의 내역을 조회합니다.';
  try{
   const r=await client.adminEnterpriseInquiryList(room);
   if(!permitted(n)||select.value!==room)return;
   if(r?.status!=='READY'||!Array.isArray(r.rows)||r.rows.length>50||!r.rows.every(x=>uuid(x?.id)&&typeof x.title==='string'&&typeof x.description==='string'))throw Error('UNAVAILABLE');
   list.replaceChildren(...r.rows.map(x=>{const n=el('li');const detail=el('details');detail.append(el('summary',by(labels,x.category)+' · '+x.title),el('p',x.description));n.append(detail);return n;}));
   status.textContent=r.rows.length?'':'접수된 기업 문의가 없습니다.';
  }catch{if(permitted(n))status.textContent='문의 내역을 확인할 수 없습니다.';}
  finally{if(permitted(n))fetch.disabled=false;}
 }
 function onRoom(){run++;list.replaceChildren();status.textContent='';fetch.disabled=!uuid(select.value);}
 function onAccess(e){if(e.detail?.allowed===true)void applyRooms();else clear();}
 fetch.addEventListener('click',read);select.addEventListener('change',onRoom);d.defaultView.addEventListener('doctorpet-admin-access',onAccess);
 void applyRooms();
 return ()=>{alive=false;d.defaultView.removeEventListener('doctorpet-admin-access',onAccess);fetch.removeEventListener('click',read);select.removeEventListener('change',onRoom);clear();host.replaceChildren();};
}
