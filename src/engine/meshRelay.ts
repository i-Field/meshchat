import type { MeshPacket } from '../types/mesh';

const LOCAL_KV_STORAGE_KEY = 'meshchat_relay_kv_mock_v1';
const PACKET_TTL_MS = 3600 * 1000;

export class LocalKvRelayMock {
  private store = new Map<string, { packet: MeshPacket; expiresAt: number }>();

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    try {
      const raw = localStorage.getItem(LOCAL_KV_STORAGE_KEY);
      if (!raw) return;
      const entries = JSON.parse(raw) as Array<[string, { packet: MeshPacket; expiresAt: number }]>;
      const now = Date.now();
      for (const [k, v] of entries) {
        if (v && v.expiresAt > now) {
          this.store.set(k, v);
        }
      }
    } catch {
      // ignore storage read errors
    }
  }

  private saveToStorage() {
    try {
      const entries = Array.from(this.store.entries()).slice(-150);
      localStorage.setItem(LOCAL_KV_STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // ignore storage write errors
    }
  }

  private prune() {
    const now = Date.now();
    for (const [k, v] of this.store.entries()) {
      if (v.expiresAt <= now) {
        this.store.delete(k);
      }
    }
  }

  push(packets: MeshPacket[]): { ok: true; stored: number; total: number } {
    this.prune();
    let stored = 0;
    const now = Date.now();
    for (const p of packets) {
      if (!p || !p.id) continue;
      const key = `pkt:${p.id}`;
      if (this.store.has(key)) continue;
      this.store.set(key, {
        packet: p,
        expiresAt: now + PACKET_TTL_MS,
      });
      stored++;
    }
    this.saveToStorage();
    return { ok: true, stored, total: this.store.size };
  }

  pull(limit = 40): { packets: MeshPacket[]; total: number } {
    this.prune();
    const all = Array.from(this.store.values())
      .map((item) => item.packet)
      .sort((a, b) => a.timestamp - b.timestamp);
    return {
      packets: all.slice(-Math.min(100, Math.max(1, limit))),
      total: this.store.size,
    };
  }

  size(): number {
    this.prune();
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
    try {
      localStorage.removeItem(LOCAL_KV_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

export function validateRelayEndpoint(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  const clean = raw.trim().replace(/\/+$/, '');
  if (!clean) return { ok: true, url: '' };
  try {
    const parsed = new URL(clean);
    const isLocalHost =
      parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (parsed.protocol === 'https:' || (parsed.protocol === 'http:' && isLocalHost)) {
      return { ok: true, url: `${parsed.origin}${parsed.pathname === '/' ? '' : parsed.pathname}`.replace(/\/+$/, '') };
    }
    return { ok: false, error: 'Relay URL must use HTTPS (or http://localhost).' };
  } catch {
    return { ok: false, error: 'Invalid Relay URL.' };
  }
}

export async function pushPacketsToRelay(
  endpoint: string,
  packets: MeshPacket[],
  localMock: LocalKvRelayMock
): Promise<{ ok: boolean; stored: number; total?: number; mode: 'local-mock' | 'cloudflare-kv'; error?: string }> {
  const validated = validateRelayEndpoint(endpoint);
  if (!validated.ok) {
    return { ok: false, stored: 0, mode: 'cloudflare-kv', error: validated.error };
  }
  const cleanEndpoint = validated.url;
  if (!cleanEndpoint) {
    const res = localMock.push(packets);
    return { ok: res.ok, stored: res.stored, total: res.total, mode: 'local-mock' };
  }

  try {
    const resp = await fetch(`${cleanEndpoint}/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ packets }),
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const data = (await resp.json()) as { ok?: boolean; stored?: number };
    return {
      ok: Boolean(data.ok ?? true),
      stored: Number(data.stored ?? 0),
      mode: 'cloudflare-kv',
    };
  } catch (err) {
    return {
      ok: false,
      stored: 0,
      mode: 'cloudflare-kv',
      error: err instanceof Error ? err.message : 'Ошибка подключения к Worker',
    };
  }
}

export async function pullPacketsFromRelay(
  endpoint: string,
  limit: number,
  localMock: LocalKvRelayMock
): Promise<{ packets: MeshPacket[]; total?: number; mode: 'local-mock' | 'cloudflare-kv'; error?: string }> {
  const validated = validateRelayEndpoint(endpoint);
  if (!validated.ok) {
    return { packets: [], mode: 'cloudflare-kv', error: validated.error };
  }
  const cleanEndpoint = validated.url;
  if (!cleanEndpoint) {
    const res = localMock.pull(limit);
    return { packets: res.packets, total: res.total, mode: 'local-mock' };
  }

  try {
    const resp = await fetch(`${cleanEndpoint}/pull?limit=${encodeURIComponent(String(limit))}`);
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const data = (await resp.json()) as { packets?: MeshPacket[] };
    return {
      packets: Array.isArray(data.packets) ? data.packets : [],
      mode: 'cloudflare-kv',
    };
  } catch (err) {
    return {
      packets: [],
      mode: 'cloudflare-kv',
      error: err instanceof Error ? err.message : 'Ошибка чтения с Worker',
    };
  }
}
