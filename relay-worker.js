// Cloudflare Worker + KV для meshchat
// Хранит только код в GitHub; секреты TG_BOT_TOKEN и TG_CHAT_ID задаются в Cloudflare Secrets.
// Привязка KV: MESH_KV

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

const enc = new TextEncoder();
const getBotToken = (env) => env.TG_BOT_TOKEN || env.BOT_TOKEN || '';
const getAdminChatId = (env) => String(env.TG_CHAT_ID || env.CHAT_ID || '');

// Эталонный серверный каталог цифровых позиций Telegram Stars (XTR)
const STARS_CATALOG = {
  support_25: { amount: 25, title: 'Поддержка meshchat (25 ★)', description: 'Цифровая поддержка развития meshchat' },
  support_50: { amount: 50, title: 'Поддержка meshchat (50 ★)', description: 'Цифровая поддержка развития meshchat' },
  support_100: { amount: 100, title: 'Поддержка meshchat (100 ★)', description: 'Цифровая поддержка развития meshchat' },
  support_250: { amount: 250, title: 'Поддержка meshchat (250 ★)', description: 'Цифровая поддержка развития meshchat' },
  support_500: { amount: 500, title: 'Поддержка meshchat (500 ★)', description: 'Цифровая поддержка развития meshchat' },
};

const BOT_COMMANDS = [
  { command: 'start', description: 'Запустить шлюз и открыть meshchat' },
  { command: 'bind', description: 'Привязать Node ID к вашему Telegram' },
  { command: 'status', description: 'Проверить пакеты в сети MESH_KV' },
  { command: 'paysupport', description: 'Поддержка по оплате Telegram Stars' },
  { command: 'terms', description: 'Условия использования и возвратов' },
  { command: 'id', description: 'Показать ваш Telegram Chat ID' },
];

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

function toHex(bytes) {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hmacSha256Raw(keyData, msg) {
  const key = await crypto.subtle.importKey(
    'raw',
    typeof keyData === 'string' ? enc.encode(keyData) : keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(msg)));
}

// Криптографическая проверка подписи Telegram.WebApp.initData (HMAC-SHA256)
async function verifyTelegramInitData(initData, botToken) {
  if (!initData || !botToken) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');

  const authDate = Number(params.get('auth_date') || 0);
  if (!Number.isFinite(authDate) || Math.abs(Date.now() / 1000 - authDate) > 86400) {
    return null;
  }

  const dataCheckString = Array.from(params.entries())
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');

  const secretKey = await hmacSha256Raw('WebAppData', botToken);
  const expectedHex = toHex(await hmacSha256Raw(secretKey, dataCheckString));
  if (!timingSafeEqualStr(expectedHex, hash.toLowerCase())) return null;

  try {
    const user = JSON.parse(params.get('user') || 'null');
    if (!user || !user.id) return null;
    return user;
  } catch {
    return null;
  }
}

async function signInvoicePayload(itemId, userId, botToken) {
  const ts = Date.now();
  const body = `${itemId}:${userId}:${ts}`;
  const sig = toHex(await hmacSha256Raw('meshchat-xtr:' + botToken, body)).slice(0, 24);
  return `${body}:${sig}`;
}

async function verifyInvoicePayload(payload, botToken) {
  const parts = String(payload || '').split(':');
  if (parts.length !== 4) return null;
  const [itemId, userId, ts, sig] = parts;
  const item = STARS_CATALOG[itemId];
  if (!item || !userId || !ts || !sig) return null;
  const expectedSig = toHex(
    await hmacSha256Raw('meshchat-xtr:' + botToken, `${itemId}:${userId}:${ts}`)
  ).slice(0, 24);
  if (!timingSafeEqualStr(expectedSig, sig)) return null;
  return { itemId, userId, item };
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

function sanitizeBridgeText(input, maxLen = 1000) {
  if (typeof input !== 'string') return '';
  return input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').slice(0, maxLen);
}

async function computeIdentityNodeId(ecdhPub, ecdsaPub) {
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(`${ecdhPub}|${ecdsaPub}`));
  return toHex(new Uint8Array(digest)).slice(0, 8).toLowerCase();
}

async function verifyPacketSignature(p) {
  try {
    if (
      !p ||
      typeof p.id !== 'string' ||
      p.id.length === 0 ||
      p.id.length > 64 ||
      typeof p.senderId !== 'string' ||
      typeof p.senderPubKey !== 'string' ||
      typeof p.senderSignKey !== 'string' ||
      typeof p.targetPubKey !== 'string' ||
      typeof p.sig !== 'string' ||
      typeof p.timestamp !== 'number' ||
      !Number.isFinite(p.timestamp)
    ) {
      return false;
    }

    const now = Date.now();
    if (p.timestamp > now + 5 * 60_000 || p.timestamp < now - 14 * 86_400_000) {
      return false;
    }

    const expectedNodeId = await computeIdentityNodeId(p.senderPubKey, p.senderSignKey);
    if (p.senderId.toLowerCase() !== expectedNodeId) {
      return false;
    }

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

async function deriveWebhookSecret(botToken) {
  const digest = await crypto.subtle.digest('SHA-256', enc.encode('meshchat-tg-hook:' + botToken));
  return toHex(new Uint8Array(digest)).slice(0, 48);
}

async function getOrCreateRelayIdentity(env) {
  const saved = await env.MESH_KV.get('cfg:relay_ecdsa_v1', { type: 'json' });
  if (saved && saved.ecdhPub && saved.ecdsaPub && saved.privJwk) {
    const priv = await crypto.subtle.importKey(
      'jwk',
      saved.privJwk,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['sign']
    );
    const derivedId = await computeIdentityNodeId(saved.ecdhPub, saved.ecdsaPub);
    return { nodeId: derivedId, ecdhPub: saved.ecdhPub, ecdsaPub: saved.ecdsaPub, priv };
  }

  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ]);
  const ecdsaPub = bufToB64Url(await crypto.subtle.exportKey('raw', kp.publicKey));
  const privJwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
  const nodeId = await computeIdentityNodeId(ecdsaPub, ecdsaPub);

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
    payload: { text: sanitizeBridgeText(text, 1000) },
  };
  const sigBuf = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    idObj.priv,
    enc.encode(canonicalPacketString(base))
  );
  return { ...base, ttl: 5, initialTtl: 5, sig: bufToB64Url(sigBuf) };
}

async function sendTelegramMessage(env
