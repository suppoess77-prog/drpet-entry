// Mount inside the current authenticated member shell. No new token storage.
import {marketMembershipPayload} from './market-contract.mjs';
const K={SELL:'판매',BUY:'구매 요청',GIVE:'무료 나눔'},C={FURNITURE:'대기실·원무실 집기와 가구',ELECTRONICS:'원무·업무용 장비',SUPPLIES:'비의료 비품·시설 관리용품',BOOKS:'수의학 도서·교육자료'},S={DRAFT:'임시저장',PENDING:'문의 대기',OPEN:'거래 가능',RESERVED:'예약 중',DONE:'거래 완료',WITHDRAWN:'내림',REJECTED:'등록 반려',HIDDEN:'숨김',ACCEPTED:'문의 수락',DECLINED:'거절',BLOCKED:'차단',CLOSED:'종료'},COND={NEW:'미사용',GOOD:'상태 좋음',USED:'사용감 있음',REPAIR:'수리 필요',UNSPECIFIED:'미정'},regions=['서울','경기','인천','강원','충북','충남','대전','세종','전북','전남','광주','경북','경남','대구','울산','부산','제주'];
const CLEARANCE='폐업·이전 물품 일괄 정리';
const MEDICAL='동물용 의료기기·진료 장비';
const categoryMarkers={CLEARANCE:'[폐업·이전 일괄]',MEDICAL:'[동물용 의료기기·진료 장비]'};
const catalog={...C,CLEARANCE,MEDICAL};
const examples={FURNITURE:'대기 의자, 접수대, 수납장, 사무용 책상 등',ELECTRONICS:'컴퓨터, 카드 단말기, 프린터, 전화기 등',SUPPLIES:'세탁기, 청소 장비, 일반 수납용품 등 비의료 물품',BOOKS:'수의학 서적, 교육자료 등',CLEARANCE:'폐업이나 이전으로 정리하는 물품의 목록, 수량, 인수 조건을 적어 주세요. 의료기기 위주라면 의료기기·진료 장비로 올려도 돼요.',MEDICAL:'품목, 제조사·모델명, 사용 상태와 구성품을 알려 주세요. 설치·인수 조건도 적을 수 있어요.'};
export function marketCategoryView(item){
 const raw=item.description||'';
 const key=item.category==='SUPPLIES'&&Object.keys(categoryMarkers).find(k=>raw.startsWith(categoryMarkers[k]+' '));
 return {label:key?catalog[key]:C[item.category],description:key?raw.slice(categoryMarkers[key].length).trimStart():raw};
}
export function marketCategoryQuery(choice,query=''){
 if(Object.hasOwn(categoryMarkers,choice))return {category:'SUPPLIES',q:categoryMarkers[choice]};
 return {...(Object.hasOwn(C,choice)?{category:choice}:{}),...(query.trim()?{q:query.trim()}:{})};
}
export function marketListingFields(choice,description,custom=''){
 const marker=Object.hasOwn(categoryMarkers,choice)?categoryMarkers[choice]:choice==='OTHER_TEXT'?'['+custom.trim()+']':'';
 const category=marker?'SUPPLIES':choice;
 return {category,description:(marker?marker+' ':'')+description.trim()};
}
const won=n=>n.toLocaleString('ko-KR')+'원';
// A phone's JPEG encoder can add APP/COM markers that the private photo API rejects.
export function cleanCanvasJpeg(value){
 const b=Uint8Array.from(atob(value),x=>x.charCodeAt(0));if(b[0]!==255||b[1]!==216)throw Error('사진을 JPG로 변환하지 못했습니다.');
 const chunks=[b.subarray(0,2)];let i=2;
 while(i<b.length-2){const start=i;if(b[i++]!==255)break;while(b[i]===255)i++;const marker=b[i++];
  if(marker===218){chunks.push(b.subarray(start));let out='';for(const c of chunks)for(let x=0;x<c.length;x+=8192)out+=String.fromCharCode(...c.subarray(x,x+8192));return btoa(out);}
  const len=(b[i]<<8)|b[i+1];if(len<2||i+len>b.length-2)break;
  if(marker!==254&&!(marker>=225&&marker<=239))chunks.push(b.subarray(start,i+len));i+=len;
 }
 throw Error('사진을 JPG로 변환하지 못했습니다.');
}
async function openPhoto(file){
 if(typeof createImageBitmap==='function'){try{return await createImageBitmap(file);}catch{}}
 const url=URL.createObjectURL(file);
 try{const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url;});return img;}
 catch{throw Error('이 사진을 열 수 없습니다. 다른 JPG·PNG·WebP 사진을 선택해 주세요.');}
 finally{URL.revokeObjectURL(url);}
}
export async function jpegForUpload(file){
 if(!file||(!['image/jpeg','image/png','image/webp',''].includes(file.type))||file.size>10*1024*1024)throw Error('JPG·PNG·WebP 사진을 선택해 주세요 (10MB 이하).');
 const bitmap=await openPhoto(file);try{
 const width=bitmap.naturalWidth||bitmap.width,height=bitmap.naturalHeight||bitmap.height;
 if(!width||!height)throw Error('사진 크기를 확인하지 못했습니다.');
 const scale=Math.min(1,1200/Math.max(width,height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('사진을 처리할 수 없습니다.');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
 for(const quality of [.8,.65,.5,.35]){const data=canvas.toDataURL('image/jpeg',quality).split(',')[1];if(data){const clean=cleanCanvasJpeg(data);if(clean.length<=400000)return clean;}}
 throw Error('사진이 너무 큽니다. 더 작은 사진으로 등록해 주세요.');
 }finally{bitmap.close?.();}
}
export function mountMarketplace(host,{client,openExistingChat,admin=false,embedded=false,initialTab,initialThread,onThreadChange,onTabNavigate,onBack=()=>{},allowPreview=false}={}){
 if(!host||typeof client?.communityRequest!=='function'||typeof openExistingChat!=='function')throw Error('MARKET_INTEGRATION_REQUIRED');
 const doc=host.ownerDocument,abort=new AbortController();let view='feed',revision=0,busy=false,disposed=false,photos=[],draftId=null,filters={},categoryUI='',uploadKeys=[],createInput=null;
 const el=(tag,cls,text)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
 const btn=(label,fn,primary=false)=>{const b=el('button','mk-button'+(primary?' primary':''),label);b.type='button';b.addEventListener('click',()=>run(fn));return b;};
 const shell=el('section','dp-market'),header=el('header','mk-header'),head=el('div');
 const hero=el('section','mk-hero'),heroActions=el('div','mk-hero-actions');
 if(!embedded||!admin)head.append(el('span','mk-kicker',admin?'닥터펫 회원 전용':'동물병원 원장·수의사 전용'));
 head.append(el('h1','',admin?'중고장터 관리':'동물병원 중고장터'));header.append(head);
 if(admin){header.append(btn('내 방으로',onBack));shell.append(header);}
 else{
  shell.setAttribute('data-market-design','member');
  const copy=el('div','mk-hero-copy'),art=el('div','mk-hero-illustration');art.setAttribute('aria-hidden','true');
  art.innerHTML='<svg class="mk-hero-art" viewBox="0 0 266 174" fill="none" aria-hidden="true"><circle cx="154" cy="84" r="68" fill="#d6e4ff"/><circle cx="199" cy="74" r="43" fill="#f1f6ff"/><path d="m73 63 65-30 62 29v59l-62 31-65-30Z" fill="#d6e4ff" stroke="#3b82f6" stroke-width="2"/><path d="m73 63 65 31 62-32-62-29Z" fill="#f1f6ff" stroke="#3b82f6" stroke-width="2"/><path d="m138 94 62-32v59l-62 31Z" fill="#a8c5fb" stroke="#3b82f6" stroke-width="2"/><path d="m107 48 65 31v29l-15 8V86L92 55" fill="#6fa3f7" opacity=".75"/><path d="m91 88 23 11m-23 2 17 8" stroke="#2563eb" stroke-width="2.5" stroke-linecap="round"/><rect x="178" y="90" width="55" height="42" rx="12" fill="#fff" stroke="#d6e4ff" stroke-width="2"/><path d="m193 112 7 7 17-17" stroke="#2563eb" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M59 54v19m-10-9h20m154-29v14m-7-7h14" stroke="#6fa3f7" stroke-width="2" stroke-linecap="round"/></svg>';
  copy.append(header,el('p','','안 쓰는 병원 물품은 나누고, 필요한 물품은 동료에게 찾아보세요.'),heroActions);
  hero.append(copy,art);shell.append(hero);
 }
 const tabs=el('nav','mk-tabs'),notice=el('p','mk-notice'),body=el('main','mk-body');
 tabs.setAttribute('aria-label','장터 메뉴');notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');
 shell.append(tabs,notice,body);host.replaceChildren(shell);
 const api=async(op,p={})=>{if(disposed||(!allowPreview&&client.signedIn!==true))throw Error('다시 로그인해 주세요.');return client.communityRequest(op,marketMembershipPayload(op,p),{signal:abort.signal});};
 const run=async(fn)=>{if(busy||disposed)return;busy=true;notice.textContent='';shell.setAttribute('aria-busy','true');try{await fn();}catch(e){if(!disposed)notice.textContent=e?.status===403?'이용 권한을 확인해 주세요.':e?.status===503?'중고장터 준비 중입니다.':e?.status===409?'상태가 변경되었습니다. 다시 확인해 주세요.':(e?.message||'요청을 처리하지 못했습니다.');}finally{busy=false;shell.removeAttribute('aria-busy');}};
 const select=(options,first)=>{const s=el('select');if(first){const o=el('option','',first);o.value='';s.append(o);}for(const [v,label] of Object.entries(options)){const o=el('option','',label);o.value=v;s.append(o);}return s;};
 const field=(label,control)=>{const f=el('label','mk-field');f.append(el('span','',label),control);return f;};
 const inp=(type='text',max=80)=>{const i=el('input');i.type=type;i.maxLength=max;return i;};
 const photo=async(id,target,epoch=revision)=>{try{const r=await api(admin?'admin_market_photo':'market_photo',{id});if(disposed||epoch!==revision||!target.isConnected||r.id!==id||r.mimeType!=='image/jpeg'||!(/^[A-Za-z0-9+/]+={0,2}$/).test(r.base64)||r.base64.length>400000)return;const bytes=Uint8Array.from(atob(r.base64),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}));const im=el('img');im.alt='등록 물품 사진';im.addEventListener('load',()=>URL.revokeObjectURL(url),{once:true});im.addEventListener('error',()=>URL.revokeObjectURL(url),{once:true});im.src=url;target.replaceChildren(im);}catch{}};
 function tab(name,label){const b=btn(label,()=>onTabNavigate&&name!==view?onTabNavigate(name):show(name));b.setAttribute('aria-pressed',String(view===name));return b;}
 function setTabs(){
  tabs.replaceChildren(...(admin?[tab('admin','신고 관리')]:[tab('feed','전체 매물'),tab('mine','내 매물'),tab('deals','내 거래'),tab('threads','거래 채팅')]));
  if(!admin){const create=tab('new','매물 올리기');create.classList.add('primary');heroActions.replaceChildren(create);}
 }
 const activeThread=t=>['PENDING','ACCEPTED'].includes(t.state)&&!['DONE','WITHDRAWN','HIDDEN','REJECTED'].includes(t.listingState);
 const chatInfo='익명으로 문의하고, 양쪽이 동의하면 1:1 채팅에서 사진·파일·음성을 주고받을 수 있어요.';
 function itemCard(item,detail=false){
  const article=el('article','mk-card'),picture=el('div','mk-photo','사진 없음');if(item.photoIds?.[0]){picture.textContent='사진 불러오기';void photo(item.photoIds[0],picture);}
  const category=marketCategoryView(item),copy=el('div','mk-copy');copy.append(el('span','mk-tag',K[item.kind]+' · '+item.region+' · '+S[item.state]),el('h3','',item.title),el('strong','mk-price',item.kind==='GIVE'?'무료 나눔':won(item.price)),el('p','','인증 회원 · '+category.label+' · '+COND[item.condition]),el('p','mk-desc',category.description));article.append(picture,copy);
  const actions=el('div','mk-actions');
  if(admin){
   if(['OPEN','RESERVED'].includes(item.state))actions.append(btn('숨김',async()=>{await api('admin_market_decide',{listingId:item.id,decision:'HIDE'});await show('admin');}));
   if(item.openReports){actions.append(el('span','mk-tag','신고 '+item.openReports+'건'),btn('신고 확인 완료',async()=>{await api('admin_market_decide',{listingId:item.id,decision:'CLEAR_REPORTS'});await show('admin');}));}
   for(const id of (item.photoIds||[]).slice(1)){const box=el('div','mk-photo','사진');actions.append(box);void photo(id,box);}
  }else if(item.mine){
   if(['OPEN','RESERVED'].includes(item.state))actions.append(btn('이 매물의 거래 채팅',()=>show('threads',item.id),true));
   if(item.state==='DRAFT')actions.append(btn('사진 추가·등록 계속',async()=>{await draftForm(item);},true));
   const statuses=item.state==='OPEN'?['RESERVED','DONE','WITHDRAWN']:item.state==='RESERVED'?['OPEN','DONE','WITHDRAWN']:item.state==='DRAFT'?['WITHDRAWN']:[];
   for(const state of statuses)actions.append(btn(S[state],async()=>{await api('market_status',{listingId:item.id,state});await show('mine');}));
  }else if(!detail){
   actions.append(btn('매물 상세 보기',()=>showListing(item),true));
  }else{
   if(item.state==='OPEN')actions.append(btn('거래 채팅 문의',async()=>ask(item),true));
   actions.append(btn('신고',async()=>report(item)));
  }
  copy.append(actions);return article;
 }
 function showListing(item){
  revision++;body.replaceChildren();
  const card=itemCard(item,true);card.classList.add('mk-detail');
  const gallery=el('div','mk-detail-photos');for(const id of (item.photoIds||[]).slice(1,3)){const box=el('div','mk-photo','사진 불러오기');gallery.append(box);void photo(id,box);}
  body.append(btn('전체 매물로',()=>show('feed')),card);if(gallery.children.length)body.append(gallery);
  if(item.state==='OPEN'&&!item.mine)body.append(el('p','mk-chat-info',chatInfo));
 }
 function appendItems(target,rows){
  if(!rows.length)target.append(el('p','mk-empty','등록된 내용이 없습니다.'));
  else for(const item of rows)target.append(itemCard(item));
 }
 async function show(next,forListing=null){if(disposed)return;
  let rows=[];
  if(next!=='new'){
   const op=({feed:'market_feed',mine:'market_mine',admin:'admin_market_queue',deals:'market_threads',threads:'market_threads'})[next];
   const r=await api(op,next==='feed'?filters:{});
   if(disposed)return;
   rows=r.items||[];
  }
  revision++;view=next;body.replaceChildren();setTabs();onThreadChange?.(null,next);
  if(next==='new'){draftId=null;createInput=null;uploadKeys=[];photos=[];return createForm();}
  if(next==='feed'){
   const bar=el('form','mk-filter'),q=inp('search'),kind=select(K,'전체 거래'),region=select(Object.fromEntries(regions.map(x=>[x,x])),'전국'),category=select(catalog,'전체 품목');q.placeholder='물품 검색';q.value=Object.hasOwn(categoryMarkers,categoryUI)?'':filters.q||'';kind.value=filters.kind||'';region.value=filters.region||'';category.value=categoryUI;
   q.setAttribute('aria-label','물품 검색');kind.setAttribute('aria-label','거래 유형');region.setAttribute('aria-label','지역');category.setAttribute('aria-label','품목');
   const syncSearch=()=>{q.disabled=Object.hasOwn(categoryMarkers,category.value);q.placeholder=q.disabled?'선택한 분류 매물만 보기':'어떤 물품을 찾으세요?';};category.addEventListener('change',syncSearch);syncSearch();
   const search=btn('검색',async()=>{categoryUI=category.value;filters={...marketCategoryQuery(categoryUI,q.value),...(kind.value?{kind:kind.value}:{}),...(region.value?{region:region.value}:{})};await show('feed');},true);bar.addEventListener('submit',e=>{e.preventDefault();search.click();});bar.append(q,kind,region,category,search);const grid=el('section','mk-feed-grid');grid.setAttribute('aria-label','전체 매물 목록');body.append(bar,el('h2','mk-feed-title','전체 매물'),grid);appendItems(grid,rows);body.append(el('p','mk-chat-info mk-feed-note',chatInfo));
   if(rows.length===30){const more=btn('더 보기',async()=>{const r=await api('market_feed',{...filters,beforeId:rows.at(-1).id});if(disposed)return;const data=r.items||[];more.remove();if(data.length)appendItems(grid,data);rows.push(...data);if(data.length===30)body.append(more);});body.append(more);}return;
  }
  if(next==='mine'||next==='admin')return appendItems(body,rows);
  if(next==='threads'){body.append(el('p','mk-chat-info',chatInfo));rows=rows.filter(activeThread);if(forListing){rows=rows.filter(t=>t.isOwner&&t.listingId===forListing);body.append(btn('모든 거래 채팅',()=>show('threads')));}}
  for(const t of rows){const a=el('article','mk-card mk-thread');a.append(el('div','',t.title+' · '+(S[t.state]||'거래 문의')),btn(activeThread(t)?'거래 채팅 열기':'거래 기록 보기',async()=>thread(t.id,next),true));body.append(a);}if(!rows.length)body.append(el('p','mk-empty',next==='threads'?'진행 중인 거래 채팅이 없어요.':'아직 거래 기록이 없어요.'));
 }
 function createForm(){
  const form=el('form','mk-form'),kind=select(K),cat=select({...catalog,OTHER_TEXT:'기타 비의료 물품 · 직접 입력'}),custom=inp('text',50),region=select(Object.fromEntries(regions.map(x=>[x,x]))),condition=select(COND),title=inp(),desc=el('textarea'),price=inp('number'),files=inp('file'),agree=inp('checkbox');desc.maxLength=1500;price.min='0';price.max='200000000';price.value='0';files.accept='image/jpeg,image/png,image/webp';files.multiple=true;title.required=true;desc.required=true;
  const policy=el('div','mk-policy');policy.textContent='동물용 의료기기·진료 장비와 일반 병원 물품을 원장·수의사 회원끼리 올리고 문의할 수 있습니다. 닥터펫은 결제·배송을 처리하지 않습니다. 동물용의약품·의료소모품·사료·영양제는 등록할 수 없습니다. 익명 문의를 위해 병원명·이름·연락처·얼굴·간판·환자 정보는 글과 사진에 넣지 마세요. 등록하면 회원 전용 장터에 표시됩니다.';
  const customField=field('물품 분류 직접 입력',custom);customField.hidden=true;custom.disabled=true;
  const guide=el('p','mk-chat-info',examples[cat.value]||'');guide.setAttribute('aria-live','polite');
  const syncCategory=()=>{const other=cat.value==='OTHER_TEXT';customField.hidden=!other;custom.disabled=!other;custom.required=other;
   guide.textContent=examples[cat.value]||'정해진 분류에 없는 비의료 물품만 입력해 주세요.';
   const marker=Object.hasOwn(categoryMarkers,cat.value)?categoryMarkers[cat.value]:'';desc.maxLength=marker?1499-marker.length:other?1447:1500;
  };cat.addEventListener('change',syncCategory);
  form.append(policy,field('거래 유형',kind),field('물품 분류',cat),guide,customField,field('지역',region),field('사용 상태',condition),field('제목',title),field('가격(원)',price),field('상세 설명',desc),field('물품 사진 (최대 3장)',files),field('등록 기준에 동의합니다',agree));
  kind.addEventListener('change',()=>{price.disabled=kind.value==='GIVE';if(price.disabled)price.value='0';});
  const save=btn('물품 등록하기',async()=>{
   if(!form.reportValidity()||!agree.checked)throw Error('내용과 등록 기준 동의를 확인해 주세요.');
   if(!draftId){if(files.files.length>3)throw Error('사진은 최대 3장입니다.');photos=await Promise.all([...files.files].map(jpegForUpload));draftId=crypto.randomUUID();uploadKeys=photos.map(()=>crypto.randomUUID());createInput={id:draftId,kind:kind.value,...marketListingFields(cat.value,desc.value,custom.value),region:region.value,condition:condition.value,title:title.value.trim(),price:Number(price.value),policyAccepted:true};}
   let saved;try{saved=await api('market_create',createInput);}catch(e){if(e?.status===400||e?.message==='MARKET_INVALID'){draftId=null;createInput=null;photos=[];uploadKeys=[];}throw e;}
   if(saved.state==='OPEN'){draftId=null;createInput=null;photos=[];uploadKeys=[];await show('mine');return;}
   for(let i=0;i<photos.length;i++)await api('market_photo_add',{listingId:draftId,id:uploadKeys[i],slot:i+1,base64:photos[i]});
   await api('market_submit',{listingId:draftId});draftId=null;createInput=null;photos=[];uploadKeys=[];await show('mine');
  },true);form.append(save);syncCategory();form.addEventListener('submit',e=>{e.preventDefault();if(!save.disabled)save.click();});body.append(form);
 }
 async function draftForm(item){revision++;body.replaceChildren();const form=el('div','mk-form');const f=inp('file');f.accept='image/jpeg,image/png,image/webp';f.multiple=true;let pending=null;form.append(el('h2','',item.title),el('p','','기존 임시저장 건을 이어서 등록합니다. 이미 저장된 사진 '+(item.photoIds?.length||0)+'장'),field('추가 사진',f),btn('등록하기',async()=>{if(!pending){if(f.files.length>3-(item.photoIds?.length||0))throw Error('최대 3장까지 등록할 수 있습니다.');pending=await Promise.all([...f.files].map(async(x,i)=>({id:crypto.randomUUID(),listingId:item.id,slot:(item.photoIds?.length||0)+i+1,base64:await jpegForUpload(x)})));}for(const p of pending)await api('market_photo_add',p);await api('market_submit',{listingId:item.id});await show('mine');},true));body.append(form);}
 function ask(item){revision++;body.replaceChildren();const message=el('textarea');message.maxLength=600;let requestId=crypto.randomUUID();body.append(el('h2','',item.title),el('p','','아직 상대방의 이름·동물병원명은 공개되지 않습니다.'),field('문의 내용',message),btn('문의 보내기',async()=>{const r=await api('market_ask',{listingId:item.id,id:requestId,message:message.value.trim()});await thread(r.id);},true),btn('매물로 돌아가기',()=>showListing(item)));}
 function report(item){revision++;body.replaceChildren();const reason=select({PROHIBITED:'제한 품목',IDENTITY:'개인정보 노출',FRAUD:'사기 의심',OTHER:'기타'});const id=crypto.randomUUID();body.append(el('h2','','물품 신고'),field('신고 사유',reason),btn('신고 제출',async()=>{await api('market_report',{listingId:item.id,id,reason:reason.value});await show('feed');},true),btn('취소',async()=>show('feed')));}
 async function thread(id,returnTab='threads'){
  const t=await api('market_thread',{threadId:id});if(disposed)return;revision++;view=returnTab;setTabs();body.replaceChildren();onThreadChange?.(id,returnTab);
  const card=el('div','mk-form');card.append(el('h2','',t.title),el('p','mk-tag','익명 거래 문의 · '+(t.state==='PENDING'?'문의 대기':S[t.state])),el('p','','익명 대화에서는 이름·연락처·병원명을 직접 남기지 마세요.'));
  const messages=el('div','mk-messages');for(const m of t.messages||[]){const a=el('div','mk-message'+(m.mine?' mine':''));a.append(el('small','',m.mine?'나':'상대 회원'),el('p','',m.body));messages.append(a);}card.append(messages,btn('새로고침',async()=>thread(id,returnTab)));
  if(t.state==='PENDING'){card.append(el('p','','같은 대화방입니다. 판매자가 문의를 수락하면 여기서 계속 답장할 수 있어요. 초대 링크는 필요하지 않아요.'));if(t.isOwner)card.append(btn('문의 수락',async()=>{await api('market_accept',{threadId:id});await thread(id,returnTab);},true));card.append(btn('문의 취소·거절',async()=>{await api('market_decline',{threadId:id});await show(returnTab);}));}
  if(t.state==='ACCEPTED'&&['OPEN','RESERVED'].includes(t.listingState)){
   const msg=el('textarea');msg.maxLength=600;let messageId=crypto.randomUUID();card.append(field('익명으로 답장',msg),btn('보내기',async()=>{await api('market_message',{threadId:id,id:messageId,message:msg.value.trim()});await thread(id,returnTab);},true));
   card.append(el('p','','1:1 채팅에서는 사진·파일·음성을 보낼 수 있고, 실명·프로필이 보일 수 있습니다. 양측이 동의한 경우에만 연결합니다. 연결을 시작한 뒤에는 이미 공개된 정보를 되돌릴 수 없습니다.'));
   if(!t.bridgeStarted&&!t.chatConnected)card.append(btn(t.myConsent?'신원 공개 동의 취소':'신원 공개에 동의',async()=>{if(!t.myConsent&&!confirm('상대도 동의하면 기존 실명 1:1 대화방으로 연결됩니다. 동의하시겠습니까?'))return;await api('market_consent',{threadId:id,consent:!t.myConsent});await thread(id,returnTab);}));
   card.append(el('p','mk-tag',t.otherConsent?'상대방 동의 완료':'상대방 동의 대기'));
   if(t.chatReady)card.append(btn(t.chatConnected?'1:1 거래 채팅 열기':t.bridgeStarted?'채팅 연결 확인':'1:1 거래 채팅 연결',async()=>{const r=await api('market_chat',{threadId:id});if(r.status==='CONNECTED'&&r.roomId){await openExistingChat(r.roomId);}else{await thread(id,returnTab);notice.textContent='기존 1:1 채팅 초대를 연결했습니다. 상대가 수락하면 채팅이 열립니다.';}},true));
  }
  if(['PENDING','ACCEPTED'].includes(t.state))card.append(btn('거래 문의 차단',async()=>{if(!confirm('이 거래 문의를 차단하시겠습니까? 이미 연결된 채팅은 기존 채팅의 차단 기능을 이용해야 합니다.'))return;await api('market_block',{threadId:id});await show(returnTab);}));
  body.append(card,btn(returnTab==='deals'?'내 거래로':'거래 채팅 목록',async()=>show(returnTab)));
 }
 setTabs();const ready=run(async()=>{
  const start=admin?'admin':['new','mine','deals','threads'].includes(initialTab)?initialTab:'feed';
  if(!admin&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(initialThread||'')){
   try{return await thread(initialThread,start==='deals'?'deals':'threads');}catch(e){if(![403,404].includes(e?.status))throw e;await show('threads');notice.textContent='이 계정으로 열 수 없는 거래 채팅이에요.';return;}
  }
  return show(start);
 });
 return {ready,dispose(){disposed=true;abort.abort();host.replaceChildren();}};
}
