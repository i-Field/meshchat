import type { LanguageCode } from '../types/mesh';

export interface LanguageOption {
  code: LanguageCode;
  shortLabel: string;
  nativeName: string;
  locale: string;
}

export const LANGUAGES: LanguageOption[] = [
  { code: 'ru', shortLabel: 'RU', nativeName: 'Русский', locale: 'ru-RU' },
  { code: 'uk', shortLabel: 'UK', nativeName: 'Українська', locale: 'uk-UA' },
  { code: 'en', shortLabel: 'EN', nativeName: 'English', locale: 'en-US' },
  { code: 'pl', shortLabel: 'PL', nativeName: 'Polski', locale: 'pl-PL' },
  { code: 'de', shortLabel: 'DE', nativeName: 'Deutsch', locale: 'de-DE' },
  { code: 'es', shortLabel: 'ES', nativeName: 'Español', locale: 'es-ES' },
  { code: 'fr', shortLabel: 'FR', nativeName: 'Français', locale: 'fr-FR' },
  { code: 'tr', shortLabel: 'TR', nativeName: 'Türkçe', locale: 'tr-TR' },
];

export const LANG_LS_KEY = 'meshchat_lang_v1';

export function getLocaleForLang(lang: LanguageCode): string {
  return LANGUAGES.find((l) => l.code === lang)?.locale || 'en-US';
}

export function detectInitialLanguage(): LanguageCode {
  try {
    const saved = localStorage.getItem(LANG_LS_KEY) as LanguageCode | null;
    if (saved && LANGUAGES.some((l) => l.code === saved)) {
      return saved;
    }
  } catch {
    // ignore
  }

  let candidate = '';
  if (typeof window !== 'undefined') {
    const tgLang = (
      window as unknown as {
        Telegram?: { WebApp?: { initDataUnsafe?: { user?: { language_code?: string } } } };
      }
    ).Telegram?.WebApp?.initDataUnsafe?.user?.language_code;
    candidate = (tgLang || navigator.language || 'ru').toLowerCase().slice(0, 2);
  }

  const matched = LANGUAGES.find((l) => l.code === candidate);
  return matched ? matched.code : 'ru';
}

export interface TranslationDict {
  nav: {
    broadcast: string;
    broadcastShort: string;
    dm: string;
    dmShort: string;
    sos: string;
    sosShort: string;
    nodes: string;
    nodesShort: string;
    log: string;
    logShort: string;
  };
  header: {
    yourNode: string;
    neighbors: string;
    online: string;
    offline: string;
    gateway: string;
    donateStars: string;
    keysAndArch: string;
    smartSetup: string;
    languageTitle: string;
    platformTitle: string;
  };
  platformGate: {
    kicker: string;
    title: string;
    subtitle: string;
    langLabel: string;
    iosTitle: string;
    iosSub: string;
    iosDesc: string;
    androidTitle: string;
    androidSub: string;
    androidDesc: string;
    detectedBadge: string;
    continueBtn: string;
  };
  broadcast: {
    radioActive: string;
    offlineMode: string;
    neighborsInRange: string;
    inCache: string;
    flushCache: string;
    testPeerBroadcast: string;
    support: string;
    emptyTitle: string;
    emptyDesc: string;
    hops: string;
    viaKv: string;
    inSfQueue: string;
    sigOk: string;
    sigBad: string;
    placeholderOnline: string;
    placeholderOffline: string;
    send: string;
    filterAll: string;
    filterIn: string;
    filterOut: string;
    filterQueued: string;
    statusQueued: string;
    statusSent: string;
    statusDelivered: string;
  };
  dm: {
    peersTitle: string;
    online: string;
    offline: string;
    fingerprint: string;
    verifiedBtn: string;
    verifyBtn: string;
    emptyTitle: string;
    emptyDesc: string;
    hops: string;
    inCache: string;
    hideCipher: string;
    showCipher: string;
    autoReplyLabel: string;
    placeholder: string;
    send: string;
  };
  sos: {
    title: string;
    subtitle: string;
    statusLabel: string;
    presets: [string, string, string, string];
    noteLabel: string;
    notePlaceholder: string;
    attachCoords: string;
    searchingGps: string;
    getGps: string;
    lat: string;
    lon: string;
    sendSosBtn: string;
    receivedTitle: string;
    receivedSub: string;
    simulateSos: string;
    emptyTitle: string;
    emptyDesc: string;
    hops: string;
    accuracy: string;
    geoUnavailable: string;
    geoErrorPrefix: string;
  };
  nodes: {
    tabTopology: string;
    tabScanner: string;
    radius: string;
    pauseMove: string;
    startMove: string;
    youAreGateway: string;
    becomeGateway: string;
    flushSfCache: string;
    canvasTitle: string;
    canvasLegend: string;
    relayTitle: string;
    relayWorkerApi: string;
    relayLocalMock: string;
    relayUrlLabel: string;
    inKv: string;
    syncedAt: string;
    syncing: string;
    syncBtn: string;
    relayError: string;
    visibleNodes: string;
    onlineCount: string;
    neighborsCount: string;
    gatewayShort: string;
    toggleOnline: string;
    toggleOffline: string;
  };
  scanner: {
    iosMode: string;
    androidMode: string;
    bleReadyDesc: string;
    iosBleDesc: string;
    androidBleDesc: string;
    openBluefy: string;
    openChrome: string;
    title: string;
    subtitle: string;
    realBleBtn: string;
    scanBtn: string;
    scanningBtn: string;
    foundBle: string;
    gattConnected: string;
    discovered: string;
    filterAll: string;
    filterInRange: string;
    filterGateways: string;
    filterUnverified: string;
    sortLabel: string;
    sortRssi: string;
    sortDistance: string;
    sortHops: string;
    noPeers: string;
    sigOffline: string;
    sigGreat: string;
    sigMedium: string;
    sigWeak: string;
    gatewayKv: string;
    distUnit: string;
    routeLabel: string;
    routeDirect: string;
    routeMesh: string;
    routeKv: string;
    routeOutOfRange: string;
    fingerprint: string;
    ping: string;
    checking: string;
    unreachable: string;
    verified: string;
    verifyKey: string;
    diagTitle: string;
    diagOk: string;
    diagNo: string;
  };
  log: {
    all: string;
    delivery: string;
    hops: string;
    dedupTtl: string;
    sfCache: string;
    kvGateway: string;
    searchPlaceholder: string;
    clear: string;
    emptyTitle: string;
    emptyDesc: string;
  };
  identity: {
    title: string;
    subtitle: string;
    shortId: string;
    safetyNumber: string;
    ecdhPub: string;
    ecdsaPub: string;
    copy: string;
    rotateKeys: string;
    downloadWorker: string;
    archTitle: string;
  };
  donate: {
    title: string;
    subtitle: string;
    paidSuccess: string;
    cancelled: string;
    outsideTg: string;
    openInvoice: string;
    creating: string;
    sendStars: string;
  };
  smart: {
    buttonLabel: string;
    modalTitle: string;
    modalSubtitle: string;
    offlineBadge: string;
    onlineBadge: string;
    envSection: string;
    envDevice: string;
    envNetwork: string;
    envBle: string;
    envCrypto: string;
    envSw: string;
    netOnline: string;
    netOffline: string;
    bleReady: string;
    bleMissing: string;
    cryptoReady: string;
    swReady: string;
    swNotYet: string;
    recTitle: string;
    recOffline: string;
    recIosBle: string;
    recAndroidBle: string;
    recOnlineTg: string;
    autoTuneBtn: string;
    appliedMsg: string;
    startTourBtn: string;
    closeBtn: string;
    tourStepLabel: string;
    tourPrev: string;
    tourNext: string;
    tourFinish: string;
    tourSkip: string;
    tourSteps: Array<{
      target: string;
      title: string;
      body: string;
    }>;
  };
}

export const TRANSLATIONS: Record<LanguageCode, TranslationDict> = {
  ru: {
    nav: {
      broadcast: 'Общий эфир',
      broadcastShort: 'Эфир',
      dm: 'Личные (E2E)',
      dmShort: 'Личные',
      sos: 'Маяк SOS',
      sosShort: 'SOS',
      nodes: 'Узлы и сеть',
      nodesShort: 'Узлы',
      log: 'Журнал пакетов',
      logShort: 'Журнал',
    },
    header: {
      yourNode: 'Ваш узел',
      neighbors: 'соседей',
      online: 'В сети',
      offline: 'Офлайн',
      gateway: 'Шлюз',
      donateStars: 'Поддержать звёздами',
      keysAndArch: 'Ключи и архитектура',
      smartSetup: 'Авто-мастер',
      languageTitle: 'Сменить язык интерфейса',
      platformTitle: 'Сменить платформу (iOS / Android)',
    },
    platformGate: {
      kicker: 'TACTICAL MESH OS // НАСТРОЙКА СТАРТА',
      title: 'Устройство и язык',
      subtitle:
        'Выберите язык интерфейса и устройство — система подстроит кнопки быстрого BLE-запуска (Bluefy для iPhone или Chrome PWA для Android) и офлайн-режим.',
      langLabel: 'Язык интерфейса',
      iosTitle: 'iPhone / iPad (iOS)',
      iosSub: 'Гибридный шлюз KV + 1-клик запуск в Bluefy',
      iosDesc: 'Чат работает сразу в Telegram, а кнопка Bluefy открывает прямой BLE-сканер.',
      androidTitle: 'Android',
      androidSub: 'Прямой Web Bluetooth + Chrome PWA офлайн',
      androidDesc: 'Прямой поиск BLE в Chrome и установка на экран для запуска без интернета.',
      detectedBadge: 'Ваше',
      continueBtn: 'Продолжить',
    },
    broadcast: {
      radioActive: 'Радиоканал активен',
      offlineMode: 'Офлайн-режим (Store-and-Forward)',
      neighborsInRange: 'Соседей в радиусе',
      inCache: 'В кэше',
      flushCache: 'Доставить кэш',
      testPeerBroadcast: 'Тестовый эфир от узла',
      support: 'Поддержать',
      emptyTitle: 'В общем эфире пока тихо',
      emptyDesc:
        'Отправьте сообщение ниже или нажмите «Тестовый эфир от узла», чтобы увидеть многошаговую доставку с проверкой ECDSA.',
      hops: 'хопов',
      viaKv: 'через KV-шлюз',
      inSfQueue: 'в очереди S&F',
      sigOk: 'ECDSA OK',
      sigBad: 'Ошибка подписи',
      placeholderOnline: 'Сообщение в общий эфир (подпись ECDSA)...',
      placeholderOffline: 'Вы офлайн — сообщение попадёт в очередь Store-and-Forward...',
      send: 'Отправить',
      filterAll: 'Все',
      filterIn: 'Входящие',
      filterOut: 'Исходящие',
      filterQueued: 'В очереди',
      statusQueued: 'Ожидает узел',
      statusSent: 'В сети',
      statusDelivered: 'Доставлено',
    },
    dm: {
      peersTitle: 'Собеседники (E2E)',
      online: 'в сети',
      offline: 'офлайн',
      fingerprint: 'ECDH + AES-GCM · Отпечаток',
      verifiedBtn: 'Ключ подтверждён',
      verifyBtn: 'Подтвердить отпечаток',
      emptyTitle: 'Зашифрованный канал',
      emptyDesc:
        'Сообщения шифруются общим ключом ECDH P-256 → HKDF → AES-GCM-256. Промежуточные узлы пересылают пакет, но не могут прочесть текст.',
      hops: 'хопов',
      inCache: 'в кэше',
      hideCipher: 'Скрыть AES-GCM payload',
      showCipher: 'Показать шифротекст',
      autoReplyLabel: 'Узел автоматически ответит зашифрованным DM при получении',
      placeholder: 'Зашифрованное сообщение для',
      send: 'Отправить',
    },
    sos: {
      title: 'Экстренный маяк SOS',
      subtitle: 'Приоритет sos · увеличенный радиус доставки TTL = 7',
      statusLabel: 'Статус сигнала',
      presets: [
        'Требуется экстренная помощь',
        'Нужна вода / медикаменты',
        'Потеряна связь, иду по маршруту',
        'Точка сбора безопасна',
      ],
      noteLabel: 'Дополнительные сведения',
      notePlaceholder: 'Количество человек, ориентир, заряд батареи...',
      attachCoords: 'Прикрепить координаты',
      searchingGps: 'Поиск GPS...',
      getGps: 'Получить GPS',
      lat: 'Широта',
      lon: 'Долгота',
      sendSosBtn: 'Передать сигнал SOS в сеть',
      receivedTitle: 'Принятые маяки SOS',
      receivedSub: 'Все экстренные пакеты, прошедшие по mesh-сети или через Gateway-шлюз',
      simulateSos: 'Симулировать SOS от узла',
      emptyTitle: 'Активных SOS-маяков нет',
      emptyDesc:
        'Экстренные сигналы транслируются с максимальным TTL (7 прыжков) и сохраняются в Store-and-Forward узлах.',
      hops: 'хопов',
      accuracy: 'точность',
      geoUnavailable: 'Geolocation API недоступен в этом браузере.',
      geoErrorPrefix: 'Геолокация не получена',
    },
    nodes: {
      tabTopology: 'Топология и шлюз',
      tabScanner: 'Сканер устройств',
      radius: 'Радиус связи',
      pauseMove: 'Пауза движения',
      startMove: 'Движение узлов',
      youAreGateway: 'Вы — Шлюз в сеть',
      becomeGateway: 'Стать шлюзом в сеть',
      flushSfCache: 'Сбросить S&F кэш',
      canvasTitle: 'Топология симулятора (перетаскивайте узлы мышью или пальцем)',
      canvasLegend: 'Бирюзовый: Вы · Голубой: Узел · Янтарный: Шлюз',
      relayTitle: 'Ретранслятор (Cloudflare Worker + KV)',
      relayWorkerApi: 'Worker API',
      relayLocalMock: 'Локальный KV-мок',
      relayUrlLabel: 'URL воркера (оставьте пустым для встроенного KV-мока)',
      inKv: 'В KV',
      syncedAt: 'синхр.',
      syncing: 'Синхронизация...',
      syncBtn: 'Синхронизировать шлюзы',
      relayError: 'Ошибка ретранслятора',
      visibleNodes: 'Видимые узлы сети',
      onlineCount: 'Онлайн',
      neighborsCount: 'соседей',
      gatewayShort: 'Шлюз',
      toggleOnline: 'Включить узел',
      toggleOffline: 'Перевести узел в офлайн',
    },
    scanner: {
      iosMode: 'Режим iPhone (iOS)',
      androidMode: 'Режим Android',
      bleReadyDesc: 'Web Bluetooth активен в этом браузере — можно сразу сканировать BLE-устройства.',
      iosBleDesc:
        'В Telegram/Safari прямой BLE отключён Apple. Для BLE и офлайн-запуска откройте сайт в Bluefy:',
      androidBleDesc:
        'Если Telegram WebView ограничивает BLE, откройте сайт в Chrome — там работает прямой BLE и установка PWA:',
      openBluefy: 'Открыть в Bluefy (BLE)',
      openChrome: 'Открыть в Chrome (BLE + PWA)',
      title: 'Продвинутый сканер устройств и радиоэфира',
      subtitle: 'Оценка RSSI/SNR, таблица маршрутов (1–N хопов), реальный Web Bluetooth и проверка ключей',
      realBleBtn: 'Поиск реального BLE',
      scanBtn: 'Сканировать эфир',
      scanningBtn: 'Сканирование...',
      foundBle: 'Найденные физические BLE-устройства',
      gattConnected: 'GATT подключено',
      discovered: 'Обнаружено',
      filterAll: 'Все узлы',
      filterInRange: 'Доступные',
      filterGateways: 'Шлюзы',
      filterUnverified: 'Непроверенные',
      sortLabel: 'Сортировка:',
      sortRssi: 'По сигналу (RSSI)',
      sortDistance: 'По дистанции',
      sortHops: 'По числу хопов',
      noPeers: 'Нет узлов, подходящих под выбранный фильтр.',
      sigOffline: 'Офлайн',
      sigGreat: 'Отличный',
      sigMedium: 'Средний',
      sigWeak: 'Слабый',
      gatewayKv: 'Шлюз KV',
      distUnit: 'м',
      routeLabel: 'Маршрут:',
      routeDirect: 'прямой (1 хоп)',
      routeMesh: 'mesh',
      routeKv: 'через KV-шлюз',
      routeOutOfRange: 'вне радиуса',
      fingerprint: 'Отпечаток',
      ping: 'Пинг',
      checking: 'проверка...',
      unreachable: 'недоступен',
      verified: 'Проверен',
      verifyKey: 'Сверить ключ',
      diagTitle: 'Диагностика транспортов текущего браузера',
      diagOk: 'OK',
      diagNo: 'НЕТ',
    },
    log: {
      all: 'Все',
      delivery: 'Доставка',
      hops: 'Хопы',
      dedupTtl: 'Дедуп / TTL',
      sfCache: 'S&F кэш',
      kvGateway: 'Шлюз KV',
      searchPlaceholder: 'Поиск по ID пакета / узлу...',
      clear: 'Очистить',
      emptyTitle: 'Событий маршрутизации пока нет',
      emptyDesc:
        'Отправьте сообщение в Эфир, личный чат или SOS — здесь отобразится каждый прыжок, декремент TTL и отброс дубликатов.',
    },
    identity: {
      title: 'Идентичность узла и архитектура',
      subtitle: 'Ключи сгенерированы через Web Crypto API · Хранилище',
      shortId: 'Короткий ID узла (SHA-256)',
      safetyNumber: 'Отпечаток безопасности (Safety Number)',
      ecdhPub: 'Публичный ключ шифрования (ECDH P-256)',
      ecdsaPub: 'Публичный ключ подписи (ECDSA P-256)',
      copy: 'Копировать',
      rotateKeys: 'Перегенерировать ключи узла',
      downloadWorker: 'Скачать relay-worker.js (CF + KV)',
      archTitle: 'Что ещё учесть при развитии до продакшена',
    },
    donate: {
      title: 'Поддержать проект звёздами',
      subtitle: 'Донат через Telegram Stars (XTR) напрямую в боте',
      paidSuccess: 'Спасибо! Звёзды успешно отправлены в поддержку meshchat.',
      cancelled: 'Оплата отменена.',
      outsideTg: 'Вы открыли чат вне Telegram. Нажмите на ссылку ниже, чтобы оплатить звёздами:',
      openInvoice: 'Открыть счёт в Telegram',
      creating: 'Создание счёта...',
      sendStars: 'Отправить',
    },
    smart: {
      buttonLabel: 'Мастер',
      modalTitle: 'Локальный авто-мастер (без интернета)',
      modalSubtitle:
        'Встроенный офлайн-анализатор среды: 0 запросов в облако, работает даже в авиарежиме после кэширования PWA.',
      offlineBadge: 'ОФЛАЙН-РЕЖИМ',
      onlineBadge: 'СЕТЬ АКТИВНА',
      envSection: 'Локальная диагностика устройства',
      envDevice: 'Система / Среда',
      envNetwork: 'Интернет-связь',
      envBle: 'Web Bluetooth (BLE)',
      envCrypto: 'ECDSA + ECDH + IndexedDB',
      envSw: 'Офлайн-кэш (PWA)',
      netOnline: 'Есть подключение',
      netOffline: 'Нет интернета (Store-and-Forward)',
      bleReady: 'Доступен прямой скан',
      bleMissing: 'Ограничен (используйте Bluefy / Chrome или шлюз)',
      cryptoReady: 'Готово автономно',
      swReady: 'Кэш активен',
      swNotYet: 'Кэшируется при открытии в браузере',
      recTitle: 'Рекомендуемый режим на основе анализа',
      recOffline:
        'Интернета нет: включаем локальную очередь Store-and-Forward и увеличиваем TTL до 7 хопов, чтобы пакеты дольше жили в сети до встречи со шлюзом.',
      recIosBle:
        'Вы на iPhone без активного Web Bluetooth: шлюз KV остаётся основным каналом, а для прямого BLE-скана нажмите «Открыть в Bluefy» во вкладке Узлы → Сканер.',
      recAndroidBle:
        'Вы на Android: для прямого BLE и работы без интернета рекомендуется открыть приложение в Chrome и добавить его на главный экран (PWA).',
      recOnlineTg:
        'Вы онлайн в Telegram: оптимально включить статус «Шлюз» и стандартный TTL 5 для мгновенного обмена через Cloudflare KV и mesh-симулятор.',
      autoTuneBtn: 'Применить автонастройку',
      appliedMsg: 'Параметры применены автоматически под текущие условия.',
      startTourBtn: 'Всплывающие подсказки по экрану',
      closeBtn: 'Закрыть',
      tourStepLabel: 'Подсказка',
      tourPrev: 'Назад',
      tourNext: 'Далее',
      tourFinish: 'Готово',
      tourSkip: 'Пропустить',
      tourSteps: [
        {
          target: 'smart',
          title: 'Офлайн авто-мастер',
          body: 'Проверяет устройство, сеть и Bluetooth полностью без интернета и сам подбирает режим (Шлюз / Store-and-Forward / радиус).',
        },
        {
          target: 'lang',
          title: 'Быстрая смена языка',
          body: 'Переключайте интерфейс между 8 языками (RU, UK, EN, PL, DE, ES, FR, TR) — выбор сохраняется локально на устройстве.',
        },
        {
          target: 'platform',
          title: 'Профиль iOS / Android',
          body: 'Подстраивает кнопки быстрого перехода в Bluefy (iPhone) или Chrome PWA (Android) для работы BLE без интернета.',
        },
        {
          target: 'keys',
          title: 'Ключи ECDSA / ECDH',
          body: 'Ваша личная крипто-идентичность хранится прямо в браузере (IndexedDB). Отсюда же можно пересоздать ключи и скачать код воркера.',
        },
        {
          target: 'nav',
          title: '5 режимов связи',
          body: 'Эфир для всех, Личные (E2E) с шифрованием AES-GCM, SOS-маяк с GPS, карта Узлов со сканером BLE и Журнал каждого прыжка.',
        },
      ],
    },
  },

  uk: {
    nav: {
      broadcast: 'Загальний ефір',
      broadcastShort: 'Ефір',
      dm: 'Особисті (E2E)',
      dmShort: 'Особисті',
      sos: 'Маяк SOS',
      sosShort: 'SOS',
      nodes: 'Вузли й мережа',
      nodesShort: 'Вузли',
      log: 'Журнал пакетів',
      logShort: 'Журнал',
    },
    header: {
      yourNode: 'Ваш вузол',
      neighbors: 'сусідів',
      online: 'У мережі',
      offline: 'Офлайн',
      gateway: 'Шлюз',
      donateStars: 'Підтримати зірками',
      keysAndArch: 'Ключі й архітектура',
      smartSetup: 'Авто-майстер',
      languageTitle: 'Змінити мову інтерфейсу',
      platformTitle: 'Змінити платформу (iOS / Android)',
    },
    platformGate: {
      kicker: 'TACTICAL MESH OS // НАЛАШТУВАННЯ СТАРТУ',
      title: 'Пристрій та мова',
      subtitle:
        'Оберіть мову та пристрій — система налаштує кнопки швидкого BLE-запуску (Bluefy для iPhone або Chrome PWA для Android) та офлайн-режим.',
      langLabel: 'Мова інтерфейсу',
      iosTitle: 'iPhone / iPad (iOS)',
      iosSub: 'Гібридний шлюз KV + запуск у Bluefy в 1 клік',
      iosDesc: 'Чат працює одразу в Telegram, а кнопка Bluefy відкриває прямий BLE-сканер.',
      androidTitle: 'Android',
      androidSub: 'Прямий Web Bluetooth + Chrome PWA офлайн',
      androidDesc: 'Прямий пошук BLE у Chrome та встановлення на екран для роботи без інтернету.',
      detectedBadge: 'Ваш',
      continueBtn: 'Продовжити',
    },
    broadcast: {
      radioActive: 'Радіоканал активний',
      offlineMode: 'Офлайн-режим (Store-and-Forward)',
      neighborsInRange: 'Сусідів у радіусі',
      inCache: 'У кеші',
      flushCache: 'Доставити кеш',
      testPeerBroadcast: 'Тестовий ефір від вузла',
      support: 'Підтримати',
      emptyTitle: 'У загальному ефірі поки тихо',
      emptyDesc:
        'Надішліть повідомлення нижче або натисніть «Тестовий ефір від вузла», щоб побачити доставку з перевіркою ECDSA.',
      hops: 'хопів',
      viaKv: 'через KV-шлюз',
      inSfQueue: 'у черзі S&F',
      sigOk: 'ECDSA OK',
      sigBad: 'Помилка підпису',
      placeholderOnline: 'Повідомлення у загальний ефір (підпис ECDSA)...',
      placeholderOffline: 'Ви офлайн — повідомлення потрапить у чергу Store-and-Forward...',
      send: 'Надіслати',
      filterAll: 'Усі',
      filterIn: 'Вхідні',
      filterOut: 'Вихідні',
      filterQueued: 'У черзі',
      statusQueued: 'Очікує вузол',
      statusSent: 'У мережі',
      statusDelivered: 'Доставлено',
    },
    dm: {
      peersTitle: 'Співрозмовники (E2E)',
      online: 'у мережі',
      offline: 'офлайн',
      fingerprint: 'ECDH + AES-GCM · Відбиток',
      verifiedBtn: 'Ключ підтверджено',
      verifyBtn: 'Підтвердити відбиток',
      emptyTitle: 'Зашифрований канал',
      emptyDesc:
        'Повідомлення шифруються спільним ключем ECDH P-256 → HKDF → AES-GCM-256. Проміжні вузли не можуть прочитати текст.',
      hops: 'хопів',
      inCache: 'у кеші',
      hideCipher: 'Приховати AES-GCM payload',
      showCipher: 'Показати шифротекст',
      autoReplyLabel: 'Вузол автоматично відповість зашифрованим DM при отриманні',
      placeholder: 'Зашифроване повідомлення для',
      send: 'Надіслати',
    },
    sos: {
      title: 'Екстрений маяк SOS',
      subtitle: 'Пріоритет sos · збільшений радіус доставки TTL = 7',
      statusLabel: 'Статус сигналу',
      presets: [
        'Потрібна екстрена допомога',
        'Потрібна вода / медикаменти',
        'Втрачено зв’язок, рухаюсь за маршрутом',
        'Точка збору безпечна',
      ],
      noteLabel: 'Додаткові відомості',
      notePlaceholder: 'Кількість людей, орієнтир, заряд батареї...',
      attachCoords: 'Додати координати',
      searchingGps: 'Пошук GPS...',
      getGps: 'Отримати GPS',
      lat: 'Широта',
      lon: 'Довгота',
      sendSosBtn: 'Передати сигнал SOS у мережу',
      receivedTitle: 'Отримані маяки SOS',
      receivedSub: 'Усі екстрені пакети, що пройшли mesh-мережею або через Gateway-шлюз',
      simulateSos: 'Симулювати SOS від вузла',
      emptyTitle: 'Активних SOS-маяків немає',
      emptyDesc:
        'Екстрені сигнали транслюються з максимальним TTL (7 стрибків) і зберігаються у Store-and-Forward вузлах.',
      hops: 'хопів',
      accuracy: 'точність',
      geoUnavailable: 'Geolocation API недоступний у цьому браузері.',
      geoErrorPrefix: 'Геолокацію не отримано',
    },
    nodes: {
      tabTopology: 'Топологія і шлюз',
      tabScanner: 'Сканер пристроїв',
      radius: 'Радіус зв’язку',
      pauseMove: 'Пауза руху',
      startMove: 'Рух вузлів',
      youAreGateway: 'Ви — Шлюз у мережу',
      becomeGateway: 'Стати шлюзом у мережу',
      flushSfCache: 'Скинути S&F кеш',
      canvasTitle: 'Топологія симулятора (перетягуйте вузли мишею або пальцем)',
      canvasLegend: 'Бірюзовий: Ви · Блакитний: Вузол · Бурштиновий: Шлюз',
      relayTitle: 'Ретранслятор (Cloudflare Worker + KV)',
      relayWorkerApi: 'Worker API',
      relayLocalMock: 'Локальний KV-мок',
      relayUrlLabel: 'URL воркера (залиште порожнім для локального моку)',
      inKv: 'У KV',
      syncedAt: 'синхр.',
      syncing: 'Синхронізація...',
      syncBtn: 'Синхронізувати шлюзи',
      relayError: 'Помилка ретранслятора',
      visibleNodes: 'Видимі вузли мережі',
      onlineCount: 'Онлайн',
      neighborsCount: 'сусідів',
      gatewayShort: 'Шлюз',
      toggleOnline: 'Увімкнути вузол',
      toggleOffline: 'Перевести в офлайн',
    },
    scanner: {
      iosMode: 'Режим iPhone (iOS)',
      androidMode: 'Режим Android',
      bleReadyDesc: 'Web Bluetooth активний у цьому браузері — можна одразу сканувати BLE-пристрої.',
      iosBleDesc:
        'У Telegram/Safari прямий BLE вимкнено Apple. Для BLE та офлайн-запуску відкрийте сайт у Bluefy:',
      androidBleDesc:
        'Якщо Telegram WebView обмежує BLE, відкрийте сайт у Chrome — там працює прямий BLE та встановлення PWA:',
      openBluefy: 'Відкрити в Bluefy (BLE)',
      openChrome: 'Відкрити в Chrome (BLE + PWA)',
      title: 'Розширений сканер пристроїв та радіоефіру',
      subtitle: 'Оцінка RSSI/SNR, таблиця маршрутів (1–N хопів), реальний Web Bluetooth та перевірка ключів',
      realBleBtn: 'Пошук реального BLE',
      scanBtn: 'Сканувати ефір',
      scanningBtn: 'Сканування...',
      foundBle: 'Знайдені фізичні BLE-пристрої',
      gattConnected: 'GATT підключено',
      discovered: 'Виявлено',
      filterAll: 'Усі вузли',
      filterInRange: 'Доступні',
      filterGateways: 'Шлюзи',
      filterUnverified: 'Неперевірені',
      sortLabel: 'Сортування:',
      sortRssi: 'За сигналом (RSSI)',
      sortDistance: 'За дистанцією',
      sortHops: 'За кількістю хопів',
      noPeers: 'Немає вузлів за обраним фільтром.',
      sigOffline: 'Офлайн',
      sigGreat: 'Відмінний',
      sigMedium: 'Середній',
      sigWeak: 'Слабкий',
      gatewayKv: 'Шлюз KV',
      distUnit: 'м',
      routeLabel: 'Маршрут:',
      routeDirect: 'прямий (1 хоп)',
      routeMesh: 'mesh',
      routeKv: 'через KV-шлюз',
      routeOutOfRange: 'поза радіусом',
      fingerprint: 'Відбиток',
      ping: 'Пінг',
      checking: 'перевірка...',
      unreachable: 'недоступний',
      verified: 'Перевірено',
      verifyKey: 'Звірити ключ',
      diagTitle: 'Діагностика транспортів поточного браузера',
      diagOk: 'OK',
      diagNo: 'НІ',
    },
    log: {
      all: 'Усі',
      delivery: 'Доставка',
      hops: 'Хопи',
      dedupTtl: 'Дедуп / TTL',
      sfCache: 'S&F кеш',
      kvGateway: 'Шлюз KV',
      searchPlaceholder: 'Пошук за ID пакета / вузлом...',
      clear: 'Очистити',
      emptyTitle: 'Подій маршрутизації поки немає',
      emptyDesc:
        'Надішліть повідомлення в Ефір, особистий чат або SOS — тут відобразиться кожен стрибок, TTL і фільтрація дублікатів.',
    },
    identity: {
      title: 'Ідентичність вузла та архітектура',
      subtitle: 'Ключі згенеровані через Web Crypto API · Сховище',
      shortId: 'Короткий ID вузла (SHA-256)',
      safetyNumber: 'Відбиток безпеки (Safety Number)',
      ecdhPub: 'Публічний ключ шифрування (ECDH P-256)',
      ecdsaPub: 'Публічний ключ підпису (ECDSA P-256)',
      copy: 'Копіювати',
      rotateKeys: 'Перегенерувати ключі вузла',
      downloadWorker: 'Завантажити relay-worker.js (CF + KV)',
      archTitle: 'Що ще врахувати для продакшена',
    },
    donate: {
      title: 'Підтримати проєкт зірками',
      subtitle: 'Донат через Telegram Stars (XTR) напряму в боті',
      paidSuccess: 'Дякуємо! Зірки успішно надіслані на підтримку meshchat.',
      cancelled: 'Оплату скасовано.',
      outsideTg: 'Ви відкрили чат поза Telegram. Натисніть посилання нижче для оплати зірками:',
      openInvoice: 'Відкрити рахунок у Telegram',
      creating: 'Створення рахунку...',
      sendStars: 'Надіслати',
    },
    smart: {
      buttonLabel: 'Майстер',
      modalTitle: 'Локальний авто-майстер (без інтернету)',
      modalSubtitle:
        'Вбудований офлайн-аналізатор середовища: 0 запитів у хмару, працює навіть в авіарежимі після кешування PWA.',
      offlineBadge: 'ОФЛАЙН-РЕЖИМ',
      onlineBadge: 'МЕРЕЖА АКТИВНА',
      envSection: 'Локальна діагностика пристрою',
      envDevice: 'Система / Середовище',
      envNetwork: 'Інтернет-зв’язок',
      envBle: 'Web Bluetooth (BLE)',
      envCrypto: 'ECDSA + ECDH + IndexedDB',
      envSw: 'Офлайн-кеш (PWA)',
      netOnline: 'Є підключення',
      netOffline: 'Немає інтернету (Store-and-Forward)',
      bleReady: 'Доступний прямий скан',
      bleMissing: 'Обмежено (використовуйте Bluefy / Chrome або шлюз)',
      cryptoReady: 'Готово автономно',
      swReady: 'Кеш активний',
      swNotYet: 'Кешується при відкритті у браузері',
      recTitle: 'Рекомендований режим на основі аналізу',
      recOffline:
        'Інтернету немає: вмикаємо локальну чергу Store-and-Forward та піднімаємо TTL до 7 хопів, щоб пакети довше зберігалися до зустрічі зі шлюзом.',
      recIosBle:
        'Ви на iPhone без активного Web Bluetooth: шлюз KV залишається основним каналом, а для прямого BLE-скану натисніть «Відкрити в Bluefy» у вкладці Вузли → Сканер.',
      recAndroidBle:
        'Ви на Android: для прямого BLE і роботи без інтернета радимо відкрити застосунок у Chrome та додати на головний екран (PWA).',
      recOnlineTg:
        'Ви онлайн у Telegram: оптимально увімкнути статус «Шлюз» та стандартний TTL 5 для миттєвого обміну через Cloudflare KV та симулятор.',
      autoTuneBtn: 'Застосувати автоналаштування',
      appliedMsg: 'Параметри автоматично налаштовані під поточні умови.',
      startTourBtn: 'Спливаючі підказки по екрану',
      closeBtn: 'Закрити',
      tourStepLabel: 'Підказка',
      tourPrev: 'Назад',
      tourNext: 'Далі',
      tourFinish: 'Готово',
      tourSkip: 'Пропустити',
      tourSteps: [
        {
          target: 'smart',
          title: 'Офлайн авто-майстер',
          body: 'Перевіряє пристрій, мережу і Bluetooth повністю без інтернету та сам підбирає режим (Шлюз / Store-and-Forward / радіус).',
        },
        {
          target: 'lang',
          title: 'Швидка зміна мови',
          body: 'Перемикайте інтерфейс між 8 мовами (RU, UK, EN, PL, DE, ES, FR, TR) — вибір зберігається локально.',
        },
        {
          target: 'platform',
          title: 'Профіль iOS / Android',
          body: 'Підлаштовує кнопки швидкого переходу в Bluefy (iPhone) або Chrome PWA (Android) для BLE без інтернету.',
        },
        {
          target: 'keys',
          title: 'Ключі ECDSA / ECDH',
          body: 'Ваша крипто-ідентичність зберігається у браузері (IndexedDB). Звідси можна оновити ключі та завантажити воркер.',
        },
        {
          target: 'nav',
          title: '5 режимів зв’язку',
          body: 'Ефір для всіх, Особисті (E2E) з AES-GCM, SOS-маяк з GPS, карта Вузлів зі сканером BLE і Журнал пакетів.',
        },
      ],
    },
  },
