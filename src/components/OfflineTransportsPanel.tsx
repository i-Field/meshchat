import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {
  Bluetooth,
  Camera,
  Check,
  Copy,
  Mic,
  MicOff,
  QrCode,
  Send,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
import type { AcousticBand } from '../engine/acousticModem';
import type { WebBleConnectedNode } from '../engine/webBleClient';
import type { WifiP2pPeer } from '../engine/offlineWebRtc';
import type { DevicePlatform, LanguageCode, NodeIdentity } from '../types/mesh';

interface OfflineTransportsPanelProps {
  lang: LanguageCode;
  platform: DevicePlatform;
  identity: NodeIdentity | null;
  // Web Bluetooth GATT bridge
  webBleSupported: boolean;
  webBleNodes: WebBleConnectedNode[];
  onConnectWebBle: () => Promise<void>;
  onDisconnectWebBle: (id: string) => void;
  // Acoustic modem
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
  // Offline WebRTC (Wi-Fi / Hotspot LAN)
  webrtcSupported: boolean;
  wifiPeers: WifiP2pPeer[];
  onCreateOffer: () => Promise<{ sessionId: string; token: string }>;
  onAcceptOffer: (offerToken: string) => Promise<{ sessionId: string; answerToken: string }>;
  onCompleteAnswer: (sessionId: string, answerToken: string) => Promise<void>;
  onDisconnectWifiPeer: (sessionId: string) => void;
}

export const OfflineTransportsPanel: React.FC<OfflineTransportsPanelProps> = ({
  lang,
  platform,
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
}) => {
  const isUk = lang === 'uk';
  const isEn = lang !== 'ru' && lang !== 'uk';

  // BLE state
  const [bleConnecting, setBleConnecting] = useState(false);
  const [bleError, setBleError] = useState<string | null>(null);

  // Acoustic state
  const [audioText, setAudioText] = useState('');
  const [audioError, setAudioError] = useState<string | null>(null);

  // WebRTC pairing state
  const [rtcMode, setRtcMode] = useState<'host' | 'join'>('host');
  const [pendingSessionId, setPendingSessionId] = useState<string | null>(null);
  const [offerToken, setOfferToken] = useState('');
  const [offerQrUrl, setOfferQrUrl] = useState('');
  const [answerInput, setAnswerInput] = useState('');
  const [joinOfferInput, setJoinOfferInput] = useState('');
  const [answerToken, setAnswerToken] = useState('');
  const [answerQrUrl, setAnswerQrUrl] = useState('');
  const [rtcError, setRtcError] = useState<string | null>(null);
  const [rtcBusy, setRtcBusy] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // QR Camera scanner state
  const [scannerTarget, setScannerTarget] = useState<'offer' | 'answer' | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!offerToken) {
      setOfferQrUrl('');
      return;
    }
    void QRCode.toDataURL(offerToken, { margin: 2, width: 220 }).then(setOfferQrUrl).catch(() => {});
  }, [offerToken]);

  useEffect(() => {
    if (!answerToken) {
      setAnswerQrUrl('');
      return;
    }
    void QRCode.toDataURL(answerToken, { margin: 2, width: 220 }).then(setAnswerQrUrl).catch(() => {});
  }, [answerToken]);

  // Manage camera QR scanner lifecycle
  useEffect(() => {
    if (!scannerTarget) return;
    let active = true;
    let rafId = 0;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        const scanLoop = () => {
          if (!active || !videoRef.current || !ctx) return;
          const v = videoRef.current;
          if (v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth > 0) {
            canvas.width = v.videoWidth;
            canvas.height = v.videoHeight;
            ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imgData.data, imgData.width, imgData.height);
            if (code?.data && (code.data.startsWith('MC1:') || code.data.startsWith('MC0:'))) {
              if (scannerTarget === 'offer') {
                setJoinOfferInput(code.data);
              } else {
                setAnswerInput(code.data);
              }
              setScannerTarget(null);
              return;
            }
          }
          rafId = requestAnimationFrame(scanLoop);
        };
        rafId = requestAnimationFrame(scanLoop);
      } catch (err) {
        setRtcError(err instanceof Error ? err.message : 'Camera access denied');
        setScannerTarget(null);
      }
    })();

    return () => {
      active = false;
      cancelAnimationFrame(rafId);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [scannerTarget]);

  const handleCopy = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // ignore
    }
  };

  const handleBleConnect = async () => {
    setBleError(null);
    setBleConnecting(true);
    try {
      await onConnectWebBle();
    } catch (err) {
      if (err instanceof Error && err.name !== 'NotFoundError') {
        setBleError(err.message);
      }
    } finally {
      setBleConnecting(false);
    }
  };

  const handleToggleMic = async () => {
    setAudioError(null);
    try {
      await onToggleAcousticListen();
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : 'Microphone access failed');
    }
  };

  const handleSendAudio = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = audioText.trim();
    if (!clean || acousticTxProgress !== null) return;
    setAudioError(null);
    try {
      await onSendAcousticText(clean);
      setAudioText('');
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : 'Audio TX failed');
    }
  };

  const handleStartOffer = async () => {
    setRtcError(null);
    setRtcBusy(true);
    try {
      const res = await onCreateOffer();
      setPendingSessionId(res.sessionId);
      setOfferToken(res.token);
      setAnswerInput('');
    } catch (err) {
      setRtcError(err instanceof Error ? err.message : 'Offer error');
    } finally {
      setRtcBusy(false);
    }
  };

  const handleJoinOffer = async () => {
    if (!joinOfferInput.trim()) return;
    setRtcError(null);
    setRtcBusy(true);
    try {
      const res = await onAcceptOffer(joinOfferInput.trim());
      setAnswerToken(res.answerToken);
    } catch (err) {
      setRtcError(err instanceof Error ? err.message : 'Invalid Offer code');
    } finally {
      setRtcBusy(false);
    }
  };

  const handleConfirmAnswer = async () => {
    if (!pendingSessionId || !answerInput.trim()) return;
    setRtcError(null);
    setRtcBusy(true);
    try {
      await onCompleteAnswer(pendingSessionId, answerInput.trim());
      setOfferToken('');
      setAnswerInput('');
      setPendingSessionId(null);
    } catch (err) {
      setRtcError(err instanceof Error ? err.message : 'Failed to connect peer');
    } finally {
      setRtcBusy(false);
    }
  };

  const currentUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://meshchat.qx420.workers.dev';

  return (
    <div className="space-y-5">
      {/* 1. Bluefy / Web Bluetooth GATT Bridge */}
      <div className="bg-[#111720] border border-sky-400/30 rounded-xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Bluetooth className="w-4 h-4 text-sky-400" />
              {isEn
                ? '1. Bluetooth LE Bridge (iPhone Bluefy ↔ Android APK)'
                : isUk
                ? '1. Bluetooth LE міст (iPhone Bluefy ↔ Android APK)'
                : '1. Bluetooth LE мост (iPhone Bluefy ↔ Android APK)'}
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              {isEn
                ? 'Connects directly to nearby Android/iOS meshchat GATT servers (Service 7D2E0001) with zero internet.'
                : isUk
                ? 'Пряме підключення з Bluefy / Chrome до найближчого Android або iOS вузла meshchat (UUID 7D2E0001) без інтернету.'
                : 'Прямое подключение из Bluefy (iPhone) или Chrome к ближайшему Android/iOS узлу meshchat (UUID 7D2E0001) без интернета.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {webBleSupported ? (
              <button
                type="button"
                onClick={handleBleConnect}
                disabled={bleConnecting}
                className="h-10 px-3.5 rounded-lg text-xs font-semibold bg-sky-400 text-[#05080d] hover:bg-sky-300 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Bluetooth className="w-3.5 h-3.5" />
                {bleConnecting
                  ? isEn
                    ? 'Connecting...'
                    : 'Подключение...'
                  : isEn
                  ? 'Connect BLE Node'
                  : isUk
                  ? 'Підключити BLE-вузол'
                  : 'Подключить BLE-узел'}
              </button>
            ) : platform === 'ios' ? (
              <a
                href={`bluefy://open?url=${encodeURIComponent(currentUrl)}`}
                className="h-10 px-3.5 rounded-lg text-xs font-semibold bg-sky-400 text-[#05080d] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                {isEn ? 'Open in Bluefy (BLE)' : 'Открыть в Bluefy (BLE)'}
              </a>
            ) : (
              <span className="text-xs font-mono text-amber-400">Use Chrome for Web BLE</span>
            )}
          </div>
        </div>

        {bleError && <p className="text-xs text-amber-300">{bleError}</p>}

        {webBleNodes.length > 0 && (
          <div className="divide-y divide-white/8 border-t border-white/8 pt-2">
            {webBleNodes.map((node) => (
              <div key={node.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-medium text-slate-100">{node.name}</span>
                  <span className="ml-2 font-mono text-slate-400 text-[11px]">
                    TX:{node.txCount} · RX:{node.rxCount}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onDisconnectWebBle(node.id)}
                  className="h-8 px-2.5 rounded-lg bg-[#0B0F14] border border-white/12 text-[11px] text-slate-300 hover:text-red-300 cursor-pointer"
                >
                  {isEn ? 'Disconnect' : 'Отключить'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. Acoustic / Ultrasonic Modem (Browser-to-Browser with ZERO Bluetooth & ZERO Internet) */}
      <div className="bg-[#111720] border border-[#2DD4BF]/35 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-[#2DD4BF]" />
              {isEn
                ? '2. Acoustic / Ultrasonic Modem (Speaker ↔ Mic)'
                : isUk
                ? '2. Звуковий / Ультразвуковий модем (Динамік ↔ Мікрофон)'
                : '2. Звуковой / Ультразвуковой модем (Динамик ↔ Микрофон)'}
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
              {isEn
                ? 'Works on two iPhones right inside Safari/Telegram/PWA with zero internet, zero Bluetooth, and zero extra apps (1–5m range, CRC-16 protected).'
                : isUk
                ? 'Працює між двома iPhone у Safari/Telegram/PWA без інтернету, без Bluetooth і без сторонніх програм (до 1–5 м, CRC-16).'
                : 'Работает между двумя iPhone прямо в Safari/Telegram/PWA вообще без интернета, без Bluetooth и без сторонних приложений (1–5 м, CRC-16).'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleToggleMic}
            className={`h-10 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
              acousticListening
                ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300'
                : 'bg-[#2DD4BF] text-[#0B0F14] hover:bg-[#5EEAD4]'
            }`}
          >
            {acousticListening ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
            {acousticListening
              ? isEn
                ? 'Mic Listening (ON)'
                : isUk
                ? 'Мікрофон слухає'
                : 'Микрофон слушает'
              : isEn
              ? 'Start Listening'
              : isUk
              ? 'Увімкнути прийом звуку'
              : 'Включить приём звука'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-[#0B0F14] rounded-lg border border-white/10">
            <button
              type="button"
              onClick={() => onChangeAcousticBand('audible')}
              className={`px-3 py-1.5 min-h-[34px] rounded-md text-xs font-medium cursor-pointer ${
                acousticBand === 'audible'
                  ? 'bg-[#171F2B] text-[#2DD4BF]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {isEn ? 'Audible (1.8–3.6 kHz)' : 'Слышимый (1.8–3.6 кГц)'}
            </button>
            <button
              type="button"
              onClick={() => onChangeAcousticBand('ultrasonic')}
              className={`px-3 py-1.5 min-h-[34px] rounded-md text-xs font-medium cursor-pointer ${
                acousticBand === 'ultrasonic'
                  ? 'bg-[#171F2B] text-[#2DD4BF]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {isEn ? 'Ultrasonic (15–16.8 kHz)' : 'Ультразвук (15–16.8 кГц)'}
            </button>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoBroadcastAudio}
              onChange={onToggleAutoBroadcastAudio}
              className="w-4 h-4 rounded accent-[#2DD4BF]"
            />
            <span>
              {isEn
                ? 'Also chirp Broadcast / SOS messages automatically'
                : isUk
                ? 'Автоматично дублювати ефір / SOS звуком'
                : 'Автоматически дублировать Эфир / SOS звуком'}
            </span>
          </label>
        </div>

        {/* Live Microphone & RX Progress Meter */}
        <div className="bg-[#0B0F14] border border-white/8 rounded-lg p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span>{isEn ? 'MIC SIGNAL' : 'УРОВЕНЬ МИКРОФОНА'}</span>
            <span>
              {acousticRxProgress.total > 0
                ? `RX: ${acousticRxProgress.received}/${acousticRxProgress.total} B`
                : acousticListening
                ? 'SYNC WAIT (16-FSK)'
                : 'IDLE'}
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#171F2B] overflow-hidden">
            <div
              className="h-full bg-[#2DD4BF] transition-all duration-75"
              style={{ width: `${Math.round(acousticMicLevel * 100)}%` }}
            />
          </div>
        </div>

        <form onSubmit={handleSendAudio} className="flex items-center gap-2">
          <input
            type="text"
            value={audioText}
            maxLength={100}
            onChange={(e) => setAudioText(e.target.value)}
            placeholder={
              isEn
                ? 'Short acoustic message (max 100 chars)...'
                : 'Короткое сообщение по звуку (до 100 символов)...'
            }
            className="flex-1 h-11 px-3.5 rounded-lg bg-[#0B0F14] border border-white/12 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#2DD4BF]"
          />
          <button
            type="submit"
            disabled={!audioText.trim() || acousticTxProgress !== null}
            className="h-11 px-4 rounded-lg bg-[#2DD4BF] text-[#0B0F14] hover:bg-[#5EEAD4] disabled:opacity-40 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            {acousticTxProgress !== null
              ? `${acousticTxProgress}%`
              : isEn
              ? 'Transmit'
              : 'Передать'}
          </button>
        </form>

        {audioError && <p className="text-xs text-red-400">{audioError}</p>}
      </div>

      {/* 3. Offline Wi-Fi / Hotspot LAN P2P (Serverless WebRTC via QR) */}
      <div className="bg-[#111720] border border-emerald-400/25 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Wifi className="w-4 h-4 text-emerald-400" />
              {isEn
                ? '3. Offline Wi-Fi / Hotspot P2P (WebRTC via QR)'
                : isUk
                ? '3. Офлайн Wi-Fi / Точка доступу P2P (WebRTC по QR)'
                : '3. Офлайн Wi-Fi / Точка доступа P2P (WebRTC по QR)'}
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              {isEn
                ? 'Zero internet required: put two phones on Personal Hotspot or local Wi-Fi, scan QR codes once, and sync full encrypted mesh packets.'
                : isUk
                ? 'Інтернет не потрібен: підключіть телефони до спільної точки доступу або Wi-Fi, відскануйте QR-код — і пакети підуть напряму.'
                : 'Интернет не нужен: подключите телефоны к точке доступа или локальному Wi-Fi, обменяйтесь QR-кодами — и весь шифрованный mesh заработает напрямую.'}
            </p>
          </div>
          <span className="text-[11px] font-mono text-emerald-400">
            {webrtcSupported ? 'LAN ICE READY' : 'UNSUPPORTED'}
          </span>
        </div>

        {/* Camera QR Scanner */}
        {scannerTarget && (
          <div className="bg-[#0B0F14] border border-[#2DD4BF]/40 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-200">
              <span>
                {isEn
                  ? 'Point camera at peer QR code...'
                  : 'Наведите камеру на QR-код второго телефона...'}
              </span>
              <button
                type="button"
                onClick={() => setScannerTarget(null)}
                className="p-1.5 rounded-lg bg-[#171F2B] text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full max-h-60 rounded-lg object-cover bg-black"
            />
          </div>
        )}

        <div className="flex items-center gap-1 p-1 bg-[#0B0F14] rounded-lg border border-white/10 w-fit">
          <button
            type="button"
            onClick={() => setRtcMode('host')}
            className={`px-3 py-1.5 min-h-[34px] rounded-md text-xs font-medium cursor-pointer ${
              rtcMode === 'host' ? 'bg-[#171F2B] text-emerald-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {isEn ? 'Phone A: Create QR' : 'Телефон А: Создать QR'}
          </button>
          <button
            type="button"
            onClick={() => setRtcMode('join')}
            className={`px-3 py-1.5 min-h-[34px] rounded-md text-xs font-medium cursor-pointer ${
              rtcMode === 'join' ? 'bg-[#171F2B] text-emerald-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {isEn ? 'Phone B: Join QR' : 'Телефон Б: Подключиться'}
          </button>
        </div>

        {rtcMode === 'host' ? (
          <div className="space-y-3">
            <button
              type="button"
              onClick={handleStartOffer}
              disabled={rtcBusy}
              className="h-10 px-4 rounded-lg bg-emerald-500 text-[#05100c] hover:bg-emerald-400 disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              {rtcBusy
                ? isEn
                  ? 'Gathering LAN ICE...'
                  : 'Сбор локального маршрута...'
                : isEn
                ? '1. Generate Offer QR'
                : '1. Создать Offer QR'}
            </button>

            {offerToken && (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 bg-[#0B0F14] border border-white/10 rounded-xl p-4 items-center">
                {offerQrUrl && (
                  <div className="sm:col-span-4 flex justify-center">
                    <img
                      src={offerQrUrl}
                      alt="WebRTC Offer QR"
                      className="w-44 h-44 rounded-lg bg-white p-1.5"
                    />
                  </div>
                )}
                <div className="sm:col-span-8 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-300">
                      {isEn
                        ? 'Scan with Phone B, then paste/scan Answer:'
                        : 'Отсканируйте Телефоном Б и введите его Answer:'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('offer', offerToken)}
                      className="h-8 px-2.5 rounded-lg bg-[#171F2B] border border-white/10 text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === 'offer' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      {isEn ? 'Copy' : 'Коп.'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={answerInput}
                      onChange={(e) => setAnswerInput(e.target.value)}
                      placeholder="MC1:..."
                      className="flex-1 min-w-[160px] h-10 px-3 rounded-lg bg-[#111720] border border-white/12 text-xs font-mono text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => setScannerTarget('answer')}
                      className="h-10 px-3 rounded-lg bg-[#171F2B] border border-white/12 text-xs text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5 text-[#2DD4BF]" />
                      QR
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmAnswer}
                      disabled={!answerInput.trim() || rtcBusy}
                      className="h-10 px-3.5 rounded-lg bg-[#2DD4BF] text-[#0B0F14] font-semibold text-xs disabled:opacity-40 cursor-pointer"
                    >
                      {isEn ? '2. Link' : '2. Связать'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3 bg-[#0B0F14] border border-white/10 rounded-xl p-4">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={joinOfferInput}
                onChange={(e) => setJoinOfferInput(e.target.value)}
                placeholder={isEn ? 'Scan or paste Phone A Offer (MC1:...)' : 'Отсканируйте или вставьте Offer (MC1:...)'}
                className="flex-1 min-w-[180px] h-10 px-3 rounded-lg bg-[#111720] border border-white/12 text-xs font-mono text-slate-100"
              />
              <button
                type="button"
                onClick={() => setScannerTarget('offer')}
                className="h-10 px-3 rounded-lg bg-[#171F2B] border border-white/12 text-xs text-slate-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-[#2DD4BF]" />
                {isEn ? 'Scan QR' : 'Камера QR'}
              </button>
              <button
                type="button"
                onClick={handleJoinOffer}
                disabled={!joinOfferInput.trim() || rtcBusy}
                className="h-10 px-3.5 rounded-lg bg-emerald-500 text-[#05100c] font-semibold text-xs disabled:opacity-40 cursor-pointer"
              >
                {isEn ? 'Create Answer' : 'Создать Answer'}
              </button>
            </div>

            {answerToken && (
              <div className="flex flex-col sm:flex-row items-center gap-4 pt-2 border-t border-white/8">
                {answerQrUrl && (
                  <img
                    src={answerQrUrl}
                    alt="WebRTC Answer QR"
                    className="w-44 h-44 rounded-lg bg-white p-1.5"
                  />
                )}
                <div className="space-y-2 text-xs text-slate-300">
                  <p>
                    {isEn
                      ? 'Show this Answer QR to Phone A (or copy code):'
                      : 'Покажите этот Answer QR Телефону А (или скопируйте код):'}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCopy('answer', answerToken)}
                    className="h-9 px-3 rounded-lg bg-[#171F2B] border border-white/12 text-xs text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedKey === 'answer' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {isEn ? 'Copy Answer Code' : 'Скопировать Answer'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {rtcError && <p className="text-xs text-red-400">{rtcError}</p>}

        {wifiPeers.length > 0 && (
          <div className="divide-y divide-white/8 border-t border-white/8 pt-2">
            {wifiPeers.map((peer) => (
              <div key={peer.sessionId} className="py-2 flex items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-medium text-slate-100">{peer.remoteName}</span>
                  <span className="ml-2 font-mono text-slate-400">{peer.remoteNodeId}</span>
                  <span
                    className={`ml-2 font-mono text-[11px] ${
                      peer.state === 'open'
                        ? 'text-emerald-400'
                        : peer.state === 'connecting'
                        ? 'text-amber-400'
                        : 'text-red-400'
                    }`}
                  >
                    {peer.state.toUpperCase()}
                  </span>
                  <span className="ml-2 font-mono text-slate-500 text-[11px]">
                    TX:{peer.txCount} RX:{peer.rxCount}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onDisconnectWifiPeer(peer.sessionId)}
                  className="h-8 px-2.5 rounded-lg bg-[#0B0F14] border border-white/12 text-[11px] text-slate-300 hover:text-red-300 cursor-pointer"
                >
                  {isEn ? 'Close' : 'Закрыть'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
