import { media } from './media.mjs';
import { categories, initialIds, ageExamples } from './categories.mjs';
import { restorePersonalState, restoreOrder, moveItem, moveVisibleItem, validateSite, restoreCustom, addToPersonal, prioritizeCategories, matchesDevice, verificationKind, matchesVerification, itemCategories, belongsToCategory, itemCategoryRank } from './order.mjs';
const prefsKey = 'vet-media-links-demo-preferences-v1';
const officialDefaults = media.map(item => item.id);
const categoryMap = new Map(categories.map(item=>[item.id,item]));
const labelFor = id => categoryMap.get(id)?.label || '직접 추가 · 미검증';
let selectedInterests = [], ageExample = '';
let customSites = [], defaults = [...officialDefaults], categoryOrder = categories.map(item=>item.id);
let byId = new Map(media.map(item=>[item.id,item]));
let {order,hidden} = restorePersonalState(null,officialDefaults,[],initialIds);
let storageAvailable = true, selectedCategory = 'all', selectedRegion = 'all', personalCategory = 'all', pendingDeleteId = null;
const selectedForAdd = new Set();
let currentResults = [];
const list = document.querySelector('#media-list'), status = document.querySelector('#save-status');
const dialog = document.querySelector('#reset-dialog'), hiddenDialog = document.querySelector('#hidden-dialog'), deleteDialog = document.querySelector('#delete-dialog');
try {
 const saved = JSON.parse(localStorage.getItem(prefsKey));
 categoryOrder = restoreOrder(saved?.categoryOrder,categories.map(item=>item.id));
 selectedInterests=Array.isArray(saved?.selectedInterests)?saved.selectedInterests.filter(id=>categoryMap.has(id)):[];
 ageExample=Object.hasOwn(ageExamples,saved?.ageExample)?saved.ageExample:'';
 customSites = restoreCustom(saved?.customSites,officialDefaults);
 defaults = [...officialDefaults,...customSites.map(item=>item.id)];
 byId = new Map([...media,...customSites].map(item=>[item.id,item]));
 ({order,hidden} = restorePersonalState(saved,officialDefaults,customSites.map(item=>item.id),initialIds));
} catch { storageAvailable=false; }
function setStatus(message,type=''){status.textContent=message;status.className=`save-status ${type}`;}
function save(message){try{localStorage.setItem(prefsKey,JSON.stringify({order,hidden:[...hidden],customSites,categoryOrder,selectedInterests,ageExample}));storageAvailable=true;setStatus(message,'saved');}catch{storageAvailable=false;setStatus('설정은 바뀌었지만 저장할 수 없습니다. 현재 화면에만 반영됩니다.','error');}}
function logo(item){const mark=document.createElement('span');mark.className='logo';mark.setAttribute('aria-hidden','true');mark.textContent=categoryMap.get(item.category)?.mark || 'MY';return mark;}
function label(item){const wrap=document.createElement('span');wrap.className='link-label';const name=document.createElement('span');name.textContent=item.name;const cat=document.createElement('span');cat.className='category';cat.textContent=itemCategories(item).map(labelFor).join(' · ')+(['news','association'].includes(item.category)?` · ${item.region==='kr'?'국내':'해외'}`:'');wrap.append(name,cat);return wrap;}
function linkFor(item,className){const a=document.createElement('a');a.className=className;a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label',`${item.name} ${item.category==='custom'?'직접 추가 사이트':'공식 홈페이지'}, 새 탭에서 열기`);a.append(logo(item),label(item));return a;}
function linkBlock(item,className){
 const block=document.createElement('div');block.className='link-block';block.append(linkFor(item,className));
 const deviceChoice=className==='catalog-link'?document.querySelector('#device-filter').value:'all';const shownApps=(item.apps||[]).filter(app=>deviceChoice!=='web'&&matchesDevice({apps:[app]},deviceChoice));
 if(shownApps.length){const devices=document.createElement('div');devices.className='device-links';devices.setAttribute('aria-label',`${item.name} 기기별 공식 링크`);shownApps.forEach(device=>{const a=document.createElement('a');a.className='device-link';a.href=device.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=device.label;a.title=item.app_note||'공식 기기별 안내';a.setAttribute('aria-label',`${item.name} ${device.label}, 새 탭에서 열기`);devices.append(a);});block.append(devices);}
 if(item.category!=='custom'&&item.access_status!=='failed'){
  const note=document.createElement('small');note.className='source-note';const kind=verificationKind(item);const text=kind==='readable'?'본문 확인 기록 있음':item.access_status==='unverified'?'공식 주소 확인 · 직접 접속 미확인':'공식 주소 확인 · 접속 상태 미기록';note.append(document.createTextNode(text));
  note.title=item.access_note||'공식 주소를 확인한 기록이며 개별 접속 상태는 기록되지 않았습니다.';if(item.checked_on)note.title+=' · '+item.checked_on+' 확인 (시각 미기록)';if(item.checked_at){const stamp=new Date(item.checked_at);if(!Number.isNaN(stamp.getTime()))note.title+=' · '+new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'short'}).format(stamp)+' KST';}
  if(item.evidence_url){const evidence=document.createElement('a');evidence.href=item.evidence_url;evidence.target='_blank';evidence.rel='noopener noreferrer';evidence.textContent='출처';evidence.setAttribute('aria-label',`${item.name} 공식 주소 확인 출처, 새 탭`);note.append(evidence);}block.append(note);
 }
 if(item.access_status==='failed'){const note=document.createElement('small');note.className='access-note';const stamp=new Date(item.checked_at);const time=Number.isNaN(stamp.getTime())?'확인 시각 미기록':new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(stamp)+' KST';note.textContent=`${item.access_label||'접속 확인 실패'} · ${time} · ${item.access_note||'확인 도구에서 열지 못했습니다.'}`;block.append(note);if(item.evidence_url){const evidence=document.createElement('a');evidence.className='evidence-link';evidence.href=item.evidence_url;evidence.target='_blank';evidence.rel='noopener noreferrer';evidence.textContent='공식 주소 확인 출처';block.append(evidence);}}
 if(item.category_evidence_url){const note=document.createElement('small');note.className='source-note';note.title=item.category_note||'공식 사이트의 분야별 메뉴 확인 기록';const a=document.createElement('a');a.href=item.category_evidence_url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=item.category_evidence_status==='unverified'?'분류 출처 · 본문 미확인':'분류 출처';a.setAttribute('aria-label',`${item.name} 분야 분류 출처, 새 탭`);note.append(a);block.append(note);}
 if(item.resource_links?.length){const links=document.createElement('div');links.className='device-links';for(const resource of item.resource_links){const a=document.createElement('a');a.className='device-link';a.href=resource.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=resource.label;a.title=resource.access_note||'';a.setAttribute('aria-label',`${item.name} ${resource.label}, 새 탭`);links.append(a);}block.append(links);}
 if(item.service_notice){const notice=document.createElement('small');notice.className='service-notice';notice.textContent=item.service_notice;if(item.service_notice_url){const a=document.createElement('a');a.href=item.service_notice_url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='공식 안내';notice.append(a);}block.append(notice);}
 return block;
}
function arrow(direction){return direction<0?'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 12 6-6 6 6M12 6v13"/></svg>':'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 12 6 6 6-6M12 18V5"/></svg>';}
function focusTop(){list.scrollTop=0;list.querySelector('.media-link')?.focus();}
function render(movedId){
 const allVisible=order.filter(id=>!hidden.has(id));
 const visible=allVisible.filter(id=>belongsToCategory(byId.get(id),personalCategory)), fragment=document.createDocumentFragment();
 visible.forEach((id,index)=>{
  const item=byId.get(id),row=document.createElement('li');row.className=`media-row${id===movedId?' moved':''}`;row.dataset.id=id;
  const link=linkBlock(item,'media-link'),controls=document.createElement('div');controls.className='order-controls';
  [-1,1].forEach(direction=>{const button=document.createElement('button');button.type='button';button.dataset.direction=String(direction);button.setAttribute('aria-label',`${item.name} ${direction<0?'위로':'아래로'}`);button.title=direction<0?'위로':'아래로';button.disabled=direction<0?index===0:index===visible.length-1;button.innerHTML=arrow(direction);button.addEventListener('click',()=>{const position=list.scrollTop;const excluded=new Set(order.filter(entry=>hidden.has(entry)||(!belongsToCategory(byId.get(entry),personalCategory))));order=moveVisibleItem(order,id,direction,excluded);render(id);list.scrollTop=position;save(`${item.name} 순서를 이 브라우저에 저장했습니다.`);const nextRow=[...list.children].find(el=>el.dataset.id===id);const nextButton=nextRow.querySelector(`[data-direction="${direction}"]`);(nextButton.disabled?nextRow.querySelector('.media-link'):nextButton).focus({preventScroll:true});});controls.append(button);});
  const hide=document.createElement('button');hide.type='button';hide.className='hide-button';hide.setAttribute('aria-label',`${item.name} ${item.category==='custom'?'삭제':'숨기기'}`);hide.title=item.category==='custom'?'삭제':'숨기기';hide.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m7 7 10 10M17 7 7 17"/></svg>';
  hide.addEventListener('click',()=>{if(item.category==='custom'){pendingDeleteId=id;document.querySelector('#delete-message').textContent=`${item.name}의 이름과 주소를 이 브라우저의 개인 목록에서 삭제합니다.`;deleteDialog.showModal();return;}hidden.add(id);render();save(`${item.name}: 내 목록에서 숨겼습니다.`);(list.children[Math.min(index,list.children.length-1)]?.querySelector('.media-link')||document.querySelector('#show-hidden')).focus({preventScroll:true});});controls.append(hide);row.append(link,controls);fragment.append(row);
 });
 list.replaceChildren(fragment);
 if(!visible.length){const empty=document.createElement('li');empty.className='empty-state';empty.textContent=personalCategory==='all'?'전체 목록에서 원하는 사이트를 추가해 주세요.':'이 분야에 담은 사이트가 없습니다. 전체 목록에서 추가하거나 다른 분야를 선택해 주세요.';list.append(empty);}
 document.querySelector('#personal-total').textContent=String(allVisible.length);
 document.querySelector('#personal-shown').textContent=`${visible.length}개`;
 renderCatalog();
}
function renderHidden(){const target=document.querySelector('#hidden-list');target.replaceChildren();const ids=order.filter(id=>hidden.has(id));if(!ids.length){const empty=document.createElement('li');empty.className='empty-state';empty.textContent='숨긴 사이트가 없습니다.';target.append(empty);}ids.forEach(id=>{const item=byId.get(id),row=document.createElement('li'),name=document.createElement('span'),button=document.createElement('button');name.textContent=item.name;button.type='button';button.textContent='다시 표시';button.setAttribute('aria-label',`${item.name} 다시 표시`);button.addEventListener('click',()=>{hidden.delete(id);render(id);renderHidden();save(`${item.name}: 다시 표시하고 저장했습니다.`);(target.querySelector('button')||document.querySelector('#close-hidden')).focus();});row.append(name,button);target.append(row);});}
function updateSelection(){const total=selectedForAdd.size;const button=document.querySelector('#add-selected');button.textContent=`선택한 ${total}개 담기`;button.disabled=total===0;document.querySelector('#clear-selection').disabled=total===0;const eligible=currentResults.filter(item=>hidden.has(item.id));const selected=eligible.filter(item=>selectedForAdd.has(item.id)).length;const all=document.querySelector('#select-results');all.disabled=eligible.length===0;all.checked=eligible.length>0&&selected===eligible.length;all.indeterminate=selected>0&&selected<eligible.length;}
function updateCategoryControls(){
 const strip=document.querySelector('#category-filters');
 document.querySelector('#categories-left').disabled=strip.scrollLeft<=2;
 document.querySelector('#categories-right').disabled=strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-2;
 const index=categoryOrder.indexOf(selectedCategory);
 document.querySelector('#category-edit-label').textContent=index<0?'이동할 분야를 먼저 선택하세요.':`선택한 분야: ${labelFor(selectedCategory)}`;
 document.querySelector('#category-move-left').disabled=index<=0;
 document.querySelector('#category-move-right').disabled=index<0||index===categoryOrder.length-1;
}
function renderFilters(){
 const target=document.querySelector('#category-filters');target.replaceChildren();
 [{id:'all',label:'전체 보기'},...categoryOrder.map(id=>categoryMap.get(id))].forEach(category=>{
  const button=document.createElement('button');button.type='button';button.textContent=category.label;button.setAttribute('aria-label',category.label);const count=document.createElement('span');count.className='category-count';count.textContent=String(category.id==='all'?media.length:media.filter(item=>belongsToCategory(item,category.id)).length);count.setAttribute('aria-hidden','true');button.append(count);button.dataset.category=category.id;button.setAttribute('aria-pressed',String(selectedCategory===category.id));
  button.addEventListener('click',()=>showCategory(category.id));target.append(button);
 });
 const regional=['news','association'].includes(selectedCategory);document.querySelector('#region-filters').hidden=!regional;document.querySelectorAll('[data-region]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.region===selectedRegion)));
 updateCategoryControls();
}

function showCategory(id){
 selectedCategory=id;selectedRegion='all';document.querySelector('#catalog-search').value='';document.querySelector('#device-filter').value='all';document.querySelector('#verification-filter').value='all';renderFilters();renderCatalog();
 const target=document.querySelector('#results-heading');target.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});document.querySelector('#results-title').focus({preventScroll:true});
}
function appendCatalogItem(results,item){
 const row=document.createElement('li'),check=document.createElement('input'),checkLabel=document.createElement('label'),link=linkBlock(item,'catalog-link'),button=document.createElement('button');
 checkLabel.className='check-hit';checkLabel.append(check);check.type='checkbox';check.className='site-select';check.checked=selectedForAdd.has(item.id);check.disabled=!hidden.has(item.id);check.setAttribute('aria-label',`${item.name} 선택`);
 check.addEventListener('change',()=>{check.checked?selectedForAdd.add(item.id):selectedForAdd.delete(item.id);row.classList.toggle('checked',check.checked);updateSelection();});row.classList.toggle('checked',check.checked);
 button.type='button';button.textContent=hidden.has(item.id)?'＋ 추가':'추가됨';button.disabled=!hidden.has(item.id);button.setAttribute('aria-label',`${item.name} ${hidden.has(item.id)?'내 목록에 추가':'추가됨'}`);
 button.addEventListener('click',()=>{({order,hidden}=addToPersonal(order,hidden,[item.id]));personalCategory='all';document.querySelector('#personal-category').value='all';render(item.id);save(`${item.name}: 내 목록 맨 위에 추가했습니다.`);focusTop();});row.append(checkLabel,link,button);results.append(row);
}
function renderCatalog(){
 const query=document.querySelector('#catalog-search').value.trim().toLocaleLowerCase(),results=document.querySelector('#catalog-results'),issues=document.querySelector('#access-issue-results');results.replaceChildren();issues.replaceChildren();
 const regional=['news','association'].includes(selectedCategory),device=document.querySelector('#device-filter').value;
 const found=media.filter(item=>belongsToCategory(item,selectedCategory)&&(!regional||selectedRegion==='all'||item.region===selectedRegion)&&matchesDevice(item,device)&&matchesVerification(item,document.querySelector('#verification-filter').value)&&`${item.name} ${(item.aliases||[]).join(' ')} ${(item.tags||[]).join(' ')} ${itemCategories(item).map(labelFor).join(' ')} ${item.region==='kr'?'국내 한국':'해외'} ${item.url}`.toLocaleLowerCase().includes(query)).sort((a,b)=>itemCategoryRank(a,categoryOrder)-itemCategoryRank(b,categoryOrder));
 currentResults=found;
 selectedForAdd.forEach(id=>{if(!hidden.has(id))selectedForAdd.delete(id);});
 document.querySelector('#results-title').textContent=selectedCategory==='all'?'전체 사이트':labelFor(selectedCategory)+(regional&&selectedRegion!=='all'?` · ${selectedRegion==='kr'?'국내':'해외'}`:'');document.querySelector('#results-count').textContent=`${found.length}개 사이트`;
 const ready=found.filter(item=>item.access_status!=='failed'),failed=found.filter(item=>item.access_status==='failed');
 if(!ready.length){const empty=document.createElement('li');empty.className='empty-state';empty.textContent=failed.length?'해당 주소는 아래 접속 확인 필요 목록에 있습니다.':'일치하는 사이트가 없습니다. 검색어·분야·기기를 바꾸거나 직접 추가해 주세요.';results.append(empty);}
 ready.forEach(item=>appendCatalogItem(results,item));failed.forEach(item=>appendCatalogItem(issues,item));document.querySelector('#access-issues').hidden=failed.length===0;document.querySelector('#access-issue-count').textContent=`${failed.length}곳`;
 updateSelection();
}
document.querySelectorAll('[data-region]').forEach(button=>button.addEventListener('click',()=>{selectedRegion=button.dataset.region;document.querySelectorAll('[data-region]').forEach(entry=>entry.setAttribute('aria-pressed',String(entry===button)));renderCatalog();}));
document.querySelector('#reset').addEventListener('click',()=>dialog.showModal());document.querySelector('#cancel-reset').addEventListener('click',()=>dialog.close());document.querySelector('#confirm-reset').addEventListener('click',()=>{order=[...defaults];render();save('기본 순서로 되돌리고 이 브라우저에 저장했습니다.');dialog.close();document.querySelector('#reset').focus();});
document.querySelector('#show-hidden').addEventListener('click',()=>{renderHidden();hiddenDialog.showModal();});document.querySelector('#close-hidden').addEventListener('click',()=>hiddenDialog.close());
document.querySelector('#open-catalog').addEventListener('click',()=>{selectedCategory='all';selectedRegion='all';document.querySelector('#catalog-search').value='';renderFilters();renderCatalog();document.querySelector('#catalog-panel').scrollIntoView({block:'start'});document.querySelector('#catalog-search').focus({preventScroll:true});});
document.querySelector('#open-custom').addEventListener('click',()=>{document.querySelector('#custom-section').open=true;document.querySelector('#custom-name').focus();});
document.querySelector('#catalog-search').addEventListener('input',renderCatalog);
document.querySelector('#custom-form').addEventListener('submit',event=>{
 event.preventDefault();const error=document.querySelector('#custom-error');const valid=validateSite(document.querySelector('#custom-name').value,document.querySelector('#custom-url').value);const fail=message=>{error.textContent=message;error.hidden=false;};if(valid.error){fail(valid.error);return;}
 const duplicate=[...byId.values()].find(item=>item.url===valid.url);if(duplicate){if(hidden.has(duplicate.id)){hidden.delete(duplicate.id);order=[duplicate.id,...order.filter(id=>id!==duplicate.id)];personalCategory='all';document.querySelector('#personal-category').value='all';render(duplicate.id);save(`${duplicate.name}: 내 목록에 다시 표시했습니다.`);event.currentTarget.reset();error.hidden=true;focusTop();}else fail(`같은 주소의 ‘${duplicate.name}’이(가) 이미 내 목록에 있습니다.`);return;}
 if(customSites.length>=200){fail('직접 추가는 이 시연에서 200개까지 가능합니다. 기존 항목을 삭제한 후 추가해 주세요.');return;}
 const item={id:`custom-${crypto.randomUUID()}`,name:valid.name,url:valid.url,category:'custom',region:'world'};customSites.push(item);defaults=[...officialDefaults,...customSites.map(entry=>entry.id)];byId.set(item.id,item);order.unshift(item.id);personalCategory='all';document.querySelector('#personal-category').value='all';render(item.id);save(`${item.name}: 내 목록에 추가하고 이 브라우저에 저장했습니다.`);event.currentTarget.reset();error.hidden=true;focusTop();
});
document.querySelector('#cancel-delete').addEventListener('click',()=>{pendingDeleteId=null;deleteDialog.close();});document.querySelector('#confirm-delete').addEventListener('click',()=>{const item=byId.get(pendingDeleteId);if(item?.category==='custom'){customSites=customSites.filter(entry=>entry.id!==item.id);defaults=[...officialDefaults,...customSites.map(entry=>entry.id)];order=order.filter(id=>id!==item.id);hidden.delete(item.id);byId.delete(item.id);render();save(`${item.name}: 이 브라우저의 개인 목록에서 삭제했습니다.`);}pendingDeleteId=null;deleteDialog.close();document.querySelector('#open-custom').focus();});
const personalSelect=document.querySelector('#personal-category');
function renderPersonalOptions(){personalSelect.replaceChildren();[{id:'all',label:'전체 분야'},...categoryOrder.map(id=>categoryMap.get(id)),{id:'custom',label:'직접 추가'}].forEach(category=>{const option=document.createElement('option');option.value=category.id;option.textContent=category.label;personalSelect.append(option);});personalSelect.value=personalCategory;}
renderPersonalOptions();
personalSelect.addEventListener('change',()=>{personalCategory=personalSelect.value;render();list.scrollTop=0;});
document.querySelector('#select-results').addEventListener('change',event=>{currentResults.filter(item=>hidden.has(item.id)).forEach(item=>{event.target.checked?selectedForAdd.add(item.id):selectedForAdd.delete(item.id);});renderCatalog();});
document.querySelector('#clear-selection').addEventListener('click',()=>{selectedForAdd.clear();renderCatalog();});
document.querySelector('#add-selected').addEventListener('click',()=>{const ids=[...selectedForAdd];if(!ids.length)return;({order,hidden}=addToPersonal(order,hidden,ids));selectedForAdd.clear();personalCategory='all';personalSelect.value='all';render(ids[0]);save(`${ids.length}개 사이트를 내 목록 맨 위에 담고 이 브라우저에 저장했습니다.`);focusTop();});
const categoryStrip=document.querySelector('#category-filters');
categoryStrip.addEventListener('scroll',updateCategoryControls,{passive:true});
window.addEventListener('resize',updateCategoryControls);
[-1,1].forEach(direction=>document.querySelector(direction<0?'#categories-left':'#categories-right').addEventListener('click',()=>{const distance=Math.max(180,categoryStrip.clientWidth*.75);categoryStrip.scrollBy({left:direction*distance,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}));
document.querySelector('#edit-categories').addEventListener('click',event=>{const panel=document.querySelector('#category-order-controls');panel.hidden=!panel.hidden;event.currentTarget.setAttribute('aria-expanded',String(!panel.hidden));event.currentTarget.textContent=panel.hidden?'순서 편집':'편집 닫기';updateCategoryControls();});
[-1,1].forEach(direction=>document.querySelector(direction<0?'#category-move-left':'#category-move-right').addEventListener('click',()=>{if(selectedCategory==='all')return;categoryOrder=moveItem(categoryOrder,selectedCategory,direction);renderPersonalOptions();renderFilters();renderCatalog();categoryStrip.querySelector(`[data-category="${selectedCategory}"]`)?.scrollIntoView({block:'nearest',inline:'nearest'});save(`${labelFor(selectedCategory)} 카테고리 순서를 이 브라우저에 저장했습니다.`);updateCategoryControls();}));
document.querySelector('#categories-reset').addEventListener('click',()=>{categoryOrder=categories.map(item=>item.id);renderPersonalOptions();renderFilters();renderCatalog();categoryStrip.scrollLeft=0;save('카테고리를 기본 순서로 되돌렸습니다. 내 사이트 순서는 그대로입니다.');updateCategoryControls();});
function renderInterests(){
 const container=document.querySelector('#interest-options');container.replaceChildren();
 categories.forEach(category=>{const row=document.createElement('div'),input=document.createElement('input'),view=document.createElement('button');row.className='interest-option';input.type='checkbox';input.value=category.id;input.checked=selectedInterests.includes(category.id);input.setAttribute('aria-label',`${category.label} 관심 분야`);
 input.addEventListener('change',()=>{selectedInterests=[...document.querySelectorAll('#interest-options input:checked')].map(entry=>entry.value);ageExample=document.querySelector('#age-example').value;save(input.checked?`${category.label} 관심 분야를 저장하고 해당 목록을 표시했습니다.`:`${category.label} 관심 분야 선택을 해제했습니다.`);showCategory(category.id);});
 view.type='button';view.textContent=category.label+' ↗';view.setAttribute('aria-label',`${category.label} 목록 보기`);view.addEventListener('click',()=>showCategory(category.id));row.append(input,view);container.append(row);});document.querySelector('#age-example').value=ageExample;
}
function applyInterests(ids,message){selectedInterests=ids;categoryOrder=prioritizeCategories(categoryOrder,ids);renderPersonalOptions();renderFilters();renderCatalog();renderInterests();save(message);document.querySelector('#interest-status').textContent=message;categoryStrip.scrollLeft=0;updateCategoryControls();}
document.querySelector('#prioritize-interests').addEventListener('click',()=>{const ids=[...document.querySelectorAll('#interest-options input:checked')].map(input=>input.value);if(!ids.length){document.querySelector('#interest-status').textContent='앞으로 놓을 분야를 하나 이상 선택해 주세요.';return;}ageExample=document.querySelector('#age-example').value;applyInterests(ids,'선택한 관심 분야를 앞으로 모아 이 브라우저에 저장했습니다.');});
document.querySelector('#veterinary-first').addEventListener('click',()=>{ageExample='';applyInterests(['news','association','research','livestock'],'수의 뉴스·협회·학술·농축산 분야를 앞으로 모았습니다. 내 사이트 순서는 그대로입니다.');});
document.querySelector('#clear-interests').addEventListener('click',()=>{selectedInterests=[];ageExample='';renderInterests();save('관심 분야 선택을 비웠습니다. 현재 카테고리 순서는 유지합니다.');document.querySelector('#interest-status').textContent='선택을 비웠습니다. 순서는 유지합니다.';});
document.querySelector('#load-age-example').addEventListener('click',()=>{const choice=document.querySelector('#age-example').value;if(!ageExamples[choice]){document.querySelector('#interest-status').textContent='연령대 예시를 선택하거나 원하는 분야를 직접 체크해 주세요.';return;}selectedInterests=[...ageExamples[choice]];ageExample=choice;renderInterests();document.querySelector('#interest-status').textContent='탐색 예시를 불러왔습니다. 분야를 자유롭게 바꾼 뒤 선택 분야 앞으로를 누르세요.';});
document.querySelector('#device-filter').addEventListener('change',renderCatalog);
document.querySelector('#verification-filter').addEventListener('change',renderCatalog);
document.querySelector('#choose-another-interest').addEventListener('click',()=>{const panel=document.querySelector('.interest-panel');panel.open=true;panel.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});panel.querySelector('summary').focus({preventScroll:true});});
const verificationCounts=media.reduce((result,item)=>{result[verificationKind(item)]++;return result;},{readable:0,unverified:0,failed:0});
document.querySelector('#verification-summary').textContent=`확인 기록: 본문 ${verificationCounts.readable}곳 · 직접 접속 미확인/미기록 ${verificationCounts.unverified}곳 · 확인 제한 ${verificationCounts.failed}곳. 기기별 앱 링크는 확인된 것만 표시합니다.`;
renderInterests();
document.querySelector('#catalog-total').textContent=String(media.length);document.querySelector('#category-total').textContent=String(categories.length);renderFilters();render();if(!storageAvailable)setStatus('브라우저 저장 공간을 읽을 수 없습니다. 설정을 바꾸면 저장 가능 여부를 확인합니다.','error');

for (const shortcut of document.querySelectorAll('[data-directory-quick]')) {
 const category = shortcut.dataset.directoryQuick;
 shortcut.querySelector('span').textContent = String(media.filter(item => belongsToCategory(item, category)).length);
 shortcut.addEventListener('click', () => showCategory(category));
}
