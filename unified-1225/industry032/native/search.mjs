export const categories={grooming:'미용',boarding:'호텔·유치원',transport:'운송',funeral:'장례·추모',sales:'펫숍·분양',breeding:'동물생산',import:'동물수입',exhibition:'동물전시','medical-device':'동물용 의료용구'};
export const regions=['서울특별시','부산광역시','대구광역시','인천광역시','광주광역시','대전광역시','울산광역시','세종특별자치시','경기도','강원특별자치도','충청북도','충청남도','전북특별자치도','전라남도','경상북도','경상남도','제주특별자치도'];
const shortRegions=['서울','부산','대구','인천','광주','대전','울산','세종','경기','강원','충북','충남','전북','전남','경북','경남','제주'];
export function searchRows(rows,query,page=0,size=8){
 const words=query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
 const hits=rows.filter(([name,local])=>words.every(w=>(name+' '+local).toLocaleLowerCase().includes(w)));
 return {total:hits.length,visible:hits.slice(page*size,(page+1)*size)};
}
// Existing verified DoctorPet links, paired to unambiguous industry rows.
const verifiedPlaces = new Map([
 ['grooming|서울특별시|성북구|앙리동물병원','124267889'],
 ['grooming|서울특별시|노원구|25시동물병원','23298367'],
 ['grooming|서울특별시|노원구|롯데동물병원','8938256'],
 ['grooming|서울특별시|성동구|한빛동물병원','9573728'],
]);
export function exactPlace(category,region,name,local){
 const id=verifiedPlaces.get([category,region,local,name].join('|'));
 return id?'https://place.map.kakao.com/'+id:null;
}
export function kakaoAddressHref(name,region,local,address=''){
 const query=[name,address||[region,local].filter(Boolean).join(' ')].filter(Boolean).join(' ').trim();
 return 'https://map.kakao.com/link/search/'+encodeURIComponent(query);
}
export function businessDetail(src,name,local){
 if(!src || src.name!==name || src.local!==local)return {};
 const address=typeof src.address==='string' && !src.address.includes('*') ? src.address : '';
 const phone=/^(?:02\d{7,8}|0(?:3[1-3]|4[1-4]|5[1-5]|6[1-4])\d{7,8})$/.test(src.phone||'')?src.phone:'';
 const place=/^https:\/\/place\.map\.kakao\.com\/\d{1,18}$/.test(src.kakaoDetail||'')?src.kakaoDetail:'';
 const website=/^https:\/\/magazine\.fourpaws\.co\.kr\/stores\/[a-z0-9-]+\/$/.test(src.officialUrl||'')?src.officialUrl:'';
 return {address,phone,place,website};
}
export async function mountPetSearch({host,client,roomBridge,roomId,isCurrent,onHome}){
 let active=true,seq=0;const live=()=>active&&isCurrent()&&client.signedIn===true;
 const dispose=()=>{active=false;seq++;};
 if(!live())return {dispose};
 const checked=await roomBridge.select(roomId);
 if(!live())return {dispose};
 if(checked?.roomId!==roomId||!['hospital','vet','enterprise'].includes(checked.kind))throw Error('ROOM_DENIED');
 const d=host.ownerDocument,e=(tag,text)=>{const x=d.createElement(tag);if(text)x.textContent=text;return x;};
 const root=e('section');root.className='dp-pet-search';
 const style=e('link');style.rel='stylesheet';style.href=new URL('./search.css?v=20261215-kakao-address',import.meta.url);

 const back=e('button','‹ 내 방으로');back.className='pet-back';back.type='button';back.onclick=()=>{if(live())onHome();};
 const title=e('h1','반려산업관'),hero=e('header'),intro=e('p','업종과 지역을 골라 가까운 업체를 찾아보세요.');hero.className='pet-heading';hero.append(title,back,intro);
 const form=e('form'),category=e('div'),region=e('div'),query=e('input'),submit=e('button','검색');
 category.className='pet-category-grid';category.setAttribute('role','group');category.setAttribute('aria-label','업종');
 let categoryId='grooming',regionId='';region.setAttribute('role','group');region.setAttribute('aria-label','지역');region.className='pet-region-grid';
 function field(name,input){const x=e('label',name);x.append(input);return x;}
 for(const [k,n] of Object.entries(categories)){const o=e('button',n);o.type='button';o.dataset.category=k;o.setAttribute('aria-pressed',String(k===categoryId));o.onclick=()=>{categoryId=k;for(const button of category.children)button.setAttribute('aria-pressed',String(button.dataset.category===k));if(regionId)void load();};category.append(o);}
 query.type='search';query.placeholder='업체명 또는 시·군·구 (선택)';query.maxLength=80;
 submit.type='submit';submit.disabled=true;
 const status=e('p','지역을 선택하면 업체를 찾을 수 있어요.');status.setAttribute('role','status');
 const result=e('div'),pagination=e('div'),last=e('button','이전'),next=e('button','다음');last.type=next.type='button';pagination.className='pet-pager';pagination.append(last,next);pagination.hidden=true;
 const source=e('small','출처: 동물관련 영업 인허가 공개자료 · 최신 영업 상태는 업체에 확인하세요.');const support=e('a','고객센터');support.href='/unified-1225/community/?view=operating-support';const footer=e('footer');footer.className='pet-source';footer.append(source,support);result.className='pet-results';status.className='pet-status';
 const regionHeading=e('p','지역 선택');regionHeading.className='pet-region-heading';
 const listing=e('div'),detail=e('section');detail.className='pet-detail';detail.hidden=true;
 form.append(field('업체명·지역 검색',query),submit);listing.append(category,regionHeading,region,form,status,result,pagination,footer);root.append(style,hero,listing,detail);host.replaceChildren(root);
 const detailCache=new Map();let detailSeq=0,shownFile='',rowIndexes=new Map();
 const detailRecords=file=>{
  if(!/^[a-z0-9-]+\.json$/.test(file))return Promise.resolve(null);
  if(!detailCache.has(file)){
   if(detailCache.size>=12)detailCache.delete(detailCache.keys().next().value);
   detailCache.set(file,fetch(new URL('./details/'+file+'?v=20261215-business-info',import.meta.url)).then(r=>{if(!r.ok)throw Error();return r.json();}).catch(()=>{detailCache.delete(file);return null;}));
  }
  return detailCache.get(file);
 };
 function openDetails(name,local,phone,trigger,rowIndex){
  const ticket=++detailSeq,file=shownFile,regionName=shownRegion,categoryKey=categoryId;
  const close=e('button','‹ 검색 결과로');close.type='button';
  const heading=e('h2',name);heading.tabIndex=-1;
  const fields=e('dl'),actions=e('div');actions.className='pet-detail-actions';
  const note=e('p','업체 정보를 불러오는 중이에요.');note.className='pet-detail-note';
  const footer=e('small','자료: 동물 관련 영업 인허가 공개정보. 최신 영업시간과 예약 가능 여부는 업체에 확인하세요.');
  detail.replaceChildren(close,heading,fields,actions,note,footer);
  const field=(label,value)=>fields.append(e('dt',label),e('dd',value));
  const external=(label,url)=>{const a=e('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';actions.append(a);};
  function paint(info,loaded){
   fields.replaceChildren();actions.replaceChildren();
   field('업종',categories[categoryKey]);field('지역',[regionName,local].filter(Boolean).join(' '));
   if(info.address)field('도로명 주소',info.address);
   const tel=/^0\d{8,10}$/.test(phone||'')?phone:info.phone;
   if(tel){field('사업장 전화',tel.replace(/^(02|0\d{2})(\d{3,4})(\d{4})$/,'$1-$2-$3'));const a=e('a','전화하기');a.href='tel:'+tel;actions.append(a);}
   const place=info.place||exactPlace(categoryKey,regionName,name,local);
   external(place?'카카오맵 상세 보기':'카카오맵 주소 보기',place||kakaoAddressHref(name,regionName,local,info.address));
   if(loaded)note.textContent='';
   note.hidden=!note.textContent;
  }
  paint({},false);
  const priorScroll=d.defaultView.scrollY;
  function dismiss(){detailSeq++;detail.hidden=true;listing.hidden=false;trigger.focus({preventScroll:true});d.defaultView.scrollTo(0,priorScroll);}
  close.onclick=dismiss;detail.onkeydown=ev=>{if(ev.key==='Escape'){ev.stopPropagation();dismiss();}};listing.hidden=true;detail.hidden=false;heading.focus();
  void detailRecords(file).then(rows=>{if(live()&&ticket===detailSeq&&!detail.hidden)paint(businessDetail(rows?.[rowIndex],name,local),true);});
 }

 const get=async file=>{const r=await fetch(new URL('./data/'+file,import.meta.url));if(!r.ok)throw Error();return r.json();};
 const index=await get('index.json');if(!live())return {dispose};
 let data=[],page=0,q='',shownRegion='';
 function render(){
  const x=searchRows(data,q,page);status.textContent=x.total?('업체 '+x.total.toLocaleString('ko-KR')+'곳 · '+(page+1)+' / '+Math.ceil(x.total/8)+'페이지'):'일치하는 업체가 없어요. 검색어나 지역을 바꿔 보세요.';
  result.replaceChildren();for(const entry of x.visible){const [name,local,phone]=entry;const row=e('article'),meta=e('div'),badge=e('span',categories[categoryId]);badge.className='pet-tag';meta.append(badge,e('h2',name),e('p',[shownRegion,local].filter(Boolean).join(' ')));const links=e('div');links.className='pet-card-links';row.append(meta,links);const info=e('button','업체 정보');info.type='button';info.setAttribute('aria-label',name+' 업체 정보');info.onclick=()=>openDetails(name,local,phone,info,rowIndexes.get(entry));links.append(info);
   const place=exactPlace(categoryId,shownRegion,name,local);
   const map=e('a',place?'카카오맵 상세 보기':'카카오맵 주소 보기');map.href=place||kakaoAddressHref(name,shownRegion,local);map.target='_blank';map.rel='noopener noreferrer';map.className='pet-map-link';links.prepend(map);

   if(/^0\d{8,10}$/.test(phone||'')){const t=e('a','사업장 전화');t.href='tel:'+phone;links.append(t);}
   result.append(row);
  }pagination.hidden=x.total<=8;last.disabled=page===0;next.disabled=(page+1)*8>=x.total;
 }
 function showRegions(){
  regions.forEach((name,i)=>{const chip=e('button',shortRegions[i]);chip.type='button';chip.setAttribute('aria-label',name);chip.setAttribute('aria-pressed','false');
  chip.onclick=()=>{regionId=name;for(const b of region.children)b.setAttribute('aria-pressed',String(b===chip));void load();};region.append(chip);});
 }
 async function load(ev){ev?.preventDefault();if(!regionId)return;const file=index[categoryId]?.[regionId]?.[0];
 const token=++seq;shownRegion=regionId;q=query.value;page=0;submit.disabled=false;result.replaceChildren();pagination.hidden=true;
 if(!file){status.textContent='이 지역에 등록된 업체가 없어요.';return;}status.textContent='업체 검색 중…';
 try{const rows=await get(file);if(live()&&token===seq){data=rows;shownFile=file;rowIndexes=new Map(rows.map((row,i)=>[row,i]));render();}}catch{if(live()&&token===seq)status.textContent='검색 결과를 불러오지 못했어요. 다시 시도해 주세요.';}
 }
 form.onsubmit=load;last.onclick=()=>{page--;render();};next.onclick=()=>{page++;render();};showRegions();
 return {dispose};
}
