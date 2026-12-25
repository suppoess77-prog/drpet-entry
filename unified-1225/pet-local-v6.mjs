// The registry stays local. A caller may offer an explicit share of one saved record.
export function mountLocalPets({getFragment=()=>location.hash,watchHash=false,onShare=null,onMirror=null,readShared=null,kind='guardian',compact=false,autoChat=false}={}){
 const owner=kind==='owner';
 const field=id=>document.getElementById((owner?'owner-ezi-pet-':'ezi-pet-')+id);
 const petForm=field('form');
 if(!petForm)return null;
 if(owner){onShare=null;onMirror=null;}
 const status=field('status'),list=field('list'),listTitle=field('list-title'),save=field('save'),cancel=field('cancel');
 const addMore=compact?field('add'):null;
 const prefix='doctorpet:ezi:guardian-local-pets:v1:',uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
 const species={dog:'강아지',cat:'고양이'},sex={female:'암컷',male:'수컷',unknown:'잘 모름','':''};
 const neuter={yes:'했어요',no:'안 했어요',unknown:'잘 모름','':''};
 const unsafe=/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u;
 const has=(obj,k)=>typeof k==='string'&&Object.hasOwn(obj,k);
 const say=text=>{status.textContent=text;};
 let key=null,editing=null,generation=0,flushing=false,nextTry=0,shared=[],sharedReady=false,sharedLoading=false;
 const mirrorKey=()=>key+':mirror-pending';
 function queueRead(location){
  const raw=localStorage.getItem(location);if(raw===null)return [];
  if(raw.length>5000)throw Error('STORAGE_DATA');
  const rows=JSON.parse(raw);
  if(!Array.isArray(rows)||rows.length>30||rows.some(x=>!x||!uuid.test(x.id??'')||!(x.revision===null||uuid.test(x.revision??''))))throw Error('STORAGE_DATA');
  return rows;
 }
 function queueMirror(id,revision,send){
  const location=mirrorKey(),entries=queueRead(location).filter(x=>x.id!==id);
  if(entries.length>=30)throw Error('STORAGE_DATA');
  localStorage.setItem(location,JSON.stringify([...entries,{id,revision,...(send?{send:true}:{})}]));
 }
 async function flushMirror(force=false){
  if(typeof onMirror!=='function'||!key||flushing||(!force&&Date.now()<nextTry))return;
  const currentGeneration=generation,location=mirrorKey();flushing=true;
  try{
   while(key&&location===mirrorKey()&&currentGeneration===generation){
    const entry=queueRead(location)[0];if(!entry)break;
    const row=read().find(r=>r.id===entry.id&&r.revision===entry.revision);
    if(entry.revision!==null&&!row){
     localStorage.setItem(location,JSON.stringify(queueRead(location).filter(x=>x.id!==entry.id||x.revision!==entry.revision)));continue;
    }
    if(!entry.mirrored&&!await onMirror(row??{id:entry.id,remove:true}))throw Error('MIRROR_FAILED');
    if(entry.send===true&&row&&typeof onShare==='function'){
     localStorage.setItem(location,JSON.stringify(queueRead(location).map(x=>x.id===entry.id&&x.revision===entry.revision?{...x,mirrored:true}:x)));
     if(!await onShare({id:row.revision,text:formatSummary(row)}))throw Error('SEND_FAILED');
    }
    const remain=queueRead(location).filter(x=>x.id!==entry.id||x.revision!==entry.revision);
    localStorage.setItem(location,JSON.stringify(remain));
    if(currentGeneration===generation&&!remain.length){void refreshShared();}
    if(currentGeneration===generation&&!remain.length)say(entry.send?'등록했고 원장 채팅에 보냈어요. 더 등록할 수 있어요.':'같은 방 원장님 화면에도 반영했어요.');
   }
  }catch{nextTry=Date.now()+15000;if(currentGeneration===generation)say('이 브라우저에는 저장했어요. 원장 쪽 반영은 다시 시도할게요.');}
  finally{flushing=false;}
 }
 function syncChange(id,revision,send=false){
  if(typeof onMirror!=='function')return;
  try{queueMirror(id,revision,send);if(typeof readShared==='function')render(read());void flushMirror(true);}
  catch{say('이 브라우저에는 저장했지만 원장님 화면에는 반영하지 못했어요.');}
 }
 function text(value,max,required=false){
  if(typeof value!=='string'||value.length>max*2||unsafe.test(value))throw Error('INVALID');
  const clean=value.trim();if((required&&!clean)||[...clean].length>max)throw Error('INVALID');
  return clean;
 }
 function number(value,min,max,decimal){
  if(typeof value!=='string')throw Error('INVALID');
  if(value==='')return '';
  const valid=decimal?/^\d{1,3}(?:\.\d{1,2})?$/:/^\d{1,2}$/;
  const n=Number(value);
  if(!valid.test(value)||!Number.isFinite(n)||n<min||n>max)throw Error('INVALID');
  return String(n);
 }
 function details(row){
  if(!row||!has(species,row.species)||!has(sex,row.sex)||!has(neuter,row.neuter))throw Error('INVALID');
  return {name:text(row.name,40,true),species:row.species,breed:text(row.breed,50),age:number(row.age,0,50,false),sex:row.sex,neuter:row.neuter,weight:number(row.weight,.01,200,true)};
 }
 function read(){
  const raw=localStorage.getItem(key);
  if(raw===null)return [];
  if(raw.length>35000)throw Error('STORAGE_DATA');
  const parsed=JSON.parse(raw);
  if(!Array.isArray(parsed)||parsed.length>30)throw Error('STORAGE_DATA');
  const seen=new Set();
  return parsed.map(o=>{
   if(!o||!uuid.test(o.id??'')||!uuid.test(o.revision??'')||seen.has(o.id))throw Error('STORAGE_DATA');
   seen.add(o.id);return {id:o.id,revision:o.revision,...details(o)};
  });
 }
 function write(rows){localStorage.setItem(key,JSON.stringify(rows));}
 function reset(){
  editing=null;petForm.reset();save.textContent=compact?'등록하기':'이 브라우저에 등록';cancel.hidden=true;
 }
 function action(label,onclick){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',onclick);return b;
 }
 function formatSummary(saved){
  return ['[아이 정보]', '이름: '+saved.name, '종류: '+species[saved.species],
       saved.breed&&'품종: '+saved.breed, saved.age!==''&&'나이: '+saved.age+'살',
       saved.sex&&'성별: '+sex[saved.sex], saved.neuter&&'중성화: '+neuter[saved.neuter],
       saved.weight!==''&&'체중: '+saved.weight+'kg'].filter(Boolean).join('\n');
 }
 async function refreshShared(){
  if(typeof readShared!=='function'||!key||sharedLoading)return;
  const stamp=generation;
  sharedLoading=true;
  try{
   const records=await readShared();
   if(stamp!==generation||!key)return;
   if(!Array.isArray(records)||records.length>30)throw Error('SHARED_DATA');
   const seen=new Set();
   const valid=records.map(p=>{
    if(!p||!uuid.test(p.id??'')||!uuid.test(p.revision??'')||seen.has(p.id))throw Error('SHARED_DATA');
    seen.add(p.id);return {id:p.id,revision:p.revision,...details(p)};
   });
   shared=valid;sharedReady=true;
   const local=read();
   render(local);if(compact&&!local.length&&!editing&&valid.length&&!petForm.contains(document.activeElement)&&!field('name').value&&!field('species').value)petForm.hidden=true;
   if(!local.length&&!editing)say(valid.length?'같은 채팅방에 공유된 아이들이에요.':'아직 등록한 아이가 없어요.');
  }catch{
   if(stamp===generation&&!sharedReady){try{if(!read().length)say('공유된 아이 목록을 불러오지 못했어요. 닫았다 다시 열어 주세요.');}catch{}}
  }finally{if(stamp===generation)sharedLoading=false;}
 }
 function render(rows){
  const local=new Set(rows.map(r=>r.id));
  let pending=[];if(typeof readShared==='function'&&key){try{pending=queueRead(mirrorKey());}catch{}}
  const hidden=new Set(pending.filter(r=>r.revision===null).map(r=>r.id));
  const items=[...rows,...shared.filter(r=>!local.has(r.id)&&!hidden.has(r.id))];
  list.replaceChildren(...items.map(row=>{
   const li=document.createElement('li'),heading=document.createElement('strong'),description=document.createElement('p'),actions=document.createElement('div');
   heading.textContent=row.name+' · '+species[row.species];
   description.textContent=[row.breed,row.age!==''?row.age+'살':'',sex[row.sex],row.neuter?'중성화 '+neuter[row.neuter]:'',row.weight!==''?row.weight+'kg':''].filter(Boolean).join(' · ');
   actions.className='pet-item-actions';
   if(!local.has(row.id)){
    const marker=document.createElement('small');marker.textContent='같은 방에 공유됨';li.append(heading,description,marker);return li;
   }
   const edit=action('수정',()=>{
    editing={id:row.id,revision:row.revision};
    for(const id of ['name','species','breed','age','sex','neuter','weight'])field(id).value=row[id];
    petForm.hidden=false;save.textContent='수정 저장';cancel.hidden=false;field('name').focus();
   });
   edit.setAttribute('aria-label',row.name+' 수정');
   const remove=action('삭제',()=>{
    if(!key||!window.confirm('이 브라우저에서 이 반려동물 정보를 삭제할까요?'))return;
    try{
     const rows=read();
     if(!rows.some(r=>r.id===row.id&&r.revision===row.revision)){render(rows);say('목록이 바뀌었어요. 확인 후 다시 선택해 주세요.');return;}
     const next=rows.filter(r=>r.id!==row.id);
     write(next);if(editing?.id===row.id)reset();render(next);say('이 브라우저에서 삭제했어요.');syncChange(row.id,null);
    }catch{say('삭제하지 못했어요. 브라우저 저장공간을 확인해 주세요.');}
   });
   remove.setAttribute('aria-label',row.name+' 삭제');
   if(typeof onShare==='function'&&!autoChat){
    const share=action('원장님께 보내기',async()=>{
     if(!key||share.disabled)return;
     const currentGeneration=generation;
     share.disabled=true;say('아이 정보를 보내고 있어요.');
     try{
      const saved=read().find(r=>r.id===row.id&&r.revision===row.revision);
      if(!saved){if(currentGeneration===generation)say('바뀐 아이 정보를 다시 선택해 주세요.');return;}
      const summary=formatSummary(saved);
      const copied=await onShare({id:saved.revision,text:summary});
      if(currentGeneration===generation)say(copied?'이 채팅방 원장님께 보냈어요.':'보내지 못했어요. 다시 눌러 주세요.');
     }catch{if(currentGeneration===generation)say('전송을 확인하지 못했어요. 다시 눌러 주세요.');}
     finally{share.disabled=false;}
    });
    share.setAttribute('aria-label',row.name+' 정보 원장님께 보내기');actions.append(share);
   }
   actions.append(edit,remove);
   if(pending.some(p=>p.id===row.id&&p.revision===row.revision)){
    const retry=action('원장 반영 다시 시도',async()=>{
     retry.disabled=true;say('원장님 화면에 반영을 시도하고 있어요.');
     try{await flushMirror(true);if(key)render(read());}finally{retry.disabled=false;}
    });
    actions.append(retry);
   }
   li.append(heading,description,actions);return li;
  }));
  listTitle.hidden=list.hidden=items.length===0;
 }
 petForm.addEventListener('submit',e=>{
  e.preventDefault();if(!key)return;
  let data;
  try{data=details(Object.fromEntries(['name','species','breed','age','sex','neuter','weight'].map(id=>[id,field(id).value])));}
  catch{say('아이 이름과 종류, 나이·체중을 확인해 주세요.');return;}
  try{
   const rows=read();
   if(editing&&!rows.some(r=>r.id===editing.id&&r.revision===editing.revision)){
    render(rows);say('다른 탭에서 목록이 바뀌었어요. 목록에서 수정할 아이를 다시 선택해 주세요.');return;
   }
   if(!editing&&rows.length>=30){say('이 브라우저에는 최대 30마리를 등록할 수 있어요.');return;}
   const edit=editing!==null,record={id:editing?.id??crypto.randomUUID(),revision:crypto.randomUUID(),...data};
   const next=edit?rows.map(r=>r.id===record.id?record:r):[...rows,record];
   write(next);reset();render(next);if(compact)petForm.hidden=true;
   say(compact?(edit?'수정했어요.':'등록했어요. 더 등록할 수 있어요.'):(edit?'이 브라우저에 수정 내용을 저장했어요.':'이 브라우저에 등록했어요.'));
   syncChange(record.id,record.revision,autoChat);
  }catch{say('저장하지 못했어요. 브라우저 저장공간을 확인해 주세요.');}
 });
 if(addMore)addMore.addEventListener('click',()=>{if(!key)return;reset();petForm.hidden=false;say('');field('name').focus();});
 cancel.addEventListener('click',()=>{reset();if(compact)petForm.hidden=true;say('수정을 취소했어요.');});
 async function configure(){
  const stamp=++generation,fragment=getFragment();
  key=null;shared=[];sharedReady=sharedLoading=false;reset();petForm.hidden=true;render([]);say('');
  try{
   let scope;
   if(fragment===''&&!owner)scope='bare';
   else if(/^#[a-f0-9]{64}$/.test(fragment)){
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('doctorpet-ezi-local-pet-v1:'+fragment.slice(1)));
    scope=(owner?'owner:':'guardian:')+Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
   }else{say('보호자 링크가 올바르지 않아요. 링크를 처음부터 다시 열어 주세요.');return;}
   if(stamp!==generation)return;
   key=prefix+scope;
   const rows=read();petForm.hidden=false;render(rows);
   if(compact&&rows.length){petForm.hidden=true;}
   if(addMore)addMore.disabled=false;
   if(rows.length===0)say(typeof readShared==='function'?'공유된 아이를 확인하고 있어요.':'아직 등록한 아이가 없어요.');
   void flushMirror();void refreshShared();
  }catch{
   if(stamp===generation){key=null;say('브라우저 저장공간을 열지 못했어요.');}
  }
 }
 if(watchHash)window.addEventListener('hashchange',configure);
 window.addEventListener('storage',event=>{
  if(!key||(event.key!==null&&event.key!==key))return;
  try{render(read());}catch{say('저장된 목록을 읽지 못했어요.');}
 });
 configure.flush=flushMirror;
 configure.refreshShared=refreshShared;
 configure.suspend=()=>{if(addMore)addMore.disabled=true;generation++;key=null;shared=[];sharedReady=sharedLoading=false;reset();petForm.hidden=true;render([]);say('');};
 return configure;
}
