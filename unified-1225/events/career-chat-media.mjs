import {el,button,status,downloadBlob,date} from '../network-workspace/ui.mjs?v=20261124-workspace2';
import {uploadWorkspaceMedia,fetchWorkspaceMedia,workspaceFileIssue,workspaceMimeType} from '../network-workspace/media.mjs?v=20261124-workspace2';
import {renderBlobPreview} from '../network-workspace/library.mjs?v=20261124-expansion1';
import {startVoiceRecording} from '../community/voice-recorder.mjs';
const accepts=new Set(['image/jpeg','image/png','image/webp','image/gif','application/pdf','text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document','audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav']);
export function careerChatFileError(file){
 return accepts.has(workspaceMimeType(file))?workspaceFileIssue(file):'사진, PDF, 텍스트·워드 파일 또는 음성만 보낼 수 있어요.';
}
export function mountCareerChatMedia({client,section,applicationId,signal,onSent}){
 let selected=null,recording=null,requesting=false,saving=false,assetId=null,uploadKey=null,selectedUrl=null,urls=[];
 const active=()=>!signal.aborted;
 const controls=el('div',undefined,'career-chat-attachment-tools'),chosen=el('p',undefined,'nw-muted'),localPreview=el('div',undefined,'career-chat-before-send'),feedback=status(section);
 const picker=el('input');picker.type='file';picker.accept=[...accepts].join(',');picker.setAttribute('aria-label','사진·파일 선택');
 const voice=button('음성 녹음',async()=>{
  if(saving||requesting||recording)return;
  requesting=true;notice('마이크 연결을 기다리고 있어요.');redraw();
  try{
   const capture=await startVoiceRecording();if(!active()){capture.cancel();return;}
   recording=capture;notice('녹음 중이에요. 최대 1분까지 녹음해요.');
   void capture.finished.then(file=>{
    if(!active()||recording!==capture)return;
    recording=null;choose(file);
   }).catch(()=>{if(recording===capture&&active()){recording=null;notice('녹음이 취소되었거나 완료되지 않았어요.');redraw();}});
  }catch{if(active())notice('이 브라우저의 마이크 권한을 확인해 주세요.');}
  finally{requesting=false;redraw();}
 });
 const stop=button('녹음 완료',()=>{if(recording)void recording.stop().catch(()=>{});});
 const cancelRecording=button('녹음 취소',()=>{recording?.cancel();recording=null;notice('녹음을 취소했어요.');redraw();});
 const remove=button('선택 취소',()=>{choose(null);});
 const send=button('첨부 보내기',async()=>{
  if(!selected||saving||recording||requesting||!active())return;
  saving=true;redraw();
  try{
   if(!assetId){
    notice('선택한 파일을 올리고 있어요.');
    uploadKey||=crypto.randomUUID();
    const uploaded=await uploadWorkspaceMedia({client,scope:'PERSONAL',file:selected,signal,requestId:uploadKey});
    assetId=uploaded.assetId;
   }
   if(!active())return;
   await client.careers('chatFiles',{p_application:applicationId,p_asset:assetId});
   if(!active())return;
   choose(null);notice('첨부를 보냈어요.');onSent?.();
  }catch{if(active())notice('파일을 보내지 못했어요. 같은 파일로 다시 시도할 수 있어요.');}
  finally{saving=false;redraw();}
 },'primary');
 function notice(value){feedback.textContent=value;}
 function redraw(){
  if(!active())return;
  const capturing=requesting||!!recording;
  picker.disabled=voice.disabled=saving||capturing;
  stop.hidden=cancelRecording.hidden=!recording;
  remove.hidden=send.hidden=!selected;remove.disabled=saving||capturing;send.disabled=saving||capturing;
  chosen.textContent=selected?'전송 전: '+selected.name:'';
 }
 function choose(file){
  if(!active())return;
  if(file){const issue=careerChatFileError(file);if(issue){notice(issue);redraw();return;}}
  if(selectedUrl)URL.revokeObjectURL(selectedUrl);
  selectedUrl=null;localPreview.replaceChildren();
  selected=file;assetId=uploadKey=null;
  if(file&&workspaceMimeType(file).startsWith('audio/')){
   selectedUrl=URL.createObjectURL(file);
   const player=el('audio');player.controls=true;player.preload='metadata';player.src=selectedUrl;
   player.setAttribute('aria-label','보내기 전 다시 듣기');localPreview.append(player);
  }
  notice('');redraw();
 }
 picker.addEventListener('change',()=>{choose(picker.files[0]||null);picker.value='';});
 controls.append(picker,voice,stop,cancelRecording,remove,send);section.append(controls,chosen,localPreview);redraw();
 signal.addEventListener('abort',()=>{recording?.cancel();if(selectedUrl)URL.revokeObjectURL(selectedUrl);for(const url of urls)URL.revokeObjectURL(url);urls=[];},{once:true});
 return {fileRow(file){
  const row=el('li'),open=button('열기',async()=>{
   if(!active()||open.disabled)return;open.disabled=true;
   try{
    const blob=await fetchWorkspaceMedia({client,assetId:file.assetId,shareId:file.id,signal});
    if(!active())return;
    const url=URL.createObjectURL(blob);urls.push(url);
    renderBlobPreview(preview,blob,url,{name:file.name});
    preview.append(button('내려받기',()=>downloadBlob(blob,file.name)));
   }catch{if(active())preview.textContent='이 첨부를 열 수 없어요.';}
   finally{if(active())open.disabled=false;}
  });
  const preview=el('div');
  row.append(el('p',(file.side==='HOSPITAL'?'병원':'지원자')+' · '+date(file.sentAt),'nw-muted'),el('p',file.name),open,preview);
  return row;
 }};
}
