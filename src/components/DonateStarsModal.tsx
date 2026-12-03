import React, { useState } from 'react';
import { Star, X, CheckCircle2, ExternalLink } from 'lucide-react';
import { validateRelayEndpoint } from '../engine/meshRelay';
import { getTranslations } from '../i18n/translations';
import type { LanguageCode } from '../types/mesh';

interface DonateStarsModalProps {
  open: boolean;
  onClose: () => void;
  relayEndpoint: string;
  lang: LanguageCode;
}

const STAR_TIERS = [
  { id: 'support_25', amount: 25 },
  { id: 'support_50', amount: 50 },
  { id: 'support_100', amount: 100 },
  { id: 'support_250', amount: 250 },
  { id: 'support_500', amount: 500 },
] as const;

interface TgWebApp {
  initData?: string;
  openInvoice?: (url: string, cb?: (status: string) => void) => void;
}

export const DonateStarsModal: React.FC<DonateStarsModalProps> = ({
  open,
  onClose,
  relayEndpoint,
  lang,
}) => {
  const t = getTranslations(lang);
  const [selectedTier, setSelectedTier] = useState<(typeof STAR_TIERS)[number]>(STAR_TIERS[1]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paidStatus, setPaidStatus] = useState<'paid' | 'cancelled' | null>(null);
  const [fallbackLink, setFallbackLink] = useState<string | null>(null);

  if (!open) return null;

  const handleDonate = async () => {
    setError(null);
    setPaidStatus(null);
    setFallbackLink(null);

    const tg = (window as unknown as { Telegram?: { WebApp?: TgWebApp } }).Telegram?.WebApp;
    const rawEndpoint = relayEndpoint.trim() || 'https://meshchat.qx420.workers.dev';
    const validated = validateRelayEndpoint(rawEndpoint);
    if (!validated.ok || !validated.url) {
      setError(!validated.ok ? validated.error : 'Invalid endpoint');
      return;
    }
    const base = validated.url;
    setLoading(true);
    try {
      const resp = await fetch(`${base}/create-stars-invoice`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId: selectedTier.id,
          amount: selectedTier.amount,
          initData: tg?.initData || '',
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        invoiceLink?: string;
        error?: string;
      };

      if (!resp.ok || !data.ok || !data.invoiceLink) {
        throw new Error(data.error || `Server error (${resp.status})`);
      }

      if (tg && typeof tg.openInvoice === 'function') {
        tg.openInvoice(data.invoiceLink, (status) => {
          if (status === 'paid') {
            setPaidStatus('paid');
          } else if (status === 'cancelled') {
            setPaidStatus('cancelled');
          }
        });
      } else {
        setFallbackLink(data.invoiceLink);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Telegram Stars invoice error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="donate-stars-title"
    >
      <div className="w-full max-w-md bg-[#111720] border border-white/12 rounded-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="donate-stars-title" className="text-base font-semibold text-slate-100 flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
              {t.donate.title}
            </h2>
            <p className="text-xs text-slate-400 mt-1">{t.donate.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.smart.closeBtn}
            className="min-h-[40px] min-w-[40px] rounded-lg bg-[#0B0F14] border border-white/10 text-slate-400 hover:text-slate-100 inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-5 gap-2">
          {STAR_TIERS.map((tier) => {
            const active = selectedTier.id === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => setSelectedTier(tier)}
                className={`h-11 rounded-lg border text-xs font-mono font-semibold tabular-nums transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                    : 'bg-[#0B0F14] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                {tier.amount} ★
              </button>
            );
          })}
        </div>

        {paidStatus === 'paid' && (
          <div className="bg-emerald-500/12 border border-emerald-500/30 rounded-xl p-3 text-xs text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {t.donate.paidSuccess}
          </div>
        )}

        {paidStatus === 'cancelled' && (
          <div className="bg-[#0B0F14] border border-white/10 rounded-xl p-3 text-xs text-slate-400">
            {t.donate.cancelled}
          </div>
        )}

        {error && (
          <div className="bg-red-500/12 border border-red-500/30 rounded-xl p-3 text-xs text-red-300">
            {error}
          </div>
        )}

        {fallbackLink && (
          <div className="bg-[#0B0F14] border border-amber-500/30 rounded-xl p-3 space-y-2">
            <p className="text-xs text-slate-300">{t.donate.outsideTg}</p>
            <a
              href={fallbackLink}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 hover:underline break-all"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              {t.donate.openInvoice} ({selectedTier.amount} ★)
            </a>
          </div>
        )}

        <button
          type="button"
          onClick={handleDonate}
          disabled={loading}
          className="w-full h-12 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0B0F14] text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
        >
          <Star className="w-4 h-4 fill-[#0B0F14]" />
          {loading ? t.donate.creating : `${t.donate.sendStars} ${selectedTier.amount} ★`}
        </button>
      </div>
    </div>
  );
};
