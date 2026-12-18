/* ==========================================================================
   JARVIS PWA — storage.js
   Файл 6/7 (обновлён: добавлены Яндекс AI Studio и MWS Cloud)
   Назначение:
     - Слой работы с данными: IndexedDB с автоматическим фолбэком
       на localStorage (и на in-memory как последний шанс).
     - Унифицированный CRUD для коллекций: projects, tasks, meetings,
       wiki, ideas, tags, logs.
     - Настройки (единый документ) с мультипровайдерной схемой
       {activeProvider, providers: {id: {apiKey, model, [folderId], [projectId]}, ...}}.
     - Автоматическая миграция старой схемы {apiKey, model} → новая.
     - Стартовый набор демо-данных (идемпотентно).
     - Алгоритм обезличивания персональных данных (anonymizeText).
     - Экспорт/импорт полного JSON-бэкапа.
   Публичный API: window.JarvisStorage
   ========================================================================== */

'use strict';

(function (global) {
  /* ------------------------------------------------------------------------
     1. КОНСТАНТЫ
     ------------------------------------------------------------------------ */

  const DB_NAME = 'jarvis_db';
  const DB_VERSION = 1;

  const COLLECTIONS = [
    'projects',
    'tasks',
    'meetings',
    'wiki',
    'ideas',
    'tags',
    'logs'
  ];

  const SETTINGS_STORE = 'settings';
  const SETTINGS_KEY = 'app';
  const META_STORE = 'meta';

  const LS_PREFIX = 'jarvis_ls_';
  const LS_SETTINGS_KEY = 'jarvis_ls_settings';
  const LS_META_KEY = 'jarvis_ls_meta';

  const MAX_LOGS = 300;

  const DEFAULT_SETTINGS = {
    activeProvider: 'deepseek',
    providers: {
      deepseek:   { apiKey: '', model: 'deepseek-chat' },
      gemini:     { apiKey: '', model: 'gemini-2.5-flash' },
      claude:     { apiKey: '', model: 'claude-sonnet-4-5' },
      openai:     { apiKey: '', model: 'gpt-4o-mini' },
      openrouter: { apiKey: '', model: 'anthropic/claude-sonnet-4' },
      ollama:     { apiKey: '', model: 'llama3.2' },
      yandex:     { apiKey: '', model: 'yandexgpt-5-pro/latest', folderId: '' },
      mws:        { apiKey: '', model: 'qwen3.6-35b-a3b', projectId: '' }
    },
    systemPrompt:
      'Ты — Jarvis, тактический ИИ-ассистент. Отвечай кратко, по делу, ' +
      'структурируй ответы списками. Помогай пользователю управлять проектами, ' +
      'задачами и встречами. Предлагай конкретные пошаговые решения. ' +
      'Если задача неясна — задай один уточняющий вопрос.',
    voiceURI: '',
    anonymize: true,
    powerSave: false,
    voiceEnabled: true
  };

  /* ------------------------------------------------------------------------
     2. ВНУТРЕННЕЕ СОСТОЯНИЕ
     ------------------------------------------------------------------------ */

  let db = null;
  let usingFallback = false;   // true → localStorage
  let usingMemory = false;     // true → in-memory (крайний случай)
  let initialized = false;
  let initPromise = null;

  const mem = {
    collections: {},
    settings: null,
    meta: {}
  };

  /* ------------------------------------------------------------------------
     3. УТИЛИТЫ
     ------------------------------------------------------------------------ */

  function log(...args) {
    if (typeof console !== 'undefined' && console.log) {
      console.log('[JarvisStorage]', ...args);
    }
  }

  function genId() {
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function nowISO() {
    return new Date().toISOString();
  }

  function now() {
    return Date.now();
  }

  /* ------------------------------------------------------------------------
     4. INDEXEDDB — НИЗКОУРОВНЕВЫЕ ОПЕРАЦИИ
     ------------------------------------------------------------------------ */

  function openIDB() {
    return new Promise((resolve) => {
      try {
        if (typeof indexedDB === 'undefined') {
          resolve(false);
          return;
        }

        const req = indexedDB.open(DB_NAME, DB_VERSION);

        req.onupgradeneeded = (event) => {
          const d = event.target.result;

          COLLECTIONS.forEach((name) => {
            if (!d.objectStoreNames.contains(name)) {
              const store = d.createObjectStore(name, { keyPath: 'id' });
              if (name === 'tasks') {
                store.createIndex('projectId', 'projectId', { unique: false });
              }
              if (name === 'logs') {
                store.createIndex('time', 'time', { unique: false });
              }
            }
          });

          if (!d.objectStoreNames.contains(SETTINGS_STORE)) {
            d.createObjectStore(SETTINGS_STORE, { keyPath: 'key' });
          }
          if (!d.objectStoreNames.contains(META_STORE)) {
            d.createObjectStore(META_STORE, { keyPath: 'key' });
          }
        };

        req.onsuccess = () => {
          db = req.result;
          resolve(true);
        };
        req.onerror = () => {
          log('openIDB error', req.error);
          resolve(false);
        };
        req.onblocked = () => {
          log('openIDB blocked');
          resolve(false);
        };
      } catch (e) {
        log('openIDB throw', e);
        resolve(false);
      }
    });
  }

  function idbGetAll(storeName) {
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      } catch (e) {
        reject(e);
      }
    });
  }

  function idbGet(storeName, key) {
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      } catch (e) {
        reject(e);
      }
    });
  }

  function idbPut(storeName, item) {
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        store.put(item);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      } catch (e) {
        reject(e);
      }
    });
  }

  function idbRemove(storeName, id) {
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        store.delete(id);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      } catch (e) {
        reject(e);
      }
    });
  }

  function idbClear(storeName) {
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        store.clear();
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      } catch (e) {
        reject(e);
      }
    });
  }

  /* ------------------------------------------------------------------------
     5. LOCALSTORAGE — ФОЛБЭК
     ------------------------------------------------------------------------ */

  function lsAvailable() {
    try {
      if (typeof localStorage === 'undefined') return false;
      const testKey = '__jarvis_test__';
      localStorage.setItem(testKey, '1');
      localStorage.removeItem(testKey);
      return true;
    } catch (e) {
      return false;
    }
  }

  function lsKey(storeName) {
    return LS_PREFIX + storeName;
  }

  function lsGetAll(storeName) {
    try {
      const raw = localStorage.getItem(lsKey(storeName));
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function lsPut(storeName, item) {
    try {
      const all = lsGetAll(storeName);
      const idx = all.findIndex((x) => x && x.id === item.id);
      if (idx >= 0) all[idx] = item;
      else all.push(item);
      localStorage.setItem(lsKey(storeName), JSON.stringify(all));
      return true;
    } catch (e) {
      log('lsPut error', e);
      return false;
    }
  }

  function lsRemove(storeName, id) {
    try {
      const all = lsGetAll(storeName).filter((x) => x && x.id !== id);
      localStorage.setItem(lsKey(storeName), JSON.stringify(all));
      return true;
    } catch (e) {
      return false;
    }
  }

  function lsClear(storeName) {
    try {
      localStorage.removeItem(lsKey(storeName));
      return true;
    } catch (e) {
      return false;
    }
  }

  function lsGetSettings() {
    try {
      const raw = localStorage.getItem(LS_SETTINGS_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function lsSaveSettings(obj) {
    try {
      localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(obj));
      return true;
    } catch (e) {
      return false;
    }
  }

  function lsGetMeta() {
    try {
      const raw = localStorage.getItem(LS_META_KEY);
      if (!raw) return {};
      return JSON.parse(raw) || {};
    } catch (e) {
      return {};
    }
  }

  function lsSaveMeta(obj) {
    try {
      localStorage.setItem(LS_META_KEY, JSON.stringify(obj));
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ------------------------------------------------------------------------
     6. IN-MEMORY — ПОСЛЕДНИЙ ШАНС
     ------------------------------------------------------------------------ */

  function memGetAll(storeName) {
    return mem.collections[storeName] || [];
  }

  function memPut(storeName, item) {
    const all = memGetAll(storeName);
    const idx = all.findIndex((x) => x && x.id === item.id);
    if (idx >= 0) all[idx] = item;
    else all.push(item);
    mem.collections[storeName] = all;
    return true;
  }

  function memRemove(storeName, id) {
    mem.collections[storeName] = memGetAll(storeName).filter(
      (x) => x && x.id !== id
    );
    return true;
  }

  function memClear(storeName) {
    mem.collections[storeName] = [];
    return true;
  }

  /* ------------------------------------------------------------------------
     7. УНИФИЦИРОВАННЫЙ CRUD (IDB / LS / MEMORY)
     ------------------------------------------------------------------------ */

  async function getAll(storeName) {
    if (!COLLECTIONS.includes(storeName) && storeName !== 'logs') {
      if (storeName !== 'logs') {
        return [];
      }
    }

    if (db && !usingFallback && !usingMemory) {
      try {
        return await idbGetAll(storeName);
      } catch (e) {
        log('getAll idb error', storeName, e);
      }
    }
    if (usingFallback && lsAvailable()) {
      return lsGetAll(storeName);
    }
    return memGetAll(storeName);
  }

  async function get(storeName, id) {
    if (db && !usingFallback && !usingMemory) {
      try {
        return await idbGet(storeName, id);
      } catch (e) {
        log('get idb error', e);
      }
    }
    if (usingFallback && lsAvailable()) {
      const all = lsGetAll(storeName);
      return all.find((x) => x && x.id === id) || null;
    }
    const all = memGetAll(storeName);
    return all.find((x) => x && x.id === id) || null;
  }

  async function put(storeName, item) {
    if (!item || typeof item !== 'object') return false;
    if (!item.id) item.id = genId();

    if (db && !usingFallback && !usingMemory) {
      try {
        return await idbPut(storeName, item);
      } catch (e) {
        log('put idb error', e);
      }
    }
    if (usingFallback && lsAvailable()) {
      return lsPut(storeName, item);
    }
    return memPut(storeName, item);
  }

  async function remove(storeName, id) {
    if (db && !usingFallback && !usingMemory) {
      try {
        return await idbRemove(storeName, id);
      } catch (e) {
        log('remove idb error', e);
      }
    }
    if (usingFallback && lsAvailable()) {
      return lsRemove(storeName, id);
    }
    return memRemove(storeName, id);
  }

  async function clear(storeName) {
    if (db && !usingFallback && !usingMemory) {
      try {
        return await idbClear(storeName);
      } catch (e) {
        log('clear idb error', e);
      }
    }
    if (usingFallback && lsAvailable()) {
      return lsClear(storeName);
    }
    return memClear(storeName);
  }

  /* ------------------------------------------------------------------------
     8. НАСТРОЙКИ (мультипровайдерная схема + миграция)
     ------------------------------------------------------------------------ */

  async function getSettings() {
    let stored = null;

    if (db && !usingFallback && !usingMemory) {
      try {
        const item = await idbGet(SETTINGS_STORE, SETTINGS_KEY);
        if (item && item.value) stored = item.value;
      } catch (e) {
        log('getSettings idb error', e);
      }
    } else if (usingFallback && lsAvailable()) {
      stored = lsGetSettings();
    } else {
      stored = mem.settings;
    }

    const merged = Object.assign({}, DEFAULT_SETTINGS, stored || {});

    /* Глубокое слияние providers: дефолты + сохранённые */
    merged.providers = Object.assign({}, DEFAULT_SETTINGS.providers);
    if (stored && stored.providers && typeof stored.providers === 'object') {
      Object.keys(stored.providers).forEach((id) => {
        const base = DEFAULT_SETTINGS.providers[id] || { apiKey: '', model: '' };
        const saved = stored.providers[id] || {};
        merged.providers[id] = Object.assign({}, base, saved);
      });
    }

    /* Миграция старой схемы {apiKey, model} → {activeProvider, providers} */
    if (stored && stored.apiKey && !stored.providers) {
      const oldModel = stored.model || '';
      let oldProvider = 'deepseek';
      if (/^gemini/i.test(oldModel)) oldProvider = 'gemini';
      else if (/^claude/i.test(oldModel)) oldProvider = 'claude';
      else if (/^gpt/i.test(oldModel)) oldProvider = 'openai';
      else if (/yandexgpt/i.test(oldModel)) oldProvider = 'yandex';

      merged.activeProvider = oldProvider;
      if (!DEFAULT_SETTINGS.providers[oldProvider]) {
        merged.providers[oldProvider] = { apiKey: '', model: '' };
      }
      merged.providers[oldProvider] = Object.assign(
        {},
        merged.providers[oldProvider] || {},
        {
          apiKey: stored.apiKey,
          model: oldModel || DEFAULT_SETTINGS.providers[oldProvider].model
        }
      );
      delete merged.apiKey;
      delete merged.model;
      log('Настройки мигрированы: провайдер', oldProvider);
    }

    return merged;
  }

  async function saveSettings(obj) {
    const current = await getSettings();
    const incoming = obj || {};

    const merged = Object.assign({}, current, incoming);

    /* Глубокое слияние providers, чтобы не затереть ключи других провайдеров */
    merged.providers = Object.assign({}, current.providers || {});
    if (incoming.providers && typeof incoming.providers === 'object') {
      Object.keys(incoming.providers).forEach((id) => {
        const base = merged.providers[id] || { apiKey: '', model: '' };
        merged.providers[id] = Object.assign({}, base, incoming.providers[id] || {});
      });
    }

    if (db && !usingFallback && !usingMemory) {
      try {
        await idbPut(SETTINGS_STORE, { key: SETTINGS_KEY, value: merged });
        return merged;
      } catch (e) {
        log('saveSettings idb error', e);
      }
    }
    if (usingFallback && lsAvailable()) {
      lsSaveSettings(merged);
      return merged;
    }
    mem.settings = merged;
    return merged;
  }

  /* ------------------------------------------------------------------------
     9. МЕТА-ФЛАГИ
     ------------------------------------------------------------------------ */

  async function getMeta(key) {
    if (db && !usingFallback && !usingMemory) {
      try {
        const item = await idbGet(META_STORE, key);
        return item ? item.value : null;
      } catch (e) {
        log('getMeta idb error', e);
      }
    }
    if (usingFallback && lsAvailable()) {
      const all = lsGetMeta();
      return Object.prototype.hasOwnProperty.call(all, key) ? all[key] : null;
    }
    return Object.prototype.hasOwnProperty.call(mem.meta, key)
      ? mem.meta[key]
      : null;
  }

  async function setMeta(key, value) {
    if (db && !usingFallback && !usingMemory) {
      try {
        await idbPut(META_STORE, { key: key, value: value });
        return true;
      } catch (e) {
        log('setMeta idb error', e);
      }
    }
    if (usingFallback && lsAvailable()) {
      const all = lsGetMeta();
      all[key] = value;
      return lsSaveMeta(all);
    }
    mem.meta[key] = value;
    return true;
  }

  /* ------------------------------------------------------------------------
     10. ЛОГИ
     ------------------------------------------------------------------------ */

  async function addLog(level, message) {
    const entry = {
      id: genId(),
      time: Date.now(),
      level: String(level || 'info').toLowerCase(),
      message: String(message || '')
    };

    try {
      await put('logs', entry);

      const all = await getAll('logs');
      if (all.length > MAX_LOGS) {
        all.sort((a, b) => (a.time || 0) - (b.time || 0));
        const excess = all.slice(0, all.length - MAX_LOGS);
        for (const item of excess) {
          await remove('logs', item.id);
        }
      }
    } catch (e) {
      log('addLog error', e);
    }

    return entry;
  }

  async function getLogs(limit) {
    try {
      const all = await getAll('logs');
      all.sort((a, b) => (b.time || 0) - (a.time || 0));
      if (limit && limit > 0) return all.slice(0, limit);
      return all;
    } catch (e) {
      return [];
    }
  }

  /* ------------------------------------------------------------------------
     11. ОБЕЗЛИЧИВАНИЕ ПЕРСОНАЛЬНЫХ ДАННЫХ
     ------------------------------------------------------------------------ */

  /**
   * Маскирует в тексте:
   *   - email-адреса;
   *   - номера банковских карт (16 цифр, в т.ч. сгруппированных);
   *   - паспорт (4+6 цифр);
   *   - ИНН (10 или 12 цифр отдельным числом);
   *   - телефоны (российские: +7 / 8 / 7 + 10 цифр).
   *
   * @param {string} text
   * @returns {string}
   */
  function anonymizeText(text) {
    if (text === null || text === undefined) return '';
    let out = String(text);
    if (!out) return out;

    try {
      /* 1. Email */
      out = out.replace(
        /[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g,
        '[EMAIL]'
      );

      /* 2. Банковские карты: 16 цифр, возможно сгруппированных по 4 */
      out = out.replace(
        /\b(?:\d{4}[\s\-]?){3}\d{4}\b/g,
        '[CARD]'
      );

      /* 3. Паспорт: 4 цифры + 6 цифр (возможно с пробелом) */
      out = out.replace(
        /\b\d{4}[\s\-]?\d{6}\b/g,
        '[PASSPORT]'
      );

      /* 4. ИНН 12 цифр отдельным числом */
      out = out.replace(/\b\d{12}\b/g, '[INN]');

      /* 5. Телефоны (российские форматы) */
      out = out.replace(
        /(?:\+7|8|7)[\s\-\(\)]*\d{3}[\s\-\(\)]*\d{3}[\s\-]*\d{2}[\s\-]*\d{2}/g,
        '[PHONE]'
      );

      /* 6. ИНН 10 цифр отдельным числом */
      out = out.replace(/\b\d{10}\b/g, '[INN]');

      return out;
    } catch (e) {
      log('anonymizeText error', e);
      return out;
    }
  }

  /* ------------------------------------------------------------------------
     12. БЭКАП
     ------------------------------------------------------------------------ */

  async function exportBackup() {
    const backup = {
      format: 'jarvis-backup',
      version: 2,
      exportedAt: nowISO(),
      settings: await getSettings(),
      data: {}
    };

    for (const name of COLLECTIONS) {
      backup.data[name] = await getAll(name);
    }

    backup.meta = {};
    backup.meta.seeded = await getMeta('seeded');

    return JSON.stringify(backup, null, 2);
  }

  async function importBackup(jsonString) {
    let parsed;
    try {
      parsed = JSON.parse(jsonString);
    } catch (e) {
      return { ok: false, error: 'invalid-json' };
    }

    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'invalid-format' };
    }

    if (parsed.format !== 'jarvis-backup') {
      return { ok: false, error: 'wrong-format' };
    }

    const data = parsed.data || {};

    for (const name of COLLECTIONS) {
      await clear(name);
    }

    for (const name of COLLECTIONS) {
      const items = Array.isArray(data[name]) ? data[name] : [];
      for (const item of items) {
        if (item && typeof item === 'object') {
          await put(name, item);
        }
      }
    }

    if (parsed.settings && typeof parsed.settings === 'object') {
      await saveSettings(parsed.settings);
    }

    if (parsed.meta && typeof parsed.meta === 'object') {
      if (Object.prototype.hasOwnProperty.call(parsed.meta, 'seeded')) {
        await setMeta('seeded', parsed.meta.seeded);
      }
    }

    return { ok: true };
  }

  /* ------------------------------------------------------------------------
     13. ДЕМО-ДАННЫЕ
     ------------------------------------------------------------------------ */

  async function seedDemoData() {
    const already = await getMeta('seeded');
    if (already) return false;

    const nowMs = Date.now();
    const hour = 3600 * 1000;
    const day = 24 * hour;

    const iso = (ms) => new Date(ms).toISOString();

    const projects = [
      {
        id: 'p-launch-x',
        name: 'Запуск продукта X',
        dept: 'Маркетинг',
        description: 'Полный цикл запуска нового продукта на рынок.',
        createdAt: nowISO(),
        updatedAt: nowISO()
      },
      {
        id: 'p-crm-migration',
        name: 'Миграция на новую CRM',
        dept: 'Разработка',
        description: 'Перенос данных клиентов и обучение команды продаж.',
        createdAt: nowISO(),
        updatedAt: nowISO()
      },
      {
        id: 'p-logistics',
        name: 'Оптимизация логистики',
        dept: 'Операции',
        description: 'Сокращение издержек на доставку и склад.',
        createdAt: nowISO(),
        updatedAt: nowISO()
      }
    ];

    const tasks = [
      {
        id: 't-presentation',
        projectId: 'p-launch-x',
        title: 'Подготовить презентацию для инвесторов',
        done: false,
        priority: 'high',
        deadline: iso(nowMs + 3 * day),
        createdAt: nowISO(),
        updatedAt: nowISO(),
        tip: [
          'Собери ключевые метрики продукта (TAM/SAM/SOM, unit-экономика).',
          'Сделай 10–12 слайдов: проблема → решение → рынок → продукт → команда → финмодель → ask.',
          'Проверь цифры с финдиректором за 2 дня до показа.',
          'Отрепетируй выступление: не больше 10 минут.'
        ]
      },
      {
        id: 't-budget',
        projectId: 'p-launch-x',
        title: 'Согласовать бюджет с финдиректором',
        done: false,
        priority: 'high',
        deadline: iso(nowMs + 1 * day),
        createdAt: nowISO(),
        updatedAt: nowISO(),
        tip: [
          'Подготовь одностраничник с разбивкой: маркетинг, разработка, операционка.',
          'Покажи 3 сценария: минимальный, базовый, агрессивный.',
          'Заранее выясни, какие статьи могут вызвать вопросы.'
        ]
      },
      {
        id: 't-ads',
        projectId: 'p-launch-x',
        title: 'Заказать рекламную кампанию',
        done: true,
        priority: 'medium',
        deadline: iso(nowMs - 2 * day),
        createdAt: nowISO(),
        updatedAt: nowISO()
      },
      {
        id: 't-funnel',
        projectId: 'p-launch-x',
        title: 'Настроить воронку в CRM',
        done: false,
        priority: 'medium',
        deadline: iso(nowMs + 6 * day),
        createdAt: nowISO(),
        updatedAt: nowISO()
      },
      {
        id: 't-export-data',
        projectId: 'p-crm-migration',
        title: 'Выгрузить данные из старой CRM',
        done: true,
        priority: 'high',
        deadline: iso(nowMs - 4 * day),
        createdAt: nowISO(),
        updatedAt: nowISO()
      },
      {
        id: 't-integrations',
        projectId: 'p-crm-migration',
        title: 'Настроить интеграции с почтой и телефонией',
        done: false,
        priority: 'medium',
        deadline: iso(nowMs + 4 * day),
        createdAt: nowISO(),
        updatedAt: nowISO(),
        tip: [
          'Проверь API-документацию обеих систем.',
          'Сначала настрой тестовый контур, затем боевой.',
          'Убедись, что история переписки подтягивается корректно.'
        ]
      },
      {
        id: 't-train-sales',
        projectId: 'p-crm-migration',
        title: 'Обучить команду продаж',
        done: false,
        priority: 'low',
        deadline: iso(nowMs + 8 * day),
        createdAt: nowISO(),
        updatedAt: nowISO()
      },
      {
        id: 't-routes',
        projectId: 'p-logistics',
        title: 'Проанализировать текущие маршруты',
        done: false,
        priority: 'high',
        deadline: iso(nowMs + 2 * day),
        createdAt: nowISO(),
        updatedAt: nowISO()
      },
      {
        id: 't-carriers',
        projectId: 'p-logistics',
        title: 'Найти альтернативных перевозчиков',
        done: false,
        priority: 'medium',
        deadline: iso(nowMs + 5 * day),
        createdAt: nowISO(),
        updatedAt: nowISO()
      }
    ];

    const meetings = [
      {
        id: 'm-launch-status',
        title: 'Запуск продукта X — статус',
        topic: 'Готовность к запуску и распределение бюджета',
        participants: ['Анна (маркетинг)', 'Иван (продукт)', 'Мария (финансы)'],
        date: iso(nowMs + 2 * hour),
        lastSummary:
          'На прошлой встрече согласовали ключевые метрики и черновой бюджет. ' +
          'Осталось утвердить финальную сумму и дату старта рекламной кампании.',
        openQuestions: [
          'Финальный бюджет — базовый или агрессивный сценарий?',
          'Кто отвечает за креативы — внутренняя команда или агентство?'
        ],
        createdAt: nowISO(),
        updatedAt: nowISO()
      },
      {
        id: 'm-crm-demo',
        title: 'CRM — демо для команды',
        topic: 'Показать новую CRM и обсудить обучение',
        participants: ['Пётр (продажи)', 'Ольга (продажи)', 'Сергей (IT)'],
        date: iso(nowMs + 1 * day + 3 * hour),
        lastSummary:
          'Команда просила добавить автозаполнение карточек клиентов.',
        openQuestions: [
          'Когда удобнее провести обучение — в рабочее время или после?'
        ],
        createdAt: nowISO(),
        updatedAt: nowISO()
      }
    ];

    const wiki = [
      {
        id: 'w-budget-approval',
        title: 'Как согласовать бюджет',
        content:
          'Универсальный чек-лист для согласования бюджета с финансовым директором.',
        steps: [
          'Подготовить одностраничник с разбивкой по статьям.',
          'Показать 3 сценария: минимальный, базовый, агрессивный.',
          'Указать ожидаемый ROI и сроки.',
          'Заранее выяснить возражения и подготовить ответы.',
          'Назначить встречу и зафиксировать договорённости в письме.'
        ],
        tags: ['финансы', 'процессы'],
        createdAt: nowISO()
      },
      {
        id: 'w-ad-launch',
        title: 'Чек-лист запуска рекламной кампании',
        content:
          'Пошаговая последовательность действий при запуске рекламной кампании.',
        steps: [
          'Определить цель и KPI кампании.',
          'Собрать креативы (не менее 3 вариантов на канал).',
          'Настроить UTM-метки и цели в аналитике.',
          'Запустить тестовый бюджет на 3–5 дней.',
          'Оценить CTR/CPC и масштабировать лучшие связки.'
        ],
        tags: ['маркетинг', 'реклама'],
        createdAt: nowISO()
      }
    ];

    const ideas = [
      {
        id: 'i-reports-ai',
        text: 'Автоматизировать еженедельные отчёты через ИИ — сократить время на подготовку на 70%.',
        potential: 'high',
        createdAt: nowISO()
      },
      {
        id: 'i-sales-dashboard',
        text: 'Ввести единый дашборд для отдела продаж с ключевыми метриками в реальном времени.',
        potential: 'medium',
        createdAt: nowISO()
      },
      {
        id: 'i-weekly-digest',
        text: 'Настроить автоматический дайджест новостей рынка каждое утро.',
        potential: 'low',
        createdAt: nowISO()
      }
    ];

    const tags = [
      { id: 'tag-marketing', name: 'Маркетинг' },
      { id: 'tag-dev', name: 'Разработка' },
      { id: 'tag-ops', name: 'Операции' },
      { id: 'tag-sales', name: 'Продажи' },
      { id: 'tag-product', name: 'Продукт' }
    ];

    for (const item of projects) await put('projects', item);
    for (const item of tasks) await put('tasks', item);
    for (const item of meetings) await put('meetings', item);
    for (const item of wiki) await put('wiki', item);
    for (const item of ideas) await put('ideas', item);
    for (const item of tags) await put('tags', item);

    await setMeta('seeded', true);
    await addLog('info', 'Демо-данные загружены');

    return true;
  }

  /* ------------------------------------------------------------------------
     14. ИНИЦИАЛИЗАЦИЯ
     ------------------------------------------------------------------------ */

  async function init() {
    if (initialized) return initPromise || Promise.resolve(true);
    initialized = true;

    initPromise = (async () => {
      try {
        const ok = await openIDB();
        if (ok) {
          usingFallback = false;
          usingMemory = false;
          await _ensureSeeded();
          return true;
        }
      } catch (e) {
        log('init idb failed', e);
      }

      if (lsAvailable()) {
        usingFallback = true;
        usingMemory = false;
        db = null;
        await _ensureSeeded();
        return true;
      }

      log('init: falling back to in-memory');
      usingFallback = false;
      usingMemory = true;
      db = null;
      await _ensureSeeded();
      return true;
    })();

    return initPromise;
  }

  async function _ensureSeeded() {
    try {
      const seeded = await getMeta('seeded');
      if (!seeded) {
        await seedDemoData();
      }
    } catch (e) {
      log('_ensureSeeded error', e);
    }
  }

  /* ------------------------------------------------------------------------
     15. ОЧИСТКА ВСЕГО
     ------------------------------------------------------------------------ */

  async function clearAll(includeSettings) {
    for (const name of COLLECTIONS) {
      await clear(name);
    }
    await clear(SETTINGS_STORE);
    await clear(META_STORE);

    if (includeSettings === false) {
      /* Не трогаем настройки — но сейчас их уже очистили */
    }

    mem.collections = {};
    mem.settings = null;
    mem.meta = {};

    await setMeta('seeded', false);
    return true;
  }

  /* ------------------------------------------------------------------------
     16. ПУБЛИЧНЫЙ API
     ------------------------------------------------------------------------ */

  const JarvisStorage = {
    init,
    isFallback: () => usingFallback,
    isMemory: () => usingMemory,
    isReady: () => initialized,

    getAll,
    get,
    put,
    remove,
    clear,

    getSettings,
    saveSettings,
    DEFAULT_SETTINGS,

    getMeta,
    setMeta,

    addLog,
    getLogs,

    anonymizeText,

    exportBackup,
    importBackup,

    seedDemoData,

    clearAll,

    genId,
    now,
    nowISO,
    COLLECTIONS
  };

  global.JarvisStorage = JarvisStorage;

  log('loaded');

})(typeof window !== 'undefined' ? window : globalThis);
