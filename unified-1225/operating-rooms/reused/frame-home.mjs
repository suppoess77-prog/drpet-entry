// FRAME-01: presentation-only values approved on 2026-10-18.
// These are not a live member aggregation. No fetch, storage or business writes.
export const FRAME_COUNTS=Object.freeze([
 Object.freeze({key:'hospital',label:'동물병원 가입',value:3744}),
 Object.freeze({key:'vet',label:'수의사 가입',value:7457}),
 Object.freeze({key:'enterprise',label:'입점기업',value:1247}),
 Object.freeze({key:'group',label:'개설 그룹',value:2458})
]);
const format=n=>Math.round(n).toLocaleString('ko-KR');
// Reuses the enterprise dashboard cubic ease-out count-up curve.
export const networkEase=p=>1-(1-Math.max(0,Math.min(1,p)))**3;
export function networkHeader(){return `<div class="frame-network" data-count-source="unconnected" role="group" aria-label="플랫폼 네트워크"><div class="frame-network-viewport" tabindex="0" role="group" aria-label="플랫폼 가입 집계 연결 전"><div class="frame-network-track">${FRAME_COUNTS.map(c=>`<span class="frame-network-item" aria-label="${c.label} 집계 연결 전"><span aria-hidden="true">${c.label}</span><strong aria-hidden="true">집계 연결 전</strong></span>`).join('')}</div></div><span class="frame-network-hint" aria-hidden="true">↔</span></div>`;}
export function networkFrame(elapsed){const t=Math.max(0,elapsed)%10000;return {progress:networkEase(t/1600),opacity:t<250?.35+.65*t/250:t>9700?1-.65*(t-9700)/300:1};}
let stopCounter=null;
export function bindFrameCounter(root,env=globalThis){
 stopCounter?.();stopCounter=null;
 const host=root.querySelector('.dp-frame01 .frame-network'),nodes=[...(host?.querySelectorAll('[data-frame-count]')||[])];if(!nodes.length)return;
 const motion=env.matchMedia?.('(prefers-reduced-motion: reduce)'),doc=host.ownerDocument;
 const settle=()=>{nodes.forEach(n=>n.textContent=format(Number(n.dataset.frameCount)));host.style.opacity='1';};
 if(!motion||!env.requestAnimationFrame){settle();return;}
 let frame=0,start=null,closed=false;
 const cancel=()=>{env.cancelAnimationFrame?.(frame);frame=0;start=null;};
 const tick=now=>{if(closed)return;if(!host.isConnected){stop();return;}if(doc.hidden||motion.matches){cancel();settle();return;}if(start===null)start=now;const f=networkFrame(now-start);nodes.forEach(n=>n.textContent=format(Number(n.dataset.frameCount)*f.progress));host.style.opacity=String(f.opacity);frame=env.requestAnimationFrame(tick);};
 const resume=()=>{cancel();settle();if(!doc.hidden&&!motion.matches)frame=env.requestAnimationFrame(tick);};
 const stop=()=>{if(closed)return;closed=true;cancel();settle();motion.removeEventListener?.('change',resume);doc.removeEventListener('visibilitychange',resume);if(stopCounter===stop)stopCounter=null;};
 motion.addEventListener?.('change',resume);doc.addEventListener('visibilitychange',resume);stopCounter=stop;resume();return stop;
}
export function composeFrameHome(root){
 const shell=root.querySelector('.dp-frame01'),main=shell?.querySelector('.dp-main');if(!main||!['home','admin'].includes(main.dataset.currentPage)||main.dataset.frameHome)return;
 main.dataset.frameHome='ready';main.classList.add('frame-home');
 // Five hospital metrics share one desktop row. Actual values remain untouched.
 for(const grid of main.querySelectorAll('.hp-metrics,.vp-activity-grid,.ep-progress-grid'))grid.style.setProperty('--frame-metric-columns',String(grid.children.length||1));
 const enterprise=main.querySelector('.ep-dashboard');
 if(enterprise){const services=enterprise.querySelector(':scope > .product-section'),assistant=enterprise.querySelector('.ep-personal');if(services&&assistant){const grid=main.ownerDocument.createElement('div');grid.className='product-home-grid frame-home-grid';services.before(grid);const aside=main.ownerDocument.createElement('aside');aside.className='product-personal-column';grid.append(services,aside);aside.append(assistant);}}
 if(shell.dataset.role==='admin'){
  const parent=main.querySelector('.ib-admin-workspace')||main,lead=parent.querySelector(':scope > .frame-hero'),legacy=parent.querySelector('.product-legacy-details');
  // Promote existing operational summaries; keep original nodes/actions and the detailed ledger.
  const metrics=legacy?.querySelector('.admin-metrics');if(lead&&metrics){lead.after(metrics);metrics.classList.add('frame-admin-metrics');const note=legacy.querySelector('.admin-data-note');if(note)metrics.after(note);}
  // Admin has no personal-assistant data contract; reuse its existing work queue.
  const services=parent.querySelector(':scope > .product-section'),assistant=parent.querySelector('.dp-assistant,.ep-personal,.interior-assistant,:scope > .panel.dp-section');
  if(services&&assistant&&!services.contains(assistant)){const grid=main.ownerDocument.createElement('div');grid.className='product-home-grid frame-home-grid';services.before(grid);const aside=main.ownerDocument.createElement('aside');aside.className='product-personal-column';grid.append(services,aside);aside.append(assistant);}
 }
}
