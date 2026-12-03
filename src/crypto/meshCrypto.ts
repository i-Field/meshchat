import type { EncryptedPayload, MeshPacket, MeshPayload, NodeIdentity, PacketPriority } from '../types/mesh';

const LOCAL_STORAGE_KEY = 'meshchat_identity_v1';
const IDB_NAME = 'meshchat_db';
const IDB_STORE = 'identity';
const IDB_KEY = 'local_node';

export function bufToB64Url(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function b64UrlToBuf(b64url: string): Uint8Array {
  const pad = '='.repeat((4 - (b64url.length % 4)) % 4);
  const b64 = (b64url + pad).replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function bufToHex(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function sanitizeMeshText(input: unknown, maxLen = 2000): string {
  if (typeof input !== 'string') return '';
  // Strip control characters except tab/newline
  return input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').slice(0, maxLen);
}

export async function computeIdentityMetadata(
  ecdhPubB64: string,
  ecdsaPubB64: string
): Promise<{ nodeId: string; fingerprint: string }> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${ecdhPubB64}|${ecdsaPubB64}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const hex = bufToHex(digest).toUpperCase();
  const nodeId = hex.slice(0, 8).toLowerCase();
  const fingerprint = `${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}`;
  return { nodeId, fingerprint };
}

export function encodePeerContactCode(identity: NodeIdentity, name: string): string {
  const cleanName = sanitizeMeshText(name, 32).trim() || `Node ${identity.nodeId}`;
  const json = JSON.stringify({
    v: 1,
    n: cleanName,
    d: identity.ecdhPubB64,
    s: identity.ecdsaPubB64,
  });
  return `MCKEY:${bufToB64Url(new TextEncoder().encode(json))}`;
}

export async function decodePeerContactCode(code: string): Promise<{
  nodeId: string;
  name: string;
  ecdhPubB64: string;
  ecdsaPubB64: string;
  fingerprint: string;
}> {
  const trimmed = code.trim();
  if (!trimmed.startsWith('MCKEY:')) {
    throw new Error('Invalid contact code format (expected MCKEY:...).');
  }
  const bytes = b64UrlToBuf(trimmed.slice(6));
  const parsed = JSON.parse(new TextDecoder().decode(bytes)) as {
    v?: number;
    n?: string;
    d?: string;
    s?: string;
  };
  if (
    parsed.v !== 1 ||
    typeof parsed.d !== 'string' ||
    typeof parsed.s !== 'string' ||
    parsed.d.length < 40 ||
    parsed.s.length < 40
  ) {
    throw new Error('Malformed contact key bundle.');
  }
  // Verify both keys import cleanly as P-256 raw keys
  await Promise.all([
    crypto.subtle.importKey('raw', b64UrlToBuf(parsed.d).buffer as ArrayBuffer, { name: 'ECDH', namedCurve: 'P-256' }, false, []),
    crypto.subtle.importKey('raw', b64UrlToBuf(parsed.s).buffer as ArrayBuffer, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']),
  ]);
  const { nodeId, fingerprint } = await computeIdentityMetadata(parsed.d, parsed.s);
  return {
    nodeId,
    name: sanitizeMeshText(parsed.n || `Node ${nodeId}`, 32).trim() || `Node ${nodeId}`,
    ecdhPubB64: parsed.d,
    ecdsaPubB64: parsed.s,
    fingerprint,
  };
}

export async function generateNodeIdentity(): Promise<NodeIdentity> {
  const [ecdhKeyPair, ecdsaKeyPair] = await Promise.all([
    crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey', 'deriveBits']),
    crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']),
  ]);

  const [ecdhRaw, ecdsaRaw] = await Promise.all([
    crypto.subtle.exportKey('raw', ecdhKeyPair.publicKey),
    crypto.subtle.exportKey('raw', ecdsaKeyPair.publicKey),
  ]);

  const ecdhPubB64 = bufToB64Url(ecdhRaw);
  const ecdsaPubB64 = bufToB64Url(ecdsaRaw);
  const { nodeId, fingerprint } = await computeIdentityMetadata(ecdhPubB64, ecdsaPubB64);

  return {
    nodeId,
    ecdhPubB64,
    ecdsaPubB64,
    fingerprint,
    ecdhKeyPair,
    ecdsaKeyPair,
    createdAt: Date.now(),
  };
}

interface StoredIdentityJwk {
  ecdhPubJwk: JsonWebKey;
  ecdhPrivJwk: JsonWebKey;
  ecdsaPubJwk: JsonWebKey;
  ecdsaPrivJwk: JsonWebKey;
  ecdhPubB64: string;
  ecdsaPubB64: string;
  createdAt: number;
}

async function exportIdentityForStorage(identity: NodeIdentity): Promise<StoredIdentityJwk> {
  const [ecdhPubJwk, ecdhPrivJwk, ecdsaPubJwk, ecdsaPrivJwk] = await Promise.all([
    crypto.subtle.exportKey('jwk', identity.ecdhKeyPair.publicKey),
    crypto.subtle.exportKey('jwk', identity.ecdhKeyPair.privateKey),
    crypto.subtle.exportKey('jwk', identity.ecdsaKeyPair.publicKey),
    crypto.subtle.exportKey('jwk', identity.ecdsaKeyPair.privateKey),
  ]);

  return {
    ecdhPubJwk,
    ecdhPrivJwk,
    ecdsaPubJwk,
    ecdsaPrivJwk,
    ecdhPubB64: identity.ecdhPubB64,
    ecdsaPubB64: identity.ecdsaPubB64,
    createdAt: identity.createdAt,
  };
}

async function importStoredIdentity(stored: StoredIdentityJwk): Promise<NodeIdentity> {
  const [ecdhPub, ecdhPriv, ecdsaPub, ecdsaPriv] = await Promise.all([
    crypto.subtle.importKey('jwk', stored.ecdhPubJwk, { name: 'ECDH', namedCurve: 'P-256' }, true, []),
    crypto.subtle.importKey('jwk', stored.ecdhPrivJwk, { name: 'ECDH', namedCurve: 'P-256' }, true, [
      'deriveKey',
      'deriveBits',
    ]),
    crypto.subtle.importKey('jwk', stored.ecdsaPubJwk, { name: 'ECDSA', namedCurve: 'P-256' }, true, ['verify']),
    crypto.subtle.importKey('jwk', stored.ecdsaPrivJwk, { name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']),
  ]);

  const { nodeId, fingerprint } = await computeIdentityMetadata(stored.ecdhPubB64, stored.ecdsaPubB64);

  return {
    nodeId,
    ecdhPubB64: stored.ecdhPubB64,
    ecdsaPubB64: stored.ecdsaPubB64,
    fingerprint,
    ecdhKeyPair: { publicKey: ecdhPub, privateKey: ecdhPriv },
    ecdsaKeyPair: { publicKey: ecdsaPub, privateKey: ecdsaPriv },
    createdAt: stored.createdAt || Date.now(),
  };
}

function openIdb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readIdb(): Promise<StoredIdentityJwk | null> {
  const db = await openIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as StoredIdentityJwk) || null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function writeIdb(data: StoredIdentityJwk): Promise<boolean> {
  const db = await openIdb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(data, IDB_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function loadOrCreateLocalIdentity(): Promise<{
  identity: NodeIdentity;
  storageBackend: 'IndexedDB + localStorage' | 'localStorage';
}> {
  const idbStored = await readIdb();
  if (idbStored) {
    try {
      const identity = await importStoredIdentity(idbStored);
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(idbStored));
      } catch {
        // ignore quota errors
      }
      return { identity, storageBackend: 'IndexedDB + localStorage' };
    } catch {
      // fallback to regenerate
    }
  }

  try {
    const lsRaw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (lsRaw) {
      const parsed = JSON.parse(lsRaw) as StoredIdentityJwk;
      const identity = await importStoredIdentity(parsed);
      const savedIdb = await writeIdb(parsed);
      return {
        identity,
        storageBackend: savedIdb ? 'IndexedDB + localStorage' : 'localStorage',
      };
    }
  } catch {
    // ignore parse/import error
  }

  const fresh = await generateNodeIdentity();
  const exported = await exportIdentityForStorage(fresh);
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(exported));
  } catch {
    // ignore
  }
  const savedIdb = await writeIdb(exported);
  return {
    identity: fresh,
    storageBackend: savedIdb ? 'IndexedDB + localStorage' : 'localStorage',
  };
}

export async function rotateLocalIdentity(): Promise<{
  identity: NodeIdentity;
  storageBackend: 'IndexedDB + localStorage' | 'localStorage';
}> {
  const fresh = await generateNodeIdentity();
  const exported = await exportIdentityForStorage(fresh);
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(exported));
  } catch {
    // ignore
  }
  const savedIdb = await writeIdb(exported);
  return {
    identity: fresh,
    storageBackend: savedIdb ? 'IndexedDB + localStorage' : 'localStorage',
  };
}

export function canonicalPacketString(
  packet: Omit<MeshPacket, 'sig' | 'ttl' | 'initialTtl'>
): string {
  return [
    packet.id,
    packet.senderId,
    packet.senderPubKey,
    packet.senderSignKey,
    packet.targetPubKey,
    packet.priority,
    String(packet.timestamp),
    JSON.stringify(packet.payload),
  ].join('\u241F');
}

export async function createSignedPacket(params: {
  sender: NodeIdentity;
  targetPubKey: 'broadcast' | string;
  priority: PacketPriority;
  ttl: number;
  payload: MeshPayload;
}): Promise<MeshPacket> {
  const id =
    typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}`;

  const base = {
    id,
    senderId: params.sender.nodeId,
    senderPubKey: params.sender.ecdhPubB64,
    senderSignKey: params.sender.ecdsaPubB64,
    targetPubKey: params.targetPubKey,
    priority: params.priority,
    timestamp: Date.now(),
    payload: params.payload,
  };

  const canonical = canonicalPacketString(base);
  const sigBuf = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    params.sender.ecdsaKeyPair.privateKey,
    new TextEncoder().encode(canonical)
  );

  return {
    ...base,
    ttl: params.ttl,
    initialTtl: params.ttl,
    sig: bufToB64Url(sigBuf),
  };
}

export async function verifyPacketSignature(packet: MeshPacket): Promise<boolean> {
  try {
    if (
      !packet ||
      typeof packet.id !== 'string' ||
      packet.id.length === 0 ||
      packet.id.length > 64 ||
      typeof packet.senderId !== 'string' ||
      typeof packet.senderPubKey !== 'string' ||
      typeof packet.senderSignKey !== 'string' ||
      typeof packet.targetPubKey !== 'string' ||
      typeof packet.sig !== 'string' ||
      typeof packet.timestamp !== 'number' ||
      !Number.isFinite(packet.timestamp)
    ) {
      return false;
    }

    const now = Date.now();
    // Allow up to 5 min future clock skew and 14 days offline store-and-forward window
    if (packet.timestamp > now + 5 * 60_000 || packet.timestamp < now - 14 * 86_400_000) {
      return false;
    }

    const { nodeId: expectedNodeId } = await computeIdentityMetadata(
      packet.senderPubKey,
      packet.senderSignKey
    );
    if (packet.senderId.toLowerCase() !== expectedNodeId) {
      return false;
    }

    const pubBytes = b64UrlToBuf(packet.senderSignKey);
    const pubKey = await crypto.subtle.importKey(
      'raw',
      pubBytes.buffer as ArrayBuffer,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );
    const canonical = canonicalPacketString(packet);
    const sigBytes = b64UrlToBuf(packet.sig);
    return await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      pubKey,
      sigBytes.buffer as ArrayBuffer,
      new TextEncoder().encode(canonical)
    );
  } catch {
    return false;
  }
}

async function deriveSharedAesKey(
  myEcdhPrivateKey: CryptoKey,
  peerEcdhPubB64: string
): Promise<CryptoKey> {
  const peerRaw = b64UrlToBuf(peerEcdhPubB64);
  const peerPubKey = await crypto.subtle.importKey(
    'raw',
    peerRaw.buffer as ArrayBuffer,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const sharedBits = await crypto.subtle.deriveBits(
    { name: 'ECDH', public: peerPubKey },
    myEcdhPrivateKey,
    256
  );

  const hkdfKey = await crypto.subtle.importKey('raw', sharedBits, 'HKDF', false, ['deriveKey']);

  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: new Uint8Array(32),
      info: new TextEncoder().encode('meshchat-dm-v1'),
    },
    hkdfKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptDM(
  myEcdhPrivateKey: CryptoKey,
  peerEcdhPubB64: string,
  plaintext: string
): Promise<EncryptedPayload> {
  const aesKey = await deriveSharedAesKey(myEcdhPrivateKey, peerEcdhPubB64);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ctBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    new TextEncoder().encode(plaintext)
  );
  return {
    iv: bufToB64Url(iv),
    ct: bufToB64Url(ctBuf),
  };
}

export async function decryptDM(
  myEcdhPrivateKey: CryptoKey,
  peerEcdhPubB64: string,
  payload: EncryptedPayload
): Promise<string> {
  const aesKey = await deriveSharedAesKey(myEcdhPrivateKey, peerEcdhPubB64);
  const ivBytes = b64UrlToBuf(payload.iv);
  const ctBytes = b64UrlToBuf(payload.ct);
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: ivBytes.buffer as ArrayBuffer },
    aesKey,
    ctBytes.buffer as ArrayBuffer
  );
  return new TextDecoder().decode(plainBuf);
}
