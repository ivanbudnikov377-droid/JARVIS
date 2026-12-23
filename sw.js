/* ==========================================================================
   JARVIS PWA — Service Worker
   Файл 2/7 (финальная сборка v2.0.0)
   - Кэширует App Shell + все PNG-иконки (включая apple-touch-icon*)
   - Cache-first для статики, network-first для навигации
   - Полный bypass для внешних ИИ-провайдеров и /api/*
   - Офлайн-страница с кнопкой «Повторить»
   - Поддержка SKIP_WAITING и CLEAR_CACHES
   ========================================================================== */

'use strict';

/* --------------------------------------------------------------------------
   1. КОНСТАНТЫ
   -------------------------------------------------------------------------- */

const SW_VERSION = 'jarvis-v2.0.0';
const STATIC_CACHE = `${SW_VERSION}-static`;
const RUNTIME_CACHE = `${SW_VERSION}-runtime`;

/* Всё, что должно работать офлайн с первого запуска */
const APP_SHELL = [
  './',
  './index.html',
  './style.css',
  './manifest.json',

  /* Иконки */
  './icon.svg',
  './icon-maskable.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-32.png',
  './icon-16.png',
  './apple-touch-icon.png',
  './apple-touch-icon-180.png',
  './apple-touch-icon-167.png',
  './apple-touch-icon-152.png',
  './apple-touch-icon-120.png',

  /* JS-модули */
  './audio-engine.js',
  './storage.js',
  './app.js'
];

/* Домены ИИ-провайдеров — кэшировать нельзя */
const BYPASS_HOSTS = [
  'generativelanguage.googleapis.com',
  'api.anthropic.com',
  'api.openai.com',
  'api.deepseek.com',
  'openrouter.ai',
  'llm.api.cloud.yandex.net',
  'gpt.mwsapis.ru'
];

/* Внешние CDN, кэшировать которые полезно (OCR-движок) */
const CACHEABLE_CDNS = [
  'cdn.jsdelivr.net',
  'unpkg.com'
];

/* --------------------------------------------------------------------------
   2. УТИЛИТЫ
   -------------------------------------------------------------------------- */

function isCacheAvailable() {
  try {
    return typeof caches !== 'undefined' && caches !== null;
  } catch (e) { return false; }
}

function shouldBypassCache(request) {
  try {
    const url = new URL(request.url);

    /* Только GET */
    if (request.method !== 'GET') return true;

    /* Только http/https */
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;

    /* API и socket.io — всегда bypass (на будущее, если добавите backend) */
    const path = url.pathname || '';
    if (path === '/api' || path.startsWith('/api/')) return true;
    if (path === '/socket.io' || path.startsWith('/socket.io/')) return true;

    /* Внешние ИИ-провайдеры — bypass */
    for (let i = 0; i < BYPASS_HOSTS.length; i++) {
      const host = BYPASS_HOSTS[i];
      if (url.hostname === host || url.hostname.endsWith('.' + host)) return true;
    }

    /* Ollama на localhost:11434 */
    if ((url.hostname === 'localhost' || url.hostname === '127.0.0.1') &&
        url.port === '11434') return true;

    return false;
  } catch (e) { return true; }
}

function isCacheableCdn(url) {
  try {
    const u = new URL(url);
    for (let i = 0; i < CACHEABLE_CDNS.length; i++) {
      const host = CACHEABLE_CDNS[i];
      if (u.hostname === host || u.hostname.endsWith('.' + host)) return true;
    }
  } catch (_) {}
  return false;
}

function isAIRequest(request) {
  try {
    const url = new URL(request.url);
    for (let i = 0; i < BYPASS_HOSTS.length; i++) {
      const host = BYPASS_HOSTS[i];
      if (url.hostname === host || url.hostname.endsWith('.' + host)) return true;
    }
    if ((url.hostname === 'localhost' || url.hostname === '127.0.0.1') && url.port === '11434') return true;
    return false;
  } catch (e) { return false; }
}

function log() {
  try {
    if (typeof console !== 'undefined' && console.log) {
      console.log.apply(console, ['[SW]'].concat(Array.prototype.slice.call(arguments)));
    }
  } catch (_) {}
}

/* --------------------------------------------------------------------------
   3. INSTALL
   -------------------------------------------------------------------------- */

self.addEventListener('install', (event) => {
  log('install', SW_VERSION);

  if (!isCacheAvailable()) {
    self.skipWaiting();
    return;
  }

  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(STATIC_CACHE);

        /* Кэшируем каждый файл отдельно: если один недоступен — не валим установку */
        const results = await Promise.allSettled(
          APP_SHELL.map(async (url) => {
            try {
              const response = await fetch(url, { cache: 'reload' });
              if (response && response.ok) {
                await cache.put(url, response.clone());
                return { url, ok: true };
              }
              return { url, ok: false, status: response && response.status };
            } catch (err) {
              log('install: skip', url, err && err.message);
              return { url, ok: false, error: err && err.message };
            }
          })
        );

        const failed = results.filter(r => r.status === 'fulfilled' && r.value && r.value.ok === false);
        if (failed.length) {
          log('install: some files skipped', failed.length, 'of', APP_SHELL.length);
        }

        log('install: precache complete');
        await self.skipWaiting();
      } catch (err) {
        log('install: fatal', err && err.message);
        try { await self.skipWaiting(); } catch (_) {}
      }
    })()
  );
});

/* --------------------------------------------------------------------------
   4. ACTIVATE
   -------------------------------------------------------------------------- */

self.addEventListener('activate', (event) => {
  log('activate', SW_VERSION);

  event.waitUntil(
    (async () => {
      try {
        if (isCacheAvailable()) {
          const keys = await caches.keys();
          await Promise.all(
            keys
              .filter((key) => key !== STATIC_CACHE && key !== RUNTIME_CACHE)
              .map((key) => {
                log('activate: delete old cache', key);
                return caches.delete(key);
              })
          );
        }
      } catch (err) {
        log('activate: cleanup error', err && err.message);
      }

      try { await self.clients.claim(); }
      catch (err) { log('activate: claim error', err && err.message); }
    })()
  );
});

/* --------------------------------------------------------------------------
   5. FETCH
   -------------------------------------------------------------------------- */

self.addEventListener('fetch', (event) => {
  const { request } = event;

  /* API, ИИ-провайдеры, не-GET — полностью вне SW */
  if (shouldBypassCache(request)) {
    /* Для ИИ-запросов отдаём JSON-фолбэк при офлайне (на случай если fetch упадёт) */
    if (isAIRequest(request)) {
      event.respondWith(handleAIRequest(request));
    }
    return;
  }

  /* Навигация — network-first с фолбэком на index.html */
  if (request.mode === 'navigate') {
    event.respondWith(handleNavigate(request));
    return;
  }

  /* Статика — cache-first + stale-while-revalidate */
  event.respondWith(handleStatic(request));
});

/* --------------------------------------------------------------------------
   6. ОБРАБОТЧИКИ
   -------------------------------------------------------------------------- */

/**
 * ИИ-запросы: только сеть. Если сети нет — возвращаем JSON с ошибкой,
 * чтобы app.js корректно переключился на офлайн-парсер.
 */
async function handleAIRequest(request) {
  try {
    return await fetch(request);
  } catch (err) {
    log('AI request offline:', request.url);
    return new Response(
      JSON.stringify({
        error: 'offline',
        message: 'Нет сети. Используется локальный офлайн-парсер.'
      }),
      {
        status: 503,
        statusText: 'Service Unavailable',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'X-Jarvis-Offline': '1'
        }
      }
    );
  }
}

/**
 * Навигация (открытие страницы / PWA): network-first.
 */
async function handleNavigate(request) {
  try {
    const fresh = await fetch(request);

    if (isCacheAvailable() && fresh && fresh.ok) {
      try {
        const cache = await caches.open(STATIC_CACHE);
        /* Кэшируем как ./index.html, сохраняя query (action=...) не ломая ключ */
        await cache.put('./index.html', fresh.clone());
      } catch (_) {}
    }
    return fresh;
  } catch (err) {
    log('navigate: network failed, trying cache', err && err.message);

    if (isCacheAvailable()) {
      try {
        const cache = await caches.open(STATIC_CACHE);
        const cached = await cache.match('./index.html');
        if (cached) return cached;
        const rootCached = await cache.match('./');
        if (rootCached) return rootCached;
      } catch (_) {}
    }

    return offlinePage();
  }
}

/**
 * Статика: cache-first с фоновым обновлением.
 */
async function handleStatic(request) {
  const url = request.url;

  /* Статический кэш */
  if (isCacheAvailable()) {
    try {
      const cache = await caches.open(STATIC_CACHE);
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) {
        refreshInBackground(request, cache);
        return cached;
      }
    } catch (_) {}
  }

  /* Сеть */
  try {
    const fresh = await fetch(request);

    if (isCacheAvailable() && fresh && fresh.ok) {
      try {
        /* Кэшируем в runtime-кэш: любые ответы (в т.ч. с CDN) */
        const cache = await caches.open(isCacheableCdn(url) ? RUNTIME_CACHE : STATIC_CACHE);
        await cache.put(request, fresh.clone());
      } catch (_) {}
    }
    return fresh;
  } catch (err) {
    log('static: network failed', url, err && err.message);

    /* Runtime-кэш */
    if (isCacheAvailable()) {
      try {
        const runtime = await caches.open(RUNTIME_CACHE);
        const cached = await runtime.match(request, { ignoreSearch: true });
        if (cached) return cached;
      } catch (_) {}

      /* Статический кэш с ignoreSearch */
      try {
        const stat = await caches.open(STATIC_CACHE);
        const cached = await stat.match(request, { ignoreSearch: true });
        if (cached) return cached;
      } catch (_) {}
    }

    return new Response('', { status: 504, statusText: 'Offline' });
  }
}

function refreshInBackground(request, cache) {
  try {
    fetch(request)
      .then((response) => {
        if (response && response.ok) {
          cache.put(request, response.clone()).catch(() => {});
        }
      })
      .catch(() => {});
  } catch (_) {}
}

/**
 * Офлайн-страница с кнопкой «Повторить».
 */
function offlinePage() {
  const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#050809">
<title>Jarvis — офлайн</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0; padding: 24px;
    background: #050809; color: #8cff00;
    font-family: "SF Mono", Consolas, monospace;
    display: flex; align-items: center; justify-content: center;
    min-height: 100vh; text-align: center;
  }
  .wrap { max-width: 420px; }
  h1 {
    font-size: 18px; letter-spacing: 2px;
    color: #8cff00; margin: 0 0 12px;
    text-shadow: 0 0 12px rgba(140,255,0,0.5);
  }
  p {
    color: #9bb39a; line-height: 1.5;
    font-size: 13px; margin: 0 0 20px;
  }
  button {
    padding: 12px 24px;
    background: rgba(140,255,0,0.12);
    color: #8cff00;
    border: 1px solid #8cff00;
    border-radius: 10px;
    font-family: inherit;
    font-size: 12px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    cursor: pointer;
    transition: box-shadow 0.15s;
  }
  button:hover { box-shadow: 0 0 20px rgba(140,255,0,0.5); }
  button:active { transform: scale(0.97); }
  .icon {
    width: 64px; height: 64px;
    margin: 0 auto 16px;
    border-radius: 50%;
    border: 2px solid #8cff00;
    display: flex; align-items: center; justify-content: center;
    font-size: 28px;
    box-shadow: 0 0 24px rgba(140,255,0,0.35);
  }
</style>
</head>
<body>
  <div class="wrap">
    <div class="icon">⚡</div>
    <h1>JARVIS OFFLINE</h1>
    <p>Нет подключения к интернету. Приложение работает в офлайн-режиме, но эта страница не была загружена из кэша.</p>
    <button onclick="window.location.reload()">Повторить</button>
  </div>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' }
  });
}

/* --------------------------------------------------------------------------
   7. MESSAGE
   -------------------------------------------------------------------------- */

self.addEventListener('message', (event) => {
  const data = event.data || {};

  if (data.type === 'SKIP_WAITING') {
    log('message: SKIP_WAITING');
    self.skipWaiting();
    return;
  }

  if (data.type === 'CLEAR_CACHES') {
    log('message: CLEAR_CACHES');
    event.waitUntil(
      (async () => {
        try {
          if (isCacheAvailable()) {
            const keys = await caches.keys();
            await Promise.all(keys.map(k => caches.delete(k)));
          }
          if (event.ports && event.ports[0]) {
            event.ports[0].postMessage({ ok: true });
          }
        } catch (err) {
          if (event.ports && event.ports[0]) {
            event.ports[0].postMessage({ ok: false, error: String(err) });
          }
        }
      })()
    );
    return;
  }

  if (data.type === 'PING') {
    if (event.ports && event.ports[0]) {
      event.ports[0].postMessage({ ok: true, version: SW_VERSION });
    }
    return;
  }

  if (data.type === 'GET_VERSION') {
    if (event.ports && event.ports[0]) {
      event.ports[0].postMessage({ version: SW_VERSION });
    }
    return;
  }
});

/* --------------------------------------------------------------------------
   8. ЗАЩИТА ОТ ОШИБОК
   -------------------------------------------------------------------------- */

self.addEventListener('error', (event) => {
  log('global error', event && event.message);
});

self.addEventListener('unhandledrejection', (event) => {
  log('unhandled rejection', event && event.reason);
});

log('loaded', SW_VERSION);
