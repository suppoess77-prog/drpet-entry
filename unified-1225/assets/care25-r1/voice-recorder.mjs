const BOUND_MS=60_000;
const FORMATS=[
 ['audio/webm;codecs=opus','webm'], ['audio/mp4','m4a'],
 ['audio/ogg;codecs=opus','ogg'], ['audio/webm','webm'], ['audio/ogg','ogg'],
];
const SUBTYPES={ 'audio/webm':'webm', 'audio/mp4':'m4a', 'audio/ogg':'ogg' };
const baseMime=v=>String(v||'').split(';',1)[0].trim().toLowerCase();

export async function startVoiceRecording({maxDurationMs=BOUND_MS}={}){
 const bound=maxDurationMs===120_000?120_000:BOUND_MS;
 const C=globalThis.MediaRecorder, media=globalThis.navigator?.mediaDevices;
 if(!C||!media?.getUserMedia)throw Error('이 브라우저에서 음성 녹음을 사용할 수 없습니다.');
 const stream=await media.getUserMedia({audio:true});
 let released=false;
 const release=()=>{if(released)return;released=true;for(const track of stream.getTracks()){try{track.stop();}catch{}}};
 let recorder, timer, settled=false, stopping=false;
 let chosen;
 const chunks=[];
 let resolveResult,rejectResult;
 const result=new Promise((resolve,reject)=>{resolveResult=resolve;rejectResult=reject;});
 result.catch(()=>{}); // Auto-stop errors are surfaced when the caller next calls stop().
 function finish(error,file){
  if(settled)return;
  settled=true; clearTimeout(timer); release();
  if(error)rejectResult(error);else resolveResult(file);
 }
 function stopCapture(){
  if(settled||stopping)return;
  stopping=true;clearTimeout(timer);
  try{if(recorder.state!=='inactive')recorder.stop();}
  catch(error){finish(error);}
  finally{release();}
 }
 try{
  chosen=FORMATS.find(([type])=>C.isTypeSupported?.(type))?.[0];
  recorder=chosen?new C(stream,{mimeType:chosen}):new C(stream);
  recorder.addEventListener('dataavailable',event=>{if(!settled&&event.data?.size)chunks.push(event.data);});
  recorder.addEventListener('error',event=>finish(event.error||Error('음성 녹음을 완료하지 못했습니다.')));
  recorder.addEventListener('stop',()=>{
   if(settled)return;
   try{
    if(!chunks.length)throw Error('녹음된 음성이 없습니다.');
    const type=baseMime(recorder.mimeType||chunks[0]?.type||chosen);
    if(!Object.hasOwn(SUBTYPES,type))throw Error('이 녹음 형식을 지원하지 않습니다.');
    finish(null,new File(chunks,'음성녹음.'+SUBTYPES[type],{type}));
   }catch(error){finish(error);}
  });
  recorder.start();
  if(!settled)timer=setTimeout(stopCapture,bound);
 }catch(error){finish(error);throw error;}
 return {
  stream,finished:result,
  stop(){stopCapture();return result;},
  cancel(){
   if(settled)return;
   finish(new DOMException('음성 녹음을 취소했습니다.','AbortError'));
   if(recorder.state!=='inactive'){try{recorder.stop();}catch{}}
  },
 };
}
