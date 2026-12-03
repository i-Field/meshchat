import React from 'react';
import {
  X,
  Radio,
  Wifi,
  WifiOff,
  Globe,
  RefreshCw,
  KeyRound,
  AlertTriangle,
  SlidersHorizontal,
  Bluetooth,
  Volume2,
} from 'lucide-react';
import type { LanguageCode, RelayState, VirtualNode } from '../types/mesh';

interface MeshHubModalProps {
  open: boolean;
  onClose: () => void;
  localNode: VirtualNode | null;
  neighborCount: number;
  bleLinksCount: number;
  wifiLinksCount: number;
  acousticListening: boolean;
  relayState: RelayState;
  lang: LanguageCode;
  onToggleOnline: () => void;
  onToggleGateway: () => void;
  onSyncRelay: () => void;
  onFlushStore: () => void;
  onAnnounceIdentity: () => void;
  onOpenTransports: () => void;
  onOpenSos: () => void;
  onOpenSmartSetup: () => void;
}

export const MeshHubModal: React.FC<MeshHubModalProps> = ({
  open,
  onClose,
  localNode,
  neighborCount,
  bleLinksCount,
  wifiLinksCount,
  acousticListening,
  relayState,
  lang,
  onToggleOnline,
  onToggleGateway,
  onSyncRelay,
  onFlushStore,
  onAnnounceIdentity,
  onOpenTransports,
  onOpenSos,
  onOpenSmartSetup,
}) => {
  if (!open) return null;

  const isRu = lang === 'ru' || lang === 'uk';
  const online = localNode?.online ?? true;
  const isGateway = localNode?.isGateway ?? false;
  const storeCount = localNode?.store.length ?? 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="meshchat Control Hub"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-[#0E131A] border border-cyan-400/25 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden pb-safe-bottom sm:pb-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between bg-[#111720]">
          <div className="flex items-center gap-2.5">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                online
                  ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
                  : 'bg-red-400'
              }`}
            />
            <div>
              <h2 className="font-display text-sm font-bold text-slate-100 tracking-tight">
                meshchat · {isRu ? 'Центр узла' : 'Node Hub'}
              </h2>
              <p className="text-[11px] font-mono text-[#2DD4BF] tabular-nums">
                {localNode?.id || 'NODE'} · {isRu ? 'соседей' : 'peers'}: {neighborCount}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-slate-100 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {/* Active Links Strip */}
          <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
            <div className="px-2.5 py-2 rounded-lg bg-[#141B24] border border-white/8 flex items-center gap-1.5">
              <Bluetooth className={`w-3.5 h-3.5 ${bleLinksCount > 0 ? 'text-sky-400' : 'text-slate-500'}`} />
              <span className="text-slate-300">BLE: {bleLinksCount}</span>
            </div>
            <div className="px-2.5 py-2 rounded-lg bg-[#141B24] border border-white/8 flex items-center gap-1.5">
              <Wifi className={`w-3.5 h-3.5 ${wifiLinksCount > 0 ? 'text-emerald-400' : 'text-slate-500'}`} />
              <span className="text-slate-300">Wi-Fi: {wifiLinksCount}</span>
            </div>
            <div className="px-2.5 py-2 rounded-lg bg-[#141B24] border border-white/8 flex items-center gap-1.5">
              <Volume2 className={`w-3.5 h-3.5 ${acousticListening ? 'text-violet-400' : 'text-slate-500'}`} />
              <span className="text-slate-300">{acousticListening ? 'RX ON' : 'Audio'}</span>
            </div>
          </div>

          {/* Primary Radio & Gateway Switches */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleOnline}
              className={`h-11 px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                online
                  ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300'
                  : 'bg-red-500/12 border-red-500/35 text-red-300'
              }`}
            >
              {online ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
              {online ? (isRu ? 'Радио: Вкл' : 'Radio: Online') : isRu ? 'Радио: Выкл' : 'Radio: Offline'}
            </button>

            <button
              type="button"
              onClick={onToggleGateway}
              className={`h-11 px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                isGateway
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-[#171F2B] border-white/10 text-slate-300'
              }`}
            >
              <Globe className="w-4 h-4" />
              {isGateway ? (isRu ? 'Шлюз: Вкл' : 'Gateway: On') : isRu ? 'Шлюз: Выкл' : 'Gateway: Off'}
            </button>
          </div>

          {/* Quick Mesh Operations */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                onSyncRelay();
              }}
              disabled={relayState.syncing}
              className="w-full h-10 px-3 rounded-xl bg-[#171F2B] hover:bg-[#1E293B] border border-white/10 text-xs font-medium text-slate-100 flex items-center justify-between cursor-pointer disabled:opacity-50"
            >
              <span className="inline-flex items-center gap-2">
                <RefreshCw className={`w-3.5 h-3.5 text-[#2DD4BF] ${relayState.syncing ? 'animate-spin' : ''}`} />
                {isRu ? 'Синхронизировать Cloudflare KV' : 'Sync Cloudflare KV Relay'}
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                {relayState.storedCount} pkt
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onFlushStore();
              }}
              className="w-full h-10 px-3 rounded-xl bg-[#171F2B] hover:bg-[#1E293B] border border-white/10 text-xs font-medium text-slate-100 flex items-center justify-between cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Radio className="w-3.5 h-3.5 text-amber-300" />
                {isRu ? 'Отправить очередь Store-and-Forward' : 'Flush Store-and-Forward Queue'}
              </span>
              <span className="font-mono text-[11px] text-amber-300">{storeCount}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onAnnounceIdentity();
                onClose();
              }}
              className="w-full h-10 px-3 rounded-xl bg-[#171F2B] hover:bg-[#1E293B] border border-white/10 text-xs font-medium text-slate-100 flex items-center justify-between cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <KeyRound className="w-3.5 h-3.5 text-sky-300" />
                {isRu ? 'Разослать мой ключ (E2E Handshake)' : 'Broadcast My Key (E2E Handshake)'}
              </span>
              <span className="font-mono text-[11px] text-sky-300">ECDH</span>
            </button>
          </div>

          {/* Fast Navigation */}
          <div className="grid grid-cols-3 gap-2 pt-1 border-t border-white/8">
            <button
              type="button"
              onClick={() => {
                onOpenTransports();
                onClose();
              }}
              className="h-10 px-2 rounded-xl bg-[#2DD4BF]/12 border border-[#2DD4BF]/35 text-[#2DD4BF] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5" />
              {isRu ? 'Каналы' : 'Links'}
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenSmartSetup();
                onClose();
              }}
              className="h-10 px-2 rounded-xl bg-sky-500/12 border border-sky-400/35 text-sky-300 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {isRu ? 'Авто' : 'Smart'}
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenSos();
                onClose();
              }}
              className="h-10 px-2 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              SOS
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
