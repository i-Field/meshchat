import React, { useEffect, useMemo, useState } from 'react';
import {
  Radar,
  Bluetooth,
  ShieldCheck,
  ShieldAlert,
  MessageSquareLock,
  Cpu,
  Wifi,
  Globe,
  RefreshCw,
  ArrowUpDown,
} from 'lucide-react';
import { distanceBetween } from '../engine/meshNetwork';
import type { NativeBlePeer, NativeBridgeRuntime } from '../engine/nativeBleBridge';
import { getTranslations } from '../i18n/translations';
import type { DevicePlatform, LanguageCode, VirtualNode } from '../types/mesh';

interface DeviceScannerViewProps {
  nodes: VirtualNode[];
  localNode: VirtualNode | null;
  radioRadius: number;
  platform: DevicePlatform;
  lang: LanguageCode;
  nativeRuntime: NativeBridgeRuntime;
  nativeBlePeers: NativeBlePeer[];
  nativeBleStatus: { active: boolean; advertising: boolean; scanning: boolean };
  onStartNativeBle: () => void;
  onOpenNativeBuild: () => void;
  onToggleVerifyPeer: (peerId: string) => void;
  onOpenDmWithPeer: (peerId: string) => void;
  onPingPeer: (peer: VirtualNode) => Promise<number | null>;
}

interface RealBleDevice {
  id: string;
  name: string;
  connected: boolean;
  discoveredAt: number;
}

interface CapabilityCheck {
  label: string;
  available: boolean;
  note: string;
}

type ScannerFilter = 'all' | 'in-range' | 'gateways' | 'unverified';
type ScannerSort = 'rssi' | 'distance' | 'hops';

function computeShortestHopCount(
  source: VirtualNode | null,
  target: VirtualNode,
  allNodes: VirtualNode[],
  radius: number
): number | null {
  if (!source || !source.online || !target.online) return null;
  if (source.id === target.id) return 0;

  const visited = new Set<string>([source.id]);
  const queue: Array<{ node: VirtualNode; hops: number }> = [{ node: source, hops: 0 }];

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const next of allNodes) {
      if (!next.online || visited.has(next.id)) continue;
      if (distanceBetween(current.node, next) <= radius) {
        if (next.id === target.id) return current.hops + 1;
        visited.add(next.id);
        queue.push({ node: next, hops: current.hops + 1 });
      }
    }
  }
  return null;
}

export const DeviceScannerView: React.FC<DeviceScannerViewProps> = ({
  nodes,
  localNode,
  radioRadius,
  platform,
  lang,
  nativeRuntime,
  nativeBlePeers,
  nativeBleStatus,
  onStartNativeBle,
  onOpenNativeBuild,
  onToggleVerifyPeer,
  onOpenDmWithPeer,
  onPingPeer,
}) => {
  const t = getTranslations(lang);
  const [scanning, setScanning] = useState(false);
  const [scanTick, setScanTick] = useState(0);
  const [filter, setFilter] = useState<ScannerFilter>('all');
  const [sortBy, setSortBy] = useState<ScannerSort>('rssi');
  const [bleDevices, setBleDevices] = useState<RealBleDevice[]>([]);
  const [bleError, setBleError] = useState<string | null>(null);
  const [pingResults, setPingResults] = useState<Record<string, string>>({});

  const hasBle = typeof navigator !== 'undefined' && 'bluetooth' in navigator;

  const capabilities = useMemo<CapabilityCheck[]>(() => {
    const hasCrypto = typeof window !== 'undefined' && Boolean(window.crypto?.subtle);
    const hasRtc = typeof window !== 'undefined' && 'RTCPeerConnection' in window;
    const hasGeo = typeof navigator !== 'undefined' && 'geolocation' in navigator;
    const hasIdb = typeof window !== 'undefined' && 'indexedDB' in window;

    return [
      {
        label: 'Web Crypto (ECDSA + ECDH)',
        available: hasCrypto,
        note: hasCrypto ? t.smart.cryptoReady : 'HTTPS required',
      },
      {
        label: 'Web Bluetooth (BLE GATT)',
        available: hasBle,
        note: hasBle
          ? t.smart.bleReady
          : platform === 'ios'
          ? t.scanner.iosBleDesc
          : t.scanner.androidBleDesc,
      },
      {
        label: 'WebRTC DataChannel',
        available: hasRtc,
        note: hasRtc ? t.scanner.diagOk : t.scanner.diagNo,
      },
      {
        label: 'Geolocation + IndexedDB',
        available: hasGeo && hasIdb,
        note: hasGeo && hasIdb ? t.smart.cryptoReady : t.scanner.diagNo,
      },
    ];
  }, [hasBle, platform, t]);

  useEffect(() => {
    setScanTick((v) => v + 1);
  }, []);

  const handleRadioSweep = () => {
    setScanning(true);
    setTimeout(() => {
      setScanTick((v) => v + 1);
      setScanning(false);
    }, 450);
  };

  const handleRealBleScan = async () => {
    setBleError(null);
    const nav = navigator as Navigator & {
      bluetooth?: {
        requestDevice: (opts: {
          acceptAllDevices: boolean;
          optionalServices?: string[];
        }) => Promise<{ id: string; name?: string; gatt?: { connected: boolean } }>;
      };
    };

    if (!nav.bluetooth) {
      setBleError(platform === 'ios' ? t.scanner.iosBleDesc : t.scanner.androidBleDesc);
      return;
    }

    try {
      const device = await nav.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: ['battery_service', 'device_information'],
      });
      setBleDevices((prev) => {
        const exists = prev.some((d) => d.id === device.id);
        const entry: RealBleDevice = {
          id: device.id,
          name: device.name || 'BLE Device',
          connected: Boolean(device.gatt?.connected),
          discoveredAt: Date.now(),
        };
        return exists ? prev.map((d) => (d.id === device.id ? entry : d)) : [entry, ...prev];
      });
    } catch (err) {
      if (err instanceof Error && err.name !== 'NotFoundError') {
        setBleError(`BLE: ${err.message}`);
      }
    }
  };

  const handlePing = async (peer: VirtualNode) => {
    setPingResults((prev) => ({ ...prev, [peer.id]: t.scanner.checking }));
    const ms = await onPingPeer(peer);
    setPingResults((prev) => ({
      ...prev,
      [peer.id]: ms !== null ? `${ms} ms` : t.scanner.unreachable,
    }));
  };

  const scannedPeers = useMemo(() => {
    const peers = nodes.filter((n) => !n.isLocal);
    const enriched = peers.map((peer, idx) => {
      const dist = localNode ? Math.round(distanceBetween(localNode, peer)) : 999;
      const inDirectRange = peer.online && Boolean(localNode?.online) && dist <= radioRadius;
      const hops = computeShortestHopCount(localNode, peer, nodes, radioRadius);

      const jitter = ((scanTick * 7 + idx * 13) % 5) - 2;
      const rssi = !peer.online
        ? -120
        : Math.max(-105, Math.min(-36, Math.round(-40 - 28 * Math.log10(Math.max(1, dist / 30)) + jitter)));
      const snr = !peer.online ? -20 : Math.max(-8, Math.min(14, Math.round((rssi + 95) / 4)));

      return { peer, dist, inDirectRange, hops, rssi, snr };
    });

    const filtered = enriched.filter((item) => {
      if (filter === 'in-range') return item.inDirectRange || item.hops !== null;
      if (filter === 'gateways') return item.peer.isGateway;
      if (filter === 'unverified') return !item.peer.verifiedPeer;
      return true;
    });

    return filtered.sort((a, b) => {
      if (sortBy === 'distance') return a.dist - b.dist;
      if (sortBy === 'hops') return (a.hops ?? 99) - (b.hops ?? 99);
      return b.rssi - a.rssi;
    });
  }, [nodes, localNode, radioRadius, scanTick, filter, sortBy]);

  const currentUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://meshchat.qx420.workers.dev';

  const isNative = nativeRuntime !== 'web-only';

  return (
    <div className="space-y-5">
      {/* Native Phone-to-Phone Dual-Role BLE Mesh Card */}
      <div className="bg-[#111720] border border-[#2DD4BF]/30 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-[#2DD4BF] flex items-center gap-2">
              <Bluetooth className="w-4 h-4" />
              {nativeRuntime === 'ios-native'
                ? 'Native iOS CoreBluetooth (Central + Peripheral)'
                : nativeRuntime === 'android-native'
                ? 'Native Android BLE Mesh (Central + Peripheral)'
                : lang === 'uk'
                ? 'Прямий BLE телефон-телефон (без плати)'
                : lang === 'en'
                ? 'Phone-to-Phone BLE Mesh (No Hardware Board)'
                : 'Прямой BLE телефон-телефон (без внешней платы)'}
            </div>
            <div className="text-[11px] text-slate-400">
              {isNative
                ? `Advertising: ${nativeBleStatus.advertising ? 'ON' : 'WAIT'} · Scanning: ${
                    nativeBleStatus.scanning ? 'ON' : 'WAIT'
                  } · Peers: ${nativeBlePeers.length}`
                : lang === 'en'
                ? 'Browsers cannot advertise BLE Peripheral mode. Install the native shell (APK / IPA) built via GitHub Actions for direct phone-to-phone mesh.'
                : lang === 'uk'
                ? 'Браузери не вміють роздавати BLE Peripheral. Для прямого чату телефон-телефон без інтернету встановіть APK / IPA.'
                : 'Браузеры не умеют раздавать BLE Peripheral. Для прямого чата телефон-телефон без интернета и платы установите нативный APK / IPA.'}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isNative && (
              <button
                type="button"
                onClick={onStartNativeBle}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-semibold bg-[#2DD4BF] text-[#0B0F14] hover:bg-[#5EEAD4] cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {lang === 'en' ? 'Restart BLE Mesh' : 'Перезапустить BLE'}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenNativeBuild}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium bg-[#171F2B] text-slate-100 border border-cyan-400/30 hover:border-[#2DD4BF]/60 cursor-pointer whitespace-nowrap"
            >
              {lang === 'en' ? 'APK / IPA Code & CI' : lang === 'uk' ? 'Файли APK / IPA' : 'Сборка APK / IPA'}
            </button>
          </div>
        </div>

        {nativeBlePeers.length > 0 && (
          <div className="divide-y divide-white/8 border-t border-white/8 pt-2">
            {nativeBlePeers.map((peer) => (
              <div key={peer.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <span className="font-medium text-slate-100">{peer.name}</span>
                  <span className="ml-2 font-mono text-slate-400 text-[11px]">{peer.id}</span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[11px] shrink-0">
                  <span className="text-slate-300">{peer.rssi} dBm</span>
                  <span className={peer.connected ? 'text-emerald-400' : 'text-amber-400'}>
                    {peer.connected ? t.scanner.gattConnected : t.scanner.discovered}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Adaptive iOS / Android BLE Quick Launcher */}
      <div className="bg-[#111720] border border-sky-400/25 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-slate-100">
            {platform === 'ios' ? t.scanner.iosMode : t.scanner.androidMode}
          </div>
          <div className="text-[11px] text-slate-400">
            {hasBle
              ? t.scanner.bleReadyDesc
              : platform === 'ios'
              ? t.scanner.iosBleDesc
              : t.scanner.androidBleDesc}
          </div>
        </div>
        {!hasBle && platform === 'ios' && (
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`bluefy://open?url=${encodeURIComponent(currentUrl)}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-semibold bg-sky-400 text-[#05080d] whitespace-nowrap"
            >
              {t.scanner.openBluefy}
            </a>
            <a
              href="https://apps.apple.com/app/id1492822055"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium bg-[#171F2B] text-slate-200 border border-white/12 whitespace-nowrap"
            >
              App Store
            </a>
          </div>
        )}
        {!hasBle && platform === 'android' && (
          <a
            href={currentUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-semibold bg-sky-400 text-[#05080d] whitespace-nowrap"
          >
            {t.scanner.openChrome}
          </a>
        )}
      </div>

      {/* Scanner Control Header */}
      <div className="bg-[#111720] border border-white/8 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Radar className={`w-4 h-4 text-[#2DD4BF] ${scanning ? 'animate-spin' : ''}`} />
            {t.scanner.title}
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">{t.scanner.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRealBleScan}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-medium bg-[#171F2B] text-slate-100 border border-white/12 hover:border-white/25 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Bluetooth className="w-3.5 h-3.5 text-sky-400" />
            {t.scanner.realBleBtn}
          </button>

          <button
            type="button"
            onClick={handleRadioSweep}
            disabled={scanning}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold bg-[#2DD4BF] text-[#0B0F14] hover:bg-[#5EEAD4] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
            {scanning ? t.scanner.scanningBtn : t.scanner.scanBtn}
          </button>
        </div>
      </div>

      {bleError && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3.5 text-xs text-amber-200 leading-relaxed">
          {bleError}
        </div>
      )}

      {bleDevices.length > 0 && (
        <div className="bg-[#111720] border border-sky-500/30 rounded-xl p-4 space-y-2.5">
          <div className="text-xs font-semibold text-sky-300 flex items-center gap-2">
            <Bluetooth className="w-4 h-4" />
            {t.scanner.foundBle} ({bleDevices.length})
          </div>
          <div className="divide-y divide-white/8">
            {bleDevices.map((d) => (
              <div key={d.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-medium text-slate-100">{d.name}</span>
                  <span className="ml-2 font-mono text-slate-400">{d.id}</span>
                </div>
                <span className="font-mono text-sky-400">
                  {d.connected ? t.scanner.gattConnected : t.scanner.discovered}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter & Sort Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#111720] rounded-lg border border-white/8">
          {(
            [
              { id: 'all', label: t.scanner.filterAll },
              { id: 'in-range', label: t.scanner.filterInRange },
              { id: 'gateways', label: t.scanner.filterGateways },
              { id: 'unverified', label: t.scanner.filterUnverified },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 min-h-[34px] rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                filter === f.id ? 'bg-[#171F2B] text-[#2DD4BF]' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
          <label htmlFor="scanner-sort" className="text-slate-400">
            {t.scanner.sortLabel}
          </label>
          <select
            id="scanner-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as ScannerSort)}
            className="h-9 px-2.5 rounded-lg bg-[#111720] border border-white/12 text-xs text-slate-200 focus:outline-none focus:border-[#2DD4BF]"
          >
            <option value="rssi">{t.scanner.sortRssi}</option>
            <option value="distance">{t.scanner.sortDistance}</option>
            <option value="hops">{t.scanner.sortHops}</option>
          </select>
        </div>
      </div>

      {/* Discovered Mesh Peers */}
      <div className="bg-[#111720] border border-white/8 rounded-xl divide-y divide-white/8">
        {scannedPeers.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">{t.scanner.noPeers}</div>
        ) : (
          scannedPeers.map(({ peer, dist, inDirectRange, hops, rssi, snr }) => {
            const signalQuality = !peer.online
              ? { label: t.scanner.sigOffline, cls: 'text-red-400' }
              : rssi >= -65
              ? { label: t.scanner.sigGreat, cls: 'text-emerald-400' }
              : rssi >= -82
              ? { label: t.scanner.sigMedium, cls: 'text-[#2DD4BF]' }
              : { label: t.scanner.sigWeak, cls: 'text-amber-400' };

            return (
              <div
                key={peer.id}
                className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-white/[0.02]"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-100">{peer.name}</span>
                    <span className="text-xs font-mono text-slate-400 tabular-nums">{peer.id}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className={`text-xs font-medium ${signalQuality.cls}`}>{signalQuality.label}</span>
                    {peer.isGateway && (
                      <>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className="inline-flex items-center gap-1 text-xs text-amber-400">
                          <Globe className="w-3.5 h-3.5" />
                          {t.scanner.gatewayKv}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-slate-400 tabular-nums">
                    <span>RSSI: {peer.online ? `${rssi} dBm` : '—'}</span>
                    <span>SNR: {peer.online ? `${snr} dB` : '—'}</span>
                    <span>
                      {dist} {t.scanner.distUnit}
                    </span>
                    <span>
                      {t.scanner.routeLabel}{' '}
                      {inDirectRange
                        ? t.scanner.routeDirect
                        : hops !== null
                        ? `${t.scanner.routeMesh} (${hops})`
                        : peer.isGateway
                        ? t.scanner.routeKv
                        : t.scanner.routeOutOfRange}
                    </span>
                    {pingResults[peer.id] && <span className="text-[#2DD4BF]">RTT: {pingResults[peer.id]}</span>}
                  </div>

                  <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                    {t.scanner.fingerprint}: {peer.identity.fingerprint}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handlePing(peer)}
                    disabled={!peer.online}
                    className="h-10 px-3 rounded-lg bg-[#0B0F14] border border-white/12 text-xs font-medium text-slate-200 hover:border-white/25 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Wifi className="w-3.5 h-3.5 text-[#2DD4BF]" />
                    {t.scanner.ping}
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleVerifyPeer(peer.id)}
                    className={`h-10 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                      peer.verifiedPeer
                        ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                        : 'bg-amber-500/12 border-amber-500/30 text-amber-300'
                    }`}
                  >
                    {peer.verifiedPeer ? (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {t.scanner.verified}
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="w-3.5 h-3.5" />
                        {t.scanner.verifyKey}
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenDmWithPeer(peer.id)}
                    className="h-10 px-3.5 rounded-lg bg-[#171F2B] border border-[#2DD4BF]/30 text-xs font-medium text-[#2DD4BF] hover:bg-[#2DD4BF]/15 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageSquareLock className="w-3.5 h-3.5" />
                    DM
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Hardware / Browser Capabilities Matrix */}
      <div className="bg-[#111720] border border-white/8 rounded-xl p-4 space-y-3">
        <h4 className="text-xs font-semibold text-slate-200 flex items-center gap-2">
          <Cpu className="w-4 h-4 text-[#2DD4BF]" />
          {t.scanner.diagTitle}
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {capabilities.map((cap) => (
            <div
              key={cap.label}
              className="bg-[#0B0F14] border border-white/6 rounded-lg p-3 flex items-start justify-between gap-3"
            >
              <div>
                <div className="text-xs font-medium text-slate-200">{cap.label}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{cap.note}</div>
              </div>
              <span
                className={`text-[11px] font-mono shrink-0 ${
                  cap.available ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {cap.available ? t.scanner.diagOk : t.scanner.diagNo}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
