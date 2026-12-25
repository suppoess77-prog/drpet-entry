export const TRIAL_ORIGIN='https://drpet.kr';
export const TRIAL_STORE='doctorpet.community.trial.sessions.v1';
export const TRIAL_CURRENT='doctorpet.community.trial.current.v1';
export const trialElement=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;};
export function trialButton(text,action,cls='trial-button'){const b=trialElement('button',text,cls);b.type='button';if(action)b.addEventListener('click',action);return b;}
export function trialLink(text,href,cls='trial-button'){const a=trialElement('a',text,cls);a.href=href;return a;}
export function newTrialToken(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');}
export function readTrialSessions(storage){try{const rows=JSON.parse(storage?.getItem(TRIAL_STORE)||'[]');return Array.isArray(rows)?rows.filter(r=>r&&/^[0-9a-f-]{36}$/i.test(r.sessionId||'')&&(/^[a-f0-9]{64}$/.test(r.guestToken||'')||/^[0-9a-f-]{36}$/i.test(r.claimedRoomId||''))).slice(-20):[];}catch{return [];}}
export function saveTrialSession(storage,row){if(typeof storage?.setItem!=='function')return false;const all=readTrialSessions(storage).filter(r=>r.sessionId!==row.sessionId);all.push(row);try{storage?.setItem(TRIAL_STORE,JSON.stringify(all.slice(-20)));storage?.setItem(TRIAL_CURRENT,row.sessionId);return true;}catch{return false;}}
const messages={COMMUNITY_TRIAL_UNAVAILABLE:'체험 기간이 끝났거나 초대한 분이 이용을 종료했습니다. 초대 링크와 참여 상태를 확인해 주세요.',COMMUNITY_TRIAL_KIND_REQUIRED:'기업 전용 초대입니다. 참여 유형에서 기업 담당자를 선택해 주세요.',COMMUNITY_TRIAL_REQUEST_CONFLICT:'이미 접수된 참여 정보가 있습니다. 처음 입력한 정보로 다시 확인해 주세요.',TRIAL_BAD_INPUT:'이름과 참여 유형, 첨부 내용을 확인해 주세요.',COMMUNITY_TRIAL_EXPIRED:'체험 이용 기간이 끝났습니다. 회원가입·승인 후 대화 연결을 확인해 주세요.',COMMUNITY_TRIAL_REVOKED:'초대한 운영자가 이 체험의 이용을 종료했습니다.',COMMUNITY_TRIAL_CONTACT_ALREADY_CONNECTED:'이미 연결된 정식 대화가 있습니다. 내 기업 목록에서 기존 대화를 열어 주세요.',TRIAL_ALREADY_CLAIMED:'정식 회원 대화로 연결되었습니다.',TRIAL_MESSAGE_LIMIT:'오늘의 체험 메시지 한도에 도달했습니다.',TRIAL_MEDIA_LIMIT:'체험 첨부는 파일당 5 MB, 전체 10개까지입니다.',TRIAL_MEDIA_TYPE:'체험에서는 사진, 음성, PDF 파일을 올릴 수 있습니다.',COMMUNITY_TRIAL_KIND_FORBIDDEN:'이 초대의 회원 유형과 선택한 유형을 확인해 주세요.'};
export async function trialFetch(path,{body,headers={},blob=false,signal}={}){
 let response;try{response=await fetch(TRIAL_ORIGIN+'/api/community/trial/'+path,{method:blob?'GET':'POST',headers:body instanceof Blob?headers:{'content-type':'application/json',...headers},body:blob?undefined:body instanceof Blob?body:JSON.stringify(body??{}),credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:signal??AbortSignal.timeout(body instanceof Blob?120000:20000)});}catch(error){if(error.name==='AbortError')throw error;throw Error('연결을 확인하고 다시 시도해 주세요.');}
 if(!response.ok){const data=await response.json().catch(()=>({}));const e=Error(messages[data.error]||({401:'정상 회원 계정으로 로그인해 주세요.',403:'초대 기간이나 참여 권한을 확인해 주세요.',409:'현재 대화 상태를 다시 확인해 주세요.',413:'파일 크기를 줄여 주세요.',429:'요청이 많습니다. 잠시 뒤 다시 시도해 주세요.'}[response.status]||'체험 대화를 처리하지 못했습니다.'));e.status=response.status;e.code=data.error;e.details=data.details;throw e;}
 return blob?response.blob():response.json();
}
export function trialAttachment(file,download,urls){
 const box=trialElement('div',undefined,'trial-attachment');const b=trialButton((file.name||'첨부 파일')+' · '+Math.max(1,Math.round((file.size||0)/1024))+' KB',async()=>{
  if(b.disabled)return;b.disabled=true;
  try{const blob=await download(file),url=URL.createObjectURL(blob);urls.add(url);if((file.type||'').startsWith('audio/')){const audio=trialElement('audio');audio.controls=true;audio.src=url;box.append(audio);b.remove();}else if((file.type||'').startsWith('image/')){const img=trialElement('img');img.alt=file.name||'첨부 사진';img.src=url;box.append(img);b.remove();}else{const a=trialElement('a');a.href=url;a.download=file.name||'자료';a.click();b.disabled=false;}}
  catch(error){b.disabled=false;let status=box.querySelector('[role=status]');if(!status){status=trialElement('p');status.setAttribute('role','status');box.append(status);}status.textContent=error.message;}
 },'trial-file');box.append(b);return box;
}
export function renderTrialMessages(container,rows,personId,download,urls){
 const present=new Map([...container.querySelectorAll('article[data-message-id]')].map(node=>[node.dataset.messageId,node]));
 if(!rows.length){container.replaceChildren(trialElement('p','첫 인사를 남겨 보세요. 대화는 닥터펫 서버에 저장됩니다.','trial-empty'));return;}
 container.querySelector('.trial-empty')?.remove();const keep=new Set(rows.map(row=>row.id));for(const [id,node]of present)if(!keep.has(id))node.remove();
 for(let index=0;index<rows.length;index++){const row=rows[index];let article=present.get(row.id);if(!article){article=trialElement('article',undefined,'trial-message'+(row.personId===personId?' mine':''));article.dataset.messageId=row.id;article.append(trialElement('strong',row.senderName||'참여자'));const bubble=trialElement('div',undefined,'trial-bubble');if(row.text)bubble.append(trialElement('p',row.text));for(const file of row.attachments||[])bubble.append(trialAttachment(file,download,urls));article.append(bubble,trialElement('time',new Date(row.createdAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})));}const target=container.children[index];if(target!==article)container.insertBefore(article,target||null);}
}
export const signupHref=kind=>'/unified-1225/signup-review/?role='+(kind==='ENTERPRISE'?'ENTERPRISE_USER':'VET');
export function trialBenefits(kind){
 const details=trialElement('details',undefined,'trial-benefits'),summary=trialElement('summary','가입하면 더 많은 혜택을 이용할 수 있어요');details.append(summary);
 const ul=trialElement('ul');for(const text of kind==='ENTERPRISE'?['우리 기업 홍보 홈페이지 무료 제작·관리','인플루언서 홍보 지원 신청 · 캠페인별 조건 적용','기업 소모임 개설과 거래처 대화 관리','공동구매·광고·스폰서 신청 · 별도 승인']:['동료·기업을 초대하고 내 소모임 운영','동물병원 회원의 무료 병원 홈페이지','인플루언서 홍보 지원 신청 · 캠페인별 조건 적용','일정·자료 모음과 수의정보·지원사업 활용'])ul.append(trialElement('li',text));details.append(ul,trialLink('무료 회원가입',signupHref(kind),'trial-button primary'));details.append(trialElement('p','기존 회원 승인 정책과 서비스별 지원 조건을 적용합니다.','trial-note'));return details;
}
