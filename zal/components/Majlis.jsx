'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import { getState, subscribe, startMajlis, sendText, skipLine, setShowResult, setVoice, STN, LEVELS, prefetchIntro } from '@/lib/majlis';

const Stage3D = dynamic(() => import('./Stage3D'), { ssr: false, loading: () => <div className="absolute inset-0 grid place-items-center font-mono text-xs uppercase tracking-widest text-gold">Zal yuklanmoqda…</div> });

const AI_NOTE = "Sudya, prokuror va guvoh javoblarini AI (Gemini) yozadi, ovozini ochiq o'zbekcha model (Meta MMS-TTS) brauzerning o'zida o'qiydi. Baho — AI tavsiyasi, yakuniy bahoni o'qituvchi tasdiqlaydi. To'qima o'quv ishi, real sud qarori emas.";
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
const WHO_COLOR = { judge: 'text-gold', pros: 'text-[#E0776D]', wit: 'text-[#9CC1D9]', you: 'text-txt', def: 'text-[#C9C2B4]' };
const TAGS = {
  himoya: { judge: 'Raislik qiluvchi', pros: 'Prokuror', wit: 'Guvoh · Jasur Aliyev', def: 'Sudlanuvchi · Karimov Sardor', you: 'Himoyachi (siz)' },
  sud: { judge: 'Raislik qiluvchi', pros: 'Prokuror', wit: 'Guvoh · Jasur Aliyev', def: 'Sudlanuvchi (siz)', you: 'Himoyachi' }
};
const useMajlis = () => useSyncExternalStore(subscribe, getState, getState);

function Btn({ cls = 'alt', className = '', ...p }) {
  const base = 'inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl border px-4 text-[15px] font-semibold transition active:scale-[.98] disabled:opacity-40 disabled:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold';
  const v = cls === 'gold' ? 'border-gold bg-gold text-ink hover:brightness-110' : cls === 'light' ? 'border-txt bg-txt text-ink hover:brightness-95' : 'border-[#6a6256] bg-transparent text-txt hover:bg-white/5';
  return <button className={`${base} ${v} ${className}`} {...p} />;
}

function hasWebGL() { try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } }

export default function Majlis() {
  const s = useMajlis();
  const [text, setText] = useState('');
  const [caseOpen, setCaseOpen] = useState(false);
  const [bayOpen, setBayOpen] = useState(false);
  const [fb, setFb] = useState(null); // {msg, stay}
  const [overlay, setOverlay] = useState(true);
  const [gl, setGl] = useState(null);
  const tagRef = useRef(null), inpRef = useRef(null), bayRef = useRef(null), fbTimer = useRef(0);

  const goText = (msg, stay) => { setFb({ msg, stay }); clearTimeout(fbTimer.current); fbTimer.current = setTimeout(() => { location.href = '/matn.html'; }, stay ? 7000 : 3500); };

  useEffect(() => {
    const ok = hasWebGL(); setGl(ok);
    if (!ok) goText("Qurilmangizda 3D grafika (WebGL) ishlamaydi. Matnli versiyaga o'tkazilmoqda…");
    const fit = () => { const h = window.visualViewport ? window.visualViewport.height : window.innerHeight; document.documentElement.style.setProperty('--appH', Math.round(h) + 'px'); if (window.scrollY) window.scrollTo(0, 0); setOverlay(window.innerWidth > 820); };
    fit(); window.addEventListener('resize', fit);
    if (window.visualViewport) { visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit); }
    return () => { window.removeEventListener('resize', fit); if (window.visualViewport) { visualViewport.removeEventListener('resize', fit); visualViewport.removeEventListener('scroll', fit); } };
  }, []);
  useEffect(() => { if (bayOpen && bayRef.current) bayRef.current.scrollTop = bayRef.current.scrollHeight; }, [bayOpen]);

  const submit = () => { if (sendText(text)) { setText(''); inpRef.current && inpRef.current.blur(); } };
  const turn = s.inputOn && s.started;
  const kb = (on) => document.body.classList.toggle('kb', on);
  const TAG = TAGS[s.role] || TAGS.himoya;

  return (
    <div className="fixed inset-x-0 top-0 flex h-[var(--appH,100dvh)] flex-col">
      {/* Yuqori panel: nom, bosqich, taymer */}
      <header className="z-10 flex flex-none items-center gap-3 border-b border-line bg-[#0e0d0c] px-3.5 pt-[calc(8px+env(safe-area-inset-top))] pb-2 max-md:gap-2 max-md:px-2.5">
        <a href="/" className="whitespace-nowrap font-serif text-[23px] text-txt no-underline max-md:text-[19px]">CaseCraft<small className="ml-1.5 align-middle font-mono text-[10px] tracking-widest text-gold max-md:hidden">3D ZAL</small></a>
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <div className="flex flex-none gap-1" aria-label="Bosqichlar">
            {ROMAN.map((r, i) => (
              <span key={r} className={`grid h-6 min-w-[26px] place-items-center rounded-md border font-mono text-[11px] font-semibold max-md:h-[22px] max-md:min-w-[22px] max-md:text-[10px] ${i === s.stage ? 'border-gold bg-gold text-ink' : i < s.stage ? 'border-[#6a6256] text-txt' : 'border-line text-[#7F786B]'}`}>{r}</span>
            ))}
          </div>
          <span className="truncate text-sm text-mute max-md:hidden">{s.stage >= 0 ? ROMAN[s.stage] + ' · ' + STN(s.role)[s.stage] : 'Majlis hali boshlanmadi'}</span>
        </div>
        {s.started && <span className="flex-none rounded-md border border-line px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-wider text-[#CFC6B5] max-md:hidden">{s.role === 'sud' ? 'Sudlanuvchi' : 'Himoyachi'} · {LEVELS[s.level].name}</span>}
        <span className="flex-none font-mono text-[15px] text-gold" aria-label="Vaqt">{s.timer}</span>
      </header>

      {/* 3D sahna */}
      <div id="stage" className="relative min-h-0 flex-1 overflow-hidden bg-[#1d150f] max-md:flex-none max-md:basis-[46%] max-md:landscape:basis-[44%] [.kb_&]:max-md:basis-[24%]">
        {gl && <Stage3D tagRef={tagRef} overlay={overlay} onLowFps={() => goText("Qurilmangiz 3D sahnani juda sekin ko'rsatyapti. Matnli versiyaga o'tkazilmoqda…", true)} />}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(10,6,3,.55))]" />
        <div ref={tagRef} className="pointer-events-none absolute left-0 top-0 z-[2] whitespace-nowrap rounded-full border border-gold/70 bg-[#121110]/85 px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider opacity-0 transition-opacity duration-300" style={{ willChange: 'transform' }}>
          <span className={WHO_COLOR[s.spk] || 'text-gold'}>{TAG[s.spk] || ''}</span>
        </div>
        <div role="status" className={`pointer-events-none absolute left-1/2 top-3 z-[3] max-w-[calc(100%-24px)] -translate-x-1/2 rounded-lg border border-dashed border-[#6a6256] bg-[#121110]/90 px-3 py-1.5 text-center font-mono text-xs text-[#D8CFBF] transition-opacity duration-300 ${s.toast ? 'opacity-100' : 'opacity-0'}`}>{s.toast}</div>
        {s.aiWait && <div className="absolute right-3 top-3 z-[3] rounded-lg border border-line bg-[#121110]/90 px-2.5 py-1.5 font-mono text-xs text-gold"><span className="animate-pulse">…javob yozilmoqda</span></div>}
        <div className={`absolute left-3 top-3 z-[4] max-h-[calc(100%-24px)] w-[min(360px,calc(100%-24px))] overflow-auto rounded-xl border border-line bg-[#121110]/90 backdrop-blur-sm max-md:w-auto max-md:max-w-[calc(100%-24px)] [.kb_&]:max-md:hidden`}>
          <button onClick={() => setCaseOpen(!caseOpen)} aria-expanded={caseOpen} className="flex min-h-11 w-full items-center justify-between gap-3 px-3.5 text-left text-sm text-txt max-md:min-h-10 max-md:text-[13px]">
            <span>Ish materiallari · <b className="font-semibold text-gold">fabula</b></span><span className={`transition ${caseOpen ? 'rotate-180' : ''}`}>▾</span>
          </button>
          {caseOpen && (
            <div className="space-y-2 px-3.5 pb-3 text-sm text-[#CFC6B5]">
              <p><b className="text-txt">To&apos;qima o&apos;quv ishi «Davlat — Karimov Sardor».</b></p>
              <p>Ayblov: «Texnodunyo» do&apos;konidan 5 400 000 so&apos;mlik noutbukni o&apos;g&apos;irlash. Voqea kech soat 19:40 da.</p>
              <p>Kamerada odamning yuzi ko&apos;rinmaydi. Yagona guvoh — sotuvchi Jasur Aliyev, u sudlanuvchini politsiya ko&apos;rsatgan fotosuratdan «o&apos;xshaydi» deb tanigan.</p>
              <p>Sudlanuvchi aybiga iqror emas. Noutbuk unda topilmagan.</p>
              {s.role === 'sud'
                ? <div className="rounded-lg border border-line px-2.5 py-2">Sizning rolingiz: <b className="text-gold">sudlanuvchi</b> (teskari rol). Siz aybsizsiz: o&apos;sha kuni 19:40 da sport zalda bo&apos;lgansiz. Aybni isbotlash — prokuror vazifasi.</div>
                : <div className="rounded-lg border border-line px-2.5 py-2">Sizning rolingiz: <b className="text-gold">himoyachi</b>. Maqsad — sudlanuvchining huquqlarini himoya qilish.</div>}
            </div>
          )}
        </div>
      </div>

      {/* Dialog va kiritish */}
      <section aria-label="Majlis dialogi" className="z-[5] flex min-h-0 flex-col overflow-hidden border border-line bg-[#121110]/95 backdrop-blur-md md:absolute md:bottom-3.5 md:left-1/2 md:max-h-[min(52%,470px)] md:w-[min(900px,calc(100%-28px))] md:-translate-x-1/2 md:rounded-2xl md:shadow-[0_12px_48px_rgba(0,0,0,.5)] max-md:flex-1 max-md:border-x-0 max-md:border-b-0">
        <div onClick={skipLine} title="Matnni tezlatish uchun bosing" className="min-h-16 flex-auto cursor-pointer overflow-y-auto px-4 pb-1.5 pt-2.5 max-md:px-3.5 max-md:pt-2">
          <div className="mb-1 flex items-center gap-2">
            <span className={`min-w-0 flex-1 truncate font-mono text-xs font-semibold uppercase tracking-wider ${WHO_COLOR[s.whoCls] || 'text-gold'}`}>{s.who}</span>
            {s.speaking && <span className="flex items-end gap-[3px]" aria-hidden="true">{[0, 1, 2, 3].map((i) => <span key={i} className="w-[3px] animate-pulse rounded-full bg-gold" style={{ height: 6 + ((i * 5) % 9), animationDelay: i * 120 + 'ms' }} />)}</span>}
            <Btn className="text-[13px] px-3" aria-pressed={s.voiceOn} onClick={(e) => { e.stopPropagation(); setVoice(!s.voiceOn); }}>{s.voiceOn ? 'Ovoz: yoqiq' : "Ovoz: o'chiq"}</Btn>
            <Btn className="text-[13px] px-3" onClick={(e) => { e.stopPropagation(); setBayOpen(true); }}>Bayonnoma</Btn>
          </div>
          <div aria-live="polite" className="min-h-[2.9em] whitespace-pre-wrap font-serif text-[19px] leading-snug max-md:min-h-0 max-md:text-[17px]">{s.voiceWait && !s.line ? <span className="inline-flex gap-1 pt-2">{[0, 1, 2].map((i) => <span key={i} className="size-2 animate-pulse rounded-full bg-[#7F786B]" style={{ animationDelay: i * 180 + 'ms' }} />)}</span> : s.line}</div>
          <div className="min-h-3.5 text-right font-mono text-[11px] tracking-wide text-[#7F786B]">{s.typing ? 'bosing — tezlatish' : ''}</div>
        </div>
        <div className="flex-none border-t border-line bg-[#0f0e0d] px-3 pb-2.5 pt-2">
          {s.hint && <div className="mb-2 flex items-start gap-2 text-sm text-[#E6D3A8]"><span className={`mt-1.5 size-2 flex-none rounded-full bg-gold ${turn ? 'animate-pulse' : ''}`} />{s.hint}</div>}
          <div className="flex gap-2">
            <textarea ref={inpRef} value={text} onChange={(e) => setText(e.target.value)} disabled={!s.inputOn}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }}
              onFocus={() => { kb(true); setTimeout(() => inpRef.current && inpRef.current.scrollIntoView({ block: 'nearest' }), 250); }}
              onBlur={() => setTimeout(() => { if (document.activeElement !== inpRef.current) kb(false); }, 150)}
              placeholder={s.placeholder} aria-label="Gapingiz"
              className={`h-[52px] flex-1 resize-none rounded-xl border bg-[#1F1D19] px-3 py-2.5 text-base text-txt outline-none transition placeholder:text-[#7F786B] disabled:opacity-55 ${turn ? 'border-gold shadow-[0_0_0_3px_rgba(217,164,74,.16)]' : 'border-line'} focus:border-gold`} />
            <Btn cls="light" onClick={submit} disabled={!s.inputOn}>Yuborish</Btn>
          </div>
          {s.acts.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{s.acts.map((a) => <Btn key={a.label} cls={a.cls} onClick={a.onClick} disabled={s.busy}>{a.label}</Btn>)}</div>}
        </div>
        <div className="flex-none border-t border-line bg-[#0f0e0d] px-3.5 pb-[calc(8px+env(safe-area-inset-bottom))] pt-1.5 text-[11.5px] leading-snug text-[#8E8678] max-md:text-[10.5px] [.kb_&]:max-md:hidden">
          {AI_NOTE} · <a className="text-gold" href="/matn.html">Matnli versiya</a>
        </div>
      </section>

      {/* Kirish oynasi: rol, daraja, ovoz */}
      {!s.started && !fb && <Intro />}

      {/* Bayonnoma */}
      {bayOpen && (
        <Modal labelledBy="bayT" onBackdrop={() => setBayOpen(false)} sheetRef={bayRef}>
          <div className="mb-2 flex items-center justify-between gap-3"><h2 id="bayT" className="font-serif text-[26px]">Bayonnoma</h2><Btn onClick={() => setBayOpen(false)}>Yopish</Btn></div>
          {s.bay.length ? s.bay.map((b, i) => b.cls === 'sys'
            ? <div key={i} className="border-b border-dashed border-line py-2 text-center font-mono text-xs text-[#9A9284]">{b.text}</div>
            : <div key={i} className="border-b border-line py-2 text-sm"><span className={`mb-0.5 block font-mono text-[11px] font-semibold uppercase tracking-wider ${WHO_COLOR[b.cls] || 'text-gold'}`}>{b.who}</span>{b.text}</div>)
            : <p className="text-[#CFC6B5]">Hali hech kim gapirmadi.</p>}
        </Modal>
      )}

      {/* Natija */}
      {s.result && s.showResult && (
        <Modal labelledBy="resT">
          <span className="font-mono text-[11px] uppercase tracking-widest text-gold">Majlis yakunlandi · {s.result.role === 'sud' ? 'Sudlanuvchi (teskari rol)' : 'Himoyachi'} · {s.result.level}</span>
          <h2 id="resT" className="mb-3 mt-1 font-serif text-[26px]">Natija va baho</h2>
          <div className="flex items-end justify-between gap-3 border-b border-line pb-3">
            <div className="font-serif text-[64px] leading-[.9]">{s.result.total}<small className="text-[26px] text-[#8E8678]"> / 10</small></div>
            <div className="text-right font-mono text-[11px] uppercase tracking-widest text-[#9A9284]">AI tavsiyasi<br />o&apos;qituvchi tasdiqlaydi</div>
          </div>
          {s.result.d.scores.map((x, i) => (
            <div key={i} className="border-b border-line py-2.5 text-sm">
              <div className="flex justify-between gap-2 text-[#CFC6B5]"><span>{x.name}</span><b className="whitespace-nowrap font-semibold text-gold">{String(x.score)} / 2.5</b></div>
              {x.quote && x.quote !== '—' && <q className="my-1 block font-serif text-lg text-txt">{x.quote}</q>}
              <p className="text-[#9A9284]">{x.advice || ''}</p>
            </div>
          ))}
          <p className="mt-3 text-[15px] text-[#CFC6B5]">{s.result.d.summary || ''}</p>
          <div className="mb-1 mt-3 font-mono text-[13px] text-[#CFC6B5]">Sessiya kodi: <b className="text-gold">{s.result.sid}</b> · vaqt: <b className="text-gold">{s.result.time}</b></div>
          <div className="mt-3 rounded-xl border border-[#5a4a2a] bg-[#211d16] p-3">
            <a className="inline-flex min-h-11 items-center rounded-xl bg-gold px-4 text-[15px] font-semibold text-ink no-underline" href="https://forms.gle/ekApzP344XDnqMcZA" target="_blank" rel="noopener noreferrer">Fikr bildirish</a>
            <p className="mt-2 text-[13.5px] text-[#CFC6B5]">Formaning oxirgi savoliga sessiya kodini yozing: <b className="text-gold">{s.result.sid}</b></p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Btn onClick={() => { setShowResult(false); setBayOpen(true); }}>Bayonnoma</Btn>
            <Btn onClick={() => setShowResult(false)}>Zalga qaytish</Btn>
            <Btn cls="light" onClick={() => location.reload()}>Qaytadan boshlash</Btn>
          </div>
          <p className="mt-3.5 border-t border-line pt-2.5 text-[12.5px] text-[#9A9284]">Baho — AI tavsiyasi, yakuniy bahoni o&apos;qituvchi tasdiqlaydi. To&apos;qima o&apos;quv ishi, real sud qarori emas.</p>
        </Modal>
      )}

      {/* WebGL yo'q yoki juda sekin */}
      {fb && (
        <Modal labelledBy="fbT" role="alertdialog">
          <h2 id="fbT" className="mb-2 font-serif text-[26px]">CaseCraft</h2>
          <p className="mb-3 text-[#CFC6B5]">{fb.msg}</p>
          <div className="flex flex-wrap gap-2">
            <a href="/matn.html" className="inline-flex min-h-11 items-center rounded-xl bg-gold px-4 font-semibold text-ink no-underline">Matnli versiyani ochish</a>
            {fb.stay && <Btn onClick={() => { clearTimeout(fbTimer.current); setFb(null); }}>3D&apos;da qolish</Btn>}
          </div>
        </Modal>
      )}
    </div>
  );
}

const ROLE_CARDS = [
  { id: 'himoya', title: 'Himoyachi', tag: 'Asosiy rol', text: "Prokuror tuzog'iga e'tiroz bildiring, guvohni so'roq qiling, himoya nutqini so'zlang.", icon: 'M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z' },
  { id: 'sud', title: 'Sudlanuvchi', tag: 'Yangi · Teskari rol', text: "Nohaq ayblangan odam o'rnida turing: huquqlaringizni qo'llang, bosimga bardosh bering, oxirgi so'zni ayting.", icon: 'M12 12a4 4 0 100-8 4 4 0 000 8zm-7 9a7 7 0 0114 0' }
];
const LEVEL_CARDS = [
  { id: 'oson', sub: "Maslahatlar va tayyor tugmalar · 6 savol" },
  { id: 'orta', sub: "Qisqa ko'rsatmalar · 5 savol" },
  { id: 'qiyin', sub: "Ko'rsatmasiz, qat'iy sudya · 3 savol" }
];

function Intro() {
  const [role, setRole] = useState('himoya');
  const [level, setLevel] = useState('orta');
  const [voiceOn, setVoiceOn] = useState(true);
  useEffect(() => { if (voiceOn) prefetchIntro(role); }, [role, voiceOn]);
  const go = () => { setVoice(voiceOn); startMajlis({ role, level }); };
  return (
    <Modal labelledBy="introT" wide>
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[11px] uppercase tracking-widest text-gold">Sud majlisi trenajyori · to&apos;qima o&apos;quv ishi</span>
        <span className="font-mono text-[11px] text-[#7F786B] max-md:hidden">~10 daqiqa · 5 bosqich</span>
      </div>
      <h1 id="introT" className="mb-1.5 mt-2 font-serif text-[34px] leading-tight max-md:text-[26px]">«Davlat — Karimov Sardor»</h1>
      <p className="mb-4 text-[15px] leading-relaxed text-[#CFC6B5] max-sm:text-[13.5px] max-sm:leading-snug">«Texnodunyo» do&apos;konidan 5,4 mln so&apos;mlik noutbuk o&apos;g&apos;irlangan. Kamerada yuz ko&apos;rinmaydi, yagona guvoh sudlanuvchini fotosuratdan «o&apos;xshaydi» deb tanigan, noutbuk topilmagan.</p>

      <Step n="1" t="Rolni tanlang" />
      <div className="mb-4 grid grid-cols-2 gap-2.5 max-sm:grid-cols-1" role="radiogroup" aria-label="Rol">
        {ROLE_CARDS.map((r) => {
          const on = role === r.id;
          return (
            <button key={r.id} role="radio" aria-checked={on} onClick={() => setRole(r.id)}
              className={`group relative rounded-2xl border p-3.5 text-left transition ${on ? 'border-gold bg-[#2a2216] shadow-[0_0_0_3px_rgba(217,164,74,.15)]' : 'border-line bg-[#141210] hover:border-[#6a6256]'}`}>
              <div className="mb-1.5 flex items-center gap-2.5">
                <span className={`grid size-9 place-items-center rounded-xl ${on ? 'bg-gold text-ink' : 'bg-[#25221d] text-gold'}`}>
                  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={r.icon} /></svg>
                </span>
                <div className="min-w-0">
                  <div className="font-serif text-[21px] leading-none text-txt">{r.title}</div>
                  <div className={`mt-1 font-mono text-[10px] uppercase tracking-wider ${r.id === 'sud' ? 'text-[#7FD1A8]' : 'text-[#9A9284]'}`}>{r.tag}</div>
                </div>
                <span className={`ml-auto size-4 rounded-full border-2 ${on ? 'border-gold bg-gold shadow-[inset_0_0_0_3px_#2a2216]' : 'border-[#6a6256]'}`} />
              </div>
              <p className="text-[13.5px] leading-snug text-[#CFC6B5]">{r.text}</p>
            </button>
          );
        })}
      </div>

      <Step n="2" t="Darajani tanlang" />
      <div className="mb-4 grid grid-cols-3 gap-2 max-sm:gap-1.5" role="radiogroup" aria-label="Daraja">
        {LEVEL_CARDS.map((l, i) => {
          const on = level === l.id;
          return (
            <button key={l.id} role="radio" aria-checked={on} onClick={() => setLevel(l.id)}
              className={`rounded-xl border px-3 py-2.5 text-left transition max-sm:px-2 max-sm:py-2 ${on ? 'border-gold bg-[#2a2216]' : 'border-line bg-[#141210] hover:border-[#6a6256]'}`}>
              <div className="flex items-center gap-2">
                <span className="flex gap-0.5">{[0, 1, 2].map((k) => <span key={k} className={`h-3 w-1.5 rounded-sm ${k <= i ? (on ? 'bg-gold' : 'bg-[#8E8678]') : 'bg-[#3a362f]'}`} />)}</span>
                <b className={`text-[15px] font-semibold ${on ? 'text-gold' : 'text-txt'}`}>{LEVELS[l.id].name}</b>
              </div>
              <div className="mt-1 text-[12.5px] leading-snug text-[#9A9284] max-sm:text-[11px]">{l.sub}</div>
            </button>
          );
        })}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-[#141210] px-3.5 py-2.5 text-[13.5px] text-[#CFC6B5]">
        <label className="flex cursor-pointer items-center gap-2.5">
          <span className={`relative h-6 w-10 rounded-full transition ${voiceOn ? 'bg-gold' : 'bg-[#3a362f]'}`}>
            <span className={`absolute top-0.5 size-5 rounded-full bg-[#121110] transition-all ${voiceOn ? 'left-[18px]' : 'left-0.5'}`} />
          </span>
          <input type="checkbox" className="sr-only" checked={voiceOn} onChange={(e) => setVoiceOn(e.target.checked)} />
          <b className="font-semibold text-txt">O&apos;zbekcha ovoz</b>
        </label>
        <span className="text-[#9A9284] max-sm:hidden">sudya, prokuror va guvoh gaplarini ovoz chiqarib o&apos;qiydi</span>
      </div>

      <div className="mb-3 text-[13px] text-[#9A9284] max-sm:hidden">Pastdagi <span className="text-gold">sariq nuqtali</span> ko&apos;rsatma har doim nima qilishni aytadi. Dialogga bosing — matn tezlashadi, sahnani sudrang — zalni aylanib ko&apos;rasiz.</div>
      <div className="flex flex-wrap items-center gap-2">
        <Btn cls="gold" className="px-6 text-[16px]" onClick={go}>Majlisni boshlash →</Btn>
        <a href="/matn.html" className="inline-flex min-h-11 items-center rounded-xl border border-[#6a6256] px-4 text-[15px] font-semibold text-txt no-underline">Matnli versiya</a>
      </div>
      <p className="mt-3.5 border-t border-line pt-2.5 text-[12.5px] text-[#9A9284]">{AI_NOTE}</p>
    </Modal>
  );
}

function Step({ n, t }) {
  return <div className="mb-2 flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-widest text-[#CFC6B5]"><span className="grid size-5 place-items-center rounded-full bg-gold text-[11px] text-ink">{n}</span>{t}</div>;
}

function Modal({ children, labelledBy, onBackdrop, sheetRef, role = 'dialog', wide }) {
  return (
    <div role={role} aria-modal="true" aria-labelledby={labelledBy} onClick={(e) => { if (e.target === e.currentTarget && onBackdrop) onBackdrop(); }}
      className="fixed inset-x-0 top-0 z-20 flex h-[var(--appH,100dvh)] items-center justify-center bg-[#080706]/80 p-3.5 backdrop-blur-[2px]">
      <div ref={sheetRef} className={`max-h-full w-full ${wide ? 'max-w-[760px]' : 'max-w-[640px]'} overflow-auto rounded-2xl border border-line bg-[#1A1815] p-5 shadow-2xl max-md:p-4`}>{children}</div>
    </div>
  );
}
