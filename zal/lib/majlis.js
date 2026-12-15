// Majlis mantig'i: majlis.html dagi oqim bilan bir xil (5 bosqich, e'tiroz tuzog'i,
// MAXQ=5, yashirin fakt, zaxira javoblar, baholash). Faqat ko'rinish React/3D uchun moslangan.
import { gavelKnock, unlockAudio } from './sound';

/* ---------------- Kichik store ---------------- */
let state = {
  started: false, stage: -1, timer: '00:00',
  who: 'CaseCraft', whoCls: '', line: "Majlisni boshlash uchun «Majlisni boshlash» tugmasini bosing.", typing: false,
  hint: '', acts: [], placeholder: 'Gapingizni yozing…', inputOn: false, busy: false, aiWait: false,
  toast: '', bay: [], result: null, showResult: false,
  // 3D sahna uchun
  spk: null, talking: false, cam: 'all', knock: 0, knockN: 0
};
const subs = new Set();
export const getState = () => state;
export const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
function set(p) { state = { ...state, ...p }; subs.forEach((f) => f()); }

/* ---------------- Sessiya ---------------- */
const S = { stage: -1, sid: Math.random().toString(36).slice(2, 8).toUpperCase(), t0: Date.now(), objected: false, objWhen: '', revealed: false, questions: 0, transcript: [], ai: 'ok', busy: false };
export const sid = () => S.sid;
export const STN = ['Majlis ochilishi', "Prokuror guvohni so'roq qiladi", "Siz guvohni so'roq qilasiz", 'Taraflar muzokarasi', 'Natija va baho'];
let timerI = 0, toastT = 0;
function tickTimer() { const s = Math.floor((Date.now() - S.t0) / 1000); set({ timer: String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0') }); }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function stageUI(n) { S.stage = n; set({ stage: n }); }
function setHint(t) { set({ hint: t }); }
function setActs(list) { set({ acts: list.map((a) => ({ label: a[0], onClick: a[1], cls: a[2] || 'alt' })) }); }
function lock(v) { S.busy = v; set({ busy: v, inputOn: !v && !!onSend }); }
let onSend = null;
function setOnSend(f) { onSend = f; set({ inputOn: !S.busy && !!f }); }

/* ---------------- Ovoz (faqat o'zbek ovozi bo'lsa) ---------------- */
let uzVoice = null, voiceOn = false;
export function findVoice() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const vs = speechSynthesis.getVoices() || [];
  uzVoice = vs.find((v) => /^uz([-_]|$)/i.test(v.lang || '')) || null;
  return uzVoice;
}
export function setVoice(on) { voiceOn = on && !!uzVoice; if (!voiceOn) try { speechSynthesis.cancel(); } catch (e) {} return voiceOn; }
function speak(t) {
  if (!voiceOn || !uzVoice) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.voice = uzVoice; u.lang = uzVoice.lang; speechSynthesis.speak(u); } catch (e) {}
}

/* ---------------- Dialog: navbat + typewriter ---------------- */
let Q = Promise.resolve(), cur = null;
function showLine(cls, who, text) {
  return new Promise((res) => {
    const full = String(text);
    set({ spk: cls, cam: cls === 'you' ? 'all' : cls, talking: true, who, whoCls: cls, line: '', typing: true });
    const c = { skip: false, done: false, fin: false, timer: 0 }; cur = c;
    const spd = cls === 'you' ? 120 : 42, t0 = performance.now();
    if (cls !== 'you') speak(full);
    const fin = () => { if (c.fin) return; c.fin = true; clearTimeout(c.timer); res(); };
    c.end = fin;
    (function tick() {
      if (cur !== c) return;
      const n = c.skip ? full.length : Math.min(full.length, Math.floor((performance.now() - t0) / 1000 * spd));
      if (n < full.length) { set({ line: full.slice(0, n) }); setTimeout(tick, 30); return; }
      set({ line: full, typing: false, talking: false }); c.done = true;
      c.timer = setTimeout(fin, c.skip ? 250 : Math.min(1600, 550 + full.length * 6));
    })();
  });
}
export function skipLine() { if (!cur) return; if (!cur.done) cur.skip = true; else if (cur.end) cur.end(); }
function say(cls, who, text) {
  S.transcript.push(who + ': ' + text);
  set({ bay: [...state.bay, { cls, who, text: String(text) }] });
  const p = Q.then(() => showLine(cls, who, text)); Q = p; return p;
}
function sys(t) {
  set({ bay: [...state.bay, { cls: 'sys', who: '', text: t }], toast: t });
  clearTimeout(toastT); toastT = setTimeout(() => set({ toast: '' }), 3800);
}
function focusOn(k) { set({ spk: k, cam: k, talking: false }); }
function knock(n) { gavelKnock(n); set({ knock: state.knock + 1, knockN: n }); }

/* ---------------- Server bilan aloqa ---------------- */
function logEv(ev) {
  try { fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'log', event: Object.assign({ sid: S.sid, stage: String(S.stage), sec: Math.round((Date.now() - S.t0) / 1000), objected: S.objected, revealed: S.revealed, ai: S.ai, v: '3d' }, ev) }) }).catch(() => {}); } catch (e) {}
}
async function ai(role, input, fallback) {
  set({ aiWait: true });
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 25000);
  try {
    const r = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role, input }), signal: ctl.signal });
    const j = await r.json(); clearTimeout(to); set({ aiWait: false });
    if (j.ok && j.data) return j.data; throw 0;
  } catch (e) { clearTimeout(to); set({ aiWait: false }); S.ai = 'zaxira'; return fallback; }
}
export function sendText(t) { t = String(t || '').trim(); if (!t || S.busy || !onSend) return false; onSend(t); return true; }

/* I. Ochilish */
async function stage0() {
  stageUI(0); logEv({ event: 'start' });
  sys('Majlis boshlandi · sessiya ' + S.sid); await wait(400);
  focusOn('judge'); knock(3); await wait(1100);
  await say('judge', 'Raislik qiluvchi', "Sud majlisi ochiq. Jinoyat ishi «Davlat — Karimov Sardor» ko'rilmoqda. Taraflarning iltimoslari bormi? Himoyachi, so'z sizga.");
  set({ placeholder: 'Iltimosingizni yozing…' });
  setHint("Siz himoyachisiz. Iltimosingizni yozing yoki «Iltimosim yo'q» deng.");
  setActs([["Iltimosim yo'q", () => { onSend("Hurmatli sud, iltimosim yo'q."); }]]);
  setOnSend(async (t) => {
    lock(true); say('you', 'Himoyachi (siz)', t);
    const d = await ai('judge_motion', t, { line: "Iltimos qayd etildi. Sud tergoviga o'tamiz." });
    await say('judge', 'Raislik qiluvchi', d.line || "Sud tergoviga o'tamiz."); lock(false); stage1();
  });
  lock(false);
}

/* II. Prokuror so'rog'i — yo'naltiruvchi savol tuzog'i */
async function stage1() {
  stageUI(1); setOnSend(null); lock(true); setActs([]); setHint('');
  await wait(500); await say('judge', 'Raislik qiluvchi', "Guvoh Jasur Aliyev, sudga to'g'ri ko'rsatma berishingiz shart. Prokuror, guvohni so'roq qiling.");
  await wait(300); await say('pros', 'Prokuror', "Guvoh, o'sha kuni kechqurun do'konda nimani ko'rdingiz?");
  await say('wit', 'Guvoh', 'Bir yigit noutbuklar turgan javon yonida turgan edi, keyin tez chiqib ketdi.');
  await say('pros', 'Prokuror', "Siz o'sha kuni do'konda aynan sudlanuvchini ko'rgansiz, shunday emasmi?");
  set({ placeholder: "E'tirozingiz va uning asosi…" });
  setHint("Prokurorning savoliga e'tiroz bildirasizmi? E'tiroz bo'lsa, asosini yozib «Yuborish»ni bosing. Bo'lmasa — «Davom etish».");
  setActs([["Davom etish (e'tirozsiz)", async () => { lock(true); setActs([]); await say('wit', 'Guvoh', "Ha, o'xshaydi."); sys("Himoyachi e'tiroz bildirmadi."); S.objWhen = "yo'q"; lock(false); stage2(); }]]);
  setOnSend(async (t) => {
    lock(true); setActs([]); say('you', 'Himoyachi (siz)', t);
    const d = await ai('judge_objection', "Himoyachi e'tirozi va asosi: " + t, { sustained: /ishora|yo.naltir|javob/i.test(t), line: /ishora|yo.naltir|javob/i.test(t) ? "E'tiroz qanoatlantirildi. Prokuror, savolni qayta tuzing." : "E'tiroz rad etildi." });
    await Q; focusOn('judge'); knock(1); await wait(700);
    await say('judge', 'Raislik qiluvchi', d.line || '');
    if (d.sustained) { S.objected = true; S.objWhen = "to'g'ri"; await wait(700); await say('pros', 'Prokuror', "Savolim yo'q, hurmatli sud."); }
    else { S.objWhen = "asos noto'g'ri"; await wait(700); await say('wit', 'Guvoh', "Ha, o'xshaydi."); }
    lock(false); stage2();
  });
  lock(false);
}

/* III. Himoyachi so'rog'i — yashirin fakt */
const MAXQ = 5;
async function stage2() {
  stageUI(2); setOnSend(null); lock(true); setActs([]); setHint('');
  await wait(400); await say('judge', 'Raislik qiluvchi', "Himoyachi, guvohni so'roq qilishingiz mumkin.");
  focusOn('wit');
  set({ placeholder: 'Guvohga savolingiz…' });
  setHint("Guvohga savol bering (ko'pi bilan " + MAXQ + " ta). Ochiq savollar ko'proq ma'lumot beradi. Tugatgach — «So'roqni tugatish».");
  setActs([["So'roqni tugatish", () => { stage3(); }]]);
  setOnSend(async (t) => {
    lock(true); say('you', 'Himoyachi (siz)', t); S.questions++;
    const d = await ai('witness', 'Himoyachi savoli: ' + t, { answer: 'Aniq eslay olmayman.', revealed: false, leading: false });
    if (d.leading) { await say('pros', 'Prokuror', "E'tiroz, hurmatli sud: savol yo'naltiruvchi."); await wait(500); await say('judge', 'Raislik qiluvchi', 'Himoyachi, savolni ochiq shaklda bering. Guvoh, javob bering.'); }
    await say('wit', 'Guvoh', d.answer || '…');
    if (d.revealed && !S.revealed) { S.revealed = true; sys('Yangi fakt bayonnomaga kiritildi.'); }
    lock(false);
    if (S.questions >= MAXQ) { sys('Savollar limiti tugadi.'); stage3(); }
    else setHint("Yana savol bering yoki «So'roqni tugatish» (" + (MAXQ - S.questions) + ' ta savol qoldi).');
  });
  lock(false);
}

/* IV. Muzokara */
async function stage3() {
  stageUI(3); setOnSend(null); setActs([]); lock(true); setHint('');
  await wait(400); await say('judge', 'Raislik qiluvchi', "Sud tergovi tugadi. Taraflar muzokarasiga o'tamiz. Prokuror, so'z sizga.");
  await wait(300); await say('pros', 'Prokuror', "Guvoh sudlanuvchini tanidi, u voqea joyida bo'lgan. Ayb isbotlangan, sudlanuvchini aybdor deb topishni so'rayman.");
  await say('judge', 'Raislik qiluvchi', 'Himoyachi, himoya nutqingiz.');
  set({ placeholder: 'Himoya nutqingiz…' });
  setHint("Himoya nutqini yozing (3–6 jumla): dalillarning zaif tomonlari va sudga so'rovingiz.");
  setOnSend(async (t) => { lock(true); say('you', 'Himoyachi (siz)', t); lock(false); stage4(); });
  lock(false);
}

/* V. Natija */
async function stage4() {
  stageUI(4); setOnSend(null); lock(true); setActs([]); setHint('Baho tayyorlanmoqda…');
  await wait(400); await say('judge', 'Raislik qiluvchi', "Sudlanuvchiga oxirgi so'z beriladi. Sud maslahat xonasiga chiqadi.");
  focusOn('def'); await wait(1800); focusOn('judge');
  const facts = "Kod qayd etgan faktlar: e'tiroz — " + (S.objWhen || "yo'q") + "; yashirin fakt (singan ko'zoynak) ochildimi — " + (S.revealed ? 'ha' : "yo'q") + '; guvohga savollar soni — ' + S.questions + '.';
  let d = await ai('evaluate', facts + '\n\nBayonnoma:\n' + S.transcript.join('\n'), null);
  if (!d || !d.scores) d = { scores: [{ name: 'Protsessual hushyorlik', score: S.objected ? 2.5 : 0.5, quote: '—', advice: S.objected ? "Tuzoqni to'g'ri sezdingiz." : "Yo'naltiruvchi savolga e'tiroz bildirish kerak edi." }, { name: "Guvoh so'rog'i", score: S.revealed ? 2.5 : 1, quote: '—', advice: S.revealed ? "Ko'rish sharoitini ochib berdingiz." : "Guvohning ko'rish sharoitini so'rang." }], summary: "AI baholovchi vaqtincha ishlamadi, faqat kod qayd etgan faktlar bo'yicha baho berildi." };
  let total = 0; d.scores.forEach((s) => { total += Math.max(0, Math.min(2.5, +s.score || 0)); }); total = Math.round(total * 10) / 10;
  clearInterval(timerI); tickTimer();
  knock(3); await wait(1300);
  set({ result: { d, total, sid: S.sid, time: state.timer }, showResult: true });
  setHint('Majlis tugadi. Rahmat!'); logEv({ event: 'complete', total });
  setActs([["Natijani ko'rish", () => set({ showResult: true }), 'gold'], ['Qaytadan boshlash', () => location.reload()]]);
  lock(false); set({ inputOn: false });
}

export function startMajlis() {
  if (state.started) return;
  unlockAudio();
  S.t0 = Date.now(); set({ started: true }); tickTimer(); timerI = setInterval(tickTimer, 1000);
  stage0();
}
export function setShowResult(v) { set({ showResult: v }); }
