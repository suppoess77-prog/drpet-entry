// Public enterprise inbox, using the existing signed operating room only.
export const inquiryCategories=Object.freeze({CAMPAIGN:'캠페인',PARTNERSHIP:'제휴',ADVERTISING:'광고',SPONSORSHIP:'스폰서십'});
const states={SUBMITTED:'접수',REVIEWING:'검토 중',RESPONDED:'답변 등록',CLOSED:'종료'};
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export function enterpriseInquiryInput(input){
 const category=input?.category, title=typeof input?.title==='string'?input.title.trim():'', description=typeof input?.description==='string'?input.description.trim():'';
 if(!Object.hasOwn(inquiryCategories,category)||!title||title.length>120||!description||description.length>3000)throw Error('ENTERPRISE_INQUIRY_INPUT');
 return {category,title,description};
}
export function mountEnterpriseInquiry(host, client, roomId){
 const d=host.ownerDocument,el=(tag,s)=>{const n=d.createElement(tag);if(s)n.textContent=s;return n;};
 const live=el('p','접수 내역을 확인하고 있습니다.');live.setAttribute('role','status');
 const heading=el('h3','우리 기업 접수 내역'),rows=el('ul'),form=el('form');form.hidden=true;
 const cat=el('select');cat.name='category';for(const [k,label]of Object.entries(inquiryCategories)){const opt=el('option',label);opt.value=k;cat.append(opt);}
 const title=el('input');title.name='title'; title.maxLength=120; title.required=true;
 const description=el('textarea'); description.name='description';description.maxLength=3000;description.required=true;
 const label=(s,node)=>{const label=el('label',s);label.append(node);return label;};
 const submit=el('button','접수하기');submit.type='submit';
 const refresh=el('button','내역 새로고침');refresh.type='button';
 form.append(label('문의 종류',cat),label('제목',title),label('내용',description),submit);
 host.replaceChildren(live,form,heading,refresh,rows);
 let closed=false,busy=false,version=0,draft=null;const active=()=>!closed&&host.isConnected&&client.signedIn===true;
 async function load(preserve=false){
  if(!active())return;
  const n=++version;refresh.disabled=true;
  try{
   const result=await client.enterpriseInquiryList(roomId);
   if(!active()||n!==version)return;
   if(result?.status!=='READY'||!Array.isArray(result.rows)||result.rows.length>50||!result.rows.every(x=>uuid.test(x?.id??'')&&Object.hasOwn(inquiryCategories,x?.category)&&typeof x?.title==='string'))throw Error('ENTERPRISE_INQUIRY_LIST_UNAVAILABLE');
   rows.replaceChildren(...result.rows.map(x=>el('li',inquiryCategories[x.category]+' · '+x.title+' · '+(Object.hasOwn(states,x.status)?states[x.status]:'상태 확인 필요'))));
   form.hidden=result.canSubmit!==true;
   if(!preserve)live.textContent=result.rows.length?'':'아직 접수한 문의가 없습니다.';
  }catch{if(active()&&n===version){form.hidden=true;rows.replaceChildren();live.textContent='운영 문의 내역을 확인할 수 없습니다.';}}
  finally{if(n===version)refresh.disabled=false;}
 }
 function retry(){if(!busy)void load();}
 async function send(event){
  event.preventDefault();if(!active()||busy||form.hidden||!form.reportValidity())return;
  let payload;
  try{payload=enterpriseInquiryInput({category:cat.value,title:title.value,description:description.value});}catch{live.textContent='문의 종류, 제목, 내용을 확인해 주세요.';return;}
  const bytes=new TextEncoder().encode(JSON.stringify({...payload,roomId,requestKey:'00000000-0000-0000-0000-000000000000'})).length;
  if(bytes>7800){live.textContent='한글 등 글자 수에 따라 전송 가능한 길이가 달라요. 내용을 조금 줄여 주세요.';return;}
  const signature=JSON.stringify(payload);
  if(draft&&draft.signature!==signature){live.textContent='이전 접수 결과가 확인되지 않았습니다. 기존 내용으로 다시 시도해 주세요.';return;}
  if(!draft)draft={signature,requestKey:crypto.randomUUID()};
  busy=true;submit.disabled=true;refresh.disabled=true;
  try{
   const result=await client.enterpriseInquirySubmit(roomId,{...payload,requestKey:draft.requestKey});
   if(!active())return;
   if(!uuid.test(result?.id??'')||typeof result.replayed!=='boolean')throw Error('ENTERPRISE_INQUIRY_RECEIPT');
   draft=null;form.reset();live.textContent='문의가 접수되었습니다.';await load(true);
  }catch{if(active())live.textContent='접수 여부를 확인하지 못했습니다. 내용을 바꾸지 않고 다시 누르면 같은 요청으로 확인합니다.';}
  finally{busy=false;submit.disabled=false;refresh.disabled=false;}
 }
 form.addEventListener('submit',send);refresh.addEventListener('click',retry);void load();
 return ()=>{closed=true;version++;form.removeEventListener('submit',send);refresh.removeEventListener('click',retry);host.replaceChildren();};
}
