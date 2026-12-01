const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Relay-Key',
};

async function notifyTelegramSos(env, packet) {
  if (!env.TG_BOT_TOKEN || !env.TG_CHAT_ID) return;
  if (packet.priority !== 'sos') return;

  const p = packet.payload || {};
  const coords = p.coords ? `\nКоординаты: ${p.coords.lat}, ${p.coords.lon}` : '';
  const text = `SOS в meshchat\nУзел: ${packet.senderId}\nСообщение: ${p.text || 'SOS'}${coords}`;

  await fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: env.TG_CHAT_ID, text }),
  }).catch(() => {});
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS });
    }

    // Опциональная защита записи через переменную RELAY_WRITE_KEY в Cloudflare
    if (req.method === 'POST' && env.RELAY_WRITE_KEY) {
      const key = req.headers.get('X-Relay-Key');
      if (key !== env.RELAY_WRITE_KEY) {
        return Response.json({ error: 'Unauthorized' }, { status: 401, headers: CORS });
      }
    }

    const url = new URL(req.url);

    if (req.method === 'POST' && url.pathname === '/push') {
      const body = await req.json().catch(() => ({}));
      const packets = Array.isArray(body.packets) ? body.packets : [];
      const ttlSeconds = Number(env.PACKET_TTL_SEC || 3600);
      let stored = 0;

      for (const p of packets.slice(0, 50)) {
        if (!p || typeof p.id !== 'string' || p.id.length > 64) continue;
        const raw = JSON.stringify(p);
        if (raw.length > 16384) continue;

        const key = 'pkt:' + p.id;
        if (await env.MESH_KV.get(key)) continue;

        await env.MESH_KV.put(key, raw, { expirationTtl: ttlSeconds });
        await notifyTelegramSos(env, p);
        stored++;
      }

      return Response.json({ ok: true, stored }, { headers: CORS });
    }

    if (req.method === 'GET' && url.pathname === '/pull') {
      const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 40)));
      const list = await env.MESH_KV.list({ prefix: 'pkt:', limit });
      const packets = [];

      for (const k of list.keys) {
        const val = await env.MESH_KV.get(k.name);
        if (val) packets.push(JSON.parse(val));
      }

      packets.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
      return Response.json({ packets }, { headers: CORS });
    }

    return new Response('meshchat relay ready', { status: 200, headers: CORS });
  },
};
