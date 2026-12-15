'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import { getState, subscribe, startMajlis, sendText, skipLine, setShowResult, findVoice, setVoice, STN } from '@/lib/majlis';

const Stage3D = dynamic(() => import('./Stage3D'), { ssr: false, loading: () => <div className="absolute inset-0 grid place-items-center font-mono text-xs uppercase tracking-widest text-gold">Zal yuklanmoqda…</div> });

const AI_NOTE = "Sudya, prokuror va guvoh javoblarini AI (Gemini) yozadi. Baho — AI tavsiyasi, yakuniy bahoni o'qituvchi tasdiqlaydi. To'qima o'quv ishi, real sud qarori emas.";
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
const WHO_COLOR = { judge: 'text-gold', pros: 'text-[#E0776D]', wit: 'text-[#9CC1D9]', you: 'text-txt', def: 'text-[#C9C2B4]' };
const TAG = { judge: 'Raislik qiluvchi', pros: 'Prokuror', wit: 'Guvoh · Jasur Aliyev', def: 'Sudlanuvchi · Karimov Sardor', you: 'Himoyachi (siz)' };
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
  const [voice, setVoiceUI] = useState({ has: false, on: false });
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
    const fv = () => setVoiceUI((v) => ({ ...v, has: !!findVoice() }));
    fv(); if ('speechSynthesis' in window && speechSynthesis.addEventListener) speechSynthesis.addEventListener('voiceschanged', fv);
    return () => { window.removeEventListener('resize', fit); if (window.visualViewport) { visualViewport.removeEventListener('resize', fit); visualViewport.removeEventListener('scroll', fit); } };
  }, []);
  useEffect(() => { if (bayOpen && bayRef.current) bayRef.current.scrollTop = bayRef.current.scrollHeight; }, [bayOpen]);

  const submit = () => { if (sendText(text)) { setText(''); inpRef.current && inpRef.current.blur(); } };
  const turn = s.inputOn && s.started;
  const kb = (on) => document.body.classList.toggle('kb', on);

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
          <span className="truncate text-sm text-mute max-md:hidden">{s.stage >= 0 ? ROMAN[s.stage] + ' · ' + STN[s.stage] : 'Majlis hali boshlanmadi'}</span>
        </div>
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
              <div className="rounded-lg border border-line px-2.5 py-2">Sizning rolingiz: <b className="text-gold">himoyachi</b>. Maqsad — sudlanuvchining huquqlarini himoya qilish.</div>
            </div>
          )}
        </div>
      </div>

      {/* Dialog va kiritish */}
      <section aria-label="Majlis dialogi" className="z-[5] flex min-h-0 flex-col overflow-hidden border border-line bg-[#121110]/95 backdrop-blur-md md:absolute md:bottom-3.5 md:left-1/2 md:max-h-[min(52%,470px)] md:w-[min(900px,calc(100%-28px))] md:-translate-x-1/2 md:rounded-2xl md:shadow-[0_12px_48px_rgba(0,0,0,.5)] max-md:flex-1 max-md:border-x-0 max-md:border-b-0">
        <div onClick={skipLine} title="Matnni tezlatish uchun bosing" className="min-h-16 flex-auto cursor-pointer overflow-y-auto px-4 pb-1.5 pt-2.5 max-md:px-3.5 max-md:pt-2">
          <div className="mb-1 flex items-center gap-2">
            <span className={`min-w-0 flex-1 truncate font-mono text-xs font-semibold uppercase tracking-wider ${WHO_COLOR[s.whoCls] || 'text-gold'}`}>{s.who}</span>
            {voice.has && <Btn className="text-[13px] px-3" aria-pressed={voice.on} onClick={(e) => { e.stopPropagation(); const on = setVoice(!voice.on); setVoiceUI({ ...voice, on }); }}>{voice.on ? 'Ovoz: yoqiq' : 'Ovoz'}</Btn>}
            <Btn className="text-[13px] px-3" onClick={(e) => { e.stopPropagation(); setBayOpen(true); }}>Bayonnoma</Btn>
          </div>
          <div aria-live="polite" className="min-h-[2.9em] whitespace-pre-wrap font-serif text-[19px] leading-snug max-md:min-h-0 max-md:text-[17px]">{s.line}</div>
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

      {/* Kirish oynasi */}
      {!s.started && !fb && (
        <Modal labelledBy="introT">
          <span className="font-mono text-[11px] uppercase tracking-widest text-gold">Sud majlisi trenajyori · to&apos;qima o&apos;quv ishi</span>
          <h1 id="introT" className="my-2 font-serif text-[32px] leading-tight max-md:text-[26px]">«Davlat — Karimov Sardor»</h1>
          <p className="mb-3 text-[15px] text-[#CFC6B5]">Siz — <b className="text-gold">himoyachisiz</b>. «Texnodunyo» do&apos;konidan noutbuk o&apos;g&apos;irlangan. Yagona guvoh sudlanuvchini fotosuratdan «o&apos;xshaydi» deb tanigan, kamerada yuz ko&apos;rinmaydi.</p>
          <ul className="mb-3 divide-y divide-line border-y border-line text-sm text-[#CFC6B5]">
            <li className="py-1.5"><b className="text-txt">Raislik qiluvchi</b> — markazda, qora mantiyada</li>
            <li className="py-1.5"><b className="text-txt">Prokuror</b> — chap stolda, to&apos;q ko&apos;k formada</li>
            <li className="py-1.5"><b className="text-txt">Guvoh Jasur Aliyev</b> — guvoh minbarida, do&apos;kon sotuvchisi</li>
            <li className="py-1.5"><b className="text-txt">Sudlanuvchi Karimov Sardor</b> — o&apos;ngda, o&apos;rindiqda</li>
            <li className="py-1.5"><b className="text-txt">Siz</b> — o&apos;ng stolda, himoyachi</li>
          </ul>
          <ol className="mb-4 space-y-1.5 text-sm text-[#CFC6B5]">
            {['Majlis 5 bosqichdan iborat, taxminan 10 daqiqa davom etadi.', "Pastdagi sariq nuqtali ko'rsatma har doim nima qilishni aytadi.", 'Javobni yozib «Yuborish»ni bosing yoki tayyor tugmalardan birini tanlang.', "Matnni tezlatish uchun dialog oynasiga bosing. Zalni ko'rish uchun sahnani sudrang."].map((t, i) => (
              <li key={i} className="flex gap-2.5"><span className="grid size-[22px] flex-none place-items-center rounded-full bg-gold font-mono text-xs font-bold text-ink">{i + 1}</span>{t}</li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-2"><Btn cls="gold" onClick={startMajlis}>Majlisni boshlash</Btn><a href="/matn.html" className="inline-flex min-h-11 items-center rounded-xl border border-[#6a6256] px-4 text-[15px] font-semibold text-txt no-underline">Matnli versiya</a></div>
          <p className="mt-3.5 border-t border-line pt-2.5 text-[12.5px] text-[#9A9284]">{AI_NOTE}</p>
        </Modal>
      )}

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
          <span className="font-mono text-[11px] uppercase tracking-widest text-gold">Majlis yakunlandi</span>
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

function Modal({ children, labelledBy, onBackdrop, sheetRef, role = 'dialog' }) {
  return (
    <div role={role} aria-modal="true" aria-labelledby={labelledBy} onClick={(e) => { if (e.target === e.currentTarget && onBackdrop) onBackdrop(); }}
      className="fixed inset-x-0 top-0 z-20 flex h-[var(--appH,100dvh)] items-center justify-center bg-[#080706]/80 p-3.5 backdrop-blur-[2px]">
      <div ref={sheetRef} className="max-h-full w-full max-w-[640px] overflow-auto rounded-2xl border border-line bg-[#1A1815] p-5 shadow-2xl max-md:p-4">{children}</div>
    </div>
  );
}
