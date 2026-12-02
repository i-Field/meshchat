# meshchat — Hybrid Tactical Mesh Messenger

Гибридный шифрованный mesh-мессенджер в формате **Telegram Mini App** и веб-приложения на базе **Cloudflare Workers + KV** и **Web Crypto API**.

## Возможности

- **Криптография (Web Crypto API):**
  - Подпись всех пакетов алгоритмом **ECDSA P-256** (проверка на узлах и на ретрансляторе).
  - Сквозное шифрование личных сообщений (DM) по схеме **ECDH P-256 + HKDF + AES-GCM-256**.
- **Mesh-топология и Store-and-Forward:**
  - Интерактивный радар на 7 узлов с настройкой радиуса связи и проверкой дублей / TTL.
  - Буферизация пакетов (S&F) при отсутствии связи и автоматическая доставка при появлении соседа.
  - Радиосканер (RSSI / SNR) и диагностика **Web Bluetooth** *(на iOS для прямого BLE требуется браузер Bluefy, т.к. Safari и Telegram WebView отключают Web Bluetooth)*.
- **Экстренный маяк SOS:** передача приоритетных пакетов (`TTL: 7`) с GPS-координатами и уведомлением в Telegram.
- **Облачный шлюз Cloudflare KV + Telegram-бот:**
  - Автоматическая синхронизация публичного эфира между устройствами каждые 8 секунд (`/push`, `/pull`).
  - Двусторонний шлюз с Telegram-ботом и диагностика `/health`.
- **Telegram Stars (`XTR`):**
  - Поддержка проекта звёздами с проверкой подписи `Telegram.WebApp.initData` (HMAC-SHA256), серверным каталогом тарифов (`25 / 50 / 100 / 250 / 500 ★`), проверкой `pre_checkout_query` и сохранением `telegram_payment_charge_id`.

## Структура проекта

- `index.html` — клиентское приложение (Tactical HUD UI, Web Crypto, симулятор, Telegram Mini App SDK).
- `relay-worker.js` — Cloudflare Worker (раздача `index.html`, API `/push`, `/pull`, `/health`, `/setup-webhook`, `/tg-webhook`, `/create-stars-invoice`).
- `wrangler.toml` — конфигурация деплоя в Cloudflare Workers и привязка `MESH_KV`.

## Настройка Cloudflare Secrets

В панели **Cloudflare Workers → Settings → Variables and Secrets** задаются runtime-секреты (в Git не хранятся):

- `TG_BOT_TOKEN` — токен Telegram-бота от `@BotFather`.
- `TG_CHAT_ID` *(опционально)* — ваш Telegram Chat ID для получения SOS-оповещений и ограничения отправки сообщений из бота в эфир.

## Команды Telegram-бота

- `/start` — запуск шлюза и кнопка открытия Mini App.
- `/status` — количество активных пакетов в `MESH_KV`.
- `/paysupport` — поддержка и правила возврата по платежам Telegram Stars.
- `/terms` — условия использования сервиса.
- `/id` — показать ваш Telegram Chat ID.

## Первичная привязка вебхука и меню команд

После деплоя откройте один раз в браузере:

```text
https://meshchat.qx420.workers.dev/setup-webhook
