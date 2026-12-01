# meshchat
Гибридный офлайн/онлайн mesh-мессенджер в одном HTML-файле: Web Crypto (ECDSA + ECDH), store-and-forward, симулятор сети, шлюз в интернет через Cloudflare Worker + KV.
# meshchat

> Гибридный офлайн/онлайн mesh-мессенджер в одном HTML-файле. Вдохновлён Bitchat.

[![Single file](https://img.shields.io/badge/single--file-yes-35d399)](#)
[![Web Crypto](https://img.shields.io/badge/Web%20Crypto-ECDSA%20%2B%20ECDH-4aa8ff)](#)
[![License](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)
[![No build](https://img.shields.io/badge/build-none-lightgrey)](#)

MVP mesh-чата, который работает без сборщиков и бэкенда: один `index.html`,
браузерное шифрование, симулятор mesh-сети и опциональный шлюз в интернет
через Cloudflare Worker + KV.

## Возможности

- 🔐 **Идентичность и E2E.** ECDSA (подпись) + ECDH (шифрование) через Web Crypto,
  ключи хранятся в `localStorage`. DM шифруются AES-GCM.
- 📦 **Единый формат пакета** с `id`, `ttl`, `priority`, `timestamp` и подписью.
- 🔁 **Store-and-Forward.** Офлайн-очередь, повторная доставка, дедупликация по `id`.
- 🕸 **Симулятор сети.** 5–7 виртуальных узлов, радиус связи, движение, онлайн/офлайн.
- 🌐 **Шлюз в интернет.** Узел со статусом Gateway синхронизируется с ретранслятором
  (интерфейс под Cloudflare Worker + KV: `/push` и `/pull`).
- 🆘 **SOS-маяк.** Высокий приоритет, увеличенный TTL, координаты (если разрешены).
- 📊 **Журнал пакетов.** Кто переслал, сколько хопов, какой TTL остался.
- 📱 **Тёмный адаптивный UI.** Оптимизирован под смартфон.

## Скриншоты

| Эфир | Личные | SOS | Узлы |
|------|--------|-----|------|
| ![](screenshots/broadcast.png) | ![](screenshots/dm.png) | ![](screenshots/sos.png) | ![](screenshots/nodes.png) |

## Быстрый старт

Web Crypto работает только в безопасном контексте (`https://` или `http://localhost`).

```bash
git clone https://github.com/<user>/meshchat.git
cd meshchat
python3 -m http.server 8080
# открыть http://localhost:8080
