import type { MeshPacket } from '../types/mesh';

export type NativeBridgeRuntime = 'ios-native' | 'android-native' | 'web-only';

export interface NativeBlePeer {
  id: string;
  name: string;
  rssi: number;
  connected: boolean;
  lastSeen: number;
}

interface WebKitMeshHandler {
  postMessage: (payload: Record<string, unknown>) => void;
}

interface AndroidMeshBridge {
  sendPacket?: (packetJson: string) => void;
  startMesh?: () => void;
  stopMesh?: () => void;
}

declare global {
  interface Window {
    webkit?: {
      messageHandlers?: {
        meshBle?: WebKitMeshHandler;
      };
    };
    AndroidMeshBle?: AndroidMeshBridge;
    __onNativeBlePacket?: (packetJson: string) => void;
    __onNativeBlePeers?: (peersJson: string) => void;
    __onNativeBleStatus?: (statusJson: string) => void;
  }
}

export function getNativeBridgeRuntime(): NativeBridgeRuntime {
  if (typeof window === 'undefined') return 'web-only';
  if (window.webkit?.messageHandlers?.meshBle) return 'ios-native';
  if (window.AndroidMeshBle) return 'android-native';
  return 'web-only';
}

export function isNativeBleAvailable(): boolean {
  return getNativeBridgeRuntime() !== 'web-only';
}

export function startNativeBleMesh(): void {
  const runtime = getNativeBridgeRuntime();
  if (runtime === 'ios-native') {
    window.webkit?.messageHandlers?.meshBle?.postMessage({ action: 'start' });
  } else if (runtime === 'android-native') {
    window.AndroidMeshBle?.startMesh?.();
  }
}

export function broadcastNativeBlePacket(packet: MeshPacket): boolean {
  const runtime = getNativeBridgeRuntime();
  if (runtime === 'web-only') return false;

  const serialized = JSON.stringify(packet);
  if (runtime === 'ios-native') {
    window.webkit?.messageHandlers?.meshBle?.postMessage({
      action: 'broadcast',
      packet: serialized,
    });
    return true;
  }

  if (runtime === 'android-native') {
    window.AndroidMeshBle?.sendPacket?.(serialized);
    return true;
  }

  return false;
}

export function subscribeNativeBleEvents(handlers: {
  onPacket: (packet: MeshPacket) => void;
  onPeers?: (peers: NativeBlePeer[]) => void;
  onStatus?: (status: { active: boolean; advertising: boolean; scanning: boolean }) => void;
}): () => void {
  if (typeof window === 'undefined') return () => {};

  const prevPacket = window.__onNativeBlePacket;
  const prevPeers = window.__onNativeBlePeers;
  const prevStatus = window.__onNativeBleStatus;

  window.__onNativeBlePacket = (packetJson: string) => {
    try {
      const parsed = JSON.parse(packetJson) as MeshPacket;
      if (parsed && parsed.id && parsed.senderId) {
        handlers.onPacket(parsed);
      }
    } catch {
      // ignore malformed BLE frame
    }
    prevPacket?.(packetJson);
  };

  window.__onNativeBlePeers = (peersJson: string) => {
    try {
      const parsed = JSON.parse(peersJson) as NativeBlePeer[];
      if (Array.isArray(parsed)) {
        handlers.onPeers?.(parsed);
      }
    } catch {
      // ignore
    }
    prevPeers?.(peersJson);
  };

  window.__onNativeBleStatus = (statusJson: string) => {
    try {
      const parsed = JSON.parse(statusJson) as {
        active: boolean;
        advertising: boolean;
        scanning: boolean;
      };
      handlers.onStatus?.(parsed);
    } catch {
      // ignore
    }
    prevStatus?.(statusJson);
  };

  return () => {
    window.__onNativeBlePacket = prevPacket;
    window.__onNativeBlePeers = prevPeers;
    window.__onNativeBleStatus = prevStatus;
  };
}
