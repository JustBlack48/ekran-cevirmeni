const b64 = blob => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = no; f.readAsDataURL(blob); });

export function shrink(src, w, h, max, q) {
  const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}
export const photo = (src, w, h, max = 1280) => ({ full: shrink(src, w, h, max, .82), thumb: shrink(src, w, h, 240, .6) });

async function toWav(blob) { // Gemini'nin kabul ettiği 16 kHz mono WAV
  const ac = new AudioContext(); const a = await ac.decodeAudioData(await blob.arrayBuffer()); ac.close();
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(a.duration * 16000)), 16000), s = off.createBufferSource();
  s.buffer = a; s.connect(off.destination); s.start();
  const d = (await off.startRendering()).getChannelData(0), v = new DataView(new ArrayBuffer(44 + d.length * 2));
  const str = (o, x) => [...x].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + d.length * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, d.length * 2, true);
  for (let i = 0; i < d.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true);
  return b64(new Blob([v]));
}

// Konuşma bitince (1,8 sn sessizlik) kendiliğinden durur. En fazla 60 sn.
export async function record({ onLevel }) {
  const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const mr = new MediaRecorder(st), ch = []; mr.ondataavailable = e => ch.push(e.data);
  const ac = new AudioContext(), an = ac.createAnalyser(); an.fftSize = 1024; ac.createMediaStreamSource(st).connect(an);
  const buf = new Float32Array(1024); let cancelled = false, spoke = 0, quiet = Date.now(); const t0 = Date.now();
  let floor = .01;
  const stop = c => { if (mr.state === 'inactive') return; cancelled = !!c; mr.stop(); };
  const tm = setInterval(() => {
    an.getFloatTimeDomainData(buf); const v = Math.sqrt(buf.reduce((a, x) => a + x * x, 0) / buf.length); onLevel(v);
    const now = Date.now();
    if (v > Math.max(.015, floor * 3)) { spoke += 60; quiet = now; } else floor = floor * .95 + v * .05;
    if ((spoke > 240 && now - quiet > 1800) || now - t0 > 60000) stop();
  }, 60);
  const done = new Promise((ok, no) => { mr.onstop = async () => {
    clearInterval(tm); st.getTracks().forEach(t => t.stop()); ac.close();
    try { ok(cancelled || Date.now() - t0 < 500 ? null : await toWav(new Blob(ch, { type: mr.mimeType }))); } catch (e) { no(e); }
  }; });
  mr.start(); return { stop, done };
}
