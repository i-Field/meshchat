import type { MeshPacket } from '../types/mesh';

export interface WifiP2pPeer {
  sessionId: string;
  remoteNodeId: string;
  remoteName: string;
  state: 'connecting' | 'open' | 'closed';
  txCount: number;
  rxCount: number;
  connectedAt: number;
}

interface SignalPayload {
  v: 1;
  type: 'offer' | 'answer';
  nodeId: string;
  nodeName: string;
  sdp: string;
}

interface PeerSession {
  id: string;
  pc: RTCPeerConnection;
  dc: RTCDataChannel | null;
  info: WifiP2pPeer;
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64: string): Uint8Array {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

async function encodeSignalToken(payload: SignalPayload): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify(payload));
  if (typeof CompressionStream !== 'undefined') {
    try {
      const cs = new CompressionStream('deflate-raw');
      const writer = cs.writable.getWriter();
      await writer.write(raw);
      await writer.close();
      const compressed = new Uint8Array(await new Response(cs.readable).arrayBuffer());
      return `MC1:${toBase64Url(compressed)}`;
    } catch {
      // fallback to raw
    }
  }
  return `MC0:${toBase64Url(raw)}`;
}

function validateSignalPayload(parsed: unknown): SignalPayload {
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Malformed pairing payload.');
  }
  const obj = parsed as Record<string, unknown>;
  if (
    obj.v !== 1 ||
    (obj.type !== 'offer' && obj.type !== 'answer') ||
    typeof obj.nodeId !== 'string' ||
    typeof obj.nodeName !== 'string' ||
    typeof obj.sdp !== 'string' ||
    obj.nodeId.length === 0 ||
    obj.nodeId.length > 32 ||
    obj.sdp.length === 0 ||
    obj.sdp.length > 32768 ||
    !obj.sdp.includes('v=0')
  ) {
    throw new Error('Invalid or oversized WebRTC SDP pairing payload.');
  }
  return {
    v: 1,
    type: obj.type,
    nodeId: obj.nodeId.replace(/[\x00-\x1F\x7F]/g, '').slice(0, 32),
    nodeName: obj.nodeName.replace(/[\x00-\x1F\x7F]/g, '').slice(0, 48) || 'Wi-Fi Peer',
    sdp: obj.sdp,
  };
}

async function decodeSignalToken(token: string): Promise<SignalPayload> {
  const trimmed = token.trim();
  if (trimmed.length > 48000) {
    throw new Error('Pairing code exceeds maximum allowed length.');
  }
  if (trimmed.startsWith('MC1:')) {
    const bytes = fromBase64Url(trimmed.slice(4));
    if (bytes.length > 32768) {
      throw new Error('Compressed pairing code too large.');
    }
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('DecompressionStream is unavailable in this browser.');
    }
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    await writer.write(new Uint8Array(bytes));
    await writer.close();
    const raw = new Uint8Array(await new Response(ds.readable).arrayBuffer());
    if (raw.length > 48000) {
      throw new Error('Decompressed pairing payload too large.');
    }
    return validateSignalPayload(JSON.parse(new TextDecoder().decode(raw)));
  }
  if (trimmed.startsWith('MC0:')) {
    const bytes = fromBase64Url(trimmed.slice(4));
    if (bytes.length > 48000) {
      throw new Error('Pairing payload too large.');
    }
    return validateSignalPayload(JSON.parse(new TextDecoder().decode(bytes)));
  }
  throw new Error('Invalid offline pairing code format (expected MC1:... or MC0:...).');
}

async function waitForIceGathering(pc: RTCPeerConnection, timeoutMs = 2600): Promise<void> {
  if (pc.iceGatheringState === 'complete') return;
  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      pc.removeEventListener('icegatheringstatechange', onChange);
      resolve();
    }, timeoutMs);

    const onChange = () => {
      if (pc.iceGatheringState === 'complete') {
        clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange', onChange);
        resolve();
      }
    };
    pc.addEventListener('icegatheringstatechange', onChange);
  });
}

export class OfflineWebRtcManager {
  private sessions = new Map<string, PeerSession>();
  private seenIds: string[] = [];
  private listeners = {
    onPacket: new Set<(pkt: MeshPacket, sessionId: string) => void>(),
    onPeers: new Set<(peers: WifiP2pPeer[]) => void>(),
  };

  isSupported(): boolean {
    return typeof window !== 'undefined' && 'RTCPeerConnection' in window;
  }

  getPeers(): WifiP2pPeer[] {
    return Array.from(this.sessions.values()).map((s) => ({ ...s.info }));
  }

  subscribe(handlers: {
    onPacket?: (pkt: MeshPacket, sessionId: string) => void;
    onPeers?: (peers: WifiP2pPeer[]) => void;
  }): () => void {
    if (handlers.onPacket) this.listeners.onPacket.add(handlers.onPacket);
    if (handlers.onPeers) this.listeners.onPeers.add(handlers.onPeers);
    return () => {
      if (handlers.onPacket) this.listeners.onPacket.delete(handlers.onPacket);
      if (handlers.onPeers) this.listeners.onPeers.delete(handlers.onPeers);
    };
  }

  async createOffer(localNodeId: string, localNodeName: string): Promise<{ sessionId: string; token: string }> {
    if (!this.isSupported()) {
      throw new Error('WebRTC RTCPeerConnection is unavailable in this browser.');
    }
    if (this.sessions.size >= 12) {
      throw new Error('Maximum active Wi-Fi P2P sessions reached (12). Close an old session first.');
    }

    const sessionId = `rtc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    // Empty iceServers forces purely local Wi-Fi / Hotspot LAN ICE gathering with zero internet
    const pc = new RTCPeerConnection({ iceServers: [] });
    const dc = pc.createDataChannel('meshchat-p2p', { ordered: true });

    const session: PeerSession = {
      id: sessionId,
      pc,
      dc,
      info: {
        sessionId,
        remoteNodeId: 'PENDING',
        remoteName: 'Wi-Fi Peer (waiting Answer)',
        state: 'connecting',
        txCount: 0,
        rxCount: 0,
        connectedAt: Date.now(),
      },
    };
    this.sessions.set(sessionId, session);
    this.bindChannel(session, dc);
    this.bindPeerState(session);
    this.emitPeers();

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await waitForIceGathering(pc);

    const token = await encodeSignalToken({
      v: 1,
      type: 'offer',
      nodeId: localNodeId,
      nodeName: localNodeName,
      sdp: pc.localDescription?.sdp || offer.sdp || '',
    });

    return { sessionId, token };
  }

  async acceptOfferAndCreateAnswer(
    offerToken: string,
    localNodeId: string,
    localNodeName: string
  ): Promise<{ sessionId: string; answerToken: string }> {
    if (!this.isSupported()) {
      throw new Error('WebRTC RTCPeerConnection is unavailable.');
    }

    const parsed = await decodeSignalToken(offerToken);
    if (parsed.type !== 'offer') {
      throw new Error('Expected an Offer code from the first device.');
    }

    const sessionId = `rtc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const pc = new RTCPeerConnection({ iceServers: [] });
    const session: PeerSession = {
      id: sessionId,
      pc,
      dc: null,
      info: {
        sessionId,
        remoteNodeId: parsed.nodeId,
        remoteName: parsed.nodeName,
        state: 'connecting',
        txCount: 0,
        rxCount: 0,
        connectedAt: Date.now(),
      },
    };

    pc.ondatachannel = (ev) => {
      session.dc = ev.channel;
      this.bindChannel(session, ev.channel);
    };

    this.sessions.set(sessionId, session);
    this.bindPeerState(session);
    this.emitPeers();

    await pc.setRemoteDescription({ type: 'offer', sdp: parsed.sdp });
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await waitForIceGathering(pc);

    const answerToken = await encodeSignalToken({
      v: 1,
      type: 'answer',
      nodeId: localNodeId,
      nodeName: localNodeName,
      sdp: pc.localDescription?.sdp || answer.sdp || '',
    });

    return { sessionId, answerToken };
  }

  async completeWithAnswer(sessionId: string, answerToken: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error('Offer session not found.');
    }
    const parsed = await decodeSignalToken(answerToken);
    if (parsed.type !== 'answer') {
      throw new Error('Expected an Answer code from the second device.');
    }

    session.info.remoteNodeId = parsed.nodeId;
    session.info.remoteName = parsed.nodeName;
    this.emitPeers();

    await session.pc.setRemoteDescription({ type: 'answer', sdp: parsed.sdp });
  }

  disconnect(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;
    try {
      session.dc?.close();
      session.pc.close();
    } catch {
      // ignore
    }
    this.sessions.delete(sessionId);
    this.emitPeers();
  }

  broadcastPacket(packet: MeshPacket): number {
    this.rememberSeen(packet.id);
    const payload = JSON.stringify(packet);
    let sent = 0;

    for (const session of this.sessions.values()) {
      if (session.dc && session.dc.readyState === 'open') {
        try {
          session.dc.send(payload);
          session.info.txCount += 1;
          sent += 1;
        } catch {
          // channel error
        }
      }
    }

    if (sent > 0) this.emitPeers();
    return sent;
  }

  private bindChannel(session: PeerSession, dc: RTCDataChannel): void {
    dc.onopen = () => {
      session.info.state = 'open';
      this.emitPeers();
    };
    dc.onclose = () => {
      session.info.state = 'closed';
      this.emitPeers();
    };
    dc.onmessage = (ev) => {
      if (typeof ev.data !== 'string' || ev.data.length > 32768) return;
      try {
        const pkt = JSON.parse(ev.data) as MeshPacket;
        if (!pkt || typeof pkt.id !== 'string' || typeof pkt.senderId !== 'string') return;
        if (!this.rememberSeen(pkt.id)) return;
        session.info.rxCount += 1;
        this.emitPeers();
        this.listeners.onPacket.forEach((cb) => cb(pkt, session.id));
      } catch {
        // ignore invalid json
      }
    };
  }

  private bindPeerState(session: PeerSession): void {
    session.pc.onconnectionstatechange = () => {
      const st = session.pc.connectionState;
      if (st === 'failed' || st === 'closed' || st === 'disconnected') {
        if (session.dc?.readyState !== 'open') {
          session.info.state = 'closed';
          this.emitPeers();
        }
      }
    };
  }

  private rememberSeen(id: string): boolean {
    if (this.seenIds.includes(id)) return false;
    this.seenIds.push(id);
    if (this.seenIds.length > 256) this.seenIds.shift();
    return true;
  }

  private emitPeers(): void {
    const snap = this.getPeers();
    this.listeners.onPeers.forEach((cb) => cb(snap));
  }
}

export const offlineWebRtc = new OfflineWebRtcManager();
