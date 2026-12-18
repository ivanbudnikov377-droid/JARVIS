/* ==========================================================================
   JARVIS PWA — Service Worker
   Файл 2/7 (обновлён: BYPASS_HOSTS под 8 ИИ-провайдеров)
   Назначение:
     - Офлайн-кэширование всех ресурсов приложения (App Shell).
     - Стратегия: cache-first для статики, network-first для навигации.
     - Запросы к ИИ-провайдерам (Gemini, Claude, OpenAI, DeepSeek,
       OpenRouter, Яндекс, MWS Cloud, Ollama) НЕ кэшируются;
       при отсутствии сети возвращается корректный JSON-фолбэк,
       чтобы приложение не падало и переходило на офлайн-парсер.
     - Безопасная работа при запуске через file:// (SW не регистрируется,
       но код не бросает исключений).
     - Автоочистка устаревших кэшей при обновлении версии.
   ========================================================================== */

'use strict';

/* --------------------------------------------------------------------------
   1. КОНСТАНТЫ
   -------------------------------------------------------------------------- */

const SW_VERSION = 'jarvis-v1.1.0';
const STATIC_CACHE = `${SW_VERSION}-static`;
const RUNTIME_CACHE = `${SW_VERSION}-runtime`;

/* Список файлов App Shell — кэшируются при установке. */
const APP_SHELL = [
  './',
  './index.html',
  './style.css',
  './audio-engine.js',
  './storage.js',
  './app.js',
  './manifest.json',
  './icon.svg',
  './icon-maskable.svg'
];

/* Домены ИИ-провайдеров — запросы к ним НЕ кэшируем. */
const BYPASS_HOSTS = [
  'generativelanguage.googleapis.com',   // Google Gemini
  'api.anthropic.com',                   // Anthropic Claude
  'api.openai.com',                      // OpenAI GPT
  'api.deepseek.com',                    // DeepSeek
  'openrouter.ai',                       // OpenRouter
  'llm.api.cloud.yandex.net',            // Яндекс (Yandex AI Studio)
  'gpt.mwsapis.ru'                       // MWS Cloud (GPT Model Hub)
];

/* --------------------------------------------------------------------------
   2. УТИЛИТЫ
   -------------------------------------------------------------------------- */

/**
 * Проверка, доступен ли Cache API в текущем контексте.
 * На file:// обычно недоступен — тихо выходим.
 */
function isCacheAvailable() {
  try {
    return typeof caches !== 'undefined' && caches !== null;
  } catch (e) {
    return false;
  }
}

/**
 * Проверка, нужно ли обойти кэш для данного запроса.
 * @param {Request} request
 * @returns {boolean}
 */
function shouldBypassCache(request) {
  try {
    const url = new URL(request.url);

    /* Только GET-запросы кэшируем. */
    if (request.method !== 'GET') return true;

    /* Схемы, отличные от http/https. */
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;

    /* Внешние ИИ-API — не кэшируем. */
    for (let i = 0; i < BYPASS_HOSTS.length; i++) {
      const host = BYPASS_HOSTS[i];
      if (url.hostname === host || url.hostname.endsWith('.' + host)) {
        return true;
      }
    }

    /* Ollama на localhost / 127.0.0.1 :11434 — не кэшируем. */
    if ((url.hostname === 'localhost' || url.hostname === '127.0.0.1') &&
        url.port === '11434') {
      return true;
    }

    return false;
  } catch (e) {
    return true;
  }
}

/**
 * Проверка, является ли запрос обращением к ИИ-провайдеру.
 * Используется для отдельной ветки обработки (без кэша + JSON-фолбэк).
 * @param {Request} request
 * @returns {boolean}
 */
function isAIRequest(request) {
  try {
    const url = new URL(request.url);
    for (let i = 0; i < BYPASS_HOSTS.length; i++) {
      const host = BYPASS_HOSTS[i];
      if (url.hostname === host || url.hostname.endsWith('.' + host)) {
        return true;
      }
    }
    if ((url.hostname === 'localhost' || url.hostname === '127.0.0.1') &&
        url.port === '11434') {
      return true;
    }
    return false;
  } catch (e) {
    return false;
  }
}

/**
 * Безопасное логирование.
 */
function log() {
  try {
    if (typeof console !== 'undefined' && console.log) {
      console.log.apply(console, ['[SW]'].concat(Array.prototype.slice.call(arguments)));
    }
  } catch (_) {}
}

/* --------------------------------------------------------------------------
   3. УСТАНОВКА — предкэширование App Shell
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

        /* Кэшируем каждый файл по отдельности с per-file fallback:
           если один файл отсутствует — установка не падает. */
        await Promise.all(
          APP_SHELL.map(async (url) => {
            try {
              const response = await fetch(url, { cache: 'reload' });
              if (response && response.ok) {
                await cache.put(url, response.clone());
              }
            } catch (err) {
              log('install: skip', url, err && err.message);
            }
          })
        );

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
   4. АКТИВАЦИЯ — очистка старых кэшей + захват клиентов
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

      try {
        await self.clients.claim();
      } catch (err) {
        log('activate: claim error', err && err.message);
      }
    })()
  );
});

/* --------------------------------------------------------------------------
   5. FETCH — стратегии кэширования
   -------------------------------------------------------------------------- */

self.addEventListener('fetch', (event) => {
  const { request } = event;

  /* Ветка 1: запросы к ИИ-провайдерам — network-only + JSON-фолбэк. */
  if (isAIRequest(request)) {
    event.respondWith(handleAIRequest(request));
    return;
  }

  /* Ветка 2: прочие запросы, которые не должны кэшироваться. */
  if (shouldBypassCache(request)) {
    return;
  }

  /* Ветка 3: навигация — network-first с фолбэком на index.html. */
  if (request.mode === 'navigate') {
    event.respondWith(handleNavigate(request));
    return;
  }

  /* Ветка 4: статика — cache-first + stale-while-revalidate. */
  event.respondWith(handleStatic(request));
});

/**
 * Запрос к ИИ-провайдеру: network-only, без кэша.
 * При отсутствии сети или ошибке возвращаем JSON с кодом, чтобы
 * app.js корректно переключился на офлайн-парсер.
 * @param {Request} request
 * @returns {Promise<Response>}
 */
async function handleAIRequest(request) {
  try {
    const response = await fetch(request);
    return response;
  } catch (err) {
    log('AI request offline:', request.url);

    return new Response(
      JSON.stringify({
        error: 'offline',
        message: 'Нет сети. Используется локальный офлайн-парсер.',
        provider: 'unknown'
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
 * Навигационный запрос: пробуем сеть, при ошибке — кэшированный index.html.
 * @param {Request} request
 * @returns {Promise<Response>}
 */
async function handleNavigate(request) {
  try {
    const fresh = await fetch(request);

    if (isCacheAvailable() && fresh && fresh.ok) {
      try {
        const cache = await caches.open(STATIC_CACHE);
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

    return new Response(
      '<!doctype html><html lang="ru"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>Jarvis — офлайн</title>' +
      '<style>body{margin:0;background:#050809;color:#8cff00;' +
      'font-family:system-ui,sans-serif;display:flex;align-items:center;' +
      'justify-content:center;min-height:100vh;text-align:center;padding:24px}' +
      'h1{font-size:20px;letter-spacing:2px}</style></head><body>' +
      '<div><h1>JARVIS OFFLINE</h1>' +
      '<p>Приложение не загружено из кэша. Откройте его онлайн один раз, ' +
      'чтобы завершить установку.</p></div></body></html>',
      {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' }
      }
    );
  }
}

/**
 * Статические ресурсы: cache-first, затем сеть с записью в кэш.
 * @param {Request} request
 * @returns {Promise<Response>}
 */
async function handleStatic(request) {
  const url = request.url;

  /* 1. Статический кэш. */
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

  /* 2. Сеть. */
  try {
    const fresh = await fetch(request);

    if (isCacheAvailable() && fresh && fresh.ok) {
      try {
        const cache = await caches.open(RUNTIME_CACHE);
        await cache.put(request, fresh.clone());
      } catch (_) {}
    }
    return fresh;
  } catch (err) {
    log('static: network failed', url, err && err.message);

    /* 3. Runtime-кэш. */
    if (isCacheAvailable()) {
      try {
        const runtime = await caches.open(RUNTIME_CACHE);
        const cached = await runtime.match(request, { ignoreSearch: true });
        if (cached) return cached;
      } catch (_) {}

      try {
        const stat = await caches.open(STATIC_CACHE);
        const cached = await stat.match(request, { ignoreSearch: true });
        if (cached) return cached;
      } catch (_) {}
    }

    return new Response('', {
      status: 504,
      statusText: 'Offline'
    });
  }
}

/**
 * Фоновое обновление закэшированного ресурса (stale-while-revalidate).
 */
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

/* --------------------------------------------------------------------------
   6. MESSAGE — управление из приложения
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
            await Promise.all(keys.map((k) => caches.delete(k)));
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
  }
});

/* --------------------------------------------------------------------------
   7. ЗАЩИТА ОТ ОШИБОК
   -------------------------------------------------------------------------- */

self.addEventListener('error', (event) => {
  log('global error', event && event.message);
});

self.addEventListener('unhandledrejection', (event) => {
  log('unhandled rejection', event && event.reason);
});

log('loaded', SW_VERSION);
