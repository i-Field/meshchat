import type { MeshPacket } from '../types/mesh';

// Must match BleMeshManager.swift & BleMeshManager.kt exactly
export const MESH_BLE_SERVICE_UUID = '7d2e0001-8f4b-4c9a-b1e2-000000000001';
export const MESH_BLE_CHAR_UUID = '7d2e0002-8f4b-4c9a-b1e2-000000000002';

export interface WebBleConnectedNode {
  id: string;
  name: string;
  connected: boolean;
  connectedAt: number;
  txCount: number;
  rxCount: number;
}

interface GattCharacteristicLike {
  value?: DataView;
  properties?: {
    writeWithoutResponse?: boolean;
    write?: boolean;
    notify?: boolean;
  };
  startNotifications: () => Promise<GattCharacteristicLike>;
  writeValueWithoutResponse?: (data: BufferSource) => Promise<void>;
  writeValueWithResponse?: (data: BufferSource) => Promise<void>;
  writeValue?: (data: BufferSource) => Promise<void>;
  addEventListener: (event: string, listener: (e: Event) => void) => void;
}

interface GattServerLike {
  connected: boolean;
  connect: () => Promise<GattServerLike>;
  disconnect: () => void;
  getPrimaryService: (uuid: string) => Promise<{
    getCharacteristic: (uuid: string) => Promise<GattCharacteristicLike>;
  }>;
}

interface BluetoothDeviceLike {
  id: string;
  name?: string;
  gatt?: GattServerLike;
  addEventListener: (event: string, listener: () => void) => void;
}

interface ActiveConnection {
  device: BluetoothDeviceLike;
  characteristic: GattCharacteristicLike;
  info: WebBleConnectedNode;
}

const CHUNK_PAYLOAD_SIZE = 150;
const CHUNK_PACE_MS = 22;
const MAX_BLE_CHUNKS = 80;
const MAX_CHUNK_BUCKETS = 32;
const BUCKET_TTL_MS = 15_000;

export class WebBleGattClient {
  private connections = new Map<string, ActiveConnection>();
  private chunkBuffers = new Map<string, { total: number; createdAt: number; chunks: Map<number, Uint8Array> }>();
  private seenPacketIds: string[] = [];
  private listeners = {
    onPacket: new Set<(pkt: MeshPacket, peerId: string) => void>(),
    onPeers: new Set<(peers: WebBleConnectedNode[]) => void>(),
  };

  isSupported(): boolean {
    return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
  }

  getConnectedNodes(): WebBleConnectedNode[] {
    return Array.from(this.connections.values()).map((c) => ({ ...c.info }));
  }

  subscribe(handlers: {
    onPacket?: (pkt: MeshPacket, peerId: string) => void;
    onPeers?: (peers: WebBleConnectedNode[]) => void;
  }): () => void {
    if (handlers.onPacket) this.listeners.onPacket.add(handlers.onPacket);
    if (handlers.onPeers) this.listeners.onPeers.add(handlers.onPeers);
    return () => {
      if (handlers.onPacket) this.listeners.onPacket.delete(handlers.onPacket);
      if (handlers.onPeers) this.listeners.onPeers.delete(handlers.onPeers);
    };
  }

  async connectInteractive(): Promise<WebBleConnectedNode> {
    const nav = navigator as Navigator & {
      bluetooth?: {
        requestDevice: (opts: {
          filters?: Array<{ services: string[] }>;
          acceptAllDevices?: boolean;
          optionalServices?: string[];
        }) => Promise<BluetoothDeviceLike>;
      };
    };

    if (!nav.bluetooth) {
      throw new Error('Web Bluetooth is not supported in this browser (use Bluefy on iOS or Chrome on Android).');
    }

    let device: BluetoothDeviceLike;
    try {
      device = await nav.bluetooth.requestDevice({
        filters: [{ services: [MESH_BLE_SERVICE_UUID] }],
        optionalServices: [MESH_BLE_SERVICE_UUID],
      });
    } catch (err) {
      // Fallback for Bluefy versions that prefer acceptAllDevices
      if (err instanceof Error && err.name === 'NotFoundError') {
        throw err;
      }
      device = await nav.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [MESH_BLE_SERVICE_UUID],
      });
    }

    if (!device.gatt) {
      throw new Error('Device has no GATT server.');
    }

    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(MESH_BLE_SERVICE_UUID);
    const characteristic = await service.getCharacteristic(MESH_BLE_CHAR_UUID);

    characteristic.addEventListener('characteristicvaluechanged', (event) => {
      const target = event.target as unknown as GattCharacteristicLike | null;
      const view = target?.value || characteristic.value;
      if (!view) return;
      const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
      this.ingestFrame(bytes, device.id);
    });

    await characteristic.startNotifications();

    const info: WebBleConnectedNode = {
      id: device.id,
      name: device.name || 'meshchat BLE Node',
      connected: true,
      connectedAt: Date.now(),
      txCount: 0,
      rxCount: 0,
    };

    device.addEventListener('gattserverdisconnected', () => {
      this.connections.delete(device.id);
      this.emitPeers();
    });

    this.connections.set(device.id, { device, characteristic, info });
    this.emitPeers();
    return info;
  }

  disconnect(deviceId: string): void {
    const conn = this.connections.get(deviceId);
    if (!conn) return;
    try {
      conn.device.gatt?.disconnect();
    } catch {
      // ignore
    }
    this.connections.delete(deviceId);
    this.emitPeers();
  }

  async sendPacket(packet: MeshPacket): Promise<number> {
    if (this.connections.size === 0) return 0;
    const json = JSON.stringify(packet);
    this.rememberSeen(packet.id);

    const payload = new TextEncoder().encode(json);
    const frames = this.buildChunkFrames(payload);
    let sentTargets = 0;

    for (const conn of this.connections.values()) {
      if (!conn.device.gatt?.connected) continue;
      try {
        for (const frame of frames) {
          await this.writeFrame(conn.characteristic, frame);
          await new Promise((r) => setTimeout(r, CHUNK_PACE_MS));
        }
        conn.info.txCount += 1;
        sentTargets += 1;
      } catch {
        // peer dropped mid-write
      }
    }

    if (sentTargets > 0) this.emitPeers();
    return sentTargets;
  }

  private async writeFrame(char: GattCharacteristicLike, frame: Uint8Array): Promise<void> {
    const bufferCopy = new Uint8Array(frame).buffer;
    if (char.properties?.writeWithoutResponse && char.writeValueWithoutResponse) {
      await char.writeValueWithoutResponse(bufferCopy);
    } else if (char.writeValueWithResponse) {
      await char.writeValueWithResponse(bufferCopy);
    } else if (char.writeValue) {
      await char.writeValue(bufferCopy);
    }
  }

  private buildChunkFrames(payload: Uint8Array): Uint8Array[] {
    const total = Math.max(1, Math.ceil(payload.length / CHUNK_PAYLOAD_SIZE));
    if (total > MAX_BLE_CHUNKS) {
      throw new Error('Mesh packet exceeds BLE chunk limit.');
    }
    const tag = Math.floor(1 + Math.random() * 65534);
    const tagHi = (tag >> 8) & 0xff;
    const tagLo = tag & 0xff;

    const frames: Uint8Array[] = [];
    for (let idx = 0; idx < total; idx += 1) {
      const start = idx * CHUNK_PAYLOAD_SIZE;
      const end = Math.min(payload.length, start + CHUNK_PAYLOAD_SIZE);
      const slice = payload.subarray(start, end);
      const frame = new Uint8Array(6 + slice.length);
      frame[0] = 0x4d;
      frame[1] = 0x43;
      frame[2] = tagHi;
      frame[3] = tagLo;
      frame[4] = idx;
      frame[5] = total;
      frame.set(slice, 6);
      frames.push(frame);
    }
    return frames;
  }

  private pruneExpiredBuckets(now: number): void {
    for (const [k, v] of this.chunkBuffers.entries()) {
      if (now - v.createdAt > BUCKET_TTL_MS) {
        this.chunkBuffers.delete(k);
      }
    }
    while (this.chunkBuffers.size >= MAX_CHUNK_BUCKETS) {
      const oldestKey = this.chunkBuffers.keys().next().value;
      if (oldestKey === undefined) break;
      this.chunkBuffers.delete(oldestKey);
    }
  }

  private ingestFrame(data: Uint8Array, peerId: string): void {
    if (data.length < 6 || data.length > 512 || data[0] !== 0x4d || data[1] !== 0x43) return;
    const tag = (data[2] << 8) | data[3];
    const idx = data[4];
    const total = data[5];
    if (total <= 0 || total > MAX_BLE_CHUNKS || idx >= total) return;

    const now = Date.now();
    this.pruneExpiredBuckets(now);

    const key = `${peerId}:${tag}`;
    let entry = this.chunkBuffers.get(key);
    if (!entry) {
      entry = { total, createdAt: now, chunks: new Map() };
      this.chunkBuffers.set(key, entry);
    }
    entry.chunks.set(idx, data.slice(6));

    if (entry.chunks.size === total) {
      this.chunkBuffers.delete(key);
      let fullLen = 0;
      for (let i = 0; i < total; i += 1) {
        const part = entry.chunks.get(i);
        if (!part) return;
        fullLen += part.length;
      }
      if (fullLen > 16384) return;
      const merged = new Uint8Array(fullLen);
      let offset = 0;
      for (let i = 0; i < total; i += 1) {
        const part = entry.chunks.get(i)!;
        merged.set(part, offset);
        offset += part.length;
      }

      try {
        const json = new TextDecoder().decode(merged);
        const pkt = JSON.parse(json) as MeshPacket;
        if (!pkt || typeof pkt.id !== 'string' || typeof pkt.senderId !== 'string') return;
        if (!this.rememberSeen(pkt.id)) return;

        const conn = this.connections.get(peerId);
        if (conn) {
          conn.info.rxCount += 1;
          this.emitPeers();
        }
        this.listeners.onPacket.forEach((cb) => cb(pkt, peerId));
      } catch {
        // ignore invalid json
      }
    }
  }

  private rememberSeen(packetId: string): boolean {
    if (this.seenPacketIds.includes(packetId)) return false;
    this.seenPacketIds.push(packetId);
    if (this.seenPacketIds.length > 256) this.seenPacketIds.shift();
    return true;
  }

  private emitPeers(): void {
    const snapshot = this.getConnectedNodes();
    this.listeners.onPeers.forEach((cb) => cb(snapshot));
  }
}

export const webBleClient = new WebBleGattClient();
