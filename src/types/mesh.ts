export type PacketPriority = 'public' | 'dm' | 'sos';

export type TabId = 'broadcast' | 'dm' | 'sos' | 'nodes' | 'log';

export type DevicePlatform = 'ios' | 'android';

export type LanguageCode = 'ru' | 'uk' | 'en' | 'pl' | 'de' | 'es' | 'fr' | 'tr';

export interface GeoCoords {
  lat: number;
  lon: number;
  acc?: number;
}

export interface PublicPayload {
  text: string;
  coords?: GeoCoords;
  sosStatus?: string;
  kind?: 'chat' | 'key-announce';
  senderName?: string;
  targetNodeId?: string;
  forwardToTg?: boolean;
}

export interface EncryptedPayload {
  iv: string;
  ct: string;
}

export type MeshPayload = PublicPayload | EncryptedPayload;

export interface MeshPacket {
  id: string;
  senderId: string;
  senderPubKey: string; // base64url ECDH P-256
  senderSignKey: string; // base64url ECDSA P-256
  targetPubKey: 'broadcast' | string;
  ttl: number;
  initialTtl: number;
  priority: PacketPriority;
  timestamp: number;
  payload: MeshPayload;
  sig: string; // base64url ECDSA-SHA256
}

export interface NodeIdentity {
  nodeId: string; // 8 hex chars
  ecdhPubB64: string;
  ecdsaPubB64: string;
  fingerprint: string; // XXXX-XXXX-XXXX-XXXX
  ecdhKeyPair: CryptoKeyPair;
  ecdsaKeyPair: CryptoKeyPair;
  createdAt: number;
}

export interface VirtualNode {
  id: string; // matches identity.nodeId
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  online: boolean;
  isGateway: boolean;
  isLocal: boolean;
  isRealPeer?: boolean;
  transportSource?: 'ble' | 'wifi' | 'kv' | 'sim';
  lastSeenAt?: number;
  identity: NodeIdentity;
  seen: string[]; // bounded FIFO of packet IDs
  store: MeshPacket[]; // Store-and-Forward buffer
  verifiedPeer: boolean; // Safety fingerprint verified by user
}

export type LogEventType =
  | 'ORIGINATED'
  | 'DELIVERED'
  | 'RELAYED'
  | 'DROPPED_DUP'
  | 'DROPPED_TTL'
  | 'DROPPED_BAD_SIG'
  | 'BUFFERED_SF'
  | 'FLUSHED_SF'
  | 'RELAY_PUSH'
  | 'RELAY_PULL';

export interface PacketLogEntry {
  id: string;
  packetId: string;
  timestamp: number;
  event: LogEventType;
  nodeId: string;
  nodeName: string;
  fromNodeId?: string;
  fromNodeName?: string;
  ttl: number;
  initialTtl: number;
  priority: PacketPriority;
  detail: string;
  packet: MeshPacket;
}

export type DeliveryStatus = 'queued' | 'sent' | 'delivered';

export interface ChatMessage {
  id: string;
  packetId: string;
  senderId: string;
  senderName: string;
  senderPubKey: string;
  targetPubKey: string;
  recipientId?: string;
  recipientName?: string;
  priority: PacketPriority;
  text: string;
  coords?: GeoCoords;
  sosStatus?: string;
  timestamp: number;
  hops: number;
  ttlRemaining: number;
  verifiedSig: boolean;
  encrypted: boolean;
  rawCiphertext?: EncryptedPayload;
  isLocal: boolean;
  viaRelay?: boolean;
  viaBle?: boolean;
  viaAudio?: boolean;
  viaWifiP2p?: boolean;
  buffered?: boolean;
  deliveryStatus?: DeliveryStatus;
}

export interface ActiveTransmission {
  id: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  priority: PacketPriority;
  startedAt: number;
  durationMs: number;
}

export interface RelayState {
  endpoint: string;
  mode: 'local-mock' | 'cloudflare-kv';
  lastSyncAt: number | null;
  storedCount: number;
  syncing: boolean;
  lastError: string | null;
}
