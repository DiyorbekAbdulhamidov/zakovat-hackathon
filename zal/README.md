# CaseCraft — 3D sud zali

Yuridik talabalar uchun sud majlisi trenajyori. Talaba himoyachi rolida to'qima o'quv ishini («Davlat — Karimov Sardor») boshidan oxirigacha o'tadi. Majlis brauzerdagi 3D sud zalida bo'lib o'tadi, o'rnatish kerak emas: telefonda ham, noutbukda ham ishlaydi.

Zakovat Hackaton, «Suvoriylar» jamoasi (T039), 2-yo'nalish: «Raqamli davlat, huquq va adolat».

## Nima o'zgardi (saralashdan keyin)

Saralash bosqichida majlis faqat matnli chat ko'rinishida edi (`matn.html`, repozitoriy ildizidagi `majlis.html`). Bu versiyada xuddi shu majlis 3D zalda o'tadi:

- sayt Next.js + Tailwind CSS da, 3D sahna three.js + React Three Fiber da;
- zal (yog'och panelli devorlar, parket, deraza nurlari, chiroqlar) three.js primitivlari va `<canvas>` teksturalaridan yasalgan;
- personajlar realistik: Microsoft Rocketbox ochiq kutubxonasidan (MIT) 5 ta odam modeli; poza, bosh burilishi, jag' (gapirish) va qo'l harakati kodda skelet orqali beriladi. Modellar yuklanguncha oddiy primitiv figuralar ko'rinadi;
- yorug'lik: PBR materiallar, protsedural muhit yorug'ligi, kompyuterda yumshoq soyalar va bloom, telefonda yengil rejim;
- kim gapirsa, kamera unga buriladi, personaj gapiradi (bosh va og'iz harakati), ustida ism yorlig'i chiqadi;
- sudya qaror e'lon qilganda bolg'a uriladi, tovush WebAudio bilan sintez qilinadi;
- pastda dialog oynasi (typewriter), «Bayonnoma», «Ish materiallari» kartasi va natija paneli;
- telefonda portret holatida sahna tepada, dialog pastda.

«Burilish» sharti (talaba majlisni oxirigacha o'tishi) uchun: kirish oynasida qisqa yo'riqnoma, har bosqichda sariq nuqtali ko'rsatma, tayyor tugmalar va bosqich indikatori (I–V).

Kirish oynasida rol va daraja tanlanadi:

- **Himoyachi** — `majlis.html` oqimi: prokurorning yo'naltiruvchi savoli (e'tiroz tuzog'i), guvoh so'rog'i, yashirin fakt (singan ko'zoynak), himoya nutqi.
- **Sudlanuvchi (teskari rol)** — «Burilish»dan chiqqan rejim: talaba nohaq ayblangan sudlanuvchi. Sudya huquqlarni tushuntiradi, prokuror bosim bilan tan olishga undaydi (ko'rsatma bermaslik huquqi va aybsizlik prezumpsiyasi), guvoh so'rog'i, oxirgi so'z. Baho mezonlari alohida.
- **Daraja**: Oson (batafsil maslahat, tayyor tugmalar, 6 savol), O'rta (5 savol), Qiyin (ko'rsatmasiz, qat'iy sudya va guvoh, 3 savol). Daraja AI promptiga ham uzatiladi.

Har ikki rolda 5 bosqich, AI ishlamasa zaxira javoblar va baholash.

**O'zbekcha ovoz**: sudya, prokuror va guvoh gaplarini Meta'ning ochiq o'zbekcha nutq modeli MMS-TTS (`facebook/mms-tts-uzb-script_cyrillic`) o'qiydi. Tashqi ovoz API'si yo'q: oldindan yozilgan gaplar shu model bilan mp3 ga yozib qo'yilgan (`public/voice`), AI yozgan gaplar esa brauzerning o'zida (Web Worker + ONNX Runtime Web, `public/tts`) sintez qilinadi. Matn lotindan kirillga o'giriladi, raqamlar so'z bilan o'qiladi. Model bitta ovozli — rollar ovoz balandligi va tezligi bilan farqlanadi. Kirish oynasida va dialog panelida o'chirib qo'yish mumkin. Ovoz ishlamasa majlis matn bilan davom etadi.

## Tuzilma

```
zal/
  app/                  Next.js sahifa (layout, globals.css — Tailwind)
  components/Majlis.jsx UI: yuqori panel, dialog, tugmalar, kirish/bayonnoma/natija oynalari
  components/Stage3D.jsx 3D sahna (React Three Fiber): kamera, yorug'lik, animatsiya
  lib/majlis.js         majlis oqimi (matnli versiyadan ko'chirilgan) va holat
  lib/court3d.js        zal, mebel, personajlar, protsedural teksturalar
  lib/avatars.js        Rocketbox modellarini yuklash, poza va animatsiya
  lib/sound.js          bolg'a tovushi (WebAudio sintezi)
  public/models/        Rocketbox modellari (FBX + kichraytirilgan teksturalar)
  public/tts/           o'zbekcha ovoz modeli (MMS-TTS, ONNX), matn tayyorlash va worker
  public/ort/           ONNX Runtime Web (modelni brauzerda ishlatish)
  public/voice/         oldindan yozilgan gaplar ovozi (mp3, shu model bilan)
  pages/api/ai.js       Vercel funksiyasi: sudya, guvoh, baholovchi rollari va anonim log
  public/matn.html      matnli versiya, zaxira (WebGL bo'lmasa shu yerga o'tkaziladi)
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
npm install
npm run dev      # http://localhost:5178
```

AI uchun `vercel link` va `vercel env pull` (OIDC token) yoki `GEMINI_API_KEY` muhit o'zgaruvchisi kerak. Ularsiz majlis zaxira javoblar bilan o'tadi.

Deploy: `zal/` papkasidan `vercel --prod` (Vercel loyihasi `casecraft-zal`).

## Ochiqlik

Sahifada yozilgan: «Sudya, prokuror va guvoh javoblarini AI (Gemini) yozadi, ovozini ochiq o'zbekcha model (Meta MMS-TTS) brauzerning o'zida o'qiydi. Baho — AI tavsiyasi, yakuniy bahoni o'qituvchi tasdiqlaydi. To'qima o'quv ishi, real sud qarori emas.»

Ish va barcha ismlar to'qima. Davlat gerbi, bayrog'i va haqiqiy sud nomlari ishlatilmagan.

## SI vositalari

Respublika bosqichi qoidalarining 13-bandi («Halollik va sun'iy intellekt») bo'yicha qaysi SI vositasi nima uchun ishlatilgani:

| Vosita | Nima uchun |
|---|---|
| Claude Code (Anthropic) | Kod yozish: Next.js/Tailwind UI, 3D sahna, personajlar, majlis oqimini 3D'ga ko'chirish, README va hujjatlar. Commitlarda `Co-Authored-By: Claude` qatori bor. |
| Gemini 2.5 Flash (Vercel AI Gateway orqali) | Mahsulot ichida: sudya, guvoh va (teskari rolda) prokuror reaksiyasi hamda baho tavsiyasi. Prokurorning asosiy gaplari kodda oldindan yozilgan. |
| Meta MMS-TTS, o'zbekcha (ochiq model, CC BY-NC 4.0) | Mahsulot ichida: sudya, prokuror va guvoh gaplarini o'zbekcha ovozda o'qish. Model ONNX ga o'girilib, int8 ga siqilgan va brauzerda ishlaydi. Hakaton davomida avval Fish Audio sinab ko'rildi; talaffuzi chet elcha bo'lgani va bepul limitga tushgani uchun almashtirildi. |

Himoyachi rolining ssenariysi, to'qima ish, baholash mezonlari va promptlar saralash bosqichidagi matnli versiyadan olingan. Sudlanuvchi (teskari rol) ssenariysi, daraja qoidalari va ularning promptlari hakaton davomida qo'shildi.

## Litsenziyalar

Ishlatilgan kutubxona va uning litsenziyasi: [LICENSES.md](LICENSES.md).
