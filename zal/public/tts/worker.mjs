// O'zbekcha ovoz sintezi brauzerning o'zida: Meta MMS-TTS (uzb, kirill) modeli, ONNX Runtime Web (WASM).
// Tashqi API yo'q — matn qurilmadan chiqmaydi.
import * as ort from '/ort/ort.wasm.min.mjs';
import { chunks, toIds } from './uztext.mjs';

ort.env.wasm.wasmPaths = '/ort/';
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;

const SR = 16000;
let ready = null, vocab = null;
function init() {
  return ready || (ready = (async () => {
    const [tok, sess] = await Promise.all([
      fetch('/tts/uz_tok.json').then((r) => r.json()),
      ort.InferenceSession.create('/tts/uz_q.onnx', { executionProviders: ['wasm'], graphOptimizationLevel: 'all' })
    ]);
    vocab = tok.vocab;
    return sess;
  })().catch((e) => { ready = null; throw e; }));
}

// Gapni bo'laklab o'qiydi: har bo'lak tayyor bo'lishi bilan yuboriladi (ovoz darhol boshlanadi)
async function synth(id, text) {
  const sess = await init();
  const cs = chunks(text), n = cs.length;
  const total = cs.reduce((a, c) => a + c.t.length, 0) || 1;
  if (!n) { self.postMessage({ id, last: true, n: 0 }); return; }
  for (let i = 0; i < n; i++) {
    if (cancelled.has(id)) { cancelled.delete(id); return; } // gap endi kerak emas
    const c = cs[i], ids = toIds(c.t, vocab), gap = Math.round(SR * c.pause);
    let w = new Float32Array(0);
    if (ids.length > 1) {
      const input = new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]);
      w = (await sess.run({ input_ids: input })).waveform.data;
    }
    const pcm = new Float32Array(w.length + gap);
    pcm.set(w);
    self.postMessage({ id, i, n, pcm, sr: SR, chars: Math.max(1, c.t.length), total, last: i === n - 1 }, [pcm.buffer]);
  }
}

// Navbat: model bir vaqtda bitta gapni o'qiydi
let q = Promise.resolve();
const cancelled = new Set();
self.onmessage = ({ data }) => {
  if (data.type === 'init') {
    init().then(() => self.postMessage({ type: 'ready' }), (e) => self.postMessage({ type: 'fail', error: String(e) }));
    return;
  }
  if (data.cancel) { cancelled.add(data.cancel); return; }
  const { id, text } = data;
  q = q.then(() => synth(id, text)).catch((e) => self.postMessage({ id, error: String((e && e.message) || e) }));
};
