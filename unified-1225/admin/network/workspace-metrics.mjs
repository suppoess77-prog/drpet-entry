import {element as el,button} from '../../community/ui.mjs?v=20261124-community3';
const SECTIONS=[
 ['people','실제 이용 회원',[['active','승인 활성 회원'],['clinical','동물병원·수의사 회원'],['enterprise','기업 담당 회원']]],
 ['organizations','중복을 제외한 기관',[['hospitals','동물병원'],['enterprises','기업']]],
 ['rooms','대화 공간',[['groups','소모임'],['personalPairs','회원 1:1'],['supportPairs','닥터펫 1:1 상담']]],
 ['connections','연결과 거래처',[['personalPairs','현재 연결된 1:1'],['enterpriseCrmRecords','기업별 거래처 기록']]],
 ['inquiries','문의 처리',[['total','전체 문의'],['open','접수'],['inProgress','처리 중'],['resolved','해결'],['closed','종료']]],
];
export function workspaceMetricRows(data){
 const rows=[];for(const [section,label,fields]of SECTIONS){for(const [key,name]of fields){const count=data?.[section]?.[key];if(!Number.isSafeInteger(count)||count<0)throw Error('현황 집계 응답을 확인하지 못했습니다.');rows.push({section,label,key,name,count});}}
 if(!data?.definitions||typeof data.definitions!=='object')throw Error('집계 기준을 확인하지 못했습니다.');return rows;
}
export function workspaceMetricsCsv(data){return '\uFEFF'+[['영역','지표','수량'],...workspaceMetricRows(data).map(r=>[r.label,r.name,r.count])].map(row=>row.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n');}
export function renderWorkspaceMetrics(host,data){
 const rows=workspaceMetricRows(data);host.append(el('h2','네트워크 전체 현황'),el('p','회원 수·기관 수·대화 수를 서로 구분합니다. 현재 승인과 연결 상태를 기준으로 집계합니다.','network-admin-note'));
 const exportButton=button('현황 CSV 저장',()=>{const url=URL.createObjectURL(new Blob([workspaceMetricsCsv(data)],{type:'text/csv;charset=utf-8'})),a=el('a');a.href=url;a.download='doctorpet-network-metrics.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});host.append(exportButton);
 const folderNav=el('nav',undefined,'network-admin-tabs metrics-folder-nav');folderNav.setAttribute('aria-label','네트워크 현황 분류');host.append(folderNav);
 for(const [section,label]of SECTIONS){
  const block=el('section',undefined,'network-metrics-section');
  const title=el('h3',label);title.tabIndex=-1;block.append(title);
  folderNav.append(button(label,()=>{title.focus({preventScroll:true});title.scrollIntoView({block:'start'});}));
  if(section==='people'){const roster=el('a','전체 회원 명단 보기','network-roster-link');roster.href='/unified-1225/admin/network/?section=MEMBERS';block.append(roster);}
  const grid=el('div',undefined,'metrics-grid');
  for(const row of rows.filter(r=>r.section===section)){const card=el('article',undefined,'metric-card');card.append(el('p',row.name),el('strong',row.count.toLocaleString('ko-KR')));grid.append(card);}
  block.append(grid);host.append(block);
 }
 const notes=el('details',undefined,'network-metric-definitions'),summary=el('summary','집계 기준 보기'),list=el('ul');notes.append(summary,list);for(const value of Object.values(data.definitions)){if(typeof value==='string'&&value.trim())list.append(el('li',value.slice(0,2000)));}host.append(notes);
}
