// Owner's hospital-room display decision only. Records and permissions remain untouched.
const hiddenHospitalPages=new Set(['business:directory','business:LISTING','business:products','business:PRODUCT','business:SERVICE','business:publicIndustry','publicIndustry','business:APPLICATION','business:requests','business:assistant']);
export function hospitalPageVisible(kind,page){return kind!=='hospital'||!hiddenHospitalPages.has(page);}
export function hospitalVisibleEntries(kind,entries){return entries.filter(([page])=>hospitalPageVisible(kind,page));}
export function applyHospitalMenuVisibility(host,kind){
 if(kind!=='hospital')return;
 host.querySelectorAll('[data-page]').forEach(control=>{if(!hospitalPageVisible(kind,control.dataset.page)){control.hidden=true;control.style.setProperty('display','none','important');control.setAttribute('aria-hidden','true');control.tabIndex=-1;}});
 const hide=element=>{element.hidden=true;element.style.setProperty('display','none','important');element.setAttribute('aria-hidden','true');};
 host.querySelectorAll('.hzip-sidebar a[href="#hzip-work"],.hzip-bottom-nav a[href="#hzip-work"]').forEach(hide);
 host.querySelectorAll('.hzip-sidebar .hzip-nav-section').forEach(title=>{if(title.textContent.trim()==='정보와 업무')hide(title);});
 const care=host.querySelector('.hzip-sidebar a[href="#hzip-care"]');
 const applications=host.querySelector('.hzip-sidebar [data-page="applications"]');
 const benefitNav=host.querySelector('.hzip-sidebar a[href="#hzip-benefits"]'),infoNav=host.querySelector('.hzip-sidebar a[href="#hzip-info"]'),communityNav=host.querySelector('.hzip-sidebar a[href="#hzip-community"]');
 if(benefitNav&&infoNav&&care&&communityNav){benefitNav.after(infoNav);infoNav.after(care);care.after(communityNav);if(applications)communityNav.after(applications);}
 const benefits=host.querySelector('#hzip-benefits'),info=host.querySelector('#hzip-info'),careSection=host.querySelector('#hzip-care'),community=host.querySelector('#hzip-community');
 if(benefits&&info&&careSection&&community){benefits.after(info);info.after(careSection);careSection.after(community);}
 // Restore only one independent assistant entry, not the hidden work section.
 host.querySelectorAll('.hzip-sidebar [data-page="assistant"],.hzip-own-mobile [data-page="assistant"]').forEach(hide);
 const careHost=host.querySelector('#hzip-care');
 if(careHost&&!host.querySelector('#hzip-personal-assistant-entry')){
  const doc=host.ownerDocument,section=doc.createElement('section');section.id='hzip-personal-assistant-entry';section.className='hzip-section';section.setAttribute('aria-label','내 개인비서');
  const card=doc.createElement('article');card.className='hzip-work-card';const title=doc.createElement('h2');title.textContent='내 개인비서';const desc=doc.createElement('p');desc.textContent='나만의 일정·할 일·중요한 사람과 메모를 정리합니다.';
  const button=doc.createElement('button');button.type='button';button.className='hzip-card-action';button.dataset.page='hospital:service:12';button.textContent='내 업무 살펴보기';card.append(title,desc,button);section.append(card);careHost.after(section);
 }
 const mobile=host.querySelector('.hzip-own-mobile');
 if(mobile){mobile.setAttribute('aria-label','내 신청·업무');host.querySelector('#hzip-care')?.after(mobile);}
 // Keep the one restored entry ahead of community after every reorder pass.
 const assistantEntry=host.querySelector('#hzip-personal-assistant-entry');
 if(assistantEntry&&community&&assistantEntry.parentNode===community.parentNode)community.before(assistantEntry);
 // Preserve deferred activity and hide only the explicitly selected hospital home work section.
 host.querySelectorAll('.hp-activity,#hzip-work').forEach(section=>{section.hidden=true;section.style.setProperty('display','none','important');});
}
