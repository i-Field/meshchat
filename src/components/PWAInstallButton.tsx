import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { LanguageCode } from '../types/mesh';

interface PWAInstallButtonProps {
  lang: LanguageCode;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ lang }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const isUk = lang === 'uk';
  const isRu = lang === 'ru';

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-lg bg-emerald-500/15 border border-emerald-400/40 hover:border-emerald-400/75 text-xs font-medium text-emerald-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden md:inline">
          {isUk ? 'Офлайн-PWA' : isRu ? 'Офлайн-PWA' : 'Install App'}
        </span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-lg bg-emerald-500/12 border border-emerald-400/35 hover:border-emerald-400/70 text-xs font-medium text-emerald-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          title={isUk ? 'Встановити як офлайн-додаток' : isRu ? 'Установить как офлайн-приложение' : 'Install offline PWA'}
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden md:inline">PWA</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[85] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-sm bg-[#111720] border border-emerald-400/30 rounded-2xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-base font-semibold text-slate-100">
                  {isUk
                    ? 'Встановити meshchat офлайн на iPhone'
                    : isRu
                    ? 'Установить meshchat офлайн на iPhone'
                    : 'Install meshchat on iPhone / iPad'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="min-h-[36px] min-w-[36px] rounded-lg bg-[#0B0F14] border border-white/10 text-slate-400 hover:text-slate-100 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
                <p>
                  {isUk
                    ? '1. Відкрийте цю сторінку в Safari та натисніть кнопку «Поділитися».'
                    : isRu
                    ? '1. Откройте эту страницу в Safari и нажмите кнопку «Поделиться» (квадрат со стрелкой).'
                    : '1. Tap the Share button in Safari toolbar.'}
                </p>
                <p className="inline-flex items-center gap-1.5 text-[#2DD4BF]">
                  <Share className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isUk
                      ? '2. Оберіть «На екран «Додому» — додаток буде відкриватися навіть в авіарежимі.'
                      : isRu
                      ? '2. Выберите «На экран «Домой» — после этого мессенджер запустится даже в авиарежиме без интернета.'
                      : '2. Scroll down and tap Add to Home Screen — launches offline in Airplane Mode.'}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full h-10 rounded-xl bg-[#2DD4BF] text-[#0B0F14] text-xs font-semibold cursor-pointer"
              >
                {isUk ? 'Зрозуміло' : isRu ? 'Понятно' : 'Close'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
