import React, { useState } from 'react';
import { Activity, ChevronDown, ChevronRight, Trash2, Search } from 'lucide-react';
import { getLocaleForLang, getTranslations } from '../i18n/translations';
import type { LanguageCode, LogEventType, PacketLogEntry } from '../types/mesh';

interface PacketLogViewProps {
  logs: PacketLogEntry[];
  lang: LanguageCode;
  onClearLogs: () => void;
}

type LogFilter = 'ALL' | 'DELIVERY' | 'RELAY' | 'DEDUP_TTL' | 'SF' | 'GATEWAY';

const EVENT_COLORS: Record<LogEventType, string> = {
  ORIGINATED: 'text-[#2DD4BF]',
  DELIVERED: 'text-emerald-400',
  RELAYED: 'text-sky-400',
  DROPPED_DUP: 'text-slate-400',
  DROPPED_TTL: 'text-amber-400',
  DROPPED_BAD_SIG: 'text-red-400',
  BUFFERED_SF: 'text-amber-300',
  FLUSHED_SF: 'text-amber-400',
  RELAY_PUSH: 'text-amber-300',
  RELAY_PULL: 'text-amber-300',
};

function formatTimeMs(ts: number, locale: string): string {
  const d = new Date(ts);
  return `${d.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })}.${String(d.getMilliseconds()).padStart(3, '0')}`;
}

export const PacketLogView: React.FC<PacketLogViewProps> = ({ logs, lang, onClearLogs }) => {
  const t = getTranslations(lang);
  const locale = getLocaleForLang(lang);
  const [filter, setFilter] = useState<LogFilter>('ALL');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = logs.filter((entry) => {
    if (filter === 'DELIVERY' && entry.event !== 'ORIGINATED' && entry.event !== 'DELIVERED') {
      return false;
    }
    if (filter === 'RELAY' && entry.event !== 'RELAYED') return false;
    if (
      filter === 'DEDUP_TTL' &&
      entry.event !== 'DROPPED_DUP' &&
      entry.event !== 'DROPPED_TTL' &&
      entry.event !== 'DROPPED_BAD_SIG'
    ) {
      return false;
    }
    if (filter === 'SF' && entry.event !== 'BUFFERED_SF' && entry.event !== 'FLUSHED_SF') {
      return false;
    }
    if (filter === 'GATEWAY' && entry.event !== 'RELAY_PUSH' && entry.event !== 'RELAY_PULL') {
      return false;
    }
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return (
        entry.packetId.toLowerCase().includes(q) ||
        entry.nodeName.toLowerCase().includes(q) ||
        entry.nodeId.toLowerCase().includes(q) ||
        entry.detail.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filterButtons: Array<{ id: LogFilter; label: string }> = [
    { id: 'ALL', label: t.log.all },
    { id: 'DELIVERY', label: t.log.delivery },
    { id: 'RELAY', label: t.log.hops },
    { id: 'DEDUP_TTL', label: t.log.dedupTtl },
    { id: 'SF', label: t.log.sfCache },
    { id: 'GATEWAY', label: t.log.kvGateway },
  ];

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-3 sm:p-4 border-b border-white/8 bg-[#111720] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0B0F14] rounded-lg border border-white/8">
          {filterButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFilter(btn.id)}
              className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === btn.id ? 'bg-[#171F2B] text-[#2DD4BF]' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.log.searchPlaceholder}
              className="w-full h-10 pl-8 pr-3 rounded-lg bg-[#0B0F14] border border-white/12 text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#2DD4BF]"
            />
          </div>

          <button
            type="button"
            onClick={onClearLogs}
            disabled={logs.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg text-xs font-medium bg-[#0B0F14] text-slate-300 border border-white/12 hover:border-white/25 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {t.log.clear}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-white/6">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
            <Activity className="w-10 h-10 text-slate-600 mb-3" />
            <p className="text-sm font-medium text-slate-300">{t.log.emptyTitle}</p>
            <p className="text-xs text-slate-500 mt-1 max-w-md">{t.log.emptyDesc}</p>
          </div>
        ) : (
          filtered.map((entry) => {
            const colorClass = EVENT_COLORS[entry.event];
            const isOpen = expandedId === entry.id;
            return (
              <div key={entry.id} className="bg-[#0B0F14] hover:bg-[#111720]/70 transition-colors">
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : entry.id)}
                  className="w-full text-left px-4 py-3 flex flex-wrap items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0 text-xs">
                    {isOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    )}
                    <span className="font-mono text-slate-500 tabular-nums">
                      {formatTimeMs(entry.timestamp, locale)}
                    </span>
                    <span className={`font-mono font-semibold ${colorClass}`}>{entry.event}</span>
                    <span className="font-medium text-slate-200">{entry.nodeName}</span>
                    {entry.fromNodeName && <span className="text-slate-400">← {entry.fromNodeName}</span>}
                    <span className="text-slate-400 truncate max-w-md">{entry.detail}</span>
                  </div>

                  <div className="flex items-center gap-2 text-xs font-mono text-slate-400 tabular-nums shrink-0">
                    <span>pkt:{entry.packetId.slice(0, 8)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.priority}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      TTL {entry.ttl}/{entry.initialTtl}
                    </span>
                  </div>
                </button>

                {isOpen && (
                  <div className="px-4 pb-3 pl-10">
                    <pre className="text-[11px] font-mono text-slate-300 bg-[#111720] border border-white/8 rounded-lg p-3 overflow-x-auto">
                      {JSON.stringify(entry.packet, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
