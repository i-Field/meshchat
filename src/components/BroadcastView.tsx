import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Radio,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  Inbox,
  Star,
  Check,
  CheckCheck,
  Clock,
} from 'lucide-react';
import { getLocaleForLang, getTranslations } from '../i18n/translations';
import type { ChatMessage, LanguageCode, VirtualNode } from '../types/mesh';

interface BroadcastViewProps {
  messages: ChatMessage[];
  localNode: VirtualNode | null;
  neighborCount: number;
  lang: LanguageCode;
  defaultTtl: number;
  onSendBroadcast: (text: string, ttl: number) => Promise<void>;
  onSimulatePeerBroadcast: () => Promise<void>;
  onFlushStore: () => Promise<void>;
  onOpenDonate: () => void;
  onOpenOfflineLinks?: () => void;
}

type FeedFilter = 'all' | 'incoming' | 'outgoing' | 'queued';

function formatTime(ts: number, locale: string): string {
  return new Date(ts).toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'MN';
  const parts = clean.split(/[\s-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export const BroadcastView: React.FC<BroadcastViewProps> = ({
  messages,
  localNode,
  neighborCount,
  lang,
  defaultTtl,
  onSendBroadcast,
  onSimulatePeerBroadcast,
  onFlushStore,
  onOpenDonate,
  onOpenOfflineLinks,
}) => {
  const t = getTranslations(lang);
  const locale = getLocaleForLang(lang);
  const [text, setText] = useState('');
  const [ttl, setTtl] = useState(defaultTtl);
  const [sending, setSending] = useState(false);
  const [feedFilter, setFeedFilter] = useState<FeedFilter>('all');
  const feedEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTtl(defaultTtl);
  }, [defaultTtl]);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, feedFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      await onSendBroadcast(trimmed, ttl);
      setText('');
    } finally {
      setSending(false);
    }
  };

  const storeCount = localNode?.store.length ?? 0;
  const isOnline = localNode?.online ?? true;

  const filteredMessages = messages.filter((msg) => {
    if (feedFilter === 'incoming') return !msg.isLocal;
    if (feedFilter === 'outgoing') return msg.isLocal;
    if (feedFilter === 'queued') return msg.buffered || msg.deliveryStatus === 'queued';
    return true;
  });

  const filterOptions: Array<{ id: FeedFilter; label: string }> = [
    { id: 'all', label: t.broadcast.filterAll },
    { id: 'incoming', label: t.broadcast.filterIn },
    { id: 'outgoing', label: t.broadcast.filterOut },
    { id: 'queued', label: t.broadcast.filterQueued },
  ];

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Sub-header context strip + familiar Incoming/Outgoing/Queued filter */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2.5 px-3 py-2 sm:px-4 sm:py-2.5 border-b border-white/8 bg-[#111720]">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <Radio className={`w-4 h-4 ${isOnline ? 'text-[#2DD4BF]' : 'text-amber-400'}`} />
          <span className="font-medium text-slate-200">
            {isOnline ? t.broadcast.radioActive : t.broadcast.offlineMode}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {t.broadcast.neighborsInRange}: {neighborCount}
          </span>
          {storeCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-400 font-mono tabular-nums">
                {t.broadcast.inCache}: {storeCount}
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-0.5 p-0.5 bg-[#0B0F14] rounded-lg border border-white/10">
            {filterOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFeedFilter(opt.id)}
                className={`px-2.5 py-1 min-h-[30px] rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  feedFilter === opt.id
                    ? 'bg-[#171F2B] text-[#2DD4BF]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {storeCount > 0 && isOnline && (
            <button
              type="button"
              onClick={onFlushStore}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {t.broadcast.flushCache} ({storeCount})
            </button>
          )}
          {onOpenOfflineLinks && (
            <button
              type="button"
              onClick={onOpenOfflineLinks}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium bg-[#2DD4BF]/12 text-[#2DD4BF] border border-[#2DD4BF]/30 hover:bg-[#2DD4BF]/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5" />
              {lang === 'en' ? 'BLE · Audio · Wi-Fi' : 'BLE · Звук · Wi-Fi'}
            </button>
          )}
          <button
            type="button"
            onClick={onSimulatePeerBroadcast}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium bg-[#171F2B] text-slate-200 border border-white/10 hover:border-white/20 hover:bg-[#1E293B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Radio className="w-3.5 h-3.5 text-[#2DD4BF]" />
            {t.broadcast.testPeerBroadcast}
          </button>
          <button
            type="button"
            onClick={onOpenDonate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium bg-amber-500/12 text-amber-300 border border-amber-500/30 hover:bg-amber-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Star className="w-3.5 h-3.5 fill-amber-300" />
            {t.broadcast.support}
          </button>
        </div>
      </div>

      {/* Messenger-style chat bubbles feed (Incoming Left / Outgoing Right + Delivery Ticks) */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3">
        {filteredMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
            <Inbox className="w-10 h-10 text-slate-600 mb-3" />
            <p className="text-sm font-medium text-slate-300">{t.broadcast.emptyTitle}</p>
            <p className="text-xs text-slate-500 mt-1 max-w-sm">{t.broadcast.emptyDesc}</p>
          </div>
        ) : (
          filteredMessages.map((msg) => {
            const isSos = msg.priority === 'sos';
            const status = msg.buffered
              ? 'queued'
              : msg.deliveryStatus || (msg.isLocal ? 'sent' : 'delivered');

            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2 ${msg.isLocal ? 'justify-end' : 'justify-start'}`}
              >
                {!msg.isLocal && (
                  <div
                    className={`w-7 h-7 rounded-full border flex items-center justify-center text-[10px] font-mono font-bold shrink-0 mb-0.5 ${
                      isSos
                        ? 'bg-red-500/20 border-red-400/50 text-red-300'
                        : 'bg-[#16202c] border-sky-400/30 text-sky-300'
                    }`}
                    aria-hidden="true"
                  >
                    {getInitials(msg.senderName)}
                  </div>
                )}

                <div
                  className={`max-w-[85%] sm:max-w-[72%] px-3.5 py-2.5 border transition-colors ${
                    isSos
                      ? 'bg-red-950/35 border-red-500/45 rounded-2xl'
                      : msg.isLocal
                      ? 'bg-[#0f2428] border-[#2DD4BF]/35 rounded-2xl rounded-br-sm'
                      : 'bg-[#111720] border-white/10 rounded-2xl rounded-bl-sm'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5 text-xs">
                      {isSos && (
                        <span className="inline-flex items-center gap-1 font-semibold text-red-400">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          SOS
                        </span>
                      )}
                      <span className="font-semibold text-slate-100">{msg.senderName}</span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {msg.senderId}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      {msg.viaRelay && <span className="text-amber-400 font-mono">KV</span>}
                      {msg.viaBle && <span className="text-sky-400 font-mono">BLE</span>}
                      {msg.viaWifiP2p && <span className="text-emerald-400 font-mono">Wi-Fi</span>}
                      {msg.viaAudio && <span className="text-violet-300 font-mono">AUDIO</span>}
                      {msg.viaAudio ? (
                        <span className="inline-flex items-center gap-0.5 text-violet-300">
                          <ShieldCheck className="w-3 h-3" />
                          <span className="hidden sm:inline">CRC-16 AUDIO</span>
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-0.5 ${
                            msg.verifiedSig ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          <ShieldCheck className="w-3 h-3" />
                          <span className="hidden sm:inline">
                            {msg.verifiedSig ? t.broadcast.sigOk : t.broadcast.sigBad}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-slate-100 leading-relaxed whitespace-pre-wrap break-words">
                    {msg.text}
                  </p>

                  {msg.coords && (
                    <p className="mt-1.5 text-xs font-mono tabular-nums text-red-300">
                      GPS: {msg.coords.lat.toFixed(5)}, {msg.coords.lon.toFixed(5)}
                      {msg.coords.acc ? ` (±${Math.round(msg.coords.acc)} m)` : ''}
                    </p>
                  )}

                  {/* Messenger footer: hops + timestamp + delivery status checkmarks */}
                  <div className="mt-1.5 flex items-center justify-end gap-2 text-[11px] font-mono tabular-nums text-slate-400">
                    <span>
                      {t.broadcast.hops}: {msg.hops} · TTL {msg.ttlRemaining}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatTime(msg.timestamp, locale)}</span>
                    {msg.isLocal && (
                      <span
                        className={`inline-flex items-center gap-1 font-sans ${
                          status === 'delivered'
                            ? 'text-[#2DD4BF]'
                            : status === 'queued'
                            ? 'text-amber-400'
                            : 'text-slate-300'
                        }`}
                      >
                        {status === 'queued' ? (
                          <>
                            <Clock className="w-3.5 h-3.5" />
                            <span>{t.broadcast.statusQueued}</span>
                          </>
                        ) : status === 'delivered' ? (
                          <>
                            <CheckCheck className="w-3.5 h-3.5" />
                            <span>{t.broadcast.statusDelivered}</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>{t.broadcast.statusSent}</span>
                          </>
                        )}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={feedEndRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="px-3 py-2.5 sm:p-4 border-t border-white/8 bg-[#111720] flex flex-row items-center gap-1.5 sm:gap-2.5"
      >
        <label htmlFor="ttl-select" className="sr-only">
          TTL
        </label>
        <select
          id="ttl-select"
          value={ttl}
          onChange={(e) => setTtl(Number(e.target.value))}
          className="h-10 sm:h-11 px-2 sm:px-2.5 rounded-lg bg-[#0B0F14] border border-white/12 text-xs font-mono text-slate-200 focus:outline-none focus:border-[#2DD4BF] shrink-0"
        >
          <option value={3}>TTL 3</option>
          <option value={5}>TTL 5</option>
          <option value={7}>TTL 7</option>
        </select>

        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            isOnline ? t.broadcast.placeholderOnline : t.broadcast.placeholderOffline
          }
          className="flex-1 min-w-0 h-10 sm:h-11 px-3 sm:px-3.5 rounded-lg bg-[#0B0F14] border border-white/12 text-base sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#2DD4BF]"
        />

        <button
          type="submit"
          disabled={!text.trim() || sending}
          className="h-10 sm:h-11 px-3.5 sm:px-5 rounded-lg bg-[#2DD4BF] text-[#0B0F14] text-xs sm:text-sm font-semibold hover:bg-[#5EEAD4] disabled:opacity-40 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Send className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span>{t.broadcast.send}</span>
        </button>
      </form>
    </div>
  );
};
