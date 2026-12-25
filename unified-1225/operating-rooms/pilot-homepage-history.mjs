import {PILOT_OWNER_ROOM} from '../login/owner-homepage-entry.mjs?v=20261201-25si-editor';
export function pilotHomepageHistoryState(state,editing,roomId=PILOT_OWNER_ROOM){
 if(state?.doctorpetOwnerNavigation!==true||state.doctorpetRoom?.roomId!==roomId||state.doctorpetRoom.page!=='homepage')return null;
 const next={...state};delete next.doctorpetRoomBoundary;
 if(editing)next.doctorpet25siEditor=true;else delete next.doctorpet25siEditor;
 return next;
}
export function isPilotEditorState(state,roomId=PILOT_OWNER_ROOM){return state?.doctorpet25siEditor===true&&pilotHomepageHistoryState(state,true,roomId)!==null;}
