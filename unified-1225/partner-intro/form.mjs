import { FORM_URL, sessionBatch } from './submission.mjs';
// Source only. A trusted host must supply the authorized invitation and the approved consent text.
// There is no API URL, browser token or synthetic provider in this module.
export async function mount({notice,transport,active=()=>true}={}){
 if(location.origin+location.pathname!==FORM_URL || !notice?.text || typeof transport!=='function')return;
 const sha=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(notice.text));
 const hex=[...new Uint8Array(sha)].map(x=>x.toString(16).padStart(2,'0')).join('');
 if(!active()||!notice.policyId||hex!==notice.noticeSha256)return;
 const attempts=sessionBatch(transport,notice);
 document.getElementById('notice').textContent=notice.text;
const by=id=>document.getElementById(id);
const form=by('intake'), rows=by('rows'), senders=[...by('sender').querySelectorAll('input')];
const labels=['역할','이름','병원 또는 소속','지역','휴대전화','연락처 제공 동의'];
const placeholders=['선택 또는 입력','이름','병원명 또는 소속','시·군·구','010-0000-0000'];
const limits=[32,40,80,40,20], MAX=200;
const records=[];
let removed=null, snapshot=null, mode='edit', serial=0, toastTimer;
const el=(tag,text,cls)=>{const n=document.createElement(tag); if(text!=null)n.textContent=text; if(cls)n.className=cls;return n;};
const btn=(text,cls,handler)=>{const b=el('button',text,cls);b.type='button';b.addEventListener('click',handler);return b;};
function show(node,text){node.textContent=text;node.hidden=!text;}
function toast(msg){show(by('toast'),msg);clearTimeout(toastTimer);toastTimer=setTimeout(()=>show(by('toast'),''),3500);}
function focusOn(node){node.focus({preventScroll:true});node.scrollIntoView?.({block:'center',behavior:'instant'});}
function ask(title,copy,label,action){
 const d=by('ask');by('askTitle').textContent=title;by('askCopy').textContent=copy;by('allow').textContent=label;
 by('allow').onclick=()=>{d.close();action();};d.showModal();
}
by('cancel').onclick=()=>by('ask').close();
by('ask').onclose=()=>{by('allow').onclick=null;};
const small=()=>window.matchMedia('(max-width: 640px)').matches;
const digits=value=>value.replace(/[ -]/g,'');
const normalized=s=>s.normalize('NFKC').replace(/\s/g,'').toLowerCase();
const validText=(value,max)=>value.length>0 && value.length<=max && !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(value);
const formatted=s=>s.slice(0,3)+'-'+s.slice(3,7)+'-'+s.slice(7);
const validPhone=s=>/^[0-9 -]+$/.test(s)&&/^010[0-9]{8}$/.test(digits(s));
function problem(data){
 for(let i=0;i<4;i++)if(!validText(data[i],limits[i]))return [i,labels[i]+' 항목을 1~'+limits[i]+'자로 입력해 주세요.'];
 if(!data[4])return [4,'휴대전화를 입력해 주세요.'];
 if(!validPhone(data[4]) || !/^[0-9 -]+$/.test(data[4]) || data[4].length>20)
   return [4,'010으로 시작하는 휴대전화번호 11자리를 입력해 주세요. 앞의 0은 직접 확인해 주세요.'];
 if(!data[5])return [5,'이 분의 연락처 제공 동의를 확인해 주세요.'];
 return null;
}
function duplicateIndices(all){
 const keys=new Map(),out=new Set();
 all.forEach((d,i)=>{
  const tags=[];
  if(validPhone(d[4]))tags.push('p:'+digits(d[4]));
  if(d[1]&&d[2])tags.push('n:'+JSON.stringify([normalized(d[1]),normalized(d[2])]));
  tags.forEach(k=>{if(keys.has(k)){out.add(i);out.add(keys.get(k));}else keys.set(k,i);});
 });
 return out;
}
const dataOf=r=>r.entries.map(i=>i.value.trim()).concat(r.consent.checked);
function setOpen(r,open){
 r.body.hidden=!open;r.toggle.textContent=open?'접기':'보기·수정';
 r.toggle.setAttribute('aria-expanded',String(open));r.wrapper.classList.toggle('closed',!open);
 const index=records.indexOf(r)+1;
 r.toggle.setAttribute('aria-label',index+'번 '+r.toggle.textContent);
 r.remove.setAttribute('aria-label',index+'번 삭제');r.same.setAttribute('aria-label',index+'번과 같은 병원으로 추가');r.same.disabled=records.length>=MAX;
 const name=r.entries[1].value.trim(),phone=digits(r.entries[4].value.trim());
 r.heading.textContent=index+'번'+(open?'':' · '+(name||'작성 중')+(validPhone(phone)?' · 끝 '+phone.slice(-4):''));
}
function refresh(){
 const all=records.map(dataOf),duplicates=duplicateIndices(all);
 by('count').textContent=records.length+'명';by('add').disabled=records.length>=MAX;
 by('undo').hidden=!removed;show(by('error'),'');
 show(by('candidates'),duplicates.size?'중복 후보 '+duplicates.size+'명 · 번호 또는 이름과 소속이 같은 분이 있습니다. 확인 후 직접 수정하거나 그대로 둘 수 있습니다.':'');
 records.forEach((r,i)=>{
  setOpen(r,!r.body.hidden);
  const issue=problem(all[i]);
  const showIssue=r.touched&&issue;
  [...r.entries,r.consent].forEach((n,k)=>{if(showIssue&&issue[0]===k)n.setAttribute('aria-invalid','true');else n.removeAttribute('aria-invalid');});
  r.note.textContent=(showIssue?issue[1]+' ':'')+(duplicates.has(i)?'중복 후보 · 자동으로 합치지 않습니다.':'');
  r.note.classList.toggle('duplicate',!showIssue&&duplicates.has(i));
  r.wrapper.setAttribute('aria-label',(i+1)+'번 소개할 분');
 });
}
function appendRow(data=['','','','','',false],touch=false){
 const r={touched:touch,wrapper:el('div',null,'row'),heading:el('b'),body:el('div'),note:el('p',null,'note')};
 const top=el('div',null,'rowTop'),actions=el('div',null,'actions'),fields=el('div',null,'fields');
 r.wrapper.setAttribute('role','group');r.body.id='body'+(++serial);r.note.id='note'+serial;
 r.toggle=btn('접기','quiet',()=>{const open=r.body.hidden;setOpen(r,open);if(open)r.entries[1].focus();});
 r.toggle.setAttribute('aria-controls',r.body.id);
 r.remove=btn('삭제','quiet remove',()=>{
  const index=records.indexOf(r);removed={data:dataOf(r),index};
  records.splice(index,1);r.wrapper.remove();refresh();focusOn(by('undo'));
 });
 r.same=btn('+ 같은 병원으로 추가','quiet same',()=>copyHospital(r));actions.append(r.toggle,r.remove);top.append(r.heading,actions);
 r.entries=labels.slice(0,5).map((txt,k)=>{
  const label=el('label',txt),n=el('input');
  n.value=data[k];n.placeholder=placeholders[k];n.required=true;n.maxLength=limits[k];n.autocomplete='off';
  n.setAttribute('aria-describedby',r.note.id);
  if(k===0)n.setAttribute('list','types');
  if(k===4){
   n.type='tel';n.inputMode='numeric';n.enterKeyHint='next';n.setAttribute('autocapitalize','off');
   n.addEventListener('blur',()=>{const v=digits(n.value.trim());if(validPhone(v))n.value=formatted(v);});
   n.addEventListener('paste',ev=>{
    const s=ev.clipboardData?.getData('text/plain')?.trim();if(!s)return;
    ev.preventDefault();
    if(!validPhone(s)||!/^[0-9 -]+$/.test(s)||s.length>limits[k]){n.value='';r.touched=true;toast('휴대전화번호 한 개만 붙여넣어 주세요.');}
    else n.value=formatted(digits(s));
    n.dispatchEvent(new Event('input',{bubbles:true}));
   });
  }else n.enterKeyHint='next';
  n.addEventListener('input',()=>{r.consent.checked=false;refresh();});
  label.append(n);fields.append(label);return n;
 });
 const agree=el('label',null,'agree');r.consent=el('input');r.consent.type='checkbox';r.consent.required=true;
 r.consent.setAttribute('aria-describedby',r.note.id);r.consent.checked=data[5]===true;
 agree.append(r.consent,'연락처 제공 동의를 확인했습니다.');
 r.consent.addEventListener('change',()=>{r.touched=true;refresh();});
 r.consent.addEventListener('keydown',ev=>{
  if(ev.key==='Tab'&&!ev.shiftKey){const next=records[records.indexOf(r)+1];if(next){ev.preventDefault();setOpen(next,true);next.entries[1].focus();}}
 });
 fields.prepend(r.entries[1].parentElement);
 const rowFoot=el("div",null,"rowFoot");rowFoot.append(agree,r.same);r.body.append(fields,rowFoot);r.wrapper.append(top,r.body,r.note);rows.append(r.wrapper);records.push(r);return r;
}
const pristine=r=>!dataOf(r).some(Boolean);
const empty=()=>!senders.some(n=>n.value.trim())&&records.every(pristine)&&!removed&&!hasImport();
function newRow(seed=['','','','','',false],source=null){
 if(records.length>=MAX){toast('한 번에 200명까지 가능합니다.');return;}
 if(small())records.forEach(r=>{r.touched=true;setOpen(r,false);});
 const r=appendRow(seed);
 if(source){
  const index=records.indexOf(source)+1;
  records.pop();records.splice(index,0,r);source.wrapper.after(r.wrapper);
 }
 refresh();focusOn(r.entries[1]);
}
function copyHospital(source){
 const d=dataOf(source);
 for(const k of [2,3])if(!validText(d[k],limits[k])){
  toast(labels[k]+' 항목을 먼저 입력해 주세요.');focusOn(source.entries[k]);return;
 }
 newRow(['','',d[2],d[3],'',false],source);
}
by('add').onclick=()=>newRow();
function nextFromPhone(target){
 const index=records.findIndex(r=>r.entries[4]===target);if(index<0)return;
 const row=records[index],data=dataOf(row);
 if(!validPhone(data[4])||data[4].length>20){row.touched=true;refresh();focusOn(target);toast('휴대전화번호 11자리를 확인해 주세요.');return;}
 const next=records[index+1];
 if(!next){newRow();return;}
 if(small()){row.touched=true;setOpen(row,false);}
 setOpen(next,true);refresh();focusOn(next.entries[1]);
}
const vv=window.visualViewport;
function safeKeyboard(){
 const active=document.activeElement;
 const open=small()&&/^(INPUT|TEXTAREA)$/.test(active?.tagName);
 const inset=open&&vv?Math.max(0,innerHeight-vv.height-vv.offsetTop):0;
 document.documentElement.style.setProperty('--keyboard',Math.ceil(inset)+'px');
 if(open&&vv&&inset>80){
  const bounds=active.getBoundingClientRect();
  if(bounds.bottom>vv.offsetTop+vv.height-25||bounds.top<vv.offsetTop+12)active.scrollIntoView?.({block:'center'});
 }
}
vv?.addEventListener('resize',safeKeyboard);
document.addEventListener('focusin',safeKeyboard);
const focusOut=()=>setTimeout(safeKeyboard,50);
document.addEventListener('focusout',focusOut);
by('undo').onclick=()=>{
 if(!removed)return;
 if(records.length>=MAX)return toast('먼저 한 행을 비워 주세요.');
 const r=appendRow(removed.data),index=Math.min(removed.index,records.length-1);
 records.pop();records.splice(index,0,r);rows.insertBefore(r.wrapper,records[index+1]?.wrapper||null);
 removed=null;refresh();focusOn(r.entries[1]);
};
senders.forEach(n=>n.addEventListener('input',()=>{n.removeAttribute('aria-invalid');show(by('error'),'');}));
form.addEventListener('keydown',ev=>{
 if(ev.key==='Enter'&&ev.target.closest('#importDetails')&&ev.target.tagName==='INPUT'&&ev.target.type!=='file'){ev.preventDefault();return;}
 if(ev.key==='Enter'&&ev.target.tagName==='INPUT'&&['text','tel'].includes(ev.target.type)){
  if(ev.isComposing||ev.keyCode===229)return;
  ev.preventDefault();
  if(ev.repeat)return;
  if(ev.target.type==='tel'){nextFromPhone(ev.target);return;}
  const controls=[...senders,...records.flatMap(r=>r.body.hidden?[]:[r.entries[1],r.entries[0],...r.entries.slice(2),r.consent]),by('add')];
  controls[controls.indexOf(ev.target)+1]?.focus();
 }
});
function clearValues(){
 attempts.clear();snapshot=null;removed=null;records.length=0;rows.replaceChildren();form.reset();
 senders.forEach(n=>{n.value='';n.removeAttribute('aria-invalid');});by('confirm').checked=false;by('submit').disabled=true;
 by('reviewSender').replaceChildren();by('preview').replaceChildren();clearImport();refresh();
}
function change(view){
 mode=view;form.hidden=view!=='edit';by('check').hidden=view!=='check';by('done').hidden=view!=='done';
 by('erase').hidden=view!=='edit';
}
function reset(){by('links').hidden=true;by('offline').hidden=false;by('confirmation').textContent='';by('doneTitle').textContent='';clearValues();appendRow();refresh();change('edit');focusOn(by('author'));}
by('erase').onclick=()=>empty()?reset():ask('입력 내용을 모두 지울까요?','불러온 명단과 작성 중인 내용이 모두 사라집니다.','모두 지우기',reset);
by('reset').onclick=reset;
function editAt(i){
 if(mode!=='check')return;
 snapshot=null;by('check').hidden=true;by('confirm').checked=false;by('submit').disabled=true;
 by('reviewSender').replaceChildren();by('preview').replaceChildren();change('edit');
 if(i==null)focusOn(senders[0]);else{const r=records[i];setOpen(r,true);focusOn(r.entries[1]);}
}
by('back').onclick=()=>editAt();
function displayLine(d,i,flag,onEdit){
 const row=el('div',null,'verify'),desc=el('div');
 desc.append(el('strong',d[1]+' · '+d[0]),el('div',d[2]+' · '+d[3]),el('span',d[4]+' · '+(d[5]?'동의 확인':'동의 미확인')));
 row.append(el('b',String(i+1)),desc);
 if(flag)desc.append(el('p',flag,'warn'));
 if(onEdit){const edit=btn('수정','quiet',onEdit);edit.setAttribute('aria-label',(i+1)+'번 수정');row.append(edit);}
 return row;
}
function review(){
 if(mode!=='edit')return;
 if(hasImport()){show(by('error'),'미리보기 중인 명단을 먼저 추가하거나 지워 주세요.');focusImport();return;}
 const who=senders.map(n=>n.value.trim());
 const bad=senders.findIndex((n,i)=>(n.required||who[i])&&!validText(who[i],n.maxLength));
 if(bad>=0){const n=senders[bad];n.setAttribute('aria-invalid','true');show(by('error'),'소개하는 분의 '+n.parentNode.firstChild.textContent.trim()+' 항목을 확인해 주세요.');focusOn(n);return;}
 if(records.length===0){show(by('error'),'소개할 분을 한 명 이상 추가해 주세요.');focusOn(by('add'));return;}
 const all=records.map(dataOf);records.forEach(r=>r.touched=true);refresh();
 const errorAt=all.findIndex(d=>problem(d));
 if(errorAt!==-1){
  const r=records[errorAt];setOpen(r,true);const [index,message]=problem(all[errorAt]);
  show(by('error'),(errorAt+1)+'번 · '+message);focusOn([...r.entries,r.consent][index]);return;
 }
 const duplicates=duplicateIndices(all);
 by('reviewSender').replaceChildren(el('strong',who.slice(0,3).join(' · ')),el('div','최초 전략 파트너 '+who[3]+' / 직접 링크를 준 분 '+(who[4]||'입력 안 함')));
 show(by('reviewWarning'),duplicates.size?'중복 후보 '+duplicates.size+'명을 포함해 '+all.length+'명을 그대로 확인합니다.':'');
 by('preview').replaceChildren(...all.map((d,i)=>displayLine(d,i,duplicates.has(i)?'중복 후보':'',()=>editAt(i))));
 by('submit').textContent='한 번에 제출하기';
 snapshot=JSON.stringify([who,all]);by('confirm').checked=false;by('submit').disabled=true;change('check');focusOn(by('checkTitle'));
}
form.addEventListener('submit',ev=>{ev.preventDefault();review();});
let sending=false,unresolved=false;
by('confirm').onchange=()=>by('submit').disabled=sending||!by('confirm').checked||mode!=='check';
by('submit').onclick=async()=>{
 if(sending||mode!=='check'||!snapshot||!by('confirm').checked)return;
 if(snapshot!==JSON.stringify([senders.map(n=>n.value.trim()),records.map(dataOf)])){
  if(!unresolved) editAt();
  toast('내용이 바뀌었습니다. 접수 여부를 먼저 확인해 주세요.');return;
 }
 sending=true;unresolved=true;
 const current=snapshot;
 by('preview').inert=true;by('back').disabled=true;by('confirm').disabled=true;
 by('submit').disabled=true;by('submit').textContent='확인 중…';
 try{
  const result=await attempts.submit(current,true);
  if(snapshot!==current||mode!=='check')return;
  change('done');clearValues();
  by('doneTitle').textContent=result.count+'명 접수가 확인되었습니다';
  by('confirmation').textContent='접수번호 '+result.receiptId;
  setupShare();focusOn(by('done'));unresolved=false;
 }catch{
  if(active()&&snapshot===current&&mode==='check'){
   by('submit').textContent='같은 건 다시 확인하기';
   show(by('pending'),'저장 여부를 확인할 수 없습니다. 새로 입력하지 말고 이 화면에서 같은 건을 다시 확인해 주세요.');
   by('submit').disabled=false;
  }
 }finally{
  sending=false;
  if(active()&&!unresolved){by('confirm').disabled=false;by('back').disabled=false;by('preview').inert=false;show(by('pending'),'');}
 }
};
function setupShare(){
 // Never derive a share target from form input, the filename, a query, or an invitation fragment.
 if(location.origin+location.pathname!==FORM_URL)return;
 const url=FORM_URL;
 if(!navigator.clipboard?.writeText&&!navigator.share)return;
 by('links').hidden=false;by('offline').hidden=true;by('copy').hidden=!navigator.clipboard?.writeText;by('share').hidden=!navigator.share;
 by('copy').onclick=async()=>{try{await navigator.clipboard.writeText(url);toast('빈 양식 주소만 복사했습니다.');}catch{toast('이 브라우저에서 복사할 수 없습니다.');}};
 by('share').onclick=async()=>{try{await navigator.share({url});}catch(e){if(e?.name!=='AbortError')toast('공유 창을 열 수 없습니다.');}};
}
// All file processing stays in memory. Reject ambiguous tables rather than silently dropping cells.
const MAX_BYTES=2*1024*1024;
class TableError extends Error{}
function reject(message='파일을 읽지 못했습니다. 빈 양식에 값만 붙여넣어 다시 시도해 주세요.'){throw new TableError(message);}
function delimited(input,separator,manual=false){
 if(!input||input.length>MAX_BYTES)reject('제목과 내용을 포함한 2MB 이하의 표를 넣어 주세요.');
 const s=input.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 const result=[];let row=[],cell='',quoted=false,closed=false;
 function put(){if(row.length>=(manual?24:labels.length))reject('열이 너무 많습니다. 제목과 각 행의 열 개수를 확인해 주세요.');row.push(cell);cell='';closed=false;}
 function end(){put();if(row.some(v=>v.trim()))result.push(row);if(result.length>MAX+1)reject('한 번에 200명까지만 가능합니다.');row=[];}
 for(let i=0;i<s.length;i++){
  const c=s[i];
  if(quoted){
   if(c!=='"')cell+=c;
   else if(s[i+1]==='"'){cell+='"';i++;}
   else{quoted=false;closed=true;}
  }else if(c===separator)put();
  else if(c==='\n')end();
  else if(c==='"'&&cell===''&&!closed)quoted=true;
  else if(closed||c==='"')reject('따옴표 또는 구분 기호가 잘못되었습니다. 양식과 비교해 주세요.');
  else cell+=c;
  if(cell.length>512)reject('너무 긴 셀이 있습니다. 열 구분과 입력값을 확인해 주세요.');
 }
 if(quoted)reject('따옴표가 닫히지 않았습니다.');
 end();return result;
}
function prepare(table,manual=false,separator="\t"){
 if(!table.length)reject('첫 줄에 양식의 제목을 포함해 주세요.');
 const header=table[0].map(v=>String(v).trim());
 if(![5,6].includes(header.length)||header.some((x,i)=>x!==labels[i]))
  reject('제목이 다릅니다. 역할, 이름, 병원 또는 소속, 지역, 휴대전화 순서를 확인해 주세요. 연락처 제공 동의는 마지막 열입니다.');
 if(table.length===1)reject('제목 아래에 한 명 이상 입력해 주세요.');
 if(table.length>MAX+1)reject('200명 이하로 나눠 주세요.');
 return table.slice(1).map((raw,i)=>{
  const line=i+2;
  if(raw.length>header.length||raw.length<5){
   if(!manual||raw.join(separator).length>512)reject(line+'행의 열 개수를 확인해 주세요.');
   const entry=['','','','','',false];entry.unresolved=raw.join(separator);return entry;
  }
  const d=Array.from({length:6},(_,k)=>String(raw[k]??'').trim());
  if(d.some(v=>/^[=+@-]/.test(v)||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v)))reject(line+'행에 수식 또는 사용할 수 없는 문자가 있습니다. 값만 넣어 주세요.');
  if(d.some((v,k)=>v.length>(limits[k]||8)))reject(line+'행의 입력이 너무 깁니다. 원본을 수정해 주세요.');
  if(!['','동의','미동의'].includes(d[5]))reject(line+'행의 마지막 열은 동의, 미동의 또는 빈칸으로 적어 주세요.');
  d[5]=d[5]==='동의';return d;
 });
}
function decode(bytes){try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{reject('UTF-8 형식으로 저장해 다시 불러와 주세요.');}}
const crcTable=Uint32Array.from({length:256},(_,n)=>{let k=n;for(let i=0;i<8;i++)k=(k>>>1)^((k&1)?0xedb88320:0);return k;});
function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=(c>>>8)^crcTable[(c^b)&255];return (c^0xffffffff)>>>0;}
function zipReader(bytes){
 if(bytes.length>MAX_BYTES||bytes.length<22)reject();
 const b=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),u16=i=>b.getUint16(i,true),u32=i=>b.getUint32(i,true);
 let end=bytes.length-22;
 while(end>=Math.max(0,bytes.length-65557)&&u32(end)!==0x06054b50)end--;
 if(end<0||u32(end)!==0x06054b50||end+22+u16(end+20)!==bytes.length||u16(end+4)||u16(end+6))reject();
 let offset=u32(end+16),sum=0;const dir=offset,entries=new Map(),count=u16(end+10);
 if(count>128||count!==u16(end+8)||offset+u32(end+12)!==end)reject();
 for(let i=0;i<count;i++){
  if(offset+46>end||u32(offset)!==0x02014b50)reject();
  const method=u16(offset+10),crc=u32(offset+16),packed=u32(offset+20),size=u32(offset+24);
  const len=u16(offset+28),name=decode(bytes.subarray(offset+46,offset+46+len)),start=u32(offset+42);
  if(u16(offset+8)&1||![0,8].includes(method)||entries.has(name)||name.includes('..')||name.startsWith('/')||name.includes('\\'))reject();
  if(/(?:vbaProject|externalLinks|embeddings|activeX)/i.test(name))reject('일반 엑셀 양식에 값만 복사해 주세요.');
  sum+=size;if(size>MAX_BYTES||sum>MAX_BYTES*4)reject('압축을 푼 파일이 너무 큽니다. 필요한 값만 빈 양식에 복사해 주세요.');
  if(start+30>dir||u32(start)!==0x04034b50||u16(start+8)!==method||u16(start+6)&1)reject();
  const data=start+30+u16(start+26)+u16(start+28);
  if(data+packed>dir||decode(bytes.subarray(start+30,start+30+u16(start+26)))!==name)reject();
  entries.set(name,{method,crc,size,data,packed});offset+=46+len+u16(offset+30)+u16(offset+32);
 }
 if(offset!==end)reject();
 return async(name,optional=false)=>{
  const e=entries.get(name);if(!e){if(optional)return null;reject();}
  let raw=bytes.subarray(e.data,e.data+e.packed);
  if(e.method===8){
   if(typeof DecompressionStream!=='function')reject('이 브라우저에서는 표 붙여넣기 또는 CSV를 사용해 주세요.');
   const stream=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
   raw=new Uint8Array(e.size);let used=0;
   for(;;){
    const part=await stream.read();if(part.done)break;
    if(used+part.value.length>e.size){await stream.cancel();reject();}
    raw.set(part.value,used);used+=part.value.length;
   }
   if(used!==e.size)reject();
  }
  if(raw.length!==e.size||crc32(raw)!==e.crc)reject();
  const xml=decode(raw);
  if(/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(xml))reject();
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  if(doc.getElementsByTagName('parsererror').length)reject();
  return doc;
 };
}
const tags=(parent,local)=>Array.from(parent.getElementsByTagNameNS('*',local));
const words=node=>tags(node,'t').filter(n=>n.parentNode.localName!=='rPh').map(n=>n.textContent).join('');
async function workbook(bytes){
 const load=zipReader(bytes),book=await load('xl/workbook.xml');
 const sheets=tags(book,'sheet');
 if(sheets.length!==1||!['visible',null].includes(sheets[0].getAttribute('state')))reject('표가 있는 시트 한 개만 남겨 주세요.');
 const id=sheets[0].getAttribute('r:id')||sheets[0].getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
 const rels=tags(await load('xl/_rels/workbook.xml.rels'),'Relationship');
 const link=rels.find(n=>n.getAttribute('Id')===id);
 if(!id||!link||link.getAttribute('TargetMode')==='External'||!link.getAttribute('Type')?.endsWith('/worksheet'))reject();
 let target=link.getAttribute('Target')||'';
 target=target.startsWith('/')?target.slice(1):'xl/'+target;
 if(!/^xl\/worksheets\/[A-Za-z0-9_-]+\.xml$/.test(target))reject();
 const shared=await load('xl/sharedStrings.xml',true);
 const strings=shared?tags(shared,'si').map(words):[];
 const sheet=await load(target);
 if(tags(sheet,'f').length)reject('표에 수식이 있습니다. 수식을 값으로 바꾼 다음 불러와 주세요.');
 if(tags(sheet,'mergeCell').length)reject('병합된 셀을 해제해 주세요.');
 if(tags(sheet,'col').some(c=>['true','1'].includes(c.getAttribute('hidden'))))reject('숨겨진 열을 먼저 확인해 주세요.');
 const result=[];let last=0;
 for(const row of tags(sheet,'row')){
  const number=Number(row.getAttribute('r'));
  if(!Number.isSafeInteger(number)||number<=last)reject();last=number;
  const values=[],seen=new Set();
  for(const cell of tags(row,'c')){
   const ref=/^([A-Z]+)(\d+)$/.exec(cell.getAttribute('r')||'');
   if(!ref||Number(ref[2])!==number||seen.has(ref[1]))reject();seen.add(ref[1]);
   const type=cell.getAttribute('t')||'n';
   let value=type==='inlineStr'?words(cell):tags(cell,'v')[0]?.textContent??'';
   if(value==='')continue;
   if(type==='s'){
    if(!/^\d+$/.test(value)||strings[Number(value)]===undefined)reject();
    value=strings[Number(value)];
   }else if(!['inlineStr','str','n'].includes(type))reject(number+'행의 값과 셀 종류를 확인해 주세요.');
   if(!value.trim())continue;
   if(!/^[A-F]$/.test(ref[1]))reject(number+'행에 양식에 없는 열이 있습니다.');
   if(type==='n'&&ref[1]==='E')reject(number+'행 휴대전화가 숫자 셀입니다. 앞의 0이 사라질 수 있어요. 텍스트 형식으로 바꾸고 번호를 직접 다시 입력해 주세요.');
   values[ref[1].charCodeAt(0)-65]=value;
  }
  if(!values.length)continue;
  if(['true','1'].includes(row.getAttribute('hidden')))reject('숨겨진 행을 먼저 확인해 주세요.');
  if(result.length>=MAX+1)reject('200명 이하로 나눠 주세요.');
  const length=result.length===0?values.length:Math.max(5,values.length);
  result.push(Array.from({length},(_,k)=>values[k]??''));
 }
 return result;
}
const pasted=by('pasted'),picker=by('file'),panel=by('importDetails');
let stage=null,loading=false,sequence=0,editing=null;
function clearStage(){
 stage=null;closeStagedEditor();by('stage').replaceChildren();by('stage').hidden=by('apply').hidden=true;
 show(by('importError'),'');show(by('importInfo'),'');
}
function busy(flag){loading=flag;by('apply').disabled=flag;by('readPaste').disabled=flag;}
function clearImport(){sequence++;busy(false);clearStage();pasted.value='';picker.value='';panel.open=false;}
function hasImport(){return !!(stage||loading||pasted.value.trim());}
function focusImport(){panel.open=true;focusOn(editing!==null?by('stagedEdit').querySelector('input'):stage?by('stage'):pasted);}
function begin(){sequence++;busy(false);clearStage();return sequence;}
function failRead(error){
 clearStage();show(by('importError'),error instanceof TableError?error.message:'파일 형식을 확인하거나 표 붙여넣기를 이용해 주세요.');
 focusOn(by('importError'));
}
function showStage(data){
 if(!data.length)return;
 const previous=records.length===1&&pristine(records[0])?[]:records.map(dataOf);
 if(previous.length+data.length>MAX)reject('현재 명단과 합쳐 200명까지만 가능합니다.');
 const duplicates=duplicateIndices(previous.concat(data));let issues=0,hits=0;
 const lines=data.map((d,i)=>{
  const issue=problem(d),dup=duplicates.has(previous.length+i);
  if(issue)issues++;if(dup)hits++;
  if(d.unresolved){
   const line=el('div',null,'verify'),label=el('div');
   label.append(el('strong','열 구분 확인 필요'),el('div',d.unresolved,'raw'),el('p','공백이나 구분 기호로 열을 판별할 수 없어 자동 입력하지 않았습니다.','warn'));
   const edit=btn('직접 나누기','quiet',()=>editStaged(i));edit.setAttribute('aria-label',(i+1)+'번 직접 나누기');
   line.append(el('b',String(i+1)),label,edit);return line;
  }
  const line=displayLine(d,i,[issue?.[1],dup?'중복 후보':''].filter(Boolean).join(' · '),()=>editStaged(i));
  line.querySelector('button').setAttribute('aria-label',(i+1)+'번 미리보기 수정');return line;
 });
 closeStagedEditor();stage=data;by('stage').replaceChildren(...lines);by('stage').hidden=by('apply').hidden=false;
 show(by('importInfo'),'추가 전 '+data.length+'명 · 확인 필요 '+issues+'명 · 중복 후보 '+hits+'명. 기존 명단은 유지됩니다. 추가 후 각 행을 수정할 수 있어요.');
 by('apply').textContent=data.length+'명 명단에 추가';by('stage').scrollTop=0;
 focusOn(by('stage'));
}
function closeStagedEditor(){
 editing=null;by('stagedEdit').replaceChildren();by('stagedEdit').hidden=true;
 by('stage').inert=false;by('apply').disabled=loading;
}
function editStaged(index){
 const original=stage?.[index];if(!original||editing!==null)return;
 editing=index;const card=by('stagedEdit');card.hidden=false;by('stage').inert=true;by('apply').disabled=true;
 card.replaceChildren(el('h3',(index+1)+'번 미리보기 수정'));
 if(original.unresolved)card.append(el('p',original.unresolved,'raw'),el('p','원문을 보고 직접 나눠 입력해 주세요. 역할은 자동으로 정하지 않습니다.','how'));
 const fields=el('div',null,'fields'),consent=el('input');consent.type='checkbox';consent.checked=original[5]===true;
 const inputs=labels.slice(0,5).map((title,k)=>{
  const label=el('label',title),n=el('input');n.maxLength=limits[k];n.autocomplete='off';n.placeholder=placeholders[k];n.value=original[k];
  if(k===4){n.type='tel';n.inputMode='numeric';}
  if(k===0)n.setAttribute('list','types');
  n.addEventListener('input',()=>consent.checked=false);label.append(n);fields.append(label);return n;
 });
 fields.prepend(inputs[1].parentElement);const agree=el('label',null,'agree');agree.append(consent,'연락처 제공 동의를 확인했습니다.');
 const error=el('p',null,'bad');error.setAttribute('role','alert');error.hidden=true;
 const tools=el('div',null,'actions'),cancel=btn('취소','light',()=>{closeStagedEditor();focusOn(by('stage'));});
 const save=btn('수정 반영','primary',()=>{
  const item=inputs.map(n=>n.value.trim()).concat(consent.checked),issue=problem(item);
  if(issue&&issue[0]!==5){show(error,issue[1]);focusOn(inputs[issue[0]]);return;}
  if(!stage||editing!==index)return;
  const next=stage.slice();next[index]=item;
  try{showStage(next);focusOn(by('stage').children[index].querySelector('button'));}catch{show(error,'기존 명단의 인원을 확인해 주세요.');}
 });
 tools.append(cancel,save);card.append(fields,agree,error,tools);focusOn(inputs[1]);
}
function fromPaste(){
 const text=pasted.value;begin();
 try{const sep=text.split(/\r?\n/,1)[0].includes('\t')?'\t':',';showStage(prepare(delimited(text,sep,true),true,sep));}catch(e){failRead(e);}
}
pasted.addEventListener('input',()=>begin());
by('readPaste').onclick=fromPaste;
by('discard').onclick=()=>{clearImport();panel.open=true;focusOn(pasted);};
picker.onchange=()=>{
 const file=picker.files?.[0];picker.value='';if(!file)return;
 async function parseFile(){
  const ticket=begin();busy(true);show(by('importInfo'),'기기에서 파일을 읽고 있어요.');
  try{
   if(!file.size||file.size>MAX_BYTES)reject('파일 용량은 최대 2MB입니다. 비어 있지 않은 파일을 선택해 주세요.');
   const kind=file.name.split('.').pop().toLowerCase();
   if(!['xlsx','csv'].includes(kind))reject('엑셀 .xlsx 또는 .csv 파일을 선택해 주세요.');
   const bytes=new Uint8Array(await file.arrayBuffer());if(ticket!==sequence)return;
   const matrix=kind==='xlsx'?await workbook(bytes):delimited(decode(bytes),',');
   if(ticket!==sequence)return;
   showStage(prepare(matrix));pasted.value='';
  }catch(e){if(ticket===sequence)failRead(e);}
  finally{if(ticket===sequence)busy(false);}
 }
 if(hasImport())ask('불러올 표를 바꿀까요?','입력 중인 명단은 유지하고 미리보기 표만 새 파일로 바꿉니다.','파일 읽기',parseFile);else parseFile();
};
by('apply').onclick=()=>{
 if(!stage||loading||editing!==null||mode!=='edit')return;
 const unresolved=stage.findIndex(d=>d.unresolved);
 if(unresolved!==-1){editStaged(unresolved);return;}
 const drop=records.length===1&&pristine(records[0]);
 if(records.length+stage.length-Number(drop)>MAX){show(by('importError'),'현재 명단과 합쳐 200명을 초과합니다. 인원을 줄여 주세요.');return;}
 if(drop)records.pop().wrapper.remove();
 const group=stage,initial=records.length;clearImport();
 const firstIssue=group.findIndex(d=>problem(d)),target=firstIssue<0?0:firstIssue;
 group.forEach((d,i)=>{const r=appendRow(d,true);if(small()&&i!==target)setOpen(r,false);});
 refresh();const first=records[initial+target];
 if(firstIssue===-1)focusOn(by('review'));
 else focusOn([...first.entries,first.consent][problem(group[firstIssue])[0]]);
 toast(group.length+'명을 추가했습니다. 아직 제출되지 않았습니다.');
};
function download(name,content,mime){
 const url=URL.createObjectURL(new Blob([content],{type:mime}));
 const a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),15000);
}
by('xlsxSample').onclick=()=>download('partner-template.xlsx',Uint8Array.from(atob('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'),c=>c.charCodeAt(0)),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
by('csvSample').onclick=()=>download('partner-template.csv','\uFEFF'+labels.join(',')+'\r\n','text/csv;charset=utf-8');

appendRow();refresh();by('surface').hidden=false;
return () => {
 clearTimeout(toastTimer); mode='closed'; clearValues();
 by('confirmation').textContent='';by('doneTitle').textContent='';
 by('ask').close();by('surface').hidden=true;
 vv?.removeEventListener('resize',safeKeyboard);
 document.removeEventListener('focusin',safeKeyboard);
 document.removeEventListener('focusout',focusOut);
};
}
