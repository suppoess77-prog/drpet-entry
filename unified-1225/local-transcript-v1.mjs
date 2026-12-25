const opts={langs:['ko-KR'],processLocally:true};
function engine(s){
 const Type=[s.SpeechRecognition,s.webkitSpeechRecognition].find(C=>typeof C==='function'&&typeof C.install==='function'&&typeof C.available==='function'&&'processLocally' in C.prototype);
 const Context=s.AudioContext||s.webkitAudioContext;
 return Type&&Context?{Type,Context}:null;
}
export function localSpeechBlock(scope=globalThis){
 return /SamsungBrowser\//i.test(scope.navigator?.userAgent??'')?'SAMSUNG':'';
}
export function canReadSpeechLocally(scope=globalThis){return !localSpeechBlock(scope)&&!!engine(scope);}
export async function readSpeechLocally(loadAudio,notice=()=>{},scope=globalThis){
 const blocked=localSpeechBlock(scope);if(blocked)throw Error(blocked);
 const capable=engine(scope);if(!capable)throw Error('UNSUPPORTED');
 const {Type,Context}=capable,context=new Context();
 let track,source,listener;
 try{
  notice('한국어 음성 인식 기능을 준비하고 있어요.');
  const resume=context.resume();
  const install=Type.install(opts);
  const [,installed]=await Promise.all([resume,install]);
  if(!installed||await Type.available(opts)!=='available')throw Error('MODEL');
  if(context.state!=='running')throw Error('MODEL');
  const buffer=await context.decodeAudioData(await loadAudio());
  if(!buffer.duration||buffer.duration>65)throw Error('AUDIO');
  const sink=context.createMediaStreamDestination();track=sink.stream.getAudioTracks()[0];
  if(!track||track.kind!=='audio'||track.readyState!=='live')throw Error('AUDIO');
  source=context.createBufferSource();source.buffer=buffer;source.connect(sink);
  listener=new Type();listener.lang='ko-KR';listener.processLocally=true;
  if(listener.processLocally!==true)throw Error('UNSUPPORTED');
  listener.continuous=true;listener.interimResults=false;
  notice('이 기기에서 녹음을 글로 바꾸고 있어요.');
  return await new Promise((resolve,reject)=>{
   let timer,stopper,done=false;const finals=new Map();
   const finish=(error)=>{
    if(done)return;done=true;clearTimeout(timer);clearTimeout(stopper);
    const text=[...finals.entries()].sort((a,b)=>a[0]-b[0]).map(([,t])=>t).join(' ').trim();
    if(error)reject(Error(error));else if(!text)reject(Error('EMPTY'));else resolve(text);
   };
   timer=setTimeout(()=>finish('TIMEOUT'),Math.min(85000,(buffer.duration+18)*1000));
   listener.onstart=()=>{try{source.start(context.currentTime+0.12);}catch{finish('AUDIO');}};
   listener.onresult=e=>{
    for(let i=e.resultIndex;i<e.results.length;i++){
     const row=e.results[i];if(row.isFinal&&row[0]?.transcript)finals.set(i,row[0].transcript.trim());
    }
   };
   listener.onerror=e=>finish(e.error==='no-speech'?'EMPTY':'ENGINE');
   listener.onend=()=>finish();
   source.onended=()=>{stopper=setTimeout(()=>{if(!done)try{listener.stop();}catch{finish('ENGINE');}},500);};
   try{listener.start(track);}catch{finish('ENGINE');}
  });
 }finally{
  if(listener){listener.onstart=listener.onend=listener.onerror=listener.onresult=null;try{listener.abort();}catch{}}
  if(source){source.onended=null;try{source.stop();}catch{}}
  track?.stop();await context.close().catch(()=>{});
 }
}
