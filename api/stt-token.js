// Short-lived token so the page can stream the microphone straight to ElevenLabs' live listening model (Scribe)
// without ever seeing the API key. Uses the same ELEVENLABS_API_KEY as the voice.
module.exports = async (req, res) => {
  const key = process.env.ELEVENLABS_API_KEY;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');
  if (!key) { res.statusCode = 501; return res.end('{}'); }
  // only for pages of this same site
  const from = req.headers.origin || req.headers.referer || '';
  try { if (from && new URL(from).host !== req.headers.host) { res.statusCode = 403; return res.end('{}'); } } catch (e) {}
  try {
    const r = await fetch('https://api.elevenlabs.io/v1/single-use-token/realtime_scribe', { method: 'POST', headers: { 'xi-api-key': key } });
    if (!r.ok) {
      let reason = '';
      try { const j = await r.json(); reason = (j.detail && (j.detail.status || j.detail.code)) || ''; } catch (e) {}
      res.statusCode = 502; return res.end(JSON.stringify({ status: r.status, reason }));
    }
    const j = await r.json();
    res.end(JSON.stringify({ token: j.token }));
  } catch (e) { res.statusCode = 502; res.end('{}'); }
};
