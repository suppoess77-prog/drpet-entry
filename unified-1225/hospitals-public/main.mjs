import {attachPublishedHomepageLinks} from './published-homepage.mjs?v=20261217-clinic-discovery';
import {hospitalMapDestination} from './map-link.mjs?v=20261203-place-checks';
import {hospitalRegion,hospitalMapPreview,regionKakaoSearch} from './directory-map.mjs?v=20261203-place-checks';
const $=s=>document.querySelector(s);
const size=20,esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const region=$('#region'),district=$('#district'),results=$('#results'),mapPanel=$('#map-panel'),mapFrame=$('#map-frame'),selection=$('#selected-map-link'),addressLink=$('#selected-address-link'),phoneLink=$('#selected-phone');
let rows=[],filtered=[],chunk=[],page=0,generation=0;
const rowPlaces=new WeakMap();
const text=s=>String(s??'').trim();
const formatPhone=value=>text(value).replace(/^(02|0[3-6][1-5]|070|010)(\d{3,4})(\d{4})$/,'$1-$2-$3');
function mapLink(r){
 const map=hospitalMapDestination(r);
 return map?`<a class="map-link" href="${esc(map.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(r.hospital_name)} ${map.label} (새 창)">${map.label}</a>`:'<span class="map-missing">주소 미기재</span>';
}
function selectHospital(index,focus=false){
 const row=chunk[index],preview=row?hospitalMapPreview(row):null;
 $('#selected-name').textContent=row?.hospital_name||'선택할 동물병원이 없습니다';
 $('#selected-address').textContent=preview?.address||'';
 const phone=formatPhone(row?.contact_phone),dial=phone.replace(/[^0-9+]/g,'');
 phoneLink.hidden=!row;
 phoneLink.textContent=phone?'전화 '+phone:'대표전화 미기재';
 if(/^\+?\d{7,15}$/.test(dial))phoneLink.href='tel:'+dial;else phoneLink.removeAttribute('href');
 addressLink.hidden=!preview?.addressUrl||preview.addressUrl===preview.url;
 if(!addressLink.hidden)addressLink.href=preview.addressUrl;else addressLink.removeAttribute('href');
 selection.hidden=!preview;
 if(preview){selection.href=preview.url;selection.textContent=preview.label;}
 else{selection.removeAttribute('href');}
 mapFrame.hidden=!preview?.frame;
 if(preview?.frame){
  mapFrame.title=row.hospital_name+' 공개 주소 지도';
  if(mapFrame.getAttribute('src')!==preview.frame)mapFrame.src=preview.frame;
 }else{mapFrame.removeAttribute('src');}
 $('#map-empty').hidden=Boolean(preview?.frame);
 $('#map-empty').textContent=row?'이 병원의 지도 위치는 카카오맵에서 확인해 주세요.':'다른 지역이나 병원명을 검색해 보세요.';
 for(const b of results.querySelectorAll('[data-preview]'))b.setAttribute('aria-pressed',String(Number(b.dataset.preview)===index));
 if(focus){mapPanel.focus({preventScroll:true});if(matchMedia('(max-width: 849px)').matches)mapPanel.scrollIntoView({block:'nearest'});}
}
function render(){
 const run=++generation;
 chunk=filtered.slice(page*size,(page+1)*size);
 $('#status').textContent=`검색 결과 ${filtered.length.toLocaleString('ko-KR')}곳 · 공공 명부 기준`;
 results.innerHTML=chunk.map((r,i)=>`<article><h2>${esc(r.hospital_name)}</h2><p>${esc(text(r.road_address)||text(r.lot_address)||'주소 미기재')}</p><p>대표전화: ${esc(formatPhone(r.contact_phone)||'미기재')}</p><div class="clinic-actions"><button type="button" class="preview-button" data-preview="${i}" aria-controls="map-panel" aria-pressed="false" aria-label="${esc(r.hospital_name)} 상세 보기">상세 보기</button>${mapLink(r)}</div></article>`).join('')||'<p class="directory-empty">조건에 맞는 동물병원이 없습니다.</p>';
 const firstWithPreview=chunk.findIndex(r=>hospitalMapPreview(r)?.frame);
 selectHospital(firstWithPreview>=0?firstWithPreview:chunk.length?0:-1);
 void attachPublishedHomepageLinks(chunk,[...results.querySelectorAll('article')],{active:()=>generation===run});
 $('#page').textContent=`${filtered.length?page+1:0} / ${Math.ceil(filtered.length/size)}`;
 $('#prev').disabled=page===0;$('#next').disabled=(page+1)*size>=filtered.length;
}
function options(node,values,all){
 const first=document.createElement('option');first.value='';first.textContent=all;node.replaceChildren(first);
 for(const value of [...new Set(values)].filter(Boolean).sort((a,b)=>a.localeCompare(b,'ko'))){
  const opt=document.createElement('option');opt.value=value;opt.textContent=value;node.append(opt);
 }
}
function updateDistricts(){
 options(district,region.value?rows.filter(r=>rowPlaces.get(r).province===region.value).map(r=>rowPlaces.get(r).district):[],'전체 시·군·구');
 district.disabled=!region.value||district.options.length<2;
}
function search(){
 const q=$('#query').value.trim().toLowerCase();
 const place=region.value,sub=district.value;
 filtered=rows.filter(r=>{
  const area=rowPlaces.get(r);
  return (!place||area.province===place)&&(!sub||area.district===sub)&&(!q||[r.hospital_name,r.road_address,r.lot_address].join(' ').toLowerCase().includes(q));
 });
 $('#region-map-link').href=regionKakaoSearch(place,sub,$('#query').value);
 page=0;render();
}
results.addEventListener('click',e=>{
 const b=e.target.closest('button[data-preview]');if(b&&results.contains(b))selectHospital(Number(b.dataset.preview),true);
});
$('#search').addEventListener('submit',e=>{e.preventDefault();search();});
region.addEventListener('change',()=>{updateDistricts();search();});district.addEventListener('change',search);
$('#reset').onclick=()=>{$('#query').value='';region.value='';updateDistricts();search();};
$('#prev').onclick=()=>{if(page>0){page--;render();}};$('#next').onclick=()=>{if((page+1)*size<filtered.length){page++;render();}};
try{
 const response=await fetch('./directory.json',{credentials:'omit'});
 if(!response.ok)throw Error('Cannot load public directory');
 rows=await response.json();
 for(const row of rows)rowPlaces.set(row,hospitalRegion(row));
 options(region,rows.map(r=>rowPlaces.get(r).province),'전국');
 updateDistricts();search();
}catch{$('#status').textContent='명부를 불러오지 못했습니다. 잠시 후 새로고침해 주세요.';$('#prev').disabled=$('#next').disabled=true;}
