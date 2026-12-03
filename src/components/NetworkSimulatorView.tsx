import React, { useEffect, useRef, useState } from 'react';
import { Globe, Play, Pause, RefreshCw, Wifi, WifiOff, ArrowLeftRight, Move, Radar, Network, Volume2 } from 'lucide-react';
import { CANVAS_HEIGHT, CANVAS_WIDTH, getNeighbors } from '../engine/meshNetwork';
import type { AcousticBand } from '../engine/acousticModem';
import type { NativeBlePeer, NativeBridgeRuntime } from '../engine/nativeBleBridge';
import type { WifiP2pPeer } from '../engine/offlineWebRtc';
import type { WebBleConnectedNode } from '../engine/webBleClient';
import { getLocaleForLang, getTranslations } from '../i18n/translations';
import type { ActiveTransmission, DevicePlatform, LanguageCode, RelayState, VirtualNode } from '../types/mesh';
import { DeviceScannerView } from './DeviceScannerView';
import { OfflineTransportsPanel } from './OfflineTransportsPanel';

interface NetworkSimulatorViewProps {
  nodes: VirtualNode[];
  radioRadius: number;
  platform: DevicePlatform;
  lang: LanguageCode;
  nativeRuntime: NativeBridgeRuntime;
  nativeBlePeers: NativeBlePeer[];
  nativeBleStatus: { active: boolean; advertising: boolean; scanning: boolean };
  onStartNativeBle: () => void;
  onOpenNativeBuild: () => void;
  subView: 'topology' | 'scanner' | 'transports';
  onChangeSubView: (view: 'topology' | 'scanner' | 'transports') => void;
  // Offline transports props
  webBleSupported: boolean;
  webBleNodes: WebBleConnectedNode[];
  onConnectWebBle: () => Promise<void>;
  onDisconnectWebBle: (id: string) => void;
  acousticListening: boolean;
  acousticBand: AcousticBand;
  acousticMicLevel: number;
  acousticRxProgress: { received: number; total: number };
  acousticTxProgress: number | null;
  autoBroadcastAudio: boolean;
  onToggleAutoBroadcastAudio: () => void;
  onChangeAcousticBand: (band: AcousticBand) => void;
  onToggleAcousticListen: () => Promise<void>;
  onSendAcousticText: (text: string) => Promise<void>;
  webrtcSupported: boolean;
  wifiPeers: WifiP2pPeer[];
  onCreateOffer: () => Promise<{ sessionId: string; token: string }>;
  onAcceptOffer: (offerToken: string) => Promise<{ sessionId: string; answerToken: string }>;
  onCompleteAnswer: (sessionId: string, answerToken: string) => Promise<void>;
  onDisconnectWifiPeer: (sessionId: string) => void;
  onChangeRadioRadius: (radius: number) => void;
  moving: boolean;
  onToggleMoving: () => void;
  onToggleOnline: (nodeId: string) => void;
  onToggleGateway: (nodeId: string) => void;
  onMoveNode: (nodeId: string, x: number, y: number) => void;
  onFlushAllStores: () => Promise<void>;
  activeTransmissions: ActiveTransmission[];
  relayState: RelayState;
  onChangeRelayEndpoint: (endpoint: string) => void;
  onSyncRelay: () => Promise<void>;
  onToggleVerifyPeer: (peerId: string) => void;
  onOpenDmWithPeer: (peerId: string) => void;
  onPingPeer: (peer: VirtualNode) => Promise<number | null>;
}

export const NetworkSimulatorView: React.FC<NetworkSimulatorViewProps> = ({
  nodes,
  radioRadius,
  platform,
  lang,
  nativeRuntime,
  nativeBlePeers,
  nativeBleStatus,
  onStartNativeBle,
  onOpenNativeBuild,
  subView,
  onChangeSubView,
  webBleSupported,
  webBleNodes,
  onConnectWebBle,
  onDisconnectWebBle,
  acousticListening,
  acousticBand,
  acousticMicLevel,
  acousticRxProgress,
  acousticTxProgress,
  autoBroadcastAudio,
  onToggleAutoBroadcastAudio,
  onChangeAcousticBand,
  onToggleAcousticListen,
  onSendAcousticText,
  webrtcSupported,
  wifiPeers,
  onCreateOffer,
  onAcceptOffer,
  onCompleteAnswer,
  onDisconnectWifiPeer,
  onChangeRadioRadius,
  moving,
  onToggleMoving,
  onToggleOnline,
  onToggleGateway,
  onMoveNode,
  onFlushAllStores,
  activeTransmissions,
  relayState,
  onChangeRelayEndpoint,
  onSyncRelay,
  onToggleVerifyPeer,
  onOpenDmWithPeer,
  onPingPeer,
}) => {
  const t = getTranslations(lang);
  const locale = getLocaleForLang(lang);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const draggingIdRef = useRef<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  useEffect(() => {
    let rafId = 0;

    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const targetW = CANVAS_WIDTH * dpr;
      const targetH = CANVAS_HEIGHT * dpr;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      ctx.fillStyle = '#0B0F14';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= CANVAS_WIDTH; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, CANVAS_HEIGHT);
        ctx.stroke();
      }
      for (let gy = 0; gy <= CANVAS_HEIGHT; gy += 48) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(CANVAS_WIDTH, gy);
        ctx.stroke();
      }

      for (const node of nodes) {
        if (!node.online) continue;
        ctx.beginPath();
        ctx.arc(node.x, node.y, radioRadius, 0, Math.PI * 2);
        ctx.strokeStyle = node.isLocal ? 'rgba(45, 212, 191, 0.14)' : 'rgba(148, 163, 184, 0.06)';
        ctx.lineWidth = node.isLocal ? 1.5 : 1;
        ctx.stroke();
      }

      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        if (!a.online) continue;
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          if (!b.online) continue;
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist <= radioRadius) {
            const strength = 1 - dist / radioRadius;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle =
              a.isLocal || b.isLocal
                ? `rgba(45, 212, 191, ${0.22 + strength * 0.35})`
                : `rgba(148, 163, 184, ${0.14 + strength * 0.25})`;
            ctx.lineWidth = a.isLocal || b.isLocal ? 1.75 : 1.25;
            ctx.stroke();
          }
        }
      }

      const gateways = nodes.filter((n) => n.online && n.isGateway);
      if (gateways.length >= 2) {
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < gateways.length - 1; i++) {
          ctx.beginPath();
          ctx.moveTo(gateways[i].x, gateways[i].y);
          ctx.lineTo(gateways[i + 1].x, gateways[i + 1].y);
          ctx.stroke();
        }
        ctx.restore();
      }

      const now = performance.now();
      for (const tx of activeTransmissions) {
        const elapsed = now - tx.startedAt;
        const progress = Math.min(1, Math.max(0, elapsed / tx.durationMs));
        if (progress >= 1) continue;

        const px = tx.fromX + (tx.toX - tx.fromX) * progress;
        const py = tx.fromY + (tx.toY - tx.fromY) * progress;

        const color =
          tx.priority === 'sos' ? '#EF4444' : tx.priority === 'dm' ? '#60A5FA' : '#2DD4BF';

        ctx.beginPath();
        ctx.moveTo(tx.fromX, tx.fromY);
        ctx.lineTo(px, py);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      }

      for (const node of nodes) {
        const isSelected = selectedNodeId === node.id;
        const radius = node.isLocal ? 15 : 12;

        ctx.beginPath();
        ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
        if (!node.online) {
          ctx.fillStyle = '#1E293B';
        } else if (node.isLocal) {
          ctx.fillStyle = '#2DD4BF';
        } else if (node.isGateway) {
          ctx.fillStyle = '#F59E0B';
        } else {
          ctx.fillStyle = '#38BDF8';
        }
        ctx.fill();

        ctx.beginPath();
        ctx.arc(node.x, node.y, radius + 3, 0, Math.PI * 2);
        ctx.strokeStyle = isSelected
          ? '#FFFFFF'
          : node.online
          ? 'rgba(255,255,255,0.22)'
          : 'rgba(239,68,68,0.45)';
        ctx.lineWidth = isSelected ? 2 : 1.25;
        ctx.stroke();

        if (node.store.length > 0) {
          ctx.beginPath();
          ctx.arc(node.x + radius + 2, node.y - radius - 2, 8, 0, Math.PI * 2);
          ctx.fillStyle = '#F59E0B';
          ctx.fill();
          ctx.fillStyle = '#0B0F14';
          ctx.font = '600 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(node.store.length), node.x + radius + 2, node.y - radius - 2);
        }

        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.font = '600 12px "DM Sans", sans-serif';
        ctx.fillStyle = node.online ? '#E6EDF3' : '#64748B';
        const tag = node.isGateway ? `${node.name} [GW]` : node.name;
        ctx.fillText(tag, node.x, node.y + radius + 7);

        ctx.font = '400 10px "JetBrains Mono", monospace';
        ctx.fillStyle = '#94A3B8';
        ctx.fillText(node.id, node.x, node.y + radius + 22);
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [nodes, radioRadius, activeTransmissions, selectedNodeId]);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_WIDTH / rect.width;
    const scaleY = CANVAS_HEIGHT / rect.height;
    return {
      x: Math.max(24, Math.min(CANVAS_WIDTH - 24, (clientX - rect.left) * scaleX)),
      y: Math.max(24, Math.min(CANVAS_HEIGHT - 24, (clientY - rect.top) * scaleY)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = toCanvasCoords(e.clientX, e.clientY);
    const hit = nodes.find((n) => Math.hypot(n.x - pt.x, n.y - pt.y) <= 24);
    if (hit) {
      draggingIdRef.current = hit.id;
      setSelectedNodeId(hit.id);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingIdRef.current) return;
    const pt = toCanvasCoords(e.clientX, e.clientY);
    onMoveNode(draggingIdRef.current, pt.x, pt.y);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingIdRef.current) {
      draggingIdRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const totalBuffered = nodes.reduce((sum, n) => sum + n.store.length, 0);
  const localNode = nodes.find((n) => n.isLocal) || null;

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6 space-y-5">
      {/* Sub-mode switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#111720] rounded-xl border border-white/8">
          <button
            type="button"
            onClick={() => onChangeSubView('topology')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              subView === 'topology' ? 'bg-[#171F2B] text-[#2DD4BF]' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Network className="w-3.5 h-3.5" />
            {t.nodes.tabTopology}
          </button>
          <button
            type="button"
            onClick={() => onChangeSubView('scanner')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              subView === 'scanner' ? 'bg-[#171F2B] text-[#2DD4BF]' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Radar className="w-3.5 h-3.5" />
            {t.nodes.tabScanner}
          </button>
          <button
            type="button"
            onClick={() => onChangeSubView('transports')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              subView === 'transports' ? 'bg-[#171F2B] text-[#2DD4BF]' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            {lang === 'uk'
              ? 'Офлайн-канали (BLE · Звук · Wi-Fi)'
              : lang === 'en'
              ? 'Offline Links (BLE · Audio · Wi-Fi)'
              : 'Офлайн-каналы (BLE · Звук · Wi-Fi)'}
            {(webBleNodes.length > 0 ||
              acousticListening ||
              wifiPeers.some((p) => p.state === 'open')) && (
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
            )}
          </button>
        </div>
      </div>

      {subView === 'transports' ? (
        <OfflineTransportsPanel
          lang={lang}
          platform={platform}
          identity={localNode?.identity || null}
          webBleSupported={webBleSupported}
          webBleNodes={webBleNodes}
          onConnectWebBle={onConnectWebBle}
          onDisconnectWebBle={onDisconnectWebBle}
          acousticListening={acousticListening}
          acousticBand={acousticBand}
          acousticMicLevel={acousticMicLevel}
          acousticRxProgress={acousticRxProgress}
          acousticTxProgress={acousticTxProgress}
          autoBroadcastAudio={autoBroadcastAudio}
          onToggleAutoBroadcastAudio={onToggleAutoBroadcastAudio}
          onChangeAcousticBand={onChangeAcousticBand}
          onToggleAcousticListen={onToggleAcousticListen}
          onSendAcousticText={onSendAcousticText}
          webrtcSupported={webrtcSupported}
          wifiPeers={wifiPeers}
          onCreateOffer={onCreateOffer}
          onAcceptOffer={onAcceptOffer}
          onCompleteAnswer={onCompleteAnswer}
          onDisconnectWifiPeer={onDisconnectWifiPeer}
        />
      ) : subView === 'scanner' ? (
        <DeviceScannerView
          nodes={nodes}
          localNode={localNode}
          radioRadius={radioRadius}
          platform={platform}
          lang={lang}
          nativeRuntime={nativeRuntime}
          nativeBlePeers={nativeBlePeers}
          nativeBleStatus={nativeBleStatus}
          onStartNativeBle={onStartNativeBle}
          onOpenNativeBuild={onOpenNativeBuild}
          onToggleVerifyPeer={onToggleVerifyPeer}
          onOpenDmWithPeer={onOpenDmWithPeer}
          onPingPeer={onPingPeer}
        />
      ) : (
        <>
          <div className="bg-[#111720] border border-white/8 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-3">
                <label htmlFor="radius-slider" className="text-xs font-medium text-slate-300 whitespace-nowrap">
                  {t.nodes.radius}:{' '}
                  <span className="font-mono tabular-nums text-[#2DD4BF]">{radioRadius} m</span>
                </label>
                <input
                  id="radius-slider"
                  type="range"
                  min={130}
                  max={420}
                  step={10}
                  value={radioRadius}
                  onChange={(e) => onChangeRadioRadius(Number(e.target.value))}
                  className="w-28 sm:w-36 accent-[#2DD4BF] cursor-pointer"
                />
              </div>

              <button
                type="button"
                onClick={onToggleMoving}
                className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  moving
                    ? 'bg-[#2DD4BF]/15 border-[#2DD4BF]/40 text-[#2DD4BF]'
                    : 'bg-[#0B0F14] border-white/12 text-slate-300 hover:border-white/25'
                }`}
              >
                {moving ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {moving ? t.nodes.pauseMove : t.nodes.startMove}
              </button>

              {localNode && (
                <button
                  type="button"
                  onClick={() => onToggleGateway(localNode.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    localNode.isGateway
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                      : 'bg-[#0B0F14] border-white/12 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  {localNode.isGateway ? t.nodes.youAreGateway : t.nodes.becomeGateway}
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onFlushAllStores}
                disabled={totalBuffered === 0}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg text-xs font-medium bg-[#171F2B] text-slate-200 border border-white/10 hover:border-white/20 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                {t.nodes.flushSfCache} ({totalBuffered})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <div className="xl:col-span-7 bg-[#111720] border border-white/8 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-white/8 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5 text-slate-200 font-medium">
                  <Move className="w-3.5 h-3.5 text-[#2DD4BF]" />
                  {t.nodes.canvasTitle}
                </span>
                <span className="font-mono tabular-nums">{t.nodes.canvasLegend}</span>
              </div>

              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="w-full h-auto block touch-none cursor-grab active:cursor-grabbing"
              />
            </div>

            <div className="xl:col-span-5 space-y-5">
              <div className="bg-[#111720] border border-white/8 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                    <Globe className="w-4 h-4 text-amber-400" />
                    {t.nodes.relayTitle}
                  </h3>
                  <span className="text-xs font-mono text-slate-400 tabular-nums">
                    {relayState.mode === 'cloudflare-kv' ? t.nodes.relayWorkerApi : t.nodes.relayLocalMock}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="relay-endpoint" className="block text-xs text-slate-400">
                    {t.nodes.relayUrlLabel}
                  </label>
                  <input
                    id="relay-endpoint"
                    type="url"
                    value={relayState.endpoint}
                    onChange={(e) => onChangeRelayEndpoint(e.target.value)}
                    placeholder="https://meshchat.qx420.workers.dev"
                    className="w-full h-10 px-3 rounded-lg bg-[#0B0F14] border border-white/12 text-xs font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-[#2DD4BF]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="text-xs font-mono text-slate-400 tabular-nums">
                    {t.nodes.inKv}: {relayState.storedCount}
                    {relayState.lastSyncAt && (
                      <>
                        {' '}
                        · {t.nodes.syncedAt}{' '}
                        {new Date(relayState.lastSyncAt).toLocaleTimeString(locale, {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={onSyncRelay}
                    disabled={relayState.syncing}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold bg-amber-500 text-[#0B0F14] hover:bg-amber-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    {relayState.syncing ? t.nodes.syncing : t.nodes.syncBtn}
                  </button>
                </div>

                {relayState.lastError && (
                  <p className="text-xs text-red-400">
                    {t.nodes.relayError}: {relayState.lastError}
                  </p>
                )}
              </div>

              <div className="bg-[#111720] border border-white/8 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-100">{t.nodes.visibleNodes}</h3>
                  <span className="text-xs font-mono text-slate-400 tabular-nums">
                    {t.nodes.onlineCount}: {nodes.filter((n) => n.online).length}/{nodes.length}
                  </span>
                </div>

                <div className="divide-y divide-white/6">
                  {nodes.map((node) => {
                    const neighbors = getNeighbors(node, nodes, radioRadius);
                    return (
                      <div
                        key={node.id}
                        className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.02]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-slate-100 truncate">{node.name}</span>
                            <span className="text-xs font-mono text-slate-400 tabular-nums">{node.id}</span>
                          </div>
                          <div className="text-xs text-slate-400 font-mono tabular-nums mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span className={node.online ? 'text-emerald-400' : 'text-red-400'}>
                              {node.online ? t.dm.online : t.dm.offline}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {t.nodes.neighborsCount}: {neighbors.length}
                            </span>
                            {node.store.length > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-amber-400">S&amp;F: {node.store.length}</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onToggleGateway(node.id)}
                            className={`min-h-[40px] min-w-[40px] px-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer inline-flex items-center justify-center gap-1 ${
                              node.isGateway
                                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                                : 'bg-[#0B0F14] border-white/10 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            <Globe className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">{t.nodes.gatewayShort}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onToggleOnline(node.id)}
                            title={node.online ? t.nodes.toggleOffline : t.nodes.toggleOnline}
                            className={`min-h-[40px] min-w-[40px] px-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer inline-flex items-center justify-center ${
                              node.online
                                ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
                                : 'bg-red-500/12 border-red-500/30 text-red-300 hover:bg-red-500/20'
                            }`}
                          >
                            {node.online ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
