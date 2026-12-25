import {OPERATING_ORIGIN} from '../config.mjs';
export const namedHref=(slug,health=false)=>(health?'/수의사/건강관리실/':'/수의사/')+'?이름='+encodeURIComponent(slug);

async function open(){
 const $=id=>document.getElementById(id),slug=new URL(location.href).searchParams.get('이름');
 const note=$('publicStatus'),panel=$('publicProfile'),template=$('publicTemplate');
 if(!slug){note.textContent='수의사가 공유해 준 홈페이지 주소로 들어와 주세요.';return;}
 try{
  const res=await fetch(OPERATING_ORIGIN+'/functions/v1/doctorpet-vet-public-home?name='+encodeURIComponent(slug),{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(14000)});
  const x=await res.json();
  if(!res.ok||typeof x.name!=='string'){note.textContent=x.error||'공개된 주소를 확인해 주세요.';return;}
  document.title=x.name+(template?' 홈페이지':' 24시 건강관리실')+' | 닥터펫';
  if(template){
   const root=$('profileHost').attachShadow({mode:'open'});root.append(template.content.cloneNode(true));
   for(const n of root.querySelectorAll('[data-person]'))n.textContent=x.name;
   root.querySelector('[data-intro]').textContent=x.intro||'보호자와 함께 반려동물의 건강한 일상을 이어갑니다.';
   const areas=(x.areas||'').split(',').map(v=>v.trim()).filter(Boolean);
   for(const v of areas){const card=document.createElement('div'),h=document.createElement('h3');card.className='care-card';h.textContent=v;card.append(h);root.querySelector('[data-areas]').append(card);}
   root.querySelector('[data-areas-section]').hidden=!areas.length;root.querySelector('[data-interest-link]').hidden=!areas.length;
   root.querySelector('[data-post-section]').hidden=!x.postTitle||!x.post;
   root.querySelector('[data-post-title]').textContent=x.postTitle;root.querySelector('[data-post]').textContent=x.post;
   $('publicCare').href=namedHref(slug,true);root.querySelector('[data-care-link]').href=namedHref(slug,true);
   root.addEventListener('click',e=>{const a=e.target.closest?.('a[href^="#"]');const dest=a&&root.getElementById(a.hash.slice(1));if(dest){e.preventDefault();dest.scrollIntoView({block:'start'});}});
  }else{
   $('careName').textContent=x.name;$('publicHome').href=namedHref(slug);
   const {mountPersonalGuardian}=await import('./individual-care.mjs?v=1');
   mountPersonalGuardian($('personalInbox'),slug);
  }
  note.hidden=true;panel.hidden=false;
 }catch{note.textContent='페이지 연결을 확인하지 못했어요. 잠시 뒤 다시 열어 주세요.';}
}
if(typeof document!=='undefined'&&document.getElementById('publicStatus'))void open();
