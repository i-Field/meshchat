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
  en: {
    nav: {
      broadcast: 'Broadcast Feed',
      broadcastShort: 'Feed',
      dm: 'Direct (E2E)',
      dmShort: 'DMs',
      sos: 'SOS Beacon',
      sosShort: 'SOS',
      nodes: 'Nodes & Mesh',
      nodesShort: 'Nodes',
      log: 'Packet Log',
      logShort: 'Log',
    },
    header: {
      yourNode: 'Your Node',
      neighbors: 'peers',
      online: 'Online',
      offline: 'Offline',
      gateway: 'Gateway',
      donateStars: 'Support with Stars',
      keysAndArch: 'Keys & Architecture',
      smartSetup: 'Auto-Setup',
      languageTitle: 'Switch interface language',
      platformTitle: 'Switch platform (iOS / Android)',
    },
    platformGate: {
      kicker: 'TACTICAL MESH OS // INITIAL SETUP',
      title: 'Device & Language',
      subtitle:
        'Pick your interface language and OS — the app adapts quick BLE launch buttons (Bluefy for iPhone or Chrome PWA for Android) and offline buffering.',
      langLabel: 'Interface Language',
      iosTitle: 'iPhone / iPad (iOS)',
      iosSub: 'Hybrid KV Gateway + 1-tap Bluefy launch',
      iosDesc: 'Chat works right inside Telegram, while Bluefy unlocks direct Web Bluetooth scanning.',
      androidTitle: 'Android',
      androidSub: 'Direct Web Bluetooth + Chrome PWA offline',
      androidDesc: 'Direct BLE scanning in Chrome and home-screen install for offline use.',
      detectedBadge: 'Detected',
      continueBtn: 'Continue',
    },
    broadcast: {
      radioActive: 'Radio link active',
      offlineMode: 'Offline mode (Store-and-Forward)',
      neighborsInRange: 'Neighbors in range',
      inCache: 'Cached',
      flushCache: 'Flush cache',
      testPeerBroadcast: 'Simulate peer message',
      support: 'Support',
      emptyTitle: 'Broadcast channel is quiet',
      emptyDesc:
        'Send a message below or tap "Simulate peer message" to observe multi-hop delivery with ECDSA verification.',
      hops: 'hops',
      viaKv: 'via KV gateway',
      inSfQueue: 'S&F queued',
      sigOk: 'ECDSA OK',
      sigBad: 'Bad signature',
      placeholderOnline: 'Broadcast message (signed with ECDSA)...',
      placeholderOffline: 'Offline — message will be buffered in Store-and-Forward...',
      send: 'Send',
      filterAll: 'All',
      filterIn: 'Incoming',
      filterOut: 'Outgoing',
      filterQueued: 'Queued',
      statusQueued: 'Queued',
      statusSent: 'Sent',
      statusDelivered: 'Delivered',
    },
    dm: {
      peersTitle: 'Direct Peers (E2E)',
      online: 'online',
      offline: 'offline',
      fingerprint: 'ECDH + AES-GCM · Fingerprint',
      verifiedBtn: 'Key verified',
      verifyBtn: 'Verify fingerprint',
      emptyTitle: 'Encrypted channel with',
      emptyDesc:
        'Messages are encrypted using ECDH P-256 → HKDF → AES-GCM-256. Relaying nodes cannot read payload contents.',
      hops: 'hops',
      inCache: 'cached',
      hideCipher: 'Hide AES-GCM payload',
      showCipher: 'Show ciphertext',
      autoReplyLabel: 'Peer automatically replies with encrypted DM on receipt',
      placeholder: 'Encrypted message for',
      send: 'Send',
    },
    sos: {
      title: 'Emergency SOS Beacon',
      subtitle: 'Priority sos · extended hop reach TTL = 7',
      statusLabel: 'Beacon status',
      presets: [
        'Emergency assistance needed',
        'Need water / medical supplies',
        'Lost signal, moving along route',
        'Rally point is safe',
      ],
      noteLabel: 'Additional details',
      notePlaceholder: 'Group size, landmark, battery level...',
      attachCoords: 'Attach GPS coordinates',
      searchingGps: 'Getting GPS...',
      getGps: 'Get GPS',
      lat: 'Latitude',
      lon: 'Longitude',
      sendSosBtn: 'Broadcast SOS Beacon',
      receivedTitle: 'Received SOS Beacons',
      receivedSub: 'Emergency packets relayed across mesh hops or KV Gateway',
      simulateSos: 'Simulate peer SOS',
      emptyTitle: 'No active SOS beacons',
      emptyDesc:
        'SOS beacons broadcast with max TTL (7 hops) and persist in Store-and-Forward buffers.',
      hops: 'hops',
      accuracy: 'accuracy',
      geoUnavailable: 'Geolocation API is unavailable in this browser.',
      geoErrorPrefix: 'Location unavailable',
    },
    nodes: {
      tabTopology: 'Topology & Gateway',
      tabScanner: 'Device Scanner',
      radius: 'Radio range',
      pauseMove: 'Pause movement',
      startMove: 'Move nodes',
      youAreGateway: 'You are Gateway',
      becomeGateway: 'Become Gateway',
      flushSfCache: 'Flush S&F cache',
      canvasTitle: 'Mesh simulator canvas (drag nodes with mouse or touch)',
      canvasLegend: 'Teal: You · Blue: Peer · Amber: Gateway',
      relayTitle: 'Cloud Relay (Cloudflare Worker + KV)',
      relayWorkerApi: 'Worker API',
      relayLocalMock: 'Local KV Mock',
      relayUrlLabel: 'Worker URL (leave blank for built-in local KV mock)',
      inKv: 'In KV',
      syncedAt: 'synced',
      syncing: 'Syncing...',
      syncBtn: 'Sync Gateways',
      relayError: 'Relay error',
      visibleNodes: 'Visible Mesh Nodes',
      onlineCount: 'Online',
      neighborsCount: 'peers',
      gatewayShort: 'Gateway',
      toggleOnline: 'Bring node online',
      toggleOffline: 'Take node offline',
    },
    scanner: {
      iosMode: 'iPhone Mode (iOS)',
      androidMode: 'Android Mode',
      bleReadyDesc: 'Web Bluetooth is active in this browser — ready for direct BLE scanning.',
      iosBleDesc:
        'Apple disables Web Bluetooth in Telegram/Safari. Open in Bluefy for direct BLE & offline cache:',
      androidBleDesc:
        'If Telegram WebView blocks BLE, open in Chrome for direct Web Bluetooth and offline PWA install:',
      openBluefy: 'Open in Bluefy (BLE)',
      openChrome: 'Open in Chrome (BLE + PWA)',
      title: 'Advanced Device & Radio Scanner',
      subtitle: 'RSSI/SNR estimation, multi-hop route table, Web Bluetooth & key verification',
      realBleBtn: 'Scan Real BLE',
      scanBtn: 'Sweep Radio',
      scanningBtn: 'Scanning...',
      foundBle: 'Discovered Physical BLE Devices',
      gattConnected: 'GATT connected',
      discovered: 'Discovered',
      filterAll: 'All nodes',
      filterInRange: 'Reachable',
      filterGateways: 'Gateways',
      filterUnverified: 'Unverified',
      sortLabel: 'Sort:',
      sortRssi: 'By Signal (RSSI)',
      sortDistance: 'By Distance',
      sortHops: 'By Hops',
      noPeers: 'No nodes match the selected filter.',
      sigOffline: 'Offline',
      sigGreat: 'Strong',
      sigMedium: 'Medium',
      sigWeak: 'Weak',
      gatewayKv: 'KV Gateway',
      distUnit: 'm',
      routeLabel: 'Route:',
      routeDirect: 'direct (1 hop)',
      routeMesh: 'mesh',
      routeKv: 'via KV gateway',
      routeOutOfRange: 'out of range',
      fingerprint: 'Fingerprint',
      ping: 'Ping',
      checking: 'probing...',
      unreachable: 'unreachable',
      verified: 'Verified',
      verifyKey: 'Verify key',
      diagTitle: 'Current Browser Transport Diagnostics',
      diagOk: 'OK',
      diagNo: 'NO',
    },
    log: {
      all: 'All',
      delivery: 'Delivery',
      hops: 'Hops',
      dedupTtl: 'Dedup / TTL',
      sfCache: 'S&F Cache',
      kvGateway: 'KV Gateway',
      searchPlaceholder: 'Filter by packet ID / node...',
      clear: 'Clear',
      emptyTitle: 'No routing events yet',
      emptyDesc:
        'Send a Broadcast, DM, or SOS — every hop, TTL decrement, and duplicate drop appears here.',
    },
    identity: {
      title: 'Node Identity & Architecture',
      subtitle: 'Web Crypto API keys · Storage',
      shortId: 'Short Node ID (SHA-256)',
      safetyNumber: 'Safety Fingerprint',
      ecdhPub: 'Encryption Public Key (ECDH P-256)',
      ecdsaPub: 'Signing Public Key (ECDSA P-256)',
      copy: 'Copy',
      rotateKeys: 'Regenerate Node Keys',
      downloadWorker: 'Download relay-worker.js (CF + KV)',
      archTitle: 'Production Hardening Checklist',
    },
    donate: {
      title: 'Support with Telegram Stars',
      subtitle: 'Voluntary digital support via Telegram Stars (XTR)',
      paidSuccess: 'Thank you! Your Stars support was received.',
      cancelled: 'Payment cancelled.',
      outsideTg: 'Opened outside Telegram. Tap below to open the Stars invoice in Telegram:',
      openInvoice: 'Open Telegram Invoice',
      creating: 'Creating invoice...',
      sendStars: 'Send',
    },
    smart: {
      buttonLabel: 'Wizard',
      modalTitle: 'Offline Smart Auto-Setup',
      modalSubtitle:
        'Zero-cloud local diagnostics: analyzes your phone & network completely offline (even in Airplane Mode once cached).',
      offlineBadge: 'OFFLINE',
      onlineBadge: 'ONLINE',
      envSection: 'Local Device Diagnostics',
      envDevice: 'OS / Container',
      envNetwork: 'Internet Link',
      envBle: 'Web Bluetooth (BLE)',
      envCrypto: 'ECDSA + ECDH + IndexedDB',
      envSw: 'Offline PWA Cache',
      netOnline: 'Connected',
      netOffline: 'Offline (Store-and-Forward)',
      bleReady: 'Direct scan supported',
      bleMissing: 'Restricted (use Bluefy / Chrome or Gateway)',
      cryptoReady: 'Ready offline',
      swReady: 'Cache ready',
      swNotYet: 'Cached once opened in browser',
      recTitle: 'Recommended Profile',
      recOffline:
        'No internet detected: enabling Store-and-Forward queuing and raising TTL to 7 hops so packets survive until reaching a gateway.',
      recIosBle:
        'iOS without Web Bluetooth detected: KV Gateway stays active, and for direct BLE scanning tap "Open in Bluefy" in Nodes → Scanner.',
      recAndroidBle:
        'Android detected: open in Chrome for direct Web Bluetooth scanning and Install App for true offline launch.',
      recOnlineTg:
        'Online inside Telegram: Gateway mode + balanced TTL 5 are optimal for instant Cloudflare KV sync and mesh simulation.',
      autoTuneBtn: 'Apply Smart Auto-Tune',
      appliedMsg: 'Optimal parameters applied for your current device & link state.',
      startTourBtn: 'Interactive Tooltip Guide',
      closeBtn: 'Close',
      tourStepLabel: 'Tip',
      tourPrev: 'Back',
      tourNext: 'Next',
      tourFinish: 'Done',
      tourSkip: 'Skip',
      tourSteps: [
        {
          target: 'smart',
          title: 'Offline Auto-Setup Wizard',
          body: 'Inspects your OS, network, and Bluetooth completely offline and tunes Gateway, TTL, and Store-and-Forward settings in 1 tap.',
        },
        {
          target: 'lang',
          title: '8-Language Switcher',
          body: 'Switch instantly between RU, UK, EN, PL, DE, ES, FR, and TR — saved locally on your device.',
        },
        {
          target: 'platform',
          title: 'iOS / Android Profile',
          body: 'Adapts one-tap Bluefy (iPhone) or Chrome PWA (Android) shortcuts for direct BLE radio access.',
        },
        {
          target: 'keys',
          title: 'ECDSA / ECDH Keys',
          body: 'Your cryptographic identity lives locally in IndexedDB. Rotate keys or export the Cloudflare Worker code here.',
        },
        {
          target: 'nav',
          title: '5 Mesh Channels',
          body: 'Broadcast feed, E2E Direct Messages (AES-GCM), GPS SOS Beacon, Topology + BLE Scanner, and live Packet Log.',
        },
      ],
    },
  },

  pl: {
    nav: {
      broadcast: 'Kanał ogólny',
      broadcastShort: 'Kanał',
      dm: 'Prywatne (E2E)',
      dmShort: 'DM',
      sos: 'Sygnał SOS',
      sosShort: 'SOS',
      nodes: 'Węzły i sieć',
      nodesShort: 'Węzły',
      log: 'Dziennik pakietów',
      logShort: 'Log',
    },
    header: {
      yourNode: 'Twój węzeł',
      neighbors: 'sąsiadów',
      online: 'Online',
      offline: 'Offline',
      gateway: 'Bramka',
      donateStars: 'Wesprzyj Gwiazdkami',
      keysAndArch: 'Klucze i architektura',
      smartSetup: 'Kreator',
      languageTitle: 'Zmień język',
      platformTitle: 'Zmień system (iOS / Android)',
    },
    platformGate: {
      kicker: 'TACTICAL MESH OS // KONFIGURACJA',
      title: 'Urządzenie i język',
      subtitle:
        'Wybierz język i system — interfejs dopasuje szybkie uruchamianie BLE (Bluefy dla iPhone lub Chrome PWA dla Androida).',
      langLabel: 'Język interfejsu',
      iosTitle: 'iPhone / iPad (iOS)',
      iosSub: 'Bramka KV + uruchomienie w Bluefy',
      iosDesc: 'Czat działa w Telegramie, a przycisk Bluefy otwiera bezpośredni skaner BLE.',
      androidTitle: 'Android',
      androidSub: 'Web Bluetooth + Chrome PWA offline',
      androidDesc: 'Bezpośrednie skanowanie BLE w Chrome i instalacja na ekranie głównym.',
      detectedBadge: 'Twoje',
      continueBtn: 'Kontynuuj',
    },
    broadcast: {
      radioActive: 'Łącze radiowe aktywne',
      offlineMode: 'Tryb offline (Store-and-Forward)',
      neighborsInRange: 'Sąsiedzi w zasięgu',
      inCache: 'W buforze',
      flushCache: 'Wyślij bufor',
      testPeerBroadcast: 'Testowy pakiet węzła',
      support: 'Wesprzyj',
      emptyTitle: 'Cisza w kanale ogólnym',
      emptyDesc:
        'Wyślij wiadomość lub kliknij „Testowy pakiet węzła”, aby zobaczyć routing z weryfikacją ECDSA.',
      hops: 'skoków',
      viaKv: 'przez bramkę KV',
      inSfQueue: 'w kolejce S&F',
      sigOk: 'ECDSA OK',
      sigBad: 'Zły podpis',
      placeholderOnline: 'Wiadomość ogólna (podpis ECDSA)...',
      placeholderOffline: 'Offline — wiadomość trafi do kolejki Store-and-Forward...',
      send: 'Wyślij',
      filterAll: 'Wszystkie',
      filterIn: 'Odebrane',
      filterOut: 'Wysłane',
      filterQueued: 'W kolejce',
      statusQueued: 'Oczekuje',
      statusSent: 'Wysłano',
      statusDelivered: 'Dostarczono',
    },
    dm: {
      peersTitle: 'Rozmówcy (E2E)',
      online: 'online',
      offline: 'offline',
      fingerprint: 'ECDH + AES-GCM · Odcisk',
      verifiedBtn: 'Klucz zweryfikowany',
      verifyBtn: 'Potwierdź odcisk',
      emptyTitle: 'Kanał szyfrowany z',
      emptyDesc: 'Szyfrowanie ECDH P-256 → HKDF → AES-GCM-256. Węzły pośrednie nie odczytają treści.',
      hops: 'skoków',
      inCache: 'w buforze',
      hideCipher: 'Ukryj szyfrogram',
      showCipher: 'Pokaż szyfrogram',
      autoReplyLabel: 'Węzeł automatycznie odpowie zaszyfrowanym DM',
      placeholder: 'Zaszyfrowana wiadomość do',
      send: 'Wyślij',
    },
    sos: {
      title: 'Alarm SOS',
      subtitle: 'Priorytet sos · zwiększony zasięg TTL = 7',
      statusLabel: 'Status sygnału',
      presets: [
        'Wymagana pilna pomoc',
        'Potrzebna woda / leki',
        'Brak łączności, idę trasą',
        'Punkt zbiórki bezpieczny',
      ],
      noteLabel: 'Dodatkowe informacje',
      notePlaceholder: 'Liczba osób, punkt orientacyjny, bateria...',
      attachCoords: 'Dołącz współrzędne GPS',
      searchingGps: 'Szukanie GPS...',
      getGps: 'Pobierz GPS',
      lat: 'Szerokość',
      lon: 'Długość',
      sendSosBtn: 'Nadaj sygnał SOS',
      receivedTitle: 'Odebrane sygnały SOS',
      receivedSub: 'Pakiety alarmowe z sieci mesh lub bramki KV',
      simulateSos: 'Symuluj SOS z węzła',
      emptyTitle: 'Brak aktywnych alarmów SOS',
      emptyDesc: 'Sygnały SOS mają maksymalny TTL (7 skoków) i zapisują się w buforze S&F.',
      hops: 'skoków',
      accuracy: 'dokładność',
      geoUnavailable: 'Geolokalizacja niedostępna w tej przeglądarce.',
      geoErrorPrefix: 'Błąd lokalizacji',
    },
    nodes: {
      tabTopology: 'Topologia i bramka',
      tabScanner: 'Skaner urządzeń',
      radius: 'Zasięg radia',
      pauseMove: 'Pauza ruchu',
      startMove: 'Ruch węzłów',
      youAreGateway: 'Jesteś Bramką',
      becomeGateway: 'Zostań Bramką',
      flushSfCache: 'Wyślij bufor S&F',
      canvasTitle: 'Topologia symulatora (przeciągnij węzły)',
      canvasLegend: 'Turkusowy: Ty · Niebieski: Węzeł · Bursztynowy: Bramka',
      relayTitle: 'Przekaźnik (Cloudflare Worker + KV)',
      relayWorkerApi: 'Worker API',
      relayLocalMock: 'Lokalny KV-mock',
      relayUrlLabel: 'URL workera (puste = lokalny mock)',
      inKv: 'W KV',
      syncedAt: 'synch.',
      syncing: 'Synchronizacja...',
      syncBtn: 'Synchronizuj bramki',
      relayError: 'Błąd przekaźnika',
      visibleNodes: 'Widoczne węzły sieci',
      onlineCount: 'Online',
      neighborsCount: 'sąsiadów',
      gatewayShort: 'Bramka',
      toggleOnline: 'Włącz węzeł',
      toggleOffline: 'Przełącz na offline',
    },
    scanner: {
      iosMode: 'Tryb iPhone (iOS)',
      androidMode: 'Tryb Android',
      bleReadyDesc: 'Web Bluetooth aktywny — gotowy do skanowania BLE.',
      iosBleDesc: 'Apple blokuje Web Bluetooth w Telegram/Safari. Otwórz w Bluefy:',
      androidBleDesc: 'Jeśli WebView blokuje BLE, otwórz w Chrome dla BLE i PWA offline:',
      openBluefy: 'Otwórz w Bluefy (BLE)',
      openChrome: 'Otwórz w Chrome (BLE + PWA)',
      title: 'Skaner urządzeń i pasma radiowego',
      subtitle: 'Szacowanie RSSI/SNR, trasy wieloskokowe, Web Bluetooth i weryfikacja kluczy',
      realBleBtn: 'Skanuj realne BLE',
      scanBtn: 'Skanuj eter',
      scanningBtn: 'Skanowanie...',
      foundBle: 'Wykryte urządzenia BLE',
      gattConnected: 'GATT połączono',
      discovered: 'Wykryto',
      filterAll: 'Wszystkie',
      filterInRange: 'Dostępne',
      filterGateways: 'Bramki',
      filterUnverified: 'Niezweryfikowane',
      sortLabel: 'Sortuj:',
      sortRssi: 'Sygnał (RSSI)',
      sortDistance: 'Dystans',
      sortHops: 'Liczba skoków',
      noPeers: 'Brak pasujących węzłów.',
      sigOffline: 'Offline',
      sigGreat: 'Silny',
      sigMedium: 'Średni',
      sigWeak: 'Słaby',
      gatewayKv: 'Bramka KV',
      distUnit: 'm',
      routeLabel: 'Trasa:',
      routeDirect: 'bezpośrednia (1 skok)',
      routeMesh: 'mesh',
      routeKv: 'przez bramkę KV',
      routeOutOfRange: 'poza zasięgiem',
      fingerprint: 'Odcisk',
      ping: 'Ping',
      checking: 'test...',
      unreachable: 'nieosiągalny',
      verified: 'Zweryfikowany',
      verifyKey: 'Sprawdź klucz',
      diagTitle: 'Diagnostyka transportu przeglądarki',
      diagOk: 'OK',
      diagNo: 'BRAK',
    },
    log: {
      all: 'Wszystkie',
      delivery: 'Dostawa',
      hops: 'Skoki',
      dedupTtl: 'Dedup / TTL',
      sfCache: 'Bufor S&F',
      kvGateway: 'Bramka KV',
      searchPlaceholder: 'Szukaj po ID pakietu / węźle...',
      clear: 'Wyczyść',
      emptyTitle: 'Brak zdarzeń routingu',
      emptyDesc: 'Wyślij wiadomość lub SOS — tutaj zobaczysz każdy skok i TTL.',
    },
    identity: {
      title: 'Tożsamość węzła i architektura',
      subtitle: 'Klucze Web Crypto API · Pamięć',
      shortId: 'Krótkie ID węzła (SHA-256)',
      safetyNumber: 'Odcisk bezpieczeństwa',
      ecdhPub: 'Klucz publiczny szyfrowania (ECDH P-256)',
      ecdsaPub: 'Klucz publiczny podpisu (ECDSA P-256)',
      copy: 'Kopiuj',
      rotateKeys: 'Wygeneruj nowe klucze',
      downloadWorker: 'Pobierz relay-worker.js',
      archTitle: 'Lista kontrolna produkcji',
    },
    donate: {
      title: 'Wesprzyj Gwiazdkami Telegram',
      subtitle: 'Dobrowolne wsparcie cyfrowe w Telegram Stars (XTR)',
      paidSuccess: 'Dziękujemy! Gwiazdki zostały wysłane.',
      cancelled: 'Płatność anulowana.',
      outsideTg: 'Otwarto poza Telegramem. Kliknij link poniżej, aby zapłacić:',
      openInvoice: 'Otwórz fakturę w Telegramie',
      creating: 'Tworzenie faktury...',
      sendStars: 'Wyślij',
    },
    smart: {
      buttonLabel: 'Kreator',
      modalTitle: 'Lokalny kreator offline',
      modalSubtitle: 'Diagnostyka bez internetu — zero zapytań do chmury, działa w trybie samolotowym.',
      offlineBadge: 'OFFLINE',
      onlineBadge: 'ONLINE',
      envSection: 'Diagnostyka urządzenia',
      envDevice: 'System / Środowisko',
      envNetwork: 'Połączenie z siecią',
      envBle: 'Web Bluetooth (BLE)',
      envCrypto: 'ECDSA + ECDH + IndexedDB',
      envSw: 'Pamięć offline PWA',
      netOnline: 'Połączono',
      netOffline: 'Brak internetu (Store-and-Forward)',
      bleReady: 'Skanowanie dostępne',
      bleMissing: 'Ograniczone (użyj Bluefy / Chrome lub bramki)',
      cryptoReady: 'Gotowe offline',
      swReady: 'Bufor aktywny',
      swNotYet: 'Zapisze się po otwarciu w przeglądarce',
      recTitle: 'Zalecana konfiguracja',
      recOffline: 'Brak internetu: włączamy kolejkę Store-and-Forward i TTL 7 dla dłuższego przetrwania pakietów.',
      recIosBle: 'iOS bez Web Bluetooth: bramka KV działa, a do skanu BLE użyj Bluefy w zakładce Węzły → Skaner.',
      recAndroidBle: 'Android: otwórz w Chrome dla bezpośredniego BLE i instalacji PWA offline.',
      recOnlineTg: 'Online w Telegramie: tryb Bramki + TTL 5 są optymalne dla synchronizacji KV.',
      autoTuneBtn: 'Zastosuj auto-konfigurację',
      appliedMsg: 'Ustawienia zastosowane automatycznie.',
      startTourBtn: 'Podpowiedzi na ekranie',
      closeBtn: 'Zamknij',
      tourStepLabel: 'Wskazówka',
      tourPrev: 'Wstecz',
      tourNext: 'Dalej',
      tourFinish: 'Gotowe',
      tourSkip: 'Pomiń',
      tourSteps: [
        { target: 'smart', title: 'Kreator offline', body: 'Bada telefon i sieć bez internetu i jednym kliknięciem ustawia tryb S&F, TTL oraz bramkę.' },
        { target: 'lang', title: 'Zmiana języka', body: 'Natychmiastowe przełączanie między 8 językami z zapisem lokalnym.' },
        { target: 'platform', title: 'Profil iOS / Android', body: 'Dopasowuje skróty Bluefy (iPhone) lub Chrome PWA (Android) do pracy z BLE.' },
        { target: 'keys', title: 'Klucze ECDSA / ECDH', body: 'Twoje klucze zapisane lokalnie w IndexedDB oraz eksport kodu Workera.' },
        { target: 'nav', title: '5 trybów łączności', body: 'Kanał ogólny, szyfrowane DM, alarm SOS z GPS, mapa Węzłów i Dziennik pakietów.' },
      ],
    },
  },

  de: {
    nav: {
      broadcast: 'Funkkanal',
      broadcastShort: 'Funk',
      dm: 'Direkt (E2E)',
      dmShort: 'DM',
      sos: 'SOS-Bake',
      sosShort: 'SOS',
      nodes: 'Knoten & Netz',
      nodesShort: 'Knoten',
      log: 'Paketprotokoll',
      logShort: 'Log',
    },
    header: {
      yourNode: 'Dein Knoten',
      neighbors: 'Nachbarn',
      online: 'Online',
      offline: 'Offline',
      gateway: 'Gateway',
      donateStars: 'Mit Stars unterstützen',
      keysAndArch: 'Schlüssel & Architektur',
      smartSetup: 'Assistent',
      languageTitle: 'Sprache wechseln',
      platformTitle: 'Plattform wechseln (iOS / Android)',
    },
    platformGate: {
      kicker: 'TACTICAL MESH OS // STARTKONFIGURACJA',
      title: 'Gerät & Sprache',
      subtitle:
        'Wähle Sprache und Gerät — die App passt BLE-Schnellstarts (Bluefy für iPhone oder Chrome PWA für Android) und Offline-Puffer an.',
      langLabel: 'Oberflächensprache',
      iosTitle: 'iPhone / iPad (iOS)',
      iosSub: 'KV-Gateway + 1-Klick-Start in Bluefy',
      iosDesc: 'Chat läuft direkt in Telegram; Bluefy öffnet den direkten BLE-Scanner.',
      androidTitle: 'Android',
      androidSub: 'Direktes Web Bluetooth + Chrome PWA offline',
      androidDesc: 'Direkte BLE-Suche in Chrome und Offline-App-Installation.',
      detectedBadge: 'Erkannt',
      continueBtn: 'Weiter',
    },
    broadcast: {
      radioActive: 'Funkkanal aktiv',
      offlineMode: 'Offline-Modus (Store-and-Forward)',
      neighborsInRange: 'Nachbarn in Reichweite',
      inCache: 'Gepuffert',
      flushCache: 'Puffer senden',
      testPeerBroadcast: 'Test-Nachricht simulieren',
      support: 'Spenden',
      emptyTitle: 'Funkkanal ist ruhig',
      emptyDesc: 'Sende eine Nachricht oder simuliere einen Knoten, um Multi-Hop-Routing mit ECDSA zu sehen.',
      hops: 'Hops',
      viaKv: 'über KV-Gateway',
      inSfQueue: 'in S&F-Warteschlange',
      sigOk: 'ECDSA OK',
      sigBad: 'Signatur ungültig',
      placeholderOnline: 'Nachricht an alle (ECDSA-signiert)...',
      placeholderOffline: 'Offline — Nachricht wird in Store-and-Forward gespeichert...',
      send: 'Senden',
      filterAll: 'Alle',
      filterIn: 'Eingang',
      filterOut: 'Ausgang',
      filterQueued: 'Warteschlange',
      statusQueued: 'Wartet',
      statusSent: 'Gesendet',
      statusDelivered: 'Zugestellt',
    },
    dm: {
      peersTitle: 'Direktkontakte (E2E)',
      online: 'online',
      offline: 'offline',
      fingerprint: 'ECDH + AES-GCM · Fingerabdruck',
      verifiedBtn: 'Schlüssel geprüft',
      verifyBtn: 'Fingerabdruck prüfen',
      emptyTitle: 'Verschlüsselter Kanal mit',
      emptyDesc: 'Verschlüsselung via ECDH P-256 → HKDF → AES-GCM-256. Zwischenknoten können nichts lesen.',
      hops: 'Hops',
      inCache: 'gepuffert',
      hideCipher: 'AES-GCM Payload ausblenden',
      showCipher: 'Chiffretext anzeigen',
      autoReplyLabel: 'Knoten antwortet automatisch verschlüsselt',
      placeholder: 'Verschlüsselte Nachricht an',
      send: 'Senden',
    },
    sos: {
      title: 'Notfall-SOS-Bake',
      subtitle: 'Priorität sos · erweiterte Reichweite TTL = 7',
      statusLabel: 'Signalstatus',
      presets: [
        'Dringende Hilfe benötigt',
        'Wasser / Medikamente benötigt',
        'Kein Signal, auf Route unterwegs',
        'Sammelpunkt sicher',
      ],
      noteLabel: 'Zusätzliche Angaben',
      notePlaceholder: 'Personenzahl, Orientierungspunkt, Akkustand...',
      attachCoords: 'GPS-Koordinaten anhängen',
      searchingGps: 'GPS wird gesucht...',
      getGps: 'GPS abrufen',
      lat: 'Breite',
      lon: 'Länge',
      sendSosBtn: 'SOS-Signal senden',
      receivedTitle: 'Empfangene SOS-Signale',
      receivedSub: 'Notfallpakete aus dem Mesh-Netz oder KV-Gateway',
      simulateSos: 'Knoten-SOS simulieren',
      emptyTitle: 'Keine aktiven SOS-Signale',
      emptyDesc: 'SOS-Pakete nutzen TTL 7 und bleiben im Store-and-Forward-Puffer.',
      hops: 'Hops',
      accuracy: 'Genauigkeit',
      geoUnavailable: 'Geolocation API nicht verfügbar.',
      geoErrorPrefix: 'Standortfehler',
    },
    nodes: {
      tabTopology: 'Topologie & Gateway',
      tabScanner: 'Geräte-Scanner',
      radius: 'Funkradius',
      pauseMove: 'Bewegung pausieren',
      startMove: 'Knoten bewegen',
      youAreGateway: 'Du bist Gateway',
      becomeGateway: 'Gateway werden',
      flushSfCache: 'S&F-Cache leeren',
      canvasTitle: 'Mesh-Topologie (Knoten per Maus/Touch ziehen)',
      canvasLegend: 'Türkis: Du · Blau: Knoten · Amber: Gateway',
      relayTitle: 'Cloud-Relay (Cloudflare Worker + KV)',
      relayWorkerApi: 'Worker API',
      relayLocalMock: 'Lokaler KV-Mock',
      relayUrlLabel: 'Worker-URL (leer lassen für lokalen Mock)',
      inKv: 'In KV',
      syncedAt: 'synch.',
      syncing: 'Synchronisiere...',
      syncBtn: 'Gateways synchronisieren',
      relayError: 'Relay-Fehler',
      visibleNodes: 'Sichtbare Mesh-Knoten',
      onlineCount: 'Online',
      neighborsCount: 'Nachbarn',
      gatewayShort: 'Gateway',
      toggleOnline: 'Knoten aktivieren',
      toggleOffline: 'Knoten offline schalten',
    },
    scanner: {
      iosMode: 'iPhone-Modus (iOS)',
      androidMode: 'Android-Modus',
      bleReadyDesc: 'Web Bluetooth ist aktiv — direktes BLE-Scannen bereit.',
      iosBleDesc: 'Apple deaktiviert Web Bluetooth in Telegram/Safari. Öffne in Bluefy:',
      androidBleDesc: 'Öffne in Chrome für direktes BLE und Offline-PWA:',
      openBluefy: 'In Bluefy öffnen (BLE)',
      openChrome: 'In Chrome öffnen (BLE + PWA)',
      title: 'Erweiterter Geräte- & Funkscanner',
      subtitle: 'RSSI/SNR-Schätzung, Multi-Hop-Routen, Web Bluetooth & Schlüsselprüfung',
      realBleBtn: 'Echtes BLE scannen',
      scanBtn: 'Äther scannen',
      scanningBtn: 'Scanne...',
      foundBle: 'Gefundene physische BLE-Geräte',
      gattConnected: 'GATT verbunden',
      discovered: 'Gefunden',
      filterAll: 'Alle',
      filterInRange: 'Erreichbar',
      filterGateways: 'Gateways',
      filterUnverified: 'Ungeprüft',
      sortLabel: 'Sortierung:',
      sortR
      es: {
    nav: {
      broadcast: 'Canal general',
      broadcastShort: 'Canal',
      dm: 'Privados (E2E)',
      dmShort: 'DM',
      sos: 'Baliza SOS',
      sosShort: 'SOS',
      nodes: 'Nodos y red',
      nodesShort: 'Nodos',
      log: 'Registro',
      logShort: 'Log',
    },
    header: {
      yourNode: 'Tu nodo',
      neighbors: 'vecinos',
      online: 'En línea',
      offline: 'Sin red',
      gateway: 'Puerta',
      donateStars: 'Apoyar con Estrellas',
      keysAndArch: 'Claves y arquitectura',
      smartSetup: 'Asistente',
      languageTitle: 'Cambiar idioma',
      platformTitle: 'Cambiar plataforma (iOS / Android)',
    },
    platformGate: {
      kicker: 'TACTICAL MESH OS // CONFIGURACIÓN INICIAL',
      title: 'Dispositivo e idioma',
      subtitle:
        'Elige tu idioma y sistema — la app adapta los accesos BLE (Bluefy en iPhone o Chrome PWA en Android) y el modo sin conexión.',
      langLabel: 'Idioma de la interfaz',
      iosTitle: 'iPhone / iPad (iOS)',
      iosSub: 'Puerta KV + lanzamiento rápido en Bluefy',
      iosDesc: 'Funciona al instante en Telegram y Bluefy activa el escáner BLE directo.',
      androidTitle: 'Android',
      androidSub: 'Web Bluetooth directo + Chrome PWA offline',
      androidDesc: 'Escaneo BLE directo en Chrome e instalación sin internet.',
      detectedBadge: 'Detectado',
      continueBtn: 'Continuar',
    },
    broadcast: {
      radioActive: 'Enlace de radio activo',
      offlineMode: 'Modo sin conexión (Store-and-Forward)',
      neighborsInRange: 'Vecinos en rango',
      inCache: 'En caché',
      flushCache: 'Vaciar caché',
      testPeerBroadcast: 'Simular mensaje',
      support: 'Apoyar',
      emptyTitle: 'Canal en silencio',
      emptyDesc: 'Envía un mensaje o simula un nodo para ver saltos multi-hop con firma ECDSA.',
      hops: 'saltos',
      viaKv: 'vía puerta KV',
      inSfQueue: 'en cola S&F',
      sigOk: 'ECDSA OK',
      sigBad: 'Firma inválida',
      placeholderOnline: 'Mensaje al canal general (firma ECDSA)...',
      placeholderOffline: 'Sin red — se guardará en Store-and-Forward...',
      send: 'Enviar',
      filterAll: 'Todos',
      filterIn: 'Entrantes',
      filterOut: 'Salientes',
      filterQueued: 'En cola',
      statusQueued: 'En espera',
      statusSent: 'Enviado',
      statusDelivered: 'Entregado',
    },
    dm: {
      peersTitle: 'Contactos (E2E)',
      online: 'en línea',
      offline: 'sin red',
      fingerprint: 'ECDH + AES-GCM · Huella',
      verifiedBtn: 'Clave verificada',
      verifyBtn: 'Verificar huella',
      emptyTitle: 'Canal cifrado con',
      emptyDesc: 'Cifrado ECDH P-256 → HKDF → AES-GCM-256. Los nodos intermedios no pueden leerlo.',
      hops: 'saltos',
      inCache: 'en caché',
      hideCipher: 'Ocultar cifrado AES-GCM',
      showCipher: 'Ver texto cifrado',
      autoReplyLabel: 'El nodo responderá automáticamente por DM cifrado',
      placeholder: 'Mensaje cifrado para',
      send: 'Enviar',
    },
    sos: {
      title: 'Baliza de emergencia SOS',
      subtitle: 'Prioridad sos · alcance extendido TTL = 7',
      statusLabel: 'Estado de señal',
      presets: [
        'Se requiere ayuda urgente',
        'Necesitamos agua / medicinas',
        'Sin señal, siguiendo ruta',
        'Punto de encuentro seguro',
      ],
      noteLabel: 'Detalles adicionales',
      notePlaceholder: 'Personas, referencia, batería...',
      attachCoords: 'Adjuntar coordenadas GPS',
      searchingGps: 'Buscando GPS...',
      getGps: 'Obtener GPS',
      lat: 'Latitud',
      lon: 'Longitud',
      sendSosBtn: 'Transmitir señal SOS',
      receivedTitle: 'Balizas SOS recibidas',
      receivedSub: 'Paquetes de emergencia recibidos por mesh o puerta KV',
      simulateSos: 'Simular SOS de nodo',
      emptyTitle: 'Sin balizas SOS activas',
      emptyDesc: 'Los avisos SOS usan TTL 7 y se conservan en búfer Store-and-Forward.',
      hops: 'saltos',
      accuracy: 'precisión',
      geoUnavailable: 'Geolocalización no disponible.',
      geoErrorPrefix: 'Error GPS',
    },
    nodes: {
      tabTopology: 'Topología y puerta',
      tabScanner: 'Escáner BLE',
      radius: 'Alcance de radio',
      pauseMove: 'Pausar nodos',
      startMove: 'Mover nodos',
      youAreGateway: 'Eres Puerta KV',
      becomeGateway: 'Ser Puerta KV',
      flushSfCache: 'Vaciar S&F',
      canvasTitle: 'Topología de red (arrastra los nodos)',
      canvasLegend: 'Turquesa: Tú · Azul: Nodo · Ámbar: Puerta',
      relayTitle: 'Repetidor Cloud (Cloudflare Worker + KV)',
      relayWorkerApi: 'Worker API',
      relayLocalMock: 'Mock KV local',
      relayUrlLabel: 'URL del Worker (vacío = mock local)',
      inKv: 'En KV',
      syncedAt: 'sinc.',
      syncing: 'Sincronizando...',
      syncBtn: 'Sincronizar puertas',
      relayError: 'Error de repetidor',
      visibleNodes: 'Nodos visibles',
      onlineCount: 'En línea',
      neighborsCount: 'vecinos',
      gatewayShort: 'Puerta',
      toggleOnline: 'Conectar nodo',
      toggleOffline: 'Desconectar nodo',
    },
    scanner: {
      iosMode: 'Modo iPhone (iOS)',
      androidMode: 'Modo Android',
      bleReadyDesc: 'Web Bluetooth activo — listo para escanear BLE.',
      iosBleDesc: 'Apple bloquea Web Bluetooth en Telegram/Safari. Abre en Bluefy:',
      androidBleDesc: 'Abre en Chrome para BLE directo e instalación PWA sin red:',
      openBluefy: 'Abrir en Bluefy (BLE)',
      openChrome: 'Abrir en Chrome (BLE + PWA)',
      title: 'Escáner avanzado de radio y dispositivos',
      subtitle: 'Estimación RSSI/SNR, rutas multi-hop, Web Bluetooth y huellas',
      realBleBtn: 'Buscar BLE real',
      scanBtn: 'Escanear radio',
      scanningBtn: 'Escaneando...',
      foundBle: 'Dispositivos BLE encontrados',
      gattConnected: 'GATT conectado',
      discovered: 'Detectado',
      filterAll: 'Todos',
      filterInRange: 'Alcanzables',
      filterGateways: 'Puertas',
      filterUnverified: 'Sin verificar',
      sortLabel: 'Orden:',
      sortRssi: 'Señal (RSSI)',
      sortDistance: 'Distancia',
      sortHops: 'Saltos',
      noPeers: 'Sin nodos para este filtro.',
      sigOffline: 'Offline',
      sigGreat: 'Fuerte',
      sigMedium: 'Medio',
      sigWeak: 'Débil',
      gatewayKv: 'Puerta KV',
      distUnit: 'm',
      routeLabel: 'Ruta:',
      routeDirect: 'directa (1 salto)',
      routeMesh: 'mesh',
      routeKv: 'vía puerta KV',
      routeOutOfRange: 'fuera de alcance',
      fingerprint: 'Huella',
      ping: 'Ping',
      checking: 'probando...',
      unreachable: 'inalcanzable',
      verified: 'Verificado',
      verifyKey: 'Verificar clave',
      diagTitle: 'Diagnóstico de transporte del navegador',
      diagOk: 'OK',
      diagNo: 'NO',
    },
    log: {
      all: 'Todo',
      delivery: 'Entrega',
      hops: 'Saltos',
      dedupTtl: 'Dedup / TTL',
      sfCache: 'Caché S&F',
      kvGateway: 'Puerta KV',
      searchPlaceholder: 'Buscar por ID / nodo...',
      clear: 'Limpiar',
      emptyTitle: 'Sin eventos aún',
      emptyDesc: 'Envía un mensaje o SOS para ver cada salto y control de TTL.',
    },
    identity: {
      title: 'Identidad del nodo y arquitectura',
      subtitle: 'Claves Web Crypto API · Almacenamiento',
      shortId: 'ID corto (SHA-256)',
      safetyNumber: 'Huella de seguridad',
      ecdhPub: 'Clave pública cifrado (ECDH P-256)',
      ecdsaPub: 'Clave pública firma (ECDSA P-256)',
      copy: 'Copiar',
      rotateKeys: 'Regenerar claves',
      downloadWorker: 'Descargar relay-worker.js',
      archTitle: 'Lista de producción',
    },
    donate: {
      title: 'Apoyar con Estrellas de Telegram',
      subtitle: 'Aporte digital voluntario vía Telegram Stars (XTR)',
      paidSuccess: '¡Gracias! Estrellas enviadas con éxito.',
      cancelled: 'Pago cancelado.',
      outsideTg: 'Abierto fuera de Telegram. Pulsa abajo para pagar:',
      openInvoice: 'Abrir factura en Telegram',
      creating: 'Creando factura...',
      sendStars: 'Enviar',
    },
    smart: {
      buttonLabel: 'Asistente',
      modalTitle: 'Asistente inteligente sin internet',
      modalSubtitle: 'Diagnóstico local 100% offline — funciona incluso en modo avión.',
      offlineBadge: 'SIN RED',
      onlineBadge: 'CONECTADO',
      envSection: 'Diagnóstico del dispositivo',
      envDevice: 'Sistema / Entorno',
      envNetwork: 'Conexión a internet',
      envBle: 'Web Bluetooth (BLE)',
      envCrypto: 'ECDSA + ECDH + IndexedDB',
      envSw: 'Caché offline PWA',
      netOnline: 'Conectado',
      netOffline: 'Sin internet (Store-and-Forward)',
      bleReady: 'Escaneo directo activo',
      bleMissing: 'Restringido (usa Bluefy / Chrome o Puerta)',
      cryptoReady: 'Listo sin conexión',
      swReady: 'Caché activa',
      swNotYet: 'Se guarda al abrir en navegador',
      recTitle: 'Perfil recomendado',
      recOffline: 'Sin internet: activamos cola Store-and-Forward y TTL 7 para mayor alcance.',
      recIosBle: 'iOS sin Web Bluetooth: usa Puerta KV o abre Bluefy en Nodos → Escáner.',
      recAndroidBle: 'Android: abre en Chrome para BLE directo e instalación PWA sin conexión.',
      recOnlineTg: 'En línea en Telegram: Puerta KV + TTL 5 es ideal para sincronizar al instante.',
      autoTuneBtn: 'Aplicar autoajuste',
      appliedMsg: 'Ajustes óptimos aplicados correctamente.',
      startTourBtn: 'Guía con ventanas emergentes',
      closeBtn: 'Cerrar',
      tourStepLabel: 'Consejo',
      tourPrev: 'Atrás',
      tourNext: 'Siguiente',
      tourFinish: 'Listo',
      tourSkip: 'Saltar',
      tourSteps: [
        { target: 'smart', title: 'Asistente offline', body: 'Analiza red y Bluetooth sin internet y ajusta TTL, Puerta y S&F en 1 toque.' },
        { target: 'lang', title: 'Selector de 8 idiomas', body: 'Cambia de idioma al instante; se guarda en tu dispositivo.' },
        { target: 'platform', title: 'Perfil iOS / Android', body: 'Adapta los accesos a Bluefy (iPhone) o Chrome PWA (Android).' },
        { target: 'keys', title: 'Claves ECDSA / ECDH', body: 'Tu identidad vive en IndexedDB; aquí también descargas el Worker.' },
        { target: 'nav', title: '5 modos de red', body: 'Canal, DM cifrados, SOS con GPS, mapa/escáner BLE y registro.' },
      ],
    },
  },

  fr: {
    nav: {
      broadcast: 'Canal général',
      broadcastShort: 'Canal',
      dm: 'Privés (E2E)',
      dmShort: 'DM',
      sos: 'Balise SOS',
      sosShort: 'SOS',
      nodes: 'Nœuds & Mesh',
      nodesShort: 'Nœuds',
      log: 'Journal paquets',
      logShort: 'Log',
    },
    header: {
      yourNode: 'Votre nœud',
      neighbors: 'voisins',
      online: 'En ligne',
      offline: 'Hors ligne',
      gateway: 'Passerelle',
      donateStars: 'Soutenir par Étoiles',
      keysAndArch: 'Clés & Architecture',
      smartSetup: 'Assistant',
      languageTitle: 'Changer de langue',
      platformTitle: 'Changer de plateforme (iOS / Android)',
    },
    platformGate: {
      kicker: 'TACTICAL MESH OS // CONFIGURATION',
      title: 'Appareil & Langue',
      subtitle:
        'Choisissez la langue et votre appareil — les raccourcis BLE (Bluefy sur iPhone ou Chrome PWA sur Android) s’adaptent.',
      langLabel: 'Langue de l’interface',
      iosTitle: 'iPhone / iPad (iOS)',
      iosSub: 'Passerelle KV + lancement Bluefy en 1 clic',
      iosDesc: 'Le chat fonctionne dans Telegram et Bluefy active le scanner BLE direct.',
      androidTitle: 'Android',
      androidSub: 'Web Bluetooth direct + Chrome PWA hors ligne',
      androidDesc: 'Scan BLE direct dans Chrome et installation hors ligne.',
      detectedBadge: 'Détecté',
      continueBtn: 'Continuer',
    },
    broadcast: {
      radioActive: 'Lien radio actif',
      offlineMode: 'Mode hors ligne (Store-and-Forward)',
      neighborsInRange: 'Voisins à portée',
      inCache: 'En cache',
      flushCache: 'Vider le cache',
      testPeerBroadcast: 'Simuler un message',
      support: 'Soutenir',
      emptyTitle: 'Canal silencieux',
      emptyDesc: 'Envoyez un message ou simulez un pair pour observer le routage ECDSA.',
      hops: 'sauts',
      viaKv: 'via passerelle KV',
      inSfQueue: 'en file S&F',
      sigOk: 'ECDSA OK',
      sigBad: 'Signature invalide',
      placeholderOnline: 'Message public (signé ECDSA)...',
      placeholderOffline: 'Hors ligne — mis en file Store-and-Forward...',
      send: 'Envoyer',
      filterAll: 'Tout',
      filterIn: 'Reçus',
      filterOut: 'Envoyés',
      filterQueued: 'En file',
      statusQueued: 'En attente',
      statusSent: 'Envoyé',
      statusDelivered: 'Remis',
    },
    dm: {
      peersTitle: 'Contacts (E2E)',
      online: 'en ligne',
      offline: 'hors ligne',
      fingerprint: 'ECDH + AES-GCM · Empreinte',
      verifiedBtn: 'Clé vérifiée',
      verifyBtn: 'Vérifier l’empreinte',
      emptyTitle: 'Canal chiffré avec',
      emptyDesc: 'Chiffrement ECDH P-256 → HKDF → AES-GCM-256. Les relais ne peuvent pas lire.',
      hops: 'sauts',
      inCache: 'en cache',
      hideCipher: 'Masquer AES-GCM',
      showCipher: 'Voir chiffré',
      autoReplyLabel: 'Réponse chiffrée automatique du pair',
      placeholder: 'Message chiffré pour',
      send: 'Envoyer',
    },
    sos: {
      title: 'Balise SOS d’urgence',
      subtitle: 'Priorité sos · portée étendue TTL = 7',
      statusLabel: 'Statut du signal',
      presets: [
        'Aide d’urgence requise',
        'Besoin d’eau / médicaments',
        'Signal perdu, sur l’itinéraire',
        'Point de ralliement sûr',
      ],
      noteLabel: 'Détails supplémentaires',
      notePlaceholder: 'Nombre de personnes, repère, batterie...',
      attachCoords: 'Joindre coordonnées GPS',
      searchingGps: 'Recherche GPS...',
      getGps: 'Obtenir GPS',
      lat: 'Latitude',
      lon: 'Longitude',
      sendSosBtn: 'Émettre le signal SOS',
      receivedTitle: 'Balises SOS reçues',
      receivedSub: 'Paquets d’urgence relayés par mesh ou passerelle KV',
      simulateSos: 'Simuler un SOS',
      emptyTitle: 'Aucune balise SOS active',
      emptyDesc: 'Les alertes SOS utilisent TTL 7 et restent en cache Store-and-Forward.',
      hops: 'sauts',
      accuracy: 'précision',
      geoUnavailable: 'Géolocalisation indisponible.',
      geoErrorPrefix: 'Erreur GPS',
    },
    nodes: {
      tabTopology: 'Topologie & Passerelle',
      tabScanner: 'Scanner BLE',
      radius: 'Portée radio',
      pauseMove: 'Pause',
      startMove: 'Animer',
      youAreGateway: 'Vous êtes Passerelle',
      becomeGateway: 'Devenir Passerelle',
      flushSfCache: 'Vider S&F',
      canvasTitle: 'Topologie mesh (glisser les nœuds)',
      canvasLegend: 'Turquoise: Vous · Bleu: Pair · Ambre: Passerelle',
      relayTitle: 'Relais Cloud (Cloudflare Worker + KV)',
      relayWorkerApi: 'Worker API',
      relayLocalMock: 'Mock KV local',
      relayUrlLabel: 'URL du Worker (vide = mock local)',
      inKv: 'Dans KV',
      syncedAt: 'synch.',
      syncing: 'Synchronisation...',
      syncBtn: 'Synchroniser',
      relayError: 'Erreur relais',
      visibleNodes: 'Nœuds visibles',
      onlineCount: 'En ligne',
      neighborsCount: 'voisins',
      gatewayShort: 'Passerelle',
      toggleOnline: 'Activer',
      toggleOffline: 'Mettre hors ligne',
    },
    scanner: {
      iosMode: 'Mode iPhone (iOS)',
      androidMode: 'Mode Android',
      bleReadyDesc: 'Web Bluetooth actif — scan BLE prêt.',
      iosBleDesc: 'Apple bloque Web Bluetooth dans Telegram/Safari. Ouvrez dans Bluefy :',
      androidBleDesc: 'Ouvrez dans Chrome pour BLE direct et installation PWA hors ligne :',
      openBluefy: 'Ouvrir dans Bluefy (BLE)',
      openChrome: 'Ouvrir dans Chrome (BLE + PWA)',
      title: 'Scanner radio et appareils BLE',
      subtitle: 'Estimation RSSI/SNR, routes multi-sauts, Web Bluetooth et vérification des clés',
      realBleBtn: 'Scan BLE réel',
      scanBtn: 'Scanner',
      scanningBtn: 'Scan...',
      foundBle: 'Appareils BLE détectés',
      gattConnected: 'GATT connecté',
      discovered: 'Détecté',
      filterAll: 'Tous',
      filterInRange: 'À portée',
      filterGateways: 'Passerelles',
      filterUnverified: 'Non vérifiés',
      sortLabel: 'Tri :',
      sortRssi: 'Signal (RSSI)',
      sortDistance: 'Distance',
      sortHops: 'Sauts',
      noPeers: 'Aucun nœud correspondant.',
      sigOffline: 'Hors ligne',
      sigGreat: 'Fort',
      sigMedium: 'Moyen',
      sigWeak: 'Faible',
      gatewayKv: 'Passerelle KV',
      distUnit: 'm',
      routeLabel: 'Route :',
      routeDirect: 'directe (1 saut)',
      routeMesh: 'mesh',
      routeKv: 'via passerelle KV',
      routeOutOfRange: 'hors portée',
      fingerprint: 'Empreinte',
      ping: 'Ping',
      checking: 'test...',
      unreachable: 'injoignable',
      verified: 'Vérifié',
      verifyKey: 'Vérifier clé',
      diagTitle: 'Diagnostics navigateur',
      diagOk: 'OK',
      diagNo: 'NON',
    },
    log: {
      all: 'Tout',
      delivery: 'Remise',
      hops: 'Sauts',
      dedupTtl: 'Dédoub / TTL',
      sfCache: 'Cache S&F',
      kvGateway: 'Passerelle KV',
      searchPlaceholder: 'Filtrer par ID / nœud...',
      clear: 'Effacer',
      emptyTitle: 'Aucun événement',
      emptyDesc: 'Envoyez un message ou SOS pour suivre chaque saut et TTL.',
    },
    identity: {
      title: 'Identité du nœud & Architecture',
      subtitle: 'Clés Web Crypto API · Stockage',
      shortId: 'ID court (SHA-256)',
      safetyNumber: 'Empreinte de sécurité',
      ecdhPub: 'Clé publique chiffrement (ECDH P-256)',
      ecdsaPub: 'Clé publique signature (ECDSA P-256)',
      copy: 'Copier',
      rotateKeys: 'Régénérer les clés',
      downloadWorker: 'Télécharger relay-worker.js',
      archTitle: 'Liste de production',
    },
    donate: {
      title: 'Soutenir avec Telegram Stars',
      subtitle: 'Soutien numérique volontaire via Telegram Stars (XTR)',
      paidSuccess: 'Merci ! Vos Étoiles ont bien été reçues.',
      cancelled: 'Paiement annulé.',
      outsideTg: 'Ouvert hors Telegram. Appuyez ci-dessous pour payer :',
      openInvoice: 'Ouvrir la facture Telegram',
      creating: 'Création...',
      sendStars: 'Envoyer',
    },
    smart: {
      buttonLabel: 'Assistant',
      modalTitle: 'Assistant intelligent hors ligne',
      modalSubtitle: 'Diagnostic local sans internet — fonctionne même en mode avion.',
      offlineBadge: 'HORS LIGNE',
      onlineBadge: 'EN LIGNE',
      envSection: 'Diagnostic de l’appareil',
      envDevice: 'Système / Conteneur',
      envNetwork: 'Connexion internet',
      envBle: 'Web Bluetooth (BLE)',
      envCrypto: 'ECDSA + ECDH + IndexedDB',
      envSw: 'Cache PWA hors ligne',
      netOnline: 'Connecté',
      netOffline: 'Hors ligne (Store-and-Forward)',
      bleReady: 'Scan direct actif',
      bleMissing: 'Limité (utilisez Bluefy / Chrome ou Passerelle)',
      cryptoReady: 'Prêt hors ligne',
      swReady: 'Cache actif',
      swNotYet: 'Mis en cache à l’ouverture navigateur',
      recTitle: 'Profil recommandé',
      recOffline: 'Hors ligne : file Store-and-Forward activée et TTL réglé sur 7 sauts.',
      recIosBle: 'iOS sans Web Bluetooth : Passerelle KV active ; ouvrez Bluefy dans Nœuds → Scanner.',
      recAndroidBle: 'Android : ouvrez dans Chrome pour BLE direct et PWA hors ligne.',
      recOnlineTg: 'En ligne dans Telegram : Passerelle KV + TTL 5 optimaux.',
      autoTuneBtn: 'Appliquer l’auto-réglage',
      appliedMsg: 'Paramètres optimaux appliqués.',
      startTourBtn: 'Infobulles guidées',
      closeBtn: 'Fermer',
      tourStepLabel: 'Astuce',
      tourPrev: 'Préc.',
      tourNext: 'Suiv.',
      tourFinish: 'Terminer',
      tourSkip: 'Passer',
      tourSteps: [
        { target: 'smart', title: 'Assistant hors ligne', body: 'Analyse appareil et réseau sans internet et optimise TTL, Passerelle et S&F.' },
        { target: 'lang', title: '8 langues', body: 'Changement instantané sauvegardé localement sur l’appareil.' },
        { target: 'platform', title: 'Profil iOS / Android', body: 'Adapte les raccourcis Bluefy (iPhone) ou Chrome PWA (Android).' },
        { target: 'keys', title: 'Clés ECDSA / ECDH', body: 'Votre identité reste locale dans IndexedDB.' },
        { target: 'nav', title: '5 modes mesh', body: 'Canal, DM E2E, SOS GPS, topologie/scanner BLE et journal.' },
      ],
    },
  },

  tr: {
    nav: {
      broadcast: 'Genel Yayın',
      broadcastShort: 'Yayın',
      dm: 'Özel (E2E)',
      dmShort: 'DM',
      sos: 'SOS İşareti',
      sosShort: 'SOS',
      nodes: 'Düğümler',
      nodesShort: 'Düğüm',
      log: 'Paket Günlüğü',
      logShort: 'Günlük',
    },
    header: {
      yourNode: 'Düğümünüz',
      neighbors: 'komşu',
      online: 'Çevrimiçi',
      offline: 'Çevrimdışı',
      gateway: 'Geçit',
      donateStars: 'Yıldızlarla Destekle',
      keysAndArch: 'Anahtarlar & Mimari',
      smartSetup: 'Sihirbaz',
      languageTitle: 'Dili değiştir',
      platformTitle: 'Platformu değiştir (iOS / Android)',
    },
    platformGate: {
      kicker: 'TACTICAL MESH OS // BAŞLANGIÇ AYARI',
      title: 'Cihaz ve Dil',
      subtitle:
        'Dil ve cihaz seçin — uygulama BLE başlatma düğmelerini (iPhone için Bluefy veya Android için Chrome PWA) ve çevrimdışı modu uyarlar.',
      langLabel: 'Arayüz Dili',
      iosTitle: 'iPhone / iPad (iOS)',
      iosSub: 'KV Geçidi + tek dokunuşla Bluefy',
      iosDesc: 'Sohbet Telegram içinde çalışır; Bluefy doğrudan BLE taramasını açar.',
      androidTitle: 'Android',
      androidSub: 'Doğrudan Web Bluetooth + Chrome PWA çevrimdışı',
      androidDesc: 'Chrome’da doğrudan BLE tarama ve internetsiz ana ekran kurulumu.',
      detectedBadge: 'Algılandı',
      continueBtn: 'Devam Et',
    },
    broadcast: {
      radioActive: 'Radyo bağlantısı aktif',
      offlineMode: 'Çevrimdışı mod (Store-and-Forward)',
      neighborsInRange: 'Menzildeki komşu',
      inCache: 'Önbellekte',
      flushCache: 'Önbelleği gönder',
      testPeerBroadcast: 'Örnek yayın simüle et',
      support: 'Destekle',
      emptyTitle: 'Genel kanal sessiz',
      emptyDesc: 'ECDSA doğrulamalı çok sekmeli iletimi görmek için mesaj gönderin.',
      hops: 'sekme',
      viaKv: 'KV geçidi üzerinden',
      inSfQueue: 'S&F kuyruğunda',
      sigOk: 'ECDSA OK',
      sigBad: 'Geçersiz imza',
      placeholderOnline: 'Genel kanala mesaj (ECDSA imzalı)...',
      placeholderOffline: 'Çevrimdışı — Store-and-Forward kuyruğuna alınacak...',
      send: 'Gönder',
      filterAll: 'Tümü',
      filterIn: 'Gelen',
      filterOut: 'Giden',
      filterQueued: 'Sırada',
      statusQueued: 'Bekliyor',
      statusSent: 'Gönderildi',
      statusDelivered: 'İletildi',
    },
    dm: {
      peersTitle: 'Kişiler (E2E)',
      online: 'çevrimiçi',
      offline: 'çevrimdışı',
      fingerprint: 'ECDH + AES-GCM · Parmak izi',
      verifiedBtn: 'Anahtar doğrulandı',
      verifyBtn: 'Parmak izini doğrula',
      emptyTitle: 'Şifreli kanal:',
      emptyDesc: 'ECDH P-256 → HKDF → AES-GCM-256 ile şifrelenir. Ara düğümler okuyamaz.',
      hops: 'sekme',
      inCache: 'önbellekte',
      hideCipher: 'Şifreli veriyi gizle',
      showCipher: 'Şifreli veriyi göster',
      autoReplyLabel: 'Düğüm alındığında otomatik şifreli yanıt verir',
      placeholder: 'Şifreli mesaj:',
      send: 'Gönder',
    },
    sos: {
      title: 'Acil SOS İşareti',
      subtitle: 'Öncelik sos · genişletilmiş menzil TTL = 7',
      statusLabel: 'Sinyal durumu',
      presets: [
        'Acil yardım gerekiyor',
        'Su / tıbbi malzeme gerekli',
        'Bağlantı koptu, rotadayım',
        'Toplanma noktası güvenli',
      ],
      noteLabel: 'Ek bilgiler',
      notePlaceholder: 'Kişi sayısı, konum tarifi, pil durumu...',
      attachCoords: 'GPS koordinatı ekle',
      searchingGps: 'GPS aranıyor...',
      getGps: 'GPS Al',
      lat: 'Enlem',
      lon: 'Boylam',
      sendSosBtn: 'SOS Sinyali Gönder',
      receivedTitle: 'Alınan SOS İşaretleri',
      receivedSub: 'Mesh veya KV geçidinden gelen acil durum paketleri',
      simulateSos: 'Düğümden SOS simüle et',
      emptyTitle: 'Aktif SOS işareti yok',
      emptyDesc: 'SOS paketleri TTL 7 ile yayınlanır ve S&F belleğinde saklanır.',
      hops: 'sekme',
      accuracy: 'hassasiyet',
      geoUnavailable: 'Konum servisi kullanılamıyor.',
      geoErrorPrefix: 'Konum hatası',
    },
    nodes: {
      tabTopology: 'Topoloji & Geçit',
      tabScanner: 'Cihaz Tarayıcı',
      radius: 'Radyo menzili',
      pauseMove: 'Durdur',
      startMove: 'Düğümleri hareket ettir',
      youAreGateway: 'Geçit Sizsiniz',
      becomeGateway: 'Geçit Ol',
      flushSfCache: 'S&F Gönder',
      canvasTitle: 'Mesh topolojisi (düğümleri sürükleyin)',
      canvasLegend: 'Turkuaz: Siz · Mavi: Düğüm · Kehribar: Geçit',
      relayTitle: 'Bulut Aktarıcı (Cloudflare Worker + KV)',
      relayWorkerApi: 'Worker API',
      relayLocalMock: 'Yerel KV Mock',
      relayUrlLabel: 'Worker URL (yerel mock için boş bırakın)',
      inKv: 'KV içinde',
      syncedAt: 'senk.',
      syncing: 'Eşitleniyor...',
      syncBtn: 'Geçitleri Eşitle',
      relayError: 'Aktarıcı hatası',
      visibleNodes: 'Görünür Düğümler',
      onlineCount: 'Çevrimiçi',
      neighborsCount: 'komşu',
      gatewayShort: 'Geçit',
      toggleOnline: 'Düğümü aç',
      toggleOffline: 'Çevrimdışı yap',
    },
    scanner: {
      iosMode: 'iPhone Modu (iOS)',
      androidMode: 'Android Modu',
      bleReadyDesc: 'Web Bluetooth etkin — doğrudan BLE taraması hazır.',
      iosBleDesc: 'Apple, Telegram/Safari’de Web Bluetooth’u kapatır. Bluefy ile açın:',
      androidBleDesc: 'Doğrudan BLE ve çevrimdışı PWA için Chrome’da açın:',
      openBluefy: 'Bluefy ile Aç (BLE)',
      openChrome: 'Chrome ile Aç (BLE + PWA)',
      title: 'Gelişmiş Cihaz ve Radyo Tarayıcı',
      subtitle: 'RSSI/SNR tahmini, çok sekmeli rota, Web Bluetooth ve anahtar kontrolü',
      realBleBtn: 'Gerçek BLE Tara',
      scanBtn: 'Ağı Tara',
      scanningBtn: 'Taranıyor...',
      foundBle: 'Bulunan BLE Cihazları',
      gattConnected: 'GATT bağlı',
      discovered: 'Bulundu',
      filterAll: 'Tümü',
      filterInRange: 'Ulaşılabilir',
      filterGateways: 'Geçitler',
      filterUnverified: 'Doğrulanmamış',
      sortLabel: 'Sırala:',
      sortRssi: 'Sinyal (RSSI)',
      sortDistance: 'Mesafe',
      sortHops: 'Sekme',
      noPeers: 'Filtreye uygun düğüm yok.',
      sigOffline: 'Çevrimdışı',
      sigGreat: 'Güçlü',
      sigMedium: 'Orta',
      sigWeak: 'Zayıf',
      gatewayKv: 'KV Geçidi',
      distUnit: 'm',
      routeLabel: 'Rota:',
      routeDirect: 'doğrudan (1 sekme)',
      routeMesh: 'mesh',
      routeKv: 'KV geçidi ile',
      routeOutOfRange: 'menzil dışı',
      fingerprint: 'Parmak izi',
      ping: 'Ping',
      checking: 'test...',
      unreachable: 'ulaşılamıyor',
      verified: 'Doğrulandı',
      verifyKey: 'Anahtarı doğrula',
      diagTitle: 'Tarayıcı İletim Tanılaması',
      diagOk: 'TAMAM',
      diagNo: 'YOK',
    },
    log: {
      all: 'Tümü',
      delivery: 'Teslimat',
      hops: 'Sekmeler',
      dedupTtl: 'Tekrar / TTL',
      sfCache: 'S&F Önbellek',
      kvGateway: 'KV Geçit',
      searchPlaceholder: 'Paket ID / düğüm ara...',
      clear: 'Temizle',
      emptyTitle: 'Henüz yönlendirme kaydı yok',
      emptyDesc: 'Yayın, DM veya SOS gönderin — her sekme burada görünür.',
    },
    identity: {
      title: 'Düğüm Kimliği ve Mimari',
      subtitle: 'Web Crypto API anahtarları · Depolama',
      shortId: 'Kısa Düğüm ID (SHA-256)',
      safetyNumber: 'Güvenlik Parmak İzi',
      ecdhPub: 'Şifreleme Açık Anahtarı (ECDH P-256)',
      ecdsaPub: 'İmza Açık Anahtarı (ECDSA P-256)',
      copy: 'Kopyala',
      rotateKeys: 'Anahtarları Yenile',
      downloadWorker: 'relay-worker.js İndir',
      archTitle: 'Üretim Kontrol Listesi',
    },
    donate: {
      title: 'Telegram Yıldızları ile Destekle',
      subtitle: 'Telegram Stars (XTR) ile gönüllü dijital destek',
      paidSuccess: 'Teşekkürler! Yıldız desteğiniz alındı.',
      cancelled: 'Ödeme iptal edildi.',
      outsideTg: 'Telegram dışında açıldı. Ödemek için aşağıdaki bağlantıya dokunun:',
      openInvoice: 'Telegram Faturasını Aç',
      creating: 'Fatura oluşturuluyor...',
      sendStars: 'Gönder',
    },
    smart: {
      buttonLabel: 'Sihirbaz',
      modalTitle: 'Çevrimdışı Akıllı Kurulum',
      modalSubtitle: 'İnternetsiz yerel analiz — uçak modunda bile çalışır.',
      offlineBadge: 'ÇEVRİMDIŞI',
      onlineBadge: 'ÇEVRİMİÇİ',
      envSection: 'Yerel Cihaz Tanılaması',
      envDevice: 'Sistem / Ortam',
      envNetwork: 'İnternet Bağlantısı',
      envBle: 'Web Bluetooth (BLE)',
      envCrypto: 'ECDSA + ECDH + IndexedDB',
      envSw: 'Çevrimdışı PWA Önbelleği',
      netOnline: 'Bağlı',
      netOffline: 'İnternet yok (Store-and-Forward)',
      bleReady: 'Doğrudan tarama hazır',
      bleMissing: 'Kısıtlı (Bluefy / Chrome veya Geçit kullanın)',
      cryptoReady: 'Çevrimdışı hazır',
      swReady: 'Önbellek aktif',
      swNotYet: 'Tarayıcıda açılınca önbelleğe alınır',
      recTitle: 'Önerilen Profil',
      recOffline: 'İnternet yok: Store-and-Forward kuyruğu ve TTL 7 otomatik açılıyor.',
      recIosBle: 'Web Bluetooth olmayan iOS: KV Geçidi aktif; BLE için Düğümler → Tarayıcı bölümünde Bluefy kullanın.',
      recAndroidBle: 'Android: Doğrudan BLE ve çevrimdışı PWA kurulumu için Chrome’da açın.',
      recOnlineTg: 'Telegram’da çevrimiçi: KV Geçidi + TTL 5 en hızlı senkronizasyonu sağlar.',
      autoTuneBtn: 'Otomatik Ayarı Uygula',
      appliedMsg: 'En uygun ayarlar cihazınıza uygulandı.',
      startTourBtn: 'Etkileşimli İpuçlarını Başlat',
      closeBtn: 'Kapat',
      tourStepLabel: 'İpucu',
      tourPrev: 'Geri',
      tourNext: 'İleri',
      tourFinish: 'Bitti',
      tourSkip: 'Geç',
      tourSteps: [
        { target: 'smart', title: 'Çevrimdışı Sihirbaz', body: 'İnternet olmadan ağı ve Bluetooth’u analiz eder, TTL ve Geçit ayarlarını otomatik yapar.' },
        { target: 'lang', title: '8 Dil Desteği', body: 'Anında dil değiştirin; seçiminiz cihazda saklanır.' },
        { target: 'platform', title: 'iOS / Android Profili', body: 'Bluefy (iPhone) veya Chrome PWA (Android) kısayollarını uyarlar.' },
        { target: 'keys', title: 'ECDSA / ECDH Anahtarları', body: 'Kriptografik kimliğiniz yerel olarak IndexedDB’de tutulur.' },
        { target: 'nav', title: '5 İletişim Modu', body: 'Yayın, şifreli DM, GPS SOS, BLE tarayıcı ve paket günlüğü.' },
      ],
    },
  },
};

export function getTranslations(lang: LanguageCode): TranslationDict {
  return TRANSLATIONS[lang] || TRANSLATIONS.ru;
}
