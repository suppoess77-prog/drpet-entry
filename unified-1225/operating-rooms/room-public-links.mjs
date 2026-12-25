export const ROOM_NEWS_PATH='/unified-1225/vet-information/news/';
export function isRoomNewsLink(value,currentOrigin){
 if(!value||!currentOrigin)return false;
 try{const target=new URL(value,currentOrigin),base=new URL(currentOrigin);return target.origin===base.origin&&target.pathname===ROOM_NEWS_PATH&&!target.search&&!target.hash&&!target.username&&!target.password;}catch{return false;}
}
