import {mountCompactEditorForm} from './compact-editor-form.mjs?v=20261202-editor-parity';
import {mountApprovedHomepage} from './runtime/approved-homepage.mjs?v=20261128-owner-reading-parity';
import {mountOwnerAddressSearch} from './address-search.mjs';
import{basicEditor,photosEditor,careEditor,newsEditor,ownerDashboard}from'./original-editor-layout.mjs?v=20261128-owner-unified-editor';
export const GROUPS=Object.freeze({basic:['name','phone','address','hours','website'],photos:['introduction'],care:['careAreas'],news:['notice']});
export function attachOwnerTabs(panel,frame,{loadAddressRows,initialTab='dashboard'}={}){
 const form=panel.querySelector('form'),fieldset=form?.querySelector('fieldset');
 if(!form||!fieldset)throw Error('R3_CONTROLLER_FORM_REQUIRED');
 if(initialTab==='edit')return mountCompactEditorForm(panel,form,fieldset);
 const doc=panel.ownerDocument,labels=[...fieldset.querySelectorAll('label')],controls=new Map(labels.map(label=>{const input=label.querySelector('[name]');return[input.name,{input,label}]}));
 const groups={basic:'기본 정보',photos:'사진·소개',care:'진료 분야',news:'병원 안내'};
 const value=k=>controls.get(k)?.input.value||'';
 const c={name:value('name'),phone:value('phone'),address:value('address'),hours:value('hours'),introduction:value('introduction'),notice:value('notice'),careAreas:value('careAreas').split('\n').filter(Boolean),staff:[],facilities:[],news:[],photos:{gallery:[]},headline:'',tagline:'',heroCopy:'',visitNote:''};
 fieldset.style.cssText='display:block;border:0;padding:0;margin:0;min-width:0;width:100%';const pages=new Map();
 for(const [tab,render]of Object.entries({basic:basicEditor,photos:photosEditor,care:careEditor,news:newsEditor})){
  const page=doc.createElement('details');page.dataset.editorPage=tab;page.innerHTML=render(c);pages.set(tab,page);
  const summary=doc.createElement('summary');summary.textContent=groups[tab];page.prepend(summary);page.open=tab==='basic';
  for(const placeholder of page.querySelectorAll('[data-field]')){
   const item=controls.get(placeholder.dataset.field);
   if(item){item.input.id=placeholder.id;item.input.className=placeholder.className;placeholder.replaceWith(item.input);const wrapper=item.input.closest('label');wrapper?.setAttribute('for',item.input.id||'');}
  }
  // Extensions without a server contract remain visually present but unmistakably unavailable.
  for(const input of page.querySelectorAll('input:not([name]),textarea:not([name]),select:not([name]),button')){input.disabled=true;input.setAttribute('aria-disabled','true');}
  fieldset.append(page);
 }
 const editHeading=doc.createElement('section');editHeading.className='owner-panel owner-unified-heading';
 editHeading.innerHTML='<h2>홈페이지 편집</h2><p class="panel-intro">바꿀 부분만 수정하세요. 이름·주소부터 사진과 안내까지 한 화면에 있습니다.</p>';
 const shortcuts=doc.createElement('nav');shortcuts.className='owner-section-shortcuts';shortcuts.setAttribute('aria-label','편집 항목 바로가기');
 for(const [group,name]of [['basic','기본 정보'],['photos','사진·소개'],['care','진료 분야'],['news','병원 안내']]){
  const target=pages.get(group),b=doc.createElement('button');b.type='button';b.textContent=name;b.className='text-button';
  b.onclick=()=>{target.open=true;target.querySelector('summary')?.focus({preventScroll:true});};
  b.addEventListener('click',()=>target.scrollIntoView?.({block:'start'}));
  target.querySelector('h2')?.setAttribute('tabindex','-1');shortcuts.append(b);
 }
 const peek=doc.createElement('button');peek.type='button';peek.className='text-button';peek.dataset.action='draft-preview';peek.textContent='현재 입력 미리보기';
 shortcuts.append(peek);editHeading.append(shortcuts);fieldset.before(editHeading);
 form.classList.add('owner-unified-editor');
 const photoHost=panel.querySelector('[data-homepage-photos]'),photoSlot=pages.get('photos').querySelector('[data-homepage-photo-slot]');
 if(photoHost&&!photoHost.hidden)photoSlot.replaceWith(photoHost);
 else{photoSlot.className='owner-note';photoSlot.textContent='동물병원 사진 등록과 공개는 원장님이 관리합니다. 승인된 소개 편집 권한은 그대로 이용할 수 있습니다.';}
 // Existing website field is not in R3's basic template. Preserve its actual input and label.
 pages.get('basic').querySelector('.editor-form').append(controls.get('website').label);
 for(const {label}of controls.values())if(label.parentElement===fieldset)label.remove();
 const addressSearch=mountOwnerAddressSearch({form,fieldset,address:controls.get('address').input,name:controls.get('name').input,...(loadAddressRows?{loadRows:loadAddressRows}:{})});
 const dashboard=doc.createElement('div');dashboard.innerHTML=ownerDashboard(c);panel.insertBefore(dashboard,form);
 const heading=panel.querySelector('[data-editor-title]'),publication=panel.querySelector('[data-publication]');
 const landing=doc.createElement('section');landing.className='owner-ready-grid';
 landing.innerHTML='<div class="owner-panel owner-first-look"><h2>우리 병원 홈페이지</h2><p>공개 전에 완성된 화면을 먼저 확인하세요.</p><div class="owner-first-preview" hidden inert aria-hidden="true"></div><div class="owner-section-shortcuts"><button type="button" class="text-button" data-action="draft-preview">전체 홈페이지 미리보기</button><button type="button" class="text-button" data-owner-tab="edit">홈페이지 편집</button></div></div><div class="owner-panel owner-first-care"><h2>24시 보호자 건강관리실</h2><p>보호자가 홈페이지에서 등록하고 병원과 대화하는 공간입니다.</p><ol><li>홈페이지에서 건강관리실 열기</li><li>보호자와 반려동물 정보 등록</li><li>병원과 1:1 대화하기</li></ol><p>공개한 뒤 등록이 열리면 실제 링크를 복사해 보낼 수 있어요.</p></div>';
 dashboard.prepend(landing);
 const firstPreview=landing.querySelector('.owner-first-preview');
 let firstView=null,lastPreview='';
 const syncFirstPreview=()=>{
  if(selected!=='dashboard'||form.hidden||!value('name').trim())return;
  const data=Object.fromEntries(['name','phone','address','hours','introduction','notice'].map(key=>[key,value(key)]));
  data.careAreas=value('careAreas').split('\n').map(x=>x.trim()).filter(Boolean);
  const serialized=JSON.stringify(data);if(serialized===lastPreview)return;
  try{firstView?.clear();firstView=mountApprovedHomepage(firstPreview,data,{mode:'draft',showPublicationPreview:true});lastPreview=serialized;firstPreview.hidden=false;}catch{}
 };

 let selected='dashboard';
 const choose=(tab,{jump=true}={})=>{
  const group=pages.has(tab)?tab:null,next=group?'edit':tab;
  selected=next;dashboard.hidden=next!=='dashboard';
  for(const page of pages.values())page.hidden=next!=='edit';
  form.style.display=next==='edit'?'':'none';
  if(publication){if(next==='dashboard')landing.after(publication);else panel.append(publication);publication.style.display=next==='publication'||next==='dashboard'||next==='edit'?'':'none';}
  if(heading)heading.hidden=true;
  frame.querySelectorAll('[data-owner-tab]').forEach(b=>b.setAttribute('aria-current',b.dataset.ownerTab===next?'page':'false'));
  if(group){pages.get(group).open=true;if(jump)pages.get(group).scrollIntoView?.({block:'start'});}
  syncFirstPreview();
 };
 const click=e=>{
  if(e.target.closest('[data-action="draft-preview"]')){const preview=panel.querySelector('[data-current-site-preview]');if(preview&&!preview.hidden){preview.open=true;preview.scrollIntoView?.({block:'start'});}}
  const b=e.target.closest('[data-owner-tab]');if(b&&!b.disabled)choose(b.dataset.ownerTab);
 };
 frame.addEventListener('click',click);
 const invalid=e=>{const tab=Object.entries(GROUPS).find(([,keys])=>keys.includes(e.target.name))?.[0];if(tab){if(selected!=='edit')choose('edit',{jump:false});pages.get(tab).open=true;}};form.addEventListener('invalid',invalid,true);
 const syncMini=()=>{for(const n of panel.querySelectorAll('[data-mini]')){const key=n.dataset.mini==='headline'?'name':n.dataset.mini;const text=value(key);if(n.textContent!==text)n.textContent=text;}syncFirstPreview();};form.addEventListener('input',syncMini);syncMini();
 choose('dashboard');
 const previewObserver=new doc.defaultView.MutationObserver(syncFirstPreview);previewObserver.observe(form,{attributes:true,attributeFilter:['hidden']});
 return{choose,get selected(){return selected;},dispose(){previewObserver.disconnect();firstView?.clear();addressSearch.dispose();form.removeEventListener('input',syncMini);frame.removeEventListener('click',click);form.removeEventListener('invalid',invalid,true);}};
}
