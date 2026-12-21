// Issues a short-lived (10 min) Azure Speech token so the browser never sees the key.
// Set AZURE_SPEECH_KEY and AZURE_SPEECH_REGION in the Vercel project's environment variables.
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const key = process.env.AZURE_SPEECH_KEY, region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region) { res.statusCode = 501; return res.end(JSON.stringify({ ready: false })); }
  // only hand tokens to pages served from this same site
  const from = req.headers.origin || req.headers.referer || '';
  try { if (from && new URL(from).host !== req.headers.host) { res.statusCode = 403; return res.end('{}'); } } catch (e) {}
  try {
    const r = await fetch(`https://${region}.api.cognitive.microsoft.com/sts/v1.0/issueToken`, {
      method: 'POST', headers: { 'Ocp-Apim-Subscription-Key': key, 'Content-Length': '0' }
    });
    if (!r.ok) { res.statusCode = 502; return res.end(JSON.stringify({ ready: false, status: r.status })); }
    const token = await r.text();
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ready: true, token, region }));
  } catch (e) { res.statusCode = 502; res.end(JSON.stringify({ ready: false })); }
};
