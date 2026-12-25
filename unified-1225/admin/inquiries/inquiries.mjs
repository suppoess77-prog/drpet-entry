import {installManualPurge} from './manual-purge.mjs';
import {createCustomerClient} from '../../client.mjs';
const client=createCustomerClient(),by=id=>document.getElementById(id),path='/functions/v1/admin-enterprise-guest-inquiries';
let busy=false,purge=null;
const labels={CAMPAIGN:'캠페인',PARTNERSHIP:'제휴',ADVERTISING:'광고',SPONSORSHIP:'스폰서십'};
const date=v=>{if(!v)return '없음';const d=new Date(v);return Number.isNaN(d.getTime())?'확인 필요':d.toLocaleString('ko-KR',{timeZone:'Asia/Seoul'});};
function node(tag,text){const el=document.createElement(tag);el.textContent=text;return el;}
function clear(){purge?.reset();by('list').replaceChildren();by('work').hidden=true;by('login').hidden=false;by('login').reset();}
function lock(value){busy=value;for(const el of document.querySelectorAll('button'))el.disabled=value;purge?.gate();}
async function load(){purge?.reset();by('list').replaceChildren();const result=await client.request(path);if(result?.ok!==true||!Array.isArray(result?.data?.inquiries))throw Error('문의 목록 응답을 확인할 수 없습니다.');
for(const row of result.data.inquiries){if(!/^[a-f0-9-]{36}$/i.test(row.id)||!['SUBMITTED','CLOSED'].includes(row.status))continue;
const article=node('article',''),head=node('h2',row.title),dl=node('dl','');
for(const [label,value]of [['접수번호',row.id],['기업명',row.company_name],['담당자',row.contact_name],['이메일',row.email],['전화',row.phone||'미입력'],['유형',labels[row.category]||'확인 필요'],['접수일',date(row.submitted_at)],['문의내용',row.description],['상태',row.status==='CLOSED'?'상담 종료':'상담 중'],['상담 종료일',date(row.closed_at)],['삭제 대상 시각',date(row.expires_at)]])dl.append(node('dt',label),node('dd',String(value??'')));
article.append(head,dl);if(row.status==='SUBMITTED'){const btn=node('button','상담 종료 처리');btn.type='button';btn.addEventListener('click',async()=>{if(busy||!confirm('실제 상담이 종료됐나요? 종료 처리하면 지금부터 30일 후 이 문의가 삭제 대상이 됩니다.'))return;lock(true);try{const r=await client.request(path,{method:'POST',body:{action:'CLOSE',inquiryId:row.id}});if(r?.ok!==true)throw Error('종료 처리 결과를 확인할 수 없습니다.');await load();by('status').textContent='상담 종료를 저장했습니다.';}catch(e){by('status').textContent=e.message;}finally{lock(false);}});article.append(btn);}by('list').append(article);}
by('work').hidden=false;by('login').hidden=true;by('status').textContent=result.data.inquiries.length?'운영 서버에서 문의 목록을 확인했습니다.':'접수된 문의가 없습니다.';}
by('login').addEventListener('submit',async e=>{e.preventDefault();if(busy)return;lock(true);const f=by('login');try{await client.login(f.elements.email.value.trim(),f.elements.password.value);f.elements.password.value='';await load();}catch(e){clear();await client.logout();by('status').textContent=e.message;}finally{lock(false);}});
by('refresh').addEventListener('click',async()=>{if(busy)return;lock(true);try{await load();}catch(e){by('list').replaceChildren();by('status').textContent=e.message;}finally{lock(false);}});
by('logout').addEventListener('click',async()=>{clear();await client.logout();by('status').textContent='로그아웃했습니다.';});
client.setExpiryHandler(()=>{clear();by('status').textContent='로그인이 만료됐습니다. 다시 로그인해 주세요.';});
window.addEventListener('pagehide',()=>{clear();void client.logout();});

purge=installManualPurge({client,path,by,load,lock,isBusy:()=>busy});
