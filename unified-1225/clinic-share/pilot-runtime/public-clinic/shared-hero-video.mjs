const folder='/unified-1225/assets/clinic-homepage/shared-video/';
export function mountSharedHeroVideo(doc,root,media) {
  // No verified response means keep the existing picture, and own pictures always win.
  if (!Array.isArray(media?.photos) || media.photos.length !== 0) return false;
  const hero=root?.querySelector('.hero.default-photo .hero-media');
  if(!hero || hero.querySelector('video')) return false;
  const player=doc.createElement('video');
  player.className='clinic-hero-video';
  player.setAttribute('aria-label','메인 영상');
  player.defaultMuted=true;player.muted=true;player.playsInline=true;player.controls=true;
  player.autoplay=!doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  player.loop=false;
  player.preload=player.autoplay?'auto':'none';
  player.poster=folder+'poster.jpg';
  const replay=doc.createElement('button');
  replay.type='button';replay.className='clinic-hero-replay';replay.textContent='다시 보기';replay.hidden=true;
  const kept=[...hero.querySelectorAll('.hero-image,.photo-caption,.image-fallback')].map(node=>[node,node.hidden]);
  for(const [node] of kept) node.hidden=true;
  player.addEventListener('ended',()=>{replay.hidden=false;});
  player.addEventListener('play',()=>{replay.hidden=true;});
  replay.addEventListener('click',()=>{
    player.currentTime=0;
    player.play().then(()=>player.focus()).catch(()=>{replay.hidden=false;});
  });
  player.addEventListener('error',()=>{
    for(const [node,hidden] of kept)node.hidden=hidden;
    hero.classList.remove('hero-video-media');
    player.remove();replay.remove();
  },{once:true});
  hero.classList.add('hero-video-media');hero.append(player,replay);
  player.src=folder+'doctorpet.mp4';
  return true;
}
