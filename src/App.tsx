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
import { IFieldChatModal } from './components/IFieldChatModal';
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
  const [ifieldModalOpen, setIfieldModalOpen] = useState<boolean>(false);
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
      const top = (tg.safeAreaInset?.top || 0) + (tg.contentSafeAreaInset?.top || 0);
      const bottom = (tg.safeAreaInset?.bottom || 0) + (tg.contentSafeAreaInset?.bottom || 0);
      document.documentElement.style.setProperty('--tg-safe-top', `${top}px`);
      document.documentElement.style.setProperty('--tg-safe-bottom', `${bottom}px`);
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
