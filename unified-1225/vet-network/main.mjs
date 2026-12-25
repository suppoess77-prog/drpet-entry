import {createOnboardingClient} from '../login/client.mjs?v=20261125-session-recovery1';
import {OPERATING_ORIGIN,PUBLISHABLE_KEY} from '../config.mjs';
import {vetEntry,vetUrl,vetLogin,vetContext,vetError,intentKey} from './model.mjs?v=20261125-session-recovery1';
import {node,action,anchor,blank,renderQuestions,renderDirectory,renderAssociations,renderAdmin} from './view.mjs?v=20261220-vet-forms';
const host=document.getElementById('vet-network');let entry=vetEntry(location.href),generation=0,controller,disposers=[],pending=new Map(),storage;
try{storage=sessionStorage;}catch{storage=null;}
const client=createOnboardingClient({origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,storage,onExpire:()=>signIn('로그인이 만료되었습니다. 다시 로그인해 주세요.')});
function reset(){generation++;controller?.abort();controller=new AbortController();for(const fn of disposers)fn();disposers=[];return generation;}
function signIn(message='기존 닥터펫 계정으로 로그인하면 수의사 동료와의 질문과 연결을 이어갈 수 있습니다.'){reset();pending.clear();const box=blank(host,'수의사 네트워크에 로그인해 주세요',message);box.append(anchor('기존 계정으로 로그인',vetLogin(entry),'primary'),anchor('홈으로','/unified-1225/home/'));}
async function start(){const run=reset();blank(host,'회원 정보를 확인하고 있습니다','현재 수의사 회원 및 소모임 참여 권한을 불러옵니다.');try{if(!await client.restore()){if(run===generation)signIn();return;}if(run===generation)await show(entry);}catch(error){if(run!==generation||error.name==='AbortError')return;if((error.status===401 && error.authRequired !== false)){signIn();return;}const box=blank(host,'연결을 확인해 주세요',vetError(error));box.append(action('다시 확인',()=>void start()));}}
async function show(next,toast=''){
 const run=reset();entry={view:'questions',...next};history.replaceState(null,'',vetUrl(entry));blank(host,'네트워크를 확인하고 있습니다','현재 공개 범위와 참여 상태를 확인합니다.');const signal=controller.signal;
 try{
  const overview=vetContext(await client.communityMembership('vn_context',{}, {signal}));if(run!==generation)return;
  if(!overview.isVet&&!overview.isAdmin){const box=blank(host,'수의사 회원 공간입니다','현재 승인된 수의사 회원이 질문과 동료 프로필을 확인할 수 있습니다.');box.append(anchor('내 회원 정보','/unified-1225/home/'),anchor('내 대화·소모임','/unified-1225/community/'));return;}
  if(!overview.isVet)entry={view:'admin'};
  if(entry.view==='admin'&&!overview.isAdmin)entry={view:'questions'};
  const hero=node('header',undefined,'vn-heading');hero.append(node('h1','수의사 네트워크'),node('p','진료 분야의 질문을 나누고, 동료와 학회·모임을 연결하세요.','vn-muted'));
  const nav=node('nav',undefined,'vn-tabs');nav.setAttribute('aria-label','수의사 네트워크 메뉴');for(const[view,label]of [...(overview.isVet?[['questions','분야별 Q&A'],['directory','동료 찾기'],['associations','학회·모임']]:[]),...(overview.isAdmin?[['admin','운영 확인']]:[])]){const b=action(label,()=>void show({view}));b.setAttribute('aria-current',entry.view===view?'page':'false');nav.append(b);}
  const content=node('section');host.replaceChildren(hero,nav);if(toast)host.append(node('p',toast,'vn-announcement'));host.append(content);
  const ctx={host:content,overview,entry,client,signal,isCurrent:()=>run===generation,onDispose:fn=>disposers.push(fn),navigate:(next,message)=>show(next,message),reload:message=>show({...entry},message),request:async(op,payload={})=>{if(run!==generation)throw new DOMException('화면 변경','AbortError');try{const result=await client.communityMembership(op,payload,{signal});if(run!==generation)throw new DOMException('화면 변경','AbortError');return result;}catch(error){if((error.status===401 && error.authRequired !== false)&&run===generation)signIn();throw error;}},command:async(op,payload)=>{const key=JSON.stringify([op,payload]),intent=intentKey(pending.get(key),op,payload);pending.set(key,intent);const result=await ctx.request(op,{requestId:intent.id,...payload});pending.delete(key);return result;}};
  await ({questions:renderQuestions,directory:renderDirectory,associations:renderAssociations,admin:renderAdmin}[entry.view]||renderQuestions)(ctx);
 }catch(error){if(run!==generation||error.name==='AbortError')return;if((error.status===401 && error.authRequired !== false)){signIn();return;}const box=blank(host,'내용을 확인하지 못했습니다',vetError(error));box.append(action('다시 불러오기',()=>void show({...entry})),action('목록으로',()=>void show({view:entry.view})));}
}
window.addEventListener('pagehide',()=>{reset();pending.clear();host.replaceChildren();});window.addEventListener('pageshow',event=>{if(event.persisted)void start();});void start();
