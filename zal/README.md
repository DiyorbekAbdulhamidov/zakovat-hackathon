# CaseCraft — 3D sud zali

Yuridik talabalar uchun sud majlisi trenajyori. Talaba himoyachi rolida to'qima o'quv ishini («Davlat — Karimov Sardor») boshidan oxirigacha o'tadi. Majlis brauzerdagi 3D sud zalida bo'lib o'tadi, o'rnatish kerak emas: telefonda ham, noutbukda ham ishlaydi.

Zakovat Hackaton, «Suvoriylar» jamoasi (T039), 2-yo'nalish: «Raqamli davlat, huquq va adolat».

## Nima o'zgardi (saralashdan keyin)

Saralash bosqichida majlis faqat matnli chat ko'rinishida edi (`matn.html`, repozitoriy ildizidagi `majlis.html`). Bu versiyada xuddi shu majlis 3D zalda o'tadi:

- zal, 4 personaj va himoyachi (siz) three.js primitivlaridan yasalgan;
- kim gapirsa, kamera unga buriladi, personaj gapiradi (bosh va og'iz harakati), ustida ism yorlig'i chiqadi;
- sudya qaror e'lon qilganda bolg'a uriladi, tovush WebAudio bilan sintez qilinadi;
- pastda dialog oynasi (typewriter), «Bayonnoma», «Ish materiallari» kartasi va natija paneli;
- telefonda portret holatida sahna tepada, dialog pastda.

«Burilish» sharti (talaba majlisni oxirigacha o'tishi) uchun: kirish oynasida qisqa yo'riqnoma, har bosqichda sariq nuqtali ko'rsatma, tayyor tugmalar va bosqich indikatori (I–V).

Majlis mantig'i `majlis.html` bilan bir xil: 5 bosqich, prokurorning yo'naltiruvchi savoli (e'tiroz tuzog'i), guvohga ko'pi bilan 5 savol (`MAXQ=5`), yashirin fakt (singan ko'zoynak), AI ishlamasa zaxira javoblar va baholash.

## Tuzilma

```
zal/
  index.html                  3D versiya (HTML + CSS + three.js moduli)
  matn.html                   matnli versiya, zaxira (WebGL bo'lmasa shu yerga o'tkaziladi)
  api/ai.js                   Vercel funksiyasi: sudya, guvoh, baholovchi rollari va anonim log
  vendor/three.module.min.js  three.js (MIT), CDN'siz
  vercel.json                 {"cleanUrls": true}
```

## Backend qanday ishlaydi

1. Majlis tartibini (bosqichlar, tugmalar, e'tiroz tuzog'i, savollar limiti) brauzerdagi kod boshqaradi.
2. Personaj javobi kerak bo'lganda brauzer `POST /api/ai` ga `{role, input}` yuboradi. Rollar: `judge_motion`, `judge_objection`, `witness`, `evaluate`.
3. `api/ai.js` rol uchun tayyor promptni oladi va Gemini 2.5 Flash modeliga Vercel AI Gateway orqali so'rov yuboradi (kalit o'rniga Vercel OIDC token ishlatiladi). Javob JSON ko'rinishida `{ok, data}` bo'lib qaytadi.
4. AI 503 qaytarsa yoki 25 soniyada javob bermasa, brauzer zaxira javobni ishlatadi va majlis to'xtamaydi.
5. Majlis boshida va oxirida anonim log yoziladi (`role: 'log'`): sessiya kodi, bosqich, vaqt, ball, e'tiroz va yashirin fakt ochilganmi, `v: '3d'` yoki `'matn'`. Ism yoki shaxsiy ma'lumot yozilmaydi.

Sirlar (API kalitlar) kodda ham, repozitoriyda ham yo'q: faqat Vercel muhit o'zgaruvchilari orqali ishlatiladi.

## Ishga tushirish

```bash
cd zal
npx vercel dev
```

AI kalitisiz oddiy statik server (`python3 -m http.server`) ham ishlaydi: bunda majlis zaxira javoblar bilan o'tadi.

Deploy: `zal/` papkasidan `vercel --prod` (Vercel loyihasi `casecraft-zal`).

## Ochiqlik

Sahifada yozilgan: «Sudya, prokuror va guvoh javoblarini AI (Gemini) yozadi. Baho — AI tavsiyasi, yakuniy bahoni o'qituvchi tasdiqlaydi. To'qima o'quv ishi, real sud qarori emas.»

Ish va barcha ismlar to'qima. Davlat gerbi, bayrog'i va haqiqiy sud nomlari ishlatilmagan.

## SI vositalari

Nizomning 13-bandi bo'yicha qaysi SI vositasi nima uchun ishlatilgani:

| Vosita | Nima uchun |
|---|---|
| Claude Code (Anthropic) | Kod yozish: 3D sahna, personajlar, UI, majlis oqimini 3D'ga ko'chirish, README va hujjatlar. Commitlarda `Co-Authored-By: Claude` qatori bor. |
| Gemini 2.5 Flash (Vercel AI Gateway orqali) | Mahsulot ichida: sudya va guvoh javoblari hamda baho tavsiyasi. Prokuror gaplari kodda oldindan yozilgan. |

Majlis ssenariysi, to'qima ish, baholash mezonlari va promptlar saralash bosqichidagi matnli versiyadan o'zgarishsiz olingan.

## Litsenziyalar

Ishlatilgan kutubxona va uning litsenziyasi: [LICENSES.md](LICENSES.md).
