import {createInfluencerWorkspace} from '../influencers032/rooms/influencer-workspace.mjs';
// Separate read-only entry. Existing membership and request endpoints are unchanged.
const root = document.querySelector('#influencer-directory');
let workspace;
function mount(){
  workspace?.dispose();
  workspace = createInfluencerWorkspace({publicDirectory:true,onRequestLogin(){
    window.location.assign(new URL('../login/',import.meta.url).href);
  }});
  root.innerHTML = workspace.markup();
  workspace.bind(root);
}
mount();
window.addEventListener('pagehide',()=>workspace.dispose());
window.addEventListener('pageshow',event=>{if(event.persisted)mount();});
