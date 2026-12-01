const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const enc = new TextEncoder();

function bufToB64Url(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64UrlToBuf(b64url) {
  const pad = '='.repeat((4 - (b64url.length % 4)) % 4);
  const bin = atob((b64url + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function canonicalPacketString(p) {
  return [
    p.id,
    p.senderId,
    p.senderPubKey,
    p.senderSignKey,
    p.targetPubKey,
    p.priority,
    String(p.timestamp),
    JSON.stringify(p.payload),
  ].join('\u241F');
}

async function verifyPacketSignature(p) {
  try {
    if (!p || !p.senderSignKey || !p.sig) return false;
    const pubKey = await crypto.subtle.importKey(
      'raw',
      b64UrlToBuf(p.senderSignKey),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );
    return await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      pubKey,
      b64UrlToBuf(p.sig),
      enc.encode(canonicalPacketString(p))
    );
  } catch {
    return false;
  }
}

// Ключ вебхука жёстко привязан к TG_BOT_TOKEN через SHA-256
async function deriveWebhookSecret(botToken) {
  const digest = await crypto.subtle.digest('SHA-256', enc.encode('meshchat-tg-hook:' + botToken));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 48);
}

// Постоянный ECDSA-ключ бота-шлюза в MESH_KV (чтобы сообщения из Telegram проходили проверку подписи)
async function getOrCreateRelayIdentity(env) {
  const saved = await env.MESH_KV.get('cfg:relay_ecdsa_v1', { type: 'json' });
  if (saved) {
    const priv = await crypto.subtle.importKey(
      'jwk',
      saved.privJwk,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['sign']
    );
    return { nodeId: saved.nodeId, ecdhPub: saved.ecdhPub, ecdsaPub: saved.ecdsaPub, priv };
  }

  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ]);
  const ecdsaPub = bufToB64Url(await crypto.subtle.exportKey('raw', kp.publicKey));
  const privJwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(ecdsaPub));
  const nodeId = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 8);

  const record = { nodeId, ecdhPub: ecdsaPub, ecdsaPub, privJwk };
  await env.MESH_KV.put('cfg:relay_ecdsa_v1', JSON.stringify(record));
  return { nodeId, ecdhPub: ecdsaPub, ecdsaPub, priv: kp.privateKey };
}

async function createRelayBroadcastPacket(env, text) {
  const idObj = await getOrCreateRelayIdentity(env);
  const base = {
    id: crypto.randomUUID(),
    senderId: idObj.nodeId,
    senderPubKey: idObj.ecdhPub,
    senderSignKey: idObj.ecdsaPub,
    targetPubKey: 'broadcast',
    priority: 'public',
    timestamp: Date.now(),
    payload: { text },
  };
  const sigBuf = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    idObj.priv,
    enc.encode(canonicalPacketString(base))
  );
  return { ...base, ttl: 5, initialTtl: 5, sig: bufToB64Url(sigBuf) };
}

async function sendTelegramMessage(env, chatId, text) {
  if (!env.TG_BOT_TOKEN || !chatId) return;
  await fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text }),
  }).catch(() => {});
}

async function notifyTelegramSos(env, packet) {
  if (!env.TG_BOT_TOKEN || !env.TG_CHAT_ID) return;
  if (packet.priority !== 'sos') return;
  const p = packet.payload || {};
  const coords = p.coords ? `\nКоординаты: ${p.coords.lat}, ${p.coords.lon}` : '';
  const text = `SOS в meshchat\nУзел: ${packet.senderId}\nСообщение: ${p.text || 'SOS'}${coords}`;
  await sendTelegramMessage(env, env.TG_CHAT_ID, text);
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(req.url);

    // 1. Привязка вебхука (откройте один раз в Safari: https://ваш-воркер.workers.dev/setup-webhook)
    if (req.method === 'GET' && url.pathname === '/setup-webhook') {
      if (!env.TG_BOT_TOKEN) {
        return Response.json(
          { ok: false, error: 'Секрет TG_BOT_TOKEN не задан в Cloudflare' },
          { status: 400, headers: CORS_HEADERS }
        );
      }
      const secretToken = await deriveWebhookSecret(env.TG_BOT_TOKEN);
      const webhookUrl = `${url.origin}/tg-webhook`;
      const tgResp = await fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/setWebhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: webhookUrl, secret_token: secretToken }),
      });
      const data = await tgResp.json().catch(() => ({}));
      return Response.json(
        { ok: Boolean(data.ok), description: data.description, webhookUrl },
        { headers: CORS_HEADERS }
      );
    }

    // 2. Входящие сообщения и команды от Telegram-бота
    if (req.method === 'POST' && url.pathname === '/tg-webhook') {
      if (!env.TG_BOT_TOKEN) return new Response('Missing TG_BOT_TOKEN', { status: 500 });
      const expectedSecret = await deriveWebhookSecret(env.TG_BOT_TOKEN);
      if (req.headers.get('X-Telegram-Bot-Api-Secret-Token') !== expectedSecret) {
        return new Response('Forbidden', { status: 403 });
      }

      const update = await req.json().catch(() => ({}));
      const msg = update.message;
      if (!msg || !msg.text) return new Response('OK', { status: 200 });

      const chatId = String(msg.chat.id);
      if (msg.text === '/start' || msg.text === '/id') {
        await sendTelegramMessage(
          env,
          chatId,
          `meshchat шлюз подключён.\nВаш TG_CHAT_ID: ${chatId}\nКоманды: /status или любой текст для отправки в эфир meshchat.`
        );
        return new Response('OK', { status: 200 });
      }

      if (env.TG_CHAT_ID && chatId !== String(env.TG_CHAT_ID)) {
        return new Response('OK', { status: 200 });
      }

      if (msg.text === '/status') {
        const list = await env.MESH_KV.list({ prefix: 'pkt:' });
        await sendTelegramMessage(env, chatId, `Пакетов в MESH_KV: ${list.keys.length}`);
        return new Response('OK', { status: 200 });
      }

      const pkt = await createRelayBroadcastPacket(env, `[Telegram] ${msg.text}`);
      const ttlSeconds = Number(env.PACKET_TTL_SEC || 3600);
      await env.MESH_KV.put('pkt:' + pkt.id, JSON.stringify(pkt), { expirationTtl: ttlSeconds });
      await sendTelegramMessage(env, chatId, `Отправлено в meshchat (${pkt.id.slice(0, 8)})`);
      return new Response('OK', { status: 200 });
    }

    // 3. Приём пакетов из браузера (без пароля — проверяется ECDSA-подпись пакета)
    if (req.method === 'POST' && url.pathname === '/push') {
      const body = await req.json().catch(() => ({}));
      const packets = Array.isArray(body.packets) ? body.packets : [];
      const ttlSeconds = Number(env.PACKET_TTL_SEC || 3600);
      let stored = 0;

      for (const p of packets.slice(0, 50)) {
        if (!p || typeof p.id !== 'string' || p.id.length > 64) continue;
        const serialized = JSON.stringify(p);
        if (serialized.length > 16384) continue;
        if (!(await verifyPacketSignature(p))) continue;

        const key = 'pkt:' + p.id;
        if (await env.MESH_KV.get(key)) continue;
        await env.MESH_KV.put(key, serialized, { expirationTtl: ttlSeconds });
        await notifyTelegramSos(env, p);
        stored++;
      }

      return Response.json({ ok: true, stored }, { headers: CORS_HEADERS });
    }

    // 4. Выдача пакетов
    if (req.method === 'GET' && url.pathname === '/pull') {
      const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 40)));
      const list = await env.MESH_KV.list({ prefix: 'pkt:', limit });
      const packets = [];

      for (const k of list.keys) {
        const v = await env.MESH_KV.get(k.name);
        if (v) packets.push(JSON.parse(v));
      }

      packets.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
      return Response.json({ packets }, { headers: CORS_HEADERS });
    }

    return new Response('meshchat relay ready', { status: 200, headers: CORS_HEADERS });
  },
};
