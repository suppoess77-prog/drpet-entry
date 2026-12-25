/* DoctorPet HOME R2: additive carousel, no backend/network/storage/auth changes.
   The existing service cards are the single source for ID, title, description,
   category and click destination. The integration page must preserve them. */
(function(){
 'use strict';
 const root=document.getElementById('dp-benefits-showcase');
 if(!root||root.dataset.mounted==='true')return;
 const cards=[...document.querySelectorAll('#benefits [data-service-card]')]
   .filter(card=>card.querySelector('[data-service]')).sort((a,b)=>Number(a.dataset.serviceCard)-Number(b.dataset.serviceCard));
 if(!cards.length){root.hidden=true;console.warn('DoctorPet slider: existing service cards not found; nothing was changed.');return;}
 root.dataset.mounted='true';
 const viewport=root.querySelector('.dp-benefits-viewport'),track=root.querySelector('.dp-benefits-track');
 const play=root.querySelector('[data-dp-play]'),prev=root.querySelector('[data-dp-prev]'),next=root.querySelector('[data-dp-next]');
 const position=root.querySelector('.dp-benefits-position'),progress=root.querySelector('.dp-benefits-progress i');
 const status=root.querySelector('[data-dp-status]'),reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 const desktop=window.matchMedia('(hover: hover) and (pointer: fine)');
 const categoryNames={operation:'동물병원 운영',information:'전문 정보',partnership:'홍보·협력',community:'동료 소통'};
 // Reuse the already loaded home photos instead of embedding or downloading duplicates.
 const homePhoto=document.querySelector('.hero-photo > img')?.getAttribute('src')||'';
 const teamPhoto=document.querySelector('#community img')?.getAttribute('src')||homePhoto;
 const promotionPhoto=document.querySelector('[data-service-card="7"] .cover img')?.getAttribute('src')||homePhoto;
 const imageSources={
  '1':homePhoto,'2':homePhoto,'3':teamPhoto,'4':teamPhoto,'5':homePhoto,
  '6':teamPhoto,'7':promotionPhoto,'8':teamPhoto,'9':teamPhoto,'10':teamPhoto,'11':homePhoto
 };
 const imagePositions={'2':'66% center','3':'24% center','4':'80% center','5':'52% center','6':'center','7':'center','8':'center','9':'75% center','10':'center','11':'40% center'};
 const arrow='';
 const slides=[];
 let autoplay=!reduced.matches,hovered=false,inView=false,raf=0,lastTime=0,direction=1,waitUntil=0,drag=null,suppressClickUntil=0,maxScroll=0,floatPosition=0;
 let destroyed=false;
 const cleanText=el=>el?el.innerText.replace(/\s+/g,' ').trim():'';
 cards.forEach(card=>{
  const id=card.dataset.serviceCard,action=card.querySelector('[data-service]');
  const slide=document.createElement('article');slide.className='dp-benefit-slide';slide.dataset.dpBenefit=id;slide.dataset.group=card.dataset.category;
  const button=document.createElement('button');button.type='button';button.className='dp-benefit-card';button.dataset.group=card.dataset.category;
  button.setAttribute('aria-label',cleanText(card.querySelector('h3'))+' 서비스 소개');
  const image=document.createElement('span');image.className='dp-benefit-image';
  const photo=document.createElement('img');photo.src=imageSources[id]||imageSources['10'];photo.alt='';photo.loading='lazy';photo.decoding='async';photo.draggable=false;image.append(photo);photo.style.objectPosition=imagePositions[id]||'center';
  if(id==='1'&&card.querySelector('.browser-frame')){
   photo.remove();const art=document.createElement('span');art.className='dp-browser-art';art.setAttribute('aria-hidden','true');art.append(card.querySelector('.browser-frame').cloneNode(true));image.append(art);
  }
  const badge=document.createElement('span');badge.className='dp-benefit-badge';badge.textContent=String(id).padStart(2,'0')+' · '+(categoryNames[card.dataset.category]||'서비스 소개');image.append(badge);
  const copy=document.createElement('span');copy.className='dp-benefit-copy';
  const cat=document.createElement('span');cat.className='dp-benefit-category';cat.textContent='DOCTORPET BENEFITS';
  const title=document.createElement('span');title.className='dp-benefit-title';title.textContent=cleanText(card.querySelector('h3'));
  const desc=document.createElement('span');desc.className='dp-benefit-description';desc.textContent=cleanText(card.querySelector('.service-body p,p'));
  const open=document.createElement('span');open.className='dp-benefit-open';open.innerHTML='<span>혜택 살펴보기</span>'+arrow;
  copy.append(cat,title,desc,open);button.append(image,copy);slide.append(button);track.append(slide);slides.push({slide,button,card,action,id});
  button.addEventListener('click',event=>{
   if(performance.now()<suppressClickUntil){event.preventDefault();event.stopPropagation();return;}
   pause('서비스 소개를 확인하는 동안 멈췄습니다.');
   const returnScroll={top:window.scrollY,left:window.scrollX};
   // Delegate to the existing action, not a newly invented route or endpoint.
   action.click();
   const dialog=document.querySelector('dialog[open]');
   if(dialog)dialog.addEventListener('close',()=>{window.scrollTo({...returnScroll,behavior:'instant'});button.focus({preventScroll:true});},{once:true});
  });
 });
 const visible=()=>slides.filter(entry=>!entry.slide.hidden);
 function hasDialog(){return Boolean(document.querySelector('dialog[open]'));}
 function canRun(){return autoplay&&!reduced.matches&&!hovered&&inView&&!document.hidden&&!drag&&!hasDialog()&&maxScroll>2;}
 function syncState(){
  const running=canRun();root.dataset.autoplay=running?'playing':autoplay?'waiting':'paused';
  play.setAttribute('aria-label',autoplay?'혜택 자동 이동 일시정지':'혜택 자동 이동 재생');
  play.innerHTML=autoplay?'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 5v14M15 5v14"/></svg><span>일시정지</span>':'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m8 5 11 7-11 7V5Z"/></svg><span>자동 재생</span>';
  play.disabled=reduced.matches||maxScroll<=2;
  play.title=reduced.matches?'기기의 동작 줄이기 설정에 따라 자동 이동을 사용하지 않습니다.':maxScroll<=2?'선택한 혜택이 한 화면에 모두 표시됩니다.':autoplay?'읽거나 조작할 때 자동 이동이 멈춥니다.':'천천히 자동으로 이동합니다.';
  if(running&&!raf){lastTime=0;floatPosition=viewport.scrollLeft;raf=requestAnimationFrame(tick);}
  else if(!running&&raf){cancelAnimationFrame(raf);raf=0;lastTime=0;}
 }
 function updatePosition(){
  const entries=visible(),r=viewport.getBoundingClientRect();let index=entries.findIndex(entry=>entry.slide.getBoundingClientRect().right>r.left+40);if(index<0)index=Math.max(0,entries.length-1);
  position.textContent=String(entries.length?index+1:0).padStart(2,'0')+' / '+String(entries.length).padStart(2,'0');
  prev.disabled=viewport.scrollLeft<=1;next.disabled=viewport.scrollLeft>=maxScroll-1;
  const segment=Math.min(1,viewport.clientWidth/Math.max(viewport.scrollWidth,1));
  progress.style.width=(segment*100)+'%';progress.style.transform='translateX('+(maxScroll?viewport.scrollLeft/maxScroll*(1-segment)/segment*100:0)+'%)';
 }
 function measure(){
  root.style.setProperty('--dp-view-width',document.documentElement.clientWidth+'px');
  maxScroll=Math.max(0,viewport.scrollWidth-viewport.clientWidth);updatePosition();syncState();
 }
 function tick(time){
  raf=0;if(!canRun()){lastTime=0;return;}
  if(lastTime&&time>=waitUntil){
   const delta=Math.min(45,time-lastTime)*0.032; // 32px/sec, independent of display refresh rate.
   const current=floatPosition;
   if(direction>0&&current>=maxScroll-1){direction=-1;waitUntil=time+1500;}
   else if(direction<0&&current<=1){direction=1;waitUntil=time+1500;}
   else {floatPosition=Math.min(maxScroll,Math.max(0,current+direction*delta));viewport.scrollLeft=floatPosition;}
  }
  lastTime=time;updatePosition();raf=requestAnimationFrame(tick);
 }
 function pause(message){autoplay=false;if(message)status.textContent=message;syncState();}
 function step(multiplier){
  pause('좌우 버튼으로 이동했습니다.');
  const first=visible()[0],stride=first?first.slide.getBoundingClientRect().width+parseFloat(getComputedStyle(track).gap||'20'):310;
  viewport.scrollBy({left:stride*multiplier,behavior:reduced.matches?'instant':'smooth'});
 }
 prev.addEventListener('click',()=>step(-1));next.addEventListener('click',()=>step(1));
 play.addEventListener('click',()=>{if(reduced.matches||maxScroll<=2)return;autoplay=!autoplay;status.textContent=autoplay?'자동 이동을 시작합니다.':'자동 이동을 멈췄습니다.';syncState();});
 viewport.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hovered=true;syncState();}});
 viewport.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){hovered=false;syncState();}});
 viewport.addEventListener('focusin',()=>pause('키보드로 혜택을 탐색하는 동안 멈췄습니다.'));
 viewport.addEventListener('keydown',e=>{
  if(e.target!==viewport)return;
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(e.key==='ArrowRight'?1:-1);}
  else if(e.key==='Home'||e.key==='End'){e.preventDefault();pause();viewport.scrollTo({left:e.key==='Home'?0:maxScroll,behavior:reduced.matches?'instant':'smooth'});}
 });
 viewport.addEventListener('scroll',updatePosition,{passive:true});
 viewport.addEventListener('wheel',()=>pause(),{passive:true});
 viewport.addEventListener('touchstart',()=>pause('손가락으로 좌우로 넘겨보세요.'),{passive:true});
 viewport.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='mouse'||e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:viewport.scrollLeft,moved:false};
 });
 viewport.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.moved&&Math.abs(dx)>7&&Math.abs(dx)>Math.abs(dy)){
   drag.moved=true;pause('마우스로 혜택을 넘겼습니다.');viewport.classList.add('dp-dragging');viewport.setPointerCapture(e.pointerId);
  }
  if(drag.moved){e.preventDefault();viewport.scrollLeft=drag.left-dx;}
 });
 function endDrag(e){
  if(!drag||e.pointerId!==drag.id)return;
  if(drag.moved){suppressClickUntil=performance.now()+250;try{viewport.releasePointerCapture(e.pointerId);}catch{}}
  drag=null;viewport.classList.remove('dp-dragging');syncState();
 }
 window.addEventListener('pointerup',endDrag);window.addEventListener('pointercancel',endDrag);
 const dialogObserver=new MutationObserver(syncState);document.querySelectorAll('dialog').forEach(dialog=>dialogObserver.observe(dialog,{attributes:true,attributeFilter:['open']}));
 const intersection=new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;syncState();},{threshold:.15});intersection.observe(viewport);
 const resizeObserver=new ResizeObserver(()=>{if(!destroyed)measure();});resizeObserver.observe(document.documentElement);resizeObserver.observe(viewport);
 document.addEventListener('visibilitychange',syncState);
 reduced.addEventListener('change',()=>{if(reduced.matches)autoplay=false;measure();});
 if(reduced.matches)status.textContent='동작 줄이기 설정: 좌우 버튼으로 혜택을 살펴보세요.';
 else if(!desktop.matches)status.textContent='천천히 자동 이동합니다. 손가락으로 넘기거나 일시정지를 누르면 멈춥니다.';
 else status.textContent='천천히 자동 이동합니다. 카드 위에 마우스를 올리면 잠시 멈춥니다.';
 // Diagnostic state is local-only; no personal data, requests, or persistence.
 root.getCarouselState=()=>({total:slides.length,visible:visible().map(s=>s.id),autoplay,playing:canRun(),direction,maxScroll,position:viewport.scrollLeft,reducedMotion:reduced.matches});
 measure();
})();
