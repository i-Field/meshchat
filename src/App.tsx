import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Radio,
  Lock,
  AlertTriangle,
  Network,
  Activity,
  KeyRound,
  Wifi,
  WifiOff,
  Globe,
  Star,
  SlidersHorizontal,
  Languages,
  Terminal,
} from 'lucide-react';
import {
  computeIdentityMetadata,
  createSignedPacket,
  decodePeerContactCode,
  decryptDM,
  encryptDM,
  loadOrCreateLocalIdentity,
  rotateLocalIdentity,
  sanitizeMeshText,
  verifyPacketSignature,
} from './crypto/meshCrypto';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  createInitialMeshNodes,
  getNeighbors,
  rememberPacket,
} from './engine/meshNetwork';
import {
  LocalKvRelayMock,
  pullPacketsFromRelay,
  pushPacketsToRelay,
  validateRelayEndpoint,
} from './engine/meshRelay';
import {
  broadcastNativeBlePacket,
  getNativeBridgeRuntime,
  isNativeBleAvailable,
  startNativeBleMesh,
  subscribeNativeBleEvents,
  type NativeBlePeer,
  type NativeBridgeRuntime,
} from './engine/nativeBleBridge';
import { webBleClient, type WebBleConnectedNode } from './engine/webBleClient';
import { acousticModem, type AcousticBand } from './engine/acousticModem';
import { offlineWebRtc, type WifiP2pPeer } from './engine/offlineWebRtc';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import type {
  ActiveTransmission,
  ChatMessage,
  DevicePlatform,
  EncryptedPayload,
  GeoCoords,
  LanguageCode,
  LogEventType,
  MeshPacket,
  NodeIdentity,
  PacketLogEntry,
  PacketPriority,
  PublicPayload,
  RelayState,
  TabId,
  VirtualNode,
} from './types/mesh';
import { BroadcastView } from './components/BroadcastView';
import { DirectMessagesView } from './components/DirectMessagesView';
import { SosBeaconView } from './components/SosBeaconView';
import { NetworkSimulatorView } from './components/NetworkSimulatorView';
import { PacketLogView } from './components/PacketLogView';
import { IdentityModal } from './components/IdentityModal';
import { DonateStarsModal } from './components/DonateStarsModal';
import { PlatformGateModal } from './components/PlatformGateModal';
import { NativeBuildModal } from './components/NativeBuildModal';
import { IFieldChatModal } import { MeshHubModal } from './components/MeshHubModal'; from './components/IFieldChatModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import {
  OfflineCoachmarks,
  OfflineSmartAdvisorModal,
  type AutoTuneResult,
} from './components/OfflineSmartAdvisor';
import {
  LANGUAGES,
  LANG_LS_KEY,
  detectInitialLanguage,
  getTranslations,
} from './i18n/translations';

const PLATFORM_LS_KEY = 'meshchat_platform_v1';
const REAL_PEERS_LS_KEY = 'meshchat_real_peers_v1';
const VERIFIED_PEERS_LS_KEY = 'meshchat_verified_peers_v1';
const MESSAGES_LS_KEY = 'meshchat_messages_v1';
const SF_STORE_LS_KEY = 'meshchat_sf_store_v1';

interface StoredRealPeer {
  id: string;
  name: string;
  ecdhPubB64: string;
  ecdsaPubB64: string;
  fingerprint: string;
  transportSource: 'ble' | 'wifi' | 'kv';
  lastSeenAt: number;
  verifiedPeer?: boolean;
}

function loadVerifiedPeersMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(VERIFIED_PEERS_LS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, string>;
  } catch {
    return {};
  }
}

function saveVerifiedPeersMap(map: Record<string, string>): void {
  try {
    localStorage.setItem(VERIFIED_PEERS_LS_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

function loadStoredRealPeers(): StoredRealPeer[] {
  try {
    const raw = localStorage.getItem(REAL_PEERS_LS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is StoredRealPeer =>
        Boolean(p) &&
        typeof p.id === 'string' &&
        typeof p.name === 'string' &&
        typeof p.ecdhPubB64 === 'string' &&
        typeof p.ecdsaPubB64 === 'string' &&
        typeof p.fingerprint === 'string'
    );
  } catch {
    return [];
  }
}

function saveStoredRealPeers(peers: StoredRealPeer[]): void {
  try {
    localStorage.setItem(REAL_PEERS_LS_KEY, JSON.stringify(peers.slice(0, 64)));
  } catch {
    // ignore quota errors
  }
}

function loadPersistedMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(MESSAGES_LS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (m): m is ChatMessage =>
          Boolean(m) &&
          typeof m.id === 'string' &&
          typeof m.packetId === 'string' &&
          typeof m.text === 'string' &&
          typeof m.timestamp === 'number'
      )
      .slice(-150);
  } catch {
    return [];
  }
}

function savePersistedMessages(msgs: ChatMessage[]): void {
  try {
    localStorage.setItem(MESSAGES_LS_KEY, JSON.stringify(msgs.slice(-150)));
  } catch {
    // ignore quota errors
  }
}

function loadPersistedSfStore(): MeshPacket[] {
  try {
    const raw = localStorage.getItem(SF_STORE_LS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const cutoff = Date.now() - 14 * 86_400_000;
    return parsed
      .filter(
        (p): p is MeshPacket =>
          Boolean(p) &&
          typeof p.id === 'string' &&
          typeof p.timestamp === 'number' &&
          p.timestamp >= cutoff
      )
      .slice(-80);
  } catch {
    return [];
  }
}

function savePersistedSfStore(store: MeshPacket[]): void {
  try {
    localStorage.setItem(SF_STORE_LS_KEY, JSON.stringify(store.slice(-80)));
  } catch {
    // ignore quota errors
  }
}

function realPeerPosition(index: number): { x: number; y: number } {
  const col = index % 2;
  const row = Math.floor(index / 2) % 4;
  return {
    x: Math.min(CANVAS_WIDTH - 90, 265 + col * 140),
    y: Math.min(CANVAS_HEIGHT - 70, 95 + row * 115),
  };
}

function buildRemoteNodeIdentity(params: {
  nodeId: string;
  ecdhPubB64: string;
  ecdsaPubB64: string;
  fingerprint: string;
  lastSeenAt?: number;
}): NodeIdentity {
  return {
    nodeId: params.nodeId,
    ecdhPubB64: params.ecdhPubB64,
    ecdsaPubB64: params.ecdsaPubB64,
    fingerprint: params.fingerprint,
    ecdhKeyPair: {} as CryptoKeyPair,
    ecdsaKeyPair: {} as CryptoKeyPair,
    createdAt: params.lastSeenAt || Date.now(),
  };
}

function detectDevicePlatform(): DevicePlatform {
  if (typeof navigator === 'undefined') return 'ios';
  return /android/i.test(navigator.userAgent) ? 'android' : 'ios';
}

const HOP_DELAY_MS = 220;

const PEER_BROADCAST_SAMPLES = [
  'Проверка связи по 2-му ретранслятору. Слышу чисто.',
  'Уровень заряда 74%, перехожу к северному перевалу.',
  'Канал чист, пакеты без потерь доходят за 2 хопа.',
  'Наблюдаю стабильный сигнал с Bridge-05, шлюз активен.',
];

const PEER_DM_REPLIES = [
  'Принял зашифрованное сообщение, ключ проверен.',
  'Подтверждаю получение по mesh-цепочке.',
  'Связь устойчива, перехожу в режим экономии батареи.',
  'Координаты и статус приняты, остаюсь на связи.',
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('broadcast');
  const [identity, setIdentity] = useState<NodeIdentity | null>(null);
  const [storageBackend, setStorageBackend] = useState<string>('IndexedDB + localStorage');
  const [nodes, setNodes] = useState<VirtualNode[]>([]);
  const [radioRadius, setRadioRadius] = useState<number>(270);
  const [moving, setMoving] = useState<boolean>(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [logs, setLogs] = useState<PacketLogEntry[]>([]);
  const [activeTransmissions, setActiveTransmissions] = useState<ActiveTransmission[]>([]);
  const [selectedPeerId, setSelectedPeerId] = useState<string>('');
  const [identityModalOpen, setIdentityModalOpen] = useState<boolean>(false);
  const [donateModalOpen, setDonateModalOpen] = useState<boolean>(false);
  const [smartModalOpen, setSmartModalOpen] = useState<boolean>(false);
  const [nativeBuildModalOpen, setNativeBuildModalOpen] = useState<boolean>(false);
  const [ifieldModalOpen, setIfieldModalOpen] = useState<boolean>(false); const [meshHubOpen, setMeshHubOpen] = useState<boolean>(false);
  const [tgTopSlot, setTgTopSlot] = useState<boolean>(false);
  const [tourOpen, setTourOpen] = useState<boolean>(false);
  const [nativeRuntime, setNativeRuntime] = useState<NativeBridgeRuntime>(() =>
    getNativeBridgeRuntime()
  );
  const [nativeBlePeers, setNativeBlePeers] = useState<NativeBlePeer[]>([]);
  const [nativeBleStatus, setNativeBleStatus] = useState<{
    active: boolean;
    advertising: boolean;
    scanning: boolean;
  }>({ active: false, advertising: false, scanning: false });
  const [nodesSubView, setNodesSubView] = useState<'topology' | 'scanner' | 'transports'>('topology');
  const [webBleNodes, setWebBleNodes] = useState<WebBleConnectedNode[]>([]);
  const [wifiPeers, setWifiPeers] = useState<WifiP2pPeer[]>([]);
  const [acousticListening, setAcousticListening] = useState<boolean>(false);
  const [acousticBand, setAcousticBand] = useState<AcousticBand>('audible');
  const [acousticMicLevel, setAcousticMicLevel] = useState<number>(0);
  const [acousticRxProgress, setAcousticRxProgress] = useState<{ received: number; total: number }>({
    received: 0,
    total: 0,
  });
  const [acousticTxProgress, setAcousticTxProgress] = useState<number | null>(null);
  const [autoBroadcastAudio, setAutoBroadcastAudio] = useState<boolean>(false);
  const [defaultTtl, setDefaultTtl] = useState<number>(5);
  const [lang, setLang] = useState<LanguageCode>(() => detectInitialLanguage());
  const [detectedPlatform] = useState<DevicePlatform>(() => detectDevicePlatform());
  const [platform, setPlatform] = useState<DevicePlatform>(() => {
    try {
      const saved = localStorage.getItem(PLATFORM_LS_KEY);
      if (saved === 'ios' || saved === 'android') return saved;
    } catch {
      // ignore
    }
    return detectDevicePlatform();
  });
  const [platformGateOpen, setPlatformGateOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(PLATFORM_LS_KEY);
      return saved !== 'ios' && saved !== 'android';
    } catch {
      return true;
    }
  });
  const [relayState, setRelayState] = useState<RelayState>({
    endpoint: 'https://meshchat.qx420.workers.dev',
    mode: 'cloudflare-kv',
    lastSyncAt: null,
    storedCount: 0,
    syncing: false,
    lastError: null,
  });

  const browserOnline = useOnlineStatus();

  // Refs for async multi-hop callbacks
  const nodesRef = useRef<VirtualNode[]>([]);
  const nativeBlePeersRef = useRef<NativeBlePeer[]>([]);
  const autoBroadcastAudioRef = useRef<boolean>(false);
  const acousticBandRef = useRef<AcousticBand>('audible');
  const radioRadiusRef = useRef<number>(270);
  const relayMockRef = useRef<LocalKvRelayMock>(new LocalKvRelayMock());
  const relayEndpointRef = useRef<string>('https://meshchat.qx420.workers.dev');
  const uiDeliveredIdsRef = useRef<Set<string>>(new Set());
  const autoReplyTargetsRef = useRef<Set<string>>(new Set());
  const recentAcousticRef = useRef<Map<string, number>>(new Map());
  const hydratedRef = useRef<boolean>(false);

  useEffect(() => {
    autoBroadcastAudioRef.current = autoBroadcastAudio;
  }, [autoBroadcastAudio]);

  useEffect(() => {
    acousticBandRef.current = acousticBand;
  }, [acousticBand]);

  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);

  useEffect(() => {
    radioRadiusRef.current = radioRadius;
  }, [radioRadius]);

  useEffect(() => {
    relayEndpointRef.current = relayState.endpoint;
  }, [relayState.endpoint]);

  const appendLog = useCallback(
    (params: {
      packet: MeshPacket;
      event: LogEventType;
      node: VirtualNode;
      fromNode?: VirtualNode;
      detail: string;
    }) => {
      const entry: PacketLogEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        packetId: params.packet.id,
        timestamp: Date.now(),
        event: params.event,
        nodeId: params.node.id,
        nodeName: params.node.name,
        fromNodeId: params.fromNode?.id,
        fromNodeName: params.fromNode?.name,
        ttl: params.packet.ttl,
        initialTtl: params.packet.initialTtl,
        priority: params.packet.priority,
        detail: params.detail,
        packet: params.packet,
      };
      setLogs((prev) => [entry, ...prev].slice(0, 300));
    },
    []
  );

  const spawnTransmissionBeam = useCallback(
    (from: VirtualNode, to: VirtualNode, priority: PacketPriority) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const tx: ActiveTransmission = {
        id,
        fromX: from.x,
        fromY: from.y,
        toX: to.x,
        toY: to.y,
        priority,
        startedAt: performance.now(),
        durationMs: HOP_DELAY_MS + 140,
      };
      setActiveTransmissions((prev) => [...prev.slice(-40), tx]);
      setTimeout(() => {
        setActiveTransmissions((prev) => prev.filter((item) => item.id !== id));
      }, HOP_DELAY_MS + 220);
    },
    []
  );

  const markPacketDelivery = useCallback(
    (packetId: string, status: 'queued' | 'sent' | 'delivered') => {
      setMessages((prev) =>
        prev.map((m) => {
          if (m.packetId !== packetId) return m;
          const rank = { queued: 0, sent: 1, delivered: 2 };
          const cur = m.deliveryStatus || (m.buffered ? 'queued' : 'sent');
          const next = rank[status] >= rank[cur] ? status : cur;
          return {
            ...m,
            buffered: next === 'queued',
            deliveryStatus: next,
          };
        })
      );
    },
    []
  );

  const deliverToLocalUi = useCallback(
    (params: {
      packet: MeshPacket;
      text: string;
      coords?: GeoCoords;
      sosStatus?: string;
      senderName: string;
      recipientId?: string;
      recipientName?: string;
      verifiedSig: boolean;
      encrypted: boolean;
      rawCiphertext?: EncryptedPayload;
      isLocal: boolean;
      viaRelay?: boolean;
      viaBle?: boolean;
      viaAudio?: boolean;
      viaWifiP2p?: boolean;
      buffered?: boolean;
      deliveryStatus?: 'queued' | 'sent' | 'delivered';
    }) => {
      const uiKey = `${params.packet.id}:${params.isLocal ? 'out' : 'in'}`;
      if (uiDeliveredIdsRef.current.has(uiKey)) {
        setMessages((prev) =>
          prev.map((m) =>
            m.packetId === params.packet.id && !params.buffered
              ? { ...m, buffered: false, deliveryStatus: params.deliveryStatus || 'delivered' }
              : m
          )
        );
        return;
      }
      uiDeliveredIdsRef.current.add(uiKey);

      const hops = Math.max(0, params.packet.initialTtl - params.packet.ttl);
      const msg: ChatMessage = {
        id: uiKey,
        packetId: params.packet.id,
        senderId: params.packet.senderId,
        senderName: params.senderName,
        senderPubKey: params.packet.senderPubKey,
        targetPubKey: params.packet.targetPubKey,
        recipientId: params.recipientId,
        recipientName: params.recipientName,
        priority: params.packet.priority,
        text: params.text,
        coords: params.coords,
        sosStatus: params.sosStatus,
        timestamp: params.packet.timestamp,
        hops,
        ttlRemaining: params.packet.ttl,
        verifiedSig: params.verifiedSig,
        encrypted: params.encrypted,
        rawCiphertext: params.rawCiphertext,
        isLocal: params.isLocal,
        viaRelay: params.viaRelay,
        viaBle: params.viaBle,
        viaAudio: params.viaAudio,
        viaWifiP2p: params.viaWifiP2p,
        buffered: params.buffered,
        deliveryStatus:
          params.deliveryStatus ||
          (params.buffered ? 'queued' : params.isLocal ? 'sent' : 'delivered'),
      };

      setMessages((prev) => [...prev, msg]);
    },
    []
  );

  const updateNodeById = useCallback(
    (nodeId: string, updater: (node: VirtualNode) => VirtualNode) => {
      setNodes((prev) => {
        const next = prev.map((n) => (n.id === nodeId ? updater(n) : n));
        nodesRef.current = next;
        return next;
      });
    },
    []
  );

  const upsertRealPeer = useCallback(
    async (params: {
      nodeId: string;
      name?: string;
      ecdhPubB64: string;
      ecdsaPubB64: string;
      fingerprint?: string;
      transportSource: 'ble' | 'wifi' | 'kv';
      verifiedPeer?: boolean;
    }): Promise<VirtualNode | null> => {
      const local = nodesRef.current.find((n) => n.isLocal);
      if (local && params.nodeId.toLowerCase() === local.id.toLowerCase()) {
        return null;
      }
      if (!params.ecdhPubB64 || !params.ecdsaPubB64) return null;

      let computed: { nodeId: string; fingerprint: string };
      try {
        computed = await computeIdentityMetadata(params.ecdhPubB64, params.ecdsaPubB64);
      } catch {
        return null;
      }
      if (params.nodeId.toLowerCase() !== computed.nodeId) {
        return null;
      }

      const verifiedMap = loadVerifiedPeersMap();
      const verifiedMatch = verifiedMap[computed.nodeId] === params.ecdhPubB64;
      if (params.verifiedPeer) {
        verifiedMap[computed.nodeId] = params.ecdhPubB64;
        saveVerifiedPeersMap(verifiedMap);
      }

      const cleanName = sanitizeMeshText(params.name || '', 32).trim();
      const tag =
        params.transportSource === 'wifi'
          ? 'Wi-Fi'
          : params.transportSource === 'kv'
          ? 'KV'
          : 'BLE';
      const now = Date.now();
      let resultNode: VirtualNode | null = null;

      setNodes((prev) => {
        const existingIdx = prev.findIndex((n) => n.id === computed.nodeId);
        if (existingIdx >= 0) {
          const existing = prev[existingIdx];
          const updated: VirtualNode = {
            ...existing,
            name:
              cleanName && (!existing.name || existing.name.startsWith('Узел ') || /^(BLE|Wi-Fi|KV)\s·/.test(existing.name))
                ? cleanName
                : existing.name || `${tag} · ${computed.nodeId}`,
            online: true,
            isRealPeer: true,
            transportSource: params.transportSource,
            lastSeenAt: now,
            verifiedPeer: Boolean(params.verifiedPeer || existing.verifiedPeer || verifiedMatch),
            identity: buildRemoteNodeIdentity({
              nodeId: computed.nodeId,
              ecdhPubB64: params.ecdhPubB64,
              ecdsaPubB64: params.ecdsaPubB64,
              fingerprint: params.fingerprint || computed.fingerprint,
              lastSeenAt: now,
            }),
          };
          resultNode = updated;
          const next = prev.map((n, i) => (i === existingIdx ? updated : n));
          nodesRef.current = next;
          return next;
        }

        const realCount = prev.filter((n) => n.isRealPeer).length;
        const pos = realPeerPosition(realCount);
        const created: VirtualNode = {
          id: computed.nodeId,
          name: cleanName || `${tag} · ${computed.nodeId}`,
          x: pos.x,
          y: pos.y,
          vx: 0,
          vy: 0,
          online: true,
          isGateway: false,
          isLocal: false,
          isRealPeer: true,
          transportSource: params.transportSource,
          lastSeenAt: now,
          identity: buildRemoteNodeIdentity({
            nodeId: computed.nodeId,
            ecdhPubB64: params.ecdhPubB64,
            ecdsaPubB64: params.ecdsaPubB64,
            fingerprint: params.fingerprint || computed.fingerprint,
            lastSeenAt: now,
          }),
          seen: [],
          store: [],
          verifiedPeer: Boolean(params.verifiedPeer || verifiedMatch),
        };
        resultNode = created;
        const next = [prev[0], created, ...prev.slice(1)];
        nodesRef.current = next;
        return next;
      });

      return resultNode;
    },
    []
  );

  const upsertRealPeerFromPacket = useCallback(
    async (packet: MeshPacket, source: 'ble' | 'wifi' | 'kv') => {
      const local = nodesRef.current.find((n) => n.isLocal);
      if (local && packet.senderId === local.id) return;
      const existingSim = nodesRef.current.find(
        (n) => n.id === packet.senderId && !n.isRealPeer && !n.isLocal
      );
      if (existingSim) return;

      const pub =
        packet.targetPubKey === 'broadcast' ? (packet.payload as PublicPayload) : undefined;
      await upsertRealPeer({
        nodeId: packet.senderId,
        name: pub?.senderName,
        ecdhPubB64: packet.senderPubKey,
        ecdsaPubB64: packet.senderSignKey,
        transportSource: source,
      });
    },
    [upsertRealPeer]
  );

  // Forward declaration via ref for mutually recursive receivePacket <-> originatePacket
  const receivePacketRef = useRef<
    (targetNodeId: string, packet: MeshPacket, fromNodeId?: string, viaRelay?: boolean) => Promise<void>
  >(async () => {});

  const originatePacket = useCallback(
    async (originNodeId: string, packet: MeshPacket) => {
      const originNode = nodesRef.current.find((n) => n.id === originNodeId);
      if (!originNode) return;

      // Mark seen on origin
      updateNodeById(originNode.id, (n) => ({
        ...n,
        seen: rememberPacket(n.seen, packet.id),
      }));

      appendLog({
        packet,
        event: 'ORIGINATED',
        node: originNode,
        detail:
          packet.targetPubKey === 'broadcast'
            ? `Широковещательный пакет (${packet.priority})`
            : `Зашифрованный DM для ${packet.targetPubKey.slice(0, 10)}...`,
      });

      const neighbors = getNeighbors(originNode, nodesRef.current, radioRadiusRef.current);
      const nativeBleReady = originNode.isLocal && isNativeBleAvailable();
      const webBleReady = originNode.isLocal && webBleClient.getConnectedNodes().length > 0;
      const wifiP2pReady =
        originNode.isLocal && offlineWebRtc.getPeers().some((p) => p.state === 'open');
      const hasExternalTransport = nativeBleReady || webBleReady || wifiP2pReady;

      if (originNode.online && nativeBleReady) {
        const sentOverBle = broadcastNativeBlePacket(packet);
        if (sentOverBle) {
          markPacketDelivery(packet.id, 'sent');
          appendLog({
            packet,
            event: 'RELAYED',
            node: originNode,
            detail: 'Отправлено по физическому Bluetooth LE (телефон-телефон)',
          });
        }
      }

      if (originNode.online && webBleReady) {
        const gattCount = await webBleClient.sendPacket(packet);
        if (gattCount > 0) {
          markPacketDelivery(packet.id, 'sent');
          appendLog({
            packet,
            event: 'RELAYED',
            node: originNode,
            detail: `Отправлено через Bluefy/Web BLE GATT (${gattCount} узел)`,
          });
        }
      }

      if (originNode.online && wifiP2pReady) {
        const rtcCount = offlineWebRtc.broadcastPacket(packet);
        if (rtcCount > 0) {
          markPacketDelivery(packet.id, 'sent');
          appendLog({
            packet,
            event: 'RELAYED',
            node: originNode,
            detail: `Отправлено по локальному Wi-Fi P2P (${rtcCount} пир.)`,
          });
        }
      }

      if (
        originNode.isLocal &&
        originNode.online &&
        autoBroadcastAudioRef.current &&
        packet.targetPubKey === 'broadcast'
      ) {
        const pub = packet.payload as PublicPayload;
        void acousticModem
          .transmit(
            {
              priority: packet.priority === 'sos' ? 'sos' : 'public',
              senderId: originNode.id,
              ttl: packet.ttl,
              text: pub.text,
              band: acousticBandRef.current,
            },
            (pct) => setAcousticTxProgress(pct >= 100 ? null : pct)
          )
          .catch(() => setAcousticTxProgress(null));
      }

      if (!originNode.online || (neighbors.length === 0 && !hasExternalTransport)) {
        updateNodeById(originNode.id, (n) => ({
          ...n,
          store: n.store.some((p) => p.id === packet.id) ? n.store : [...n.store, packet],
        }));
        appendLog({
          packet,
          event: 'BUFFERED_SF',
          node: originNode,
          detail: !originNode.online
            ? 'Узел офлайн — пакет сохранён в Store-and-Forward'
            : 'Нет соседей в радиусе — пакет сохранён в Store-and-Forward',
        });
      } else {
        for (const neighbor of neighbors) {
          spawnTransmissionBeam(originNode, neighbor, packet.priority);
          const hopPacket: MeshPacket = { ...packet, ttl: packet.ttl - 1 };
          setTimeout(() => {
            void receivePacketRef.current(neighbor.id, hopPacket, originNode.id, false);
          }, HOP_DELAY_MS);
        }
      }

      // If origin is an online Gateway, also push to relay KV
      if (originNode.online && originNode.isGateway) {
        const res = await pushPacketsToRelay(
          relayEndpointRef.current,
          [packet],
          relayMockRef.current
        );
        if (res.ok) {
          markPacketDelivery(packet.id, 'delivered');
          setRelayState((prev) => ({
            ...prev,
            storedCount: res.total ?? prev.storedCount + res.stored,
            lastSyncAt: Date.now(),
            lastError: null,
          }));
          appendLog({
            packet,
            event: 'RELAY_PUSH',
            node: originNode,
            detail: `Шлюз отправил пакет в ${res.mode === 'cloudflare-kv' ? 'Cloudflare KV' : 'KV-мок'}`,
          });
        }
      }
    },
    [appendLog, markPacketDelivery, spawnTransmissionBeam, updateNodeById]
  );
    const receivePacket = useCallback(
    async (targetNodeId: string, packet: MeshPacket, fromNodeId?: string, viaRelay = false) => {
      const currentNodes = nodesRef.current;
      const targetNode = currentNodes.find((n) => n.id === targetNodeId);
      const fromNode = fromNodeId ? currentNodes.find((n) => n.id === fromNodeId) : undefined;

      if (!targetNode || !targetNode.online) return;

      // 1. Deduplication check
      if (targetNode.seen.includes(packet.id)) {
        appendLog({
          packet,
          event: 'DROPPED_DUP',
          node: targetNode,
          fromNode,
          detail: 'Дубликат ID — отброшен для защиты от петель',
        });
        return;
      }

      // 2. Cryptographic signature verification
      const sigValid = await verifyPacketSignature(packet);
      if (!sigValid) {
        appendLog({
          packet,
          event: 'DROPPED_BAD_SIG',
          node: targetNode,
          fromNode,
          detail: 'Подпись ECDSA не прошла проверку',
        });
        return;
      }

      // Mark packet ID as seen
      updateNodeById(targetNode.id, (n) => ({
        ...n,
        seen: rememberPacket(n.seen, packet.id),
      }));

      if (viaRelay && targetNode.isLocal) {
        await upsertRealPeerFromPacket(packet, 'kv');
      }

      const latestNodes = nodesRef.current;
      const senderNode = latestNodes.find((n) => n.id === packet.senderId);
      const senderName = senderNode ? senderNode.name : `Узел ${packet.senderId}`;

      // 3. Routing & Delivery
      if (packet.targetPubKey === 'broadcast') {
        const pubPayload = packet.payload as PublicPayload;
        const isKeyAnnounce = pubPayload.kind === 'key-announce';
        appendLog({
          packet,
          event: 'DELIVERED',
          node: targetNode,
          fromNode,
          detail: isKeyAnnounce
            ? 'Обмен публичным ключом для E2E'
            : viaRelay
            ? 'Получен через KV-ретранслятор'
            : 'Принят в общий буфер узла',
        });

        if (targetNode.isLocal && !isKeyAnnounce) {
          deliverToLocalUi({
            packet,
            text: sanitizeMeshText(pubPayload.text, 2000),
            coords: pubPayload.coords,
            sosStatus: pubPayload.sosStatus ? sanitizeMeshText(pubPayload.sosStatus, 120) : undefined,
            senderName,
            verifiedSig: sigValid,
            encrypted: false,
            isLocal: false,
            viaRelay,
          });
        } else if (!isKeyAnnounce) {
          markPacketDelivery(packet.id, 'delivered');
        }

        // If node is Gateway, mirror to KV relay
        if (targetNode.isGateway && !viaRelay) {
          const pushRes = await pushPacketsToRelay(
            relayEndpointRef.current,
            [packet],
            relayMockRef.current
          );
          if (pushRes.ok && pushRes.stored > 0) {
            markPacketDelivery(packet.id, 'delivered');
            setRelayState((prev) => ({
              ...prev,
              storedCount: pushRes.total ?? prev.storedCount + pushRes.stored,
              lastSyncAt: Date.now(),
            }));
            appendLog({
              packet,
              event: 'RELAY_PUSH',
              node: targetNode,
              detail: 'Шлюз ретранслировал пакет в KV',
            });
          }
        }

        // Flood onward if TTL > 0
        if (packet.ttl > 0) {
          const neighbors = getNeighbors(targetNode, nodesRef.current, radioRadiusRef.current).filter(
            (n) => n.id !== fromNodeId
          );
          if (neighbors.length > 0) {
            appendLog({
              packet,
              event: 'RELAYED',
              node: targetNode,
              fromNode,
              detail: `Переслан ${neighbors.length} сос. (ост. TTL: ${packet.ttl - 1})`,
            });
            for (const neighbor of neighbors) {
              spawnTransmissionBeam(targetNode, neighbor, packet.priority);
              const nextPacket: MeshPacket = { ...packet, ttl: packet.ttl - 1 };
              setTimeout(() => {
                void receivePacketRef.current(neighbor.id, nextPacket, targetNode.id, false);
              }, HOP_DELAY_MS);
            }
          }
        } else {
          appendLog({
            packet,
            event: 'DROPPED_TTL',
            node: targetNode,
            fromNode,
            detail: 'TTL исчерпан (0) — дальнейшая ретрансляция остановлена',
          });
        }
        return;
      }

      // Direct Message (DM) — never run local decryption on real remote peer entries
      if (!targetNode.isRealPeer && packet.targetPubKey === targetNode.identity.ecdhPubB64) {
        const encPayload = packet.payload as EncryptedPayload;
        try {
          const plaintext = await decryptDM(
            targetNode.identity.ecdhKeyPair.privateKey,
            packet.senderPubKey,
            encPayload
          );
          appendLog({
            packet,
            event: 'DELIVERED',
            node: targetNode,
            fromNode,
            detail: 'DM расшифрован (ECDH + AES-GCM), флуд остановлен на получателе',
          });
          markPacketDelivery(packet.id, 'delivered');

          if (targetNode.isLocal) {
            deliverToLocalUi({
              packet,
              text: plaintext,
              senderName,
              recipientId: targetNode.id,
              recipientName: targetNode.name,
              verifiedSig: sigValid,
              encrypted: true,
              rawCiphertext: encPayload,
              isLocal: false,
              viaRelay,
            });
          } else if (autoReplyTargetsRef.current.has(packet.id) && senderNode) {
            autoReplyTargetsRef.current.delete(packet.id);
            setTimeout(async () => {
              const latestTarget = nodesRef.current.find((n) => n.id === targetNode.id);
              const latestSender = nodesRef.current.find((n) => n.id === senderNode.id);
              if (!latestTarget || !latestSender || !latestTarget.online) return;
              const replyText =
                PEER_DM_REPLIES[Math.floor(Math.random() * PEER_DM_REPLIES.length)];
              const replyCipher = await encryptDM(
                latestTarget.identity.ecdhKeyPair.privateKey,
                latestSender.identity.ecdhPubB64,
                replyText
              );
              const replyPacket = await createSignedPacket({
                sender: latestTarget.identity,
                targetPubKey: latestSender.identity.ecdhPubB64,
                priority: 'dm',
                ttl: 5,
                payload: replyCipher,
              });
              await originatePacket(latestTarget.id, replyPacket);
            }, 420);
          }
        } catch {
          appendLog({
            packet,
            event: 'DROPPED_BAD_SIG',
            node: targetNode,
            fromNode,
            detail: 'Ошибка расшифровки AES-GCM',
          });
        }
        return;
      }

      // DM addressed to another node: cache in Store-and-Forward & relay if TTL > 0
      updateNodeById(targetNode.id, (n) => ({
        ...n,
        store: n.store.some((p) => p.id === packet.id) ? n.store : [...n.store, packet],
      }));

      if (packet.ttl > 0) {
        const neighbors = getNeighbors(targetNode, nodesRef.current, radioRadiusRef.current).filter(
          (n) => n.id !== fromNodeId
        );
        if (neighbors.length > 0) {
          appendLog({
            packet,
            event: 'RELAYED',
            node: targetNode,
            fromNode,
            detail: `Транзит DM к ${neighbors.length} сос. (ост. TTL: ${packet.ttl - 1})`,
          });
          for (const neighbor of neighbors) {
            spawnTransmissionBeam(targetNode, neighbor, 'dm');
            const nextPacket: MeshPacket = { ...packet, ttl: packet.ttl - 1 };
            setTimeout(() => {
              void receivePacketRef.current(neighbor.id, nextPacket, targetNode.id, false);
            }, HOP_DELAY_MS);
          }
        }
      } else {
        appendLog({
          packet,
          event: 'DROPPED_TTL',
          node: targetNode,
          fromNode,
          detail: 'TTL DM исчерпан — удержан в S&F',
        });
      }
    },
    [
      appendLog,
      deliverToLocalUi,
      markPacketDelivery,
      originatePacket,
      spawnTransmissionBeam,
      updateNodeById,
      upsertRealPeerFromPacket,
    ]
  );

  useEffect(() => {
    receivePacketRef.current = receivePacket;
  }, [receivePacket]);

  // Flush Store-and-Forward buffer for a given node (or all online nodes)
  const flushStoreForNode = useCallback(
    async (nodeId: string) => {
      const node = nodesRef.current.find((n) => n.id === nodeId);
      if (!node || !node.online || node.store.length === 0) return;

      const neighbors = getNeighbors(node, nodesRef.current, radioRadiusRef.current);
      const nativeBleReady = node.isLocal && isNativeBleAvailable();
      const webBleReady = node.isLocal && webBleClient.getConnectedNodes().length > 0;
      const wifiP2pReady =
        node.isLocal && offlineWebRtc.getPeers().some((p) => p.state === 'open');
      const hasExternal = nativeBleReady || webBleReady || wifiP2pReady;
      if (neighbors.length === 0 && !hasExternal) return;

      const remaining: MeshPacket[] = [];
      for (const pkt of node.store) {
        const unseenNeighbors = neighbors.filter((nb) => !nb.seen.includes(pkt.id));
        if ((unseenNeighbors.length === 0 && !hasExternal) || pkt.ttl <= 0) {
          if (pkt.targetPubKey !== 'broadcast') {
            remaining.push(pkt);
          }
          continue;
        }

        appendLog({
          packet: pkt,
          event: 'FLUSHED_SF',
          node,
          detail: `Доставка из S&F кэша (${unseenNeighbors.length} сос.${hasExternal ? ' + офлайн-канал' : ''})`,
        });

        if (node.isLocal) {
          markPacketDelivery(pkt.id, 'sent');
          if (nativeBleReady) broadcastNativeBlePacket(pkt);
          if (webBleReady) void webBleClient.sendPacket(pkt);
          if (wifiP2pReady) offlineWebRtc.broadcastPacket(pkt);
        }

        for (const neighbor of unseenNeighbors) {
          spawnTransmissionBeam(node, neighbor, pkt.priority);
          const hopPacket: MeshPacket = {
            ...pkt,
            ttl: Math.max(0, pkt.ttl - 1),
          };
          setTimeout(() => {
            void receivePacketRef.current(neighbor.id, hopPacket, node.id, false);
          }, HOP_DELAY_MS);
        }
      }

      updateNodeById(node.id, (n) => ({ ...n, store: remaining }));
    },
    [appendLog, markPacketDelivery, spawnTransmissionBeam, updateNodeById]
  );

  const flushAllStores = useCallback(async () => {
    for (const n of nodesRef.current) {
      if (n.online && n.store.length > 0) {
        await flushStoreForNode(n.id);
      }
    }
  }, [flushStoreForNode]);

  // Telegram Mini App fullscreen + iOS safe-area insets (never overlap clock/signal bar)
  useEffect(() => {
    const tg = (
      window as unknown as {
        Telegram?: {
          WebApp?: {
            ready?: () => void;
            expand?: () => void;
            requestFullscreen?: () => void;
            setHeaderColor?: (color: string) => void;
            setBackgroundColor?: (color: string) => void;
            safeAreaInset?: { top?: number; bottom?: number };
            contentSafeAreaInset?: { top?: number; bottom?: number };
            onEvent?: (event: string, cb: () => void) => void;
            offEvent?: (event: string, cb: () => void) => void;
          };
        };
      }
    ).Telegram?.WebApp;

    if (!tg) return;

    const applySafeArea = () => {
      const deviceTop = tg.safeAreaInset?.top || 0;
      const contentTop = tg.contentSafeAreaInset?.top || 0;
      const top = deviceTop + contentTop;
      const bottom = (tg.safeAreaInset?.bottom || 0) + (tg.contentSafeAreaInset?.bottom || 0);
      document.documentElement.style.setProperty('--tg-device-top', `${deviceTop}px`);
      document.documentElement.style.setProperty('--tg-content-top', `${contentTop}px`);
      document.documentElement.style.setProperty('--tg-safe-top', `${top}px`);
      document.documentElement.style.setProperty('--tg-safe-bottom', `${bottom}px`);
      setTgTopSlot(contentTop >= 24);
    };

    tg.ready?.();
    tg.expand?.();
    tg.setHeaderColor?.('#0E131A');
    tg.setBackgroundColor?.('#0B0F14');
    try {
      tg.requestFullscreen?.();
    } catch {
      // ignore if unsupported in older Telegram client
    }
    applySafeArea();
    tg.onEvent?.('safeAreaChanged', applySafeArea);
    tg.onEvent?.('contentSafeAreaChanged', applySafeArea);

    return () => {
      tg.offEvent?.('safeAreaChanged', applySafeArea);
      tg.offEvent?.('contentSafeAreaChanged', applySafeArea);
    };
  }, []);

  // Initialize Web Crypto identity, hydrate persisted state & virtual mesh on mount
  useEffect(() => {
    let active = true;
    (async () => {
      const { identity: localId, storageBackend: backend } = await loadOrCreateLocalIdentity();
      if (!active) return;
      setIdentity(localId);
      setStorageBackend(backend);

      const initialNodes = await createInitialMeshNodes(localId);
      if (!active) return;

      const persistedStore = loadPersistedSfStore();
      if (initialNodes[0] && persistedStore.length > 0) {
        initialNodes[0] = { ...initialNodes[0], store: persistedStore };
      }

      const verifiedMap = loadVerifiedPeersMap();
      const savedRealPeers = loadStoredRealPeers();
      const hydratedRealNodes: VirtualNode[] = savedRealPeers
        .filter((rp) => rp.id !== localId.nodeId)
        .map((rp, idx) => {
          const pos = realPeerPosition(idx);
          return {
            id: rp.id,
            name: sanitizeMeshText(rp.name, 32) || `Peer ${rp.id}`,
            x: pos.x,
            y: pos.y,
            vx: 0,
            vy: 0,
            online: true,
            isGateway: false,
            isLocal: false,
            isRealPeer: true,
            transportSource: rp.transportSource || 'ble',
            lastSeenAt: rp.lastSeenAt || Date.now(),
            identity: buildRemoteNodeIdentity({
              nodeId: rp.id,
              ecdhPubB64: rp.ecdhPubB64,
              ecdsaPubB64: rp.ecdsaPubB64,
              fingerprint: rp.fingerprint,
              lastSeenAt: rp.lastSeenAt,
            }),
            seen: [],
            store: [],
            verifiedPeer: Boolean(rp.verifiedPeer || verifiedMap[rp.id] === rp.ecdhPubB64),
          };
        });

      const mergedNodes =
        hydratedRealNodes.length > 0
          ? [initialNodes[0], ...hydratedRealNodes, ...initialNodes.slice(1)]
          : initialNodes;

      const persistedMsgs = loadPersistedMessages();
      if (persistedMsgs.length > 0) {
        for (const m of persistedMsgs) {
          uiDeliveredIdsRef.current.add(`${m.packetId}:${m.isLocal ? 'out' : 'in'}`);
        }
        setMessages(persistedMsgs);
      }

      nodesRef.current = mergedNodes;
      setNodes(mergedNodes);
      setSelectedPeerId(hydratedRealNodes[0]?.id || initialNodes[1]?.id || '');
      hydratedRef.current = true;

      setRelayState((prev) => ({
        ...prev,
        storedCount: relayMockRef.current.size(),
      }));
    })();

    return () => {
      active = false;
    };
  }, []);

  // Persist real peers, S&F queue, and messages for offline PWA reloads
  useEffect(() => {
    if (!hydratedRef.current) return;
    const local = nodes.find((n) => n.isLocal);
    if (local) {
      savePersistedSfStore(local.store);
    }
    const realPeersToSave: StoredRealPeer[] = nodes
      .filter((n) => n.isRealPeer)
      .map((n) => ({
        id: n.id,
        name: n.name,
        ecdhPubB64: n.identity.ecdhPubB64,
        ecdsaPubB64: n.identity.ecdsaPubB64,
        fingerprint: n.identity.fingerprint,
        transportSource: n.transportSource === 'wifi' || n.transportSource === 'kv' ? n.transportSource : 'ble',
        lastSeenAt: n.lastSeenAt || Date.now(),
        verifiedPeer: n.verifiedPeer,
      }));
    saveStoredRealPeers(realPeersToSave);
  }, [nodes]);

  useEffect(() => {
    if (!hydratedRef.current) return;
    savePersistedMessages(messages);
  }, [messages]);

  // Unified physical & P2P packet ingestion (Native BLE + Web BLE GATT + Wi-Fi WebRTC + Acoustic Modem)
  const ingestExternalPacket = useCallback(
    async (packet: MeshPacket, source: 'native-ble' | 'web-ble' | 'wifi') => {
      const local = nodesRef.current.find((n) => n.isLocal);
      if (!local || !local.online) return;
      if (local.seen.includes(packet.id)) return;

      const sigValid = await verifyPacketSignature(packet);
      if (!sigValid) {
        appendLog({
          packet,
          event: 'DROPPED_BAD_SIG',
          node: local,
          detail: `${source}: отклонён из-за неверной ECDSA подписи`,
        });
        return;
      }

      updateNodeById(local.id, (n) => ({
        ...n,
        seen: rememberPacket(n.seen, packet.id),
      }));

      await upsertRealPeerFromPacket(packet, source === 'wifi' ? 'wifi' : 'ble');

      const matchedNode = nodesRef.current.find((n) => n.id === packet.senderId);
      const sourceTag = source === 'wifi' ? 'Wi-Fi' : 'BLE';
      const senderName = matchedNode ? matchedNode.name : `${sourceTag} · ${packet.senderId}`;
      const viaBle = source === 'native-ble' || source === 'web-ble';
      const viaWifiP2p = source === 'wifi';

      if (packet.targetPubKey === 'broadcast') {
        const pubPayload = packet.payload as PublicPayload;
        const isKeyAnnounce = pubPayload.kind === 'key-announce';
        appendLog({
          packet,
          event: 'DELIVERED',
          node: local,
          detail: isKeyAnnounce
            ? `${sourceTag}: обмен публичным ключом для E2E`
            : source === 'wifi'
            ? 'Принят по локальному Wi-Fi P2P (без интернета)'
            : 'Принят по прямому Bluetooth LE (без интернета)',
        });
        if (!isKeyAnnounce) {
          deliverToLocalUi({
            packet,
            text: sanitizeMeshText(pubPayload.text, 2000),
            coords: pubPayload.coords,
            sosStatus: pubPayload.sosStatus ? sanitizeMeshText(pubPayload.sosStatus, 120) : undefined,
            senderName,
            verifiedSig: true,
            encrypted: false,
            isLocal: false,
            viaBle,
            viaWifiP2p,
          });
        }

        if (local.isGateway && navigator.onLine) {
          const pushRes = await pushPacketsToRelay(
            relayEndpointRef.current,
            [packet],
            relayMockRef.current
          );
          if (pushRes.ok && pushRes.stored > 0) {
            appendLog({
              packet,
              event: 'RELAY_PUSH',
              node: local,
              detail: 'Шлюз переслал офлайн-пакет в Cloudflare KV',
            });
          }
        }

        if (packet.ttl > 0) {
          const nextPacket: MeshPacket = { ...packet, ttl: packet.ttl - 1 };
          setTimeout(() => {
            if (isNativeBleAvailable()) broadcastNativeBlePacket(nextPacket);
            if (source !== 'web-ble' && webBleClient.getConnectedNodes().length > 0) {
              void webBleClient.sendPacket(nextPacket);
            }
            if (source !== 'wifi') offlineWebRtc.broadcastPacket(nextPacket);
          }, 90 + Math.floor(Math.random() * 80));
        }
        return;
      }

      if (packet.targetPubKey === local.identity.ecdhPubB64) {
        const encPayload = packet.payload as EncryptedPayload;
        try {
          const plaintext = await decryptDM(
            local.identity.ecdhKeyPair.privateKey,
            packet.senderPubKey,
            encPayload
          );
          appendLog({
            packet,
            event: 'DELIVERED',
            node: local,
            detail: `DM принят по ${sourceTag} и расшифрован (ECDH + AES-GCM)`,
          });
          deliverToLocalUi({
            packet,
            text: plaintext,
            senderName,
            recipientId: local.id,
            recipientName: local.name,
            verifiedSig: true,
            encrypted: true,
            rawCiphertext: encPayload,
            isLocal: false,
            viaBle,
            viaWifiP2p,
          });
        } catch {
          appendLog({
            packet,
            event: 'DROPPED_BAD_SIG',
            node: local,
            detail: `Ошибка расшифровки ${sourceTag} DM`,
          });
        }
        return;
      }

      // Transit encrypted DM for another peer across connected offline transports
      updateNodeById(local.id, (n) => ({
        ...n,
        store: n.store.some((p) => p.id === packet.id) ? n.store : [...n.store, packet],
      }));
      if (packet.ttl > 0) {
        const nextPacket: MeshPacket = { ...packet, ttl: packet.ttl - 1 };
        setTimeout(() => {
          if (isNativeBleAvailable()) broadcastNativeBlePacket(nextPacket);
          if (source !== 'web-ble' && webBleClient.getConnectedNodes().length > 0) {
            void webBleClient.sendPacket(nextPacket);
          }
          if (source !== 'wifi') offlineWebRtc.broadcastPacket(nextPacket);
        }, 90 + Math.floor(Math.random() * 80));
      }
    },
    [appendLog, deliverToLocalUi, updateNodeById, upsertRealPeerFromPacket]
  );

  // Subscribe to Native BLE, Web Bluetooth GATT Bridge, Offline WebRTC P2P & Acoustic Modem
  useEffect(() => {
    const detectedRuntime = getNativeBridgeRuntime();
    setNativeRuntime(detectedRuntime);

    const unsubNative = subscribeNativeBleEvents({
      onPeers: (peersList) => {
        nativeBlePeersRef.current = peersList;
        setNativeBlePeers(peersList);
      },
      onStatus: (status) => {
        setNativeBleStatus(status);
      },
      onPacket: (packet) => {
        void ingestExternalPacket(packet, 'native-ble');
      },
    });

    const unsubWebBle = webBleClient.subscribe({
      onPeers: (peersList) => setWebBleNodes(peersList),
      onPacket: (packet) => {
        void ingestExternalPacket(packet, 'web-ble');
      },
    });

    const unsubRtc = offlineWebRtc.subscribe({
      onPeers: (peersList) => setWifiPeers(peersList),
      onPacket: (packet) => {
        void ingestExternalPacket(packet, 'wifi');
      },
    });

    const unsubAudio = acousticModem.subscribe({
      onLevel: (lvl) => setAcousticMicLevel(lvl),
      onState: (listening) => setAcousticListening(listening),
      onRxProgress: (received, total) => setAcousticRxProgress({ received, total }),
      onFrame: (frame) => {
        void (async () => {
          const local = nodesRef.current.find((n) => n.isLocal);
          if (!local) return;
          const cleanText = sanitizeMeshText(frame.text, 200).trim();
          const cleanSender = sanitizeMeshText(frame.senderId, 16).trim() || 'AUDIO';
          if (!cleanText) return;

          const dedupeKey = `${cleanSender}:${cleanText}`;
          const now = Date.now();
          const lastSeen = recentAcousticRef.current.get(dedupeKey) || 0;
          if (now - lastSeen < 10_000) return;
          recentAcousticRef.current.set(dedupeKey, now);
          if (recentAcousticRef.current.size > 64) {
            const firstKey = recentAcousticRef.current.keys().next().value;
            if (firstKey) recentAcousticRef.current.delete(firstKey);
          }

          // Acoustic frames carry CRC-16 integrity (no ECDSA signature fits in 10 B/s audio)
          const syntheticPkt: MeshPacket = {
            id: `aud-${cleanSender}-${frame.receivedAt}`,
            senderId: cleanSender,
            senderPubKey: '',
            senderSignKey: '',
            targetPubKey: 'broadcast',
            ttl: frame.ttl,
            initialTtl: frame.ttl,
            priority: frame.priority,
            timestamp: frame.receivedAt,
            payload: { text: cleanText },
            sig: 'crc16-acoustic',
          };
          appendLog({
            packet: syntheticPkt,
            event: 'DELIVERED',
            node: local,
            detail: `Принят по звуковому модему (${frame.band}, CRC-16 OK, без ECDSA-подписи)`,
          });
          deliverToLocalUi({
            packet: syntheticPkt,
            text: cleanText,
            senderName: `AUDIO · ${cleanSender}`,
            verifiedSig: false,
            encrypted: false,
            isLocal: false,
            viaAudio: true,
          });

          if (local.isGateway && navigator.onLine) {
            const bridged = await createSignedPacket({
              sender: local.identity,
              targetPubKey: 'broadcast',
              priority: frame.priority,
              ttl: Math.max(1, frame.ttl - 1),
              payload: { text: `[AUDIO ${cleanSender}] ${cleanText}` },
            });
            await pushPacketsToRelay(relayEndpointRef.current, [bridged], relayMockRef.current);
          }
        })();
      },
    });

    if (detectedRuntime !== 'web-only') {
      startNativeBleMesh();
    }

    return () => {
      unsubNative();
      unsubWebBle();
      unsubRtc();
      unsubAudio();
    };
  }, [appendLog, deliverToLocalUi, ingestExternalPacket]);

  // Node movement simulation loop
  useEffect(() => {
    if (!moving) return;
    const interval = setInterval(() => {
      setNodes((prev) => {
        const next = prev.map((n) => {
          if (n.isLocal || !n.online) return n;
          let nx = n.x + n.vx * 2.4;
          let ny = n.y + n.vy * 2.4;
          let nvx = n.vx;
          let nvy = n.vy;

          if (nx < 50 || nx > CANVAS_WIDTH - 50) {
            nvx = -nvx;
            nx = Math.max(50, Math.min(CANVAS_WIDTH - 50, nx));
          }
          if (ny < 50 || ny > CANVAS_HEIGHT - 50) {
            nvy = -nvy;
            ny = Math.max(50, Math.min(CANVAS_HEIGHT - 50, ny));
          }
          return { ...n, x: nx, y: ny, vx: nvx, vy: nvy };
        });
        nodesRef.current = next;
        return next;
      });
    }, 60);

    return () => clearInterval(interval);
  }, [moving]);

  // Periodic Store-and-Forward check when nodes move into range
  useEffect(() => {
    if (!moving) return;
    const sfTimer = setInterval(() => {
      void flushAllStores();
    }, 1500);
    return () => clearInterval(sfTimer);
  }, [moving, flushAllStores]);

  // User Actions
  const hasAnyPhysicalLink = () =>
    isNativeBleAvailable() ||
    webBleClient.getConnectedNodes().length > 0 ||
    offlineWebRtc.getPeers().some((p) => p.state === 'open');

  const handleSendBroadcast = async (text: string, ttl: number) => {
    const local = nodesRef.current.find((n) => n.isLocal);
    if (!local) return;
    const payload: PublicPayload = { text };
    const packet = await createSignedPacket({
      sender: local.identity,
      targetPubKey: 'broadcast',
      priority: 'public',
      ttl,
      payload,
    });
    const neighbors = getNeighbors(local, nodesRef.current, radioRadiusRef.current);
    const hasRadioLink = neighbors.length > 0 || hasAnyPhysicalLink();
    deliverToLocalUi({
      packet,
      text,
      senderName: local.name,
      verifiedSig: true,
      encrypted: false,
      isLocal: true,
      viaBle: isNativeBleAvailable() || webBleClient.getConnectedNodes().length > 0,
      viaWifiP2p: offlineWebRtc.getPeers().some((p) => p.state === 'open'),
      viaAudio: autoBroadcastAudioRef.current,
      buffered: !local.online || !hasRadioLink,
    });
    await originatePacket(local.id, packet);
  };

  const handleSendSos = async (status: string, text: string, coords?: GeoCoords) => {
    const local = nodesRef.current.find((n) => n.isLocal);
    if (!local) return;
    const payload: PublicPayload = { text, coords, sosStatus: status };
    const packet = await createSignedPacket({
      sender: local.identity,
      targetPubKey: 'broadcast',
      priority: 'sos',
      ttl: 7,
      payload,
    });
    const neighbors = getNeighbors(local, nodesRef.current, radioRadiusRef.current);
    const hasRadioLink = neighbors.length > 0 || hasAnyPhysicalLink();
    deliverToLocalUi({
      packet,
      text,
      coords,
      sosStatus: status,
      senderName: local.name,
      verifiedSig: true,
      encrypted: false,
      isLocal: true,
      viaBle: isNativeBleAvailable() || webBleClient.getConnectedNodes().length > 0,
      viaWifiP2p: offlineWebRtc.getPeers().some((p) => p.state === 'open'),
      viaAudio: autoBroadcastAudioRef.current,
      buffered: !local.online || !hasRadioLink,
    });
    await originatePacket(local.id, packet);
  };

  const handleSendDM = async (peer: VirtualNode, text: string, autoReply: boolean) => {
    const local = nodesRef.current.find((n) => n.isLocal);
    if (!local) return;
    const cipherPayload = await encryptDM(
      local.identity.ecdhKeyPair.privateKey,
      peer.identity.ecdhPubB64,
      text
    );
    const packet = await createSignedPacket({
      sender: local.identity,
      targetPubKey: peer.identity.ecdhPubB64,
      priority: 'dm',
      ttl: 5,
      payload: cipherPayload,
    });
    if (autoReply) {
      autoReplyTargetsRef.current.add(packet.id);
    }
    const neighbors = getNeighbors(local, nodesRef.current, radioRadiusRef.current);
    const hasRadioLink = neighbors.length > 0 || hasAnyPhysicalLink();
    deliverToLocalUi({
      packet,
      text,
      senderName: local.name,
      recipientId: peer.id,
      recipientName: peer.name,
      verifiedSig: true,
      encrypted: true,
      rawCiphertext: cipherPayload,
      isLocal: true,
      viaBle: isNativeBleAvailable() || webBleClient.getConnectedNodes().length > 0,
      viaWifiP2p: offlineWebRtc.getPeers().some((p) => p.state === 'open'),
      buffered: !local.online || !hasRadioLink,
    });
    await originatePacket(local.id, packet);
  };
const handleSimulatePeerBroadcast = async () => {
    const onlinePeers = nodesRef.current.filter((n) => !n.isLocal && n.online);
    if (onlinePeers.length === 0) return;
    const peer = onlinePeers[Math.floor(Math.random() * onlinePeers.length)];
    const sample =
      PEER_BROADCAST_SAMPLES[Math.floor(Math.random() * PEER_BROADCAST_SAMPLES.length)];
    const packet = await createSignedPacket({
      sender: peer.identity,
      targetPubKey: 'broadcast',
      priority: 'public',
      ttl: 5,
      payload: { text: sample },
    });
    await originatePacket(peer.id, packet);
  };

  const handleSimulatePeerSos = async () => {
    const onlinePeers = nodesRef.current.filter((n) => !n.isLocal && n.online);
    if (onlinePeers.length === 0) return;
    const peer = onlinePeers[Math.floor(Math.random() * onlinePeers.length)];
    const coords: GeoCoords = {
      lat: 55.74 + Math.random() * 0.04,
      lon: 37.59 + Math.random() * 0.05,
      acc: 12,
    };
    const packet = await createSignedPacket({
      sender: peer.identity,
      targetPubKey: 'broadcast',
      priority: 'sos',
      ttl: 7,
      payload: {
        text: 'Нужна помощь: разряжается автономное питание узла',
        sosStatus: 'Требуется экстренная помощь',
        coords,
      },
    });
    await originatePacket(peer.id, packet);
  };

  const handleToggleOnline = (nodeId: string) => {
    const target = nodesRef.current.find((n) => n.id === nodeId);
    const willBeOnline = target ? !target.online : true;
    updateNodeById(nodeId, (n) => ({ ...n, online: willBeOnline }));
    if (willBeOnline) {
      setTimeout(() => {
        void flushStoreForNode(nodeId);
      }, 150);
    }
  };

  const handleToggleGateway = (nodeId: string) => {
    updateNodeById(nodeId, (n) => ({ ...n, isGateway: !n.isGateway }));
  };

  const handleMoveNode = (nodeId: string, x: number, y: number) => {
    updateNodeById(nodeId, (n) => ({ ...n, x, y }));
  };

  const handleToggleVerifyPeer = (peerId: string) => {
    const target = nodesRef.current.find((n) => n.id === peerId);
    const nextVerified = target ? !target.verifiedPeer : true;
    updateNodeById(peerId, (n) => ({ ...n, verifiedPeer: nextVerified }));
    if (target) {
      const verifiedMap = loadVerifiedPeersMap();
      if (nextVerified) {
        verifiedMap[peerId] = target.identity.ecdhPubB64;
      } else {
        delete verifiedMap[peerId];
      }
      saveVerifiedPeersMap(verifiedMap);
    }
  };

  const handleAnnounceIdentity = useCallback(async () => {
    const local = nodesRef.current.find((n) => n.isLocal);
    if (!local) return;
    const packet = await createSignedPacket({
      sender: local.identity,
      targetPubKey: 'broadcast',
      priority: 'public',
      ttl: 5,
      payload: {
        text: 'key-announce',
        kind: 'key-announce',
        senderName: local.name,
      },
    });
    await originatePacket(local.id, packet);
  }, [originatePacket]);

  const handleAddContactByCode = async (code: string) => {
    const decoded = await decodePeerContactCode(code);
    if (decoded.nodeId === identity?.nodeId) {
      throw new Error('Cannot add your own node key.');
    }
    const added = await upsertRealPeer({
      nodeId: decoded.nodeId,
      name: decoded.name,
      ecdhPubB64: decoded.ecdhPubB64,
      ecdsaPubB64: decoded.ecdsaPubB64,
      fingerprint: decoded.fingerprint,
      transportSource: 'ble',
      verifiedPeer: true,
    });
    if (added) {
      setSelectedPeerId(added.id);
    }
  };

  const prevPhysLinksRef = useRef<number>(0);
  const openWifiCount = wifiPeers.filter((p) => p.state === 'open').length;
  useEffect(() => {
    const count = webBleNodes.length + openWifiCount;
    if (count > prevPhysLinksRef.current) {
      void handleAnnounceIdentity();
    }
    prevPhysLinksRef.current = count;
  }, [webBleNodes.length, openWifiCount, handleAnnounceIdentity]);

  const handleOpenDmWithPeer = (peerId: string) => {
    setSelectedPeerId(peerId);
    setActiveTab('dm');
  };

  const handlePingPeer = async (peer: VirtualNode): Promise<number | null> => {
    const local = nodesRef.current.find((n) => n.isLocal);
    if (!local || !local.online || !peer.online) return null;

    const visited = new Set<string>([local.id]);
    const queue: Array<{ node: VirtualNode; hops: number }> = [{ node: local, hops: 0 }];
    let foundHops: number | null = null;

    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const next of nodesRef.current) {
        if (!next.online || visited.has(next.id)) continue;
        if (Math.hypot(current.node.x - next.x, current.node.y - next.y) <= radioRadiusRef.current) {
          if (next.id === peer.id) {
            foundHops = current.hops + 1;
            break;
          }
          visited.add(next.id);
          queue.push({ node: next, hops: current.hops + 1 });
        }
      }
      if (foundHops !== null) break;
    }

    if (foundHops === null) return null;

    const cipherPayload = await encryptDM(
      local.identity.ecdhKeyPair.privateKey,
      peer.identity.ecdhPubB64,
      '[PING-PROBE]'
    );
    const probePkt = await createSignedPacket({
      sender: local.identity,
      targetPubKey: peer.identity.ecdhPubB64,
      priority: 'dm',
      ttl: 5,
      payload: cipherPayload,
    });
    appendLog({
      packet: probePkt,
      event: 'ORIGINATED',
      node: local,
      detail: `Пинг-зонд к ${peer.name} (${foundHops} хоп.)`,
    });

    await new Promise((r) => setTimeout(r, 120));
    return Math.round(foundHops * 38 + Math.random() * 14);
  };

  const handleSyncRelay = async () => {
    const gateways = nodesRef.current.filter((n) => n.online && n.isGateway);
    if (gateways.length === 0) {
      setRelayState((prev) => ({
        ...prev,
        lastError: 'Нет ни одного онлайн-узла со статусом Шлюз (Gateway).',
      }));
      return;
    }

    setRelayState((prev) => ({ ...prev, syncing: true, lastError: null }));
    try {
      const pullRes = await pullPacketsFromRelay(
        relayEndpointRef.current,
        40,
        relayMockRef.current
      );
      if (pullRes.error) {
        setRelayState((prev) => ({ ...prev, syncing: false, lastError: pullRes.error || null }));
        return;
      }

      for (const gw of gateways) {
        for (const pkt of pullRes.packets) {
          if (!gw.seen.includes(pkt.id)) {
            appendLog({
              packet: pkt,
              event: 'RELAY_PULL',
              node: gw,
              detail: `Получен из ${pullRes.mode === 'cloudflare-kv' ? 'Cloudflare KV' : 'KV-мока'}`,
            });
            await receivePacketRef.current(gw.id, pkt, undefined, true);
          }
        }
      }

      setRelayState((prev) => ({
        ...prev,
        syncing: false,
        lastSyncAt: Date.now(),
        storedCount: pullRes.total ?? pullRes.packets.length,
        lastError: null,
      }));
    } catch (err) {
      setRelayState((prev) => ({
        ...prev,
        syncing: false,
        lastError: err instanceof Error ? err.message : 'Ошибка синхронизации',
      }));
    }
  };

  const handleRotateIdentity = async () => {
    const { identity: fresh, storageBackend: backend } = await rotateLocalIdentity();
    setIdentity(fresh);
    setStorageBackend(backend);
    setNodes((prev) => {
      const next = prev.map((n) => (n.isLocal ? { ...n, id: fresh.nodeId, identity: fresh } : n));
      nodesRef.current = next;
      return next;
    });
  };

  const handleChangeLang = (nextLang: LanguageCode) => {
    setLang(nextLang);
    try {
      localStorage.setItem(LANG_LS_KEY, nextLang);
    } catch {
      // ignore
    }
  };

  const handleAutoTune = (cfg: AutoTuneResult) => {
    setRadioRadius(cfg.radioRadius);
    setDefaultTtl(cfg.defaultTtl);
    const local = nodesRef.current.find((n) => n.isLocal);
    if (local) {
      updateNodeById(local.id, (n) => ({
        ...n,
        online: cfg.online,
        isGateway: cfg.isGateway,
      }));
    }
    if (cfg.shouldSyncRelay) {
      setTimeout(() => {
        void handleSyncRelay();
      }, 150);
    }
  };

  const t = getTranslations(lang);

  const localNode = nodes.find((n) => n.isLocal) || null;
  const peers = nodes.filter((n) => !n.isLocal);
  const directNeighborsCount = localNode
    ? getNeighbors(localNode, nodes, radioRadius).length
    : 0;

  const broadcastMessages = messages.filter(
    (m) => m.priority === 'public' || m.priority === 'sos'
  );
  const dmMessages = messages.filter((m) => m.priority === 'dm');
  const sosMessages = messages.filter((m) => m.priority === 'sos');

  const navItems: Array<{
    id: TabId;
    label: string;
    mobileLabel: string;
    icon: React.FC<{ className?: string }>;
    count?: number;
  }> = [
    {
      id: 'broadcast',
      label: t.nav.broadcast,
      mobileLabel: t.nav.broadcastShort,
      icon: Radio,
      count: broadcastMessages.length,
    },
    {
      id: 'dm',
      label: t.nav.dm,
      mobileLabel: t.nav.dmShort,
      icon: Lock,
      count: dmMessages.length,
    },
    {
      id: 'sos',
      label: t.nav.sos,
      mobileLabel: t.nav.sosShort,
      icon: AlertTriangle,
      count: sosMessages.length,
    },
    {
      id: 'nodes',
      label: t.nav.nodes,
      mobileLabel: t.nav.nodesShort,
      icon: Network,
      count: nodes.filter((n) => n.online).length,
    },
    {
      id: 'log',
      label: t.nav.log,
      mobileLabel: t.nav.logShort,
      icon: Activity,
      count: logs.length,
    },
  ];

  const activeTitle = navItems.find((item) => item.id === activeTab)?.label || 'meshchat';

  return (
    <div className="h-dvh w-full tactical-grid-bg text-[#E6EDF3] flex flex-col lg:flex-row overflow-hidden pt-safe-top relative">
      <div className="holo-edge-frame" aria-hidden="true" />
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-cyan-400/12 bg-[#0B1017]/85 backdrop-blur-xl shrink-0">
        <div className="h-14 px-5 flex items-center justify-between border-b border-white/8">
          <span className="font-display text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap">
            meshchat
          </span>
          {identity && (
            <span className="text-xs font-mono text-[#2DD4BF] tabular-nums">
              {identity.nodeId}
            </span>
          )}
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Primary navigation" data-tour="nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#171F2B] text-[#2DD4BF] border border-[#2DD4BF]/25'
                    : 'text-slate-300 hover:bg-white/4 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 whitespace-nowrap">
                  <Icon
                    className={`w-4 h-4 ${
                      item.id === 'sos' && !active ? 'text-red-400' : ''
                    }`}
                  />
                  {item.label}
                </span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span className="text-xs font-mono tabular-nums text-slate-400">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Local Node Quick Controls */}
        {localNode && (
          <div className="p-4 border-t border-white/8 space-y-2.5">
            <div className="text-xs text-slate-400 flex items-center justify-between">
              <span>{t.header.yourNode}</span>
              <span className="font-mono tabular-nums text-slate-200">
                {t.header.neighbors}: {directNeighborsCount}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleToggleOnline(localNode.id)}
                className={`h-10 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  localNode.online
                    ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                    : 'bg-red-500/12 border-red-500/30 text-red-300'
                }`}
              >
                {localNode.online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                {localNode.online ? t.header.online : t.header.offline}
              </button>

              <button
                type="button"
                onClick={() => handleToggleGateway(localNode.id)}
                className={`h-10 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  localNode.isGateway
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    : 'bg-[#111720] border-white/10 text-slate-300 hover:border-white/20'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                {t.header.gateway}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIfieldModalOpen(true)}
              className="w-full h-10 px-3 rounded-lg border border-emerald-400/35 bg-emerald-500/12 text-emerald-300 hover:bg-emerald-500/20 text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Terminal className="w-3.5 h-3.5" />
              iField P2P Chat
            </button>

            <button
              type="button"
              onClick={() => setDonateModalOpen(true)}
              className="w-full h-10 px-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Star className="w-3.5 h-3.5 fill-amber-300" />
              {t.header.donateStars}
            </button>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#0B0F14]">
        {/* Clean Top Bar */}
        <header className="h-13 lg:h-14 px-3 sm:px-6 border-b border-white/8 bg-[#0E131A] flex items-center justify-between gap-2 sm:gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="lg:hidden font-display text-base font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
              meshchat
            </span>
            <h1 className="hidden lg:block font-display text-base font-semibold text-slate-100 truncate">
              {activeTitle}
            </h1>
            <div className="lg:hidden flex items-center gap-1.5 text-[11px] font-mono text-slate-400 tabular-nums truncate">
              {identity && <span>{identity.nodeId}</span>}
              {localNode && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => handleToggleOnline(localNode.id)}
                    className={localNode.online ? 'text-emerald-400' : 'text-red-400'}
                  >
                    {localNode.online ? t.dm.online : t.dm.offline}
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {!browserOnline && (
              <span
                className="h-8 px-2 rounded-lg bg-amber-500/12 border border-amber-400/35 text-[11px] font-mono text-amber-300 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                title="Browser offline — mesh/PWA cache active"
              >
                <WifiOff className="w-3 h-3" />
                <span className="hidden md:inline">OFFLINE</span>
              </span>
            )}

            <PWAInstallButton lang={lang} />

            {/* iField P2P Chat Launcher */}
            <button
              type="button"
              onClick={() => setIfieldModalOpen(true)}
              className="h-9 sm:h-10 px-2 sm:px-3 rounded-lg bg-emerald-500/12 border border-emerald-400/35 hover:border-emerald-400/75 text-xs font-mono font-medium text-emerald-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              title="iField — Приватный P2P чат (ifield-chat.qx420.workers.dev)"
            >
              <Terminal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">iField</span>
            </button>

            {/* Offline Smart Auto-Setup Wizard */}
            <button
              type="button"
              data-tour="smart"
              onClick={() => setSmartModalOpen(true)}
              className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-lg bg-[#2DD4BF]/12 border border-[#2DD4BF]/35 hover:border-[#2DD4BF]/70 text-xs font-medium text-[#2DD4BF] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              title={t.header.smartSetup}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.smart.buttonLabel}</span>
            </button>

            {/* 8-Language Switcher */}
            <label className="sr-only" htmlFor="header-lang-select">
              {t.header.languageTitle}
            </label>
            <div
              data-tour="lang"
              className="h-9 sm:h-10 px-2 rounded-lg bg-[#171F2B] border border-white/12 hover:border-[#2DD4BF]/40 inline-flex items-center gap-1 shrink-0"
              title={t.header.languageTitle}
            >
              <Languages className="w-3.5 h-3.5 text-sky-300 shrink-0 hidden sm:block" />
              <select
                id="header-lang-select"
                value={lang}
                onChange={(e) => handleChangeLang(e.target.value as LanguageCode)}
                className="bg-transparent text-xs font-mono text-slate-100 focus:outline-none cursor-pointer pr-0.5"
              >
                {LANGUAGES.map((item) => (
                  <option key={item.code} value={item.code} className="bg-[#0E131A] text-slate-100">
                    {item.shortLabel} · {item.nativeName}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              data-tour="platform"
              onClick={() => setPlatformGateOpen(true)}
              className="h-9 sm:h-10 px-2.5 rounded-lg bg-[#171F2B] border border-cyan-400/25 hover:border-[#2DD4BF]/50 text-xs font-mono text-sky-300 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              title={t.header.platformTitle}
            >
              {platform === 'ios' ? 'iOS' : 'Android'}
            </button>

            <button
              type="button"
              data-tour="keys"
              onClick={() => setIdentityModalOpen(true)}
              className="h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-lg bg-[#171F2B] border border-white/12 hover:border-[#2DD4BF]/40 text-xs font-medium text-slate-100 inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              title={t.header.keysAndArch}
            >
              <KeyRound className="w-3.5 h-3.5 text-[#2DD4BF]" />
              <span className="hidden md:inline">{t.header.keysAndArch}</span>
            </button>
          </div>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 min-h-0 pb-16 lg:pb-0">
          {activeTab === 'broadcast' && (
            <BroadcastView
              messages={broadcastMessages}
              localNode={localNode}
              neighborCount={directNeighborsCount}
              lang={lang}
              defaultTtl={defaultTtl}
              onSendBroadcast={handleSendBroadcast}
              onSimulatePeerBroadcast={handleSimulatePeerBroadcast}
              onFlushStore={() => (localNode ? flushStoreForNode(localNode.id) : Promise.resolve())}
              onOpenDonate={() => setDonateModalOpen(true)}
              onOpenOfflineLinks={() => {
                setNodesSubView('transports');
                setActiveTab('nodes');
              }}
            />
          )}

          {activeTab === 'dm' && (
            <DirectMessagesView
              peers={peers}
              selectedPeerId={selectedPeerId}
              onSelectPeer={setSelectedPeerId}
              onToggleVerifyPeer={handleToggleVerifyPeer}
              messages={dmMessages}
              onSendDM={handleSendDM}
              onAnnounceIdentity={handleAnnounceIdentity}
              onAddContactByCode={handleAddContactByCode}
              localNode={localNode}
              lang={lang}
            />
          )}

          {activeTab === 'sos' && (
            <SosBeaconView
              sosMessages={sosMessages}
              lang={lang}
              onSendSos={handleSendSos}
              onSimulatePeerSos={handleSimulatePeerSos}
            />
          )}

          {activeTab === 'nodes' && (
            <NetworkSimulatorView
              nodes={nodes}
              radioRadius={radioRadius}
              platform={platform}
              lang={lang}
              nativeRuntime={nativeRuntime}
              nativeBlePeers={nativeBlePeers}
              nativeBleStatus={nativeBleStatus}
              onStartNativeBle={() => startNativeBleMesh()}
              onOpenNativeBuild={() => setNativeBuildModalOpen(true)}
              subView={nodesSubView}
              onChangeSubView={setNodesSubView}
              webBleSupported={webBleClient.isSupported()}
              webBleNodes={webBleNodes}
              onConnectWebBle={async () => {
                await webBleClient.connectInteractive();
              }}
              onDisconnectWebBle={(id) => webBleClient.disconnect(id)}
              acousticListening={acousticListening}
              acousticBand={acousticBand}
              acousticMicLevel={acousticMicLevel}
              acousticRxProgress={acousticRxProgress}
              acousticTxProgress={acousticTxProgress}
              autoBroadcastAudio={autoBroadcastAudio}
              onToggleAutoBroadcastAudio={() => setAutoBroadcastAudio((v) => !v)}
              onChangeAcousticBand={(band) => {
                setAcousticBand(band);
                acousticModem.setBand(band);
              }}
              onToggleAcousticListen={async () => {
                if (acousticModem.isListening()) {
                  acousticModem.stopListening();
                } else {
                  await acousticModem.startListening(acousticBand);
                }
              }}
              onSendAcousticText={async (txt) => {
                const local = nodesRef.current.find((n) => n.isLocal);
                if (!local) return;
                const pkt = await createSignedPacket({
                  sender: local.identity,
                  targetPubKey: 'broadcast',
                  priority: 'public',
                  ttl: defaultTtl,
                  payload: { text: txt },
                });
                deliverToLocalUi({
                  packet: pkt,
                  text: txt,
                  senderName: local.name,
                  verifiedSig: true,
                  encrypted: false,
                  isLocal: true,
                  viaAudio: true,
                  deliveryStatus: 'sent',
                });
                appendLog({
                  packet: pkt,
                  event: 'ORIGINATED',
                  node: local,
                  detail: `Передача через звуковой модем (${acousticBand})`,
                });
                try {
                  await acousticModem.transmit(
                    {
                      priority: 'public',
                      senderId: local.id,
                      ttl: defaultTtl,
                      text: txt,
                      band: acousticBand,
                    },
                    (pct) => setAcousticTxProgress(pct >= 100 ? null : pct)
                  );
                  markPacketDelivery(pkt.id, 'delivered');
                } finally {
                  setAcousticTxProgress(null);
                }
              }}
              webrtcSupported={offlineWebRtc.isSupported()}
              wifiPeers={wifiPeers}
              onCreateOffer={() =>
                offlineWebRtc.createOffer(
                  localNode?.id || identity?.nodeId || 'LOCAL',
                  localNode?.name || 'Local Node'
                )
              }
              onAcceptOffer={(token) =>
                offlineWebRtc.acceptOfferAndCreateAnswer(
                  token,
                  localNode?.id || identity?.nodeId || 'LOCAL',
                  localNode?.name || 'Local Node'
                )
              }
              onCompleteAnswer={(sid, ans) => offlineWebRtc.completeWithAnswer(sid, ans)}
              onDisconnectWifiPeer={(sid) => offlineWebRtc.disconnect(sid)}
              onChangeRadioRadius={setRadioRadius}
              moving={moving}
              onToggleMoving={() => setMoving((m) => !m)}
              onToggleOnline={handleToggleOnline}
              onToggleGateway={handleToggleGateway}
              onMoveNode={handleMoveNode}
              onFlushAllStores={flushAllStores}
              activeTransmissions={activeTransmissions}
              relayState={relayState}
              onChangeRelayEndpoint={(endpoint) => {
                const check = validateRelayEndpoint(endpoint);
                setRelayState((prev) => ({
                  ...prev,
                  endpoint,
                  mode: endpoint.trim() ? 'cloudflare-kv' : 'local-mock',
                  lastError: check.ok ? null : check.error,
                }));
              }}
              onSyncRelay={handleSyncRelay}
              onToggleVerifyPeer={handleToggleVerifyPeer}
              onOpenDmWithPeer={handleOpenDmWithPeer}
              onPingPeer={handlePingPeer}
            />
          )}

          {activeTab === 'log' && (
            <PacketLogView logs={logs} lang={lang} onClearLogs={() => setLogs([])} />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        data-tour="nav"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 min-h-16 bg-[#0E131A]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-5 items-center pb-safe-bottom"
        aria-label="Mobile navigation"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
        return (
    <div className="h-dvh w-full tactical-grid-bg text-[#E6EDF3] flex flex-col lg:flex-row overflow-hidden pt-safe-top relative">
      <div className="holo-edge-frame" aria-hidden="true" />
      {/* Telegram Fullscreen Top-Center Interactive Brand Pill (between Close and Menu) */}
      {tgTopSlot && (
        <button
          type="button"
          onClick={() => setMeshHubOpen(true)}
          className="lg:hidden tg-center-brand h-8 px-3 rounded-full bg-[#111720]/92 backdrop-blur-md border border-[#2DD4BF]/35 hover:border-[#2DD4BF]/70 shadow-lg inline-flex items-center gap-1.5 max-w-[170px] cursor-pointer transition-colors"
          title="meshchat · Центр управления узлом"
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              localNode?.online !== false
                ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.85)]'
                : 'bg-red-400'
            }`}
          />
          <span className="font-display text-sm font-bold tracking-tight text-slate-100 truncate">
            meshchat
          </span>
          <span className="text-[10px] font-mono text-[#2DD4BF] tabular-nums shrink-0">
            ·{directNeighborsCount}
          </span>
        </button>
      )}

      {/* Desktop Left Navigation Rail */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-cyan-400/12 bg-[#0B1017]/85 backdrop-blur-xl shrink-0">
        <div className="h-14 px-5 flex items-center justify-between border-b border-white/8">
          <button
            type="button"
            onClick={() => setMeshHubOpen(true)}
            className="inline-flex items-center gap-2 font-display text-lg font-bold tracking-tight text-slate-100 hover:text-[#2DD4BF] transition-colors whitespace-nowrap cursor-pointer"
            title="Центр управления узлом"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                localNode?.online !== false ? 'bg-emerald-400' : 'bg-red-400'
              }`}
            />
            meshchat
          </button>
          {identity && (
            <span className="text-xs font-mono text-[#2DD4BF] tabular-nums">
              {identity.nodeId}
            </span>
          )}
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Primary navigation" data-tour="nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#171F2B] text-[#2DD4BF] border border-[#2DD4BF]/25'
                    : 'text-slate-300 hover:bg-white/4 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 whitespace-nowrap">
                  <Icon
                    className={`w-4 h-4 ${
                      item.id === 'sos' && !active ? 'text-red-400' : ''
                    }`}
                  />
                  {item.label}
                </span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span className="text-xs font-mono tabular-nums text-slate-400">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Local Node Quick Controls */}
        {localNode && (
          <div className="p-4 border-t border-white/8 space-y-2.5">
            <div className="text-xs text-slate-400 flex items-center justify-between">
              <span>{t.header.yourNode}</span>
              <span className="font-mono tabular-nums text-slate-200">
                {t.header.neighbors}: {directNeighborsCount}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleToggleOnline(localNode.id)}
                className={`h-10 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  localNode.online
                    ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                    : 'bg-red-500/12 border-red-500/30 text-red-300'
                }`}
              >
                {localNode.online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                {localNode.online ? t.header.online : t.header.offline}
              </button>

              <button
                type="button"
                onClick={() => handleToggleGateway(localNode.id)}
                className={`h-10 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  localNode.isGateway
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    : 'bg-[#111720] border-white/10 text-slate-300 hover:border-white/20'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                {t.header.gateway}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIfieldModalOpen(true)}
              className="w-full h-10 px-3 rounded-lg border border-emerald-400/35 bg-emerald-500/12 text-emerald-300 hover:bg-emerald-500/20 text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Terminal className="w-3.5 h-3.5" />
              iField P2P Chat
            </button>

            <button
              type="button"
              onClick={() => setDonateModalOpen(true)}
              className="w-full h-10 px-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Star className="w-3.5 h-3.5 fill-amber-300" />
              {t.header.donateStars}
            </button>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#0B0F14]">
        {/* Clean Top Bar */}
        <header className="px-2.5 sm:px-6 border-b border-white/8 bg-[#0E131A] flex flex-col lg:flex-row lg:h-14 lg:items-center lg:justify-between shrink-0">
          {/* Mobile Centered Elevated Brand Row when not in Telegram fullscreen top slot */}
          {!tgTopSlot && (
            <div className="lg:hidden pt-1.5 pb-1 flex items-center justify-center">
              <button
                type="button"
                onClick={() => setMeshHubOpen(true)}
                className="h-7 px-3 rounded-full bg-[#141C26] border border-[#2DD4BF]/30 hover:border-[#2DD4BF]/65 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                title="meshchat · Центр управления узлом"
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    localNode?.online !== false
                      ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.85)]'
                      : 'bg-red-400'
                  }`}
                />
                <span className="font-display text-sm font-bold tracking-tight text-slate-100">
                  meshchat
                </span>
                {identity && (
                  <span className="text-[10px] font-mono text-[#2DD4BF] tabular-nums">
                    · {identity.nodeId}
                  </span>
                )}
              </button>
            </div>
          )}

          <div className="h-11 lg:h-auto flex items-center justify-between gap-2 sm:gap-4 w-full">
            <div className="hidden lg:flex items-center gap-2.5 min-w-0">
              <h1 className="font-display text-base font-semibold text-slate-100 truncate">
                {activeTitle}
              </h1>
            </div>

            <div className="flex items-center justify-center lg:justify-end gap-1.5 sm:gap-2 w-full lg:w-auto shrink-0">
              {!browserOnline && (
                <span
                  className="h-8 px-2 rounded-lg bg-amber-500/12 border border-amber-400/35 text-[11px] font-mono text-amber-300 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  title="Browser offline — mesh/PWA cache active"
                >
                  <WifiOff className="w-3 h-3" />
                  <span className="hidden md:inline">OFFLINE</span>
                </span>
              )}

              <PWAInstallButton lang={lang} />

              {/* iField P2P Chat Launcher */}
              <button
                type="button"
                onClick={() => setIfieldModalOpen(true)}
                className="h-9 sm:h-10 px-2 sm:px-3 rounded-lg bg-emerald-500/12 border border-emerald-400/35 hover:border-emerald-400/75 text-xs font-mono font-medium text-emerald-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                title="iField — Приватный P2P чат (ifield-chat.qx420.workers.dev)"
              >
                <Terminal className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">iField</span>
              </button>

              {/* Offline Smart Auto-Setup Wizard */}
              <button
                type="button"
                data-tour="smart"
                onClick={() => setSmartModalOpen(true)}
                className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-lg bg-[#2DD4BF]/12 border border-[#2DD4BF]/35 hover:border-[#2DD4BF]/70 text-xs font-medium text-[#2DD4BF] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                title={t.header.smartSetup}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.smart.buttonLabel}</span>
              </button>

              {/* 8-Language Switcher */}
              <label className="sr-only" htmlFor="header-lang-select">
                {t.header.languageTitle}
              </label>
              <div
                data-tour="lang"
                className="h-9 sm:h-10 px-2 rounded-lg bg-[#171F2B] border border-white/12 hover:border-[#2DD4BF]/40 inline-flex items-center gap-1 shrink-0"
                title={t.header.languageTitle}
              >
                <Languages className="w-3.5 h-3.5 text-sky-300 shrink-0 hidden sm:block" />
                <select
                  id="header-lang-select"
                  value={lang}
                  onChange={(e) => handleChangeLang(e.target.value as LanguageCode)}
                  className="bg-transparent text-xs font-mono text-slate-100 focus:outline-none cursor-pointer pr-0.5"
                >
                  {LANGUAGES.map((item) => (
                    <option key={item.code} value={item.code} className="bg-[#0E131A] text-slate-100">
                      {item.shortLabel} · {item.nativeName}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                data-tour="platform"
                onClick={() => setPlatformGateOpen(true)}
                className="h-9 sm:h-10 px-2.5 rounded-lg bg-[#171F2B] border border-cyan-400/25 hover:border-[#2DD4BF]/50 text-xs font-mono text-sky-300 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                title={t.header.platformTitle}
              >
                {platform === 'ios' ? 'iOS' : 'Android'}
              </button>

              <button
                type="button"
                data-tour="keys"
                onClick={() => setIdentityModalOpen(true)}
                className="h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-lg bg-[#171F2B] border border-white/12 hover:border-[#2DD4BF]/40 text-xs font-medium text-slate-100 inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                title={t.header.keysAndArch}
              >
                <KeyRound className="w-3.5 h-3.5 text-[#2DD4BF]" />
                <span className="hidden md:inline">{t.header.keysAndArch}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 min-h-0">
          {activeTab === 'broadcast' && (
            <BroadcastView
              messages={broadcastMessages}
              localNode={localNode}
              neighborCount={directNeighborsCount}
              lang={lang}
              defaultTtl={defaultTtl}
              onSendBroadcast={handleSendBroadcast}
              onSimulatePeerBroadcast={handleSimulatePeerBroadcast}
              onFlushStore={() => (localNode ? flushStoreForNode(localNode.id) : Promise.resolve())}
              onOpenDonate={() => setDonateModalOpen(true)}
              onOpenOfflineLinks={() => {
                setNodesSubView('transports');
                setActiveTab('nodes');
              }}
            />
          )}

          {activeTab === 'dm' && (
            <DirectMessagesView
              peers={peers}
              selectedPeerId={selectedPeerId}
              onSelectPeer={setSelectedPeerId}
              onToggleVerifyPeer={handleToggleVerifyPeer}
              messages={dmMessages}
              onSendDM={handleSendDM}
              onAnnounceIdentity={handleAnnounceIdentity}
              onAddContactByCode={handleAddContactByCode}
              localNode={localNode}
              lang={lang}
            />
          )}

          {activeTab === 'sos' && (
            <SosBeaconView
              sosMessages={sosMessages}
              lang={lang}
              onSendSos={handleSendSos}
              onSimulatePeerSos={handleSimulatePeerSos}
            />
          )}

          {activeTab === 'nodes' && (
            <NetworkSimulatorView
              nodes={nodes}
              radioRadius={radioRadius}
              platform={platform}
              lang={lang}
              nativeRuntime={nativeRuntime}
              nativeBlePeers={nativeBlePeers}
              nativeBleStatus={nativeBleStatus}
              onStartNativeBle={() => startNativeBleMesh()}
              onOpenNativeBuild={() => setNativeBuildModalOpen(true)}
              subView={nodesSubView}
              onChangeSubView={setNodesSubView}
              webBleSupported={webBleClient.isSupported()}
              webBleNodes={webBleNodes}
              onConnectWebBle={async () => {
                await webBleClient.connectInteractive();
              }}
              onDisconnectWebBle={(id) => webBleClient.disconnect(id)}
              acousticListening={acousticListening}
              acousticBand={acousticBand}
              acousticMicLevel={acousticMicLevel}
              acousticRxProgress={acousticRxProgress}
              acousticTxProgress={acousticTxProgress}
              autoBroadcastAudio={autoBroadcastAudio}
              onToggleAutoBroadcastAudio={() => setAutoBroadcastAudio((v) => !v)}
              onChangeAcousticBand={(band) => {
                setAcousticBand(band);
                acousticModem.setBand(band);
              }}
              onToggleAcousticListen={async () => {
                if (acousticModem.isListening()) {
                  acousticModem.stopListening();
                } else {
                  await acousticModem.startListening(acousticBand);
                }
              }}
              onSendAcousticText={async (txt) => {
                const local = nodesRef.current.find((n) => n.isLocal);
                if (!local) return;
                const pkt = await createSignedPacket({
                  sender: local.identity,
                  targetPubKey: 'broadcast',
                  priority: 'public',
                  ttl: defaultTtl,
                  payload: { text: txt },
                });
                deliverToLocalUi({
                  packet: pkt,
                  text: txt,
                  senderName: local.name,
                  verifiedSig: true,
                  encrypted: false,
                  isLocal: true,
                  viaAudio: true,
                  deliveryStatus: 'sent',
                });
                appendLog({
                  packet: pkt,
                  event: 'ORIGINATED',
                  node: local,
                  detail: `Передача через звуковой модем (${acousticBand})`,
                });
                try {
                  await acousticModem.transmit(
                    {
                      priority: 'public',
                      senderId: local.id,
                      ttl: defaultTtl,
                      text: txt,
                      band: acousticBand,
                    },
                    (pct) => setAcousticTxProgress(pct >= 100 ? null : pct)
                  );
                  markPacketDelivery(pkt.id, 'delivered');
                } finally {
                  setAcousticTxProgress(null);
                }
              }}
              webrtcSupported={offlineWebRtc.isSupported()}
              wifiPeers={wifiPeers}
              onCreateOffer={() =>
                offlineWebRtc.createOffer(
                  localNode?.id || identity?.nodeId || 'LOCAL',
                  localNode?.name || 'Local Node'
                )
              }
              onAcceptOffer={(token) =>
                offlineWebRtc.acceptOfferAndCreateAnswer(
                  token,
                  localNode?.id || identity?.nodeId || 'LOCAL',
                  localNode?.name || 'Local Node'
                )
              }
              onCompleteAnswer={(sid, ans) => offlineWebRtc.completeWithAnswer(sid, ans)}
              onDisconnectWifiPeer={(sid) => offlineWebRtc.disconnect(sid)}
              onChangeRadioRadius={setRadioRadius}
              moving={moving}
              onToggleMoving={() => setMoving((m) => !m)}
              onToggleOnline={handleToggleOnline}
              onToggleGateway={handleToggleGateway}
              onMoveNode={handleMoveNode}
              onFlushAllStores={flushAllStores}
              activeTransmissions={activeTransmissions}
              relayState={relayState}
              onChangeRelayEndpoint={(endpoint) => {
                const check = validateRelayEndpoint(endpoint);
                setRelayState((prev) => ({
                  ...prev,
                  endpoint,
                  mode: endpoint.trim() ? 'cloudflare-kv' : 'local-mock',
                  lastError: check.ok ? null : check.error,
                }));
              }}
              onSyncRelay={handleSyncRelay}
              onToggleVerifyPeer={handleToggleVerifyPeer}
              onOpenDmWithPeer={handleOpenDmWithPeer}
              onPingPeer={handlePingPeer}
            />
          )}

          {activeTab === 'log' && (
            <PacketLogView logs={logs} lang={lang} onClearLogs={() => setLogs([])} />
          )}
        </main>

        {/* Mobile Bottom Tab Bar (flex child so Send button & chat never clip underneath) */}
        <nav
          data-tour="nav"
          className="lg:hidden shrink-0 z-40 bg-[#0E131A]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-5 items-center pb-safe-bottom"
          aria-label="Mobile navigation"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`h-14 min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active ? 'text-[#2DD4BF]' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon
                  className={`w-5 h-5 ${item.id === 'sos' && !active ? 'text-red-400' : ''}`}
                />
                <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Identity, Keys & Architecture Modal */}
      <IdentityModal
        open={identityModalOpen}
        onClose={() => setIdentityModalOpen(false)}
        identity={identity}
        storageBackend={storageBackend}
        lang={lang}
        onRotateIdentity={handleRotateIdentity}
        onOpenNativeBuild={() => setNativeBuildModalOpen(true)}
      />

      {/* Native iOS / Android Dual-Role BLE Build Modal */}
      <NativeBuildModal
        open={nativeBuildModalOpen}
        onClose={() => setNativeBuildModalOpen(false)}
        platform={platform}
        nativeRuntime={nativeRuntime}
        lang={lang}
      />

      {/* Telegram Stars Donation Modal */}
      <DonateStarsModal
        open={donateModalOpen}
        onClose={() => setDonateModalOpen(false)}
        relayEndpoint={relayState.endpoint}
        lang={lang}
      />

      {/* Initial iOS / Android Platform & Language Gate */}
      <PlatformGateModal
        open={platformGateOpen}
        detectedPlatform={detectedPlatform}
        lang={lang}
        onChangeLang={handleChangeLang}
        onSelectPlatform={(chosen) => {
          setPlatform(chosen);
          try {
            localStorage.setItem(PLATFORM_LS_KEY, chosen);
          } catch {
            // ignore
          }
          setPlatformGateOpen(false);
        }}
      />

      {/* 100% Offline Smart Auto-Setup Modal */}
      <OfflineSmartAdvisorModal
        open={smartModalOpen}
        onClose={() => setSmartModalOpen(false)}
        lang={lang}
        platform={platform}
        onAutoTune={handleAutoTune}
        onStartTour={() => setTourOpen(true)}
      />

      {/* Interactive Tooltip Walkthrough */}
      <OfflineCoachmarks open={tourOpen} lang={lang} onClose={() => setTourOpen(false)} />

      {/* Embedded iField Companion P2P Chat */}
      <IFieldChatModal
        open={ifieldModalOpen}
        onClose={() => setIfieldModalOpen(false)}
        browserOnline={browserOnline}
        lang={lang}
      />

      {/* Interactive meshchat Top-Center Node Hub */}
      <MeshHubModal
        open={meshHubOpen}
        onClose={() => setMeshHubOpen(false)}
        localNode={localNode}
        neighborCount={directNeighborsCount}
        bleLinksCount={webBleNodes.length + nativeBlePeers.length}
        wifiLinksCount={openWifiCount}
        acousticListening={acousticListening}
        relayState={relayState}
        lang={lang}
        onToggleOnline={() => localNode && handleToggleOnline(localNode.id)}
        onToggleGateway={() => localNode && handleToggleGateway(localNode.id)}
        onSyncRelay={() => void handleSyncRelay()}
        onFlushStore={() => (localNode ? void flushStoreForNode(localNode.id) : undefined)}
        onAnnounceIdentity={() => void handleAnnounceIdentity()}
        onOpenTransports={() => {
          setNodesSubView('transports');
          setActiveTab('nodes');
        }}
        onOpenSos={() => setActiveTab('sos')}
        onOpenSmartSetup={() => setSmartModalOpen(true)}
      />
    </div>
  );
}
            <bu

      {/* Identity, Keys & Architecture Modal */}
      <IdentityModal
        open={identityModalOpen}
        onClose={() => setIdentityModalOpen(false)}
        identity={identity}
        storageBackend={storageBackend}
        lang={lang}
        onRotateIdentity={handleRotateIdentity}
        onOpenNativeBuild={() => setNativeBuildModalOpen(true)}
      />

      {/* Native iOS / Android Dual-Role BLE Build Modal */}
      <NativeBuildModal
        open={nativeBuildModalOpen}
        onClose={() => setNativeBuildModalOpen(false)}
        platform={platform}
        nativeRuntime={nativeRuntime}
        lang={lang}
      />

      {/* Telegram Stars Donation Modal */}
      <DonateStarsModal
        open={donateModalOpen}
        onClose={() => setDonateModalOpen(false)}
        relayEndpoint={relayState.endpoint}
        lang={lang}
      />

      {/* Initial iOS / Android Platform & Language Gate */}
      <PlatformGateModal
        open={platformGateOpen}
        detectedPlatform={detectedPlatform}
        lang={lang}
        onChangeLang={handleChangeLang}
        onSelectPlatform={(chosen) => {
          setPlatform(chosen);
          try {
            localStorage.setItem(PLATFORM_LS_KEY, chosen);
          } catch {
            // ignore
          }
          setPlatformGateOpen(false);
        }}
      />

      {/* 100% Offline Smart Auto-Setup Modal */}
      <OfflineSmartAdvisorModal
        open={smartModalOpen}
        onClose={() => setSmartModalOpen(false)}
        lang={lang}
        platform={platform}
        onAutoTune={handleAutoTune}
        onStartTour={() => setTourOpen(true)}
      />

      {/* Interactive Tooltip Walkthrough */}
      <OfflineCoachmarks open={tourOpen} lang={lang} onClose={() => setTourOpen(false)} />

      {/* Embedded iField Companion P2P Chat */}
      <IFieldChatModal
        open={ifieldModalOpen}
        onClose={() => setIfieldModalOpen(false)}
        browserOnline={browserOnline}
        lang={lang}
      />
    </div>
  );
}
