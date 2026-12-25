const MAX_RECORDING_MS = 60_000;
const MAX_FILE_BYTES = 12 * 1024 * 1024;
const OPEN_TIMEOUT_MS = 30_000;
const FINISH_TIMEOUT_MS = 5_000;
const TRANSCRIBE_TIMEOUT_MS = 90_000;
const FORMATS = [
  'audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus',
  'audio/webm', 'audio/ogg',
];
const EXTENSIONS = {
  'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg',
  'audio/wav': 'wav', 'audio/mpeg': 'mp3', 'audio/flac': 'flac',
};
const join = (before, text) => before && text && !/\s$/.test(before)
  ? before + ' ' + text : before + text;
const baseMime = value => String(value || '').split(';', 1)[0].trim().toLowerCase();

/**
 * Record a complete audio file and delegate authenticated transcription to the host.
 * No API credentials or network implementation belong in this module.
 * dispose() interrupts the current operation, while retaining the draft and any
 * completed recording for a manual retry; it does not detach the button.
 */
export function attachDictation({
  button, draft, hint, setBusy, isRecording,
  transcribe,
  onActivity = () => {}, onText = () => {}, onProblem = () => {},
  api = globalThis, schedule = setTimeout, unschedule = clearTimeout,
}) {
  let run = null;
  let retryFile = null;
  let retainedCapture = null;

  function setButton(label, pressed = false) {
    button.textContent = label;
    button.setAttribute('aria-pressed', String(pressed));
  }
  function clearTimer(r, name) {
    if (r[name] != null) unschedule(r[name]);
    r[name] = null;
  }
  function clearTimers(r) {
    for (const name of ['openTimer', 'recordTimer', 'finishTimer', 'requestTimer']) clearTimer(r, name);
  }
  function release(stream) {
    for (const track of stream?.getTracks?.() || []) {
      try { track.stop(); } catch {}
    }
  }
  function stopRecorder(r) {
    try {
      if (r.recorder && r.recorder.state !== 'inactive') r.recorder.stop();
    } catch (error) {
      recordingFailed(r, error);
    } finally {
      release(r.stream);
    }
  }
  function idleUi(message) {
    setBusy(false);
    onActivity('off');
    setButton(retryFile ? '같은 음성 다시 변환' : draft.value ? '이어서 말하기' : '말로 쓰기');
    if (message) hint(message);
  }
  function errorMessage(error, fallback) {
    const messages = {
      NotAllowedError: '마이크 사용을 허용한 뒤 다시 눌러 주세요. 작성한 글은 그대로예요.',
      NotFoundError: '마이크를 찾을 수 없어요. 글로 입력할 수 있어요.',
      NotReadableError: '마이크를 사용할 수 없어요. 다른 앱의 녹음을 종료한 뒤 다시 눌러 주세요.',
      SecurityError: '이 화면에서 마이크를 사용할 수 없어요. Chrome에서 대화 주소를 직접 열어 주세요.',
      AbortError: '음성 입력이 중단됐어요. 작성한 글은 그대로예요.',
    };
    return messages[error?.name] || error?.message || fallback;
  }
  function recordingFailed(r, error) {
    if (run !== r && retainedCapture !== r) return;
    if (run === r) run = null;
    if (retainedCapture === r) retainedCapture = null;
    clearTimers(r);
    r.controller?.abort();
    // Invalidate the session before stopping: recorder events may fire immediately.
    stopRecorder(r);
    const message = errorMessage(error, '녹음을 완료하지 못했어요. 작성한 글은 그대로예요.');
    idleUi(message);
    onProblem(message);
  }
  function transcriptionFailed(r, error) {
    if (run !== r) return;
    run = null;
    retryFile = r.file;
    clearTimers(r);
    r.controller?.abort();
    const message = errorMessage(error, '글로 바꾸지 못했어요.')
      + ' 녹음과 작성한 글을 남겨뒀어요. 같은 음성 다시 변환을 눌러 주세요.';
    idleUi(message);
    onProblem(message);
  }
  function completeFile(r) {
    if (!r.chunks.length) throw new Error('녹음된 음성이 없어요. 다시 눌러 말해 주세요.');
    const type = baseMime(r.recorder?.mimeType || r.chunks[0]?.type || r.mimeType);
    const extension = EXTENSIONS[type];
    if (!extension) throw new Error('이 녹음 형식을 변환할 수 없어요. 글로 입력해 주세요.');
    const FileCtor = api.File || globalThis.File;
    const file = new FileCtor(r.chunks, 'doctorpet-voice.' + extension, { type });
    if (!file.size) throw new Error('녹음된 음성이 없어요. 다시 눌러 말해 주세요.');
    if (file.size > MAX_FILE_BYTES) throw new Error('녹음 파일이 너무 커요. 더 짧게 나눠 말해 주세요.');
    r.chunks = [];
    return file;
  }
  function beginTranscription(r, file) {
    if (run !== r) return;
    clearTimers(r);
    release(r.stream);
    r.file = file;
    r.phase = 'transcribing';
    const AbortCtor = api.AbortController || globalThis.AbortController;
    r.controller = new AbortCtor();
    // The microphone is off during the HTTP request, but active() stays true.
    onActivity('transcribing');
    setButton('글로 바꾸는 중…');
    hint('말한 내용을 글로 바꾸고 있어요. 잠시만 기다려 주세요.');
    r.requestTimer = schedule(() => {
      transcriptionFailed(r, new Error('음성 변환 응답이 늦어지고 있어요.'));
    }, TRANSCRIBE_TIMEOUT_MS);
    Promise.resolve().then(() => {
      if (run !== r) return null;
      return transcribe(file, { signal: r.controller.signal });
    }).then(result => {
      if (run !== r) return;
      if (typeof result !== 'string' || !result.trim()) {
        transcriptionFailed(r, new Error('말소리를 글로 확인하지 못했어요.'));
        return;
      }
      const text = result.trim();
      // Read the current value here: external edits during the request are preserved.
      // Do not truncate to maxLength. The host validates its own sending limit.
      draft.value = join(String(draft.value || ''), text);
      run = null;
      retryFile = null;
      clearTimers(r);
      onText();
      idleUi('말한 내용을 글로 옮겼어요. 고치거나 이어서 말한 뒤 보내세요.');
    }).catch(error => transcriptionFailed(r, error));
  }
  function onRecorderStopped(r) {
    if (run !== r && retainedCapture !== r) return;
    clearTimers(r);
    release(r.stream);
    let file;
    try { file = completeFile(r); } catch (error) { recordingFailed(r, error); return; }
    if (retainedCapture === r) {
      retainedCapture = null;
      retryFile = file;
      idleUi('작성한 글과 녹음을 남겨뒀어요. 같은 음성 다시 변환을 눌러 이어갈 수 있어요.');
      return;
    }
    beginTranscription(r, file);
  }
  function finishRecording(r, automatic = false) {
    if (run !== r || r.phase !== 'recording') return;
    r.phase = 'finishing';
    clearTimer(r, 'recordTimer');
    onActivity('off');
    setButton('녹음 마무리 중…');
    hint(automatic ? '60초 녹음을 마쳤어요. 글로 바꾸고 있어요.' : '녹음을 마치고 글로 바꿀게요.');
    r.finishTimer = schedule(() => {
      recordingFailed(r, new Error('녹음 마무리 응답이 없어요. 작성한 글은 그대로예요.'));
    }, FINISH_TIMEOUT_MS);
    stopRecorder(r);
  }
  function openMicrophone(r) {
    const Recorder = api.MediaRecorder;
    r.openTimer = schedule(() => {
      recordingFailed(r, new Error('마이크 허용을 기다리다 멈췄어요. 브라우저의 마이크 권한을 확인한 뒤 다시 눌러 주세요.'));
    }, OPEN_TIMEOUT_MS);
    let permission;
    try { permission = api.navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (error) { recordingFailed(r, error); return; }
    Promise.resolve(permission).then(stream => {
      // A canceled permission prompt can resolve much later. Never leave its mic on.
      if (run !== r) { release(stream); return; }
      clearTimer(r, 'openTimer');
      r.stream = stream;
      try {
        r.mimeType = FORMATS.find(type => Recorder.isTypeSupported?.(type));
        r.recorder = r.mimeType ? new Recorder(stream, { mimeType: r.mimeType }) : new Recorder(stream);
        r.recorder.addEventListener('dataavailable', event => {
          if ((run === r || retainedCapture === r) && event.data?.size) r.chunks.push(event.data);
        });
        r.recorder.addEventListener('error', event => recordingFailed(r, event.error));
        r.recorder.addEventListener('stop', () => onRecorderStopped(r));
        for (const track of stream.getTracks()) {
          track.addEventListener?.('ended', () => {
            if (run === r && r.phase === 'recording') finishRecording(r);
          }, { once: true });
        }
        r.phase = 'recording';
        r.recorder.start();
        if (run !== r || r.phase !== 'recording') return;
        onActivity('waiting');
        setButton('멈추고 글로 바꾸기', true);
        hint('말씀해 주세요. 다 말하면 멈추고 글로 바꾸기를 눌러 주세요. 최대 60초까지 녹음해요.');
        r.recordTimer = schedule(() => finishRecording(r, true), MAX_RECORDING_MS);
      } catch (error) { recordingFailed(r, error); }
    }).catch(error => recordingFailed(r, error));
  }
  function start() {
    if (run) {
      // Opening and conversion clicks are ignored; only an established recording stops.
      if (run.phase === 'recording') finishRecording(run);
      return;
    }
    if (retainedCapture || isRecording()) return;
    if (typeof transcribe !== 'function') {
      const message = '음성을 글로 바꾸는 서버가 연결되지 않았어요. 지금은 글로 입력해 주세요.';
      hint(message); onProblem(message); return;
    }
    if (!retryFile && (api.isSecureContext === false || !api.MediaRecorder || !api.navigator?.mediaDevices?.getUserMedia)) {
      const message = '이 화면에서는 마이크를 사용할 수 없어요. Chrome에서 대화 주소를 직접 열거나 글로 입력해 주세요.';
      hint(message); onProblem(message); return;
    }
    const r = { phase: retryFile ? 'transcribing' : 'opening', chunks: [] };
    run = r;
    setBusy(true);
    if (retryFile) {
      const file = retryFile;
      retryFile = null;
      beginTranscription(r, file);
      return;
    }
    onActivity('opening');
    setButton('마이크 연결 중…', true);
    hint('마이크 사용을 허용해 주세요. 녹음이 시작되면 알려드릴게요.');
    openMicrophone(r);
  }
  function stop() {
    if (!run) return;
    if (run.phase === 'opening') { cancel(); return; }
    if (run.phase === 'recording') finishRecording(run);
  }
  function cancel() {
    const r = run || retainedCapture;
    run = null;
    retainedCapture = null;
    retryFile = null;
    if (r) {
      clearTimers(r);
      r.controller?.abort();
      stopRecorder(r);
    }
    idleUi('말로 쓰기를 취소했어요. 작성한 글은 그대로예요.');
  }
  function dispose() {
    const r = run;
    if (!r) return;
    run = null;
    clearTimers(r);
    r.controller?.abort();
    if (r.file) {
      retryFile = r.file;
      release(r.stream);
      idleUi('작성한 글과 녹음을 남겨뒀어요. 같은 음성 다시 변환을 눌러 이어갈 수 있어요.');
      return;
    }
    if (r.recorder && (r.phase === 'recording' || r.phase === 'finishing')) {
      retainedCapture = r;
      r.phase = 'retaining';
      idleUi('작성한 글은 그대로예요. 녹음을 마무리하고 있어요.');
      r.finishTimer = schedule(() => {
        recordingFailed(r, new Error('녹음을 보관하지 못했어요. 작성한 글은 그대로예요.'));
      }, FINISH_TIMEOUT_MS);
      stopRecorder(r);
      return;
    }
    // Opening prompts cannot be aborted; openMicrophone releases any late result.
    release(r.stream);
    idleUi('말로 쓰기를 멈췄어요. 작성한 글은 그대로예요.');
  }

  button.addEventListener('click', start);
  api.addEventListener?.('pagehide', dispose);
  return {
    stop, cancel, dispose,
    active: () => run !== null,
    retryAvailable: () => retryFile !== null,
    phase: () => run?.phase || (retainedCapture ? 'retaining' : retryFile ? 'retry' : 'idle'),
  };
}
