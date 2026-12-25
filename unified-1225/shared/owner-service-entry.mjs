import {isOwnerRoomFrame,signalOwnerRoom} from './owner-room-frame.mjs';

export {isOwnerRoomFrame};

export function ownerServiceReady(){
  signalOwnerRoom('ready');
}

export function showOwnerServiceAccess(host){
  if(!isOwnerRoomFrame())return false;
  const note=host.ownerDocument.createElement('p');
  note.setAttribute('role','alert');
  note.textContent='이 메뉴의 이용 권한을 확인하지 못했습니다. 원장방 홈에서 다시 열어 주세요.';
  host.replaceChildren(note);
  ownerServiceReady();
  return true;
}
