import {checkedHomepageMedia,checkedHomepagePhoto,validateHomepagePhotoFile,HOMEPAGE_MEDIA_API,HOMEPAGE_PHOTO_LIMIT} from './homepage-media-editor.mjs?v=20261201-25si-clean-form';
const basic='/unified-1225/assets/clinic-homepage/care-pets-v1.webp';
const pickImage=photo=>photo?{id:photo.id,caption:photo.caption}:null;
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
export function mountSingleHomepagePhoto(host,{client,active,onBusy=()=>{},onChange=()=>{},readFile}){
 const doc=host.ownerDocument;
 host.classList.add('dp25-single-photo');
 host.innerHTML=`<style>
 .dp25-single-photo{padding:12px 0;border-bottom:1px solid #dce3ef}
 .dp25-single-photo h2{font-size:1.05rem;margin:0 0 5px}
 .dp25-single-photo .single-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}
 .dp25-single-photo .single-thumb{width:120px;height:76px;object-fit:cover;border-radius:9px}
 .dp25-single-photo .single-actions{display:flex;align-items:center;flex-wrap:wrap;gap:6px}
 .dp25-single-photo .single-actions button{min-height:42px;padding:6px 10px;font-size:.92rem}
 .dp25-single-photo .single-note{font-size:.88rem;margin:5px 0 0}
 .dp25-single-photo [hidden]{display:none!important}
 </style><h2>대표 사진</h2><div class="single-row"><img class="single-thumb" data-single-photo alt="대표 사진">
 <div class="single-actions"><button data-single-choose type="button">홈페이지에 사진 올리기</button><input data-single-file type="file" accept="image/jpeg,image/png,image/webp" aria-label="대표 사진 선택" hidden>
 <button data-single-default type="button" hidden>기본 사진으로</button><button data-single-retry type="button" hidden>다시 확인</button></div>
 </div><p class="single-note" role="status" data-single-status></p>`;
 const find=s=>host.querySelector('[data-single-'+s+']');
 const file=find('file'),thumb=find('photo'),choose=find('choose'),reset=find('default'),retry=find('retry'),note=find('status');
 let scope=null,snapshot=null,hasHomepage=false,locked=true,busy=false,closed=false,failed=false,previewUrl=null,photoEpoch=0;
 const live=()=>!closed&&active()&&Boolean(scope);
 const published=()=>snapshot?.publication.state==='PUBLISHED'?snapshot.publication.photos[0]:null;
 const ready=()=>live()&&hasHomepage&&!locked&&!busy&&!failed&&Boolean(snapshot);
 const setNote=text=>{if(!closed&&active())note.textContent=text;};
 const makeBlobUrl=blob=>URL.createObjectURL(blob);
 const clearUrl=url=>{if(url)URL.revokeObjectURL(url);};
 function setThumb(source,alt){thumb.src=source;thumb.alt=alt;}
 function media(){
  const p=published(),u=previewUrl;
  if(!u||!p)return {photos:[],representativePhotoId:null};
  return {photos:[{id:p.id,url:u,alt:p.caption}],representativePhotoId:p.id};
 }
 function controls(){
  if(closed)return;
  choose.disabled=file.disabled=!ready()||!snapshot?.publication.homepagePublished;
  const activePhoto=published();
  reset.hidden=!activePhoto;reset.disabled=!ready();
  retry.hidden=!failed;retry.disabled=busy||locked||!live();
 }
 async function request(operation,extra={}){
  if(!live())throw Error('PHOTO_SCOPE_LOST');
  const owner=scope;
  const result=await client.request(HOMEPAGE_MEDIA_API,{method:'POST',body:{operation,hospitalId:owner.hospitalId,roomId:owner.roomId,...extra}});
  if(!live()||scope!==owner)throw Error('PHOTO_SCOPE_LOST');
  return result;
 }
 async function readThumb(){
  const version=++photoEpoch, p=published();
  clearUrl(previewUrl);previewUrl=null;
  setThumb(basic,'기본 대표 사진');
  if(live())onChange(media());
  if(!p)return;
  try{
   const raw=await request('READ_PHOTO',{photoId:p.id});
   if(!live()||version!==photoEpoch||published()?.id!==p.id)return;
   previewUrl=makeBlobUrl(checkedHomepagePhoto(raw,p));setThumb(previewUrl,p.caption||'병원 대표 사진');onChange(media());
  }catch{}
 }
 function adopt(value){const next=checkedHomepageMedia(value,scope);snapshot=next;failed=false;controls();return next;}
 async function work(task){
  if(!live()||busy)return;
  busy=true;controls();onBusy(true);
  try{await task();}
  catch(error){if(live()){failed=true;setNote(error?.status===409?'사진 상태가 바뀌었어요. 다시 확인해 주세요.':'사진이 반영됐는지 확인하지 못했어요. 다시 확인해 주세요.');}}
  finally{busy=false;if(live()){onBusy(false);controls();}}
 }
 async function load(){
  if(!live()||!hasHomepage||busy)return;
  await work(async()=>{adopt(await request('READ'));if(!live())return;setNote('');void readThumb();});
 }
 async function mutate(operation,extra={}){
  const before=snapshot,requestKey=crypto.randomUUID(),expectedRevision=before.revision+1;
  const raw=await request(operation,{expectedRevision:before.revision,requestKey,...extra});
  if(snapshot!==before||raw?.receipt?.requestKey!==requestKey||raw?.receipt?.operation!==operation||raw?.receipt?.revision!==expectedRevision||raw?.revision!==expectedRevision)throw Error('PHOTO_RECEIPT');
  const next=checkedHomepageMedia(raw,scope);
  if(operation==='SAVE'&&JSON.stringify(next.photos.map(pickImage))!==JSON.stringify(extra.photos))throw Error('PHOTO_DRAFT_MISMATCH');
  if(operation==='PUBLISH'&&(next.publication.state!=='PUBLISHED'||next.publication.photos.length!==1||next.publication.photos[0].id!==before.photos[0]?.id))throw Error('PHOTO_PUBLISH_MISMATCH');
  if(operation==='WITHDRAW'&&next.publication.state!=='WITHDRAWN')throw Error('PHOTO_RESET_MISMATCH');
  return adopt(raw);
 }
 async function encoded(photo){
  if(readFile)return readFile(photo);
  return new Promise((resolve,reject)=>{
   const reader=new doc.defaultView.FileReader();reader.onerror=reject;
   reader.onload=()=>{const prefix='data:'+photo.type+';base64,';const value=String(reader.result||'');if(value.startsWith(prefix))resolve(value.slice(prefix.length));else reject(Error('PHOTO_FORMAT'));};
   reader.readAsDataURL(photo);
  });
 }
 choose.onclick=()=>{if(ready()&&snapshot.publication.homepagePublished)file.click();};
 file.onchange=()=>{
  const photo=file.files?.[0];file.value='';
  if(!photo||!ready()||!snapshot.publication.homepagePublished)return;
  try{validateHomepagePhotoFile(photo);}catch{setNote('JPG·PNG·WebP 사진을 5MB 이하로 선택해 주세요.');return;}
  void work(async()=>{
   setNote('사진을 올리고 있어요.');
   const base64=await encoded(photo);if(!live()||locked)return;
   if(snapshot.photos.length>=HOMEPAGE_PHOTO_LIMIT)await mutate('SAVE',{photos:[pickImage(snapshot.photos[0])]});
   if(!live()||locked)return;
   const previous=new Set(snapshot.photos.map(p=>p.id));
   const result=await mutate('UPLOAD',{file:{mimeType:photo.type,base64},caption:''});
   const added=result.photos.filter(p=>!previous.has(p.id));if(added.length!==1)throw Error('PHOTO_ADDITION_MISMATCH');
   const chosen=added[0];
   if(!live()||locked)return;
   if(snapshot.photos.length!==1||snapshot.photos[0].id!==chosen.id)await mutate('SAVE',{photos:[pickImage(chosen)]});
   if(!live()||locked||!snapshot.publication.homepagePublished)return;
   await mutate('PUBLISH',{confirmed:true});setNote('대표 사진을 올렸어요.');void readThumb();
  });
 };
 reset.onclick=()=>{
  if(!ready()||!published())return;
  void work(async()=>{await mutate('WITHDRAW',{confirmed:true});photoEpoch++;clearUrl(previewUrl);previewUrl=null;setThumb(basic,'기본 대표 사진');onChange({photos:[],representativePhotoId:null});setNote('기본 사진으로 돌아갔어요.');});
 };
 retry.onclick=()=>{if(!busy&&!locked)void load();};
 setThumb(basic,'기본 대표 사진');controls();
 return {get media(){return media();},get savedMedia(){return media();},
  setContext(value,{saved=false}={}){if(closed)return;if(!value||![value.hospitalId,value.roomId,value.siteId].every(uuid)||scope&&['hospitalId','roomId','siteId'].some(k=>scope[k]!==value[k]))throw Error('PHOTO_SCOPE_INVALID');if(!scope)scope=Object.freeze({...value});hasHomepage=saved;if(!saved)setNote('기본 정보를 먼저 저장해 주세요.');controls();},
  setLocked(value){locked=Boolean(value);controls();},load,
  dispose(){closed=true;photoEpoch++;clearUrl(previewUrl);host.replaceChildren();}
 };
}
