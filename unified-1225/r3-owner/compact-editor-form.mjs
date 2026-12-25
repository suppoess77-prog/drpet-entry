import {CARE_CHOICES} from '../clinic-share/pilot-runtime/clinic-care-choices.mjs?v=20261202';
import {mountNoticeEditor} from './notice-editor.mjs?v=20261202-editor-parity';
const groups=[
 ['병원 기본 정보',[['name','병원 이름'],['phone','대표 전화'],['address','주소'],['hours','진료시간'],['introduction','우리 병원을 소개합니다']]] ,
 ['우리 동물병원의 진료 분야',[['careAreas','제공하는 진료를 선택해 주세요']]],
 ['병원 공지사항',[['notice','병원 공지사항']]],
];
export {CARE_CHOICES};
export const careLines=value=>[...new Set(value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean))];
function mountCareChoices(doc,form,label,input,headingId){
 const group=doc.createElement('div');group.className='dp25-care-choice-group';group.setAttribute('role','group');group.setAttribute('aria-labelledby',headingId);
 label.replaceWith(group);group.append(input);input.hidden=true;
 const list=doc.createElement('div');list.className='dp25-care-options';
 group.append(list);
 const draw=()=>{
  const current=careLines(input.value),options=[...new Set([...CARE_CHOICES,...current])];list.replaceChildren();
  for(const name of options){
   const item=doc.createElement('label'),box=doc.createElement('input'),text=doc.createElement('span');
   box.type='checkbox';box.checked=current.includes(name);box.disabled=!box.checked&&current.length>=40;text.textContent=name;
   box.addEventListener('change',()=>{
    const existing=careLines(input.value);
    if(box.checked&&!existing.includes(name)&&existing.length<40)existing.push(name);
    if(!box.checked&&existing.includes(name))existing.splice(existing.indexOf(name),1);
    input.value=existing.join('\n');input.dispatchEvent(new doc.defaultView.Event('input',{bubbles:true}));draw();
    [...list.querySelectorAll('input')][options.indexOf(name)]?.focus({preventScroll:true});
   });
   item.append(box,text);list.append(item);
  }
 };
 form.addEventListener('dp25-draft-loaded',draw);draw();return()=>form.removeEventListener('dp25-draft-loaded',draw);
}
export function mountCompactEditorForm(panel,form,fieldset){
 const doc=panel.ownerDocument;
 const labels=new Map([...fieldset.querySelectorAll('label')].map(label=>[label.querySelector('[name]').name,label]));
 form.classList.add('dp25-editor-form');
 const legend=fieldset.querySelector('legend');if(legend)legend.hidden=true;
 let disposeCare=()=>{},disposeNotice=()=>{};
 // Preserve the saved field in the existing server payload without showing an unusable editor control.
 const websiteLabel=labels.get('website'),website=websiteLabel.querySelector('[name]');
 website.type='hidden';websiteLabel.replaceWith(website);
 const resize=()=>{
  for(const el of fieldset.querySelectorAll('textarea')){if(!el.clientWidth)continue;el.style.height='auto';el.style.height=Math.max(48,el.scrollHeight+2)+'px';}
 };
 for(const [i,[title,fields]] of groups.entries()){
  const section=doc.createElement('section');section.className='dp25-editor-fields';
  const heading=doc.createElement('h2');heading.id='dp25-editor-section-'+i;heading.textContent=title;
  const content=doc.createElement('div');content.className='dp25-editor-grid';
  section.setAttribute('aria-labelledby',heading.id);
  for(const [key,name] of fields){
   const label=labels.get(key),input=label.querySelector('[name]'),span=doc.createElement('span');
   span.textContent=name;input.id='dp25-field-'+key;label.htmlFor=input.id;label.replaceChildren(span,input);
   label.classList.toggle('wide',!['name','phone'].includes(key));if(input.tagName==='TEXTAREA')input.rows=2;
   content.append(label);if(key==='notice')disposeNotice=mountNoticeEditor(doc,form,label,input);if(key==='careAreas')disposeCare=mountCareChoices(doc,form,label,input,heading.id);
  }
  section.append(heading,content);fieldset.append(section);
 }
 const photos=panel.querySelector('[data-homepage-photos]');if(photos&&!photos.hidden)fieldset.append(photos);
 const preview=panel.querySelector('[data-current-site-preview]');if(preview)panel.append(preview);
 const listener=()=>resize();form.addEventListener('input',listener);form.addEventListener('reset',listener);
 const observer=new doc.defaultView.MutationObserver(listener);observer.observe(form,{attributes:true,attributeFilter:['hidden']});
 resize();return{dispose(){disposeCare();disposeNotice();observer.disconnect();form.removeEventListener('input',listener);form.removeEventListener('reset',listener);}};
}
