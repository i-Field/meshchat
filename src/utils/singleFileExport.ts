export const RELAY_WORKER_JS = `// Cloudflare Worker + KV для meshchat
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
  return btoa(bin).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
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
    .map(([k, v]) => \`\${k}=\${v}\`)
    .join('\\n');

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
  const body = \`\${itemId}:\${userId}:\${ts}\`;
  const sig = toHex(await hmacSha256Raw('meshchat-xtr:' + botToken, body)).slice(0, 24);
  return \`\${body}:\${sig}\`;
}

async function verifyInvoicePayload(payload, botToken) {
  const parts = String(payload || '').split(':');
  if (parts.length !== 4) return null;
  const [itemId, userId, ts, sig] = parts;
  const item = STARS_CATALOG[itemId];
  if (!item || !userId || !ts || !sig) return null;
  const expectedSig = toHex(
    await hmacSha256Raw('meshchat-xtr:' + botToken, \`\${itemId}:\${userId}:\${ts}\`)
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
  ].join('\\u241F');
}

function sanitizeBridgeText(input, maxLen = 1000) {
  if (typeof input !== 'string') return '';
  return input.replace(/[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F\\x7F]/g, '').slice(0, maxLen);
}

async function computeIdentityNodeId(ecdhPub, ecdsaPub) {
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(\`\${ecdhPub}|\${ecdsaPub}\`));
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

async function sendTelegramMessage(env, chatId, text, replyMarkup) {
  const token = getBotToken(env);
  if (!token || !chatId) return;
  const payload = { chat_id: chatId, text };
  if (replyMarkup) payload.reply_markup = replyMarkup;
  await fetch(\`https://api.telegram.org/bot\${token}/sendMessage\`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }).catch(() => {});
}

async function notifyTelegramBridge(env, packet) {
  const token = getBotToken(env);
  if (!token) return;
  const adminChat = getAdminChatId(env);
  const p = packet.payload && typeof packet.payload === 'object' ? packet.payload : {};
  const safeText = sanitizeBridgeText(p.text, 1000);
  const safeSender = sanitizeBridgeText(packet.senderId, 24);

  // 1. Читаем targetNodeId только из подписанного payload (не из неподписанных полей)
  const signedTargetNodeId = typeof p.targetNodeId === 'string' ? p.targetNodeId.toLowerCase() : '';
  if (/^[a-f0-9]{6,16}$/.test(signedTargetNodeId)) {
    const boundChat = await env.MESH_KV.get('bind:' + signedTargetNodeId);
    if (boundChat) {
      await sendTelegramMessage(
        env,
        boundChat,
        \`[Mesh -> Telegram] От узла \${safeSender}:\\n\${safeText || 'Зашифрованный пакет DM (откройте Mini App для расшифровки)'}\`
      );
    }
  }

  // 2. SOS или подписанная ретрансляция в чат администратора
  if (adminChat && (packet.priority === 'sos' || p.forwardToTg === true)) {
    let coordsLine = '';
    if (
      p.coords &&
      typeof p.coords.lat === 'number' &&
      typeof p.coords.lon === 'number' &&
      Number.isFinite(p.coords.lat) &&
      Number.isFinite(p.coords.lon) &&
      Math.abs(p.coords.lat) <= 90 &&
      Math.abs(p.coords.lon) <= 180
    ) {
      coordsLine = \`\\nКоординаты: \${p.coords.lat.toFixed(5)}, \${p.coords.lon.toFixed(5)}\`;
    }
    const prefix = packet.priority === 'sos' ? 'SOS в meshchat' : 'Mesh-ретрансляция';
    const text = \`\${prefix}\\nОт узла: \${safeSender}\\n\${safeText || 'SOS'}\${coordsLine}\\n\\nОтветьте текстом в этом чате — сообщение уйдёт обратно в meshchat.\`;
    await sendTelegramMessage(env, adminChat, text);
  }
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(req.url);
    const botToken = getBotToken(env);
    const adminChat = getAdminChatId(env);

    if (req.method === 'GET' && url.pathname === '/health') {
      let kvOk = false;
      let packetCount = 0;
      try {
        const list = await env.MESH_KV.list({ prefix: 'pkt:', limit: 100 });
        kvOk = true;
        packetCount = list.keys.length;
      } catch {
        kvOk = false;
      }

      let webhookInfo = null;
      if (botToken) {
        const infoResp = await fetch(\`https://api.telegram.org/bot\${botToken}/getWebhookInfo\`)
          .then((r) => r.json())
          .catch(() => null);
        if (infoResp && infoResp.result) {
          webhookInfo = {
            url: infoResp.result.url,
            pending_update_count: infoResp.result.pending_update_count,
            last_error_message: infoResp.result.last_error_message || null,
          };
        }
      }

      return json({
        ok: true,
        hasBotToken: Boolean(botToken),
        hasChatId: Boolean(adminChat),
        kvOk,
        packetCount,
        webhookInfo,
      });
    }

    if (req.method === 'GET' && url.pathname === '/setup-webhook') {
      if (!botToken) {
        return json({ ok: false, error: 'Секрет TG_BOT_TOKEN не задан в Cloudflare' }, 400);
      }
      if (env.ADMIN_SETUP_KEY && !timingSafeEqualStr(url.searchParams.get('key') || '', String(env.ADMIN_SETUP_KEY))) {
        return json({ ok: false, error: 'Forbidden' }, 403);
      }
      const lock = await env.MESH_KV.get('cfg:setup_webhook_lock');
      if (lock) {
        return json({ ok: true, throttled: true, message: 'Webhook уже настраивался менее минуты назад.' });
      }
      await env.MESH_KV.put('cfg:setup_webhook_lock', '1', { expirationTtl: 60 });

      const secretToken = await deriveWebhookSecret(botToken);
      const webhookUrl = \`\${url.origin}/tg-webhook\`;
      const tgResp = await fetch(\`https://api.telegram.org/bot\${botToken}/setWebhook\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: webhookUrl, secret_token: secretToken }),
      });
      const data = await tgResp.json().catch(() => ({}));

      // Регистрация списка команд для меню "/"
      const cmdResp = await fetch(\`https://api.telegram.org/bot\${botToken}/setMyCommands\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ commands: BOT_COMMANDS }),
      });
      const cmdData = await cmdResp.json().catch(() => ({}));

      return json({
        ok: Boolean(data.ok),
        description: data.description,
        commandsOk: Boolean(cmdData.ok),
        webhookUrl,
      });
    }

    if (req.method === 'POST' && url.pathname === '/tg-webhook') {
      if (!botToken) return new Response('Missing TG_BOT_TOKEN', { status: 500 });
      const expectedSecret = await deriveWebhookSecret(botToken);
      if (req.headers.get('X-Telegram-Bot-Api-Secret-Token') !== expectedSecret) {
        return new Response('Forbidden', { status: 403 });
      }

      const update = await req.json().catch(() => ({}));

      // 1. Быстрая сверка pre_checkout_query по серверному каталогу и подписи (< 10 сек)
      if (update.pre_checkout_query) {
        const q = update.pre_checkout_query;
        const verified = await verifyInvoicePayload(q.invoice_payload, botToken);
        const validOrder =
          Boolean(verified) &&
          q.currency === 'XTR' &&
          q.total_amount === verified.item.amount;

        await fetch(\`https://api.telegram.org/bot\${botToken}/answerPreCheckoutQuery\`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            validOrder
              ? { pre_checkout_query_id: q.id, ok: true }
              : {
                  pre_checkout_query_id: q.id,
                  ok: false,
                  error_message: 'Некорректная цена или подпись счёта.',
                }
          ),
        }).catch(() => {});
        return new Response('OK', { status: 200 });
      }

      const msg = update.message;
      if (!msg) return new Response('OK', { status: 200 });

      const chatId = String(msg.chat.id);
      if (msg.successful_payment) {
        const sp = msg.successful_payment;
        const chargeId = String(sp.telegram_payment_charge_id || '');
        const payKey = 'pay:' + chargeId;
        if (chargeId && (await env.MESH_KV.get(payKey))) {
          return new Response('OK', { status: 200 });
        }
        if (chargeId) {
          await env.MESH_KV.put(
            payKey,
            JSON.stringify({
              chargeId,
              userId: msg.from ? String(msg.from.id) : chatId,
              chatId,
              currency: sp.currency,
              amount: sp.total_amount,
              payload: sp.invoice_payload,
              createdAt: Date.now(),
            })
          );
        }
        await sendTelegramMessage(
          env,
          chatId,
          \`Спасибо за поддержку meshchat! Получено: \${sp.total_amount} ⭐️\\nID платежа для /paysupport: \${chargeId}\`
        );
        return new Response('OK', { status: 200 });
      }

      if (!msg.text) return new Response('OK', { status: 200 });
      const cmd = msg.text.split(' ')[0].split('@')[0];

      if (cmd === '/start' || cmd === '/id') {
        await sendTelegramMessage(
          env,
          chatId,
          \`meshchat шлюз подключён.\\nВаш CHAT_ID: \${chatId}\\nКоманды: /bind <nodeId>, /status, /paysupport, /terms или любой текст для ретрансляции обратно в приложение.\`,
          {
            inline_keyboard: [[{ text: 'Открыть meshchat', web_app: { url: url.origin } }]],
          }
        );
        return new Response('OK', { status: 200 });
      }

      if (cmd === '/bind') {
        const arg = (msg.text.split(/\\s+/)[1] || '').trim().toLowerCase();
        if (!/^[a-f0-9]{6,16}$/.test(arg)) {
          await sendTelegramMessage(
            env,
            chatId,
            'Укажите ваш короткий Node ID (6-16 hex-символов из меню «Ключи»). Пример: /bind a1b2c3d4'
          );
          return new Response('OK', { status: 200 });
        }
        await env.MESH_KV.put('bind:' + arg, chatId);
        await sendTelegramMessage(
          env,
          chatId,
          \`Узел \${arg} привязан к вашему Telegram. Входящие пакеты через шлюзы будут приходить сюда.\`
        );
        return new Response('OK', { status: 200 });
      }

      if (cmd === '/paysupport') {
        await sendTelegramMessage(
          env,
          chatId,
          'Поддержка по платежам Telegram Stars (meshchat):\\n• Все переводы в XTR являются добровольной цифровой поддержкой проекта (без физических товаров и вывода в фиат/крипту).\\n• Для запроса возврата напишите нам в этом боте с вашим ID платежа (telegram_payment_charge_id из квитанции) в течение 14 дней.'
        );
        return new Response('OK', { status: 200 });
      }

      if (cmd === '/terms') {
        await sendTelegramMessage(
          env,
          chatId,
          'Условия использования meshchat:\\n1. Сервис предназначен для децентрализованного обмена сообщениями, криптографии ECDSA/AES-GCM и координации.\\n2. Покупки за Telegram Stars (XTR) носят исключительно цифровой характер и не являются ставками, играми на деньги или обменом на валюту.\\n3. Публичные пакеты в KV автоматически удаляются по истечении TTL (1 час).'
        );
        return new Response('OK', { status: 200 });
      }

      if (adminChat && chatId !== adminChat) {
        return new Response('OK', { status: 200 });
      }

      if (cmd === '/status') {
        const list = await env.MESH_KV.list({ prefix: 'pkt:' });
        await sendTelegramMessage(env, chatId, \`Пакетов в MESH_KV: \${list.keys.length}\`);
        return new Response('OK', { status: 200 });
      }

      const pkt = await createRelayBroadcastPacket(env, \`[Telegram] \${msg.text}\`);
      const ttlSeconds = Number(env.PACKET_TTL_SEC || 3600);
      await env.MESH_KV.put('pkt:' + pkt.id, JSON.stringify(pkt), { expirationTtl: ttlSeconds });
      await sendTelegramMessage(env, chatId, \`Ретранслировано в meshchat (ID: \${pkt.id.slice(0, 8)})\`);
      return new Response('OK', { status: 200 });
    }

    if (req.method === 'POST' && url.pathname === '/create-stars-invoice') {
      if (!botToken) {
        return json({ ok: false, error: 'TG_BOT_TOKEN не задан в Cloudflare' }, 400);
      }
      const body = await req.json().catch(() => ({}));
      const tgUser = await verifyTelegramInitData(body.initData, botToken);
      if (!tgUser) {
        return json({ ok: false, error: 'Требуется запуск внутри Telegram (неверная подпись initData)' }, 401);
      }

      const itemId = String(body.itemId || \`support_\${Number(body.amount || 0)}\`);
      const item = STARS_CATALOG[itemId];
      if (!item) {
        return json({ ok: false, error: 'Неизвестная позиция каталога (допустимо: 25, 50, 100, 250, 500 ★)' }, 400);
      }

      const signedPayload = await signInvoicePayload(itemId, String(tgUser.id), botToken);
      const resp = await fetch(\`https://api.telegram.org/bot\${botToken}/createInvoiceLink\`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: item.title,
          description: item.description,
          payload: signedPayload,
          provider_token: '',
          currency: 'XTR',
          prices: [{ label: item.title, amount: item.amount }],
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!data.ok || !data.result) {
        return json({ ok: false, error: data.description || 'Не удалось создать счёт' }, 500);
      }
      return json({ ok: true, invoiceLink: data.result });
    }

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
        await notifyTelegramBridge(env, p);
        stored++;
      }

      return json({ ok: true, stored });
    }

    if (req.method === 'GET' && url.pathname === '/pull') {
      const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 40)));
      const list = await env.MESH_KV.list({ prefix: 'pkt:', limit });
      const packets = [];

      for (const k of list.keys) {
        const v = await env.MESH_KV.get(k.name);
        if (!v) continue;
        try {
          packets.push(JSON.parse(v));
        } catch {
          // ignore corrupted KV record
        }
      }

      packets.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
      return json({ packets });
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(req);
    }

    return new Response('meshchat relay ready', { status: 200, headers: CORS_HEADERS });
  },
};
`;

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
