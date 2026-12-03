import React, { useState } from 'react';
import { KeyRound, Copy, Check, RefreshCw, X, Download, Shield, Smartphone } from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import type { LanguageCode, NodeIdentity } from '../types/mesh';
import { RELAY_WORKER_JS, downloadTextFile } from '../utils/singleFileExport';

interface IdentityModalProps {
  open: boolean;
  onClose: () => void;
  identity: NodeIdentity | null;
  storageBackend: string;
  lang: LanguageCode;
  onRotateIdentity: () => Promise<void>;
  onOpenNativeBuild: () => void;
}

const ARCHITECTURE_CHECKLIST = [
  {
    title: 'Forward Secrecy (Double Ratchet)',
    desc: 'Static ECDH P-256 keys are used in MVP. Upgrade to ephemeral X25519 / Double Ratchet for forward secrecy.',
  },
  {
    title: 'Key Verification (QR / Safety Number)',
    desc: 'Verify 16-char Safety Numbers or QR out-of-band to defend against MITM during initial peer discovery.',
  },
  {
    title: 'BLE / LoRa MTU Fragmentation',
    desc: 'BLE GATT limits packets to 185–512 B and LoRa to 50–240 B. Binary CBOR + chunking with CRC handles physical radio.',
  },
  {
    title: 'RF Collision Avoidance (Jitter + Rate Limit)',
    desc: 'Randomized backoff jitter (20–150 ms) and per-senderId packet quotas prevent broadcast storms.',
  },
  {
    title: 'Replay Window & Bounded Seen-ID Cache',
    desc: 'Reject stale timestamps (>1h) and store seen packet IDs in a bounded ring buffer / IndexedDB.',
  },
];

export const IdentityModal: React.FC<IdentityModalProps> = ({
  open,
  onClose,
  identity,
  storageBackend,
  lang,
  onRotateIdentity,
  onOpenNativeBuild,
}) => {
  const t = getTranslations(lang);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [rotating, setRotating] = useState(false);

  if (!open || !identity) return null;

  const copyValue = async (field: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // ignore
    }
  };

  const handleRotate = async () => {
    setRotating(true);
    try {
      await onRotateIdentity();
    } finally {
      setRotating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="identity-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#111720] border border-white/12 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="identity-modal-title" className="text-lg font-semibold text-slate-100 flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-[#2DD4BF]" />
              {t.identity.title}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {t.identity.subtitle}: {storageBackend}
            </p>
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="bg-[#0B0F14] border border-white/8 rounded-xl p-3.5">
            <div className="text-xs text-slate-400">{t.identity.shortId}</div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="text-base font-mono font-semibold text-[#2DD4BF] tabular-nums">
                {identity.nodeId}
              </span>
              <button
                type="button"
                onClick={() => copyValue('nodeId', identity.nodeId)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/5 cursor-pointer"
                title={t.identity.copy}
              >
                {copiedField === 'nodeId' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="bg-[#0B0F14] border border-white/8 rounded-xl p-3.5">
            <div className="text-xs text-slate-400">{t.identity.safetyNumber}</div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="text-sm font-mono font-semibold text-slate-100 tabular-nums">
                {identity.fingerprint}
              </span>
              <button
                type="button"
                onClick={() => copyValue('fp', identity.fingerprint)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/5 cursor-pointer"
                title={t.identity.copy}
              >
                {copiedField === 'fp' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <div className="bg-[#0B0F14] border border-white/8 rounded-xl p-3.5">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-xs font-medium text-slate-300">{t.identity.ecdhPub}</span>
              <button
                type="button"
                onClick={() => copyValue('ecdh', identity.ecdhPubB64)}
                className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-[#2DD4BF] cursor-pointer"
              >
                {copiedField === 'ecdh' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {t.identity.copy}
              </button>
            </div>
            <p className="text-xs font-mono text-slate-400 break-all select-all">{identity.ecdhPubB64}</p>
          </div>

          <div className="bg-[#0B0F14] border border-white/8 rounded-xl p-3.5">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-xs font-medium text-slate-300">{t.identity.ecdsaPub}</span>
              <button
                type="button"
                onClick={() => copyValue('ecdsa', identity.ecdsaPubB64)}
                className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-[#2DD4BF] cursor-pointer"
              >
                {copiedField === 'ecdsa' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {t.identity.copy}
              </button>
            </div>
            <p className="text-xs font-mono text-slate-400 break-all select-all">{identity.ecdsaPubB64}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={handleRotate}
            disabled={rotating}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg text-xs font-medium bg-[#0B0F14] border border-white/12 text-slate-200 hover:border-white/25 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${rotating ? 'animate-spin' : ''}`} />
            {t.identity.rotateKeys}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenNativeBuild();
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[42px] rounded-lg text-xs font-medium bg-[#171F2B] border border-cyan-400/30 text-sky-300 hover:border-[#2DD4BF]/60 transition-colors cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5" />
              {lang === 'en' ? 'APK / IPA (Native BLE)' : 'APK / IPA (BLE без платы)'}
            </button>

            <a
              href="/meshchat-project.zip"
              download="meshchat-project.zip"
              className="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[42px] rounded-lg text-xs font-medium bg-[#171F2B] border border-emerald-400/35 text-emerald-300 hover:border-emerald-400/70 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              {lang === 'en' ? 'Project (.zip)' : lang === 'uk' ? 'Весь проєкт (.zip)' : 'Весь проект (.zip)'}
            </a>

            <button
              type="button"
              onClick={() => downloadTextFile('relay-worker.js', RELAY_WORKER_JS, 'application/javascript')}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg text-xs font-semibold bg-[#2DD4BF] text-[#0B0F14] hover:bg-[#5EEAD4] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {t.identity.downloadWorker}
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-white/8 space-y-3">
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#2DD4BF]" />
            {t.identity.archTitle}
          </h3>
          <div className="space-y-2.5">
            {ARCHITECTURE_CHECKLIST.map((item, idx) => (
              <div key={item.title} className="bg-[#0B0F14] border border-white/6 rounded-xl p-3">
                <div className="text-xs font-semibold text-slate-200">
                  0{idx + 1}. {item.title}
                </div>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
