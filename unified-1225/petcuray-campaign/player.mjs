const dialog=document.querySelector('#campaign-player');
if(dialog&&typeof dialog.showModal==='function'){
 const title=dialog.querySelector('h2'),player=dialog.querySelector('.player-frame'),fallback=dialog.querySelector('.player-fallback');
 let previous=null;
 for(const link of document.querySelectorAll('.poster')){
  link.addEventListener('click',event=>{
   if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   const id=new URL(link.href).searchParams.get('v');
   if(!/^[A-Za-z0-9_-]{11}$/.test(id??''))return;
   event.preventDefault();previous=link;title.textContent=link.closest('article').querySelector('h3').textContent;fallback.href=link.href;
   const iframe=document.createElement('iframe');iframe.title=title.textContent;iframe.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';iframe.allowFullscreen=true;iframe.referrerPolicy='strict-origin-when-cross-origin';iframe.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1';
   player.replaceChildren(iframe);dialog.showModal();
  });
 }
 dialog.querySelector('button').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{player.replaceChildren();previous?.focus();previous=null;});
}
