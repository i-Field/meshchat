import React from 'react';
import { Smartphone, Bluetooth, Globe, Shield } from 'lucide-react';
import { LANGUAGES, getTranslations } from '../i18n/translations';
import type { DevicePlatform, LanguageCode } from '../types/mesh';

interface PlatformGateModalProps {
  open: boolean;
  detectedPlatform: DevicePlatform;
  lang: LanguageCode;
  onChangeLang: (lang: LanguageCode) => void;
  onSelectPlatform: (platform: DevicePlatform) => void;
}

export const PlatformGateModal: React.FC<PlatformGateModalProps> = ({
  open,
  detectedPlatform,
  lang,
  onChangeLang,
  onSelectPlatform,
}) => {
  if (!open) return null;

  const t = getTranslations(lang);

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#05080d]/95 backdrop-blur-xl flex items-center justify-center p-4 pt-safe-top pb-safe-bottom"
      role="dialog"
      aria-modal="true"
      aria-labelledby="platform-gate-title"
    >
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-[#0d121a]/95 border border-cyan-400/25 rounded-2xl p-5 space-y-4 shadow-[0_0_40px_rgba(45,212,191,0.12)]">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-[10px] font-mono tracking-[0.12em] text-sky-400">
            <Shield className="w-3.5 h-3.5 text-[#2DD4BF]" />
            {t.platformGate.kicker}
          </div>
          <h2 id="platform-gate-title" className="text-lg font-bold text-slate-100 tracking-tight">
            {t.platformGate.title}
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">{t.platformGate.subtitle}</p>
        </div>

        {/* Language Picker (8 languages) */}
        <div className="space-y-2">
          <div className="text-[11px] font-medium text-slate-300">{t.platformGate.langLabel}</div>
          <div className="grid grid-cols-4 gap-1.5">
            {LANGUAGES.map((item) => {
              const active = item.code === lang;
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onChangeLang(item.code)}
                  className={`px-2 py-2 min-h-[38px] rounded-lg border text-[11px] font-medium transition-colors cursor-pointer truncate ${
                    active
                      ? 'bg-[#2DD4BF]/18 border-[#2DD4BF] text-[#2DD4BF]'
                      : 'bg-[#090e15] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  {item.nativeName}
                </button>
              );
            })}
          </div>
        </div>

        {/* OS Selection */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => onSelectPlatform('ios')}
            className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer ${
              detectedPlatform === 'ios'
                ? 'bg-[#121c29] border-[#2DD4BF]/60 shadow-[0_0_20px_rgba(45,212,191,0.12)]'
                : 'bg-[#090e15] border-white/10 hover:border-white/25'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#2DD4BF]/15 border border-[#2DD4BF]/30 flex items-center justify-center text-[#2DD4BF]">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-100">{t.platformGate.iosTitle}</div>
                  <div className="text-[11px] font-mono text-slate-400">{t.platformGate.iosSub}</div>
                </div>
              </div>
              {detectedPlatform === 'ios' && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#2DD4BF]/15 text-[#2DD4BF] border border-[#2DD4BF]/30">
                  {t.platformGate.detectedBadge}
                </span>
              )}
            </div>
            <div className="mt-2.5 text-[11px] text-slate-400 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              {t.platformGate.iosDesc}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectPlatform('android')}
            className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer ${
              detectedPlatform === 'android'
                ? 'bg-[#121c29] border-sky-400/60 shadow-[0_0_20px_rgba(56,189,248,0.12)]'
                : 'bg-[#090e15] border-white/10 hover:border-white/25'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-400">
                  <Bluetooth className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-100">{t.platformGate.androidTitle}</div>
                  <div className="text-[11px] font-mono text-slate-400">{t.platformGate.androidSub}</div>
                </div>
              </div>
              {detectedPlatform === 'android' && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-400/30">
                  {t.platformGate.detectedBadge}
                </span>
              )}
            </div>
            <div className="mt-2.5 text-[11px] text-slate-400 flex items-center gap-1.5">
              <Bluetooth className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              {t.platformGate.androidDesc}
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
