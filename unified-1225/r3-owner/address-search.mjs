import {createStoredHospitalSearch} from './reused-signup/hospital-search-connection.mjs';
export async function loadHospitalRows(fetchImpl=fetch){
 const pages=await Promise.all(Array.from({length:11},async(_,i)=>{
  const response=await fetchImpl('/unified-1225/clinic-home-national-drafts/data/page-'+String(i+1).padStart(2,'0')+'.json',{cache:'no-store',credentials:'same-origin',redirect:'error'});
  if(!response.ok)throw Error('SOURCE_UNAVAILABLE');return response.json();
 }));
 if(pages.some(page=>!Array.isArray(page)))throw Error('SOURCE_INVALID');return pages.flat();
}
// Directory lookup is an address suggestion, never an ownership/room/clinic change.
export function mountOwnerAddressSearch({form,fieldset,address,name,loadRows=loadHospitalRows}){
 const doc=form.ownerDocument,box=doc.createElement('section');box.className='owner-address-search';box.setAttribute('aria-label','병원 주소 검색');
 box.innerHTML='<div class="address-search-head"><strong>병원 주소 검색</strong><span>병원명과 지역으로 주소를 찾아보세요.</span></div><div class="address-search-fields"><label>병원명<input type="search" data-address-query placeholder="예: 25시동물병원" maxlength="100"></label><label>지역 (선택)<input type="search" data-address-region placeholder="예: 대구 북구" maxlength="100"></label><button type="button" data-address-search>주소 검색</button></div><p data-address-status role="status" aria-live="polite">검색 결과의 주소만 입력됩니다. 병원 연결과 공개 내용은 바뀌지 않습니다.</p><div data-address-results class="address-search-results"></div>';
 const query=box.querySelector('[data-address-query]'),region=box.querySelector('[data-address-region]'),button=box.querySelector('button'),status=box.querySelector('[data-address-status]'),list=box.querySelector('[data-address-results]');query.value=name.value;
 address.closest('label').insertAdjacentElement('afterend',box);
 const search=createStoredHospitalSearch({loadRows});let alive=true,generation=0,busy=false;
 const allowed=()=>alive&&form.isConnected&&!fieldset.disabled&&!address.disabled;
 const invalidate=()=>{generation++;list.replaceChildren();};
 const run=async()=>{
  if(!allowed()||busy)return;if(!query.value.trim()){status.textContent='병원명을 먼저 입력해 주세요.';query.focus();return;}
  invalidate();const ticket=generation;busy=true;button.disabled=true;status.textContent='병원 주소를 찾고 있습니다.';
  try{const result=await search.search(query.value,region.value);if(!allowed()||ticket!==generation)return;
   status.textContent=result.status==='unavailable'?'주소 자료를 불러오지 못했습니다. 기존 주소는 유지됩니다. 직접 입력하거나 다시 검색해 주세요.':result.rows.length?'주소를 확인한 뒤 선택해 주세요. 선택 후 변경 내용 저장을 눌러야 저장됩니다.':'일치하는 병원이 없습니다. 병원명·지역을 바꾸거나 주소를 직접 입력해 주세요.';
   for(const row of result.rows){const choice=doc.createElement('button');choice.type='button';choice.textContent=row.name+' · '+row.address;choice.addEventListener('click',()=>{
    if(!allowed()||ticket!==generation)return;try{const chosen=search.select(row.sourceRecordId);address.value=chosen.address;address.dispatchEvent(new doc.defaultView.Event('input',{bubbles:true}));invalidate();status.textContent='주소를 입력했습니다. 확인 후 변경 내용 저장을 눌러 주세요.';address.focus();}catch{status.textContent='주소를 확인할 수 없습니다. 직접 입력해 주세요.';}
   });list.append(choice);}
  }finally{busy=false;if(alive)button.disabled=false;}
 };
 const click=()=>void run();const enter=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();if(!e.isComposing&&!e.repeat)void run();}};
 query.addEventListener('input',invalidate);region.addEventListener('input',invalidate);query.addEventListener('keydown',enter);region.addEventListener('keydown',enter);button.addEventListener('click',click);
 return{dispose(){alive=false;invalidate();button.removeEventListener('click',click);query.removeEventListener('input',invalidate);region.removeEventListener('input',invalidate);query.removeEventListener('keydown',enter);region.removeEventListener('keydown',enter);box.remove();}};
}
