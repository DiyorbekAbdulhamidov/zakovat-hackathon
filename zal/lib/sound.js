// Barcha tovushlar WebAudio bilan sintez qilinadi: tashqi audio fayl yo'q.
let AC = null, master = null, noiseBuf = null;

function audio() {
  try {
    if (!AC) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      AC = new C(); master = AC.createGain(); master.gain.value = 0.7; master.connect(AC.destination);
      // kichik zal aks-sadosi: so'nib boruvchi shovqindan impuls
      const len = Math.floor(AC.sampleRate * 1.2), ir = AC.createBuffer(2, len, AC.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
      const rev = AC.createConvolver(); rev.buffer = ir; const wet = AC.createGain(); wet.gain.value = 0.25;
      master.connect(rev); rev.connect(wet); wet.connect(AC.destination);
      noiseBuf = AC.createBuffer(1, Math.floor(AC.sampleRate * 0.15), AC.sampleRate);
      const nd = noiseBuf.getChannelData(0); for (let j = 0; j < nd.length; j++) nd[j] = Math.random() * 2 - 1;
    }
    if (AC.state === 'suspended') AC.resume();
    return AC;
  } catch (e) { return null; }
}
export function unlockAudio() { audio(); }

function env(g, t, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dec); }
function knockSound(delay) {
  const a = audio(); if (!a) return; const t = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain(); o.type = 'sine';
  o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(58, t + 0.16);
  env(g, t, 0.9, 0.3); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.32);
  const n = a.createBufferSource(); n.buffer = noiseBuf; const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 2.2;
  const g2 = a.createGain(); env(g2, t, 1.1, 0.09); n.connect(bp); bp.connect(g2); g2.connect(master); n.start(t); n.stop(t + 0.14);
  const o2 = a.createOscillator(), g3 = a.createGain(); o2.type = 'triangle'; o2.frequency.value = 640;
  env(g3, t, 0.22, 0.13); o2.connect(g3); g3.connect(master); o2.start(t); o2.stop(t + 0.15);
}
// bolg'a urilishi animatsiya bilan bir vaqtda (har zarba 0.42 s, urilish 0.3 s da)
export function gavelKnock(n = 2) { for (let i = 0; i < n; i++) knockSound(i * 0.42 + 0.3); }
