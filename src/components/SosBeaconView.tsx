import React, { useEffect, useState } from 'react';
import { AlertTriangle, MapPin, Navigation, ShieldCheck, Radio } from 'lucide-react';
import { getLocaleForLang, getTranslations } from '../i18n/translations';
import type { ChatMessage, GeoCoords, LanguageCode } from '../types/mesh';

interface SosBeaconViewProps {
  sosMessages: ChatMessage[];
  lang: LanguageCode;
  onSendSos: (status: string, text: string, coords?: GeoCoords) => Promise<void>;
  onSimulatePeerSos: () => Promise<void>;
}

function formatTime(ts: number, locale: string): string {
  return new Date(ts).toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const SosBeaconView: React.FC<SosBeaconViewProps> = ({
  sosMessages,
  lang,
  onSendSos,
  onSimulatePeerSos,
}) => {
  const t = getTranslations(lang);
  const locale = getLocaleForLang(lang);
  const [statusIdx, setStatusIdx] = useState(0);
  const [note, setNote] = useState('');
  const [lat, setLat] = useState('55.75580');
  const [lon, setLon] = useState('37.61730');
  const [acc, setAcc] = useState<number | undefined>(undefined);
  const [includeCoords, setIncludeCoords] = useState(true);
  const [locLoading, setLocLoading] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    setLocError(null);
  }, [lang]);

  const activeStatus = t.sos.presets[statusIdx] || t.sos.presets[0];

  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      setLocError(t.sos.geoUnavailable);
      return;
    }
    setLocLoading(true);
    setLocError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(5));
        setLon(pos.coords.longitude.toFixed(5));
        setAcc(pos.coords.accuracy);
        setIncludeCoords(true);
        setLocLoading(false);
      },
      (err) => {
        setLocError(`${t.sos.geoErrorPrefix} (${err.message}).`);
        setLocLoading(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    try {
      const parsedLat = Number(lat);
      const parsedLon = Number(lon);
      const coords =
        includeCoords && Number.isFinite(parsedLat) && Number.isFinite(parsedLon)
          ? { lat: parsedLat, lon: parsedLon, acc }
          : undefined;

      const textBody = note.trim() ? `${activeStatus}: ${note.trim()}` : activeStatus;
      await onSendSos(activeStatus, textBody, coords);
      setNote('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 max-w-6xl mx-auto">
        {/* SOS Beacon Transmitter */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-[#111720] border border-red-500/25 rounded-xl p-5 space-y-4 self-start"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400" />
                {t.sos.title}
              </h2>
              <p className="text-xs text-slate-400 mt-1">{t.sos.subtitle}</p>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-300">{t.sos.statusLabel}</label>
            <div className="grid grid-cols-1 gap-1.5">
              {t.sos.presets.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setStatusIdx(idx)}
                  className={`text-left px-3 py-2.5 min-h-[40px] rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    statusIdx === idx
                      ? 'bg-red-500/15 border-red-500/40 text-red-200'
                      : 'bg-[#0B0F14] border-white/8 text-slate-300 hover:border-white/20'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sos-note" className="block text-xs font-medium text-slate-300">
              {t.sos.noteLabel}
            </label>
            <textarea
              id="sos-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.sos.notePlaceholder}
              className="w-full px-3 py-2 rounded-lg bg-[#0B0F14] border border-white/12 text-base sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-red-400"
            />
          </div>

          <div className="space-y-2.5 pt-2 border-t border-white/8">
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeCoords}
                  onChange={(e) => setIncludeCoords(e.target.checked)}
                  className="accent-red-500"
                />
                <span>{t.sos.attachCoords}</span>
              </label>
              <button
                type="button"
                onClick={handleGetLocation}
                disabled={locLoading}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-lg text-xs font-medium bg-[#171F2B] text-slate-200 border border-white/10 hover:border-white/20 cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5 text-[#2DD4BF]" />
                {locLoading ? t.sos.searchingGps : t.sos.getGps}
              </button>
            </div>

            {includeCoords && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="sos-lat" className="block text-[11px] text-slate-400 mb-1">
                    {t.sos.lat}
                  </label>
                  <input
                    id="sos-lat"
                    type="text"
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-lg bg-[#0B0F14] border border-white/12 text-xs font-mono tabular-nums text-slate-100 focus:outline-none focus:border-red-400"
                  />
                </div>
                <div>
                  <label htmlFor="sos-lon" className="block text-[11px] text-slate-400 mb-1">
                    {t.sos.lon}
                  </label>
                  <input
                    id="sos-lon"
                    type="text"
                    value={lon}
                    onChange={(e) => setLon(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-lg bg-[#0B0F14] border border-white/12 text-xs font-mono tabular-nums text-slate-100 focus:outline-none focus:border-red-400"
                  />
                </div>
              </div>
            )}

            {locError && <p className="text-xs text-amber-400">{locError}</p>}
          </div>

          <button
            type="submit"
            disabled={sending}
            className="w-full h-12 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <AlertTriangle className="w-4 h-4" />
            {t.sos.sendSosBtn}
          </button>
        </form>

        {/* Active SOS Signals */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">{t.sos.receivedTitle}</h3>
              <p className="text-xs text-slate-400">{t.sos.receivedSub}</p>
            </div>
            <button
              type="button"
              onClick={onSimulatePeerSos}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg text-xs font-medium bg-[#111720] text-slate-200 border border-white/10 hover:border-white/20 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Radio className="w-3.5 h-3.5 text-red-400" />
              {t.sos.simulateSos}
            </button>
          </div>

          {sosMessages.length === 0 ? (
            <div className="bg-[#111720] border border-white/8 rounded-xl p-8 text-center">
              <MapPin className="w-9 h-9 text-slate-600 mx-auto mb-2.5" />
              <p className="text-sm font-medium text-slate-300">{t.sos.emptyTitle}</p>
              <p className="text-xs text-slate-500 mt-1">{t.sos.emptyDesc}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {sosMessages.map((msg) => (
                <div
                  key={msg.id}
                  className="bg-red-950/20 border border-red-500/30 rounded-xl p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-red-400" />
                      <span className="font-semibold text-slate-100">{msg.senderName}</span>
                      <span className="font-mono text-slate-400 tabular-nums">{msg.senderId}</span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="font-mono text-slate-400 tabular-nums">
                        {formatTime(msg.timestamp, locale)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-400 font-mono tabular-nums">
                      <span>
                        {t.sos.hops}: {msg.hops} · TTL: {msg.ttlRemaining}
                      </span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      {msg.viaAudio ? (
                        <span className="inline-flex items-center gap-1 text-violet-300">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          CRC-16 AUDIO
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 ${
                            msg.verifiedSig ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          {msg.verifiedSig ? 'ECDSA OK' : t.broadcast.sigBad}
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-slate-100">{msg.text}</p>

                  {msg.coords && (
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-red-200 pt-1">
                      <MapPin className="w-3.5 h-3.5 text-red-400" />
                      <span>
                        {msg.coords.lat.toFixed(5)}, {msg.coords.lon.toFixed(5)}
                      </span>
                      {msg.coords.acc && (
                        <span className="text-slate-400">
                          ({t.sos.accuracy} ±{Math.round(msg.coords.acc)} m)
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
