// Hospital embed only. Relocate five existing bound controls; keep destinations and listeners.
export function simplifyHospitalPromotionHeader(root,room){
 if(room.kind!=='hospital')return;
 const header=root.querySelector('.dp7-header'),area=root.querySelector('.dp7-breadcrumb');
 const heroActions=room.isOwner===true?root.querySelector('.dp7-hero-copy .dp7-hero-actions'):null;
 const applications=header?.querySelector('.dp7-my[data-dialog="applications"]');
 const links=[...(header?.querySelectorAll('.dp7-nav a')||[])];
 if(!header||!area||!applications||links.length!==4)return;
 const toolbar=root.ownerDocument.createElement('nav');toolbar.setAttribute('aria-label','홍보체험단 서비스 메뉴');toolbar.className='dp7-embedded-actions';
 toolbar.style.cssText='display:flex;justify-content:flex-start;align-items:center;gap:12px;margin:0 0 16px;flex-wrap:wrap';
 for(const link of links){link.classList.add('dp7-btn','compact','outline');toolbar.append(link);}
 applications.style.marginLeft='0';toolbar.append(applications);
 if(heroActions){heroActions.after(toolbar);area.hidden=true;}else area.before(toolbar);
 for(const node of[header,root.querySelector('.dp7-preview-bar')])if(node){node.hidden=true;node.style.setProperty('display','none','important');node.setAttribute('aria-hidden','true');}
}
