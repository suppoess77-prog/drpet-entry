// Pure state: no Auth/session/DB/storage/global API keys. Source identity is NOT a member hospital ID.
const clone=v=>JSON.parse(JSON.stringify(v));
export function createHospitalPicker(){
 let epoch=0,state={mode:'manual',query:'',rows:[],selected:null,name:'',address:'',status:'idle'};
 const clearSelection=()=>{state.selected=null;state.name='';state.address='';};
 return {
  snapshot:()=>clone(state),
  beginSearch(query){epoch++;clearSelection();state={...state,mode:'search',query,rows:[],status:'loading'};return epoch;},
  applySearch(ticket,result){if(ticket!==epoch)return false;clearSelection();if(result?.code!=='SEARCH_RESULTS'||!Array.isArray(result.rows)){state.rows=[];state.status='unavailable';return true;}state.rows=clone(result.rows);state.status=state.rows.length?'results':'empty';return true;},
  select(sourceId,sourceRecordId){const matches=state.rows.filter(r=>r.sourceId===sourceId&&r.sourceRecordId===sourceRecordId);if(matches.length!==1)throw Error('AMBIGUOUS_SELECTION');const r=matches[0];if(!r.name||!r.address)throw Error('MANUAL_ADDRESS_REQUIRED');state.selected=clone(r);state.name=r.name;state.address=r.address;state.mode='selected';},
  manual(name='',address=''){epoch++;state={mode:'manual',query:'',rows:[],selected:null,name,address,status:'idle'};},
  edit(name,address){epoch++;state.rows=[];state.selected=null;state.name=name;state.address=address;state.mode='manual';state.status='idle';},
  // Existing signup only documents organizationName. New source/address remain draft, NOT persisted.
  existingSignupSuggestion(){return {organizationName:state.name};},
  selectionDraft(){return {organizationName:state.name,address:state.address,publicReference:state.selected?{sourceId:state.selected.sourceId,sourceRecordId:state.selected.sourceRecordId}:null,hospitalAuthorityVerified:false};}
 };
}
