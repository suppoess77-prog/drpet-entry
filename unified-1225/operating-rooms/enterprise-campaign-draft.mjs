const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const fields=[['title','캠페인명','text',120],['categoryCode','제품·서비스 분야','text',120],['categoryOther','기타 분야','text',120],['objective','목적','textarea',3000],['description','캠페인 소개','textarea',3000],['targetType','모집 대상','select'],['capacity','모집 규모','number'],['recruitStart','모집 시작 (한국 시간)','datetime-local'],['recruitEnd','모집 종료 (한국 시간)','datetime-local'],['activityStart','활동 시작 (한국 시간)','datetime-local'],['activityEnd','활동 종료 (한국 시간)','datetime-local'],['benefits','제공 혜택','textarea',3000],['conditions','참여 조건','textarea',3000]];
const dates=/^(recruit|activity)(Start|End)$/;
const local=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::00)?\+09:00$/.test(v)?v.slice(0,16):'';
export function draftBody(source){
 const body={};
 for(const [k,,kind,max] of fields){
  const v=String(source.get(k)??'').trim();if(!v)continue;
  if(max&&v.length>max)throw Error('FIELD');
  if(kind==='select'&&!['HOSPITAL','VET'].includes(v))throw Error('TARGET');
  if(kind==='number'&&!/^[1-9]\d{0,8}$/.test(v))throw Error('CAPACITY');
  if(dates.test(k)&&!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(v))throw Error('DATE');
  body[k]=kind==='number'?Number(v):dates.test(k)?v+':00+09:00':v;
 }
 if(!body.title)throw Error('TITLE');
 return body;
}
const validRow=r=>uuid.test(r?.recordId??'')&&r.state==='DRAFT'&&Number.isInteger(r.version)&&r.version>0;
export function mountEnterpriseCampaignDraft(host,client,roomId){
 const d=host.ownerDocument,el=(tag,s)=>{const n=d.createElement(tag);if(s)n.textContent=s;return n;};
 const status=el('p','저장된 초안을 확인하고 있습니다.');status.setAttribute('role','status');
 const block=el('section'),list=el('ul'),form=el('form'),newDraft=el('button','새 초안');
 const safeKey=()=>globalThis.crypto.randomUUID();
 newDraft.type='button';block.hidden=true;form.hidden=true;
 const inputs=new Map();
 for(const [key,title,kind,max] of fields){
  const node=el(['textarea','select'].includes(kind)?kind:'input');node.name=key;if(!['textarea','select'].includes(kind))node.type=kind;
  if(max)node.maxLength=max;if(key==='title')node.required=true;if(kind==='number'){node.min='1';node.max='999999999';}
  if(kind==='select')for(const [value,label] of [['','선택 안 함'],['HOSPITAL','동물병원'],['VET','수의사 개인']]){const o=el('option',label);o.value=value;node.append(o);}
  const label=el('label',title+' ');label.append(node);form.append(label);inputs.set(key,node);
 }
 const save=el('button','임시저장');save.type='submit';form.append(save);
 block.append(el('h3','저장한 초안'),newDraft,list,form);host.replaceChildren(status,block);
 let disposed=false,busy=false,selected=null,retry=null;
 const live=()=>!disposed&&host.isConnected&&client.signedIn===true;
 const setBusy=value=>{busy=value;save.disabled=value;newDraft.disabled=value;list.querySelectorAll('button').forEach(b=>b.disabled=value);};
 function fill(r){selected=r;retry=null;form.reset();for(const [k,x] of inputs){const value=r?.body?.[k];if(value!=null&&value!==''){x.value=dates.test(k)?local(value):String(value);}}form.hidden=false;}
 async function read(recordId){
  const r=await client.enterpriseCampaignDraftOpen(roomId,recordId);if(!live())return;
  if(!validRow(r)||r.recordId!==recordId||!r.body||typeof r.body!=='object'||Array.isArray(r.body))throw Error('DRAFT_UNAVAILABLE');
  fill(r);
 }
 async function load(){
  const r=await client.enterpriseCampaignDraftList(roomId);if(!live())return false;
  if(r?.status!=='READY'||r.canDraft!==true||!Array.isArray(r.rows)||r.rows.length>50||!r.rows.every(validRow)){block.hidden=true;status.textContent='캠페인 초안 저장은 아직 열리지 않았습니다.';return false;}
  list.replaceChildren(...r.rows.map(r=>{const li=el('li'),b=el('button',typeof r.title==='string'&&r.title?r.title:'제목 없는 초안');b.type='button';b.disabled=busy;b.onclick=()=>{if(busy)return;setBusy(true);void read(r.recordId).catch(()=>{if(live())status.textContent='초안을 다시 열지 못했습니다.';}).finally(()=>{if(live())setBusy(false);});};li.append(b);return li;}));
  block.hidden=false;status.textContent=r.rows.length?'':'저장한 초안이 없습니다.';return true;
 }
 newDraft.onclick=()=>{if(live()&&!busy)fill(null);};
 form.onsubmit=async ev=>{
  ev.preventDefault();if(!live()||busy||block.hidden||form.hidden||!form.reportValidity())return;
  let body;
  try{body=draftBody(new FormData(form));const dto={roomId,body,requestKey:'00000000-0000-0000-0000-000000000000',recordId:selected?.recordId,expectedVersion:selected?.version};if(new TextEncoder().encode(JSON.stringify(dto)).length>7400)throw Error('SIZE');}catch{status.textContent='제목과 입력 길이, 모집 일정·인원을 확인해 주세요.';return;}
  setBusy(true);
  let persisted=false;
  try{
   const payload=JSON.stringify(body);
   if(!selected&&retry&&retry.payload!==payload){status.textContent='앞선 저장을 아직 확인하지 못했습니다. 같은 내용으로 재시도하거나 목록에서 저장된 초안을 먼저 확인해 주세요.';return;}
   const previous=selected;
   const key=previous?null:retry?.key??safeKey();
   if(key)retry={payload,key};
   const r=selected?await client.enterpriseCampaignDraftEdit(roomId,selected.recordId,selected.version,body):await client.enterpriseCampaignDraftCreate(roomId,key,body);
   if(!live())return;
   if(!validRow(r)||(previous&&(r.recordId!==previous.recordId||r.version!==previous.version+1)))throw Error('DRAFT_UNAVAILABLE');
   persisted=true;
   selected={...r,body};retry=null;
   if(await load()){await read(r.recordId);if(live())status.textContent='초안을 저장했고 같은 초안을 다시 열었습니다.';}
  }catch{if(live())status.textContent=persisted?'저장은 완료됐습니다. 목록에서 같은 초안을 다시 열어 주세요.':'저장을 확인하지 못했습니다. 기존 초안을 다시 열거나 같은 내용으로 재시도해 주세요.';}
  finally{if(live())setBusy(false);}
 };
 void load().catch(()=>{if(live()){block.hidden=true;status.textContent='저장한 초안을 확인할 수 없습니다.';}});
 return ()=>{disposed=true;};
}
