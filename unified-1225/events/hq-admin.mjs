const labels={NOTICE:'본사 공지 직접 등록',EVENT:'기존 공동행사 추천',CAMPAIGN:'기존 기업 지원 추천'};
export function mountHQAdmin({host,call,active}){
 const d=host.ownerDocument,n=(tag,text)=>{const e=d.createElement(tag);if(text)e.textContent=text;return e;};
 const form=n('form'),kind=n('select'),heading=n('h1','닥터펫 운영팀 공지·추천'),info=n('p','공지·추천과 유료 광고는 별개입니다. 여기서 등록해도 채팅, 문자, 푸시를 보내지 않습니다.'),list=n('ul'),status=n('p');status.setAttribute('role','status');
 for(const [k,v] of Object.entries(labels)){const o=n('option',v);o.value=k;kind.append(o);}
 function field(label,tag='input',type='text'){const wrapper=n('label'),item=n(tag);if(tag==='input')item.type=type;wrapper.append(n('span',label),item);form.append(wrapper);return {wrapper,item};}
 const m=n('label');m.append(n('span','등록 유형'),kind);form.append(m);
 const title=field('제목'),note=field('안내 (선택)','textarea'),target=field('기존 행사 또는 기업 지원 ID'),from=field('시작일 (상시일 경우 비우기)','input','date'),to=field('마감일 (상시일 경우 비우기)','input','date');
 title.item.required=true;title.item.maxLength=160;note.item.maxLength=1000;
 const publish=n('button','회원 화면에 표시');publish.type='submit';form.append(publish,status);
 const routing=n('nav');for(const [label,href] of [['행사 게시 관리','/unified-1225/events/?admin=1'],['기업 지원·입점','/unified-1225/enterprise-hall/?view=campaigns'],['무료지원센터','/unified-1225/support-center/?view=admin']]){const a=n('a',label);a.href=href;routing.append(a);}
 host.replaceChildren(heading,info,routing,form,n('h2','운영팀 공지·추천 기록'),list);
 function mode(){target.wrapper.hidden=kind.value==='NOTICE';target.item.required=kind.value!=='NOTICE';from.wrapper.hidden=to.wrapper.hidden=kind.value==='EVENT';}
 kind.addEventListener('change',mode);mode();
 async function reload(){
  try{const rows=await call('manage',{});if(!active())return;list.replaceChildren();
  for(const row of rows??[]){
   const li=n('li',row.title+' · '+(row.hidden_at?'숨김':labels[row.mode]??'등록'));
   if(!row.hidden_at){const b=n('button','숨기기');b.type='button';b.addEventListener('click',async()=>{b.disabled=true;try{await call('hide',{id:row.id});if(active())await reload();}catch{if(active())status.textContent='숨김을 확인하지 못했어요.';}finally{b.disabled=false;}});li.append(b);}
   list.append(li);
  }}catch{if(active())status.textContent='관리자 권한 또는 운영 설정을 확인해 주세요.';}
 }
 form.addEventListener('submit',async e=>{e.preventDefault();if(publish.disabled||!form.reportValidity())return;
  if(kind.value!=='EVENT'&&Boolean(from.item.value)!==Boolean(to.item.value)){status.textContent='날짜를 쓰려면 시작일과 마감일을 함께 선택해 주세요.';return;}
  const payload={mode:kind.value,title:title.item.value.trim(),note:note.item.value.trim(),...(kind.value==='NOTICE'?{}:{targetId:target.item.value.trim()}),...(kind.value==='EVENT'?{}:{from:from.item.value,to:to.item.value})};
  publish.disabled=true;try{const r=await call('save',payload);if(!active())return;status.textContent=r?.created?'회원 화면에 표시했습니다.':'같은 공지 또는 추천이 이미 표시되고 있어요.';if(r?.created){form.reset();mode();}await reload();}catch{if(active())status.textContent='공개된 행사·캠페인인지와 날짜를 확인해 주세요.';}finally{publish.disabled=false;}
 });
 void reload();
}
