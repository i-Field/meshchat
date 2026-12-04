import React, { useState } from 'react';
import {
  X,
  HelpCircle,
  Radio,
  Lock,
  AlertTriangle,
  Volume2,
  QrCode,
  Bluetooth,
  Globe,
  KeyRound,
  SlidersHorizontal,
  Compass,
  Smartphone,
} from 'lucide-react';
import type { DevicePlatform, LanguageCode } from '../types/mesh';

interface UserGuideModalProps {
  open: boolean;
  onClose: () => void;
  lang: LanguageCode;
  platform: DevicePlatform;
  onStartTour: () => void;
  onOpenTransports: () => void;
  onOpenDm: () => void;
  onOpenSmartSetup: () => void;
}

type GuideTab = 'start' | 'offline' | 'map';

export const UserGuideModal: React.FC<UserGuideModalProps> = ({
  open,
  onClose,
  lang,
  platform,
  onStartTour,
  onOpenTransports,
  onOpenDm,
  onOpenSmartSetup,
}) => {
  const [tab, setTab] = useState<GuideTab>('start');

  if (!open) return null;

  const isUk = lang === 'uk';
  const isRu = lang === 'ru' || isUk;

  const copy = isRu
    ? {
        title: isUk ? 'Як користуватися meshchat' : 'Как пользоваться meshchat',
        subtitle: isUk
          ? 'Коротка інструкція: онлайн, повний офлайн та шифрування'
          : 'Краткая инструкция: онлайн, полный офлайн и шифрование',
        tabs: {
          start: isUk ? 'Старт' : 'Быстрый старт',
          offline: isUk ? 'Без мережі' : 'Без интернета',
          map: isUk ? 'Кнопки' : 'Что где',
        },
        openLinks: isUk ? 'Канали зв’язку' : 'Каналы связи',
        startTour: isUk ? 'Інтерактивний тур' : 'Тур по экрану',
        closeBtn: isUk ? 'Зрозуміло' : 'Понятно',
      }
    : {
        title: 'How to Use meshchat',
        subtitle: 'Quick guide: online relay, 100% off-grid modes & E2E encryption',
        tabs: {
          start: 'Quick Start',
          offline: 'Off-Grid',
          map: 'Controls',
        },
        openLinks: 'Open Links',
        startTour: 'Screen Tour',
        closeBtn: 'Got it',
      };

  return (
    <div
      className="fixed inset-0 z-[75] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-guide-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90dvh] flex flex-col bg-[#0d121a] border border-cyan-400/25 rounded-t-2xl sm:rounded-2xl shadow-[0_0_40px_rgba(45,212,191,0.16)] overflow-hidden pb-safe-bottom sm:pb-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-white/10 bg-[#111720] flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs font-mono text-[#2DD4BF]">
              <HelpCircle className="w-4 h-4" />
              <span>{isRu ? 'ПАМЯТКА ПОЛЬЗОВАТЕЛЯ' : 'USER GUIDE'}</span>
            </div>
            <h2 id="user-guide-title" className="text-base font-bold text-slate-100">
              {copy.title}
            </h2>
            <p className="text-xs text-slate-400">{copy.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-slate-100 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Switcher */}
        <div className="px-4 pt-3 pb-2 bg-[#0E131A] border-b border-white/8 grid grid-cols-3 gap-1.5 shrink-0">
          {(['start', 'offline', 'map'] as GuideTab[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`h-9 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                tab === id
                  ? 'bg-[#2DD4BF] text-[#05080d] font-semibold'
                  : 'bg-[#171F2B] text-slate-300 hover:text-slate-100 border border-white/8'
              }`}
            >
              {copy.tabs[id]}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="p-4 space-y-3 overflow-y-auto flex-1 text-xs leading-relaxed">
          {tab === 'start' && (
            <>
              <div className="p-3 rounded-xl bg-[#141B24] border border-emerald-500/25 space-y-1.5">
                <div className="font-semibold text-emerald-300 flex items-center gap-2">
                  <Globe className="w-4 h-4 shrink-0" />
                  <span>
                    {isRu
                      ? '1. Общий эфир (если есть интернет)'
                      : '1. Public Broadcast (Online via Bridge)'}
                  </span>
                </div>
                <p className="text-slate-300">
                  {isRu
                    ? 'Пишите во вкладке «Эфир» — сообщения передаются соседним узлам и автоматически синхронизируются между устройствами через Cloudflare KV-шлюз.'
                    : 'Write in the Broadcast tab — messages hop across peers and sync between devices through the Cloudflare KV gateway.'}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#141B24] border border-sky-400/25 space-y-1.5">
                <div className="font-semibold text-sky-300 flex items-center gap-2">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>
                    {isRu
                      ? '2. Личные чаты с E2E-шифрованием'
                      : '2. Encrypted Direct Messages (E2E)'}
                  </span>
                </div>
                <p className="text-slate-300">
                  {isRu
                    ? 'Перед перепиской нажмите на логотип «meshchat» сверху по центру → «Разослать мой ключ (ECDH)». Когда собеседник сделает то же самое, откройте вкладку «Личные».'
                    : 'Tap the top-center "meshchat" hub button → "Broadcast My Key (ECDH)". Once your peer shares theirs, chat privately in the Direct tab.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDm();
                  }}
                  className="mt-1 h-8 px-3 rounded-lg bg-sky-500/15 border border-sky-400/35 text-sky-300 text-[11px] font-medium cursor-pointer"
                >
                  {isRu ? 'Перейти в Личные →' : 'Open Direct →'}
                </button>
              </div>

              <div className="p-3 rounded-xl bg-[#141B24] border border-red-500/30 space-y-1.5">
                <div className="font-semibold text-red-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{isRu ? '3. Экстренный SOS-маяк' : '3. Emergency SOS Beacon'}</span>
                </div>
                <p className="text-slate-300">
                  {isRu
                    ? 'Вкладка «SOS» отправляет сигнал с максимальным приоритетом и радиусом TTL = 7 (до 7 пересылок через чужие устройства), прикрепляя GPS-координаты.'
                    : 'The SOS tab broadcasts high-priority alerts with TTL = 7 hops across neighbor devices and attaches optional GPS coordinates.'}
                </p>
              </div>
            </>
          )}

          {tab === 'offline' && (
            <>
              <p className="text-slate-300">
                {isRu
                  ? 'Когда мобильной сети и Wi-Fi нет, два телефона рядом можно соединить 3 реальными способами (раздел «Узлы» → «Каналы»):'
                  : 'With zero internet or cell service, connect nearby phones using 3 real transports (Nodes → Links):'}
              </p>

              <div className="p-3 rounded-xl bg-[#141B24] border border-violet-400/30 space-y-1.5">
                <div className="font-semibold text-violet-300 flex items-center gap-2">
                  <Volume2 className="w-4 h-4 shrink-0" />
                  <span>
                    {isRu
                      ? '🔊 Звуком (работает даже в iPhone / Telegram)'
                      : '🔊 Sound / Acoustic Modem (Works in Safari & Telegram)'}
                  </span>
                </div>
                <p className="text-slate-300">
                  {isRu
                    ? 'На одном телефоне включите «Слушать микрофоном», на другом отправьте текст через звуковой модем — данные передадутся по воздуху через динамик.'
                    : 'Enable microphone listening on one phone and transmit on the other — encrypted packets travel over sound waves.'}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#141B24] border border-emerald-400/30 space-y-1.5">
                <div className="font-semibold text-emerald-300 flex items-center gap-2">
                  <QrCode className="w-4 h-4 shrink-0" />
                  <span>
                    {isRu
                      ? '📷 По Wi-Fi / Точке доступа через QR (без интернета)'
                      : '📷 Local Wi-Fi / Hotspot via QR (No Internet Needed)'}
                  </span>
                </div>
                <p className="text-slate-300">
                  {isRu
                    ? 'Раздайте локальную точку доступа (без сим-карты/интернета). Один жмёт «Создать Offer», второй сканирует QR камерой и показывает ответный QR — P2P канал готов.'
                    : 'Connect to the same local hotspot/Wi-Fi. One creates an Offer QR, the other scans and returns an Answer QR for serverless P2P.'}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#141B24] border border-sky-400/30 space-y-1.5">
                <div className="font-semibold text-sky-300 flex items-center gap-2">
                  <Bluetooth className="w-4 h-4 shrink-0" />
                  <span>{isRu ? '🔵 Bluetooth Mesh (BLE)' : '🔵 Bluetooth LE Mesh'}</span>
                </div>
                <p className="text-slate-300">
                  {platform === 'ios'
                    ? isRu
                      ? 'Обычный Safari/Telegram на iPhone блокирует Bluetooth. Откройте ссылку в бесплатном браузере Bluefy (App Store) или установите нативное iOS-приложение из раздела Ключи.'
                      : 'Apple blocks Web Bluetooth in Safari/Telegram. Open this URL in Bluefy (App Store) or install the native iOS BLE build.'
                    : isRu
                    ? 'На Android откройте сайт в Google Chrome или установите нативный .apk — телефоны смогут находить друг друга по Bluetooth LE.'
                    : 'Open in Chrome on Android or install the native .apk to discover and relay packets over Bluetooth LE.'}
                </p>
              </div>
            </>
          )}

          {tab === 'map' && (
            <div className="space-y-2.5">
              <div className="p-2.5 rounded-xl bg-[#141B24] border border-white/10 flex items-start gap-2.5">
                <Radio className="w-4 h-4 text-[#2DD4BF] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-100">
                    {isRu ? 'Кнопка «meshchat» (сверху по центру)' : 'Top-Center "meshchat" Button'}
                  </div>
                  <p className="text-slate-400">
                    {isRu
                      ? 'Главный пульт узла: вкл/выкл радио и шлюза, ручная синхронизация, очередь Store-and-Forward и рассылка ключа.'
                      : 'Node control hub: radio/gateway switches, manual KV sync, Store-and-Forward flush, and key broadcast.'}
                  </p>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-[#141B24] border border-white/10 flex items-start gap-2.5">
                <SlidersHorizontal className="w-4 h-4 text-[#2DD4BF] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-100">
                    {isRu ? 'Иконка настроек (справа сверху)' : 'Smart Auto-Setup Icon'}
                  </div>
                  <p className="text-slate-400">
                    {isRu
                      ? 'Проверяет устройство и в 1 тап подбирает оптимальный режим под онлайн или полный офлайн.'
                      : 'Checks device capabilities and auto-tunes radio radius, TTL, and gateway mode in one tap.'}
                  </p>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-[#141B24] border border-white/10 flex items-start gap-2.5">
                <KeyRound className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-100">
                    {isRu ? 'Ключ (паспорт узла)' : 'Key Icon (Node Identity)'}
                  </div>
                  <p className="text-slate-400">
                    {isRu
                      ? 'Показывает ваш крипто-отпечаток, позволяет сменить ключи или скачать нативную сборку iOS / Android.'
                      : 'View your cryptographic fingerprint, rotate keys, or access native iOS / Android BLE builds.'}
                  </p>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-[#141B24] border border-white/10 flex items-start gap-2.5">
                <Smartphone className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-100">
                    {isRu ? 'Работа без интернета (PWA)' : 'Install for Full Offline (PWA)'}
                  </div>
                  <p className="text-slate-400">
                    {isRu
                      ? 'В Safari нажмите «Поделиться → На экран Домой» — приложение сохранится в память телефона и откроется даже в авиарежиме.'
                      : 'Add to Home Screen in Safari or Chrome so the app launches instantly even in airplane mode.'}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-3.5 border-t border-white/10 bg-[#111720] grid grid-cols-3 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenTransports();
            }}
            className="h-10 px-2 rounded-xl bg-[#171F2B] hover:bg-[#1E293B] border border-cyan-400/30 text-sky-300 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Radio className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{copy.openLinks}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onStartTour();
            }}
            className="h-10 px-2 rounded-xl bg-[#171F2B] hover:bg-[#1E293B] border border-white/12 text-slate-200 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5 text-[#2DD4BF] shrink-0" />
            <span className="truncate">{copy.startTour}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (tab === 'map') {
                onClose();
                onOpenSmartSetup();
              } else {
                onClose();
              }
            }}
            className="h-10 px-2 rounded-xl bg-[#2DD4BF] hover:bg-[#5EEAD4] text-[#05080d] text-xs font-semibold inline-flex items-center justify-center cursor-pointer"
          >
            {copy.closeBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
