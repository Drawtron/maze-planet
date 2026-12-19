// Optional local QA capture. Tap the stereo mix after the limiter, never the microphone.
export function stereoWav(samples, rate) {
  const bytes = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(bytes);
  const tag = (at, s) => [...s].forEach((c,i) => view.setUint8(at+i, c.charCodeAt(0)));
  const u16 = (at,n) => view.setUint16(at,n,true);
  const u32 = (at,n) => view.setUint32(at,n,true);
  tag(0,'RIFF'); u32(4,bytes.byteLength-8); tag(8,'WAVE'); tag(12,'fmt ');
  u32(16,16); u16(20,1); u16(22,2); u32(24,rate); u32(28,rate*4);
  u16(32,4); u16(34,16); tag(36,'data'); u32(40,samples.length*2);
  new Int16Array(bytes,44).set(samples);
  return new Blob([bytes], {type:'audio/wav'});
}

export function bindCapture(button, link, panel, source) {
  if (!button) return;
  let stop, url;
  const label = button.textContent;
  button.onclick = () => {
    if (stop) return stop();
    const mix = source();
    const ctx = mix?.context;
    if (!ctx?.createScriptProcessor) {
      button.textContent = mix ? 'Capture unavailable' : 'Enable Sound to record';
      return;
    }
    // A short-lived, silent parallel output also works in offline file:// builds.
    const tap = ctx.createScriptProcessor(4096, 2, 2);
    const samples = new Int16Array(2 * ctx.sampleRate * 30);
    let used = 0;
    if (url) URL.revokeObjectURL(url);
    link.hidden = true;
    stop = () => {
      tap.onaudioprocess = null;
      mix.disconnect(tap);
      tap.disconnect();
      stop = null;
      button.textContent = label;
      if (!used) return;
      url = URL.createObjectURL(stereoWav(samples.subarray(0,used), ctx.sampleRate));
      link.href = url;
      link.hidden = false;
    };
    tap.onaudioprocess = ({inputBuffer}) => {
      const left = inputBuffer.getChannelData(0), right = inputBuffer.getChannelData(1);
      for (let i=0; i<left.length && used<samples.length; i++) {
        samples[used++] = Math.round(Math.max(-1,Math.min(1,left[i]))*32767);
        samples[used++] = Math.round(Math.max(-1,Math.min(1,right[i]))*32767);
      }
      if (used === samples.length) stop();
    };
    mix.connect(tap);
    tap.connect(ctx.destination);
    button.textContent = 'Stop recording';
    panel.close();
  };
}
