export const ownerHeroImages={
 'hospital-3':'01','hospital-6':'02','hospital-14':'06','hospital-1':'07','hospital-2':'06','hospital-5':'10',
 marketplace:'11','shared-jobs':'11','shared-events':'10',regional:'09',directory:'05','vet-info':'08','hospital-13':'06'
};
export function mountOwnerHeroCarousel(figure){
 const carousel=figure?.querySelector('[data-dr-hero-carousel]');
 const win=figure?.ownerDocument.defaultView;
 if(!carousel||carousel.dataset.mounted||!win?.matchMedia)return;
 carousel.dataset.mounted='true';
 const desktop=win.matchMedia('(min-width:901px)');
 const reduce=win.matchMedia('(prefers-reduced-motion: reduce)');
 const slides=[...carousel.querySelectorAll('[data-dr-hero-slide]')];
 if(!slides.length)return;
 slides.forEach(slide=>{const link=slide.querySelector('.dr-hero-slide-link');if(link&&!link.disabled)slide.addEventListener('click',event=>{if(!link.contains(event.target))link.click();});});
 const toggle=carousel.querySelector('[data-dr-hero-toggle]');
 const indexLabel=carousel.querySelector('[data-dr-hero-index]');
 let i=0,timer=0,seen=!win.IntersectionObserver,paused=false,hovered=false,focused=false;
 const stop=()=>win.clearTimeout(timer);
 function schedule(){
  stop();if(!desktop.matches||reduce.matches||!seen||paused||hovered||focused)return;
  timer=win.setTimeout(()=>{if(carousel.isConnected)show(i+1);else teardown();},4800);
 }
 function show(next){
  const previous=i;i=(next+slides.length)%slides.length;
  const slide=slides[i],img=slide.querySelector('img');
  if(img&&!img.hasAttribute('src'))img.src=img.dataset.src;
  slides.forEach((node,n)=>{node.hidden=n!==i;node.classList.remove('dr-hero-slide-enter');});
  if(previous!==i&&!reduce.matches)slide.classList.add('dr-hero-slide-enter');
  indexLabel.textContent=String(i+1).padStart(2,'0')+' / '+String(slides.length);
  schedule();
 }
 const refresh=()=>{
  if(!carousel.isConnected){teardown();return;}
  if(!desktop.matches){carousel.hidden=true;delete figure.dataset.carouselActive;stop();return;}
  carousel.hidden=false;figure.dataset.carouselActive='true';toggle.hidden=reduce.matches;
  show(i);
 };
 const view=win.IntersectionObserver?new win.IntersectionObserver(([entry])=>{
  if(!carousel.isConnected){teardown();return;}seen=entry.isIntersecting;schedule();
 },{threshold:.25}):null;
 function teardown(){stop();view?.disconnect();desktop.removeEventListener?.('change',refresh);reduce.removeEventListener?.('change',refresh);}
 desktop.addEventListener?.('change',refresh);reduce.addEventListener?.('change',refresh);view?.observe(figure);
 carousel.addEventListener('pointerenter',()=>{hovered=true;stop();});
 carousel.addEventListener('pointerleave',()=>{hovered=false;schedule();});
 carousel.addEventListener('focusin',()=>{focused=true;stop();});
 carousel.addEventListener('focusout',event=>{if(!carousel.contains(event.relatedTarget)){focused=false;schedule();}});
 carousel.querySelector('[data-dr-hero-prev]').addEventListener('click',()=>show(i-1));
 carousel.querySelector('[data-dr-hero-next]').addEventListener('click',()=>show(i+1));
 toggle.addEventListener('click',()=>{paused=!paused;toggle.textContent=paused?'재생':'일시정지';toggle.setAttribute('aria-label',paused?'자동 넘김 재생':'자동 넘김 일시정지');schedule();});
 refresh();
}
