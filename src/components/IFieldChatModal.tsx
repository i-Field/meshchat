import React, { useState } from 'react';
import { ExternalLink, RefreshCw, Terminal, WifiOff, X } from 'lucide-react';
import type { LanguageCode } from '../types/mesh';

export const IFIELD_CHAT_URL = 'https://ifield-chat.qx420.workers.dev/';

interface IFieldChatModalProps {
  open: boolean;
  onClose: () => void;
  browserOnline: boolean;
  lang: LanguageCode;
}

export const IFieldChatModal: React.FC<IFieldChatModalProps> = ({
  open,
  onClose,
  browserOnline,
  lang,
}) => {
  const [frameKey, setFrameKey] = useState(0);

  if (!open) return null;

  const isUk = lang === 'uk';
  const isEn = lang !== 'ru' && lang !== 'uk';

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 pt-safe-top pb-safe-bottom"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ifield-chat-title"
    >
      <div className="w-full max-w-5xl h-[90dvh] bg-[#060908] border border-emerald-400/35 rounded-2xl overflow-hidden flex flex-col shadow-[0_0_40px_rgba(16,185,129,0.16)]">
        {/* Header */}
        <div className="h-12 sm:h-13 px-3 sm:px-4 border-b border-emerald-400/20 bg-[#080f0c] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Terminal className="w-4 h-4 text-emerald-400 shrink-0" />
            <h2
              id="ifield-chat-title"
              className="text-xs sm:text-sm font-mono font-semibold text-emerald-300 truncate"
            >
              iField — {isEn ? 'Private P2P Chat' : isUk ? 'Приватний P2P чат' : 'Приватный P2P чат'}
            </h2>
            <span className="hidden md:inline text-[11px] font-mono text-emerald-500/80 truncate">
              ifield-chat.qx420.workers.dev
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setFrameKey((k) => k + 1)}
              className="h-8 px-2.5 rounded-lg bg-[#0d1813] border border-emerald-400/25 hover:border-emerald-400/60 text-[11px] font-mono text-emerald-300 inline-flex items-center gap-1.5 cursor-pointer"
              title={isEn ? 'Reload' : isUk ? 'Оновити' : 'Обновить'}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {isEn ? 'Reload' : isUk ? 'Оновити' : 'Обновить'}
              </span>
            </button>

            <a
              href={IFIELD_CHAT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 px-2.5 rounded-lg bg-[#0d1813] border border-emerald-400/25 hover:border-emerald-400/60 text-[11px] font-mono text-emerald-300 inline-flex items-center gap-1.5"
              title={isEn ? 'Open in new tab' : isUk ? 'Відкрити окремо' : 'Открыть отдельно'}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {isEn ? 'New tab' : isUk ? 'Окремо' : 'Отдельно'}
              </span>
            </a>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="h-8 w-8 rounded-lg bg-[#0d1813] border border-white/15 hover:border-white/30 text-slate-300 hover:text-white inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        {!browserOnline ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3 bg-[#050807]">
            <WifiOff className="w-10 h-10 text-amber-400" />
            <p className="text-sm font-medium text-slate-200">
              {isEn
                ? 'You are currently offline'
                : isUk
                ? 'Зараз немає підключення до інтернету'
                : 'Сейчас нет подключения к интернету'}
            </p>
            <p className="text-xs text-slate-400 max-w-md leading-relaxed">
              {isEn
                ? 'ifield-chat.qx420.workers.dev loads over the internet. Switch back online or use meshchat BLE / Audio / Wi-Fi P2P tabs offline.'
                : isUk
                ? 'Сервіс ifield-chat.qx420.workers.dev працює через інтернет. Без мережі використовуйте офлайн-канали meshchat (BLE / Звук / Wi-Fi P2P).'
                : 'Внешний сервис ifield-chat.qx420.workers.dev открывается при наличии интернета. В авиарежиме пользуйтесь встроенными офлайн-каналами meshchat (BLE / Звук / Wi-Fi P2P).'}
            </p>
            <button
              type="button"
              onClick={() => setFrameKey((k) => k + 1)}
              className="h-9 px-4 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-xs font-medium text-emerald-300 cursor-pointer"
            >
              {isEn ? 'Retry' : isUk ? 'Повторити' : 'Повторить'}
            </button>
          </div>
        ) : (
          <iframe
            key={frameKey}
            src={IFIELD_CHAT_URL}
            title="iField — Приватный P2P чат"
            className="w-full flex-1 border-0 bg-black"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads"
            allow="camera; microphone; clipboard-read; clipboard-write"
            referrerPolicy="no-referrer"
          />
        )}
      </div>
    </div>
  );
};
