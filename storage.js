/* ==========================================================================
   JARVIS PWA — storage.js
   Файл 6/7 (полная версия: time tracking, иерархия, теги, отчёты)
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
    'chat',
    'timeEntries',
    'logs'
  ];

  const SETTINGS_STORE = 'settings';
  const SETTINGS_KEY = 'app';
  const META_STORE = 'meta';

  const LS_PREFIX = 'jarvis_ls_';
  const LS_SETTINGS_KEY = 'jarvis_ls_settings';
  const LS_META_KEY = 'jarvis_ls_meta';

  const MAX_LOGS = 300;
  const MAX_CHAT = 500;

  const DEFAULT_SETTINGS = {
    activeProvider: 'deepseek',
    providers: {
      deepseek:   { apiKey: '', model: 'deepseek-flash' },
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
    voiceEnabled: true,
    anonymize: true,
    powerSave: false,
    theme: 'dark',
    autoCheck: true,
    noiseSuppression: true,
    remindersEnabled: true,
    reminderMinutes: 15,
    reminderSound: true,
    defaultTimeAuthor: 'Вы'
  };

  /* Устаревшие модели DeepSeek → актуальные (декабрь 2026) */
  const DEPRECATED_DEEPSEEK_MODELS = {
    'deepseek-chat': 'deepseek-flash',
    'deepseek-reasoner': 'deepseek-v4-pro',
    'deepseek-v4-flash': 'deepseek-flash',
    'deepseek-v4-flash-vision-exp': 'deepseek-flash'
  };

  function normalizeDeepseekModel(model) {
    if (!model) return '';
    const m = String(model).trim();
    return DEPRECATED_DEEPSEEK_MODELS[m] || m;
  }

  /* ------------------------------------------------------------------------
     2. ВНУТРЕННЕЕ СОСТОЯНИЕ
     ------------------------------------------------------------------------ */

  let db = null;
  let usingFallback = false;
  let usingMemory = false;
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
     4. INDEXEDDB
     ------------------------------------------------------------------------ */

  function openIDB() {
    return new Promise((resolve) => {
      try {
        if (typeof indexedDB === 'undefined') { resolve(false); return; }
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (event) => {
          const d = event.target.result;
          COLLECTIONS.forEach((name) => {
            if (!d.objectStoreNames.contains(name)) {
              const store = d.createObjectStore(name, { keyPath: 'id' });
              if (name === 'tasks') {
                store.createIndex('projectId', 'projectId', { unique: false });
                store.createIndex('parentId', 'parentId', { unique: false });
              }
              if (name === 'meetings') store.createIndex('projectId', 'projectId', { unique: false });
              if (name === 'logs') store.createIndex('time', 'time', { unique: false });
              if (name === 'chat') store.createIndex('time', 'time', { unique: false });
              if (name === 'timeEntries') {
                store.createIndex('taskId', 'taskId', { unique: false });
                store.createIndex('date', 'date', { unique: false });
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
        req.onsuccess = () => { db = req.result; resolve(true); };
        req.onerror = () => { log('openIDB error', req.error); resolve(false); };
        req.onblocked = () => { log('openIDB blocked'); resolve(false); };
      } catch (e) { log('openIDB throw', e); resolve(false); }
    });
  }

  function idbGetAll(storeName) {
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      } catch (e) { reject(e); }
    });
  }

  function idbGet(storeName, key) {
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      } catch (e) { reject(e); }
    });
  }

  function idbPut(storeName, item) {
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).put(item);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      } catch (e) { reject(e); }
    });
  }

  function idbRemove(storeName, id) {
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).delete(id);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      } catch (e) { reject(e); }
    });
  }

  function idbClear(storeName) {
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).clear();
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      } catch (e) { reject(e); }
    });
  }

  /* ------------------------------------------------------------------------
     5. LOCALSTORAGE
     ------------------------------------------------------------------------ */

  function lsAvailable() {
    try {
      if (typeof localStorage === 'undefined') return false;
      const k = '__jarvis_test__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch (e) { return false; }
  }

  function lsKey(storeName) { return LS_PREFIX + storeName; }

  function lsGetAll(storeName) {
    try {
      const raw = localStorage.getItem(lsKey(storeName));
      if (!raw) return [];
      const p = JSON.parse(raw);
      return Array.isArray(p) ? p : [];
    } catch (e) { return []; }
  }

  function lsPut(storeName, item) {
    try {
      const all = lsGetAll(storeName);
      const i = all.findIndex((x) => x && x.id === item.id);
      if (i >= 0) all[i] = item; else all.push(item);
      localStorage.setItem(lsKey(storeName), JSON.stringify(all));
      return true;
    } catch (e) { log('lsPut error', e); return false; }
  }

  function lsRemove(storeName, id) {
    try {
      const all = lsGetAll(storeName).filter((x) => x && x.id !== id);
      localStorage.setItem(lsKey(storeName), JSON.stringify(all));
      return true;
    } catch (e) { return false; }
  }

  function lsClear(storeName) {
    try { localStorage.removeItem(lsKey(storeName)); return true; }
    catch (e) { return false; }
  }

  function lsGetSettings() {
    try {
      const raw = localStorage.getItem(LS_SETTINGS_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function lsSaveSettings(obj) {
    try { localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(obj)); return true; }
    catch (e) { return false; }
  }

  function lsGetMeta() {
    try {
      const raw = localStorage.getItem(LS_META_KEY);
      return raw ? JSON.parse(raw) || {} : {};
    } catch (e) { return {}; }
  }

  function lsSaveMeta(obj) {
    try { localStorage.setItem(LS_META_KEY, JSON.stringify(obj)); return true; }
    catch (e) { return false; }
  }

  /* ------------------------------------------------------------------------
     6. IN-MEMORY
     ------------------------------------------------------------------------ */

  function memGetAll(s) { return mem.collections[s] || []; }
  function memPut(s, item) {
    const all = memGetAll(s);
    const i = all.findIndex((x) => x && x.id === item.id);
    if (i >= 0) all[i] = item; else all.push(item);
    mem.collections[s] = all;
    return true;
  }
  function memRemove(s, id) {
    mem.collections[s] = memGetAll(s).filter((x) => x && x.id !== id);
    return true;
  }
  function memClear(s) { mem.collections[s] = []; return true; }

  /* ------------------------------------------------------------------------
     7. UNIFIED CRUD
     ------------------------------------------------------------------------ */

  async function getAll(storeName) {
    if (!COLLECTIONS.includes(storeName) && storeName !== 'logs') return [];
    if (db && !usingFallback && !usingMemory) {
      try { return await idbGetAll(storeName); }
      catch (e) { log('getAll idb error', storeName, e); }
    }
    if (usingFallback && lsAvailable()) return lsGetAll(storeName);
    return memGetAll(storeName);
  }

  async function get(storeName, id) {
    if (db && !usingFallback && !usingMemory) {
      try { return await idbGet(storeName, id); }
      catch (e) { log('get idb error', e); }
    }
    if (usingFallback && lsAvailable()) {
      return lsGetAll(storeName).find((x) => x && x.id === id) || null;
    }
    return memGetAll(storeName).find((x) => x && x.id === id) || null;
  }

  async function put(storeName, item) {
    if (!item || typeof item !== 'object') return false;
    if (!item.id) item.id = genId();
    if (db && !usingFallback && !usingMemory) {
      try { return await idbPut(storeName, item); }
      catch (e) { log('put idb error', e); }
    }
    if (usingFallback && lsAvailable()) return lsPut(storeName, item);
    return memPut(storeName, item);
  }

  async function remove(storeName, id) {
    if (db && !usingFallback && !usingMemory) {
      try { return await idbRemove(storeName, id); }
      catch (e) { log('remove idb error', e); }
    }
    if (usingFallback && lsAvailable()) return lsRemove(storeName, id);
    return memRemove(storeName, id);
  }

  async function clear(storeName) {
    if (db && !usingFallback && !usingMemory) {
      try { return await idbClear(storeName); }
      catch (e) { log('clear idb error', e); }
    }
    if (usingFallback && lsAvailable()) return lsClear(storeName);
    return memClear(storeName);
  }

  /* ------------------------------------------------------------------------
     8. НАСТРОЙКИ
     ------------------------------------------------------------------------ */

  async function getSettings() {
    let stored = null;
    if (db && !usingFallback && !usingMemory) {
      try {
        const item = await idbGet(SETTINGS_STORE, SETTINGS_KEY);
        if (item && item.value) stored = item.value;
      } catch (e) { log('getSettings idb error', e); }
    } else if (usingFallback && lsAvailable()) {
      stored = lsGetSettings();
    } else {
      stored = mem.settings;
    }

    const merged = Object.assign({}, DEFAULT_SETTINGS, stored || {});
    merged.providers = Object.assign({}, DEFAULT_SETTINGS.providers);
    if (stored && stored.providers && typeof stored.providers === 'object') {
      Object.keys(stored.providers).forEach((id) => {
        const base = DEFAULT_SETTINGS.providers[id] || { apiKey: '', model: '' };
        merged.providers[id] = Object.assign({}, base, stored.providers[id] || {});
      });
    }

    /* Авто-миграция моделей DeepSeek */
    if (merged.providers.deepseek && merged.providers.deepseek.model) {
      const normalized = normalizeDeepseekModel(merged.providers.deepseek.model);
      if (normalized !== merged.providers.deepseek.model) {
        log('Миграция модели DeepSeek:', merged.providers.deepseek.model, '→', normalized);
        merged.providers.deepseek.model = normalized;
      }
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
      let migratedModel = oldModel || DEFAULT_SETTINGS.providers[oldProvider].model;
      if (oldProvider === 'deepseek') migratedModel = normalizeDeepseekModel(migratedModel);

      merged.providers[oldProvider] = Object.assign(
        {}, merged.providers[oldProvider] || {},
        { apiKey: stored.apiKey, model: migratedModel }
      );
      delete merged.apiKey;
      delete merged.model;
      log('Настройки мигрированы:', oldProvider, '/', migratedModel);
    }

    /* Нормализация полей */
    if (merged.theme !== 'dark' && merged.theme !== 'pink') merged.theme = 'dark';
    if (typeof merged.autoCheck !== 'boolean') merged.autoCheck = true;
    if (typeof merged.noiseSuppression !== 'boolean') merged.noiseSuppression = true;
    if (typeof merged.remindersEnabled !== 'boolean') merged.remindersEnabled = true;
    if (typeof merged.reminderSound !== 'boolean') merged.reminderSound = true;
    if (typeof merged.defaultTimeAuthor !== 'string' || !merged.defaultTimeAuthor.trim()) {
      merged.defaultTimeAuthor = 'Вы';
    }
    if (typeof merged.reminderMinutes !== 'number' || !isFinite(merged.reminderMinutes)) {
      merged.reminderMinutes = 15;
    } else {
      merged.reminderMinutes = Math.max(1, Math.min(1440, Math.round(merged.reminderMinutes)));
    }

    return merged;
  }

  async function saveSettings(obj) {
    const current = await getSettings();
    const incoming = obj || {};
    const merged = Object.assign({}, current, incoming);

    merged.providers = Object.assign({}, current.providers || {});
    if (incoming.providers && typeof incoming.providers === 'object') {
      Object.keys(incoming.providers).forEach((id) => {
        const base = merged.providers[id] || { apiKey: '', model: '' };
        merged.providers[id] = Object.assign({}, base, incoming.providers[id] || {});
      });
    }

    if (merged.providers.deepseek && merged.providers.deepseek.model) {
      merged.providers.deepseek.model = normalizeDeepseekModel(merged.providers.deepseek.model);
    }

    if (db && !usingFallback && !usingMemory) {
      try {
        await idbPut(SETTINGS_STORE, { key: SETTINGS_KEY, value: merged });
        return merged;
      } catch (e) { log('saveSettings idb error', e); }
    }
    if (usingFallback && lsAvailable()) {
      lsSaveSettings(merged);
      return merged;
    }
    mem.settings = merged;
    return merged;
  }

  /* ------------------------------------------------------------------------
     9. МЕТА
     ------------------------------------------------------------------------ */

  async function getMeta(key) {
    if (db && !usingFallback && !usingMemory) {
      try {
        const item = await idbGet(META_STORE, key);
        return item ? item.value : null;
      } catch (e) { log('getMeta idb error', e); }
    }
    if (usingFallback && lsAvailable()) {
      const all = lsGetMeta();
      return Object.prototype.hasOwnProperty.call(all, key) ? all[key] : null;
    }
    return Object.prototype.hasOwnProperty.call(mem.meta, key) ? mem.meta[key] : null;
  }

  async function setMeta(key, value) {
    if (db && !usingFallback && !usingMemory) {
      try {
        await idbPut(META_STORE, { key: key, value: value });
        return true;
      } catch (e) { log('setMeta idb error', e); }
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
        for (const item of excess) await remove('logs', item.id);
      }
    } catch (e) { log('addLog error', e); }
    return entry;
  }

  async function getLogs(limit) {
    try {
      const all = await getAll('logs');
      all.sort((a, b) => (b.time || 0) - (a.time || 0));
      if (limit && limit > 0) return all.slice(0, limit);
      return all;
    } catch (e) { return []; }
  }

  /* ------------------------------------------------------------------------
     11. ЧАТ
     ------------------------------------------------------------------------ */

  async function getChatMessages() {
    try {
      const all = await getAll('chat');
      all.sort((a, b) => (a.time || 0) - (b.time || 0));
      return all;
    } catch (e) { return []; }
  }

  async function appendChatMessage(msg) {
    const entry = {
      id: genId(),
      time: Date.now(),
      role: msg && msg.role ? String(msg.role) : 'user',
      text: msg && msg.text !== undefined ? String(msg.text) : '',
      attachments: msg && Array.isArray(msg.attachments) ? msg.attachments : [],
      meta: msg && msg.meta ? msg.meta : {}
    };

    try {
      await put('chat', entry);

      const all = await getAll('chat');
      if (all.length > MAX_CHAT) {
        all.sort((a, b) => (a.time || 0) - (b.time || 0));
        const excess = all.slice(0, all.length - MAX_CHAT);
        for (const item of excess) await remove('chat', item.id);
      }
    } catch (e) {
      log('appendChatMessage error', e);
    }
    return entry;
  }

  async function clearChat() {
    try {
      await clear('chat');
      return true;
    } catch (e) {
      log('clearChat error', e);
      return false;
    }
  }

  /* ------------------------------------------------------------------------
     12. TIME TRACKING
     ------------------------------------------------------------------------ */

  /**
   * Все записи времени.
   * Формат: { id, taskId, minutes, author, date, note, createdAt, updatedAt }
   */
  async function getTimeEntries(taskId) {
    try {
      const all = await getAll('timeEntries');
      if (taskId) return all.filter((e) => e && e.taskId === taskId);
      return all;
    } catch (e) { return []; }
  }

  async function addTimeEntry(entry) {
    if (!entry || !entry.taskId) return null;
    const minutes = Math.max(1, Math.min(1440, Math.round(Number(entry.minutes) || 0)));
    if (minutes < 1) return null;

    const newEntry = {
      id: genId(),
      taskId: entry.taskId,
      minutes: minutes,
      author: String(entry.author || 'Вы').trim() || 'Вы',
      date: entry.date || new Date().toISOString().slice(0, 10),
      note: String(entry.note || '').trim(),
      createdAt: nowISO(),
      updatedAt: nowISO()
    };

    try {
      await put('timeEntries', newEntry);
      return newEntry;
    } catch (e) {
      log('addTimeEntry error', e);
      return null;
    }
  }

  async function updateTimeEntry(id, patch) {
    try {
      const existing = await get('timeEntries', id);
      if (!existing) return null;
      const merged = Object.assign({}, existing, patch || {});
      if (merged.minutes !== undefined) {
        merged.minutes = Math.max(1, Math.min(1440, Math.round(Number(merged.minutes) || 0)));
      }
      merged.updatedAt = nowISO();
      await put('timeEntries', merged);
      return merged;
    } catch (e) {
      log('updateTimeEntry error', e);
      return null;
    }
  }

  async function removeTimeEntry(id) {
    try {
      await remove('timeEntries', id);
      return true;
    } catch (e) {
      log('removeTimeEntry error', e);
      return false;
    }
  }

  /**
   * Суммарное время по задаче (включая все её подзадачи и чек-листы).
   * @param {string} rootTaskId
   * @param {Array} [allTasks] — опционально, чтобы избежать повторного чтения
   * @param {Array} [allEntries] — опционально
   * @returns {Promise<{ totalMinutes: number, entries: Array, byAuthor: Object }>}
   */
  async function getTaskTotalTime(rootTaskId, allTasks, allEntries) {
    const tasks = allTasks || await getAll('tasks');
    const entries = allEntries || await getAll('timeEntries');

    /* Собираем всех потомков корня */
    const ids = new Set([rootTaskId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (let i = 0; i < tasks.length; i++) {
        const t = tasks[i];
        if (t && t.parentId && ids.has(t.parentId) && !ids.has(t.id)) {
          ids.add(t.id);
          changed = true;
        }
      }
    }

    const relevant = entries.filter((e) => e && ids.has(e.taskId));
    let total = 0;
    const byAuthor = {};
    for (let i = 0; i < relevant.length; i++) {
      const e = relevant[i];
      total += (e.minutes || 0);
      const author = e.author || 'Без автора';
      if (!byAuthor[author]) byAuthor[author] = 0;
      byAuthor[author] += (e.minutes || 0);
    }

    return { totalMinutes: total, entries: relevant, byAuthor: byAuthor };
  }

  /* ------------------------------------------------------------------------
     13. ОБЕЗЛИЧИВАНИЕ
     ------------------------------------------------------------------------ */

  function anonymizeText(text) {
    if (text === null || text === undefined) return '';
    let out = String(text);
    if (!out) return out;
    try {
      out = out.replace(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g, '[EMAIL]');
      out = out.replace(/\b(?:\d{4}[\s\-]?){3}\d{4}\b/g, '[CARD]');
      out = out.replace(/\b\d{4}[\s\-]?\d{6}\b/g, '[PASSPORT]');
      out = out.replace(/\b\d{12}\b/g, '[INN]');
      out = out.replace(/(?:\+7|8|7)[\s\-\(\)]*\d{3}[\s\-\(\)]*\d{3}[\s\-]*\d{2}[\s\-]*\d{2}/g, '[PHONE]');
      out = out.replace(/\b\d{10}\b/g, '[INN]');
      return out;
    } catch (e) { log('anonymizeText error', e); return out; }
  }

  /* ------------------------------------------------------------------------
     14. БЭКАП
     ------------------------------------------------------------------------ */

  async function exportBackup() {
    const backup = {
      format: 'jarvis-backup',
      version: 5,
      exportedAt: nowISO(),
      settings: await getSettings(),
      data: {}
    };
    for (const name of COLLECTIONS) backup.data[name] = await getAll(name);
    backup.meta = { seeded: await getMeta('seeded') };
    return JSON.stringify(backup, null, 2);
  }

  async function importBackup(jsonString) {
    let parsed;
    try { parsed = JSON.parse(jsonString); }
    catch (e) { return { ok: false, error: 'invalid-json' }; }
    if (!parsed || typeof parsed !== 'object') return { ok: false, error: 'invalid-format' };
    if (parsed.format !== 'jarvis-backup') return { ok: false, error: 'wrong-format' };

    const data = parsed.data || {};
    for (const name of COLLECTIONS) await clear(name);
    for (const name of COLLECTIONS) {
      const items = Array.isArray(data[name]) ? data[name] : [];
      for (const item of items) if (item && typeof item === 'object') await put(name, item);
    }
    if (parsed.settings && typeof parsed.settings === 'object') await saveSettings(parsed.settings);
    if (parsed.meta && typeof parsed.meta === 'object' &&
        Object.prototype.hasOwnProperty.call(parsed.meta, 'seeded')) {
      await setMeta('seeded', parsed.meta.seeded);
    }
    return { ok: true };
  }

  /* ------------------------------------------------------------------------
     15. ДЕМО-ДАННЫЕ
     ------------------------------------------------------------------------ */

  async function seedDemoData() {
    const already = await getMeta('seeded');
    if (already) return false;

    const nowMs = Date.now();
    const hour = 3600 * 1000;
    const day = 24 * hour;
    const iso = (ms) => new Date(ms).toISOString();

    /* Проекты — с датами startDate/endDate */
    const projects = [
      {
        id: 'p-launch-x',
        name: 'Запуск продукта X',
        dept: 'Маркетинг',
        description: 'Полный цикл запуска нового продукта на рынок.',
        startDate: iso(nowMs - 30 * day).slice(0, 10),
        endDate: iso(nowMs + 30 * day).slice(0, 10),
        createdAt: nowISO(), updatedAt: nowISO()
      },
      {
        id: 'p-crm-migration',
        name: 'Миграция на новую CRM',
        dept: 'Разработка',
        description: 'Перенос данных клиентов и обучение команды продаж.',
        startDate: iso(nowMs - 15 * day).slice(0, 10),
        endDate: iso(nowMs + 45 * day).slice(0, 10),
        createdAt: nowISO(), updatedAt: nowISO()
      },
      {
        id: 'p-logistics',
        name: 'Оптимизация логистики',
        dept: 'Операции',
        description: 'Сокращение издержек на доставку и склад.',
        startDate: iso(nowMs - 7 * day).slice(0, 10),
        endDate: iso(nowMs + 60 * day).slice(0, 10),
        createdAt: nowISO(), updatedAt: nowISO()
      }
    ];

    /* Задачи — с type, parentId, tags, order, timeEntries */
    const tasks = [
      {
        id: 't-presentation', projectId: 'p-launch-x',
        type: 'task', parentId: null,
        title: 'Подготовить презентацию для инвесторов',
        done: false, priority: 'high', deadline: iso(nowMs + 3 * day),
        tags: ['#инвесторы', '#маркетинг'], order: 0,
        createdAt: nowISO(), updatedAt: nowISO(),
        tip: [
          'Собери ключевые метрики продукта (TAM/SAM/SOM, unit-экономика).',
          'Сделай 10–12 слайдов: проблема → решение → рынок → продукт → команда → финмодель → ask.',
          'Проверь цифры с финдиректором за 2 дня до показа.',
          'Отрепетируй выступление: не больше 10 минут.'
        ]
      },
      {
        id: 't-presentation-slides', projectId: 'p-launch-x',
        type: 'subtask', parentId: 't-presentation',
        title: 'Собрать 10–12 слайдов',
        done: false, priority: 'medium', deadline: iso(nowMs + 2 * day),
        tags: ['#инвесторы'], order: 0,
        createdAt: nowISO(), updatedAt: nowISO()
      },
      {
        id: 't-presentation-metrics', projectId: 'p-launch-x',
        type: 'checklist', parentId: 't-presentation-slides',
        title: 'Собрать ключевые метрики',
        done: false, priority: 'medium', deadline: iso(nowMs + 1 * day),
        tags: ['#инвесторы'], order: 0,
        createdAt: nowISO(), updatedAt: nowISO()
      },
      {
        id: 't-budget', projectId: 'p-launch-x',
        type: 'task', parentId: null,
        title: 'Согласовать бюджет с финдиректором',
        done: false, priority: 'high', deadline: iso(nowMs + 1 * day),
        tags: ['#финансы', '#срочно'], order: 1,
        createdAt: nowISO(), updatedAt: nowISO(),
        tip: [
          'Подготовь одностраничник с разбивкой: маркетинг, разработка, операционка.',
          'Покажи 3 сценария: минимальный, базовый, агрессивный.',
          'Заранее выясни, какие статьи могут вызвать вопросы.'
        ]
      },
      {
        id: 't-ads', projectId: 'p-launch-x',
        type: 'task', parentId: null,
        title: 'Заказать рекламную кампанию',
        done: true, priority: 'medium', deadline: iso(nowMs - 2 * day),
        tags: ['#маркетинг'], order: 2,
        createdAt: nowISO(), updatedAt: nowISO()
      },
      {
        id: 't-funnel', projectId: 'p-launch-x',
        type: 'task', parentId: null,
        title: 'Настроить воронку в CRM',
        done: false, priority: 'medium', deadline: iso(nowMs + 6 * day),
        tags: ['#crm'], order: 3,
        createdAt: nowISO(), updatedAt: nowISO()
      },
      {
        id: 't-export-data', projectId: 'p-crm-migration',
        type: 'task', parentId: null,
        title: 'Выгрузить данные из старой CRM',
        done: true, priority: 'high', deadline: iso(nowMs - 4 * day),
        tags: ['#crm'], order: 0,
        createdAt: nowISO(), updatedAt: nowISO()
      },
      {
        id: 't-integrations', projectId: 'p-crm-migration',
        type: 'task', parentId: null,
        title: 'Настроить интеграции с почтой и телефонией',
        done: false, priority: 'medium', deadline: iso(nowMs + 4 * day),
        tags: ['#crm', '#интеграции'], order: 1,
        createdAt: nowISO(), updatedAt: nowISO(),
        tip: [
          'Проверь API-документацию обеих систем.',
          'Сначала настрой тестовый контур, затем боевой.',
          'Убедись, что история переписки подтягивается корректно.'
        ]
      },
      {
        id: 't-train-sales', projectId: 'p-crm-migration',
        type: 'task', parentId: null,
        title: 'Обучить команду продаж',
        done: false, priority: 'low', deadline: iso(nowMs + 8 * day),
        tags: ['#продажи'], order: 2,
        createdAt: nowISO(), updatedAt: nowISO()
      },
      {
        id: 't-routes', projectId: 'p-logistics',
        type: 'task', parentId: null,
        title: 'Проанализировать текущие маршруты',
        done: false, priority: 'high', deadline: iso(nowMs + 2 * day),
        tags: ['#логистика'], order: 0,
        createdAt: nowISO(), updatedAt: nowISO()
      },
      {
        id: 't-carriers', projectId: 'p-logistics',
        type: 'task', parentId: null,
        title: 'Найти альтернативных перевозчиков',
        done: false, priority: 'medium', deadline: iso(nowMs + 5 * day),
        tags: ['#логистика'], order: 1,
        createdAt: nowISO(), updatedAt: nowISO()
      }
    ];

    /* Встречи — с reminderMinutes */
    const meetings = [
      {
        id: 'm-launch-status', projectId: 'p-launch-x',
        title: 'Запуск продукта X — статус',
        topic: 'Готовность к запуску и распределение бюджета',
        participants: ['Анна (маркетинг)', 'Иван (продукт)', 'Мария (финансы)'],
        date: iso(nowMs + 2 * hour),
        reminderMinutes: 15,
        lastSummary:
          'На прошлой встрече согласовали ключевые метрики и черновой бюджет. ' +
          'Осталось утвердить финальную сумму и дату старта рекламной кампании.',
        openQuestions: [
          'Финальный бюджет — базовый или агрессивный сценарий?',
          'Кто отвечает за креативы — внутренняя команда или агентство?'
        ],
        createdAt: nowISO(), updatedAt: nowISO()
      },
      {
        id: 'm-crm-demo', projectId: 'p-crm-migration',
        title: 'CRM — демо для команды',
        topic: 'Показать новую CRM и обсудить обучение',
        participants: ['Пётр (продажи)', 'Ольга (продажи)', 'Сергей (IT)'],
        date: iso(nowMs + 1 * day + 3 * hour),
        reminderMinutes: 30,
        lastSummary: 'Команда просила добавить автозаполнение карточек клиентов.',
        openQuestions: ['Когда удобнее провести обучение — в рабочее время или после?'],
        createdAt: nowISO(), updatedAt: nowISO()
      }
    ];

    const wiki = [
      {
        id: 'w-budget-approval',
        title: 'Как согласовать бюджет',
        content: 'Универсальный чек-лист для согласования бюджета с финансовым директором.',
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
        content: 'Пошаговая последовательность действий при запуске рекламной кампании.',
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
      { id: 'i-reports-ai', text: 'Автоматизировать еженедельные отчёты через ИИ — сократить время на подготовку на 70%.', potential: 'high', createdAt: nowISO() },
      { id: 'i-sales-dashboard', text: 'Ввести единый дашборд для отдела продаж с ключевыми метриками в реальном времени.', potential: 'medium', createdAt: nowISO() },
      { id: 'i-weekly-digest', text: 'Настроить автоматический дайджест новостей рынка каждое утро.', potential: 'low', createdAt: nowISO() }
    ];

    const tags = [
      { id: 'tag-marketing', name: 'Маркетинг' },
      { id: 'tag-dev', name: 'Разработка' },
      { id: 'tag-ops', name: 'Операции' },
      { id: 'tag-sales', name: 'Продажи' },
      { id: 'tag-product', name: 'Продукт' }
    ];

    /* Демо-записи времени */
    const timeEntries = [
      {
        id: 'te-1',
        taskId: 't-presentation',
        minutes: 90,
        author: 'Вы',
        date: iso(nowMs - 2 * day).slice(0, 10),
        note: 'Черновик структуры презентации',
        createdAt: nowISO(), updatedAt: nowISO()
      },
      {
        id: 'te-2',
        taskId: 't-presentation',
        minutes: 45,
        author: 'Анна',
        date: iso(nowMs - 1 * day).slice(0, 10),
        note: 'Ревью слайдов',
        createdAt: nowISO(), updatedAt: nowISO()
      },
      {
        id: 'te-3',
        taskId: 't-presentation-slides',
        minutes: 60,
        author: 'Вы',
        date: iso(nowMs - 1 * day).slice(0, 10),
        note: 'Сборка слайдов 1–6',
        createdAt: nowISO(), updatedAt: nowISO()
      },
      {
        id: 'te-4',
        taskId: 't-integrations',
        minutes: 120,
        author: 'Сергей',
        date: iso(nowMs - 3 * day).slice(0, 10),
        note: 'Настройка тестового контура',
        createdAt: nowISO(), updatedAt: nowISO()
      }
    ];

    for (const it of projects) await put('projects', it);
    for (const it of tasks) await put('tasks', it);
    for (const it of meetings) await put('meetings', it);
    for (const it of wiki) await put('wiki', it);
    for (const it of ideas) await put('ideas', it);
    for (const it of tags) await put('tags', it);
    for (const it of timeEntries) await put('timeEntries', it);

    await setMeta('seeded', true);
    await addLog('info', 'Демо-данные загружены');
    return true;
  }

  /* ------------------------------------------------------------------------
     16. ИНИЦИАЛИЗАЦИЯ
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
      } catch (e) { log('init idb failed', e); }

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
      if (!seeded) await seedDemoData();
    } catch (e) { log('_ensureSeeded error', e); }
  }

  /* ------------------------------------------------------------------------
     17. ОЧИСТКА
     ------------------------------------------------------------------------ */

  async function clearAll(includeSettings) {
    for (const name of COLLECTIONS) await clear(name);
    await clear(SETTINGS_STORE);
    await clear(META_STORE);
    mem.collections = {};
    mem.settings = null;
    mem.meta = {};
    await setMeta('seeded', false);
    return true;
  }

  /* ------------------------------------------------------------------------
     18. ПУБЛИЧНЫЙ API
     ------------------------------------------------------------------------ */

  const JarvisStorage = {
    init,
    isFallback: () => usingFallback,
    isMemory: () => usingMemory,
    isReady: () => initialized,

    getAll, get, put, remove, clear,

    getSettings, saveSettings, DEFAULT_SETTINGS,

    getMeta, setMeta,

    addLog, getLogs,

    getChatMessages, appendChatMessage, clearChat,

    getTimeEntries, addTimeEntry, updateTimeEntry, removeTimeEntry, getTaskTotalTime,

    anonymizeText,

    exportBackup, importBackup,

    seedDemoData,

    clearAll,

    genId, now, nowISO,
    COLLECTIONS
  };

  global.JarvisStorage = JarvisStorage;
  log('loaded');
})(typeof window !== 'undefined' ? window : globalThis);
