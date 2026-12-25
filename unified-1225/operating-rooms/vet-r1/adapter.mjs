import {ROOM_NEWS_PATH} from '../room-public-links.mjs';
// Vet-only presentation adaptation. No credentials, network, storage or role decisions.
import {template} from './template.mjs';
const direct=Object.freeze({directory:'hospitalDirectory',info:'vetInfoSearch','benefits-region':'regionalBenefits',groups:'groupLocal',applications:'applications',assistant:'assistant',promotion:'promotion',industry:'business:publicIndustry',jobs:'jobs',events:'communityEvents',campaign:'business:CAMPAIGN',free:'business:benefits',support:'support',affiliation:'organization',network:'referralNetwork','group-notice':'groupDesk'});
// Reuse the shared operating destinations; this map does not grant any server permission.
export function vetFeaturePage(feature,room){
 if(room?.kind!=='vet')return null;
 if(feature==='homepage')return room.isOwner===true?'homepage':null;
 return Object.hasOwn(direct,feature)?direct[feature]:null;
}
const publicLinks={news:ROOM_NEWS_PATH,directory:'/unified-1225/hospitals-public/',info:'/unified-1225/vet-information/search/','benefits-region':'/unified-1225/benefits/'};
export function applyVetR1(host,{room}){
 if(room.kind!=='vet')return;
 const doc=host.ownerDocument;
 const make=(tag,text,cls)=>{const n=doc.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
 const originals=[...host.querySelectorAll('[data-page]')].map(n=>n.cloneNode(true));
 const originalLinks=[...host.querySelectorAll('a[href]')].filter(n=>/^https:\/\//.test(n.getAttribute('href'))).map(n=>n.cloneNode(true));
 const switcher=host.querySelector('.workspace-switch'),profile=host.querySelector('.workspace-profile'),identity=host.querySelector('.dp-verified-identity');
 const box=make('div');box.innerHTML=template.replaceAll('신청과 참여 기록을 한곳에서','신청 조회 준비 상태 확인');const root=box.firstElementChild;
 root.removeAttribute('data-preview-only');root.removeAttribute('data-viewer-example');
 root.querySelector('#vr-preview-note')?.remove();root.querySelector('#vr-dialog')?.remove();root.querySelector('noscript')?.remove();
 root.querySelectorAll('img[src]').forEach(n=>n.src=new URL('./'+n.getAttribute('src'),import.meta.url).href);
 root.querySelectorAll('[data-vet-name]').forEach(n=>n.textContent=room.name||'수의사방');
 root.querySelector('.vr-identity small').textContent='현재 승인된 수의사방';
 const main=root.querySelector('.vr-main');main.classList.add('dp-main');main.dataset.currentPage='home';
 if(identity)root.querySelector('.vr-nav').before(identity);
 if(switcher)root.querySelector('[data-dialog="rooms"]').replaceWith(switcher);
 root.querySelectorAll('[data-dialog="rooms"]').forEach(n=>{n.removeAttribute('data-dialog');n.setAttribute('data-room-picker','');});
 if(profile)root.querySelector('[data-dialog="profile"]').replaceWith(profile);
 const notifications=root.querySelector('[data-dialog="notifications"]');notifications.removeAttribute('data-dialog');notifications.dataset.page='business:notifications';
 root.querySelectorAll('[data-feature]').forEach(button=>{
  const key=button.dataset.feature,page=vetFeaturePage(key,room);
  button.removeAttribute('data-feature');
  const status=button.closest('article,.vr-work-panel,.vr-card-footer')?.querySelector('.vr-status');
  if(key==='groups'){const panel=button.closest('.vr-community-panel');if(panel){panel.querySelector('.vr-status').textContent='현재 연결 상태 확인';panel.querySelector('p').textContent='참여한 그룹에서 동료와 소식을 나누세요. 이전에 작성한 임시 모임 기록도 확인할 수 있습니다.';}}
  if(page){button.dataset.page=page;if(status)status.textContent=key==='applications'?'개인 신청 조회 준비 중':'권한 확인 후 이용';button.title='현재 로그인으로 이용 권한을 확인합니다.';}
  else if(publicLinks[key]){const a=make('a');a.className=button.className;a.innerHTML=button.innerHTML;a.href=publicLinks[key];a.rel='noreferrer';a.referrerPolicy='no-referrer';button.replaceWith(a);if(status)status.textContent='공개 정보';}
  else{button.disabled=true;button.title='운영 연결 준비 중';button.setAttribute('aria-label',button.textContent.trim()+' · 운영 연결 준비 중');}
 });
 const career=root.querySelector('#vr-career');
 if(career){const status=career.querySelector('.vr-status'),note=career.querySelector('.vr-career-note');if(status)status.textContent='공개 채용 공고';if(note)note.textContent='공개된 채용 공고를 확인합니다. 공고 등록은 현재 소속과 권한에 따라 이용할 수 있습니다.';}
 // Main and mobile entries use the existing authenticated callbacks, not preview modals.
 root.querySelectorAll('a[href="#vr-work"],a[href="#vr-assistant"]').forEach(a=>{const b=make('button');b.type='button';b.className=a.className;b.innerHTML=a.innerHTML;b.dataset.page=a.getAttribute('href')==='#vr-work'?'applications':'assistant';a.replaceWith(b);});
 root.querySelectorAll('.vr-brand,a[href="#vr-home"]').forEach(n=>n.dataset.page='home');
 const mobileBrand=root.querySelector('.vr-mobile-brand');const mb=make('button');mb.type='button';mb.className=mobileBrand.className;mb.innerHTML=mobileBrand.innerHTML;mb.dataset.page='home';mobileBrand.replaceWith(mb);
 root.querySelectorAll('.vr-record-note').forEach(n=>{if(n.textContent.includes('실제'))n.textContent='기록은 연결된 본인 전용 화면에서 확인해 주세요.';});
 const applicationPanel=root.querySelector('.vr-work-panel [data-page="applications"]')?.closest('.vr-work-panel');
 if(applicationPanel){const copy=applicationPanel.querySelector('p');if(copy)copy.textContent='수의사 개인 명의 신청 내역은 운영 조회 연결 준비 중입니다.';const record=applicationPanel.querySelector('.vr-record-note');if(record)record.textContent='현재 표시가 신청 0건이라는 뜻은 아닙니다. 병원 명의 신청은 해당 병원 원장 권한으로 확인해 주세요.';}
 const affiliationTitle=root.querySelector('#vr-affiliation-title'),affiliationCopy=root.querySelector('#vr-affiliation-copy');
 if(affiliationTitle)affiliationTitle.textContent='내 소속과 업무 권한을 확인하세요';
 if(affiliationCopy)affiliationCopy.textContent='소속만으로 병원 관리 권한이 생기지 않습니다. 현재 승인된 소속과 부여받은 업무 권한을 확인할 수 있습니다.';
 const nav=root.querySelector('.vr-nav');
 const bottom=make('div',null,'vr-sidebar-operations');bottom.append(make('p','내 업무','vr-nav-label'));
 for(const [page,label] of [['applications','내 신청·업무'],['assistant','개인비서'],['health','건강수첩'],['vetAffiliations','소속 병원 전환']]){
  const button=make('button',label,'vr-side-link');button.type='button';button.dataset.page=page;bottom.append(button);
 }
 nav?.append(bottom);
 const details=make('details',null,'vr-live-all');details.id='vr-all-live';details.append(make('summary','전체 서비스 보기'));const list=make('div',null,'vr-live-menu');
 const seen=new Set();for(const n of originals){const key=n.dataset.page;if(!key||seen.has(key))continue;seen.add(key);n.removeAttribute('disabled');n.removeAttribute('hidden');n.removeAttribute('style');n.removeAttribute('aria-current');list.append(n);}
 for(const n of originalLinks){n.removeAttribute('target');list.append(n);}
 // Preserve personal health and explicit new routes even when not in the old main menu.
 for(const [page,label] of [['applications','내 신청·업무'],['assistant','개인비서'],['health','개인 건강수첩 · 내 반려동물']])if(!seen.has(page)){const b=make('button',label);b.type='button';b.dataset.page=page;list.append(b);}
 details.append(list);details.open=true;const allDialog=make('dialog',null,'vr-dialog vr-live-dialog');allDialog.setAttribute('aria-label','전체 서비스');const close=make('button','닫기','vr-btn');close.type='button';close.addEventListener('click',()=>allDialog.close());allDialog.append(close,details);root.append(allDialog);allDialog.addEventListener('click',event=>{if(event.target===allDialog)allDialog.close();});
 root.querySelectorAll('[data-dialog="all"]').forEach(b=>{b.removeAttribute('data-dialog');b.addEventListener('click',()=>{allDialog.showModal();close.focus();});});
 allDialog.addEventListener('click',event=>{if(event.target.closest('[data-page],a[href]'))allDialog.close();});
 const footer=root.querySelector('.vr-footer');if(footer)footer.lastElementChild.textContent='기능별 연결 상태와 이용 권한을 확인해 주세요.';
 host.querySelector('#app').replaceChildren(root);
}
