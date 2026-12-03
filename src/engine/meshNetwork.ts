import { generateNodeIdentity } from '../crypto/meshCrypto';
import type { NodeIdentity, VirtualNode } from '../types/mesh';

export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 540;
export const MAX_SEEN_CACHE = 400;

export function distanceBetween(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function getNeighbors(node: VirtualNode, allNodes: VirtualNode[], radius: number): VirtualNode[] {
  if (!node.online) return [];
  return allNodes.filter(
    (other) => other.id !== node.id && other.online && distanceBetween(node, other) <= radius
  );
}

export function rememberPacket(seen: string[], packetId: string): string[] {
  if (seen.includes(packetId)) return seen;
  const next = [...seen, packetId];
  if (next.length > MAX_SEEN_CACHE) {
    return next.slice(next.length - MAX_SEEN_CACHE);
  }
  return next;
}

const PEER_PRESETS: Array<{
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  online: boolean;
  isGateway: boolean;
  verifiedPeer: boolean;
}> = [
  { name: 'Alpha-01', x: 315, y: 180, vx: 0.25, vy: 0.16, online: true, isGateway: false, verifiedPeer: true },
  { name: 'Relay-02', x: 510, y: 155, vx: -0.22, vy: 0.24, online: true, isGateway: false, verifiedPeer: true },
  { name: 'Scout-03', x: 380, y: 365, vx: 0.28, vy: -0.2, online: true, isGateway: false, verifiedPeer: false },
  { name: 'Ranger-04', x: 645, y: 295, vx: -0.18, vy: -0.25, online: true, isGateway: false, verifiedPeer: true },
  { name: 'Bridge-05', x: 805, y: 185, vx: -0.24, vy: 0.18, online: true, isGateway: true, verifiedPeer: false },
  { name: 'Echo-06', x: 770, y: 425, vx: 0.2, vy: -0.22, online: false, isGateway: false, verifiedPeer: false },
];

export async function createInitialMeshNodes(localIdentity: NodeIdentity): Promise<VirtualNode[]> {
  const peerIdentities = await Promise.all(PEER_PRESETS.map(() => generateNodeIdentity()));

  const localNode: VirtualNode = {
    id: localIdentity.nodeId,
    name: 'Вы (Узел 0)',
    x: 165,
    y: 265,
    vx: 0,
    vy: 0,
    online: true,
    isGateway: false,
    isLocal: true,
    identity: localIdentity,
    seen: [],
    store: [],
    verifiedPeer: true,
  };

  const peers: VirtualNode[] = PEER_PRESETS.map((preset, idx) => ({
    id: peerIdentities[idx].nodeId,
    name: preset.name,
    x: preset.x,
    y: preset.y,
    vx: preset.vx,
    vy: preset.vy,
    online: preset.online,
    isGateway: preset.isGateway,
    isLocal: false,
    identity: peerIdentities[idx],
    seen: [],
    store: [],
    verifiedPeer: preset.verifiedPeer,
  }));

  return [localNode, ...peers];
}
