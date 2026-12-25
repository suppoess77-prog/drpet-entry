import {createHospitalPicker} from './reused/picker-model.mjs';
import {selectedHospitalReference} from './hospital-selection.mjs';
const SOURCE='data-go-kr:15154952';
const clean=s=>String(s??'').normalize('NFC').toLowerCase().replace(/\s+/g,'');
export function createStoredHospitalSearch({loadRows}){
 const picker=createHospitalPicker();let rows=null;
 return {
  async search(query,region=""){const ticket=picker.beginSearch(query);if(!clean(query)){picker.applySearch(ticket,{code:'SEARCH_RESULTS',rows:[]});return picker.snapshot();}
   try{const data=rows||await loadRows();if(!Array.isArray(data)||data.length>12000)throw Error('SOURCE_INVALID');
    // Validate full source before caching. Never accept partial failed pages.
    const ids=new Set();for(const r of data){selectedHospitalReference(r);if(ids.has(r.management_id))throw Error('DUPLICATE_SOURCE');ids.add(r.management_id);}rows=data;
    const terms=String(query).trim().split(/\s+/).map(clean);
    const regions=String(region).trim().split(/\s+/).filter(Boolean).map(clean);
    const matches=data.filter(r=>terms.every(t=>clean(r.hospital_name).includes(t))&&regions.every(t=>clean([r.road_address,r.lot_address,r.region_code].join(' ')).includes(t))).slice(0,30)
     .map(r=>({sourceId:SOURCE,sourceRecordId:r.management_id,name:r.hospital_name,address:r.road_address||r.lot_address||'',row:r}));
    picker.applySearch(ticket,{code:'SEARCH_RESULTS',rows:matches});
   }catch{picker.applySearch(ticket,{code:'UNAVAILABLE'});}return picker.snapshot();
  },
  select(id){picker.select(SOURCE,id);const selected=picker.snapshot().selected;return selectedHospitalReference(selected.row);},
  edit(name,address){picker.edit(name,address);},snapshot:()=>picker.snapshot()
 };
}
export function mountHospitalSearch({form,root,fetchImpl=fetch}){
 const query=root.querySelector('[data-hospital-query]'),button=root.querySelector('[data-hospital-search]'),status=root.querySelector('[data-hospital-search-status]'),list=root.querySelector('[data-hospital-results]');
 const region=root.querySelector('[data-hospital-region]');
 const search=createStoredHospitalSearch({loadRows:async()=>{
  const pages=await Promise.all(Array.from({length:11},async(_,i)=>{
   const r=await fetchImpl('/unified-1225/clinic-home-national-drafts/data/page-'+String(i+1).padStart(2,'0')+'.json',{cache:'no-store',credentials:'same-origin',redirect:'error'});
   if(!r.ok)throw Error('SOURCE_UNAVAILABLE');return r.json();}));
  if(pages.some(p=>!Array.isArray(p)))throw Error('SOURCE_INVALID');return pages.flat();
 }});
 let generation=0;
 const clear=()=>{generation++;form.elements.hospitalManagementId.value='';form.elements.regionCode.value='';list.replaceChildren();};
 const edit=()=>{clear();search.edit(form.elements.organizationName.value,form.elements.address.value);status.textContent='직접 수정한 병원 정보입니다. 기존 병원 선택 연결은 해제되었습니다.';};
 form.elements.organizationName.addEventListener('input',edit);form.elements.address.addEventListener('input',edit);
 query.addEventListener('input',()=>{clear();form.elements.organizationName.value='';form.elements.address.value='';search.edit('', '');});if(region)region.addEventListener('input',clear);
 const choose=row=>{
  let chosen;try{chosen=search.select(row.sourceRecordId);}catch{clear();status.textContent='이 병원은 주소 확인이 필요합니다. 다른 병원을 검색해 주세요.';return;}
  query.value=chosen.organizationName;form.elements.organizationName.value=chosen.organizationName;form.elements.address.value=chosen.address;form.elements.regionCode.value=chosen.regionCode;form.elements.hospitalManagementId.value=chosen.hospitalManagementId;list.replaceChildren();status.textContent='';
 };
 const runSearch=async(autoSelect=false)=>{
  if(button.disabled)return;
  clear();const run=generation;button.disabled=true;status.textContent='저장된 병원 자료를 찾고 있습니다.';
  const result=await search.search(query.value,region?.value||"");if(run!==generation){button.disabled=false;return;}
  status.textContent=result.status==='unavailable'?'병원 자료를 불러오지 못했습니다. 잠시 후 다시 검색해 주세요.':result.rows.length?'병원명과 주소를 확인하고 선택해 주세요. 최대 30곳을 표시합니다.':'일치하는 병원이 없습니다. 검색어를 바꿔 다시 검색해 주세요.';
  if(autoSelect&&result.status!=='unavailable'&&result.rows.length===1){choose(result.rows[0]);button.disabled=false;return;}
  for(const row of result.rows){const b=root.ownerDocument.createElement('button');b.type='button';b.textContent=row.name+' · '+row.address;b.addEventListener('click',()=>choose(row));list.append(b);}button.disabled=false;
 };
 const searchOnEnter=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();if(!e.isComposing&&!e.repeat&&!button.disabled)void runSearch(true);}};
 query.addEventListener('keydown',searchOnEnter);if(region)region.addEventListener('keydown',searchOnEnter);
 button.addEventListener('click',()=>void runSearch(true));
 root.ownerDocument.getElementById('clear-hospital')?.addEventListener('click',()=>{clear();query.value='';form.elements.organizationName.value='';form.elements.address.value='';search.edit('','');status.textContent='선택한 병원 정보가 지워졌습니다. 병원을 다시 검색해 주세요.';query.focus();});
 return {cancel(){clear();search.edit('','');button.disabled=false;}};
}
