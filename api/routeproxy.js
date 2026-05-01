// api/routeproxy.js — Vercel serverless function
// Proxies routing requests to OSRM demo server (free, no API key)
// Falls back to Mapbox if MAPBOX_KEY env var is set

const fetch = require('node-fetch');

const OSRM_DEMO  = 'https://router.project-osrm.org';
const MAPBOX_KEY = process.env.MAPBOX_KEY || '';

module.exports = async (req, res) => {
  // Extract the OSRM path (everything after /api/routeproxy/)
  const url      = req.url || '';
  const path     = url.replace(/^\/api\/routeproxy/, '/route/v1/driving');
  const qs       = path.includes('?') ? path.slice(path.indexOf('?')) : '';
  const cleanPath = path.slice(0, path.indexOf('?') >= 0 ? path.indexOf('?') : path.length);

  // Prefer Mapbox if key is set
  if (MAPBOX_KEY) {
    const mbUrl = `https://api.mapbox.com/directions/v5/mapbox/driving${cleanPath.replace('/route/v1/driving', '')}${qs}&access_token=${MAPBOX_KEY}`;
    try {
      const r = await fetch(mbUrl);
      const text = await r.text();
      res.setHeader('Content-Type', 'application/json');
      return res.status(r.status).send(text);
    } catch(e) {
      return res.status(502).json({ error: 'Mapbox routing failed: ' + e.message });
    }
  }

  // Free OSRM demo fallback
  const osrmUrl = `${OSRM_DEMO}${cleanPath}${qs}`;
  console.log('[routeproxy] OSRM demo:', osrmUrl.slice(0, 100));

  try {
    const r = await fetch(osrmUrl);
    const text = await r.text();
    res.setHeader('Content-Type', 'application/json');
    return res.status(r.status).send(text);
  } catch(e) {
    console.error('[routeproxy] OSRM error:', e.message);
    return res.status(502).json({ error: 'Routing server unreachable. Try again.' });
  }
};