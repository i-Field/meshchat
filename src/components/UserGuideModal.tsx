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
  Share2,
  Mountain,
  Zap,
  ShieldCheck,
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

type GuideTab = 'start' | 'offline' | 'cases' | 'map';

interface GuideLocaleContent {
  badge: string;
  title: string;
  subtitle: string;
  tabs: Record<GuideTab, string>;
  footerLinks: string;
  footerTour: string;
  footerClose: string;
  start: {
    onlineTitle: string;
    onlineDesc: string;
    dmTitle: string;
    dmDesc: string;
    dmBtn: string;
    sosTitle: string;
    sosDesc: string;
  };
  offline: {
    intro: string;
    audioTitle: string;
    audioDesc: string;
    qrTitle: string;
    qrDesc: string;
    bleTitle: string;
    bleIos: string;
    bleAndroid: string;
  };
  cases: {
    howTitle: string;
    howDesc: string;
    s1Title: string;
    s1Desc: string;
    s2Title: string;
    s2Desc: string;
    s3Title: string;
    s3Desc: string;
  };
  map: {
    hubTitle: string;
    hubDesc: string;
    smartTitle: string;
    smartDesc: string;
    keyTitle: string;
    keyDesc: string;
    pwaTitle: string;
    pwaDesc: string;
  };
}

const GUIDE_CONTENT: Record<'uk' | 'ru' | 'en', GuideLocaleContent> = {
  uk: {
    badge: 'ПАМ’ЯТКА КОРИСТУВАЧА',
    title: 'Як користуватися meshchat',
    subtitle: 'Онлайн-режим, повний офлайн, шифрування та реальні сценарії',
    tabs: {
      start: 'Старт',
      offline: 'Офлайн',
      cases: 'Приклади',
      map: 'Кнопки',
    },
    footerLinks: 'Канали',
    footerTour: 'Тур',
    footerClose: 'Зрозуміло',
    start: {
      onlineTitle: '1. Загальний ефір (коли є інтернет)',
      onlineDesc:
        'Пишіть у вкладці «Ефір» — повідомлення передаються сусіднім вузлам та автоматично синхронізуються між пристроями через Cloudflare KV-шлюз.',
      dmTitle: '2. Особисті чати з E2E-шифруванням',
      dmDesc:
        'Перед листуванням натисніть на «meshchat» зверху по центру → «Розіслати мій ключ (ECDH)». Коли співрозмовник зробить те саме, відкрийте вкладку «Особисті».',
      dmBtn: 'Перейти в Особисті →',
      sosTitle: '3. Екстрений SOS-маяк',
      sosDesc:
        'Вкладка «SOS» надсилає сигнал із максимальним пріоритетом і радіусом TTL = 7 (до 7 пересилань через інші телефони), прикріплюючи GPS-координати.',
    },
    offline: {
      intro:
        'Коли немає мобільної мережі та Wi-Fi, два телефони поруч можна з’єднати 3 реальними способами (розділ «Вузли» → «Канали зв’язку»):',
      audioTitle: '🔊 Звуком (працює навіть в iPhone / Telegram)',
      audioDesc:
        'На одному телефоні увімкніть «Слухати мікрофоном», на іншому надішліть текст через звуковий модем — дані передадуться повітрям через динамік.',
      qrTitle: '📷 По локальному Wi-Fi через QR (без інтернету)',
      qrDesc:
        'Роздайте точку доступу (SIM-карта й інтернет не потрібні). Один тисне «Створити Offer», інший сканує QR камерою й показує відповідь — прямий P2P-канал готовий.',
      bleTitle: '🔵 Bluetooth Mesh (BLE)',
      bleIos:
        'Звичайний Safari/Telegram на iPhone блокує Bluetooth. Відкрийте посилання в безкоштовному браузері Bluefy (App Store) або встановіть нативний iOS-додаток із розділу Ключі.',
      bleAndroid:
        'На Android відкрийте сайт у Google Chrome або встановіть нативний .apk — телефони знаходитимуть одне одного напряму через Bluetooth LE.',
    },
    cases: {
      howTitle: 'Як це працює (простими словами)',
      howDesc:
        'Замість однієї вишки зв’язку кожен телефон стає міні-ретранслятором. Повідомлення «стрибає» ланцюжком телефон → телефон (Store-and-Forward) і зберігається в зашифрованій черзі, поки не зустріне отримувача або хоча б один вузол з інтернетом.',
      s1Title: '🏔 Гори, ліс, похід або підвал без зв’язку',
      s1Desc:
        'Вежі мобільного зв’язку не ловлять. Група тримає контакт через Bluetooth або локальний Wi-Fi, а кнопка SOS (TTL = 7) передасть координати далі по ланцюжку людей.',
      s2Title: '⚡ Блекаут, концерти або перевантажені вишки',
      s2Desc:
        'Коли мобільний інтернет «ліг», сусіди обмінюються повідомленнями напряму (BLE, звук, QR), а якщо хоч в однієї людини є Starlink/LTE — її шлюз автоматично доставить пакети всій мережі.',
      s3Title: '🔐 Приватне спілкування без центральних серверів',
      s3Desc:
        'Ключі ECDH P-256 + шифрування AES-GCM гарантують: проміжні телефони лише передають зашифрований пакет далі, але не можуть прочитати жодного слова.',
    },
    map: {
      hubTitle: 'Кнопка «meshchat» (зверху по центру)',
      hubDesc:
        'Головний пульт вузла: увімк./вимк. радіо та шлюзу, ручна синхронізація, черга Store-and-Forward і розсилка ключа.',
      smartTitle: 'Іконка налаштувань (справа зверху)',
      smartDesc:
        'Перевіряє пристрій і в 1 тап підбирає оптимальний режим під онлайн або повний офлайн.',
      keyTitle: 'Ключ (паспорт вузла)',
      keyDesc:
        'Показує ваш крипто-відбиток, дозволяє оновити ключі або завантажити нативну збірку iOS / Android.',
      pwaTitle: 'Робота без інтернету (PWA)',
      pwaDesc:
        'У Safari натисніть «Поділитися → На початковий екран» — додаток збережеться в пам’ять і відкриватиметься навіть в авіарежимі.',
    },
  },

  ru: {
    badge: 'ПАМЯТКА ПОЛЬЗОВАТЕЛЯ',
    title: 'Как пользоваться meshchat',
    subtitle: 'Онлайн-режим, полный офлайн, шифрование и реальные сценарии',
    tabs: {
      start: 'Старт',
      offline: 'Без сети',
      cases: 'Зачем',
      map: 'Кнопки',
    },
    footerLinks: 'Каналы',
    footerTour: 'Тур',
    footerClose: 'Понятно',
    start: {
      onlineTitle: '1. Общий эфир (если есть интернет)',
      onlineDesc:
        'Пишите во вкладке «Эфир» — сообщения передаются соседним узлам и автоматически синхронизируются между устройствами через Cloudflare KV-шлюз.',
      dmTitle: '2. Личные чаты с E2E-шифрованием',
      dmDesc:
        'Перед перепиской нажмите на логотип «meshchat» сверху по центру → «Разослать мой ключ (ECDH)». Когда собеседник сделает то же самое, откройте вкладку «Личные».',
      dmBtn: 'Перейти в Личные →',
      sosTitle: '3. Экстренный SOS-маяк',
      sosDesc:
        'Вкладка «SOS» отправляет сигнал с максимальным приоритетом и радиусом TTL = 7 (до 7 пересылок через чужие устройства), прикрепляя GPS-координаты.',
    },
    offline: {
      intro:
        'Когда мобильной сети и Wi-Fi нет, два телефона рядом можно соединить 3 реальными способами (раздел «Узлы» → «Каналы»):',
      audioTitle: '🔊 Звуком (работает даже в iPhone / Telegram)',
      audioDesc:
        'На одном телефоне включите «Слушать микрофоном», на другом отправьте текст через звуковой модем — данные передадутся по воздуху через динамик.',
      qrTitle: '📷 По локальному Wi-Fi через QR (без интернета)',
      qrDesc:
        'Раздайте точку доступа (сим-карта и интернет не нужны). Один жмёт «Создать Offer», второй сканирует QR камерой и показывает ответный QR — P2P-канал готов.',
      bleTitle: '🔵 Bluetooth Mesh (BLE)',
      bleIos:
        'Обычный Safari/Telegram на iPhone блокирует Bluetooth. Откройте ссылку в бесплатном браузере Bluefy (App Store) или установите нативное iOS-приложение из раздела Ключи.',
      bleAndroid:
        'На Android откройте сайт в Google Chrome или установите нативный .apk — телефоны смогут находить друг друга напрямую по Bluetooth LE.',
    },
    cases: {
      howTitle: 'Как это работает (простыми словами)',
      howDesc:
        'Вместо одной вышки связи каждый телефон становится мини-ретранслятором. Сообщение «прыгает» по цепочке телефон → телефон (Store-and-Forward) и ждёт в зашифрованной памяти, пока не встретит получателя или хотя бы один узел с интернетом.',
      s1Title: '🏔 Горы, лес, поход или подвал без связи',
      s1Desc:
        'Мобильная сеть не ловит. Группа держит связь по Bluetooth или локальному Wi-Fi, а кнопка SOS (TTL = 7) пробросит координаты дальше по цепочке людей.',
      s2Title: '⚡ Блэкаут, концерты или перегруженные вышки',
      s2Desc:
        'Когда сотовая сеть «легла», люди рядом общаются напрямую (BLE, звук, QR), а если хотя бы у одного человека есть Starlink/LTE — его шлюз автоматически синхронизирует всю группу.',
      s3Title: '🔐 Приватная переписка без центральных серверов',
      s3Desc:
        'Ключи ECDH P-256 + шифрование AES-GCM гарантируют: чужие телефоны лишь передают пакет по цепочке дальше, но не могут прочитать ни слова.',
    },
    map: {
      hubTitle: 'Кнопка «meshchat» (сверху по центру)',
      hubDesc:
        'Главный пульт узла: вкл/выкл радио и шлюза, ручная синхронизация, очередь Store-and-Forward и рассылка ключа.',
      smartTitle: 'Иконка настроек (справа сверху)',
      smartDesc:
        'Проверяет устройство и в 1 тап подбирает оптимальный режим под онлайн или полный офлайн.',
      keyTitle: 'Ключ (паспорт узла)',
      keyDesc:
        'Показывает ваш крипто-отпечаток, позволяет сменить ключи или скачать нативную сборку iOS / Android.',
      pwaTitle: 'Работа без интернета (PWA)',
      pwaDesc:
        'В Safari нажмите «Поделиться → На экран Домой» — приложение сохранится в память телефона и откроется даже в авиарежиме.',
    },
  },

  en: {
    badge: 'USER GUIDE',
    title: 'How to Use meshchat',
    subtitle: 'Online bridge, 100% off-grid modes, E2E crypto & real scenarios',
    tabs: {
      start: 'Start',
      offline: 'Off-Grid',
      cases: 'Why & Uses',
      map: 'Controls',
    },
    footerLinks: 'Links',
    footerTour: 'Tour',
    footerClose: 'Got it',
    start: {
      onlineTitle: '1. Public Broadcast (Online via Bridge)',
      onlineDesc:
        'Write in Broadcast — messages hop across peers and sync between devices automatically through the Cloudflare KV gateway.',
      dmTitle: '2. Encrypted Direct Messages (E2E)',
      dmDesc:
        'Tap the top-center "meshchat" hub button → "Broadcast My Key (ECDH)". Once your peer shares theirs, chat privately in Direct.',
      dmBtn: 'Open Direct →',
      sosTitle: '3. Emergency SOS Beacon',
      sosDesc:
        'The SOS tab sends high-priority alerts with TTL = 7 hops across neighbor devices and attaches optional GPS coordinates.',
    },
    offline: {
      intro:
        'With zero internet or cell service, connect nearby phones using 3 real transports (Nodes → Links):',
      audioTitle: '🔊 Sound / Acoustic Modem (Works in Safari & Telegram)',
      audioDesc:
        'Enable microphone listening on one phone and transmit on the other — encrypted packets travel over sound waves.',
      qrTitle: '📷 Local Wi-Fi / Hotspot via QR (No Internet Needed)',
      qrDesc:
        'Connect to the same local hotspot/Wi-Fi. One creates an Offer QR, the other scans and returns an Answer QR for serverless P2P.',
      bleTitle: '🔵 Bluetooth LE Mesh',
      bleIos:
        'Apple blocks Web Bluetooth in Safari/Telegram. Open this URL in Bluefy (App Store) or install the native iOS BLE build.',
      bleAndroid:
        'Open in Chrome on Android or install the native .apk to discover and relay packets directly over Bluetooth LE.',
    },
    cases: {
      howTitle: 'How It Works (In Plain English)',
      howDesc:
        'Instead of relying on a cell tower, every phone acts as a mini-repeater. Messages hop phone → phone (Store-and-Forward) and wait safely in encrypted memory until meeting the recipient or any node with internet access.',
      s1Title: '🏔 Hiking, Mountains, Forests & Basements',
      s1Desc:
        'Zero cellular signal. Groups stay connected via Bluetooth or local Wi-Fi, while SOS (TTL = 7) relays GPS distress pings down the chain.',
      s2Title: '⚡ Blackouts, Festivals & Congested Towers',
      s2Desc:
        'When towers drop or overload, nearby users relay messages via BLE, sound, or QR—and one user with Starlink/LTE bridges the whole cluster.',
      s3Title: '🔐 Private Messaging Without Central Servers',
      s3Desc:
        'ECDH P-256 + AES-GCM ensures relay phones carry encrypted packets without ever being able to read your private chats.',
    },
    map: {
      hubTitle: 'Top-Center "meshchat" Button',
      hubDesc:
        'Node control hub: radio/gateway switches, manual KV sync, Store-and-Forward flush, and key broadcast.',
      smartTitle: 'Smart Auto-Setup Icon',
      smartDesc:
        'Checks device capabilities and auto-tunes radio radius, TTL, and gateway mode in one tap.',
      keyTitle: 'Key Icon (Node Identity)',
      keyDesc:
        'View your cryptographic fingerprint, rotate keys, or access native iOS / Android BLE builds.',
      pwaTitle: 'Install for Full Offline (PWA)',
      pwaDesc:
        'Add to Home Screen in Safari or Chrome so the app launches instantly even in airplane mode.',
    },
  },
};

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

  const localeKey: 'uk' | 'ru' | 'en' = lang === 'uk' ? 'uk' : lang === 'ru' ? 'ru' : 'en';
  const c = GUIDE_CONTENT[localeKey];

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
              <span>{c.badge}</span>
            </div>
            <h2 id="user-guide-title" className="text-base font-bold text-slate-100">
              {c.title}
            </h2>
            <p className="text-xs text-slate-400">{c.subtitle}</p>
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

        {/* Section Switcher (4 Tabs) */}
        <div className="px-4 pt-3 pb-2 bg-[#0E131A] border-b border-white/8 grid grid-cols-4 gap-1.5 shrink-0">
          {(['start', 'offline', 'cases', 'map'] as GuideTab[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`h-9 px-1.5 rounded-lg text-[11px] sm:text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tab === id
                  ? 'bg-[#2DD4BF] text-[#05080d] font-semibold'
                  : 'bg-[#171F2B] text-slate-300 hover:text-slate-100 border border-white/8'
              }`}
            >
              {c.tabs[id]}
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
                  <span>{c.start.onlineTitle}</span>
                </div>
                <p className="text-slate-300">{c.start.onlineDesc}</p>
              </div>

              <div className="p-3 rounded-xl bg-[#141B24] border border-sky-400/25 space-y-1.5">
                <div className="font-semibold text-sky-300 flex items-center gap-2">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>{c.start.dmTitle}</span>
                </div>
                <p className="text-slate-300">{c.start.dmDesc}</p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDm();
                  }}
                  className="mt-1 h-8 px-3 rounded-lg bg-sky-500/15 border border-sky-400/35 text-sky-300 text-[11px] font-medium cursor-pointer"
                >
                  {c.start.dmBtn}
                </button>
              </div>

              <div className="p-3 rounded-xl bg-[#141B24] border border-red-500/30 space-y-1.5">
                <div className="font-semibold text-red-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{c.start.sosTitle}</span>
                </div>
                <p className="text-slate-300">{c.start.sosDesc}</p>
              </div>
            </>
          )}

          {tab === 'offline' && (
            <>
              <p className="text-slate-300">{c.offline.intro}</p>

              <div className="p-3 rounded-xl bg-[#141B24] border border-violet-400/30 space-y-1.5">
                <div className="font-semibold text-violet-300 flex items-center gap-2">
                  <Volume2 className="w-4 h-4 shrink-0" />
                  <span>{c.offline.audioTitle}</span>
                </div>
                <p className="text-slate-300">{c.offline.audioDesc}</p>
              </div>

              <div className="p-3 rounded-xl bg-[#141B24] border border-emerald-400/30 space-y-1.5">
                <div className="font-semibold text-emerald-300 flex items-center gap-2">
                  <QrCode className="w-4 h-4 shrink-0" />
                  <span>{c.offline.qrTitle}</span>
                </div>
                <p className="text-slate-300">{c.offline.qrDesc}</p>
              </div>

              <div className="p-3 rounded-xl bg-[#141B24] border border-sky-400/30 space-y-1.5">
                <div className="font-semibold text-sky-300 flex items-center gap-2">
                  <Bluetooth className="w-4 h-4 shrink-0" />
                  <span>{c.offline.bleTitle}</span>
                </div>
                <p className="text-slate-300">
                  {platform === 'ios' ? c.offline.bleIos : c.offline.bleAndroid}
                </p>
              </div>
            </>
          )}

          {tab === 'cases' && (
            <>
              <div className="p-3 rounded-xl bg-[#111925] border border-[#2DD4BF]/35 space-y-1.5">
                <div className="font-semibold text-[#2DD4BF] flex items-center gap-2">
                  <Share2 className="w-4 h-4 shrink-0" />
                  <span>{c.cases.howTitle}</span>
                </div>
                <p className="text-slate-200">{c.cases.howDesc}</p>
              </div>

              <div className="p-3 rounded-xl bg-[#141B24] border border-emerald-400/25 space-y-1.5">
                <div className="font-semibold text-emerald-300 flex items-center gap-2">
                  <Mountain className="w-4 h-4 shrink-0" />
                  <span>{c.cases.s1Title}</span>
                </div>
                <p className="text-slate-300">{c.cases.s1Desc}</p>
              </div>

              <div className="p-3 rounded-xl bg-[#141B24] border border-amber-400/25 space-y-1.5">
                <div className="font-semibold text-amber-300 flex items-center gap-2">
                  <Zap className="w-4 h-4 shrink-0" />
                  <span>{c.cases.s2Title}</span>
                </div>
                <p className="text-slate-300">{c.cases.s2Desc}</p>
              </div>

              <div className="p-3 rounded-xl bg-[#141B24] border border-sky-400/25 space-y-1.5">
                <div className="font-semibold text-sky-300 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>{c.cases.s3Title}</span>
                </div>
                <p className="text-slate-300">{c.cases.s3Desc}</p>
              </div>
            </>
          )}

          {tab === 'map' && (
            <div className="space-y-2.5">
              <div className="p-2.5 rounded-xl bg-[#141B24] border border-white/10 flex items-start gap-2.5">
                <Radio className="w-4 h-4 text-[#2DD4BF] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-100">{c.map.hubTitle}</div>
                  <p className="text-slate-400">{c.map.hubDesc}</p>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-[#141B24] border border-white/10 flex items-start gap-2.5">
                <SlidersHorizontal className="w-4 h-4 text-[#2DD4BF] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-100">{c.map.smartTitle}</div>
                  <p className="text-slate-400">{c.map.smartDesc}</p>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-[#141B24] border border-white/10 flex items-start gap-2.5">
                <KeyRound className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-100">{c.map.keyTitle}</div>
                  <p className="text-slate-400">{c.map.keyDesc}</p>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-[#141B24] border border-white/10 flex items-start gap-2.5">
                <Smartphone className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-100">{c.map.pwaTitle}</div>
                  <p className="text-slate-400">{c.map.pwaDesc}</p>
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
            <span>{c.footerLinks}</span>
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
            <span>{c.footerTour}</span>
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
            {c.footerClose}
          </button>
        </div>
      </div>
    </div>
  );
};
