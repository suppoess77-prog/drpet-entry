export function mountPresentation(root,{onApplications,isCurrent=()=>true,hospitalOnly=false}={}){
  const $ = s => root.querySelector(s);
  const $$ = s => [...root.querySelectorAll(s)];
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dialog = $('#dp7-dialog');
  let lastTrigger = null;
  let mode = 'hospital';
  const icons = {
    pin: '<svg class="dp7-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    check: '<svg class="dp7-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m5 12 4 4L19 6"/></svg>'
  };
  function el(tag,text,cls) {
    const e=document.createElement(tag);
    if(text!=null)e.textContent=text;
    if(cls)e.className=cls;
    return e;
  }
  function scrollToTarget(id,focus=false){
    const e=document.getElementById(id); if(!e)return;
    e.scrollIntoView({behavior:reduced()?'auto':'smooth',block:'start'});
    if(focus){const target=e.querySelector('h2')||e;target.setAttribute('tabindex','-1');target.focus({preventScroll:true});}
  }
  function openDialog(title,build,trigger,label='preview') {
    lastTrigger=trigger||document.activeElement;
    $('#dp7-dialog-title').textContent=title;
    $('#dp7-dialog-label').textContent=label==='preview'?'디자인 확인 · 실제 접수 아님':label;
    const host=$('#dp7-dialog-content');host.replaceChildren();build(host);
    if(!dialog.open)dialog.showModal();
    $('#dp7-dialog-title').focus();
  }
  function note(host,text){host.append(el('p',text,'dp7-dialog-status'));}
  function action(label,fn,cls='dp7-btn outline'){
    const b=el('button',label,cls);b.type='button';
    b.addEventListener('click',()=>{dialog.close();requestAnimationFrame(fn);});return b;
  }
  $$('.dp7-close').forEach(b=>b.addEventListener('click',()=>dialog.close()));
  dialog.addEventListener('close',()=>{if(lastTrigger?.isConnected)lastTrigger.focus({preventScroll:true});});
  function showApplications(trigger){if(isCurrent())onApplications?.();}
  function showGuide(trigger){openDialog('서비스 이용 안내',host=>{note(host,'기존 공개 명단과 병원 명의 홍보 신청을 연결합니다.');if(!hospitalOnly)host.append(el('p','수의사 개인 권한만으로 병원 명의 신청이 허용되지는 않습니다. 기업 명의 접수는 운영 연결 준비 중입니다.'));},trigger,'이용 안내');}
  function membershipGuide(type,trigger){
    const titles={
      'join-enterprise':'기업 가입 안내',
      'enter-enterprise':'기업관 입점 안내',
      'enterprise-paths':'기업 가입·입점과 무료 홍보',
      'vet':'수의사방에서 이용하는 방법',
      'join-hospital':'동물병원 가입 안내'
    };
    openDialog(titles[type],host=>{
      note(host,'가입·입점·신청은 별도 절차입니다. 이 안내는 계정·권한을 변경하지 않습니다.');
      if(type==='vet'){
        host.append(el('p','수의사방에서도 서포터즈 정보와 병원 홍보 혜택을 살펴볼 수 있습니다. 병원 명의 신청은 해당 병원의 실제 신청 권한이 있는 경우에만 기존 병원 신청 경로로 연결합니다.'));
        host.append(el('p','신청 권한이 없다면 병원 원장님이나 권한 있는 담당자에게 신청을 요청하세요. 이 안내는 새 병원 권한이나 수의사 개인 신청 기능을 만드는 절차가 아닙니다.'));
        host.append(action('병원 홍보 신청 화면 살펴보기',()=>setMode('hospital',true)));
      }else if(type==='join-hospital'){
        host.append(el('div','기존 원장 가입 신청 → 관리자 승인 → 본인 병원·방 연결 → 신청 권한 확인 → 병원 무료 홍보 신청','dp7-dialog-route'));
        host.append(el('p','기존 가입 기준과 병원 명의 확인을 보존합니다. 이 안내만으로 가입·승인이 완료되는 것은 아닙니다.'));
      }else{
        if(type==='join-enterprise'){
          host.append(el('p','닥터펫 기업회원으로 가입해 제품·서비스를 알릴 무료 홍보 혜택을 준비하세요. 기업방의 실제 이용은 기존 관리자 승인과 권한 기준을 따릅니다.'));
          host.append(el('div','기업 가입·입점·홍보 신청 운영 연결 준비 중','dp7-dialog-route'));
        }else if(type==='enter-enterprise'){
          host.append(el('p','기업관에서 브랜드·제품·서비스를 소개하고 병원과의 협력 기회를 살펴보세요. 가입과 입점은 별도 절차이며, 실제 입점 신청 경로·조건·노출 범위를 확인한 뒤 연결합니다.'));
          host.append(el('div','기업 계정·권한 확인 → 기존 입점 안내·신청 → 입점 상태 확인 → 확인된 범위로 브랜드 소개','dp7-dialog-route'));
          host.append(el('p','기본 무료 홍보를 이용하기 위해 유료 입점을 강제하는 흐름이 아닙니다. 입점비·우선 배정·추가 노출 혜택을 새로 확정하지 않았습니다.'));
        }else{
          host.append(el('p','아직 가입 전이라면 기업 가입 안내부터, 이미 가입·입점했다면 기업 무료 홍보 신청부터 살펴보세요. 기업관 입점은 브랜드 소개와 협력을 넓히는 별도 선택입니다.'));
        }
        host.append(el('p','가입 기업과 입점 기업 모두 기본 홍보 지원 대상이라는 대표의 방향을 반영했습니다. 실제 신청에는 기업 승인·명의·신청 권한 및 활동 조건 확인이 필요합니다.'));
        const actions=el('div',null,'dp7-dialog-options');
        actions.append(action('기업 무료 홍보 신청 화면 보기',()=>setMode('enterprise',true),'dp7-btn primary'),action('가입·입점 안내 구역 보기',()=>scrollToTarget('dp7-business',true)));host.append(actions);
      }
    },trigger,'기존 가입·입점·권한 경로 연결 전');
  }
  $$('[data-dialog]').forEach(b=>b.addEventListener('click',()=>{
    const key=b.dataset.dialog;
    if(!isCurrent())return;
    if(key==='applications')showApplications(b);else if(key==='guide')showGuide(b);else membershipGuide(key,b);
  }));
  const menu=$('#dp7-mobile-menu'),menuButton=$('.dp7-menu-btn');
  function closeMenu(){menu.hidden=true;menuButton.setAttribute('aria-expanded','false');menuButton.setAttribute('aria-label','메뉴 열기');}
  menuButton.addEventListener('click',()=>{const expanded=menuButton.getAttribute('aria-expanded')==='true';menu.hidden=expanded;menuButton.setAttribute('aria-expanded',String(!expanded));menuButton.setAttribute('aria-label',expanded?'메뉴 열기':'메뉴 닫기');});
  menu.querySelectorAll('a,button').forEach(a=>a.addEventListener('click',closeMenu));
  root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){closeMenu();menuButton.focus();}});
  $$('a[href^="#dp7-"]').forEach(a=>a.addEventListener('click',e=>{
    const target=document.getElementById(a.hash.slice(1));if(!target)return;
    e.preventDefault();scrollToTarget(target.id,false);
  }));
  const forms=hospitalOnly?{hospital:$('#dp7-hospital-form')}:{hospital:$('#dp7-hospital-form'),enterprise:$('#dp7-enterprise-form')};
  const aside={
    hospital:{title:'우리 병원의 좋은 경험,\n무료 홍보로 이어가요.',copy:'병원이 제공할 검진·체험과 알리고 싶은 이야기를 준비하세요. 닥터펫이 기존 서포터즈 연결을 돕습니다.',points:['기본 홍보·매칭 지원 무료','검진·체험은 병원에서 제공','병원 권한 확인 후 신청 연결']},
    enterprise:{title:'우리 브랜드의 좋은 가치,\n무료 홍보로 만나게 해요.',copy:'가입 기업도, 입점 기업도. 알리고 싶은 제품·서비스와 제공할 체험을 준비해 기존 서포터즈와의 협력을 시작하세요.',points:['기업도 기본 홍보 지원 무료','제품·서비스 제공 범위 협의','기업 승인·신청 권한 유지']}
  };
  function setMode(next,scroll=false){
    if(!isCurrent()||!Object.hasOwn(forms,next))return;
    mode=next;
    for(const k of Object.keys(forms))$('#dp7-'+k+'-panel').hidden=k!==next;
    $$('[data-form-tab]').forEach(b=>{const selected=b.dataset.formTab===next;b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;});
    $('#dp7-aside-title').replaceChildren();aside[next].title.split('\n').forEach((line,i)=>{if(i)$('#dp7-aside-title').append(document.createElement('br'));$('#dp7-aside-title').append(document.createTextNode(line));});
    $('#dp7-aside-copy').textContent=aside[next].copy;
    const ul=$('#dp7-aside-points');ul.replaceChildren();aside[next].points.forEach(t=>{const li=el('li');li.innerHTML=icons.check;li.append(document.createTextNode(t));ul.append(li);});
    root.dataset.activeSubject=next;
    if(scroll)scrollToTarget('dp7-apply',true);
  }
  $$('[data-apply]').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.apply,true)));
  $$('[data-form-tab]').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.formTab)));
  $('.dp7-apply-tabs')?.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    const tabs=$$('[data-form-tab]'),i=tabs.indexOf(document.activeElement);if(i<0)return;e.preventDefault();
    const next=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
    tabs[next].focus();setMode(tabs[next].dataset.formTab);
  });
  setMode('hospital');
 return {setMode};
}
