export const PET_INDUSTRY_PAGE='publicIndustry';
export const canReadPetDirectory=kind=>['hospital','vet','enterprise'].includes(kind);
const menus={
 hospital:[['.hzip-sidebar','hzip-side-item'],['.hzip-bottom-nav','dp-pet-industry-mobile']],
 vet:[['.vr-nav',''],['.vr-live-menu','']],
 enterprise:[['.dp-sidebar .dp-nav','']]
};
export function appendPetIndustryMenu(host,kind,onOpen){
 if(!canReadPetDirectory(kind))return;
 for(const [selector,className] of menus[kind]){
  const nav=host.querySelector(selector);if(!nav)continue;
  nav.querySelectorAll('[data-pet-industry-menu],[data-page="business:publicIndustry"]').forEach(node=>node.remove());
  const b=host.ownerDocument.createElement('button');b.type='button';b.className=className;b.dataset.petIndustryMenu='';b.textContent='반려산업관';
  b.addEventListener('click',()=>onOpen(PET_INDUSTRY_PAGE));
  const note=selector==='.hzip-sidebar'?nav.querySelector('.hzip-sidebar-note'):null;
  if(note)note.before(b);else nav.append(b);
 }
}
