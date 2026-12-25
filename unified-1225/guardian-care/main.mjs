import {createOnboardingClient} from '../login/client.mjs?v=20261125-session-recovery1';
import {OPERATING_ORIGIN,PUBLISHABLE_KEY} from '../config.mjs';
import {guardianRequestLoginLink} from './request-contract.mjs';
import {mountGuardianRequests} from './requests.mjs?v=20261125-session-recovery1';
import {mountClinicCare} from './health/mount.mjs?v=20261125-session-recovery1';
const host=document.getElementById('guardian-care'),query=new URLSearchParams(location.search);
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
const view=query.getAll('view').length===1&&query.get('view')==='health'?'health':'requests';
let scope={},invalid=false;for(const key of ['hospitalId','roomId'])if(query.has(key)){if(query.getAll(key).length!==1||!uuid(query.get(key)))invalid=true;else scope[key]=query.get(key).toLowerCase();}
let storage;try{storage=sessionStorage;}catch{storage=null;}
let generation=0,section=null;
const client=createOnboardingClient({origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,storage,onExpire:()=>login('로그인이 만료됐습니다. 다시 로그인해 주세요.')});
function el(tag,text,parent=host){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent.append(n);return n;}
function reset(){generation++;section?.dispose();section=null;host.replaceChildren();return generation;}
function login(message='기존 닥터펫 계정으로 로그인해 주세요.'){
  reset();el('h1','보호자 병원 접수');el('p',message);const a=el('a','로그인');a.className='primary';a.href=guardianRequestLoginLink({view,...scope});
}
async function start(){
  const run=reset();
  if(invalid){el('h1','접수할 병원을 다시 선택해 주세요');el('a','건강관리실로 돌아가기').href='https://drpet.kr/guardian/';return;}
  try{
    if(!await client.restore()){if(run===generation)login();return;}
    if(run!==generation)return;
    const top=el('header',undefined);top.className='care-top';el('h1','보호자 병원 접수',top);
    const logout=el('button','로그아웃',top);logout.addEventListener('click',()=>{void client.logout();login('로그아웃했습니다.');});
    const nav=el('nav',undefined);nav.className='care-tabs';nav.setAttribute('aria-label','병원 접수');
    for(const [key,label]of[['health','문진·사진 접수'],['requests','문의·예약 요청']]){const p=new URLSearchParams({view:key,...scope}),a=el('a',label,nav);a.href='/unified-1225/guardian-care/?'+p;if(key===view)a.setAttribute('aria-current','page');}
    const panel=el('section');panel.className='care-panel';
    const options={host:panel,client,role:'guardian',scope,isCurrent:()=>generation===run,onExpired:()=>login('로그인이 만료됐습니다. 다시 로그인해 주세요.')};
    section=view==='health'?mountClinicCare(options):mountGuardianRequests(options);
  }catch{if(run===generation)login('현재 로그인 연결을 확인하지 못했습니다. 다시 로그인해 주세요.');}
}
window.addEventListener('pagehide',()=>reset());window.addEventListener('pageshow',e=>{if(e.persisted)void start();});void start();
