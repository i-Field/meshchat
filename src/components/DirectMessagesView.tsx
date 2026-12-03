import React, { useState, useRef, useEffect } from 'react';
import {
  Lock,
  Send,
  ShieldCheck,
  ShieldAlert,
  Eye,
  EyeOff,
  MessageSquareLock,
  Check,
  CheckCheck,
  Clock,
  UserPlus,
  Radio,
  Copy,
} from 'lucide-react';
import { encodePeerContactCode } from '../crypto/meshCrypto';
import { getLocaleForLang, getTranslations } from '../i18n/translations';
import type { ChatMessage, LanguageCode, VirtualNode } from '../types/mesh';

interface DirectMessagesViewProps {
  peers: VirtualNode[];
  selectedPeerId: string;
  onSelectPeer: (peerId: string) => void;
  onToggleVerifyPeer: (peerId: string) => void;
  messages: ChatMessage[];
  onSendDM: (peer: VirtualNode, text: string, autoReply: boolean) => Promise<void>;
  onAnnounceIdentity: () => Promise<void>;
  onAddContactByCode: (code: string) => Promise<void>;
  localNode: VirtualNode | null;
  lang: LanguageCode;
}

function formatTime(ts: number, locale: string): string {
  return new Date(ts).toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const DirectMessagesView: React.FC<DirectMessagesViewProps> = ({
  peers,
  selectedPeerId,
  onSelectPeer,
  onToggleVerifyPeer,
  messages,
  onSendDM,
  onAnnounceIdentity,
  onAddContactByCode,
  localNode,
  lang,
}) => {
  const t = getTranslations(lang);
  const locale = getLocaleForLang(lang);
  const [text, setText] = useState('');
  const [autoReply, setAutoReply] = useState(true);
  const [sending, setSending] = useState(false);
  const [showCipherIds, setShowCipherIds] = useState<Record<string, boolean>>({});
  const [addPanelOpen, setAddPanelOpen] = useState(false);
  const [contactCodeInput, setContactCodeInput] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [announced, setAnnounced] = useState(false);
  const [copiedMyKey, setCopiedMyKey] = useState(false);
  const feedEndRef = useRef<HTMLDivElement>(null);

  const sortedPeers = [...peers].sort((a, b) => {
    const aReal = a.isRealPeer ? 1 : 0;
    const bReal = b.isRealPeer ? 1 : 0;
    if (aReal !== bReal) return bReal - aReal;
    return (b.lastSeenAt || 0) - (a.lastSeenAt || 0);
  });

  const selectedPeer = sortedPeers.find((p) => p.id === selectedPeerId) || sortedPeers[0] || null;
  const isRealPeer = Boolean(selectedPeer?.isRealPeer);

  const threadMessages = messages.filter(
    (m) =>
      selectedPeer &&
      ((m.senderId === selectedPeer.id && m.recipientId === localNode?.id) ||
        (m.senderId === localNode?.id && m.recipientId === selectedPeer.id))
  );

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [threadMessages.length, selectedPeerId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPeer || !text.trim() || sending) return;
    setSending(true);
    try {
      await onSendDM(selectedPeer, text.trim(), isRealPeer ? false : autoReply);
      setText('');
    } finally {
      setSending(false);
    }
  };

  const handleAnnounce = async () => {
    await onAnnounceIdentity();
    setAnnounced(true);
    setTimeout(() => setAnnounced(false), 1800);
  };

  const handleCopyMyCode = async () => {
    if (!localNode) return;
    const code = encodePeerContactCode(localNode.identity, localNode.name);
    try {
      await navigator.clipboard.writeText(code);
      setCopiedMyKey(true);
      setTimeout(() => setCopiedMyKey(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactCodeInput.trim()) return;
    setContactError(null);
    try {
      await onAddContactByCode(contactCodeInput.trim());
      setContactCodeInput('');
      setAddPanelOpen(false);
    } catch (err) {
      setContactError(err instanceof Error ? err.message : 'Invalid contact code');
    }
  };

  const toggleCipher = (id: string) => {
    setShowCipherIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const isEn = lang !== 'ru' && lang !== 'uk';
  const isUk = lang === 'uk';

  return (
    <div className="flex flex-col lg:flex-row h-full min-h-0">
      {/* Peer list */}
      <div className="lg:w-76 border-b lg:border-b-0 lg:border-r border-white/8 bg-[#111720] flex flex-col shrink-0 max-h-[38vh] lg:max-h-none">
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-white/8">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-300">{t.dm.peersTitle}</span>
            <span className="text-xs font-mono text-slate-500 tabular-nums">{sortedPeers.length}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleAnnounce()}
              title={isEn ? 'Broadcast my E2E key' : isUk ? 'Оголосити свій ключ' : 'Объявить свой ключ'}
              className="h-8 px-2 rounded-lg bg-[#0B0F14] border border-white/10 hover:border-[#2DD4BF]/50 text-[11px] text-[#2DD4BF] inline-flex items-center gap-1 cursor-pointer"
            >
              <Radio className="w-3 h-3" />
              <span>{announced ? 'OK' : isEn ? 'Announce' : isUk ? 'Маяк' : 'Маяк'}</span>
            </button>
            <button
              type="button"
              onClick={() => setAddPanelOpen((v) => !v)}
              title={isEn ? 'Add contact by key' : isUk ? 'Додати контакт' : 'Добавить по ключу'}
              className="h-8 px-2 rounded-lg bg-[#0B0F14] border border-white/10 hover:border-sky-400/50 text-[11px] text-sky-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <UserPlus className="w-3 h-3" />
            </button>
          </div>
        </div>

        {addPanelOpen && (
          <form onSubmit={handleAddContact} className="p-3 border-b border-white/8 bg-[#0B0F14] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-slate-300">
                {isEn ? 'Exchange E2E Key (MCKEY:)' : isUk ? 'Обмін ключами (MCKEY:)' : 'Обмен ключом (MCKEY:)'}
              </span>
              {localNode && (
                <button
                  type="button"
                  onClick={() => void handleCopyMyCode()}
                  className="text-[11px] text-[#2DD4BF] inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedMyKey ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedMyKey ? 'OK' : isEn ? 'My Key' : isUk ? 'Мій ключ' : 'Мой ключ'}
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={contactCodeInput}
                onChange={(e) => setContactCodeInput(e.target.value)}
                placeholder="MCKEY:..."
                className="flex-1 min-w-0 h-9 px-2.5 rounded-lg bg-[#111720] border border-white/12 text-[11px] font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-[#2DD4BF]"
              />
              <button
                type="submit"
                className="h-9 px-2.5 rounded-lg bg-[#2DD4BF] text-[#0B0F14] text-[11px] font-semibold cursor-pointer shrink-0"
              >
                +
              </button>
            </div>
            {contactError && <p className="text-[11px] text-red-400">{contactError}</p>}
          </form>
        )}

        <div className="flex lg:flex-col p-2 gap-1.5 overflow-x-auto lg:overflow-y-auto">
          {sortedPeers.map((peer) => {
            const active = selectedPeer?.id === peer.id;
            const unreadOrCount = messages.filter(
              (m) => m.senderId === peer.id || m.recipientId === peer.id
            ).length;

            return (
              <button
                key={peer.id}
                type="button"
                onClick={() => onSelectPeer(peer.id)}
                className={`text-left px-3 py-2.5 min-h-[44px] rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer shrink-0 lg:shrink ${
                  active
                    ? 'bg-[#171F2B] border-[#2DD4BF]/40 text-slate-100'
                    : 'bg-transparent border-transparent hover:bg-white/4 text-slate-300'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-medium truncate">{peer.name}</span>
                    {peer.isRealPeer && (
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#2DD4BF]/15 text-[#2DD4BF] border border-[#2DD4BF]/30 uppercase shrink-0">
                        {peer.transportSource || 'LIVE'}
                      </span>
                    )}
                    {peer.verifiedPeer ? (
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    )}
                  </div>
                  <div className="text-xs font-mono text-slate-400 tabular-nums flex items-center gap-1.5 mt-0.5">
                    <span>{peer.id}</span>
                    <span aria-hidden="true">·</span>
                    <span className={peer.online ? 'text-emerald-400' : 'text-slate-500'}>
                      {peer.online ? t.dm.online : t.dm.offline}
                    </span>
                  </div>
                </div>
                {unreadOrCount > 0 && (
                  <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
                    {unreadOrCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Chat Thread */}
      <div className="flex-1 flex flex-col min-h-0">
        {selectedPeer ? (
          <>
            {/* Peer E2E Security Header */}
            <div className="px-4 py-3 border-b border-white/8 bg-[#111720] flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#2DD4BF] shrink-0" />
                  <h2 className="text-sm font-semibold text-slate-100 truncate">
                    {selectedPeer.name}
                  </h2>
                  <span className="text-xs font-mono text-slate-400 tabular-nums">
                    {selectedPeer.id}
                  </span>
                  {selectedPeer.isRealPeer && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      REAL PEER
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums truncate">
                  {t.dm.fingerprint}: {selectedPeer.identity.fingerprint}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onToggleVerifyPeer(selectedPeer.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedPeer.verifiedPeer
                    ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
                    : 'bg-amber-500/12 border-amber-500/30 text-amber-300 hover:bg-amber-500/20'
                }`}
              >
                {selectedPeer.verifiedPeer ? (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {t.dm.verifiedBtn}
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-3.5 h-3.5" />
                    {t.dm.verifyBtn}
                  </>
                )}
              </button>
            </div>

            {/* Thread messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {threadMessages.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
                  <MessageSquareLock className="w-10 h-10 text-slate-600 mb-3" />
                  <p className="text-sm font-medium text-slate-300">
                    {t.dm.emptyTitle} {selectedPeer.name}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-md">{t.dm.emptyDesc}</p>
                </div>
              ) : (
                threadMessages.map((msg) => {
                  const showCipher = Boolean(showCipherIds[msg.id]);
                  const status = msg.buffered
                    ? 'queued'
                    : msg.deliveryStatus || (msg.isLocal ? 'sent' : 'delivered');
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${msg.isLocal ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[85%] sm:max-w-[75%] px-3.5 py-2.5 border ${
                          msg.isLocal
                            ? 'bg-[#0f2428] border-[#2DD4BF]/35 rounded-2xl rounded-br-sm'
                            : 'bg-[#111720] border-white/10 rounded-2xl rounded-bl-sm'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400 mb-1">
                          <span className="font-medium text-slate-200">{msg.senderName}</span>
                          <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[11px]">
                            {msg.viaBle && <span className="text-sky-400">BLE</span>}
                            {msg.viaWifiP2p && <span className="text-emerald-400">Wi-Fi</span>}
                            <span>
                              {t.dm.hops}: {msg.hops}
                            </span>
                          </span>
                        </div>

                        <p className="text-sm text-slate-100 leading-relaxed whitespace-pre-wrap break-words">
                          {msg.text}
                        </p>

                        <div className="mt-1.5 flex items-center justify-end gap-2 text-[11px] font-mono tabular-nums text-slate-400">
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

                        {msg.rawCiphertext && (
                          <div className="mt-2 pt-2 border-t border-white/8 flex flex-col gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleCipher(msg.id)}
                              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-[#2DD4BF] transition-colors self-start cursor-pointer"
                            >
                              {showCipher ? (
                                <>
                                  <EyeOff className="w-3.5 h-3.5" />
                                  {t.dm.hideCipher}
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3.5 h-3.5" />
                                  {t.dm.showCipher}
                                </>
                              )}
                            </button>
                            {showCipher && (
                              <pre className="text-[11px] font-mono text-slate-400 bg-[#0B0F14] p-2 rounded-lg border border-white/6 overflow-x-auto">
                                {JSON.stringify(msg.rawCiphertext, null, 2)}
                              </pre>
                            )}
                          </div>
                        )}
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
              className="p-3 sm:p-4 border-t border-white/8 bg-[#111720] space-y-2.5"
            >
              {!isRealPeer && (
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoReply}
                      onChange={(e) => setAutoReply(e.target.checked)}
                      className="rounded border-white/20 bg-[#0B0F14] accent-[#2DD4BF]"
                    />
                    <span>{t.dm.autoReplyLabel}</span>
                  </label>
                </div>
              )}

              <div className="flex items-center gap-2.5">
                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={`${t.dm.placeholder} ${selectedPeer.name}...`}
                  className="flex-1 h-11 px-3.5 rounded-lg bg-[#0B0F14] border border-white/12 text-base sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#2DD4BF]"
                />
                <button
                  type="submit"
                  disabled={!text.trim() || sending}
                  className="h-11 px-5 rounded-lg bg-[#2DD4BF] text-[#0B0F14] text-sm font-semibold hover:bg-[#5EEAD4] disabled:opacity-40 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  {t.dm.send}
                </button>
              </div>
            </form>
          </>
        ) : null}
      </div>
    </div>
  );
};
