// O'zbekcha matnni MMS-TTS (uzb-script_cyrillic) modeli uchun tayyorlash:
// raqamlar so'zga, lotin yozuvi kirillga, gap ichidagi to'xtashlar alohida bo'laklarga.
// Brauzer (worker) va Node (oldindan yozilgan gaplar) bir xil kodni ishlatadi.

const ONES = ['', 'bir', 'ikki', 'uch', "to'rt", 'besh', 'olti', 'yetti', 'sakkiz', "to'qqiz"];
const TENS = ['', "o'n", 'yigirma', "o'ttiz", 'qirq', 'ellik', 'oltmish', 'yetmish', 'sakson', "to'qson"];

function under1000(n) {
  const w = [];
  const h = Math.floor(n / 100), t = Math.floor((n % 100) / 10), o = n % 10;
  if (h) w.push((h > 1 ? ONES[h] + ' ' : '') + 'yuz');
  if (t) w.push(TENS[t]);
  if (o) w.push(ONES[o]);
  return w.join(' ');
}

export function num2uz(n) {
  n = Math.floor(Math.abs(n));
  if (n === 0) return 'nol';
  const w = [];
  const mln = Math.floor(n / 1e6), th = Math.floor((n % 1e6) / 1000), r = n % 1000;
  if (mln) w.push(under1000(mln) + ' million');
  if (th) w.push((th > 1 ? under1000(th) + ' ' : '') + 'ming');
  if (r) w.push(under1000(r));
  return w.join(' ');
}

function ordinal(n) {
  const s = num2uz(n);
  if (s.endsWith('ellik')) return s.slice(0, -1) + 'ginchi';
  return /[aeiou]$/.test(s) ? s + 'nchi' : s + 'inchi';
}

function spellNumbers(t) {
  return t
    .replace(/(\d{1,2}):(\d{2})/g, (m, h, mi) => num2uz(+h) + (+mi ? ' ' + num2uz(+mi) : ''))
    .replace(/(\d+)\s*%/g, (m, n) => num2uz(+n) + ' foiz')
    .replace(/(\d+)-(?=[a-zA-Z'ʻʼ‘’])/g, (m, n) => ordinal(+n) + ' ')
    .replace(/\d+/g, (m) => num2uz(+m));
}

const PAIRS = [["o'", 'ў'], ["g'", 'ғ'], ['sh', 'ш'], ['ch', 'ч'], ['yo', 'ё'], ['yu', 'ю'], ['ya', 'я'], ['ye', 'е']];
const SINGLE = { a: 'а', b: 'б', c: 'с', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'ҳ', i: 'и', j: 'ж', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', q: 'қ', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', w: 'в', x: 'х', y: 'й', z: 'з' };

export function lat2cyr(t) {
  t = t.toLowerCase().replace(/[ʻʼ‘’`´]/g, "'");
  for (const [a, b] of PAIRS) t = t.split(a).join(b);
  // so'z boshida va unlidan keyin e -> э
  t = t.replace(/(^|[^a-zа-яёўғқҳ'])e/g, '$1э').replace(/([aiouаиоуўэ])e/g, '$1э');
  t = t.replace(/[a-z]/g, (c) => SINGLE[c] || c);
  return t.replace(/'/g, 'ъ'); // qolgan tutuq belgisi: ma'lumot -> маълумот
}

// Matnni gaplar va to'xtashlarga bo'lish: [{ t: kirill matn, pause: soniya }]
export function chunks(text) {
  // chiziqcha (8-10, o'sha-o'sha) model lug'atida yo'q — so'zlar qo'shilib ketmasligi uchun bo'sh joyga aylantiramiz
  const src = spellNumbers(String(text).replace(/[«»"“”]/g, ' ').replace(/\s+/g, ' ').trim()).replace(/-/g, ' ');
  const out = [];
  const re = /([^.!?;:,—–]+)([.!?;:,—–]*)/g;
  let m;
  while ((m = re.exec(src))) {
    const body = m[1].trim();
    if (!body) continue;
    const p = m[2] || '';
    const pause = /[.!?]/.test(p) ? 0.38 : /[;:—–]/.test(p) ? 0.26 : p.includes(',') ? 0.16 : 0.1;
    out.push({ t: lat2cyr(body), pause });
  }
  return out;
}

// Kirill matn -> model kirish raqamlari (har belgi orasiga 0 — "blank")
export function toIds(t, vocab) {
  const c = [];
  for (const ch of t) if (vocab[ch] !== undefined) c.push(vocab[ch]);
  if (!c.length) return [];
  const o = new Array(2 * c.length + 1).fill(0);
  for (let i = 0; i < c.length; i++) o[2 * i + 1] = c[i];
  return o;
}
