// Majlis mantig'i: 2 rol (himoyachi / sudlanuvchi — teskari rol) × 3 daraja (oson, o'rta, qiyin).
// Har rolda 5 bosqich, tuzoq, yashirin fakt, zaxira javoblar, baholash. Ovoz — o'zbekcha AI sintezi (/api/tts).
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

/* ---------------- O'zbekcha ovoz (AI sintezi) ---------------- */
// Ovoz oldindan yuklanadi (kesh), matn ovoz bilan bir vaqtda va uning davomiyligiga mos tezlikda chiqadi.
let audioEl = null, blocked = false;
const RATE = { judge: 0.95, pros: 1.04, wit: 1.0, def: 1.0 };
const ttsCache = new Map();
export function setVoice(on) { set({ voiceOn: !!on }); if (!on && audioEl) { try { audioEl.pause(); } catch (e) {} } return !!on; }
function silentWav() {
  const n = 800, b = new ArrayBuffer(44 + n), v = new DataView(b), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
}
function unlockVoice() {
  if (typeof Audio === 'undefined') return;
  if (!audioEl) { audioEl = new Audio(); audioEl.preload = 'auto'; audioEl.setAttribute('playsinline', ''); }
  try { audioEl.src = silentWav(); audioEl.play().then(() => { blocked = false; }).catch(() => {}); } catch (e) {} // iOS: bosish paytida ovozni ochamiz
}
// Oldindan yozilgan gaplar — tayyor mp3 (public/voice); faqat AI yozgan gaplar jonli sintez qilinadi
let manifestP = null;
const manifest = () => manifestP || (manifestP = fetch('/voice/manifest.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})));
if (typeof window !== 'undefined') manifest();
let inFlight = 0; const waiting = [];
const slot = () => (inFlight < 1 ? (inFlight++, Promise.resolve()) : new Promise((r) => waiting.push(r)).then(() => { inFlight++; }));
const release = () => { inFlight--; const n = waiting.shift(); if (n) n(); };
export function fetchTTS(text) {
  text = String(text);
  if (ttsCache.has(text)) return ttsCache.get(text);
  const p = manifest().then((m) => {
    if (m[text]) return fetch('/voice/' + m[text] + '.mp3').then((r) => (r.ok ? r.blob() : null)).catch(() => null);
    return slot().then(() => fetch('/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) })
      .then((r) => (r.ok ? r.blob() : null))).then((b) => { release(); return b; }, () => { release(); return null; });
  }).then((b) => { if (!b) ttsCache.delete(text); return b; });
  ttsCache.set(text, p);
  return p;
}
// Keyingi gaplarni oldindan yuklab qo'yish
function pre(...lines) { if (state.voiceOn) lines.forEach((t) => fetchTTS(t)); }
export function prefetchIntro(role) {
  pre(role === 'sud' ? "Sud majlisi ochiq. Jinoyat ishi «Davlat — Karimov Sardor» ko'rilmoqda." : "Sud majlisi ochiq. Jinoyat ishi «Davlat — Karimov Sardor» ko'rilmoqda. Taraflarning iltimoslari bormi? Himoyachi, so'z sizga.");
  if (role === 'sud') pre(SUD_RIGHTS);
}
const SUD_RIGHTS = "Sudlanuvchi Karimov Sardor, huquqlaringiz: ayblov mazmunini bilish, ko'rsatma berish yoki bermaslik, himoyachiga ega bo'lish, dalil taqdim etish, iltimos va e'tiroz bildirish, oxirgi so'z. Huquqlaringiz tushunarlimi? Iltimoslaringiz bormi?";
// Audioni boshlaydi; {dur, ended} qaytaradi yoki null
function startAudio(blob, cls) {
  return new Promise((res) => {
    if (!blob || !audioEl || !state.voiceOn) return res(null);
    const url = URL.createObjectURL(blob);
    let endedR; const ended = new Promise((r) => { endedR = r; });
    const done = () => { URL.revokeObjectURL(url); set({ speaking: false }); endedR(); };
    audioEl.onended = done; audioEl.onerror = () => { done(); res(null); };
    audioEl.onloadedmetadata = null;
    audioEl.src = url; audioEl.playbackRate = RATE[cls] || 1;
    audioEl.play().then(() => {
      blocked = false; set({ speaking: true });
      const d = audioEl.duration;
      res({ dur: isFinite(d) && d > 0 ? d / (RATE[cls] || 1) : 0, ended });
    }).catch((e) => {
      URL.revokeObjectURL(url);
      if (e && e.name === 'NotAllowedError' && !blocked) { blocked = true; sys('Ovozni yoqish uchun dialog oynasiga bir marta bosing.'); }
      res(null);
    });
    setTimeout(done, 45000);
  });
}
function stopAudio() { if (audioEl) { try { audioEl.pause(); } catch (e) {} } set({ speaking: false }); }

// Har bosqichning oldindan ma'lum gaplari: joriy va keyingi bosqich ovozi oldindan yuklanadi
const STAGE_LINES = {
  himoya: [[], ["Guvoh Jasur Aliyev, sudga to'g'ri ko'rsatma berishingiz shart. Prokuror, guvohni so'roq qiling.", "Guvoh, o'sha kuni kechqurun do'konda nimani ko'rdingiz?", 'Bir yigit noutbuklar turgan javon yonida turgan edi, keyin tez chiqib ketdi.', "Siz o'sha kuni do'konda aynan sudlanuvchini ko'rgansiz, shunday emasmi?", "Ha, o'xshaydi.", "Savolim yo'q, hurmatli sud."], ["Himoyachi, guvohni so'roq qilishingiz mumkin."], ["Sud tergovi tugadi. Taraflar muzokarasiga o'tamiz. Prokuror, so'z sizga.", "Guvoh sudlanuvchini tanidi, u voqea joyida bo'lgan. Ayb isbotlangan, sudlanuvchini aybdor deb topishni so'rayman.", 'Himoyachi, himoya nutqingiz.'], ["Sudlanuvchiga oxirgi so'z beriladi. Sud maslahat xonasiga chiqadi."]],
  sud: [[], ["Prokuror, sudlanuvchini so'roq qilishingiz mumkin.", "Sudlanuvchi, guvoh sizni tanidi. Ochig'ini ayting: noutbukni siz oldingiz, to'g'rimi? Hozir tan olsangiz, sud buni inobatga oladi.", "Savolim yo'q, hurmatli sud."], ['Sudlanuvchi, guvohga savol berish huquqingiz bor. Guvoh Jasur Aliyev, savollarga javob bering.'], ["Sud tergovi tugadi. Prokuror, so'z sizga.", 'Guvoh sudlanuvchini tanidi. Ayb isbotlangan deb hisoblayman.', "Sudlanuvchi Karimov Sardor, sizga oxirgi so'z beriladi."], ['Sud maslahat xonasiga chiqadi.']]
};

/* ---------------- Dialog: navbat + typewriter ---------------- */
let Q = Promise.resolve(), cur = null;
function showLine(cls, who, text, ttsP) {
  return new Promise(async (res) => {
    const full = String(text), k = cls === 'you' ? ROLES[CFG.role].key : cls;
    const c = { skip: false, done: false, fin: false, timer: 0 }; cur = c;
    const fin = () => { if (c.fin) return; c.fin = true; clearTimeout(c.timer); stopAudio(); res(); };
    c.end = fin;
    set({ spk: k, cam: cls === 'you' ? 'all' : cls, who, whoCls: cls, line: '', typing: true, talking: false });
    // Ovoz tayyor bo'lishini kutamiz (ko'pi bilan 13 s), bosilsa — kutmaymiz
    let a = null;
    if (cls !== 'you' && ttsP && state.voiceOn) {
      set({ voiceWait: true });
      const skipP = new Promise((r) => { c.onSkip = r; });
      const blob = await Promise.race([ttsP, wait(13000).then(() => null), skipP.then(() => null)]);
      set({ voiceWait: false });
      if (blob && !c.skip) a = await startAudio(blob, cls);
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
  const ttsP = cls === 'you' || !state.voiceOn ? null : fetchTTS(String(text)); // darhol yuklashni boshlaymiz
  const p = Q.then(() => showLine(cls, who, text, ttsP)); Q = p; return p;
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
  unlockAudio(); unlockVoice();
  S.t0 = Date.now(); set({ started: true }); tickTimer(); timerI = setInterval(tickTimer, 1000);
  if (CFG.role === 'sud') sStage0(); else stage0();
}
export function setShowResult(v) { set({ showResult: v }); }
