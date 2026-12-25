import {businessError} from './shared.mjs?v=20261124-business2';
import {uploadEnterpriseMedia,previewEnterpriseMedia} from './media.mjs?v=20261124-business2';
import {mediaDraft,MEDIA_ROLES} from '../enterprise-site/profile.mjs?v=20261124-workspace2';

export function mountMediaPicker({host,client,enterpriseId,initial=[],onChange=()=>{},onPreview=()=>{},isCurrent=()=>true,onError=()=>{}}){
 const d=host.ownerDocument,el=(tag,text,cls)=>{const n=d.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 let entries=mediaDraft(initial),disposed=false,busy=false,uploading=false;const controller=new AbortController(),previews=new Map(),pending=new Set();
 const title=el('h3','사진·동영상·카탈로그'),note=el('p','사진 12장 · 동영상 1개 · PDF 3개까지 등록할 수 있어요. 파일을 올린 뒤 초안을 저장하고 공개해야 외부에 표시됩니다.','business-upload-note');
 const controls=el('div',undefined,'business-media-controls'),roleLabel=el('label','자료 종류'),role=el('select');role.name='mediaRole';
 for(const [value,label]of Object.entries(MEDIA_ROLES)){const option=el('option',label);option.value=value;role.append(option);}role.value='PRODUCT';roleLabel.append(role);
 const captionLabel=el('label','사진·자료 설명 (선택)'),caption=el('input');caption.maxLength=300;caption.placeholder='예: 제품 사용 모습';captionLabel.append(caption);controls.append(roleLabel,captionLabel);
 const fileLabel=el('label','파일 선택'),file=el('input');file.type='file';file.accept='image/jpeg,image/png,image/webp,image/gif';fileLabel.append(file);controls.append(fileLabel);
 const help=el('p','사진 10MB 이하 · 동영상 30MB 이하 · PDF 20MB 이하','business-upload-note'),feedback=el('p','','business-status');feedback.setAttribute('role','status');
 const list=el('div',undefined,'business-media-list');host.append(title,note,controls,help,feedback,list);
 function alive(){return !disposed&&isCurrent();}
 function updateControls(){role.disabled=busy||uploading;caption.disabled=busy||uploading;file.disabled=busy||uploading;}
 function revoke(assetId){const url=previews.get(assetId);if(url){URL.revokeObjectURL(url);previews.delete(assetId);}}
 function changed(){if(alive())onChange(mediaDraft(entries),previews);}
 function render(){
  if(!alive())return;list.replaceChildren();for(const item of entries){const card=el('article',undefined,'business-media-item'),url=previews.get(item.assetId);if(item.kind==='IMAGE'&&url){const img=el('img');img.src=url;img.alt=item.alt||item.name;card.append(img);}else card.append(el('strong',MEDIA_ROLES[item.role]));card.append(el('p',item.name),el('p',item.alt||'설명 없음'));
   const remove=el('button','초안에서 제외','trial-button');remove.type='button';remove.disabled=busy||uploading;remove.addEventListener('click',()=>{if(!alive()||busy||uploading)return;entries=entries.filter(v=>v.assetId!==item.assetId);revoke(item.assetId);render();changed();});card.append(remove);list.append(card);
  }
  if(!entries.length)list.append(el('p','아직 등록한 자료가 없습니다.','trial-note'));updateControls();
 }
 role.addEventListener('change',()=>{file.accept=role.value==='VIDEO'?'video/mp4,video/webm':role.value==='CATALOG'?'application/pdf':'image/jpeg,image/png,image/webp,image/gif';file.value='';});
 file.addEventListener('change',async()=>{
  const selected=file.files?.[0];if(!selected||!alive()||busy||uploading)return;const selectedRole=role.value,alt=caption.value.trim(),kind=selectedRole==='VIDEO'?'VIDEO':selectedRole==='CATALOG'?'PDF':'IMAGE';
  const candidate=entries.filter(v=>!(['LOGO','COVER'].includes(selectedRole)&&v.role===selectedRole));
  if(candidate.length>=16||candidate.filter(v=>v.kind===kind).length>=(kind==='IMAGE'?12:kind==='VIDEO'?1:3)){feedback.textContent='등록 가능한 자료 개수를 확인해 주세요.';file.value='';return;}
  uploading=true;feedback.textContent='자료를 올리고 있습니다. 완료되면 초안 저장을 눌러 주세요.';feedback.dataset.error='false';render();changed();
  try{const uploaded=await uploadEnterpriseMedia({client,enterpriseId,file:selected,role:selectedRole,alt,signal:controller.signal,onProgress:percent=>{if(alive())feedback.textContent='자료를 올리고 있습니다'+(Number.isFinite(percent)?' · '+Math.round(percent)+'%':'');}});if(!alive())return;
   const item=mediaDraft([{...uploaded,role:selectedRole,alt}])[0];for(const old of entries)if(!candidate.some(v=>v.assetId===old.assetId))revoke(old.assetId);entries=mediaDraft([...candidate,item]);previews.set(item.assetId,URL.createObjectURL(selected));caption.value='';feedback.textContent='자료를 올렸습니다. 초안을 저장하면 기업 정보에 연결됩니다.';changed();
  }catch(error){if(alive()&&error.name!=='AbortError'){feedback.textContent=businessError(error,'자료를 올리지 못했습니다. 다시 시도해 주세요.');feedback.dataset.error='true';onError(error);}}
  finally{uploading=false;if(alive()){file.value='';render();changed();}}
 });
 async function loadPreviews(){await Promise.all(entries.map(async item=>{if(previews.has(item.assetId)||pending.has(item.assetId))return;pending.add(item.assetId);try{const blob=await previewEnterpriseMedia({client,enterpriseId,assetId:item.assetId,signal:controller.signal});if(!alive()||!entries.some(v=>v.assetId===item.assetId))return;previews.set(item.assetId,URL.createObjectURL(blob));render();onPreview(previews);}catch(error){if(alive()&&error.name!=='AbortError'&&error.status===401)onError(error);}finally{pending.delete(item.assetId);}}));}
 render();if(entries.length)void loadPreviews();
 return {get value(){return mediaDraft(entries);},previews,setBusy(value){busy=Boolean(value);render();},get uploading(){return uploading;},dispose(){disposed=true;controller.abort();for(const id of previews.keys())revoke(id);host.replaceChildren();}};
}
