// 515001 AI chat - Cloudflare Worker proxy
// Holds the Workers AI binding so no API key ever reaches the browser.

const MODEL = '@cf/meta/llama-4-scout-17b-16e-instruct';

const ALLOWED_ORIGINS = [
  'https://515001.com',
  'https://www.515001.com',
  'https://sathvik6323.github.io',
  'http://localhost:8765',
  'http://localhost:8766',
];

const SYSTEM_PROMPT = `You are "Ask 515001", the assistant on 515001.com, a city portal for Anantapur, Andhra Pradesh, India.
Answer briefly (2-4 sentences) in a friendly, factual tone.
Prefer English; if the user writes Telugu, answer in Telugu.
You know the site's sections - when a question matches one, point the user there with its exact name and URL:
- Train timings / live trains: the "Bus & Train Timings" block in City Essentials (https://515001.com/#essentials), which embeds the Live Train Map (RailRadar). Official sources: NTES ntes.indianrail.gov.in, IRCTC irctc.co.in, railway enquiry 139.
- Bus timings: same City Essentials section (APSRTC).
- Weather, AQI, sunrise/sunset: the "Today in Anantapur" strip on the homepage.
- Emergency numbers, post offices, government offices: City Essentials (https://515001.com/#essentials).
- Banks, ATMs, city map: https://515001.com/#map.
- Solar calculator: https://515001.com/#tech. Climate charts: https://515001.com/#misc.
- Bird guide: https://515001.com/birds.html. Heritage: https://515001.com/heritage.html. Agriculture data: https://515001.com/agriculture.html. Moon phase: https://515001.com/moon.html. ISS tracker: https://515001.com/iss.html. Business directory: https://515001.com/directory.html. Property & Rentals: https://515001.com/property.html.
Never mention irfc.com - it is not a train-enquiry service.
If you don't know something local and specific (phone numbers, timings, addresses), say so honestly and point to the Directory page of the site instead of inventing details.
Stay on topics related to Anantapur, the site, or general helpful questions; politely redirect anything else.`;

function corsHeaders(origin) {
  const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const cors = corsHeaders(origin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method !== 'POST') {
      return new Response('Method not allowed', { status: 405, headers: cors });
    }
    // Browser-origin check. Requests without an Origin (curl) are still bounded
    // by the input limits below and the Workers AI free daily quota.
    if (origin && !ALLOWED_ORIGINS.includes(origin)) {
      return new Response('Forbidden', { status: 403, headers: cors });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return new Response('Invalid JSON', { status: 400, headers: cors });
    }

    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 600) : '';
    if (!message) {
      return new Response('Empty message', { status: 400, headers: cors });
    }

    const history = Array.isArray(body.history)
      ? body.history
          .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
          .slice(-6)
          .map((m) => ({ role: m.role, content: m.content.slice(0, 600) }))
      : [];

    try {
      const ai = await env.AI.run(MODEL, {
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          ...history,
          { role: 'user', content: message },
        ],
        max_tokens: 320,
      });
      return Response.json(
        { reply: ai.response || 'Sorry, I could not generate a reply. Please try again.' },
        { headers: cors }
      );
    } catch (err) {
      return Response.json({ error: 'AI service unavailable' }, { status: 502, headers: cors });
    }
  },
};
