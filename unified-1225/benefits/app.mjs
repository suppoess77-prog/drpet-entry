const CATEGORIES={smallbiz:'소상공인',startup:'창업',employment:'취업·일자리',housing:'주거',education:'교육',parenting:'육아',welfare:'복지',pets:'반려동물',finance:'금융·자금',technology:'기술·바이오',marketing:'판로·홍보',agriculture:'농림·수산',youth:'청년',health:'건강·의료',business:'중소기업·경영',export:'수출',other:'기타 지원'};
const REGIONS=['전국','서울특별시','부산광역시','대구광역시','인천광역시','광주광역시','대전광역시','울산광역시','세종특별자치시','경기도','강원특별자치도','충청북도','충청남도','전북특별자치도','전라남도','경상북도','경상남도','제주특별자치도'];
const MERGED_REGION='전남광주통합특별시';
const REGISTERED_REGIONS=[...REGIONS,MERGED_REGION];
const ALIASES={서울:'서울특별시',부산:'부산광역시',대구:'대구광역시',인천:'인천광역시',광주:'광주광역시',대전:'대전광역시',울산:'울산광역시',세종:'세종특별자치시',경기:'경기도',강원:'강원특별자치도',충북:'충청북도',충남:'충청남도',전북:'전북특별자치도',전남:'전라남도',경북:'경상북도',경남:'경상남도',제주:'제주특별자치도'};
const ALLOWED_HOSTS=new Set(['www.gov.kr','gov.kr','www.bizinfo.go.kr','bizinfo.go.kr','www.bokjiro.go.kr','bokjiro.go.kr']);
const STATUS_LABELS={recruiting:'현재 모집 · 공식 확인',window:'신청기간 내 · 공고 기준',upcoming:'접수 예정 · 공고 기준',ended:'종료·기간 경과',budget:'잔여 예산 확인 필요',capacity:'정원·선착순 확인 필요',rolling:'상시·수시 접수 안내',service:'서비스 안내',claim:'청구기간 · 잔여 물량 확인',unconfirmed:'접수 상태 미확인'};
const RECORD_TYPES={recruiting:'현재 모집',past:'과거 자료',service:'서비스 안내',unconfirmed:'모집 여부 미확인'};
const koreaDayFormatter=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'});
const dateFormatter=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'});
const timeFormatter=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const $=id=>document.getElementById(id);
let rows=[],catalog={},currentView=matchMedia('(max-width: 640px)').matches?'cards':'table',displayLimit=100;
let renderVersion=0,today=koreaDay();
const dateLabels=new Map();

function safeOriginalLink(raw){
  try{const u=new URL(raw),host=u.hostname.toLowerCase();return u.protocol==='https:'&&!u.username&&!u.password&&(!u.port||u.port==='443')&&(host.endsWith('.go.kr')||ALLOWED_HOSTS.has(host))?u.href:null;}
  catch{return null;}
}
function put(tag,className,text){const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=String(text);return el;}
function normal(value){return String(value??'').toLocaleLowerCase('ko-KR').trim();}
function dateLabel(value){
 const timestamp=typeof value==='number'?value:Date.parse(value);
 if(!Number.isFinite(timestamp))return '미기록';
 if(!dateLabels.has(timestamp))dateLabels.set(timestamp,dateFormatter.format(timestamp));
 return dateLabels.get(timestamp);
}
function timeLabel(value){const timestamp=Date.parse(value);return Number.isFinite(timestamp)?timeFormatter.format(timestamp)+' KST':'확인 시각 미기록';}
function koreaDay(value=Date.now()){
 const timestamp=typeof value==='number'?value:Date.parse(value);
 if(!Number.isFinite(timestamp))return '';
 const parts=koreaDayFormatter.formatToParts(timestamp);
 return ['year','month','day'].map(type=>parts.find(part=>part.type===type).value).join('-');
}
function provinces(row){
  if(row.geographyUnclassified===true)return [];
  const explicit=[row.province,...(Array.isArray(row.provinces)?row.provinces:[])].filter(Boolean).map(v=>ALIASES[v]||v).filter(v=>REGISTERED_REGIONS.includes(v));
  if(explicit.length)return [...new Set(explicit)];
  const text=String(row.region||'');
  if(text.includes('전국'))return ['전국'];
  const found=REGISTERED_REGIONS.filter(v=>v!=='전국'&&text.includes(v));
  if(found.length)return found;
  const alias=Object.entries(ALIASES).filter(([short])=>text.includes(short)||String(row.title||'').startsWith(`[${short}]`)).map(([,full])=>full);
  return [...new Set(alias)];
}
function districts(row){
  const explicit=Array.isArray(row.districts)?row.districts:row.district?[row.district]:[];
  if(row.districtsReviewed===true)return [...new Set(explicit.map(String).map(v=>v.trim()).filter(Boolean))];
  if(explicit.length)return [...new Set(explicit.map(String).map(v=>v.trim()).filter(Boolean))];
  let text=String(row.region||'').split(/주민등록|사업장|거주지|거주자|자세한|관할|지정|수혜|요건|기준/)[0];
  for(const name of REGISTERED_REGIONS)text=text.replaceAll(name,' ');
  return [...new Set((text.match(/[가-힣]+(?:특례시|시|군|구)/gu)||[]).filter(v=>!['자치구','시군구','군구','전국','해당시','해당구'].includes(v)&&!REGISTERED_REGIONS.includes(v)))];
}
function eligibility(row){
 const provinces=Array.isArray(row.eligibilityProvinces)?[...new Set(row.eligibilityProvinces.map(value=>ALIASES[value]||value).filter(value=>value!=='전국'&&REGISTERED_REGIONS.includes(value)))]:[];
 const districts=Array.isArray(row.eligibilityDistricts)?[...new Set(row.eligibilityDistricts.filter(value=>typeof value==='string').map(value=>value.trim()).filter(Boolean))]:[];
 if(row.eligibilityScope==='national')return {scope:'national',provinces:[],districts:[]};
 if(row.eligibilityScope==='province'&&provinces.length)return {scope:'province',provinces,districts:[]};
 if(row.eligibilityScope==='district'&&provinces.length&&districts.length)return {scope:'district',provinces,districts,byProvince:row.eligibilityDistrictsByProvince||null};
 return {scope:'unknown',provinces:[],districts:[]};
}
function eligibilityLabel(row){
 const area=row._eligibility;
 if(area.scope==='national')return '전국 공통';
 if(area.scope==='province')return area.provinces.join(' · ')+' 공통';
 if(area.scope==='district')return `${area.provinces.join(' · ')} ${area.districts.join(' · ')}`;
 return '미확인';
}
function eligibilityCheckNotes(row){
 if(row._eligibility.scope==='unknown')return row.eligibilityNote?[row.eligibilityNote]:[];
 const notes=[];
 if(row.eligibilityCheckedAt)notes.push('신청 지역 확인 '+timeLabel(row.eligibilityCheckedAt));
 if(typeof row.eligibilityEvidence==='string'&&row.eligibilityEvidence.trim())notes.push(row.eligibilityEvidence);
 return notes;
}
function isDistrictRecord(row,province,district){
 const area=row._eligibility;
 if(area.scope==='district')return area.provinces.includes(province)&&(area.byProvince?.[province]||area.districts).includes(district);
 return area.scope==='unknown'&&row._provinces.includes(province)&&row._districts.includes(district);
}
function matchesRegion(row,province,district,includeNational){
 const area=row._eligibility;
 if(province==='all')return true;
 if(province==='unknown')return row._provinces.length===0;
 if(province==='전국')return area.scope==='national';
 if(area.scope==='national')return includeNational;
 if(district==='all')return row._provinces.includes(province)||area.provinces.includes(province);
 if(area.scope==='province')return area.provinces.includes(province);
 return isDistrictRecord(row,province,district);
}
function sourceName(row){if(row.sourceName)return row.sourceName;const host=new URL(row.sourceUrl).hostname;return host.includes('bizinfo.go.kr')?'기업마당':row.agency||host;}
function isDetailVerified(row){
 if(row.detailVerified!==undefined)return row.detailVerified===true;
 if(row.verificationLevel)return row.verificationLevel==='detail';
 return catalog.source==='DOCTORPET_R31_VERIFIED_READONLY';
}
function verificationLabel(row){
 if(isDetailVerified(row))return '상세 원문 확인';
 if(row.verificationLevel==='dataset')return '공식 공개파일 확인';
 if(row.verificationLevel==='list')return '공식 목록 확인';
 return '확인 범위 미기록';
}
function statusBasis(row){return row.recruitmentEvidence||row.statusBasis||(row.verificationLevel==='dataset'?'공개파일 기준 · 현재 모집·접수 미확인':'공고 기재 기간 기준 · 실제 접수·예산은 원문 확인');}
function recruitmentCheckLabel(row){
 if(isServiceGuide(row))return '서비스 이용 조건 안내';
 if(row.recruitmentVerified!==true)return '모집 상태 개별 확인 전';
 const label=row.recruitmentStatus==='closed'?'공식 모집 종료 확인':row.recruitmentStatus==='open'?'공식 접수 중 확인':'공식 모집 상태 확인';
 return `${label} · ${timeLabel(row.recruitmentCheckedAt)}`;
}
function isServiceGuide(row){return row.statusKind==='service'||['service','서비스 안내','무료 복지서비스 안내'].includes(row.recordType);}
function isRecruiting(row){
 return row.recruitmentVerified===true&&row.recruitmentStatus==='open'&&
  !['closed','ended'].includes(row.statusKind)&&
  Boolean(row.recruitmentCheckedAt)&&koreaDay(row.recruitmentCheckedAt)===today&&
  (!row.startDate||row.startDate<=today)&&(!row.endDate||row.endDate>=today);
}
function recordType(row){
 if(isServiceGuide(row))return 'service';
 if(isRecruiting(row))return 'recruiting';
 if(['past','historical','archive'].includes(row.recordType)||noticeState(row).key==='ended')return 'past';
 return 'unconfirmed';
}
function noticeState(row){
 if(isServiceGuide(row))return {key:'service',label:'서비스 안내 · 이용 조건 확인'};
 if(isRecruiting(row))return {key:'recruiting',label:'현재 모집 · 공식 확인'};
 if(row.recruitmentVerified===true&&row.recruitmentStatus==='closed')return {key:'ended',label:'모집 종료 · 공식 확인'};
 if(row.recruitmentVerified===true&&row.recruitmentStatus==='open'&&
    !['closed','ended'].includes(row.statusKind)&&(!row.endDate||today<=row.endDate)){
  return {key:'unconfirmed',label:'접수 상태 재확인 필요'};
 }
 if(row.verificationLevel==='dataset'&&row.detailVerified!==true){
  if(row.endDate&&today>row.endDate)return {key:'ended',label:'파일상 기간 경과 · 변경 미확인'};
  if(row.startDate&&today<row.startDate)return {key:'upcoming',label:'파일상 예정 · 현재 상태 미확인'};
  return {key:'unconfirmed',label:'현재 모집 상태 미확인'};
 }
 if(row.statusKind==='closed')return {key:'ended',label:'자료상 모집 종료'};
 if(row.statusKind==='ended'||(row.endDate&&today>row.endDate)||String(row.period).includes('날짜상 기간 경과'))return {key:'ended',label:'기간 경과'};
 if(row.startDate&&today<row.startDate)return {key:'upcoming',label:STATUS_LABELS.upcoming};
 if(row.statusKind==='unconfirmed')return {key:'unconfirmed',label:row.id==='yeonsu:animal_medical:2026'?'4분기 접수 미확인':STATUS_LABELS.unconfirmed};
 if(row.statusKind==='claim')return {key:'claim',label:row.endDate?'청구기간 내 · 잔여 물량 확인':'청구기간 원문 확인'};
 if(row.statusKind==='capacity')return {key:'capacity',label:'정원·선착순 · 실제 접수 미확인'};
 if(row.statusKind==='rolling')return {key:'rolling',label:'상시·수시 표기 · 실제 접수 미확인'};
 if(row.statusKind==='budget')return {key:'budget',label:row.endDate?'기간 내 · 잔여 예산 확인':'예산 소진형 · 잔여 예산 확인'};
 if(row.endDate)return {key:'window',label:STATUS_LABELS.window};
 return {key:'unconfirmed',label:'접수·기간 원문 확인'};
}
function option(select,value,label){const node=put('option','',label);node.value=value;select.append(node);}
function updateTypeOptions(){
 const counts=Object.fromEntries(Object.keys(RECORD_TYPES).map(key=>[key,0]));
 const states=Object.fromEntries(Object.keys(STATUS_LABELS).map(key=>[key,0]));
 let officialEnd=0,dateElapsed=0;
 for(const row of rows){
  const type=recordType(row);
  counts[type]++;states[noticeState(row).key]++;
  if(type==='past'){
   if(row.recruitmentVerified===true&&row.recruitmentStatus==='closed')officialEnd++;
   else if(row.endDate&&today>row.endDate)dateElapsed++;
  }
 }
 const type=$('record-type'),selectedType=type.value||'all';
 type.replaceChildren();option(type,'all','전체 자료 유형');
 const summary=document.createDocumentFragment();
 for(const [key,label] of Object.entries(RECORD_TYPES)){
  const count=counts[key].toLocaleString();
  option(type,key,`${label} (${count}건)`);
  const badge=put('span','type-count');
  badge.append(put('span','',label),put('strong','',count+'건'));
  summary.append(badge);
 }
 type.value=selectedType;
 $('record-type-summary').replaceChildren(summary);
 const otherPast=counts.past-officialEnd-dateElapsed;
 const past=$('past-breakdown');
 past.textContent=`과거 자료 중 공식 종료 확인 ${officialEnd.toLocaleString()}건 · 기간 기준 경과 ${dateElapsed.toLocaleString()}건${otherPast>0?` · 기타 과거 자료 ${otherPast.toLocaleString()}건`:''}`;
 past.hidden=false;
 const status=$('status'),selectedStatus=status.value||'all';
 status.replaceChildren();option(status,'all','전체 상태');
 for(const [key,label] of Object.entries(STATUS_LABELS))option(status,key,`${label} (${states[key].toLocaleString()}건)`);
 status.value=selectedStatus;
}
function buildOptions(){
  $('region').replaceChildren();option($('region'),'all','전체 지역');
  const nationalCount=rows.filter(row=>row._eligibility.scope==='national').length;
  option($('region'),'전국',`전국 공통 (신청 지역 확인 ${nationalCount.toLocaleString()}건)`);
  for(const region of REGIONS.slice(1)){
   const count=rows.filter(row=>row._provinces.includes(region)).length;
   option($('region'),region,`${region} (등록 분류 ${count.toLocaleString()}건)`);
  }
  const mergedCount=rows.filter(row=>row._provinces.includes(MERGED_REGION)||row._eligibility.provinces.includes(MERGED_REGION)).length;
  if(mergedCount)option($('region'),MERGED_REGION,`${MERGED_REGION} (공식 원천 표기)`);
  if(rows.some(row=>row._provinces.length===0))option($('region'),'unknown','등록 지역 미분류');
  $('category').replaceChildren();option($('category'),'all','전체 분야');
  for(const [key,label] of Object.entries(CATEGORIES)){const count=rows.filter(r=>(r.categories||[]).includes(key)).length;option($('category'),key,`${label} (${count.toLocaleString()}건)`);}
  updateTypeOptions();
  buildDistrictOptions();
}
function buildDistrictOptions(){
 const region=$('region').value,select=$('district');select.replaceChildren();option(select,'all','전체 시·군·구');
 select.disabled=region==='all'||region==='전국'||region==='unknown';
 if(!select.disabled){
  const districtCounts=new Map((catalog.collection?.districtReference?.byProvince?.[region]||[]).map(name=>[name,0]));
  for(const row of rows){
   const names=new Set(row._provinces.includes(region)?row._districts:[]);
   if(row._eligibility.scope==='district'&&row._eligibility.provinces.includes(region)){
    for(const district of row._eligibility.byProvince?.[region]||row._eligibility.districts)names.add(district);
   }
   for(const name of names)districtCounts.set(name,(districtCounts.get(name)||0)+Number(isDistrictRecord(row,region,name)));
  }
  for(const name of [...districtCounts.keys()].sort((a,b)=>a.localeCompare(b,'ko'))){
   option(select,name,`${name} (직접 ${districtCounts.get(name).toLocaleString()}건)`);
  }
  $('district-help').textContent=districtCounts.size?'직접 0건인 시·군·구도 신청 범위를 확인한 시도·전국 공통 공고를 검색할 수 있습니다.':'등록 자료 또는 공식 참조의 시·군·구 목록이 없습니다.';
 }else $('district-help').textContent='시도를 선택하면 수집된 시·군·구를 선택할 수 있습니다.';
 $('include-national').disabled=region==='all'||region==='전국'||region==='unknown';
}
function matchingRows(){
 const query=normal($('keyword').value),region=$('region').value,district=$('district').value,category=$('category').value,status=$('status').value,type=$('record-type').value,includeNational=$('include-national').checked;
 return rows.filter(row=>{
  if(query&&!row._search.includes(query))return false;
  if(!matchesRegion(row,region,district,includeNational))return false;
  if(category!=='all'&&!(row.categories||[]).includes(category))return false;
  if(status!=='all'&&noticeState(row).key!==status)return false;
  return type==='all'||recordType(row)===type;
 });
}
function officialLabel(row){
 return row.sourceUrl===row.sourceIndexUrl&&row.verificationLevel==='dataset'?'공식 공개파일 안내':'공식 원문';
}
function officialAnchor(row,className='notice-title'){
 const a=put('a',className,row.title+' ↗');a.href=safeOriginalLink(row.sourceUrl);a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label',`${row.title} ${officialLabel(row)} 열기`);return a;
}
function statusBadge(row){const state=noticeState(row);return put('span',`status-badge status-${state.key}`,state.label);}
function recordNotes(row){
 return [...new Set([row.roundLabel,row.duplicateNote,row.noticeNote].filter(value=>typeof value==='string'&&value.trim()))];
}
function addRelatedNotice(parent,row){
 const href=safeOriginalLink(row.relatedNoticeUrl);
 if(!href)return;
 const link=put('a','source-link','관련 공고 원문 ↗');
 link.href=href;link.target='_blank';link.rel='noopener noreferrer';
 parent.append(link);
}
function addSourceAliases(parent,row){
 for(const alternate of row.sourceAliases||[]){
  const href=safeOriginalLink(alternate.url);
  if(!href)continue;
  const link=put('a','source-link',`${alternate.name} 같은 공고 ↗`);
  link.href=href;link.target='_blank';link.rel='noopener noreferrer';
  parent.append(link,put('span','cell-muted','같은 공고 확인 '+dateLabel(alternate.checkedAt)));
 }
}
function sourceCell(row){const cell=put('td');cell.append(put('strong','',sourceName(row)),put('span','cell-muted','확인 '+dateLabel(row.checkedAt)));if(row.sourceUpdatedAt)cell.append(put('span','cell-muted','원천 기준 '+dateLabel(row.sourceUpdatedAt)));addSourceAliases(cell,row);return cell;}
function addEligibilityReference(parent,row){
 const href=safeOriginalLink(row.eligibilityReferenceUrl);
 if(!href)return;
 const link=put('a','source-link','시행지역 안내 ↗');
 link.href=href;link.target='_blank';link.rel='noopener noreferrer';
 parent.append(link,put('span','cell-muted','시행지역 안내 확인 '+dateLabel(row.eligibilityReferenceCheckedAt)));
}
function tableRow(row){
 const tr=put('tr');
 const title=put('td');title.append(officialAnchor(row),put('span','cell-muted',row.agency||'기관 원문 확인'));
 for(const note of recordNotes(row))title.append(put('span','record-note',note));
 addRelatedNotice(title,row);
 const region=put('td','',row.region||row._provinces.join(' · ')||'등록 지역 미분류');
 region.append(put('span','cell-muted',`신청 지역 ${eligibilityLabel(row)}`));
 for(const note of eligibilityCheckNotes(row))region.append(put('span','cell-muted',note));
 addEligibilityReference(region,row);
 const target=put('td','',row.target||'대상 조건 원문 확인 필요');
 const period=put('td','',row.period||'신청기간 원문 확인 필요');
 const status=put('td');status.append(statusBadge(row),put('span','cell-muted',RECORD_TYPES[recordType(row)]));
 const verification=put('td');verification.append(put('span','verification',verificationLabel(row)),put('span','cell-muted',recruitmentCheckLabel(row)),put('span','cell-muted',statusBasis(row)));
 tr.append(title,region,target,period,status,sourceCell(row),verification);return tr;
}
function detailPair(dl,label,value){dl.append(put('dt','',label),put('dd','',value||'원문 확인 필요'));}
function card(row){
 const el=put('article','notice-card'),title=put('h3'),tags=put('div','tags');
 title.append(officialAnchor(row));
 tags.append(statusBadge(row),put('span','tag',RECORD_TYPES[recordType(row)]));
 const fields=put('dl','card-fields');
 detailPair(fields,'신청 지역',eligibilityLabel(row));
 detailPair(fields,'주요 대상',row.target||'대상 조건 원문 확인 필요');
 detailPair(fields,'신청기간',row.period);
 const foot=put('div','notice-footer'),source=put('span','notice-source');
 source.append(put('strong','','출처 '+sourceName(row)),put('span','','확인 '+dateLabel(row.checkedAt)));
 const original=officialAnchor(row,'official-link');
 original.textContent=officialLabel(row)+' 열기 ↗';
 foot.append(source,original);
 const details=put('details','notice-evidence'),basis=put('dl');
 details.append(put('summary','','확인 근거와 등록 정보'));
 detailPair(basis,'등록 기관',row.agency);
 detailPair(basis,'등록 지역',row.region||row._provinces.join(' · ')||'미분류');
 for(const note of eligibilityCheckNotes(row))detailPair(basis,'지역 근거',note);
 for(const note of recordNotes(row))detailPair(basis,'원문 참고',note);
 detailPair(basis,'확인 범위',verificationLabel(row));
 detailPair(basis,'모집 확인',recruitmentCheckLabel(row));
 detailPair(basis,'상태 근거',statusBasis(row));
 if(row.sourceUpdatedAt)detailPair(basis,'원천 기준',dateLabel(row.sourceUpdatedAt));
 details.append(basis);
 addEligibilityReference(details,row);
 addRelatedNotice(details,row);
 if(row.sourceAliases?.length){const aliases=put('div','record-note');addSourceAliases(aliases,row);details.append(aliases);}
 el.append(title,tags,fields,foot,details);
 return el;
}
function render(resetLimit=true){
 const version=++renderVersion,day=koreaDay();
 if(day!==today){today=day;updateTypeOptions();}
 if(resetLimit)displayLimit=100;
 const list=matchingRows(),visible=Number.isFinite(displayLimit)?list.slice(0,displayLimit):list;
 $('result-count').textContent=list.length.toLocaleString();
 const empty=list.length===0;
 $('empty-result').hidden=!empty;
 $('table-wrap').hidden=currentView!=='table'||empty;
 $('table-scroll-hint').hidden=$('table-wrap').hidden;
 $('notice-list').hidden=currentView!=='cards'||empty;
 $('notice-body').replaceChildren();$('notice-list').replaceChildren();
 const destination=currentView==='table'?$('notice-body'):$('notice-list'),view=currentView;
 const region=$('region').value,subarea=$('district').value;
 const counts=[];
 if(REGIONS.includes(region)&&region!=='전국'){
  if(subarea!=='all')counts.push(`시도 공통 ${list.filter(row=>row._eligibility.scope==='province').length.toLocaleString()}건`);
  if($('include-national').checked)counts.push(`전국 공통 ${list.filter(row=>row._eligibility.scope==='national').length.toLocaleString()}건`);
 }
 const included=counts.length?` · ${counts.join(' · ')} 포함`:'';
 $('list-summary').textContent=`검색 결과 총 ${list.length.toLocaleString()}건 중 ${visible.length.toLocaleString()}건 표시${included}.`;
 $('pager').hidden=visible.length>=list.length;
 $('load-more').textContent=`다음 ${Math.min(100,list.length-visible.length).toLocaleString()}건 더 보기`;
 $('show-all').textContent=`검색 결과 ${list.length.toLocaleString()}건 전체 보기`;
 $('view-table').setAttribute('aria-pressed',String(currentView==='table'));$('view-cards').setAttribute('aria-pressed',String(currentView==='cards'));
 let rendered=0;
 function appendChunk(){
  if(version!==renderVersion)return;
  const fragment=document.createDocumentFragment(),end=Math.min(rendered+200,visible.length);
  for(;rendered<end;rendered++)fragment.append(view==='table'?tableRow(visible[rendered]):card(visible[rendered]));
  destination.append(fragment);
  if(rendered<visible.length){$('list-summary').textContent=`검색 결과 총 ${list.length.toLocaleString()}건 · ${rendered.toLocaleString()}건 표시 중${included}.`;requestAnimationFrame(appendChunk);}
  else $('list-summary').textContent=`검색 결과 총 ${list.length.toLocaleString()}건 중 ${visible.length.toLocaleString()}건 표시${included}.`;
 }
 appendChunk();
}
function renderSources(sources){
 if(!sources.length){
  const counts=new Map();
  for(const row of rows){const name=sourceName(row);counts.set(name,(counts.get(name)||0)+1);}
  sources=[...counts].map(([name,collectedCount])=>({name,collectedCount,status:'항목별 확인일 참고'}));
 }
 const body=$('source-grid');body.replaceChildren();
 for(const source of sources){
  const tr=put('tr'),name=put('th');name.scope='row';
  const link=safeOriginalLink(source.url);
  if(link){const anchor=put('a','source-link',(source.name||'공식 출처')+' ↗');anchor.href=link;anchor.target='_blank';anchor.rel='noopener noreferrer';name.append(anchor);}
  else name.textContent=source.name||'공식 출처';
  const count=put('td','',`${Number(source.collectedCount||0).toLocaleString()}건`);
  if(source.reportedTotal!==undefined&&source.reportedTotal!==null)count.append(put('span','cell-muted',`제공처 표시 ${Number(source.reportedTotal).toLocaleString()}건`));
  const scope=put('td','',source.status||'확인 범위 안내');
  for(const note of new Set([source.coverage,source.note,source.unconnectedScope])){
   if(typeof note==='string'&&note.trim())scope.append(put('span','cell-muted',note));
  }
  tr.append(name,count,put('td','',dateLabel(source.sourceUpdatedAt)),put('td','',dateLabel(source.lastCheckedAt)),scope);
  body.append(tr);
 }
}
function renderRegionalCoverage(metadata){
 const regions=[...REGISTERED_REGIONS,'등록 지역 미분류'];
 const counts=new Map(regions.map(region=>[region,{registered:0,eligible:0,last:0}]));
 for(const row of rows){
  const checked=Date.parse(row.checkedAt)||0;
  const classifications=row._provinces.length?row._provinces:['등록 지역 미분류'];
  for(const region of classifications){
   const group=counts.get(region);
   group.registered++;group.last=Math.max(group.last,checked);
  }
  const eligibleRegions=row._eligibility.scope==='national'?['전국']:row._eligibility.provinces;
  for(const region of eligibleRegions){
   const group=counts.get(region);
   group.eligible++;group.last=Math.max(group.last,checked);
  }
 }
 const body=$('regional-coverage-body');body.replaceChildren();
 for(const region of regions){
  const group=counts.get(region);
  const meta=Array.isArray(metadata)?metadata.find(entry=>(entry?.province||entry?.region)===region):metadata?.[region];
  const last=Math.max(group.last,Date.parse(meta?.lastCheckedAt)||0);
  const scope=meta?.unconnectedScope||(group.registered||group.eligible?'전체 공고 연계 확인 전':'등록 자료 미연계');
  const tr=put('tr'),name=put('th','',region);name.scope='row';
  tr.append(name,put('td','',`${group.registered.toLocaleString()}건`),put('td','',`${group.eligible.toLocaleString()}건`),put('td','',last?dateLabel(last):'미기록'),put('td','',scope));
  body.append(tr);
 }
}
function renderCollection(){
 const collection=catalog.collection||{},covered=REGIONS.filter(region=>region!=='전국'&&rows.some(row=>row._provinces.includes(region))),nationalCount=rows.filter(row=>row._eligibility.scope==='national').length,missing=REGIONS.filter(region=>region!=='전국'&&!covered.includes(region));
 $('total-count').textContent=rows.length.toLocaleString()+'건';
 $('coverage-note').textContent=`17개 시도 선택 가능 · 등록 지역이 분류된 공고 ${covered.length}개 시도 · 신청 지역이 전국으로 확인된 공고 ${nationalCount.toLocaleString()}건.`;
 $('coverage-detail').textContent=collection.coverageNote||`직접 등록 공고가 없는 시도: ${missing.length?missing.join(', '):'없음'}. 0건은 아직 수집된 자료가 없다는 뜻이며, 해당 지역의 지원사업이 없다는 뜻은 아닙니다.`;
 $('collected-at').textContent=dateLabel(collection.collectedAt||catalog.updatedAt||rows.map(r=>r.checkedAt).filter(Boolean).sort().at(-1));
 $('published-at').textContent=dateLabel(collection.preparedAt||collection.publishedAt||catalog.publishedAt);
 $('auto-update').textContent=collection.automaticUpdate===true?'자동 갱신 사용':'자동 갱신 미연결 · 확인본 제공';
 $('verification-summary').textContent=`상세 원문 ${rows.filter(isDetailVerified).length.toLocaleString()}건 · 공식 목록 ${rows.filter(r=>!isDetailVerified(r)&&r.verificationLevel==='list').length.toLocaleString()}건 · 공개파일 ${rows.filter(r=>!isDetailVerified(r)&&r.verificationLevel==='dataset').length.toLocaleString()}건 · 모집 상태 확인 ${rows.filter(r=>r.recruitmentVerified===true).length.toLocaleString()}건 · 모집 상태 미확인 ${rows.filter(r=>!isServiceGuide(r)&&r.recruitmentVerified!==true).length.toLocaleString()}건 · 서비스 안내 ${rows.filter(isServiceGuide).length.toLocaleString()}건`;
 renderSources(Array.isArray(collection.sources)?collection.sources:[]);
 renderRegionalCoverage(collection.regionCoverage);
 $('update-note').textContent=collection.automaticUpdate===true?'자료 갱신 결과는 마지막 수집일과 출처별 수집 범위에서 확인할 수 있습니다.':'2026년 12월 3일 확인 공고를 추가했습니다. 전체 자료는 공고일이 최신인 순으로 표시합니다. 수록 건수 전체가 현재 신청 가능한 건수는 아닙니다.';
}
function scheduleKoreaDayRefresh(){
 const dayMs=24*60*60*1000,koreaOffsetMs=9*60*60*1000;
 const delay=dayMs-((Date.now()+koreaOffsetMs)%dayMs);
 setTimeout(()=>{render(false);scheduleKoreaDayRefresh();},delay+100);
}
async function boot(){
 try{
  // Legacy archive view. The active room and public portal use paged reads.
  const data={source:'DOCTORPET_OFFICIAL_BENEFITS_READONLY',items:[]};
  let offset=0;
  do{
   const response=await fetch('/api/benefits?limit=100&offset='+offset,{cache:'no-store'});
   if(!response.ok)throw Error('DATA_NOT_AVAILABLE');
   const batch=await response.json();
   if(!Array.isArray(batch.items)||(batch.next!==null&&batch.next!==offset+100))throw Error('BAD_PAGE');
   for(const r of batch.items)data.items.push({...r,sourceUrl:r.url,target:r.note,startDate:r.from,endDate:r.through,
    sourceUpdatedAt:r.posted,statusKind:({open:'window',upcoming:'upcoming',unknown:'unconfirmed'})[r.status]||r.status,
    recordType:r.status==='service'?'service':'notice'});
   offset=batch.next;
  }while(offset!==null);
  data.count=data.items.length;
  if(!['DOCTORPET_R31_VERIFIED_READONLY','DOCTORPET_OFFICIAL_BENEFITS_READONLY'].includes(data?.source)||!Array.isArray(data.items)||data.count!==data.items.length||new Set(data.items.map(row=>row.id)).size!==data.items.length||data.items.some(row=>!row?.id||!row?.title||!safeOriginalLink(row.sourceUrl)))throw Error('DATA_CONTRACT_MISMATCH');

  catalog=data;
  rows=data.items.map(row=>{
   const p=provinces(row),d=districts(row),area=eligibility(row);
   const search=normal([row.title,row.agency,row.region,row.target,row.period,sourceName(row),...p,...d,...area.provinces,...area.districts].join(' '));
   return {...row,_provinces:p,_districts:d,_eligibility:area,_search:search};
  });
  buildOptions();renderCollection();
  scheduleKoreaDayRefresh();render();
 }catch{
  $('empty-result').hidden=false;$('empty-result').textContent='공식 공고 정보를 표시할 수 없습니다. 잠시 후 다시 확인해 주세요.';$('table-wrap').hidden=true;$('table-scroll-hint').hidden=true;$('notice-list').hidden=true;$('total-count').textContent='확인 중';$('result-count').textContent='0';
 }
}
let inputTimer;
$('filters').addEventListener('submit',event=>{event.preventDefault();clearTimeout(inputTimer);render();});
$('keyword').addEventListener('input',()=>{clearTimeout(inputTimer);inputTimer=setTimeout(()=>render(),120);});
$('region').addEventListener('change',()=>{buildDistrictOptions();render();});
for(const id of ['district','category','status','record-type','include-national'])$(id).addEventListener('change',()=>render());
$('clear').addEventListener('click',()=>{clearTimeout(inputTimer);$('filters').reset();buildDistrictOptions();render();$('keyword').focus();});
$('view-table').addEventListener('click',()=>{currentView='table';render(false);});
$('view-cards').addEventListener('click',()=>{currentView='cards';render(false);});
$('load-more').addEventListener('click',()=>{displayLimit+=100;render(false);});
$('show-all').addEventListener('click',()=>{displayLimit=Infinity;render(false);});
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&rows.length&&today!==koreaDay())render(false);
});
boot();
