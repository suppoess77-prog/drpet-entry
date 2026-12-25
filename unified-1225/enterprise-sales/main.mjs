import {createOnboardingClient} from '../login/client.mjs?v=20261125-session-recovery1';
import {OPERATING_ORIGIN,PUBLISHABLE_KEY} from '../config.mjs';
import {salesEntry,salesUrl,salesLogin,assertSalesContext,salesError,createSalesFlow} from './model.mjs?v=20261125-session-recovery1';
import {node,action,anchor,blank,field,renderActivities,renderActivityDetail,renderActivityForm,renderMetrics,renderDemand} from './view.mjs?v=20261125-session-recovery1';
const host=document.getElementById('enterprise-sales');let entry=salesEntry(location.href),overview,storage,flow;
try{storage=sessionStorage;}catch{storage=null;}
const client=createOnboardingClient({origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,storage,onExpire:()=>signIn('로그인이 만료되었습니다. 다시 로그인해 주세요.')});
flow=createSalesFlow(client,()=>signIn('로그인이 만료되었습니다. 다시 로그인해 주세요.'));
function signIn(message='기존 닥터펫 계정으로 기업의 거래처 업무와 진행 상황을 이어서 확인하세요.'){flow?.clear();overview=null;const box=blank(host,'기업 업무에 로그인해 주세요',message);box.append(anchor('기존 계정으로 로그인',salesLogin(entry),'primary'));}
async function start(){const ctx=flow.scope();blank(host,'기업 업무를 확인하고 있습니다','현재 소속과 업무 권한을 불러옵니다.');try{if(!await client.restore()){if(ctx.isCurrent())signIn();return;}if(!ctx.isCurrent())return;overview=assertSalesContext(await ctx.request('es_context',{}));if(ctx.isCurrent())await show(entry);}catch(e){if(!ctx.isCurrent()||e.name==='AbortError')return;const box=blank(host,'기업 업무를 불러오지 못했습니다',salesError(e));box.append(action('다시 확인',()=>void start()));}}
async function show(next,notice=''){
 const scope=flow.scope();entry={view:'activities',...next};history.replaceState(null,'',salesUrl(entry));
 const hero=node('section',undefined,'es-panel');hero.append(node('h1','기업 영업·성과'),node('p','거래처별 상담과 방문, 다음 연락을 이어서 관리하세요.','es-muted'));host.replaceChildren(hero);
 if(!overview?.enterprises?.length){hero.append(node('p','현재 거래처 열람 권한이 있는 기업이 없습니다. 기업 관리자에게 소속과 업무 권한을 확인해 주세요.','es-note'),anchor('기업방으로','/unified-1225/home/?room=enterprise'));return;}
 const companies=overview.enterprises,company=companies.find(e=>e.enterpriseId===entry.enterpriseId)||(!entry.enterpriseId?companies[0]:null),select=field(hero,'enterpriseId','이용할 기업',{options:{'':'기업 선택',...Object.fromEntries(companies.map(e=>[e.enterpriseId,e.name]))},value:company?.enterpriseId||'',className:'es-company'});
 select.addEventListener('change',()=>void show({view:entry.view,...(select.value?{enterpriseId:select.value}:{})}));
 if(!company){hero.append(node('p','이 주소의 기업은 현재 계정으로 이용할 수 없습니다. 위에서 현재 소속 기업을 선택해 주세요.','es-note'));return;}
 entry.enterpriseId=company.enterpriseId;history.replaceState(null,'',salesUrl(entry));
 const nav=node('nav',undefined,'es-tabs');nav.setAttribute('aria-label','기업 영업 메뉴');for(const [view,label]of [['activities','영업 활동'],['metrics','기업 성과'],['demand','병원 수요']]){const b=action(label,()=>void show({view,enterpriseId:company.enterpriseId}));b.setAttribute('aria-current',entry.view===view?'page':'false');nav.append(b);}host.append(nav);if(notice)host.append(node('p',notice,'es-note'));
 const content=node('section');host.append(content);const ctx={...scope,host:content,overview,company,entry,navigate:(next,message)=>show(next,message),reload:message=>show({...entry},message)};
 try{if(entry.view==='metrics')await renderMetrics(ctx);else if(entry.view==='demand')await renderDemand(ctx);else if(entry.activityId)await renderActivityDetail(ctx);else if(entry.create)await renderActivityForm(ctx);else await renderActivities(ctx);}catch(e){if(!ctx.isCurrent()||e.name==='AbortError')return;const box=blank(content,'내용을 확인하지 못했습니다',salesError(e));box.append(action('최신 내용 다시 확인',()=>void start()),action('활동 목록',()=>void show({view:'activities',enterpriseId:company.enterpriseId})));}
}
window.addEventListener('pagehide',()=>{flow.clear();overview=null;host.replaceChildren();});window.addEventListener('pageshow',e=>{if(e.persisted)void start();});void start();
