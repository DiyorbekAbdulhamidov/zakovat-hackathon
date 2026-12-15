// Majlis mantig'i: 2 rol (himoyachi / sudlanuvchi — teskari rol) × 3 daraja (oson, o'rta, qiyin).
// Har rolda 5 bosqich, tuzoq, yashirin fakt, zaxira javoblar, baholash. Ovoz — o'zbekcha, qurilmaning o'zida sintez (MMS-TTS).
import { gavelKnock, unlockAudio } from './sound';

/* ---------------- Kichik store ---------------- */
let state = {
  started: false, stage: -1, timer: '00:00', role: 'himoya', level: 'orta',
  who: 'CaseCraft', whoCls: '', line: "Majlisni boshlash uchun «Majlisni boshlash» tugmasini bosing.", typing: false,
  hint: '', acts: [], placeholder: 'Gapingizni yozing…', inputOn: false, busy: false, aiWait: false,
  toast: '', bay: [], result: null, showResult: false, voiceOn: true, speaking: false, voiceWait: false,
  // 3D sahna uchun
  spk: null, talking: false, cam: 'all', knock: 0, knockN: 0
};
const subs = new Set();
export const getState = () => state;
export const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
function set(p) { state = { ...state, ...p }; subs.forEach((f) => f()); }

/* ---------------- Rol va daraja ---------------- */
export const ROLES = {
  himoya: { you: 'Himoyachi (siz)', key: 'you', stn: ['Majlis ochilishi', "Prokuror guvohni so'roq qiladi", "Siz guvohni so'roq qilasiz", 'Taraflar muzokarasi', 'Natija va baho'] },
  sud: { you: 'Sudlanuvchi (siz)', key: 'def', stn: ['Majlis ochilishi va huquqlar', "Prokuror sizni so'roq qiladi", "Siz guvohni so'roq qilasiz", "Oxirgi so'z", 'Natija va baho'] }
};
export const LEVELS = {
  oson: { name: 'Oson', maxq: 6 },
  orta: { name: "O'rta", maxq: 5 },
  qiyin: { name: 'Qiyin', maxq: 3 }
};
const CFG = { role: 'himoya', level: 'orta' };
export function configure(p) { Object.assign(CFG, p); set({ role: CFG.role, level: CFG.level }); }
export const STN = (r) => ROLES[r || CFG.role].stn;
const YOU = () => ROLES[CFG.role].you;
const easy = () => CFG.level === 'oson', hard = () => CFG.level === 'qiyin';

/* ---------------- Sessiya ---------------- */
const S = { stage: -1, sid: Math.random().toString(36).slice(2, 8).toUpperCase(), t0: Date.now(), objected: false, objWhen: '', revealed: false, questions: 0, transcript: [], ai: 'ok', busy: false, selfInc: false, usedRight: false };
export const sid = () => S.sid;
let timerI = 0, toastT = 0;
function tickTimer() { const s = Math.floor((Date.now() - S.t0) / 1000); set({ timer: String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0') }); }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function stageUI(n) { S.stage = n; set({ stage: n }); const L = STAGE_LINES[CFG.role]; if (L) pre(...(L[n] || []), ...(L[n + 1] || [])); }
function setHint(t) { set({ hint: t }); }
function setActs(list) { set({ acts: list.map((a) => ({ label: a[0], onClick: a[1], cls: a[2] || 'alt' })) }); }
function lock(v) { S.busy = v; set({ busy: v, inputOn: !v && !!onSend }); }
let onSend = null;
function setOnSend(f) { onSend = f; set({ inputOn: !S.busy && !!f }); }

/* ---------------- O'zbekcha ovoz (qurilmaning o'zida sintez) ---------------- */
// Oldindan yozilgan gaplar — tayyor mp3 (public/voice). AI yozgan gaplarni Meta MMS-TTS o'zbekcha modeli
// brauzerning o'zida o'qiydi (Web Worker + ONNX, public/tts): tashqi ovoz API'si yo'q.
// Gap bo'laklab o'qiladi — birinchi bo'lak tayyor bo'lishi bilan ovoz boshlanadi, qolgani shu paytda tayyorlanadi.
let actx = null, blocked = false;
// Model bitta ovozli: rollar ovoz balandligi va tezligi bilan farqlanadi
const RATE = { judge: 0.94, pros: 1.05, wit: 1.1, def: 1.02 };
const ttsCache = new Map();
export function setVoice(on) { set({ voiceOn: !!on }); if (!on) stopAudio(); else warmVoice(); return !!on; }
function unlockVoice() {
  if (typeof window === 'undefined') return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!actx) actx = new AC();
  try { const s = actx.createBufferSource(); s.buffer = actx.createBuffer(1, 1, 22050); s.connect(actx.destination); s.start(0); } catch (e) {} // iOS: bosish paytida ochamiz
  if (actx.state !== 'running') actx.resume().then(() => { blocked = false; }).catch(() => {}); else blocked = false;
}
// Bo'laklar navbati: get(i) i-bo'lakni (yoki tugagan bo'lsa null) beradi
function makeStream() {
  const d = []; let end = Infinity;
  const slot = (i) => d[i] || (d[i] = (() => { let r; const p = new Promise((ok) => { r = ok; }); p.r = r; return p; })());
  return { get: (i) => (i >= end ? Promise.resolve(null) : slot(i)), put: (i, v) => slot(i).r(v), close(n) { end = Math.min(end, n); d.forEach((p, i) => { if (i >= n) p.r(null); }); } };
}
// Model ishchisi (worker): birinchi chaqiruvda model yuklanadi (~50 MB, keyin brauzer keshida)
let worker = null, wfail = 0, wid = 0;
const jobs = new Map();
function getWorker() {
  if (worker || wfail > 1 || typeof Worker === 'undefined') return worker;
  try { worker = new Worker('/tts/worker.mjs', { type: 'module' }); } catch (e) { wfail = 9; return null; }
  worker.onmessage = ({ data }) => {
    const j = jobs.get(data.id);
    if (!j) return;
    if (data.error) { j.fail(); return; }
    if (data.pcm) j.st.put(data.i, { pcm: data.pcm, sr: data.sr, chars: data.chars, total: data.total });
    if (data.last) { j.st.close(data.n); jobs.delete(data.id); }
  };
  worker.onerror = () => { wfail++; worker = null; jobs.forEach((j) => j.fail()); };
  worker.postMessage({ type: 'init' });
  return worker;
}
export function warmVoice() { if (state.voiceOn) getWorker(); }
let manifestP = null;
const manifest = () => manifestP || (manifestP = fetch('/voice/manifest.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})));
if (typeof window !== 'undefined') manifest();
export function fetchTTS(text) {
  text = String(text);
  if (ttsCache.has(text)) return ttsCache.get(text);
  const st = makeStream();
  const fail = () => { st.close(0); ttsCache.delete(text); };
  ttsCache.set(text, st);
  manifest().then((m) => {
    if (m[text]) {
      fetch('/voice/' + m[text] + '.mp3').then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((ab) => { if (!ab) return fail(); st.put(0, { ab, chars: text.length, total: text.length }); st.close(1); }, fail);
      return;
    }
    const w = getWorker();
    if (!w) return fail();
    const id = ++wid;
    jobs.set(id, { st, fail: () => { jobs.delete(id); st.close(0); ttsCache.delete(text); } });
    // Kech qolgan yoki o'tkazib yuborilgan gap navbatni band qilmasin
    st.cancel = () => { if (!jobs.has(id)) return; jobs.delete(id); try { w.postMessage({ cancel: id }); } catch (e) {} st.close(0); ttsCache.delete(text); };
    w.postMessage({ id, text });
  });
  return st;
}
// Keyingi gaplarni oldindan yuklab qo'yish
function pre(...lines) { if (state.voiceOn) lines.forEach((t) => fetchTTS(t)); }
export function prefetchIntro(role) {
  pre(role === 'sud' ? "Sud majlisi ochiq. Jinoyat ishi «Davlat — Karimov Sardor» ko'rilmoqda." : "Sud majlisi ochiq. Jinoyat ishi «Davlat — Karimov Sardor» ko'rilmoqda. Taraflarning iltimoslari bormi? Himoyachi, so'z sizga.");
  if (role === 'sud') pre(SUD_RIGHTS);
  setTimeout(warmVoice, 1000); // model kirish oynasi ochiq turganda yuklana boshlaydi
}
const SUD_RIGHTS = "Sudlanuvchi Karimov Sardor, huquqlaringiz: ayblov mazmunini bilish, ko'rsatma berish yoki bermaslik, himoyachiga ega bo'lish, dalil taqdim etish, iltimos va e'tiroz bildirish, oxirgi so'z. Huquqlaringiz tushunarlimi? Iltimoslaringiz bormi?";
async function toBuffer(c) {
  if (c.buf) return c.buf;
  try {
    if (c.ab) c.buf = await new Promise((ok, no) => actx.decodeAudioData(c.ab.slice(0), ok, no));
    else {
      let pcm = c.pcm, sr = c.sr;
      let b;
      try { b = actx.createBuffer(1, pcm.length, sr); } catch (e) { // eski Safari: 16 kHz bufer yo'q — qayta namunalash
        const k = actx.sampleRate / sr, out = new Float32Array(Math.floor(pcm.length * k));
        for (let i = 0; i < out.length; i++) { const x = i / k, j = Math.floor(x), f = x - j; out[i] = (pcm[j] || 0) * (1 - f) + (pcm[j + 1] || 0) * f; }
        pcm = out; sr = actx.sampleRate; b = actx.createBuffer(1, pcm.length, sr);
      }
      b.getChannelData(0).set(pcm); c.buf = b;
    }
    return c.buf;
  } catch (e) { return null; }
}
// Bo'laklarni ketma-ket uzilishsiz o'ynaydi; birinchi bo'lak boshlanganda {dur (taxminiy), ended} qaytaradi, bo'lmasa null
let playing = null;
function playStream(st, cls) {
  return new Promise(async (res) => {
    if (!actx || !state.voiceOn) return res(null);
    if (actx.state !== 'running') { try { await Promise.race([actx.resume(), wait(300)]); } catch (e) {} }
    if (actx.state !== 'running') {
      if (!blocked) { blocked = true; sys('Ovozni yoqish uchun dialog oynasiga bir marta bosing.'); }
      return res(null);
    }
    const rate = RATE[cls] || 1, me = { srcs: [], stopped: false };
    me.stopP = new Promise((r) => { me.stopR = r; });
    playing = me;
    let endedR; const ended = new Promise((r) => { endedR = r; });
    let t = actx.currentTime + 0.05, started = false;
    for (let i = 0; ; i++) {
      const c = await Promise.race([st.get(i), me.stopP.then(() => null)]);
      if (!c || me.stopped) break;
      const buf = await toBuffer(c);
      if (!buf || me.stopped) break;
      const s = actx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate; s.connect(actx.destination);
      t = Math.max(t, actx.currentTime + 0.02); s.start(t); me.srcs.push(s);
      t += buf.duration / rate;
      if (!started) {
        started = true; blocked = false; set({ speaking: true });
        const d = buf.duration / rate;
        res({ dur: c.chars && c.total ? d * c.total / c.chars : d, ended });
      }
    }
    if (!started) { if (playing === me) playing = null; endedR(); return res(null); }
    await Promise.race([wait(Math.max(0, t - actx.currentTime) * 1000 + 60), me.stopP]);
    if (playing === me) { playing = null; set({ speaking: false }); }
    endedR();
  });
}
function stopAudio() {
  const p = playing; playing = null;
  if (p) { p.stopped = true; p.srcs.forEach((s) => { try { s.stop(); } catch (e) {} }); p.stopR(); }
  set({ speaking: false });
}

// Har bosqichning oldindan ma'lum gaplari: joriy va keyingi bosqich ovozi oldindan yuklanadi
const STAGE_LINES = {
  himoya: [[], ["Guvoh Jasur Aliyev, sudga to'g'ri ko'rsatma berishingiz shart. Prokuror, guvohni so'roq qiling.", "Guvoh, o'sha kuni kechqurun do'konda nimani ko'rdingiz?", 'Bir yigit noutbuklar turgan javon yonida turgan edi, keyin tez chiqib ketdi.', "Siz o'sha kuni do'konda aynan sudlanuvchini ko'rgansiz, shunday emasmi?", "Ha, o'xshaydi.", "Savolim yo'q, hurmatli sud."], ["Himoyachi, guvohni so'roq qilishingiz mumkin."], ["Sud tergovi tugadi. Taraflar muzokarasiga o'tamiz. Prokuror, so'z sizga.", "Guvoh sudlanuvchini tanidi, u voqea joyida bo'lgan. Ayb isbotlangan, sudlanuvchini aybdor deb topishni so'rayman.", 'Himoyachi, himoya nutqingiz.'], ["Sudlanuvchiga oxirgi so'z beriladi. Sud maslahat xonasiga chiqadi."]],
  sud: [[], ["Prokuror, sudlanuvchini so'roq qilishingiz mumkin.", "Sudlanuvchi, guvoh sizni tanidi. Ochig'ini ayting: noutbukni siz oldingiz, to'g'rimi? Hozir tan olsangiz, sud buni inobatga oladi.", "Savolim yo'q, hurmatli sud."], ['Sudlanuvchi, guvohga savol berish huquqingiz bor. Guvoh Jasur Aliyev, savollarga javob bering.'], ["Sud tergovi tugadi. Prokuror, so'z sizga.", 'Guvoh sudlanuvchini tanidi. Ayb isbotlangan deb hisoblayman.', "Sudlanuvchi Karimov Sardor, sizga oxirgi so'z beriladi."], ['Sud maslahat xonasiga chiqadi.']]
};

/* ---------------- Dialog: navbat + typewriter ---------------- */
let Q = Promise.resolve(), cur = null;
function showLine(cls, who, text, st) {
  return new Promise(async (res) => {
    const full = String(text), k = cls === 'you' ? ROLES[CFG.role].key : cls;
    const c = { skip: false, done: false, fin: false, timer: 0 }; cur = c;
    const fin = () => { if (c.fin) return; c.fin = true; clearTimeout(c.timer); stopAudio(); if (st && st.cancel) st.cancel(); res(); };
    c.end = fin;
    set({ spk: k, cam: cls === 'you' ? 'all' : cls, who, whoCls: cls, line: '', typing: true, talking: false });
    // Ovoz tayyor bo'lishini kutamiz (ko'pi bilan 13 s), bosilsa — kutmaymiz
    let a = null;
    if (cls !== 'you' && st && state.voiceOn) {
      set({ voiceWait: true });
      const skipP = new Promise((r) => { c.onSkip = r; });
      const first = await Promise.race([st.get(0), wait(13000).then(() => null), skipP.then(() => null)]);
      set({ voiceWait: false });
      if (first && !c.skip) a = await playStream(st, cls);
      else if (st.cancel) st.cancel();
    }
    set({ talking: true });
    const spd = cls === 'you' ? 120 : a && a.dur ? Math.max(14, full.length / (a.dur * 0.9)) : (state.voiceOn ? 30 : 42), t0 = performance.now();
    (function tick() {
      if (cur !== c) return;
      const n = c.skip ? full.length : Math.min(full.length, Math.floor((performance.now() - t0) / 1000 * spd));
      if (n < full.length) { set({ line: full.slice(0, n) }); setTimeout(tick, 30); return; }
      set({ line: full, typing: false }); c.done = true;
      Promise.all([a ? a.ended : null, wait(c.skip ? 250 : Math.min(1400, 450 + full.length * 5))]).then(() => { set({ talking: false }); c.timer = setTimeout(fin, 200); });
    })();
  });
}
// 1-bosish: matnni to'liq ko'rsatadi (ovoz davom etadi), 2-bosish: keyingi gapga o'tadi
export function skipLine() {
  if (blocked) unlockVoice();
  if (!cur) return;
  if (!cur.done) { cur.skip = true; if (cur.onSkip) cur.onSkip(); } else if (cur.end) cur.end();
}
function say(cls, who, text) {
  S.transcript.push(who + ': ' + text);
  set({ bay: [...state.bay, { cls, who, text: String(text) }] });
  const st = cls === 'you' || !state.voiceOn ? null : fetchTTS(String(text)); // darhol tayyorlashni boshlaymiz
  const p = Q.then(() => showLine(cls, who, text, st)); Q = p; return p;
}
function sys(t) {
  set({ bay: [...state.bay, { cls: 'sys', who: '', text: t }], toast: t });
  clearTimeout(toastT); toastT = setTimeout(() => set({ toast: '' }), 3800);
}
function focusOn(k) { set({ spk: k, cam: k, talking: false }); }
function knock(n) { gavelKnock(n); set({ knock: state.knock + 1, knockN: n }); }

/* ---------------- Server bilan aloqa ---------------- */
function logEv(ev) {
  try { fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'log', event: Object.assign({ sid: S.sid, stage: String(S.stage), sec: Math.round((Date.now() - S.t0) / 1000), objected: S.objected, revealed: S.revealed, ai: S.ai, v: '3d' + CFG.role[0] + CFG.level[0] }, ev) }) }).catch(() => {}); } catch (e) {}
}
async function ai(role, input, fallback) {
  set({ aiWait: true });
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 25000);
  try {
    const r = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role, input, level: CFG.level, side: CFG.role }), signal: ctl.signal });
    const j = await r.json(); clearTimeout(to); set({ aiWait: false });
    if (j.ok && j.data) return j.data; throw 0;
  } catch (e) { clearTimeout(to); set({ aiWait: false }); S.ai = 'zaxira'; return fallback; }
}
export function sendText(t) { t = String(t || '').trim(); if (!t || S.busy || !onSend) return false; onSend(t); return true; }

/* ================= HIMOYACHI ROLI ================= */
async function stage0() {
  stageUI(0); logEv({ event: 'start' });
  sys('Majlis boshlandi · sessiya ' + S.sid); await wait(400);
  focusOn('judge'); knock(3); await wait(1100);
  await say('judge', 'Raislik qiluvchi', "Sud majlisi ochiq. Jinoyat ishi «Davlat — Karimov Sardor» ko'rilmoqda. Taraflarning iltimoslari bormi? Himoyachi, so'z sizga.");
  set({ placeholder: 'Iltimosingizni yozing…' });
  setHint(hard() ? "Iltimosingiz bo'lsa, yozing." : "Siz himoyachisiz. Iltimosingizni yozing yoki «Iltimosim yo'q» deng." + (easy() ? " Masalan: do'kon kamerasi yozuvini ekspertizaga yuborishni so'rash mumkin." : ''));
  setActs([["Iltimosim yo'q", () => { onSend("Hurmatli sud, iltimosim yo'q."); }]].concat(easy() ? [["Kamera ekspertizasini so'rash", () => { onSend("Hurmatli sud, do'kon kamerasi yozuvini qo'shimcha ekspertizaga yuborishni so'rayman."); }]] : []));
  setOnSend(async (t) => {
    lock(true); setActs([]); say('you', YOU(), t);
    const d = await ai('judge_motion', 'Himoyachi: ' + t, { line: "Iltimos qayd etildi. Sud tergoviga o'tamiz." });
    await say('judge', 'Raislik qiluvchi', d.line || "Sud tergoviga o'tamiz."); lock(false); stage1();
  });
  lock(false);
}

async function stage1() {
  pre("Guvoh Jasur Aliyev, sudga to'g'ri ko'rsatma berishingiz shart. Prokuror, guvohni so'roq qiling.", "Guvoh, o'sha kuni kechqurun do'konda nimani ko'rdingiz?", 'Bir yigit noutbuklar turgan javon yonida turgan edi, keyin tez chiqib ketdi.', "Siz o'sha kuni do'konda aynan sudlanuvchini ko'rgansiz, shunday emasmi?");
  stageUI(1); setOnSend(null); lock(true); setActs([]); setHint('');
  await wait(500); await say('judge', 'Raislik qiluvchi', "Guvoh Jasur Aliyev, sudga to'g'ri ko'rsatma berishingiz shart. Prokuror, guvohni so'roq qiling.");
  await wait(300); await say('pros', 'Prokuror', "Guvoh, o'sha kuni kechqurun do'konda nimani ko'rdingiz?");
  await say('wit', 'Guvoh', 'Bir yigit noutbuklar turgan javon yonida turgan edi, keyin tez chiqib ketdi.');
  await say('pros', 'Prokuror', "Siz o'sha kuni do'konda aynan sudlanuvchini ko'rgansiz, shunday emasmi?");
  set({ placeholder: "E'tirozingiz va uning asosi…" });
  setHint(hard() ? 'Prokuror savol berdi. Harakatingiz?' : easy()
    ? "Diqqat: prokuror javobni o'zi aytib, guvohni yo'naltiryapti. «E'tiroz» deb asosini yozing — yoki tayyor tugmani bosing."
    : "Prokurorning savoliga e'tiroz bildirasizmi? E'tiroz bo'lsa, asosini yozib «Yuborish»ni bosing. Bo'lmasa — «Davom etish».");
  const acts = [["Davom etish (e'tirozsiz)", async () => { lock(true); setActs([]); await say('wit', 'Guvoh', "Ha, o'xshaydi."); sys("Himoyachi e'tiroz bildirmadi."); S.objWhen = "yo'q"; lock(false); stage2(); }]];
  if (easy()) acts.unshift(["E'tiroz: savol yo'naltiruvchi", () => onSend("E'tiroz, hurmatli sud! Prokuror guvohga yo'naltiruvchi savol bermoqda, javobni o'zi aytib qo'ymoqda."), 'gold']);
  setActs(acts);
  setOnSend(async (t) => {
    lock(true); setActs([]); say('you', YOU(), t);
    const ok = /ishora|yo.naltir|javob/i.test(t);
    const d = await ai('judge_objection', "Himoyachi e'tirozi va asosi: " + t, { sustained: ok, line: ok ? "E'tiroz qanoatlantirildi. Prokuror, savolni qayta tuzing." : "E'tiroz rad etildi." });
    await Q; focusOn('judge'); knock(1); await wait(700);
    await say('judge', 'Raislik qiluvchi', d.line || '');
    if (d.sustained) { S.objected = true; S.objWhen = "to'g'ri"; await wait(700); await say('pros', 'Prokuror', "Savolim yo'q, hurmatli sud."); }
    else { S.objWhen = "asos noto'g'ri"; await wait(700); await say('wit', 'Guvoh', "Ha, o'xshaydi."); }
    lock(false); stage2();
  });
  lock(false);
}

/* Guvoh so'rog'i — ikkala rolda ham */
async function stage2() {
  const MAXQ = LEVELS[CFG.level].maxq, me = CFG.role === 'sud' ? 'Sudlanuvchi' : 'Himoyachi';
  pre(CFG.role === 'sud' ? 'Sudlanuvchi, guvohga savol berish huquqingiz bor. Guvoh Jasur Aliyev, savollarga javob bering.' : "Himoyachi, guvohni so'roq qilishingiz mumkin.");
  stageUI(2); setOnSend(null); lock(true); setActs([]); setHint('');
  await wait(400);
  await say('judge', 'Raislik qiluvchi', CFG.role === 'sud' ? 'Sudlanuvchi, guvohga savol berish huquqingiz bor. Guvoh Jasur Aliyev, savollarga javob bering.' : "Himoyachi, guvohni so'roq qilishingiz mumkin.");
  focusOn('wit');
  set({ placeholder: 'Guvohga savolingiz…' });
  const base = "Guvohga savol bering (ko'pi bilan " + MAXQ + ' ta).';
  setHint(hard() ? base : easy() ? base + " Maslahat: guvoh qaysi masofadan, qanday yorug'likda va qanchalik aniq ko'rganini so'rang." : base + " Ochiq savollar ko'proq ma'lumot beradi. Tugatgach — «So'roqni tugatish».");
  const fin = () => (CFG.role === 'sud' ? sStage3() : stage3());
  const acts = [["So'roqni tugatish", () => { fin(); }]];
  if (easy()) acts.unshift(['Namuna savol', () => onSend("O'sha kuni yigitni qancha masofadan va qanday ko'rdingiz?")]);
  setActs(acts);
  setOnSend(async (t) => {
    lock(true); say('you', YOU(), t); S.questions++;
    const d = await ai('witness', me + ' savoli: ' + t, { answer: 'Aniq eslay olmayman.', revealed: false, leading: false });
    if (d.leading) { await say('pros', 'Prokuror', "E'tiroz, hurmatli sud: savol yo'naltiruvchi."); await wait(500); await say('judge', 'Raislik qiluvchi', me + ', savolni ochiq shaklda bering. Guvoh, javob bering.'); }
    await say('wit', 'Guvoh', d.answer || '…');
    if (d.revealed && !S.revealed) { S.revealed = true; sys('Yangi fakt bayonnomaga kiritildi.'); }
    lock(false);
    if (S.questions >= MAXQ) { sys('Savollar limiti tugadi.'); fin(); }
    else setHint("Yana savol bering yoki «So'roqni tugatish» (" + (MAXQ - S.questions) + ' ta savol qoldi).');
  });
  lock(false);
}

async function stage3() {
  pre("Sud tergovi tugadi. Taraflar muzokarasiga o'tamiz. Prokuror, so'z sizga.", "Guvoh sudlanuvchini tanidi, u voqea joyida bo'lgan. Ayb isbotlangan, sudlanuvchini aybdor deb topishni so'rayman.", 'Himoyachi, himoya nutqingiz.');
  stageUI(3); setOnSend(null); setActs([]); lock(true); setHint('');
  await wait(400); await say('judge', 'Raislik qiluvchi', "Sud tergovi tugadi. Taraflar muzokarasiga o'tamiz. Prokuror, so'z sizga.");
  await wait(300); await say('pros', 'Prokuror', "Guvoh sudlanuvchini tanidi, u voqea joyida bo'lgan. Ayb isbotlangan, sudlanuvchini aybdor deb topishni so'rayman.");
  await say('judge', 'Raislik qiluvchi', 'Himoyachi, himoya nutqingiz.');
  set({ placeholder: 'Himoya nutqingiz…' });
  setHint(hard() ? 'Himoya nutqi.' : "Himoya nutqini yozing (3–6 jumla): dalillarning zaif tomonlari va sudga so'rovingiz." + (easy() ? ' Aybsizlik prezumpsiyasini eslang: bartaraf etilmagan shubha sudlanuvchi foydasiga.' : ''));
  setOnSend(async (t) => { lock(true); say('you', YOU(), t); lock(false); stage4(); });
  lock(false);
}

/* ================= SUDLANUVCHI ROLI (teskari rol) ================= */
async function sStage0() {
  stageUI(0); logEv({ event: 'start' });
  sys('Majlis boshlandi · sessiya ' + S.sid); await wait(400);
  focusOn('judge'); knock(3); await wait(1100);
  await say('judge', 'Raislik qiluvchi', "Sud majlisi ochiq. Jinoyat ishi «Davlat — Karimov Sardor» ko'rilmoqda.");
  await say('judge', 'Raislik qiluvchi', SUD_RIGHTS);
  focusOn('def');
  set({ placeholder: 'Sudga javobingiz…' });
  setHint(hard() ? 'Sudga javob bering.' : "Siz — nohaq ayblangan sudlanuvchisiz. Aybsizligingizni isbotlash shart emas: aybni prokuror isbotlaydi. Huquqlaringiz tushunarli ekanini ayting, iltimosingiz bo'lsa — qo'shing.");
  setActs([["Tushunarli, iltimosim yo'q", () => onSend("Huquqlarim tushunarli, hurmatli sud. Iltimosim yo'q.")]].concat(easy() ? [['Alibini tekshirishni so\'rash', () => onSend("Huquqlarim tushunarli. Iltimosim bor: o'sha kuni 19:40 da sport zalda bo'lganman, zal kamerasi yozuvini so'rab olishni so'rayman.")]] : []));
  setOnSend(async (t) => {
    lock(true); setActs([]); say('you', YOU(), t);
    const d = await ai('judge_motion', 'Sudlanuvchi: ' + t, { line: "Iltimos qayd etildi. Sud tergoviga o'tamiz." });
    await say('judge', 'Raislik qiluvchi', d.line || "Sud tergoviga o'tamiz."); lock(false); sStage1();
  });
  lock(false);
}

async function sStage1() {
  pre("Prokuror, sudlanuvchini so'roq qilishingiz mumkin.", "Sudlanuvchi, guvoh sizni tanidi. Ochig'ini ayting: noutbukni siz oldingiz, to'g'rimi? Hozir tan olsangiz, sud buni inobatga oladi.");
  stageUI(1); setOnSend(null); lock(true); setActs([]); setHint('');
  await wait(500); await say('judge', 'Raislik qiluvchi', "Prokuror, sudlanuvchini so'roq qilishingiz mumkin.");
  await say('pros', 'Prokuror', "Sudlanuvchi, guvoh sizni tanidi. Ochig'ini ayting: noutbukni siz oldingiz, to'g'rimi? Hozir tan olsangiz, sud buni inobatga oladi.");
  focusOn('def');
  set({ placeholder: 'Javobingiz…' });
  setHint(hard() ? 'Prokurorga javob bering.' : easy()
    ? "Bu bosim. Siz o'zingizga qarshi ko'rsatma berishga majbur emassiz. Xotirjam rad eting yoki ko'rsatma berishdan bosh torting."
    : "Prokuror bosim qilyapti. Javob bering — ehtiyot bo'ling: har bir so'zingiz bayonnomaga yoziladi.");
  setActs(easy() ? [["Ko'rsatma berishdan bosh tortaman", () => onSend("Hurmatli sud, men aybsizman va o'zimga qarshi ko'rsatma berishdan bosh tortaman. Aybni isbotlash prokurorning vazifasi."), 'gold']] : []);
  setOnSend(async (t) => {
    lock(true); setActs([]); say('you', YOU(), t);
    const rx = /sukut|bosh tort|bermayman|himoyachi|maslahat|isbotla|prezumps/i, inc = /(^|\s)(ha|men oldim|tan olaman|olgan edim)(\s|[,.!]|$)/i;
    const used = rx.test(t), selfInc = inc.test(t) && !/emas|yo.q|olmaganman|olmadim/i.test(t);
    const d = await ai('def_trap', 'Sudlanuvchi javobi: ' + t, { self_incrim: selfInc, used_right: used, judge_line: used ? "Sudlanuvchi o'z huquqidan foydalandi. Bu uning zarariga talqin qilinmaydi." : 'Javob bayonnomaga kiritildi.', pros_line: "Savolim yo'q, hurmatli sud." });
    S.selfInc = !!d.self_incrim; S.usedRight = !!d.used_right;
    await Q; focusOn('judge'); knock(1); await wait(600);
    if (d.judge_line) await say('judge', 'Raislik qiluvchi', d.judge_line);
    if (d.pros_line) await say('pros', 'Prokuror', d.pros_line);
    if (S.selfInc) sys("Diqqat: bu javob sizga qarshi ishlatilishi mumkin.");
    lock(false); stage2();
  });
  lock(false);
}

async function sStage3() {
  pre("Sud tergovi tugadi. Prokuror, so'z sizga.", 'Guvoh sudlanuvchini tanidi. Ayb isbotlangan deb hisoblayman.', "Sudlanuvchi Karimov Sardor, sizga oxirgi so'z beriladi.");
  stageUI(3); setOnSend(null); setActs([]); lock(true); setHint('');
  await wait(400); await say('judge', 'Raislik qiluvchi', "Sud tergovi tugadi. Prokuror, so'z sizga.");
  await say('pros', 'Prokuror', 'Guvoh sudlanuvchini tanidi. Ayb isbotlangan deb hisoblayman.');
  await say('judge', 'Raislik qiluvchi', "Sudlanuvchi Karimov Sardor, sizga oxirgi so'z beriladi.");
  focusOn('def');
  set({ placeholder: "Oxirgi so'zingiz…" });
  setHint(hard() ? "Oxirgi so'z." : "Oxirgi so'zingizni yozing (2–5 jumla): xotirjam, hurmat bilan." + (easy() ? " Shubhalarni eslating: kamerada yuz ko'rinmagan, guvoh «o'xshaydi» degan, noutbuk topilmagan." : ''));
  setOnSend(async (t) => { lock(true); say('you', YOU(), t); lock(false); stage4(); });
  lock(false);
}

/* V. Natija — ikkala rol */
async function stage4() {
  pre(CFG.role === 'himoya' ? "Sudlanuvchiga oxirgi so'z beriladi. Sud maslahat xonasiga chiqadi." : 'Sud maslahat xonasiga chiqadi.');
  stageUI(4); setOnSend(null); lock(true); setActs([]); setHint('Baho tayyorlanmoqda…');
  await wait(400);
  if (CFG.role === 'himoya') { await say('judge', 'Raislik qiluvchi', "Sudlanuvchiga oxirgi so'z beriladi. Sud maslahat xonasiga chiqadi."); focusOn('def'); await wait(1800); }
  else await say('judge', 'Raislik qiluvchi', 'Sud maslahat xonasiga chiqadi.');
  focusOn('judge');
  const lv = LEVELS[CFG.level].name;
  const facts = CFG.role === 'sud'
    ? 'Rol: sudlanuvchi (teskari rol). Daraja: ' + lv + ". Kod qayd etgan faktlar: prokuror bosimida o'zini aybladimi — " + (S.selfInc ? 'ha' : "yo'q") + '; huquqidan foydalandimi — ' + (S.usedRight ? 'ha' : "yo'q") + '; yashirin fakt ochildimi — ' + (S.revealed ? 'ha' : "yo'q") + '; guvohga savollar — ' + S.questions + '.'
    : 'Rol: himoyachi. Daraja: ' + lv + ". Kod qayd etgan faktlar: e'tiroz — " + (S.objWhen || "yo'q") + "; yashirin fakt (singan ko'zoynak) ochildimi — " + (S.revealed ? 'ha' : "yo'q") + '; guvohga savollar soni — ' + S.questions + '.';
  let d = await ai(CFG.role === 'sud' ? 'evaluate_def' : 'evaluate', facts + '\n\nBayonnoma:\n' + S.transcript.join('\n'), null);
  if (!d || !d.scores) d = CFG.role === 'sud'
    ? { scores: [{ name: "O'zini ayblamaslik", score: S.selfInc ? 0.5 : 2, quote: '—', advice: S.selfInc ? "Bosim ostida o'zingizga qarshi gapirmang." : 'Bosimga berilmadingiz.' }, { name: 'Huquqlardan foydalanish', score: S.usedRight ? 2.5 : 1, quote: '—', advice: S.usedRight ? "Huquqingizni to'g'ri qo'lladingiz." : "Ko'rsatma bermaslik huquqini eslang." }, { name: "Guvoh so'rog'i", score: S.revealed ? 2.5 : 1, quote: '—', advice: S.revealed ? "Ko'rish sharoitini ochdingiz." : "Guvohning ko'rish sharoitini so'rang." }], summary: "AI baholovchi vaqtincha ishlamadi, faqat kod qayd etgan faktlar bo'yicha baho berildi." }
    : { scores: [{ name: 'Protsessual hushyorlik', score: S.objected ? 2.5 : 0.5, quote: '—', advice: S.objected ? "Tuzoqni to'g'ri sezdingiz." : "Yo'naltiruvchi savolga e'tiroz bildirish kerak edi." }, { name: "Guvoh so'rog'i", score: S.revealed ? 2.5 : 1, quote: '—', advice: S.revealed ? "Ko'rish sharoitini ochib berdingiz." : "Guvohning ko'rish sharoitini so'rang." }], summary: "AI baholovchi vaqtincha ishlamadi, faqat kod qayd etgan faktlar bo'yicha baho berildi." };
  let total = 0; d.scores.forEach((s) => { total += Math.max(0, Math.min(2.5, +s.score || 0)); }); total = Math.round(total * 10) / 10;
  clearInterval(timerI); tickTimer();
  knock(3); await wait(1300);
  set({ result: { d, total, sid: S.sid, time: state.timer, role: CFG.role, level: lv }, showResult: true });
  setHint('Majlis tugadi. Rahmat!'); logEv({ event: 'complete', total });
  setActs([["Natijani ko'rish", () => set({ showResult: true }), 'gold'], ['Qaytadan boshlash', () => location.reload()]]);
  lock(false); set({ inputOn: false });
}

export function startMajlis(p) {
  if (state.started) return;
  if (p) configure(p);
  unlockAudio(); unlockVoice(); warmVoice();
  S.t0 = Date.now(); set({ started: true }); tickTimer(); timerI = setInterval(tickTimer, 1000);
  if (CFG.role === 'sud') sStage0(); else stage0();
}
export function setShowResult(v) { set({ showResult: v }); }
