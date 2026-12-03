import React, { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Cpu,
  HelpCircle,
  Radio,
  Shield,
  SlidersHorizontal,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { getNativeBridgeRuntime } from '../engine/nativeBleBridge';
import { getTranslations } from '../i18n/translations';
import type { DevicePlatform, LanguageCode } from '../types/mesh';

export interface AutoTuneResult {
  online: boolean;
  isGateway: boolean;
  radioRadius: number;
  defaultTtl: number;
  shouldSyncRelay: boolean;
}

interface OfflineSmartAdvisorModalProps {
  open: boolean;
  onClose: () => void;
  lang: LanguageCode;
  platform: DevicePlatform;
  onAutoTune: (config: AutoTuneResult) => void;
  onStartTour: () => void;
}

interface EnvDiagnostics {
  isOnline: boolean;
  hasBle: boolean;
  hasCrypto: boolean;
  hasIdb: boolean;
  hasSwController: boolean;
  containerLabel: string;
}

function inspectLocalEnvironment(platform: DevicePlatform): EnvDiagnostics {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isOnline: true,
      hasBle: false,
      hasCrypto: false,
      hasIdb: false,
      hasSwController: false,
      containerLabel: platform === 'ios' ? 'iOS' : 'Android',
    };
  }

  const ua = navigator.userAgent || '';
  const nativeRuntime = getNativeBridgeRuntime();
  const tg = Boolean((window as unknown as { Telegram?: { WebApp?: { initData?: string } } }).Telegram?.WebApp?.initData);
  const isBluefy = /Bluefy/i.test(ua);
  const isChrome = /Chrome|CriOS/i.test(ua);
  const isSafari = /Safari/i.test(ua) && !isChrome;

  let container = platform === 'ios' ? 'iOS Browser' : 'Android Browser';
  if (nativeRuntime === 'ios-native') container = 'Native iOS CoreBluetooth App';
  else if (nativeRuntime === 'android-native') container = 'Native Android BLE App';
  else if (tg) container = platform === 'ios' ? 'Telegram Mini App (iOS)' : 'Telegram Mini App (Android)';
  else if (isBluefy) container = 'Bluefy (iOS BLE)';
  else if (isChrome) container = platform === 'ios' ? 'Chrome iOS' : 'Chrome (Android)';
  else if (isSafari) container = 'Safari (iOS)';

  return {
    isOnline: navigator.onLine,
    hasBle: nativeRuntime !== 'web-only' || 'bluetooth' in navigator,
    hasCrypto: Boolean(window.crypto?.subtle),
    hasIdb: 'indexedDB' in window,
    hasSwController: nativeRuntime !== 'web-only' || Boolean(navigator.serviceWorker?.controller),
    containerLabel: container,
  };
}

export const OfflineSmartAdvisorModal: React.FC<OfflineSmartAdvisorModalProps> = ({
  open,
  onClose,
  lang,
  platform,
  onAutoTune,
  onStartTour,
}) => {
  const t = getTranslations(lang);
  const [applied, setApplied] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!open) {
      setApplied(false);
      return;
    }
    const onNetChange = () => setTick((n) => n + 1);
    window.addEventListener('online', onNetChange);
    window.addEventListener('offline', onNetChange);
    return () => {
      window.removeEventListener('online', onNetChange);
      window.removeEventListener('offline', onNetChange);
    };
  }, [open]);

  const diag = useMemo(() => inspectLocalEnvironment(platform), [platform, tick, open]);

  if (!open) return null;

  const recommendation = !diag.isOnline
    ? t.smart.recOffline
    : diag.hasBle
    ? t.smart.recOnlineTg
    : platform === 'ios'
    ? t.smart.recIosBle
    : t.smart.recAndroidBle;

  const handleApplyAutoTune = () => {
    if (!diag.isOnline) {
      onAutoTune({
        online: true, // keep local mesh node active for Store-and-Forward & BLE/sim
        isGateway: false,
        radioRadius: 320,
        defaultTtl: 7,
        shouldSyncRelay: false,
      });
    } else {
      onAutoTune({
        online: true,
        isGateway: true,
        radioRadius: 270,
        defaultTtl: 5,
        shouldSyncRelay: true,
      });
    }
    setApplied(true);
  };

  const rows = [
    {
      label: t.smart.envDevice,
      value: diag.containerLabel,
      ok: true,
    },
    {
      label: t.smart.envNetwork,
      value: diag.isOnline ? t.smart.netOnline : t.smart.netOffline,
      ok: diag.isOnline,
    },
    {
      label: t.smart.envBle,
      value: diag.hasBle ? t.smart.bleReady : t.smart.bleMissing,
      ok: diag.hasBle,
    },
    {
      label: t.smart.envCrypto,
      value: t.smart.cryptoReady,
      ok: diag.hasCrypto && diag.hasIdb,
    },
    {
      label: t.smart.envSw,
      value: diag.hasSwController ? t.smart.swReady : t.smart.swNotYet,
      ok: diag.hasSwController,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-[75] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 pt-safe-top pb-safe-bottom"
      role="dialog"
      aria-modal="true"
      aria-labelledby="smart-advisor-title"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#0d121a] border border-cyan-400/25 rounded-2xl p-5 space-y-4 shadow-[0_0_40px_rgba(45,212,191,0.14)]">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono">
              <Cpu className="w-4 h-4 text-[#2DD4BF]" />
              <span className={diag.isOnline ? 'text-emerald-400' : 'text-amber-400'}>
                {diag.isOnline ? t.smart.onlineBadge : t.smart.offlineBadge}
              </span>
            </div>
            <h2 id="smart-advisor-title" className="text-base sm:text-lg font-bold text-slate-100">
              {t.smart.modalTitle}
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">{t.smart.modalSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.smart.closeBtn}
            className="min-h-[40px] min-w-[40px] rounded-lg bg-[#090d13] border border-white/10 text-slate-400 hover:text-slate-100 inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Local Diagnostics */}
        <div className="bg-[#090d13] border border-white/8 rounded-xl p-3.5 space-y-2.5">
          <div className="text-xs font-semibold text-slate-200 flex items-center gap-2">
            {diag.isOnline ? (
              <Wifi className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 text-amber-400" />
            )}
            {t.smart.envSection}
          </div>
          <div className="divide-y divide-white/6">
            {rows.map((r) => (
              <div key={r.label} className="py-2 flex items-center justify-between gap-3 text-xs">
                <span className="text-slate-400">{r.label}</span>
                <span
                  className={`font-mono text-right ${
                    r.ok ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {r.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Heuristic Recommendation */}
        <div className="bg-[#111925] border border-[#2DD4BF]/25 rounded-xl p-3.5 space-y-1.5">
          <div className="text-xs font-semibold text-[#2DD4BF] flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5" />
            {t.smart.recTitle}
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">{recommendation}</p>
        </div>

        {applied && (
          <div className="bg-emerald-500/12 border border-emerald-500/35 rounded-xl p-3 text-xs text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{t.smart.appliedMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleApplyAutoTune}
            className="h-11 px-4 rounded-xl bg-[#2DD4BF] hover:bg-[#5EEAD4] text-[#05080d] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
            {t.smart.autoTuneBtn}
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onStartTour();
            }}
            className="h-11 px-4 rounded-xl bg-[#171F2B] hover:bg-[#1E293B] text-slate-100 border border-cyan-400/30 text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <HelpCircle className="w-4 h-4 text-sky-400" />
            {t.smart.startTourBtn}
          </button>
        </div>
      </div>
    </div>
  );
};

interface OfflineCoachmarksProps {
  open: boolean;
  lang: LanguageCode;
  onClose: () => void;
}

export const OfflineCoachmarks: React.FC<OfflineCoachmarksProps> = ({ open, lang, onClose }) => {
  const t = getTranslations(lang);
  const steps = t.smart.tourSteps;
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<{ top: number; left: number; width: number; height: number } | null>(null);

  useEffect(() => {
    if (open) {
      setStepIdx(0);
    }
  }, [open]);

  const currentStep = steps[stepIdx] || steps[0];

  useLayoutEffect(() => {
    if (!open || !currentStep) return;

    const findVisibleTarget = () => {
      const candidates = Array.from(
        document.querySelectorAll<HTMLElement>(`[data-tour="${currentStep.target}"]`)
      );
      const visible = candidates.find((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      });
      if (!visible) {
        setRect(null);
        return;
      }
      const r = visible.getBoundingClientRect();
      setRect({
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
      });
    };

    findVisibleTarget();
    window.addEventListener('resize', findVisibleTarget);
    window.addEventListener('scroll', findVisibleTarget, true);
    return () => {
      window.removeEventListener('resize', findVisibleTarget);
      window.removeEventListener('scroll', findVisibleTarget, true);
    };
  }, [open, stepIdx, currentStep]);

  if (!open || !currentStep) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 844;
  const cardWidth = Math.min(340, vw - 24);

  let cardTop = Math.round(vh / 2 - 90);
  let cardLeft = Math.round((vw - cardWidth) / 2);

  if (rect) {
    const spaceBelow = vh - (rect.top + rect.height);
    if (spaceBelow >= 210) {
      cardTop = Math.min(vh - 200, rect.top + rect.height + 12);
    } else {
      cardTop = Math.max(16, rect.top - 196);
    }
    const desiredLeft = rect.left + rect.width / 2 - cardWidth / 2;
    cardLeft = Math.max(12, Math.min(vw - cardWidth - 12, desiredLeft));
  }

  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label={currentStep.title}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[1px]" onClick={onClose} />

      {rect && (
        <div
          className="fixed pointer-events-none rounded-xl border-2 border-[#2DD4BF] shadow-[0_0_0_4px_rgba(45,212,191,0.22),0_0_24px_rgba(45,212,191,0.45)] transition-all duration-200"
          style={{
            top: Math.max(2, rect.top - 4),
            left: Math.max(2, rect.left - 4),
            width: rect.width + 8,
            height: rect.height + 8,
          }}
        />
      )}

      <div
        className="fixed bg-[#0d121a] border border-cyan-400/40 rounded-2xl p-4 space-y-3 shadow-[0_12px_40px_rgba(0,0,0,0.65)] transition-all duration-200"
        style={{
          top: cardTop,
          left: cardLeft,
          width: cardWidth,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#2DD4BF] tabular-nums">
            <Compass className="w-3.5 h-3.5" />
            {t.smart.tourStepLabel} {stepIdx + 1}/{steps.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            {t.smart.tourSkip}
          </button>
        </div>

        <div className="space-y-1">
          <h3 className="text-sm font-bold text-slate-100 flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            {currentStep.title}
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed">{currentStep.body}</p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            disabled={stepIdx === 0}
            className="h-9 px-3 rounded-lg bg-[#171F2B] border border-white/10 text-xs text-slate-300 disabled:opacity-40 cursor-pointer"
          >
            {t.smart.tourPrev}
          </button>

          {stepIdx < steps.length - 1 ? (
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
              className="h-9 px-4 rounded-lg bg-[#2DD4BF] text-[#05080d] text-xs font-semibold cursor-pointer"
            >
              {t.smart.tourNext}
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-lg bg-emerald-400 text-[#05080d] text-xs font-semibold cursor-pointer"
            >
              {t.smart.tourFinish}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
