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
    
