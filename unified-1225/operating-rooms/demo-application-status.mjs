import {UUID,REQUEST_STATUS,supportUrl} from '../support-center/model.mjs?v=20261214-demo-intake';
export function mineDemoRequests(rows,room,personId){
 return (Array.isArray(rows)?rows:[]).filter(r=>UUID.test(r?.id||'')&&r.programType==='PRODUCT_DEMO'&&(room.kind==='hospital'&&room.isOwner===true&&UUID.test(room.hospitalId||'')?r.subjectType==='HOSPITAL'&&r.hospitalId===room.hospitalId:room.kind==='vet'&&UUID.test(personId||'')&&r.subjectType==='PERSON'&&r.requesterPersonId===personId));
}
export async function mountMineDemoRequests({host,client,room,live}){
 if(!live())return;
 const doc=host.ownerDocument,el=(name,t)=>{const n=doc.createElement(name);if(t)n.textContent=t;return n;};
 const section=el('section'),heading=el('h2','장비 데모 신청'),create=el('a','장비 데모 요청하기'),all=el('a','지원센터에서 전체 보기'),state=el('p','장비 데모 신청 상태를 확인하고 있습니다.'),list=el('ul');
 section.className='panel section';state.setAttribute('role','status');
 create.href=supportUrl({view:'create',programType:'PRODUCT_DEMO',hospitalId:room.kind==='hospital'?room.hospitalId:undefined});
 all.href=supportUrl({view:'requests'});section.append(heading,create,el('span',' · '),all,state,list);host.replaceChildren(section);
 try{
  const data=await client.communityMembership('support_request_list',{view:'MINE'});
  if(!live()||!host.contains(section))return;
  if(!Array.isArray(data?.requests))throw Error('MISSING_SUPPORT_LIST');
  const rows=mineDemoRequests(data.requests,room,room.personId);
  for(const row of rows){const item=el('li'),link=el('a',row.title||'장비 데모 요청');link.href=supportUrl({view:'requests',supportId:row.id});item.append(link,el('span',' · '+(REQUEST_STATUS[row.status]||'상태 확인')));list.append(item);}
  state.textContent=rows.length?(data.nextCursor?'첫 조회 범위입니다. 전체는 지원센터에서 확인하세요.':'접수 상태를 확인하고 제목을 눌러 기업 제안을 볼 수 있어요.'):data.nextCursor?'이 조회 범위에는 장비 데모가 없어요. 전체는 지원센터에서 확인하세요.':'아직 장비 데모 신청이 없어요.';
 }catch{if(live()&&host.contains(section))state.textContent='장비 데모 신청 상태를 확인하지 못했어요. 지원센터에서 다시 확인해 주세요.';}
}
