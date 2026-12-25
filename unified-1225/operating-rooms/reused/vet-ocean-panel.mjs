// Presentation-only local media: no account data, storage, embeds or analytics.
// Seven licensed local nature clips. See assets/healing-weekly-SOURCES.json.
import {WEEKDAY_MEDIA,selectWeekdayMedia,millisecondsToNextKstDay} from './vet-weekday-media.mjs';
export function vetOceanPanel(){
 return '<div class="vet-sidebar-companion vet-ocean-companion"><span><section class="vet-sidebar-landscape vet-ocean-panel" aria-label="자연 휴식 영상"><video muted loop playsinline preload="none" aria-label="자연 휴식 영상"></video></section></span></div>';
}
let active=null,release=()=>{};
export function bindVetOceanPanel(root){
 const host=root?.querySelector?.('.vet-ocean-panel');
 if(host===active)return;release();active=host;if(!host)return;
 const video=host.querySelector('video'),doc=host.ownerDocument,win=doc.defaultView;
 const pc=win.matchMedia('(min-width:768px)'),reduced=win.matchMedia('(prefers-reduced-motion:reduce)');
 let loaded=false,failed=false,blocked=false,disposed=false,inView=false,media=selectWeekdayMedia(WEEKDAY_MEDIA),dayTimer=null,generation=0;
 const available=()=>pc.matches&&inView&&host.getBoundingClientRect().height>0&&!doc.hidden&&host.isConnected;
 const sync=()=>{
  if(disposed)return;
  const selected=selectWeekdayMedia(WEEKDAY_MEDIA);
  if(selected!==media){generation++;media=selected;loaded=false;failed=false;blocked=false;video.pause();video.removeAttribute('src');video.removeAttribute('poster');video.load();}
  host.setAttribute('aria-label',media.label+' 휴식 영상');video.setAttribute('aria-label',media.label+' 영상');
  const ready=available();
  if(ready&&!video.poster)video.poster=media.poster;
  if(!ready||reduced.matches||failed||blocked){video.pause();return;}
  if(!loaded){video.muted=true;video.defaultPlaybackRate=media.theme==='sea'?.5:1;video.src=media.src;video.playbackRate=video.defaultPlaybackRate;video.preload='metadata';loaded=true;}
  const attempt=generation,p=video.play();p?.catch(error=>{if(disposed||attempt!==generation||error?.name==='AbortError'||!available())return;blocked=true;video.pause();video.removeAttribute('src');video.load();});
 };
 const error=()=>{failed=true;video.pause();video.removeAttribute('src');video.load();};
 const motion=()=>{if(reduced.matches){video.pause();video.removeAttribute('src');video.load();loaded=false;}sync();};
 video.addEventListener('error',error);doc.addEventListener('visibilitychange',sync);pc.addEventListener('change',sync);reduced.addEventListener('change',motion);
 const sizeObserver=new win.ResizeObserver(sync);sizeObserver.observe(host);
 const viewportObserver=new win.IntersectionObserver(entries=>{inView=entries.some(e=>e.isIntersecting);sync();});viewportObserver.observe(host);
 const scheduleDay=()=>{win.clearTimeout(dayTimer);dayTimer=win.setTimeout(()=>{sync();scheduleDay();},millisecondsToNextKstDay()+25);};scheduleDay();
 sync();
 release=()=>{disposed=true;win.clearTimeout(dayTimer);video.pause();sizeObserver.disconnect();viewportObserver.disconnect();video.removeEventListener('error',error);doc.removeEventListener('visibilitychange',sync);pc.removeEventListener('change',sync);reduced.removeEventListener('change',motion);};
}
