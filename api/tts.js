// Natural human Arabic voice (ElevenLabs) for the "?" button.
// Set ELEVENLABS_API_KEY in the Vercel project's environment variables (never in the page).
// Optional: ELEVENLABS_VOICE_M / ELEVENLABS_VOICE_F to pick other voices, ELEVENLABS_MODEL to pick another model.
// Each word is generated once, then served from Vercel's CDN cache, so repeats cost nothing.
const VOICES = {
  m: process.env.ELEVENLABS_VOICE_M || 'yXEnnEln9armDCyhkXcA', // Saudi male — calm, confident, deep
  f: process.env.ELEVENLABS_VOICE_F || 'JIAxGmc1VaVSBIoJ66Ck'  // Sara - Saudi female, warm, clear and expressive (chosen by Eman)
};
// newest models keep the voice's own Saudi accent; the older multilingual model drifted towards Egyptian
const MODEL = process.env.ELEVENLABS_MODEL || 'eleven_v4';
const CHAIN = [...new Set([MODEL, 'eleven_v4', 'eleven_v3', 'eleven_multilingual_v2'])];
const settings = m => /v2/.test(m)
  ? { stability: 0.55, similarity_boost: 0.8, style: 0.25, use_speaker_boost: true, speed: 0.9 }
  : { stability: 0.5, similarity_boost: 0.85, use_speaker_boost: true };

module.exports = async (req, res) => {
  const key = process.env.ELEVENLABS_API_KEY;
  const q = new URL(req.url, 'http://x').searchParams;
  if (q.get('probe')) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ ready: !!key, model: MODEL }));
  }
  if (!key) { res.statusCode = 501; res.setHeader('Cache-Control', 'no-store'); return res.end('{}'); }
  // only for pages of this same site
  const from = req.headers.origin || req.headers.referer || '';
  try { if (from && new URL(from).host !== req.headers.host) { res.statusCode = 403; return res.end('{}'); } } catch (e) {}
  const t = (q.get('t') || '').replace(/\s+/g, ' ').trim();
  const v = q.get('v') === 'f' ? 'f' : 'm';
  // short Arabic text only (letters, vowel marks, spaces, ! ? ، .): words, sound steps and Sara's short phrases
  if (!t || t.length > 120 || !/^[\u0621-\u064A\u064B-\u065F\u0670 !?.\u060C\u061F]+$/.test(t)) { res.statusCode = 400; return res.end('{}'); }
  try {
    let r, used = '';
    for (const m of CHAIN) {
      r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICES[v]}?output_format=mp3_44100_128`, {
        method: 'POST',
        headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
        body: JSON.stringify({ text: t, model_id: m, voice_settings: settings(m) })
      });
      used = m;
      if (r.ok || (r.status !== 400 && r.status !== 404 && r.status !== 422)) break; // only an unknown model / setting moves on to the next model
    }
    if (!r.ok) {
      res.statusCode = 502; res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
      // pass on ElevenLabs' short reason code (e.g. invalid_api_key, missing_permissions) - never the key itself
      let reason = '';
      try { const j = await r.json(); reason = (j.detail && (j.detail.status || j.detail.code)) || ''; } catch (e) {}
      return res.end(JSON.stringify({ status: r.status, reason, model: used }));
    }
    res.setHeader('X-Voice-Model', used);
    const buf = Buffer.from(await r.arrayBuffer());
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', buf.length);
    res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=31536000, immutable');
    res.end(buf);
  } catch (e) { res.statusCode = 502; res.setHeader('Cache-Control', 'no-store'); res.end('{}'); }
};
