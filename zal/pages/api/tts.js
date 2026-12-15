// O'zbekcha ovoz: matnni Vercel AI Gateway orqali Fish Audio (s3-pro-free) bilan audioga aylantiradi.
// Kalit faylda emas: Vercel'da OIDC token yoki AI_GATEWAY_API_KEY muhit o'zgaruvchisi ishlatiladi.
const cache = new Map();

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.status(405).end(); return; }
  const text = String((req.body && req.body.text) || '').replace(/\s+/g, ' ').trim().slice(0, 500);
  if (!text) { res.status(400).end(); return; }
  const token = process.env.AI_GATEWAY_API_KEY || req.headers['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN;
  if (!token) { res.status(503).end(); return; }
  try {
    let buf = cache.get(text);
    if (!buf) {
      // Bepul model limiti (429) bo'lsa, biroz kutib qayta urinamiz
      let r;
      for (let i = 0; i < 4; i++) {
        r = await fetch('https://ai-gateway.vercel.sh/v4/ai/speech-model', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + token, 'ai-gateway-protocol-version': '0.0.1', 'ai-speech-model-specification-version': '4', 'ai-model-id': 'fish-audio/s3-pro-free', 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, outputFormat: 'mp3' })
        });
        if (r.status !== 429 && r.status < 500) break;
        await new Promise((ok) => setTimeout(ok, 1500 * (i + 1)));
      }
      if (!r.ok) throw new Error('tts ' + r.status);
      const j = await r.json();
      if (!j.audio) throw new Error('tts empty');
      buf = Buffer.from(j.audio, 'base64');
      if (cache.size > 300) cache.delete(cache.keys().next().value);
      cache.set(text, buf);
    }
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(buf);
  } catch (e) {
    console.log('MAJLIS_TTS_ERROR', String(e.message || e));
    res.status(503).end();
  }
}
