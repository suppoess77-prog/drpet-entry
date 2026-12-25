export function attachDictation({button,draft,hint,setBusy,isRecording,onActivity=()=>{},onText=()=>{},api=globalThis,schedule=setTimeout,unschedule=clearTimeout,kakaoSingleSession=false,onProblem=()=>{}}){
 let run=null;
 const Engine=api.SpeechRecognition||api.webkitSpeechRecognition;
 const join=(a,b)=>a&&b&&!/\s$/.test(a)?a+' '+b:a+b;
 const message={'audio-capture':'마이크를 사용할 수 없어요.','not-allowed':'브라우저에서 마이크를 허용한 뒤 다시 눌러 주세요.','service-not-allowed':'이 브라우저에서 듣기를 이어가지 못했어요.',network:'브라우저의 음성 인식 연결에 실패했어요.','language-not-supported':'이 브라우저에서는 한국어 음성 인식을 사용할 수 없어요.'};
 const display=(r,p='')=>{draft.value=join(r.confirmed,p).slice(0,draft.maxLength>0?draft.maxLength:Infinity);onText();};
 function end(r,notice,continueLabel=false){
  if(run!==r)return;
  run=null;unschedule(r.timer);unschedule(r.silence);unschedule(r.openTimer);setBusy(false);onActivity('off');button.textContent=continueLabel?'눌러서 이어 말하기':'말로 쓰기';button.setAttribute('aria-pressed','false');
  hint(notice||(r.confirmed!==r.before?'말한 글을 확인하고, 필요하면 고친 뒤 보내세요.':'들어온 글이 없어요. 다시 눌러 말해 주세요.'));
 }
 const quietNotice='마지막 말 뒤 7초가 지나 멈췄어요. 눌러서 이어 말하세요.';
 function idle(r){
  unschedule(r.silence);
  r.silence=null;
  if(!r.stopping)r.silence=schedule(()=>{
   if(run!==r||r.stopping)return;
   r.quiet=true;
   const engine=r.engine;
   r.confirmed=join(r.confirmed,r.latest);r.latest='';display(r);end(r,quietNotice,true);
   try{engine?.abort();}catch{}
  },7000);
 }
 function listen(r){
  if(run!==r||r.stopping)return;
  let s;try{s=new Engine();s.lang='ko-KR';s.interimResults=true;s.continuous=false;}
  catch{end(r,'이 브라우저에서 음성 인식을 시작할 수 없어요.');return;}
  r.engine=s;r.latest='';r.speaking=false;r.heard=false;r.hadSpeechEvents=false;
  const valid=()=>run===r&&r.engine===s;
  const markOpened=()=>{if(!r.opened){r.opened=true;unschedule(r.openTimer);onActivity('waiting');}};
  s.onstart=()=>{if(valid()&&!r.stopping){hint('듣고 있어요. 잠깐 쉬었다가 이어서 말씀하세요.');if(kakaoSingleSession)markOpened();if(!r.speaking&&r.silence==null)idle(r);}};
  s.onspeechstart=()=>{if(valid()&&!r.stopping){if(kakaoSingleSession)markOpened();r.speaking=true;r.heard=true;r.hadSpeechEvents=true;unschedule(r.silence);r.silence=null;onActivity('speech');}};
  s.onspeechend=()=>{if(valid()&&!r.stopping){r.speaking=false;r.hadSpeechEvents=true;onActivity('waiting');idle(r);}};
  s.onresult=e=>{
   if(!valid())return;
   let latest='';
   for(let i=e.results.length-1;i>=0&&!latest;i--)latest=(e.results[i]?.[0]?.transcript||'').trim();
   if(latest){if(kakaoSingleSession&&!r.stopping)markOpened();const changed=latest!==r.latest;r.heard=true;r.latest=latest;display(r,latest);if(changed&&!r.hadSpeechEvents&&!r.speaking&&!r.stopping)idle(r);}
  };
  function closeSegment(){
   if(!valid())return;
   unschedule(r.timer);unschedule(r.openTimer);r.engine=null;const gotText=Boolean(r.latest);r.confirmed=join(r.confirmed,r.latest);r.latest='';
   display(r);
   if(r.quiet){end(r,quietNotice,true);return;}
   if(r.stopping){end(r);return;}
   if(kakaoSingleSession){
    const note=gotText?'입력된 글은 남겨뒀어요. 이어 말하려면 다시 눌러 주세요.':'카톡에서 음성 인식 결과가 오지 않았어요. 입력칸에 직접 쓰거나 다른 브라우저로 열어 주세요.';
    end(r,note,true);if(!gotText)onProblem(note);return;
   }
   if((gotText||r.retries>0)&&r.retries<10){
    if(r.silence==null)idle(r);
    r.retries+=1;onActivity('waiting');hint('다시 연결 중이에요. ‘듣고 있어요’가 뜨면 말해 주세요.');
    r.timer=schedule(()=>listen(r),180);
    return;
   }
   if(gotText||r.retries>0){
    if(r.silence==null)idle(r);
    onActivity('off');hint('마이크가 꺼졌어요. 대기 시간이 끝나면 이어 말하기가 표시돼요.');
    return;
   }
   end(r,'휴대폰이 듣기를 끝냈어요. 눌러서 이어 말하세요.',true);
  }
  s.onerror=e=>{
   if(!valid())return;
   if(e.error==='no-speech'){closeSegment();return;}
   r.confirmed=join(r.confirmed,r.latest);display(r);
   const note=(message[e.error]||'음성 인식이 중단됐어요.')+(r.confirmed!==r.before?' 입력된 글은 남겨뒀어요.':'');
   end(r,note);if(kakaoSingleSession)onProblem(note);
  };
  s.onend=closeSegment;
  if(kakaoSingleSession)r.openTimer=schedule(()=>{if(valid()&&!r.opened&&!r.stopping){const note='카톡에서 음성 인식이 시작되지 않았어요. 입력칸에 직접 쓰거나 다른 브라우저로 열어 주세요.';end(r,note);onProblem(note);try{s.abort();}catch{}}},20000);
  try{s.start();}catch{const note='브라우저가 듣기를 시작하지 못했어요. 지금까지 나온 글은 그대로예요.';end(r,note);if(kakaoSingleSession)onProblem(note);}
 }
 function stop(){
  const r=run;if(!r||r.stopping)return;
  r.stopping=true;unschedule(r.timer);unschedule(r.silence);onActivity('waiting');hint('말한 글을 마무리하고 있어요.');
  if(!r.engine){display(r);end(r,r.quiet?quietNotice:undefined,r.quiet);return;}
  const s=r.engine;
  const finish=()=>{if(run!==r)return;r.confirmed=join(r.confirmed,r.latest);display(r);end(r,r.quiet?'7초 동안 말이 없어 멈췄어요. 눌러서 이어 말하세요.':undefined,r.quiet);try{s.abort();}catch{}};
  r.timer=schedule(finish,1500);
  try{s.stop();}catch{finish();}
 }
 function cancel(){
  const r=run;if(!r)return;const s=r.engine;draft.value=r.before;onText();
  end(r,'말로 쓰기를 취소했어요. 기존 문장은 그대로예요.');try{s?.abort();}catch{}
 }
 function start(){
  if(run){stop();return;}
  if(isRecording())return;
  if(!Engine){const note='이 브라우저에서는 바로 말로 쓰기를 지원하지 않아요. 키보드 마이크를 쓰거나 다른 브라우저로 열어 주세요.';hint(note);if(kakaoSingleSession)onProblem(note);return;}
  const r={before:draft.value,confirmed:draft.value,latest:'',engine:null,stopping:false,timer:null,retries:0};run=r;
  setBusy(true);button.textContent='말로 쓰기 완료';button.setAttribute('aria-pressed','true');
  onActivity(kakaoSingleSession?'opening':'waiting');hint('마이크가 연결되면 말해 주세요.');listen(r);
 }
 button.addEventListener('click',start);
 return {stop,cancel,active:()=>run!==null,dispose(){const r=run;if(!r)return;const s=r.engine;r.confirmed=join(r.confirmed,r.latest);display(r);end(r);try{s?.abort();}catch{}}};
}
