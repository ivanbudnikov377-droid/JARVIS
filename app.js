/* ==========================================================================
   JARVIS PWA — app.js
   Файл 7/7 (финальный: чат, календарь, темы, напоминания, озвучка, диктовка)
   ========================================================================== */

(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     1. СОСТОЯНИЕ
     ------------------------------------------------------------------------ */

  const state = {
    settings: null,
    currentTab: 'pulse',
    currentSubtabs: {
      pulse: 'summary',
      plan: 'tasks',
      base: 'wiki',
      chat: 'main',
      system: 'api'
    },
    currentProjectId: null,
    alarmMode: false,
    listening: false,
    voiceTimeout: null,
    apiStatus: { status: 'unknown', message: '', key: '' },
    taskFilters: { search: '', projectId: '', priority: '', status: '' },
    calendar: {
      year: new Date().getFullYear(),
      month: new Date().getMonth(),
      selectedDate: null
    },
    reminders: {
      shown: new Set(),
      timer: null
    },
    chat: {
      busy: false,
      pendingAttachments: []
    }
  };

  let recognitionRestartTimer = null;
  let activeDictation = null; /* { inputEl, buttonEl, originalPlaceholder } */
  let chatRecognition = null;

  /* ------------------------------------------------------------------------
     2. DOM-КЭШ
     ------------------------------------------------------------------------ */

  const $ = (id) => document.getElementById(id);
  const $$ = (sel, root) => (root || document).querySelectorAll(sel);
  const DOM = {};

  function cacheDom() {
    DOM.toastContainer = $('toast-container');
    DOM.networkIndicator = $('network-indicator');
    DOM.statusIndicator = $('status-indicator');
    DOM.apiIndicator = $('api-indicator');
    DOM.apiSubtabBadge = $('api-subtab-badge');
    DOM.apiSetupHint = $('api-setup-hint');
    DOM.btnGoToApi = $('btn-go-to-api');

    DOM.panelPulse = $('panel-pulse');
    DOM.panelPlan = $('panel-plan');
    DOM.panelBase = $('panel-base');
    DOM.panelChat = $('panel-chat');
    DOM.panelSystem = $('panel-system');

    DOM.projectsList = $('projects-list');
    DOM.btnBriefing = $('btn-briefing');
    DOM.btnAlarm = $('btn-alarm');
    DOM.btnNewProject = $('btn-new-project');
    DOM.btnVoiceSummary = $('btn-voice-summary');
    DOM.analyticsContent = $('analytics-content');
    DOM.bottlenecksContent = $('bottlenecks-content');

    DOM.tasksList = $('tasks-list');
    DOM.btnNewTask = $('btn-new-task');
    DOM.tasksSearch = $('tasks-search');
    DOM.tasksFilterProject = $('tasks-filter-project');
    DOM.tasksFilterPriority = $('tasks-filter-priority');
    DOM.tasksFilterStatus = $('tasks-filter-status');

    DOM.calendarContent = $('calendar-content');
    DOM.meetingsContent = $('meetings-content');

    DOM.wikiList = $('wiki-list');
    DOM.ideasList = $('ideas-list');

    DOM.chatMessages = $('chat-messages');
    DOM.chatInput = $('chat-input');
    DOM.btnChatSend = $('btn-chat-send');
    DOM.btnChatAttach = $('btn-chat-attach');
    DOM.btnChatVoice = $('btn-chat-voice');
    DOM.btnChatClear = $('btn-chat-clear');
    DOM.inputChatFile = $('input-chat-file');

    DOM.selectProvider = $('select-provider');
    DOM.providerHint = $('provider-hint');
    DOM.inputApiKey = $('input-api-key');
    DOM.keyHint = $('key-hint');
    DOM.inputFolderId = $('input-folder-id');
    DOM.fieldFolderId = $('field-folder-id');
    DOM.inputProjectId = $('input-project-id');
    DOM.fieldProjectId = $('field-project-id');
    DOM.selectModel = $('select-model');
    DOM.modelHint = $('model-hint');
    DOM.btnTestConnection = $('btn-test-connection');
    DOM.testConnectionResult = $('test-connection-result');
    DOM.selectTheme = $('select-theme');
    DOM.inputSystemPrompt = $('input-system-prompt');
    DOM.selectVoice = $('select-voice');
    DOM.toggleVoiceEnabled = $('toggle-voice-enabled');
    DOM.toggleAnonymize = $('toggle-anonymize');
    DOM.togglePowersave = $('toggle-powersave');
    DOM.toggleNoiseSuppression = $('toggle-noise-suppression');
    DOM.toggleAutoCheck = $('toggle-auto-check');
    DOM.toggleReminders = $('toggle-reminders');
    DOM.inputReminderMinutes = $('input-reminder-minutes');
    DOM.btnEnableNotifications = $('btn-enable-notifications');
    DOM.btnSaveSettings = $('btn-save-settings');

    DOM.tagsList = $('tags-list');
    DOM.inputNewTag = $('input-new-tag');
    DOM.btnAddTag = $('btn-add-tag');
    DOM.btnExportJson = $('btn-export-json');
    DOM.btnImportJson = $('btn-import-json');
    DOM.inputImportJson = $('input-import-json');
    DOM.logsContent = $('logs-content');

    DOM.btnVoice = $('btn-voice');
    DOM.btnText = $('btn-text');
    DOM.btnCamera = $('btn-camera');
    DOM.btnFile = $('btn-file');
    DOM.inputCamera = $('input-camera');
    DOM.inputFile = $('input-file');

    DOM.projectDetail = $('project-detail');
    DOM.projectDetailTitle = $('project-detail-title');
    DOM.projectDetailBody = $('project-detail-body');
    DOM.btnProjectBack = $('btn-project-back');
    DOM.btnProjectDelete = $('btn-project-delete');

    DOM.briefingDrawer = $('briefing-drawer');
    DOM.briefingBody = $('briefing-body');
    DOM.btnBriefingClose = $('btn-briefing-close');
    DOM.btnBriefingVoice = $('btn-briefing-voice');

    DOM.modalInput = $('modal-input');
    DOM.modalTitle = $('modal-title');
    DOM.btnModalClose = $('btn-modal-close');

    DOM.formManualInput = $('form-manual-input');
    DOM.textareaManual = $('textarea-manual');
    DOM.btnManualCancel = $('btn-manual-cancel');
    DOM.btnManualVoice = $('btn-manual-voice');

    DOM.formNewProject = $('form-new-project');
    DOM.inputProjectName = $('input-project-name');
    DOM.inputProjectDept = $('input-project-dept');
    DOM.textareaProjectDesc = $('textarea-project-desc');
    DOM.btnProjectCancel = $('btn-project-cancel');
    DOM.btnProjectVoice = $('btn-project-voice');

    DOM.formTaskEdit = $('form-task-edit');
    DOM.inputTaskId = $('input-task-id');
    DOM.inputTaskTitle = $('input-task-title');
    DOM.selectTaskProject = $('select-task-project');
    DOM.selectTaskPriority = $('select-task-priority');
    DOM.inputTaskDeadline = $('input-task-deadline');
    DOM.textareaTaskTip = $('textarea-task-tip');
    DOM.btnTaskDelete = $('btn-task-delete');
    DOM.btnTaskCancel = $('btn-task-cancel');
  }

  /* ------------------------------------------------------------------------
     3. УТИЛИТЫ
     ------------------------------------------------------------------------ */

  function log(level, msg) {
    try {
      if (window.JarvisStorage && window.JarvisStorage.addLog) {
        window.JarvisStorage.addLog(level, msg).catch(function () {});
      }
    } catch (_) {}
    if (typeof console !== 'undefined' && console.log) {
      console.log('[Jarvis][' + level + ']', msg);
    }
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const hh = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      return dd + '.' + mm + ' ' + hh + ':' + min;
    } catch (_) { return ''; }
  }

  function formatDateShort(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      return dd + '.' + mm;
    } catch (_) { return ''; }
  }

  function formatTime(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      const hh = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      return hh + ':' + min;
    } catch (_) { return ''; }
  }

  function formatTimestamp(ms) {
    try {
      const d = new Date(ms);
      const hh = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      return hh + ':' + min;
    } catch (_) { return ''; }
  }

  function isOverdue(iso) {
    if (!iso) return false;
    try {
      const d = new Date(iso);
      return !isNaN(d.getTime()) && d.getTime() < Date.now();
    } catch (_) { return false; }
  }

  function isDueSoon(iso) {
    if (!iso) return false;
    try {
      const d = new Date(iso);
      const diff = d.getTime() - Date.now();
      return diff > 0 && diff <= 24 * 3600 * 1000;
    } catch (_) { return false; }
  }

  function progressClass(pct) {
    if (pct < 40) return 'progress-low';
    if (pct < 75) return 'progress-mid';
    return 'progress-high';
  }

  function progressColor(pct) {
    if (pct < 40) return 'var(--coral)';
    if (pct < 75) return 'var(--amber)';
    return 'var(--lime)';
  }

  function toast(message, type, duration) {
    if (!DOM.toastContainer) return;
    type = type || 'info';
    duration = duration || 3200;
    const el = document.createElement('div');
    el.className = 'toast';
    if (type === 'error') el.classList.add('toast-error');
    else if (type === 'success') el.classList.add('toast-success');
    else if (type === 'warn') el.classList.add('toast-warn');
    el.textContent = message;
    DOM.toastContainer.appendChild(el);
    setTimeout(function () {
      el.classList.add('leaving');
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 400);
    }, duration);
  }

  function similarity(a, b) {
    const ta = new Set(a.split(/\s+/).filter(function (w) { return w.length > 2; }));
    const tb = new Set(b.split(/\s+/).filter(function (w) { return w.length > 2; }));
    if (ta.size === 0 || tb.size === 0) return 0;
    let inter = 0;
    ta.forEach(function (w) { if (tb.has(w)) inter++; });
    return (2 * inter) / (ta.size + tb.size);
  }

  function renderDonut(percent) {
    const radius = 40;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (percent / 100) * circumference;
    const color = progressColor(percent);
    return (
      '<svg viewBox="0 0 96 96" width="96" height="96">' +
        '<circle class="donut-track" cx="48" cy="48" r="' + radius + '" stroke-width="8"/>' +
        '<circle class="donut-value" cx="48" cy="48" r="' + radius + '" stroke-width="8" stroke="' + color + '" ' +
          'stroke-dasharray="' + circumference + '" stroke-dashoffset="' + offset + '"/>' +
      '</svg>'
    );
  }

  function shouldUseJsonResponseFormat(model) {
    const m = String(model || '').toLowerCase();
    if (!m) return true;
    if (/reasoner|thinking/.test(m)) return false;
    if (/deepseek-v4-pro/.test(m)) return false;
    if (/\bo[134](-|$)/.test(m)) return false;
    return true;
  }

  function fileToBase64(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(reader.error); };
      reader.readAsDataURL(file);
    });
  }

  function dataUrlToBlob(dataUrl) {
    try {
      const parts = dataUrl.split(',');
      const meta = parts[0].match(/data:([^;]+);base64/);
      const mime = meta ? meta[1] : 'application/octet-stream';
      const bin = atob(parts[1]);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return new Blob([arr], { type: mime });
    } catch (_) { return null; }
  }

  /* ------------------------------------------------------------------------
     4. ТЕМА
     ------------------------------------------------------------------------ */

  function applyTheme(theme) {
    const t = theme === 'pink' ? 'pink' : 'dark';
    document.body.classList.toggle('theme-pink', t === 'pink');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', t === 'pink' ? '#0a0508' : '#050809');
    if (DOM.selectTheme) DOM.selectTheme.value = t;
  }

  /* ------------------------------------------------------------------------
     5. ОЗВУЧКА (TTS) — мужской русский голос
     ------------------------------------------------------------------------ */

  let cachedMaleVoice = null;

  function findMaleRussianVoice() {
    if (cachedMaleVoice) return cachedMaleVoice;
    if (typeof window.speechSynthesis === 'undefined') return null;

    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;

    const ruVoices = voices.filter(function (v) { return /^ru/i.test(v.lang || ''); });
    const maleKeywords = ['yuri', 'yuriy', 'dmitry', 'dmitri', 'pavel', 'andrey', 'alexey', 'mikhail', 'male', 'муж'];

    for (let i = 0; i < ruVoices.length; i++) {
      const v = ruVoices[i];
      const n = (v.name || '').toLowerCase();
      for (let j = 0; j < maleKeywords.length; j++) {
        if (n.indexOf(maleKeywords[j]) !== -1) {
          cachedMaleVoice = v;
          return v;
        }
      }
    }

    if (ruVoices.length > 0) {
      cachedMaleVoice = ruVoices[0];
      return cachedMaleVoice;
    }

    const enVoices = voices.filter(function (v) { return /^en/i.test(v.lang || ''); });
    if (enVoices.length > 0) {
      for (let i = 0; i < enVoices.length; i++) {
        const n = (enVoices[i].name || '').toLowerCase();
        if (n.indexOf('male') !== -1 && n.indexOf('female') === -1) {
          cachedMaleVoice = enVoices[i];
          return cachedMaleVoice;
        }
      }
      cachedMaleVoice = enVoices[0];
      return cachedMaleVoice;
    }

    return null;
  }

  function speakText(text, opts) {
    if (!state.settings || state.settings.voiceEnabled === false) return;
    if (!text || !String(text).trim()) return;
    if (typeof window.speechSynthesis === 'undefined') return;

    const o = opts || {};

    try { window.speechSynthesis.cancel(); } catch (_) {}

    const utter = new SpeechSynthesisUtterance(String(text));
    utter.lang = 'ru-RU';
    utter.rate = o.rate || 1.0;
    utter.pitch = o.pitch || 0.9;
    utter.volume = o.volume || 1.0;

    let voice = null;
    if (state.settings.voiceURI) {
      const voices = window.speechSynthesis.getVoices() || [];
      voice = voices.find(function (v) { return v.voiceURI === state.settings.voiceURI; }) || null;
    }
    if (!voice) voice = findMaleRussianVoice();
    if (voice) utter.voice = voice;

    try { window.speechSynthesis.speak(utter); } catch (e) { log('warn', 'speak: ' + e.message); }
  }

  function stopSpeaking() {
    if (typeof window.speechSynthesis === 'undefined') return;
    try { window.speechSynthesis.cancel(); } catch (_) {}
  }

  /* ------------------------------------------------------------------------
     6. API-ИНДИКАТОР
     ------------------------------------------------------------------------ */

  function getActiveProviderInfo() {
    const providerId = state.settings.activeProvider || 'deepseek';
    const provider = AI_PROVIDERS[providerId];
    const p = (state.settings.providers && state.settings.providers[providerId]) || {};
    const label = provider ? provider.label : providerId;
    return { providerId: providerId, provider: provider, settings: p, label: label };
  }

  function detectApiStatus() {
    const info = getActiveProviderInfo();
    if (!info.provider) return { status: 'none', message: 'Провайдер не выбран' };
    if (!info.provider.noKey && !(info.settings.apiKey || '').trim()) {
      return { status: 'none', message: 'Ключ не задан' };
    }
    if (info.provider.requiresFolderId && !(info.settings.folderId || '').trim()) {
      return { status: 'none', message: 'Не указан folder_id' };
    }
    if (info.provider.requiresProjectId && !(info.settings.projectId || '').trim()) {
      return { status: 'none', message: 'Не указан project_id' };
    }
    return null;
  }

  function setApiStatus(status, message) {
    state.apiStatus = { status: status, message: message || '', key: state.apiStatus.key };
    updateApiIndicator();
  }

  function updateApiIndicator() {
    const info = getActiveProviderInfo();
    const detected = detectApiStatus();
    let status, message;

    if (detected) {
      status = detected.status;
      message = detected.message;
    } else if (state.apiStatus.status === 'ok' || state.apiStatus.status === 'error') {
      status = state.apiStatus.status;
      message = state.apiStatus.message;
    } else {
      status = 'unknown';
      message = 'Не проверено';
    }

    const statusClass = 'api-' + status;
    if (DOM.apiIndicator) {
      DOM.apiIndicator.className = 'api-indicator ' + statusClass;
      DOM.apiIndicator.title = 'API: ' + info.label + ' · ' + message;
    }
    if (DOM.apiSubtabBadge) {
      DOM.apiSubtabBadge.className = 'subtab-badge ' + statusClass;
      DOM.apiSubtabBadge.title = message;
    }
    if (DOM.apiSetupHint) {
      if (status === 'none') DOM.apiSetupHint.classList.remove('hidden');
      else DOM.apiSetupHint.classList.add('hidden');
    }
  }

  function showTestResult(type, message) {
    if (!DOM.testConnectionResult) return;
    DOM.testConnectionResult.classList.remove('hidden', 'result-ok', 'result-error', 'result-warn');
    if (!message) {
      DOM.testConnectionResult.classList.add('hidden');
      return;
    }
    DOM.testConnectionResult.classList.add('result-' + type);
    DOM.testConnectionResult.textContent = message;
  }

  async function testConnection(opts) {
    const silent = !!(opts && opts.silent);
    if (!silent && DOM.btnTestConnection) {
      DOM.btnTestConnection.classList.add('loading');
      DOM.btnTestConnection.textContent = '⏳ Проверяю...';
      showTestResult('', '');
    }

    const providerId = (DOM.selectProvider && DOM.selectProvider.value) || (state.settings && state.settings.activeProvider) || 'deepseek';
    const provider = AI_PROVIDERS[providerId];
    if (!provider) {
      if (!silent) showTestResult('error', 'Провайдер не выбран');
      return false;
    }

    let pSettings;
    if (silent) {
      pSettings = (state.settings.providers && state.settings.providers[providerId]) || {};
    } else {
      pSettings = {
        apiKey: (DOM.inputApiKey.value || '').trim(),
        model: DOM.selectModel.value || provider.models[0]
      };
      if (provider.requiresFolderId) pSettings.folderId = (DOM.inputFolderId.value || '').trim();
      if (provider.requiresProjectId) pSettings.projectId = (DOM.inputProjectId.value || '').trim();
    }

    if (!provider.noKey && !(pSettings.apiKey || '').trim()) {
      if (!silent) showTestResult('error', 'Укажите API-ключ');
      return false;
    }
    if (provider.requiresFolderId && !(pSettings.folderId || '').trim()) {
      if (!silent) showTestResult('error', 'Укажите Folder ID');
      return false;
    }
    if (provider.requiresProjectId && !(pSettings.projectId || '').trim()) {
      if (!silent) showTestResult('error', 'Укажите Project ID');
      return false;
    }

    try {
      const req = provider.buildRequest('Ответь одним словом: OK', null, null, {
        apiKey: pSettings.apiKey,
        model: pSettings.model || provider.models[0],
        systemPrompt: 'Ты — тестовый ассистент. Отвечай очень коротко.',
        folderId: pSettings.folderId || '',
        projectId: pSettings.projectId || '',
        structured: false
      });

      const res = await fetch(req.url, {
        method: 'POST',
        headers: req.headers,
        body: JSON.stringify(req.body)
      });

      if (!res.ok) {
        let errText = '';
        try { errText = await res.text(); } catch (_) {}
        const shortErr = errText.length > 200 ? errText.slice(0, 200) + '…' : errText;
        setApiStatus('error', 'HTTP ' + res.status);
        if (!silent) {
          showTestResult('error', 'HTTP ' + res.status + ': ' + shortErr);
          window.JarvisAudio.error();
        }
        return false;
      }

      const data = await res.json();
      const text = provider.parseResponse(data);
      if (!text) throw new Error('Пустой ответ');

      setApiStatus('ok', 'OK');
      if (!silent) {
        showTestResult('ok', '✓ ' + provider.label + ' · ' + (pSettings.model || provider.models[0]) + ' — подключение OK. Ответ: "' + text.slice(0, 40) + '"');
        window.JarvisAudio.success();
        log('info', 'Тест подключения OK: ' + provider.label);
      } else {
        log('info', 'Автопроверка OK: ' + provider.label);
      }
      return true;
    } catch (err) {
      setApiStatus('error', err.message);
      if (!silent) {
        showTestResult('error', 'Ошибка: ' + err.message);
        window.JarvisAudio.error();
      }
      return false;
    } finally {
      if (!silent && DOM.btnTestConnection) {
        DOM.btnTestConnection.classList.remove('loading');
        DOM.btnTestConnection.textContent = '🔌 Проверить подключение';
      }
    }
  }

  /* ------------------------------------------------------------------------
     7. НАСТРОЙКИ
     ------------------------------------------------------------------------ */

  async function loadSettings() {
    state.settings = await window.JarvisStorage.getSettings();
    applySettings();
  }

  function applySettings() {
    if (state.settings.powerSave) document.body.classList.add('power-save');
    else document.body.classList.remove('power-save');

    applyTheme(state.settings.theme || 'dark');

    if (DOM.inputSystemPrompt) DOM.inputSystemPrompt.value = state.settings.systemPrompt || '';
    if (DOM.toggleVoiceEnabled) DOM.toggleVoiceEnabled.checked = state.settings.voiceEnabled !== false;
    if (DOM.toggleAnonymize) DOM.toggleAnonymize.checked = state.settings.anonymize !== false;
    if (DOM.togglePowersave) DOM.togglePowersave.checked = !!state.settings.powerSave;
    if (DOM.toggleNoiseSuppression) DOM.toggleNoiseSuppression.checked = state.settings.noiseSuppression !== false;
    if (DOM.toggleAutoCheck) DOM.toggleAutoCheck.checked = state.settings.autoCheck !== false;
    if (DOM.toggleReminders) DOM.toggleReminders.checked = state.settings.remindersEnabled !== false;
    if (DOM.inputReminderMinutes) DOM.inputReminderMinutes.value = state.settings.reminderMinutes || 15;
    if (DOM.selectTheme) DOM.selectTheme.value = state.settings.theme || 'dark';

    populateProviderSelect();
    populateVoiceSelect();

    const info = getActiveProviderInfo();
    const currentKey = (info.settings.apiKey || '').trim() + '|' + info.providerId;
    if (state.apiStatus.key !== currentKey) {
      state.apiStatus = { status: 'unknown', message: '', key: currentKey };
    }
    updateApiIndicator();

    /* Перезапуск напоминаний */
    startReminderLoop();
  }

  async function populateVoiceSelect() {
    if (!DOM.selectVoice) return;
    const voices = await window.JarvisAudio.speech.waitForVoices(1500);
    DOM.selectVoice.innerHTML = '<option value="">— Мужской русский (по умолчанию) —</option>';
    const sorted = (voices || []).slice().sort(function (a, b) {
      const aRu = /^ru/i.test(a.lang || '') ? 0 : 1;
      const bRu = /^ru/i.test(b.lang || '') ? 0 : 1;
      return aRu - bRu;
    });
    sorted.forEach(function (v) {
      const opt = document.createElement('option');
      opt.value = v.voiceURI;
      opt.textContent = (v.name || 'Voice') + ' (' + (v.lang || '?') + ')';
      DOM.selectVoice.appendChild(opt);
    });
    if (state.settings && state.settings.voiceURI) {
      DOM.selectVoice.value = state.settings.voiceURI;
    }
  }

  async function saveSettingsFromForm() {
    const providerId = DOM.selectProvider.value;
    const provider = AI_PROVIDERS[providerId];
    if (!provider) return;

    if (!state.settings.providers) state.settings.providers = {};

    const pSettings = {
      apiKey: (DOM.inputApiKey.value || '').trim(),
      model: DOM.selectModel.value || provider.models[0]
    };
    if (provider.requiresFolderId) pSettings.folderId = (DOM.inputFolderId.value || '').trim();
    if (provider.requiresProjectId) pSettings.projectId = (DOM.inputProjectId.value || '').trim();

    state.settings.providers[providerId] = pSettings;

    const reminderMinutesRaw = parseInt(DOM.inputReminderMinutes.value, 10);
    const reminderMinutes = isFinite(reminderMinutesRaw) ? Math.max(1, Math.min(1440, reminderMinutesRaw)) : 15;

    const newSettings = Object.assign({}, state.settings, {
      activeProvider: providerId,
      systemPrompt: DOM.inputSystemPrompt.value || '',
      voiceURI: DOM.selectVoice.value || '',
      voiceEnabled: !!DOM.toggleVoiceEnabled.checked,
      anonymize: !!DOM.toggleAnonymize.checked,
      powerSave: !!DOM.togglePowersave.checked,
      theme: DOM.selectTheme.value || 'dark',
      noiseSuppression: !!DOM.toggleNoiseSuppression.checked,
      autoCheck: !!DOM.toggleAutoCheck.checked,
      remindersEnabled: !!DOM.toggleReminders.checked,
      reminderMinutes: reminderMinutes
    });

    state.settings = await window.JarvisStorage.saveSettings(newSettings);

    const newKey = (pSettings.apiKey || '') + '|' + providerId;
    if (state.apiStatus.key !== newKey) {
      state.apiStatus = { status: 'unknown', message: '', key: newKey };
    }

    applySettings();
    showTestResult('', '');
    window.JarvisAudio.success();
    toast('Настройки сохранены', 'success');
    log('info', 'Настройки обновлены: ' + provider.label + ' / ' + pSettings.model);
  }

  /* ------------------------------------------------------------------------
     8. РОУТИНГ
     ------------------------------------------------------------------------ */

  function switchTab(tab) {
    if (!tab) return;
    state.currentTab = tab;
    $$('.tab-panel').forEach(function (el) {
      el.classList.toggle('active', el.dataset.panel === tab);
    });
    $$('.tab-btn').forEach(function (el) {
      const active = el.dataset.tab === tab;
      el.classList.toggle('active', active);
      el.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.body.setAttribute('data-tab', tab);
    window.JarvisAudio.tabSwitch();
    refreshCurrentPanel();
  }

  function switchSubtab(parentTab, subtab) {
    state.currentSubtabs[parentTab] = subtab;
    const panel = document.querySelector('#panel-' + parentTab);
    if (!panel) return;
    panel.querySelectorAll('.subtab-btn').forEach(function (el) {
      const active = el.dataset.subtab === subtab;
      el.classList.toggle('active', active);
      el.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    panel.querySelectorAll('.subpanel').forEach(function (el) {
      el.classList.toggle('active', el.dataset.subpanel === subtab);
    });
    window.JarvisAudio.tabSwitch();
    refreshCurrentPanel();
  }

  async function refreshCurrentPanel() {
    const tab = state.currentTab;
    const subtab = state.currentSubtabs[tab];
    if (tab === 'pulse') {
      if (subtab === 'summary') await renderProjects();
      else if (subtab === 'analytics') await renderAnalytics();
      else if (subtab === 'bottlenecks') await renderBottlenecks();
    } else if (tab === 'plan') {
      if (subtab === 'tasks') await renderTasks();
      else if (subtab === 'calendar') await renderCalendar();
      else if (subtab === 'meetings') await renderMeetings();
    } else if (tab === 'base') {
      if (subtab === 'wiki') await renderWiki();
      else if (subtab === 'ideas') await renderIdeas();
    } else if (tab === 'chat') {
      await renderChat();
    } else if (tab === 'system') {
      if (subtab === 'tags') await renderTags();
      else if (subtab === 'backup') await renderLogs();
    }
  }

  /* ------------------------------------------------------------------------
     9. РЕАКТОР
     ------------------------------------------------------------------------ */

  function setReactorState(newState) {
    document.body.classList.remove('state-idle', 'state-listening', 'state-alarm');
    document.body.classList.add('state-' + newState);
  }

  function updateReactorState() {
    if (state.alarmMode) setReactorState('alarm');
    else if (state.listening) setReactorState('listening');
    else setReactorState('idle');
  }

  /* ------------------------------------------------------------------------
     10. ПРОЕКТЫ
     ------------------------------------------------------------------------ */

  async function renderProjects() {
    const container = DOM.projectsList;
    if (!container) return;
    const projects = await window.JarvisStorage.getAll('projects');
    const tasks = await window.JarvisStorage.getAll('tasks');

    if (!projects.length) {
      container.innerHTML = '<div class="empty-state">Проектов пока нет. Создайте первый.</div>';
      return;
    }

    const html = projects.map(function (p) {
      const pTasks = tasks.filter(function (t) { return t.projectId === p.id; });
      const done = pTasks.filter(function (t) { return t.done; }).length;
      const total = pTasks.length;
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      const pClass = progressClass(pct);
      const overdue = pTasks.filter(function (t) { return !t.done && isOverdue(t.deadline); }).length;

      let nearest = null;
      for (let i = 0; i < pTasks.length; i++) {
        const t = pTasks[i];
        if (t.done || !t.deadline) continue;
        const ts = new Date(t.deadline).getTime();
        if (isNaN(ts)) continue;
        if (nearest === null || ts < nearest) nearest = ts;
      }
      const nearestLabel = nearest !== null ? formatDate(new Date(nearest).toISOString()) : '—';

      return (
        '<div class="project-card" data-project-id="' + escapeHtml(p.id) + '">' +
          '<div class="project-card-header">' +
            '<div>' +
              '<div class="project-name">' + escapeHtml(p.name || 'Без названия') + '</div>' +
              (p.dept ? '<div class="project-dept">' + escapeHtml(p.dept) + '</div>' : '') +
            '</div>' +
            '<div class="project-percent ' + pClass + '">' + pct + '%</div>' +
          '</div>' +
          '<div class="progress-bar ' + pClass + '">' +
            '<div class="progress-fill" style="width:' + pct + '%"></div>' +
          '</div>' +
          '<div class="project-meta">' +
            '<span>' + done + '/' + total + ' задач</span>' +
            '<span>Ближайший: ' + escapeHtml(nearestLabel) + '</span>' +
            '<span>' + overdue + ' просрочено</span>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    container.innerHTML = html;
  }

  async function openProjectDetail(projectId) {
    state.currentProjectId = projectId;
    const project = await window.JarvisStorage.get('projects', projectId);
    if (!project) { toast('Проект не найден', 'error'); return; }
    DOM.projectDetailTitle.textContent = project.name || 'Проект';
    await renderProjectDetailBody(projectId);
    DOM.projectDetail.classList.remove('hidden');
    window.JarvisAudio.click();
  }

  function closeProjectDetail() {
    state.currentProjectId = null;
    DOM.projectDetail.classList.add('hidden');
    window.JarvisAudio.click();
  }

  async function renderProjectDetailBody(projectId) {
    const project = await window.JarvisStorage.get('projects', projectId);
    if (!project) { DOM.projectDetailBody.innerHTML = '<div class="empty-state">Проект не найден</div>'; return; }
    const allTasks = await window.JarvisStorage.getAll('tasks');
    const tasks = allTasks.filter(function (t) { return t.projectId === projectId; });
    const done = tasks.filter(function (t) { return t.done; }).length;
    const total = tasks.length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    const pClass = progressClass(pct);
    const overdue = tasks.filter(function (t) { return !t.done && isOverdue(t.deadline); }).length;

    let html = '';
    html += '<div class="analytics-card">' + renderDonut(pct) +
      '<div class="analytics-card-info">' +
        '<div class="analytics-card-title">Прогресс проекта</div>' +
        '<div class="analytics-card-sub">' + done + ' из ' + total + ' задач' +
          (overdue ? ', ' + overdue + ' просрочено' : '') + '</div>' +
      '</div>' +
    '</div>';
    html += '<div class="progress-bar ' + pClass + '">' +
      '<div class="progress-fill" style="width:' + pct + '%"></div>' +
    '</div>';
    if (project.description) {
      html += '<p style="font-size:13px;color:var(--text-dim)">' + escapeHtml(project.description) + '</p>';
    }
    html += '<button class="action-btn" data-add-task-for-project="' + escapeHtml(projectId) + '" style="margin-top:8px">+ Новая задача в проект</button>';
    html += '<div class="section-title" style="margin-top:16px">Задачи</div>';
    if (!tasks.length) {
      html += '<div class="empty-state">Задач пока нет</div>';
    } else {
      const sorted = tasks.slice().sort(function (a, b) {
        if (a.done !== b.done) return a.done ? 1 : -1;
        return (a.deadline || '9999') < (b.deadline || '9999') ? -1 : 1;
      });
      html += '<div class="tasks-list">';
      for (let i = 0; i < sorted.length; i++) html += renderTaskItem(sorted[i], { showProjectBadge: false });
      html += '</div>';
    }
    DOM.projectDetailBody.innerHTML = html;
  }

  function renderTaskItem(t, opts) {
    const o = opts || {};
    const doneClass = t.done ? 'done' : '';
    const priorityClass = t.priority === 'high' ? 'priority-high' : t.priority === 'low' ? 'priority-low' : 'priority-medium';
    const priorityLabel = t.priority === 'high' ? 'Высокий' : t.priority === 'low' ? 'Низкий' : 'Средний';

    let deadlineHtml = '';
    if (t.deadline) {
      const color = isOverdue(t.deadline) && !t.done ? 'var(--coral)' : 'inherit';
      deadlineHtml = '<span style="color:' + color + '">📅 ' + escapeHtml(formatDate(t.deadline)) + '</span>';
    }

    let projectBadge = '';
    if (o.showProjectBadge && t.projectId && o.projectsMap && o.projectsMap[t.projectId]) {
      projectBadge = '<span class="task-project-badge" title="' + escapeHtml(o.projectsMap[t.projectId].name) + '">📁 ' + escapeHtml(o.projectsMap[t.projectId].name) + '</span>';
    }

    let tipHtml = '';
    if (t.tip) {
      const tipContent = Array.isArray(t.tip)
        ? '<ol>' + t.tip.map(function (s) { return '<li>' + escapeHtml(s) + '</li>'; }).join('') + '</ol>'
        : '<p>' + escapeHtml(t.tip) + '</p>';
      tipHtml =
        '<button class="jarvis-tip-toggle" data-tip-toggle="' + escapeHtml(t.id) + '">💡 Совет Джарвиса</button>' +
        '<div class="jarvis-tip-body hidden" data-tip-body="' + escapeHtml(t.id) + '">' +
          tipContent +
          '<button class="action-btn" style="margin-top:8px;padding:6px 10px;font-size:10px;width:auto" data-save-wiki="' + escapeHtml(t.id) + '">💾 Сохранить в Wiki</button>' +
        '</div>';
    }

    const actionsHtml =
      '<div class="task-item-actions">' +
        '<button class="task-action-btn" data-task-edit="' + escapeHtml(t.id) + '" title="Редактировать">📝 Изменить</button>' +
        '<button class="task-action-btn" data-task-speak="' + escapeHtml(t.id) + '" title="Озвучить">🔊 Озвучить</button>' +
        '<button class="discuss-btn" data-task-discuss="' + escapeHtml(t.id) + '" title="Обсудить с Джарвисом">🎙 Обсудить</button>' +
        '<button class="task-action-btn danger" data-task-delete="' + escapeHtml(t.id) + '" title="Удалить">🗑</button>' +
      '</div>';

    return (
      '<div class="task-item ' + doneClass + '" data-task-id="' + escapeHtml(t.id) + '">' +
        '<button class="task-checkbox ' + (t.done ? 'checked' : '') + '" data-task-toggle="' + escapeHtml(t.id) + '" aria-label="Отметить задачу">' + (t.done ? '✓' : '') + '</button>' +
        '<div class="task-body">' +
          '<div class="task-title">' + escapeHtml(t.title || '') + '</div>' +
          '<div class="task-meta">' +
            (t.priority ? '<span class="task-priority ' + priorityClass + '">' + priorityLabel + '</span>' : '') +
            deadlineHtml +
            projectBadge +
          '</div>' +
          tipHtml +
          actionsHtml +
        '</div>' +
      '</div>'
    );
  }

  async function toggleTask(taskId) {
    const task = await window.JarvisStorage.get('tasks', taskId);
    if (!task) return;
    task.done = !task.done;
    task.updatedAt = window.JarvisStorage.nowISO();
    await window.JarvisStorage.put('tasks', task);
    if (task.done) window.JarvisAudio.success(); else window.JarvisAudio.click();
    if (state.currentProjectId) await renderProjectDetailBody(state.currentProjectId);
    await refreshCurrentPanel();
  }

  async function deleteCurrentProject() {
    if (!state.currentProjectId) return;
    const project = await window.JarvisStorage.get('projects', state.currentProjectId);
    if (!project) return;
    let confirmed = false;
    try { confirmed = window.confirm('Удалить проект "' + (project.name || '') + '" и все его задачи и встречи?'); }
    catch (_) { confirmed = true; }
    if (!confirmed) return;

    const tasks = await window.JarvisStorage.getAll('tasks');
    const projectTasks = tasks.filter(function (t) { return t.projectId === state.currentProjectId; });
    for (let i = 0; i < projectTasks.length; i++) {
      await window.JarvisStorage.remove('tasks', projectTasks[i].id);
    }
    const meetings = await window.JarvisStorage.getAll('meetings');
    const projectMeetings = meetings.filter(function (m) { return m.projectId === state.currentProjectId; });
    for (let i = 0; i < projectMeetings.length; i++) {
      await window.JarvisStorage.remove('meetings', projectMeetings[i].id);
    }
    await window.JarvisStorage.remove('projects', state.currentProjectId);
    closeProjectDetail();
    window.JarvisAudio.success();
    toast('Проект удалён', 'success');
    log('info', 'Удалён проект: ' + (project.name || ''));
    await renderProjects();
  }

  /* ------------------------------------------------------------------------
     11. ЗАДАЧИ (список, фильтры, модалка)
     ------------------------------------------------------------------------ */

  async function populateTaskFilters() {
    const projects = await window.JarvisStorage.getAll('projects');
    if (DOM.tasksFilterProject) {
      const current = DOM.tasksFilterProject.value || '';
      DOM.tasksFilterProject.innerHTML = '<option value="">Все проекты</option>';
      projects.forEach(function (p) {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = p.name || 'Без названия';
        DOM.tasksFilterProject.appendChild(opt);
      });
      DOM.tasksFilterProject.value = current;
    }
    if (DOM.selectTaskProject) {
      const current = DOM.selectTaskProject.value || '';
      DOM.selectTaskProject.innerHTML = '<option value="">— Без проекта —</option>';
      projects.forEach(function (p) {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = p.name || 'Без названия';
        DOM.selectTaskProject.appendChild(opt);
      });
      DOM.selectTaskProject.value = current;
    }
  }

  async function renderTasks() {
    const container = DOM.tasksList;
    if (!container) return;
    const projects = await window.JarvisStorage.getAll('projects');
    const projectsMap = {};
    projects.forEach(function (p) { projectsMap[p.id] = p; });

    let tasks = await window.JarvisStorage.getAll('tasks');

    if (state.alarmMode) {
      tasks = tasks.filter(function (t) {
        return !t.done && (t.priority === 'high' || isOverdue(t.deadline) || isDueSoon(t.deadline));
      });
    }

    const f = state.taskFilters;
    if (f.search) {
      const s = f.search.toLowerCase();
      tasks = tasks.filter(function (t) {
        return (t.title || '').toLowerCase().indexOf(s) !== -1 ||
               (t.description || '').toLowerCase().indexOf(s) !== -1;
      });
    }
    if (f.projectId) {
      tasks = tasks.filter(function (t) { return t.projectId === f.projectId; });
    }
    if (f.priority) {
      tasks = tasks.filter(function (t) { return t.priority === f.priority; });
    }
    if (f.status === 'active') {
      tasks = tasks.filter(function (t) { return !t.done; });
    } else if (f.status === 'done') {
      tasks = tasks.filter(function (t) { return !!t.done; });
    }

    if (!tasks.length) {
      container.innerHTML = '<div class="empty-state">Задач нет' + (state.alarmMode ? ' (тревожный режим)' : '') + '</div>';
      return;
    }

    const prioMap = { high: 0, medium: 1, low: 2 };
    tasks.sort(function (a, b) {
      if (a.done !== b.done) return a.done ? 1 : -1;
      const pa = prioMap[a.priority] !== undefined ? prioMap[a.priority] : 1;
      const pb = prioMap[b.priority] !== undefined ? prioMap[b.priority] : 1;
      if (pa !== pb) return pa - pb;
      return (a.deadline || '9999') < (b.deadline || '9999') ? -1 : 1;
    });

    container.innerHTML = tasks.map(function (t) {
      return renderTaskItem(t, { showProjectBadge: true, projectsMap: projectsMap });
    }).join('');
  }

  /* --- Модалка редактирования задачи --- */

  async function openTaskModal(taskId, opts) {
    const o = opts || {};
    await populateTaskFilters();

    DOM.modalTitle.textContent = taskId ? 'Редактировать задачу' : 'Новая задача';
    DOM.formManualInput.classList.add('hidden');
    DOM.formNewProject.classList.add('hidden');
    DOM.formTaskEdit.classList.remove('hidden');
    DOM.modalInput.classList.remove('hidden');

    DOM.inputTaskId.value = '';
    DOM.inputTaskTitle.value = '';
    DOM.selectTaskProject.value = o.projectId || '';
    DOM.selectTaskPriority.value = 'medium';
    DOM.inputTaskDeadline.value = '';
    DOM.textareaTaskTip.value = '';
    DOM.btnTaskDelete.style.display = 'none';

    if (taskId) {
      const task = await window.JarvisStorage.get('tasks', taskId);
      if (task) {
        DOM.inputTaskId.value = task.id;
        DOM.inputTaskTitle.value = task.title || '';
        DOM.selectTaskProject.value = task.projectId || '';
        DOM.selectTaskPriority.value = task.priority || 'medium';
        if (task.deadline) {
          try {
            const d = new Date(task.deadline);
            const yyyy = d.getFullYear();
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');
            const hh = String(d.getHours()).padStart(2, '0');
            const mi = String(d.getMinutes()).padStart(2, '0');
            DOM.inputTaskDeadline.value = yyyy + '-' + mm + '-' + dd + 'T' + hh + ':' + mi;
          } catch (_) {}
        }
        if (Array.isArray(task.tip)) {
          DOM.textareaTaskTip.value = task.tip.join('\n');
        } else if (typeof task.tip === 'string') {
          DOM.textareaTaskTip.value = task.tip;
        }
        DOM.btnTaskDelete.style.display = '';
      }
    }

    setTimeout(function () { DOM.inputTaskTitle.focus(); }, 100);
  }

  function closeModal() {
    DOM.modalInput.classList.add('hidden');
  }

  async function handleTaskSubmit(event) {
    event.preventDefault();
    const id = DOM.inputTaskId.value;
    const title = DOM.inputTaskTitle.value.trim();
    if (!title) { toast('Введите название', 'error'); return; }
    const projectId = DOM.selectTaskProject.value || null;
    const priority = DOM.selectTaskPriority.value || 'medium';
    let deadline = null;
    if (DOM.inputTaskDeadline.value) {
      try {
        const d = new Date(DOM.inputTaskDeadline.value);
        if (!isNaN(d.getTime())) deadline = d.toISOString();
      } catch (_) {}
    }
    const tipLines = DOM.textareaTaskTip.value.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    const tip = tipLines.length > 0 ? tipLines : null;

    if (id) {
      const task = await window.JarvisStorage.get('tasks', id);
      if (!task) { toast('Задача не найдена', 'error'); return; }
      task.title = title;
      task.projectId = projectId;
      task.priority = priority;
      task.deadline = deadline;
      task.tip = tip;
      task.updatedAt = window.JarvisStorage.nowISO();
      await window.JarvisStorage.put('tasks', task);
      toast('Задача обновлена', 'success');
      log('info', 'Задача обновлена: ' + title);
    } else {
      const task = {
        id: window.JarvisStorage.genId(),
        projectId: projectId,
        title: title,
        description: '',
        done: false,
        priority: priority,
        deadline: deadline,
        tip: tip,
        createdAt: window.JarvisStorage.nowISO(),
        updatedAt: window.JarvisStorage.nowISO()
      };
      await window.JarvisStorage.put('tasks', task);
      toast('Задача создана', 'success');
      log('info', 'Создана задача: ' + title);
    }

    closeModal();
    window.JarvisAudio.success();
    await refreshCurrentPanel();
    if (state.currentProjectId) await renderProjectDetailBody(state.currentProjectId);
  }

  async function deleteTaskById(taskId) {
    if (!taskId) return;
    let confirmed = false;
    try { confirmed = window.confirm('Удалить задачу?'); } catch (_) { confirmed = true; }
    if (!confirmed) return;
    await window.JarvisStorage.remove('tasks', taskId);
    toast('Задача удалена', 'success');
    window.JarvisAudio.click();
    log('info', 'Удалена задача: ' + taskId);
    closeModal();
    await refreshCurrentPanel();
    if (state.currentProjectId) await renderProjectDetailBody(state.currentProjectId);
  }

  /* --- Озвучка задачи --- */

  async function speakTaskById(taskId) {
    const task = await window.JarvisStorage.get('tasks', taskId);
    if (!task) return;
    let text = 'Задача: ' + (task.title || '');
    if (task.deadline) text += '. Дедлайн: ' + formatDate(task.deadline);
    if (task.priority) {
      const prio = task.priority === 'high' ? 'высокий приоритет' : task.priority === 'low' ? 'низкий приоритет' : 'средний приоритет';
      text += '. ' + prio;
    }
    if (task.tip) {
      const steps = Array.isArray(task.tip) ? task.tip : [String(task.tip)];
      if (steps.length) {
        text += '. Совет: ' + steps.slice(0, 3).join('. ');
      }
    }
    speakText(text);
    toast('🔊 Озвучиваю задачу...', 'info', 2000);
  }

  /* ------------------------------------------------------------------------
     12. ВСТРЕЧИ (CRM)
     ------------------------------------------------------------------------ */

  async function renderMeetings() {
    const container = DOM.meetingsContent;
    if (!container) return;
    const meetings = await window.JarvisStorage.getAll('meetings');
    if (!meetings.length) { container.innerHTML = '<div class="empty-state">Встреч нет</div>'; return; }
    meetings.sort(function (a, b) { return (a.date || '9999') < (b.date || '9999') ? -1 : 1; });
    container.innerHTML = meetings.map(function (m) {
      return (
        '<div class="meeting-item" data-meeting-id="' + escapeHtml(m.id) + '">' +
          '<div class="task-title">' + escapeHtml(m.title || '') + '</div>' +
          (m.topic ? '<div style="font-size:12px;color:var(--text-dim);margin-top:4px">' + escapeHtml(m.topic) + '</div>' : '') +
          '<div class="task-meta">' +
            (m.date ? '<span>📅 ' + escapeHtml(formatDate(m.date)) + '</span>' : '') +
            (m.participants && m.participants.length ? '<span>👥 ' + escapeHtml(m.participants.join(', ')) + '</span>' : '') +
          '</div>' +
          (m.lastSummary ? '<div style="font-size:12px;color:var(--text-dim);margin-top:8px"><strong style="color:var(--lime)">Итоги:</strong> ' + escapeHtml(m.lastSummary) + '</div>' : '') +
          (m.openQuestions && m.openQuestions.length ? '<div style="font-size:12px;color:var(--amber);margin-top:6px"><strong>Вопросы:</strong> ' + m.openQuestions.map(escapeHtml).join('; ') + '</div>' : '') +
          '<button class="action-btn" style="margin-top:10px;padding:8px 12px;font-size:10px" data-meeting-report="' + escapeHtml(m.id) + '">📧 Черновик отчёта</button>' +
        '</div>'
      );
    }).join('');
  }

  function generateMeetingReport(meeting) {
    const subject = 'Отчёт по встрече: ' + (meeting.title || '');
    const lines = [
      'Тема: ' + (meeting.topic || meeting.title || '—'),
      'Дата: ' + (formatDate(meeting.date) || '—'),
      'Участники: ' + ((meeting.participants || []).join(', ') || '—'),
      '',
      'Итоги прошлых обсуждений:',
      meeting.lastSummary || '—',
      '',
      'Открытые вопросы:',
      (meeting.openQuestions || []).map(function (q, i) { return (i + 1) + '. ' + q; }).join('\n') || '—',
      '',
      'Обсуждение:',
      '[ваши заметки]',
      '',
      'Решения:',
      '[решения]',
      '',
      'Следующие шаги:',
      '[ ] ...'
    ];
    return { subject: subject, body: lines.join('\n') };
  }

  async function handleMeetingReport(meetingId) {
    const meeting = await window.JarvisStorage.get('meetings', meetingId);
    if (!meeting) return;
    const report = generateMeetingReport(meeting);
    const mailto = 'mailto:?subject=' + encodeURIComponent(report.subject) + '&body=' + encodeURIComponent(report.body);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText('Тема: ' + report.subject + '\n\n' + report.body);
        toast('Отчёт скопирован в буфер', 'success', 3000);
      }
    } catch (_) { toast('Не удалось скопировать отчёт', 'warn'); }
    setTimeout(function () { try { window.location.href = mailto; } catch (_) {} }, 400);
  }

  /* ------------------------------------------------------------------------
     13. КАЛЕНДАРЬ
     ------------------------------------------------------------------------ */

  function getEventsMap(tasks, meetings) {
    const map = {};
    tasks.forEach(function (t) {
      if (!t.deadline) return;
      const key = dateKeyFromIso(t.deadline);
      if (!key) return;
      if (!map[key]) map[key] = [];
      map[key].push({ type: 'task', id: t.id, title: t.title, date: t.deadline, done: !!t.done, priority: t.priority, overdue: !t.done && isOverdue(t.deadline) });
    });
    meetings.forEach(function (m) {
      if (!m.date) return;
      const key = dateKeyFromIso(m.date);
      if (!key) return;
      if (!map[key]) map[key] = [];
      map[key].push({ type: 'meeting', id: m.id, title: m.title, date: m.date, topic: m.topic });
    });
    return map;
  }

  function dateKeyFromIso(iso) {
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return null;
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    } catch (_) { return null; }
  }

  function monthLabel(year, month) {
    const months = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
    return months[month] + ' ' + year;
  }

  async function renderCalendar() {
    const container = DOM.calendarContent;
    if (!container) return;

    const tasks = await window.JarvisStorage.getAll('tasks');
    const meetings = await window.JarvisStorage.getAll('meetings');
    const eventsMap = getEventsMap(tasks, meetings);

    const cal = state.calendar;
    const year = cal.year;
    const month = cal.month;
    const firstDay = new Date(year, month, 1);
    const startWeekday = (firstDay.getDay() + 6) % 7; /* Пн = 0 */
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = new Date();
    const todayKey = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    const selectedKey = cal.selectedDate || todayKey;

    let html = '';

    html +=
      '<div class="calendar-header">' +
        '<button class="calendar-nav-btn" data-calendar-nav="prev" aria-label="Предыдущий месяц">‹</button>' +
        '<div class="calendar-month-label">' + escapeHtml(monthLabel(year, month)) + '</div>' +
        '<button class="calendar-nav-btn" data-calendar-nav="next" aria-label="Следующий месяц">›</button>' +
      '</div>';

    html += '<div class="calendar-weekdays">' +
      ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(function (d) {
        return '<div class="calendar-weekday">' + d + '</div>';
      }).join('') +
    '</div>';

    html += '<div class="calendar-grid">';

    /* Пустые ячейки до 1 числа */
    for (let i = 0; i < startWeekday; i++) {
      html += '<div class="calendar-day other-month"></div>';
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      const dayEvents = eventsMap[dateKey] || [];
      const isToday = dateKey === todayKey;
      const isSelected = dateKey === selectedKey;

      let dots = '';
      if (dayEvents.length) {
        const taskEvents = dayEvents.filter(function (e) { return e.type === 'task'; });
        const meetingEvents = dayEvents.filter(function (e) { return e.type === 'meeting'; });
        const maxDots = 4;
        let shown = 0;
        taskEvents.slice(0, maxDots).forEach(function (e) {
          const cls = e.done ? 'done' : (e.overdue ? 'task overdue' : 'task');
          dots += '<span class="calendar-dot ' + cls + '"></span>';
          shown++;
        });
        meetingEvents.slice(0, Math.max(0, maxDots - shown)).forEach(function () {
          dots += '<span class="calendar-dot meeting"></span>';
        });
      }

      const cls = 'calendar-day' + (isToday ? ' today' : '') + (isSelected ? ' selected' : '');
      html +=
        '<button class="' + cls + '" data-calendar-day="' + dateKey + '">' +
          '<span class="calendar-day-number">' + d + '</span>' +
          (dots ? '<span class="calendar-day-dots">' + dots + '</span>' : '') +
        '</button>';
    }

    html += '</div>';

    /* Список событий выбранного дня */
    const dayEvents = eventsMap[selectedKey] || [];
    html += '<div class="calendar-events">';
    html += '<div class="calendar-events-title">' + escapeHtml(selectedKey.split('-').reverse().join('.')) + '</div>';

    if (!dayEvents.length) {
      html += '<div class="empty-state">Событий на этот день нет</div>';
    } else {
      dayEvents.sort(function (a, b) { return new Date(a.date) - new Date(b.date); });
      html += dayEvents.map(function (e) {
        const cls = 'calendar-event-item' + (e.type === 'meeting' ? ' meeting' : '') + (e.overdue ? ' overdue' : '') + (e.done ? ' done' : '');
        const icon = e.type === 'meeting' ? '👥' : (e.done ? '✅' : (e.overdue ? '⚠' : '⬜'));
        return (
          '<div class="' + cls + '">' +
            '<span class="event-time">' + escapeHtml(formatTime(e.date)) + '</span>' +
            '<span class="event-title">' + icon + ' ' + escapeHtml(e.title || '') + '</span>' +
            '<button class="task-action-btn danger" data-calendar-delete="' + e.type + ':' + escapeHtml(e.id) + '" title="Удалить">×</button>' +
          '</div>'
        );
      }).join('');
    }

    html += '</div>';

    html += '<button id="btn-calendar-add" class="action-btn calendar-add-btn">+ Добавить событие</button>';

    container.innerHTML = html;
  }

  function calendarNavigate(delta) {
    let m = state.calendar.month + delta;
    let y = state.calendar.year;
    if (m < 0) { m = 11; y--; }
    if (m > 11) { m = 0; y++; }
    state.calendar.month = m;
    state.calendar.year = y;
    renderCalendar();
  }

  function calendarSelectDay(dateKey) {
    state.calendar.selectedDate = dateKey;
    renderCalendar();
  }

  /* ------------------------------------------------------------------------
     14. WIKI / ИДЕИ
     ------------------------------------------------------------------------ */

  async function renderWiki() {
    const container = DOM.wikiList;
    if (!container) return;
    const wiki = await window.JarvisStorage.getAll('wiki');
    if (!wiki.length) { container.innerHTML = '<div class="empty-state">Wiki-решений пока нет</div>'; return; }
    container.innerHTML = wiki.map(function (w) {
      const stepsHtml = Array.isArray(w.steps) && w.steps.length
        ? '<ol style="padding-left:18px;margin-top:8px;color:var(--text-dim);font-size:13px">' +
            w.steps.map(function (s) { return '<li style="margin-bottom:3px">' + escapeHtml(s) + '</li>'; }).join('') +
          '</ol>' : '';
      const tagsHtml = w.tags && w.tags.length
        ? '<div class="task-meta" style="margin-top:8px">' +
            w.tags.map(function (t) {
              return '<span style="padding:2px 8px;border-radius:999px;border:1px solid var(--glass-border);font-size:9px">' + escapeHtml(t) + '</span>';
            }).join('') +
          '</div>' : '';
      return (
        '<div class="wiki-item" data-wiki-id="' + escapeHtml(w.id) + '">' +
          '<div class="task-title">' + escapeHtml(w.title || '') + '</div>' +
          (w.content ? '<div style="font-size:12px;color:var(--text-dim);margin-top:4px">' + escapeHtml(w.content) + '</div>' : '') +
          stepsHtml + tagsHtml +
        '</div>'
      );
    }).join('');
  }

  async function renderIdeas() {
    const container = DOM.ideasList;
    if (!container) return;
    const ideas = await window.JarvisStorage.getAll('ideas');
    if (!ideas.length) { container.innerHTML = '<div class="empty-state">Идей пока нет</div>'; return; }
    container.innerHTML = ideas.map(function (i) {
      const potential = i.potential || 'medium';
      const color = potential === 'high' ? 'var(--lime)' : potential === 'low' ? 'var(--text-muted)' : 'var(--amber)';
      const label = potential === 'high' ? 'Высокий потенциал' : potential === 'low' ? 'Низкий потенциал' : 'Средний потенциал';
      return (
        '<div class="idea-item" data-idea-id="' + escapeHtml(i.id) + '">' +
          '<div style="font-size:13px;color:var(--text);line-height:1.45">' + escapeHtml(i.text || '') + '</div>' +
          '<div class="task-meta" style="margin-top:8px">' +
            '<span class="task-priority" style="color:' + color + '">' + label + '</span>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  /* ------------------------------------------------------------------------
     15. АНАЛИТИКА / УЗКИЕ МЕСТА
     ------------------------------------------------------------------------ */

  async function renderAnalytics() {
    const container = DOM.analyticsContent;
    if (!container) return;
    const projects = await window.JarvisStorage.getAll('projects');
    const tasks = await window.JarvisStorage.getAll('tasks');
    const total = tasks.length;
    const done = tasks.filter(function (t) { return t.done; }).length;
    const overdue = tasks.filter(function (t) { return !t.done && isOverdue(t.deadline); }).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;

    const highCount = tasks.filter(function (t) { return !t.done && t.priority === 'high'; }).length;
    const medCount = tasks.filter(function (t) { return !t.done && t.priority === 'medium'; }).length;
    const lowCount = tasks.filter(function (t) { return !t.done && t.priority === 'low'; }).length;

    let html = '';
    html += '<div class="analytics-card">' + renderDonut(pct) +
      '<div class="analytics-card-info">' +
        '<div class="analytics-card-title">Общий прогресс</div>' +
        '<div class="analytics-card-sub">' + done + ' из ' + total + ' задач</div>' +
      '</div>' +
    '</div>';
    const stats = [
      { label: 'Всего задач', value: total, color: 'var(--text)' },
      { label: 'Выполнено', value: done, color: 'var(--lime)' },
      { label: 'Просрочено', value: overdue, color: overdue > 0 ? 'var(--coral)' : 'var(--text)' },
      { label: 'Проектов', value: projects.length, color: 'var(--cyan)' }
    ];
    html += '<div class="section-title" style="margin-top:16px">Статистика</div>';
    html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">';
    stats.forEach(function (s) {
      html +=
        '<div class="analytics-card" style="flex-direction:column;align-items:flex-start;gap:4px">' +
          '<div style="font-size:10px;color:var(--text-muted);letter-spacing:0.1em;text-transform:uppercase">' + escapeHtml(s.label) + '</div>' +
          '<div style="font-size:24px;font-weight:700;color:' + s.color + '">' + s.value + '</div>' +
        '</div>';
    });
    html += '</div>';

    html += '<div class="section-title" style="margin-top:16px">Активные по приоритету</div>';
    html += '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px">';
    html += '<div class="analytics-card" style="flex-direction:column;align-items:center;gap:4px"><div style="font-size:10px;color:var(--coral)">Высокий</div><div style="font-size:22px;font-weight:700;color:var(--coral)">' + highCount + '</div></div>';
    html += '<div class="analytics-card" style="flex-direction:column;align-items:center;gap:4px"><div style="font-size:10px;color:var(--amber)">Средний</div><div style="font-size:22px;font-weight:700;color:var(--amber)">' + medCount + '</div></div>';
    html += '<div class="analytics-card" style="flex-direction:column;align-items:center;gap:4px"><div style="font-size:10px;color:var(--lime)">Низкий</div><div style="font-size:22px;font-weight:700;color:var(--lime)">' + lowCount + '</div></div>';
    html += '</div>';

    if (projects.length) {
      html += '<div class="section-title" style="margin-top:20px">По проектам</div>';
      projects.forEach(function (p) {
        const pTasks = tasks.filter(function (t) { return t.projectId === p.id; });
        const pDone = pTasks.filter(function (t) { return t.done; }).length;
        const pTotal = pTasks.length;
        const pPct = pTotal > 0 ? Math.round((pDone / pTotal) * 100) : 0;
        const pClass = progressClass(pPct);
        html +=
          '<div class="analytics-card" style="flex-direction:column;align-items:stretch;gap:6px">' +
            '<div style="display:flex;justify-content:space-between;align-items:center">' +
              '<div class="analytics-card-title">' + escapeHtml(p.name || '') + '</div>' +
              '<div class="project-percent ' + pClass + '" style="font-size:14px">' + pPct + '%</div>' +
            '</div>' +
            '<div class="progress-bar ' + pClass + '"><div class="progress-fill" style="width:' + pPct + '%"></div></div>' +
          '</div>';
      });
    }
    container.innerHTML = html;
  }

  async function renderBottlenecks() {
    const container = DOM.bottlenecksContent;
    if (!container) return;
    const tasks = await window.JarvisStorage.getAll('tasks');
    const overdue = tasks.filter(function (t) { return !t.done && isOverdue(t.deadline); });
    const dueSoon = tasks.filter(function (t) { return !t.done && isDueSoon(t.deadline); });
    if (!overdue.length && !dueSoon.length) {
      container.innerHTML = '<div class="empty-state">Узких мест не обнаружено. Отличная работа!</div>';
      return;
    }
    let html = '';
    if (overdue.length) {
      html += '<div class="section-title">Просрочено</div>';
      overdue.sort(function (a, b) { return (a.deadline || '') < (b.deadline || '') ? -1 : 1; });
      overdue.forEach(function (t) {
        html +=
          '<div class="bottleneck-item">' +
            '<div class="task-title">' + escapeHtml(t.title || '') + '</div>' +
            '<div class="task-meta">' +
              '<span style="color:var(--coral)">📅 ' + escapeHtml(formatDate(t.deadline)) + '</span>' +
              '<span class="task-priority priority-high">Высокий приоритет</span>' +
            '</div>' +
          '</div>';
      });
    }
    if (dueSoon.length) {
      html += '<div class="section-title" style="margin-top:16px">Срочно (до 24ч)</div>';
      dueSoon.sort(function (a, b) { return (a.deadline || '') < (b.deadline || '') ? -1 : 1; });
      dueSoon.forEach(function (t) {
        html +=
          '<div class="bottleneck-item">' +
            '<div class="task-title">' + escapeHtml(t.title || '') + '</div>' +
            '<div class="task-meta">' +
              '<span style="color:var(--amber)">📅 ' + escapeHtml(formatDate(t.deadline)) + '</span>' +
            '</div>' +
          '</div>';
      });
    }
    container.innerHTML = html;
  }

  /* ------------------------------------------------------------------------
     16. ТЕГИ
     ------------------------------------------------------------------------ */

  async function renderTags() {
    const container = DOM.tagsList;
    if (!container) return;
    const tags = await window.JarvisStorage.getAll('tags');
    if (!tags.length) { container.innerHTML = '<div class="empty-state">Тегов пока нет</div>'; return; }
    container.innerHTML = tags.map(function (t) {
      return (
        '<div class="tag-item">' +
          '<span class="tag-name">' + escapeHtml(t.name || '') + '</span>' +
          '<button class="tag-remove" data-tag-remove="' + escapeHtml(t.id) + '" aria-label="Удалить">×</button>' +
        '</div>'
      );
    }).join('');
  }

  async function addTag() {
    const input = DOM.inputNewTag;
    if (!input) return;
    const name = input.value.trim();
    if (!name) return;
    const existing = await window.JarvisStorage.getAll('tags');
    const dup = existing.some(function (t) { return (t.name || '').toLowerCase() === name.toLowerCase(); });
    if (dup) { toast('Такой тег уже существует', 'warn'); return; }
    await window.JarvisStorage.put('tags', { id: window.JarvisStorage.genId(), name: name });
    input.value = '';
    window.JarvisAudio.success();
    await renderTags();
  }

  async function removeTag(tagId) {
    await window.JarvisStorage.remove('tags', tagId);
    window.JarvisAudio.click();
    await renderTags();
  }

  /* ------------------------------------------------------------------------
     17. ЛОГИ
     ------------------------------------------------------------------------ */

  async function renderLogs() {
    const container = DOM.logsContent;
    if (!container) return;
    const logs = await window.JarvisStorage.getLogs(50);
    if (!logs.length) { container.innerHTML = '<div class="empty-state">Логов пока нет</div>'; return; }
    container.innerHTML = logs.map(function (l) {
      const t = new Date(l.time || 0);
      const time = String(t.getHours()).padStart(2, '0') + ':' +
        String(t.getMinutes()).padStart(2, '0') + ':' +
        String(t.getSeconds()).padStart(2, '0');
      const cls = l.level === 'error' ? 'log-entry log-error' : 'log-entry';
      return '<div class="' + cls + '"><span class="log-time">' + time + '</span>' + escapeHtml(l.message || '') + '</div>';
    }).join('');
  }

  /* ------------------------------------------------------------------------
     18. БРИФИНГ
     ------------------------------------------------------------------------ */

  async function openBriefing() {
    window.JarvisAudio.briefingStart();

    const meetings = await window.JarvisStorage.getAll('meetings');
    const projects = await window.JarvisStorage.getAll('projects');
    const validIds = new Set(projects.map(function (p) { return p.id; }));

    const now = Date.now();
    const upcoming = meetings
      .filter(function (m) {
        if (m.projectId && !validIds.has(m.projectId)) return false;
        return m.date && new Date(m.date).getTime() >= now;
      })
      .sort(function (a, b) { return new Date(a.date) - new Date(b.date); });

    let html = '';
    let voiceText = '';

    if (!upcoming.length) {
      html =
        '<div class="briefing-block">' +
          '<div class="briefing-block-title">Встреч не запланировано</div>' +
          '<p>В ближайшее время нет запланированных встреч. Хороший момент, чтобы заняться стратегическими задачами.</p>' +
        '</div>';
      voiceText = 'Брифинг. В ближайшее время встреч не запланировано.';
    } else {
      const next = upcoming[0];
      const nextTime = new Date(next.date);
      const diff = nextTime.getTime() - now;
      const hours = Math.floor(diff / 3600000);
      const minutes = Math.floor((diff % 3600000) / 60000);

      html +=
        '<div class="briefing-block">' +
          '<div class="briefing-block-title">Ближайшая встреча</div>' +
          '<p><strong>' + escapeHtml(next.title || '') + '</strong></p>' +
          (next.topic ? '<p>' + escapeHtml(next.topic) + '</p>' : '') +
          '<p style="color:var(--cyan);font-size:11px;margin-top:4px">Через ' + hours + 'ч ' + minutes + 'м</p>' +
        '</div>';

      voiceText = 'Брифинг. Ближайшая встреча: ' + (next.title || '') + '. Через ' + hours + ' часов ' + minutes + ' минут. ';

      if (next.participants && next.participants.length) {
        html +=
          '<div class="briefing-block">' +
            '<div class="briefing-block-title">Участники</div>' +
            '<ul>' + next.participants.map(function (p) { return '<li>' + escapeHtml(p) + '</li>'; }).join('') + '</ul>' +
          '</div>';
        voiceText += 'Участники: ' + next.participants.join(', ') + '. ';
      }
      if (next.lastSummary) {
        html +=
          '<div class="briefing-block">' +
            '<div class="briefing-block-title">Итоги прошлого обсуждения</div>' +
            '<p>' + escapeHtml(next.lastSummary) + '</p>' +
          '</div>';
        voiceText += 'Итоги прошлого обсуждения: ' + next.lastSummary + '. ';
      }
      if (next.openQuestions && next.openQuestions.length) {
        html +=
          '<div class="briefing-block">' +
            '<div class="briefing-block-title">Зависшие вопросы</div>' +
            '<ul>' + next.openQuestions.map(function (q) { return '<li>' + escapeHtml(q) + '</li>'; }).join('') + '</ul>' +
          '</div>';
        voiceText += 'Зависшие вопросы: ' + next.openQuestions.join('. ') + '. ';
      }
    }

    DOM.briefingBody.innerHTML = html;
    DOM.briefingDrawer.classList.remove('hidden');
    DOM.briefingDrawer._voiceText = voiceText;
    DOM.btnBriefing.classList.add('flash');
    setTimeout(function () { DOM.btnBriefing.classList.remove('flash'); }, 1500);
  }

  function closeBriefing() {
    DOM.briefingDrawer.classList.add('hidden');
    stopSpeaking();
    window.JarvisAudio.briefingChord();
  }

  function speakBriefing() {
    const text = DOM.briefingDrawer._voiceText || '';
    if (!text) return;
    speakText(text);
    toast('🔊 Озвучиваю брифинг...', 'info', 2000);
  }

  /* ------------------------------------------------------------------------
     19. ТРЕВОЖНЫЙ РЕЖИМ
     ------------------------------------------------------------------------ */

  async function toggleAlarm() {
    state.alarmMode = !state.alarmMode;

    if (state.alarmMode) {
      DOM.btnAlarm.classList.add('active');
      window.JarvisAudio.alarmPulse();

      const allTasks = await window.JarvisStorage.getAll('tasks');
      const critical = allTasks.filter(function (t) {
        return !t.done && (t.priority === 'high' || isOverdue(t.deadline) || isDueSoon(t.deadline));
      });

      switchTab('plan');
      switchSubtab('plan', 'tasks');

      if (critical.length === 0) {
        toast('⚠ ТРЕВОЖНЫЙ РЕЖИМ: критических задач нет', 'warn', 5000);
      } else {
        toast('⚠ ТРЕВОЖНЫЙ РЕЖИМ: показаны ' + critical.length + ' критических из ' + allTasks.length, 'warn', 5000);
      }
      log('warn', 'Тревожный режим включён');
    } else {
      DOM.btnAlarm.classList.remove('active');
      window.JarvisAudio.alarmOff();
      toast('Тревожный режим отключён', 'success');
      log('info', 'Тревожный режим отключён');
    }

    updateReactorState();
    refreshCurrentPanel();
  }

  /* ------------------------------------------------------------------------
     20. РЕЕСТР ИИ-ПРОВАЙДЕРОВ
     ------------------------------------------------------------------------ */

  const AI_PROVIDERS = {
    deepseek: {
      id: 'deepseek', label: 'DeepSeek',
      keyPlaceholder: 'sk-...', keyHint: 'platform.deepseek.com/api_keys',
      description: 'DeepSeek V4.1 Flash / V4 Pro. Flash поддерживает vision и thinking-режим.',
      models: ['deepseek-flash', 'deepseek-v4-pro'],
      supportsVision: true, noKey: false,
      requiresFolderId: false, requiresProjectId: false,
      buildRequest: function (prompt, img, mime, o) {
        const messages = [];
        if (o.systemPrompt) messages.push({ role: 'system', content: o.systemPrompt });
        const userContent = [];
        if (img) {
          userContent.push({
            type: 'image_url',
            image_url: { url: 'data:' + (mime || 'image/jpeg') + ';base64,' + img }
          });
        }
        userContent.push({ type: 'text', text: prompt });
        messages.push({
          role: 'user',
          content: userContent.length === 1 && userContent[0].type === 'text' ? prompt : userContent
        });

        const body = {
          model: o.model,
          messages: messages,
          max_tokens: 2048,
          temperature: 0.7,
          stream: false
        };
        if (o.structured && !img && shouldUseJsonResponseFormat(o.model)) {
          body.response_format = { type: 'json_object' };
        }
        return {
          url: 'https://api.deepseek.com/chat/completions',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + o.apiKey },
          body: body
        };
      },
      parseResponse: function (data) {
        const c = data && data.choices;
        if (!c || !c.length) throw new Error('NO_CHOICES');
        return (c[0].message && c[0].message.content) || '';
      }
    },

    gemini: {
      id: 'gemini', label: 'Google Gemini',
      keyPlaceholder: 'AIza...', keyHint: 'aistudio.google.com/apikey',
      description: 'Google Gemini. Есть бесплатный тариф, поддерживает изображения.',
      models: [
        'gemini-3-pro-preview',
        'gemini-2.5-pro',
        'gemini-2.5-flash',
        'gemini-2.5-flash-lite',
        'gemini-2.0-flash',
        'gemini-2.0-flash-lite'
      ],
      supportsVision: true, noKey: false,
      requiresFolderId: false, requiresProjectId: false,
      buildRequest: function (prompt, img, mime, o) {
        const url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
          encodeURIComponent(o.model) + ':generateContent?key=' + encodeURIComponent(o.apiKey);
        const parts = [];
        if (img) parts.push({ inline_data: { mime_type: mime || 'image/jpeg', data: img } });
        parts.push({ text: prompt });
        const body = {
          contents: [{ role: 'user', parts: parts }],
          systemInstruction: { parts: [{ text: o.systemPrompt || '' }] }
        };
        if (o.structured && !img) {
          body.generationConfig = { responseMimeType: 'application/json' };
        }
        return {
          url: url,
          headers: { 'Content-Type': 'application/json' },
          body: body
        };
      },
      parseResponse: function (data) {
        const c = data && data.candidates;
        if (!c || !c.length) throw new Error('NO_CANDIDATES');
        const parts = (c[0].content && c[0].content.parts) || [];
        return parts.map(function (p) { return p.text || ''; }).filter(Boolean).join('\n');
      }
    },

    claude: {
      id: 'claude', label: 'Anthropic Claude',
      keyPlaceholder: 'sk-ant-...', keyHint: 'console.anthropic.com',
      description: 'Claude от Anthropic. Сильные рассуждения, поддерживает изображения.',
      models: ['claude-opus-4-5', 'claude-sonnet-4-5', 'claude-haiku-4-5', 'claude-opus-4-1'],
      supportsVision: true, noKey: false,
      requiresFolderId: false, requiresProjectId: false,
      buildRequest: function (prompt, img, mime, o) {
        const content = [];
        if (img) content.push({ type: 'image', source: { type: 'base64', media_type: mime || 'image/jpeg', data: img } });
        content.push({ type: 'text', text: prompt });
        return {
          url: 'https://api.anthropic.com/v1/messages',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': o.apiKey,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true'
          },
          body: { model: o.model, max_tokens: 2048, system: o.systemPrompt || '', messages: [{ role: 'user', content: content }] }
        };
      },
      parseResponse: function (data) {
        const c = (data && data.content) || [];
        return c.map(function (p) { return p.text || ''; }).filter(Boolean).join('\n');
      }
    },

    openai: {
      id: 'openai', label: 'OpenAI GPT',
      keyPlaceholder: 'sk-...', keyHint: 'platform.openai.com/api-keys',
      description: 'OpenAI GPT-5 / GPT-4.1 / GPT-4o. Поддерживает изображения.',
      models: ['gpt-5', 'gpt-5-mini', 'gpt-5-nano', 'gpt-4.1', 'gpt-4o-mini', 'gpt-4o'],
      supportsVision: true, noKey: false,
      requiresFolderId: false, requiresProjectId: false,
      buildRequest: function (prompt, img, mime, o) {
        const messages = [];
        if (o.systemPrompt) messages.push({ role: 'system', content: o.systemPrompt });
        const userContent = [];
        if (img) userContent.push({ type: 'image_url', image_url: { url: 'data:' + (mime || 'image/jpeg') + ';base64,' + img } });
        userContent.push({ type: 'text', text: prompt });
        messages.push({ role: 'user', content: userContent.length === 1 && userContent[0].type === 'text' ? prompt : userContent });

        const body = { model: o.model, messages: messages, max_tokens: 2048, temperature: 0.7 };
        if (o.structured && !img && shouldUseJsonResponseFormat(o.model)) {
          body.response_format = { type: 'json_object' };
        }
        return {
          url: 'https://api.openai.com/v1/chat/completions',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + o.apiKey },
          body: body
        };
      },
      parseResponse: function (data) {
        const c = data && data.choices;
        if (!c || !c.length) throw new Error('NO_CHOICES');
        return (c[0].message && c[0].message.content) || '';
      }
    },

    openrouter: {
      id: 'openrouter', label: 'OpenRouter',
      keyPlaceholder: 'sk-or-...', keyHint: 'openrouter.ai/keys',
      description: 'Один ключ — десятки моделей (Claude, GPT, Gemini, DeepSeek...).',
      models: [
        'anthropic/claude-sonnet-4-5',
        'openai/gpt-5-mini',
        'google/gemini-2.5-flash',
        'deepseek/deepseek-flash',
        'meta-llama/llama-3.3-70b-instruct'
      ],
      supportsVision: true, noKey: false,
      requiresFolderId: false, requiresProjectId: false,
      buildRequest: function (prompt, img, mime, o) {
        const messages = [];
        if (o.systemPrompt) messages.push({ role: 'system', content: o.systemPrompt });
        const userContent = [];
        if (img) userContent.push({ type: 'image_url', image_url: { url: 'data:' + (mime || 'image/jpeg') + ';base64,' + img } });
        userContent.push({ type: 'text', text: prompt });
        messages.push({ role: 'user', content: userContent.length === 1 && userContent[0].type === 'text' ? prompt : userContent });

        const body = { model: o.model, messages: messages, max_tokens: 2048, temperature: 0.7 };
        if (o.structured && !img && shouldUseJsonResponseFormat(o.model)) {
          body.response_format = { type: 'json_object' };
        }
        return {
          url: 'https://openrouter.ai/api/v1/chat/completions',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + o.apiKey,
            'HTTP-Referer': 'https://jarvis.local',
            'X-Title': 'Jarvis PWA'
          },
          body: body
        };
      },
      parseResponse: function (data) {
        const c = data && data.choices;
        if (!c || !c.length) throw new Error('NO_CHOICES');
        return (c[0].message && c[0].message.content) || '';
      }
    },

    ollama: {
      id: 'ollama', label: 'Ollama (локально)',
      keyPlaceholder: 'Ключ не нужен', keyHint: 'ollama.com → ollama serve → ollama pull llama3.3',
      description: 'Локальный сервер Ollama. Работает без интернета, ключ не нужен.',
      models: ['llama3.3', 'llama3.2', 'qwen2.5', 'gemma3', 'phi4', 'mistral', 'deepseek-r1', 'llava'],
      supportsVision: false, noKey: true,
      requiresFolderId: false, requiresProjectId: false,
      buildRequest: function (prompt, img, mime, o) {
        const messages = [];
        if (o.systemPrompt) messages.push({ role: 'system', content: o.systemPrompt });
        messages.push({ role: 'user', content: prompt });
        const body = { model: o.model, messages: messages, stream: false };
        if (o.structured && !img) body.format = 'json';
        return {
          url: 'http://localhost:11434/v1/chat/completions',
          headers: { 'Content-Type': 'application/json' },
          body: body
        };
      },
      parseResponse: function (data) {
        const c = data && data.choices;
        if (!c || !c.length) throw new Error('NO_CHOICES');
        return (c[0].message && c[0].message.content) || '';
      }
    },

    yandex: {
      id: 'yandex', label: 'Яндекс (Yandex AI Studio)',
      keyPlaceholder: 'AQVN...',
      keyHint: 'console.yandex.cloud → каталог → сервисные аккаунты → API-ключ',
      description: 'Alice AI LLM, YandexGPT 5, gpt-oss. OpenAI-совместимый API, нужен folder_id.',
      models: [
        'aliceai-llm/latest',
        'aliceai-llm-flash/latest',
        'yandexgpt-5-pro/latest',
        'yandexgpt-5-lite/latest',
        'gpt-oss-20b/latest'
      ],
      supportsVision: false, noKey: false,
      requiresFolderId: true, requiresProjectId: false,
      buildRequest: function (prompt, img, mime, o) {
        const modelUri = 'gpt://' + o.folderId + '/' + o.model;
        const messages = [];
        if (o.systemPrompt) messages.push({ role: 'system', content: o.systemPrompt });
        messages.push({ role: 'user', content: prompt });
        const body = { model: modelUri, messages: messages, max_tokens: 2048, temperature: 0.7 };
        if (o.structured && !img && shouldUseJsonResponseFormat(o.model)) {
          body.response_format = { type: 'json_object' };
        }
        return {
          url: 'https://llm.api.cloud.yandex.net/v1/chat/completions',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Api-Key ' + o.apiKey,
            'X-Folder-ID': o.folderId
          },
          body: body
        };
      },
      parseResponse: function (data) {
        const c = data && data.choices;
        if (!c || !c.length) throw new Error('NO_CHOICES');
        return (c[0].message && c[0].message.content) || '';
      }
    },

    mws: {
      id: 'mws', label: 'MWS Cloud (GPT Model Hub)',
      keyPlaceholder: 'sk-...', keyHint: 'mws.ru → GPT Model Hub → API-ключ',
      description: 'MWS Cloud GPT Model Hub. Open-source модели. Нужен project_id.',
      models: [
        'qwen3.6-35b-a3b',
        'qwen3-32b',
        'qwen3-coder-480b',
        'gpt-oss-120b',
        'gpt-oss-20b',
        'deepseek-r1-distill-qwen-32b'
      ],
      supportsVision: false, noKey: false,
      requiresFolderId: false, requiresProjectId: true,
      buildRequest: function (prompt, img, mime, o) {
        const url = 'https://gpt.mwsapis.ru/projects/' +
          encodeURIComponent(o.projectId) + '/openai/v1/chat/completions';
        const messages = [];
        if (o.systemPrompt) messages.push({ role: 'system', content: o.systemPrompt });
        messages.push({ role: 'user', content: prompt });
        const body = { model: o.model, messages: messages, max_tokens: 2048, temperature: 0.7 };
        if (o.structured && !img && shouldUseJsonResponseFormat(o.model)) {
          body.response_format = { type: 'json_object' };
        }
        return {
          url: url,
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + o.apiKey },
          body: body
        };
      },
      parseResponse: function (data) {
        const c = data && data.choices;
        if (!c || !c.length) throw new Error('NO_CHOICES');
        return (c[0].message && c[0].message.content) || '';
      }
    }
  };

  /* ------------------------------------------------------------------------
     21. ЕДИНЫЙ ВЫЗОВ ИИ
     ------------------------------------------------------------------------ */

  async function callAI(prompt, imageBase64, imageMime, opts) {
    const settings = state.settings;
    const providerId = settings.activeProvider || 'deepseek';
    const provider = AI_PROVIDERS[providerId];
    if (!provider) throw new Error('UNKNOWN_PROVIDER: ' + providerId);

    const structured = !!(opts && opts.structured);

    const pSettings = (settings.providers && settings.providers[providerId]) || {};
    const apiKey = (pSettings.apiKey || '').trim();
    const model = (pSettings.model || provider.models[0] || '').trim();
    const folderId = (pSettings.folderId || '').trim();
    const projectId = (pSettings.projectId || '').trim();

    if (!apiKey && !provider.noKey) throw new Error('NO_API_KEY');
    if (provider.requiresFolderId && !folderId) throw new Error('NO_FOLDER_ID');
    if (provider.requiresProjectId && !projectId) throw new Error('NO_PROJECT_ID');
    if (imageBase64 && !provider.supportsVision) throw new Error('VISION_NOT_SUPPORTED');

    const req = provider.buildRequest(prompt, imageBase64, imageMime, {
      apiKey: apiKey,
      model: model,
      systemPrompt: (opts && opts.systemPromptOverride) || settings.systemPrompt || '',
      folderId: folderId,
      projectId: projectId,
      structured: structured
    });

    try {
      const res = await fetch(req.url, { method: 'POST', headers: req.headers, body: JSON.stringify(req.body) });

      if (!res.ok) {
        let errText = '';
        try { errText = await res.text(); } catch (_) {}
        const shortErr = errText.length > 200 ? errText.slice(0, 200) + '…' : errText;
        setApiStatus('error', 'HTTP ' + res.status);
        throw new Error('HTTP ' + res.status + ': ' + shortErr);
      }

      const data = await res.json();
      const text = provider.parseResponse(data);
      if (!text) {
        setApiStatus('error', 'Пустой ответ');
        throw new Error('EMPTY_RESPONSE');
      }
      setApiStatus('ok', 'OK');
      return text;
    } catch (err) {
      if (err.message && err.message.indexOf('HTTP') !== 0 && err.message.indexOf('EMPTY') !== 0) {
        setApiStatus('error', err.message);
      }
      throw err;
    }
  }

  async function callAIStructured(prompt) {
    const text = await callAI(prompt, null, null, { structured: true });
    let cleaned = text.trim();
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
    try { return JSON.parse(cleaned); }
    catch (e) {
      const match = cleaned.match(/\{[\s\S]*\}/);
      if (match) { try { return JSON.parse(match[0]); } catch (e2) {} }
      throw new Error('INVALID_JSON');
    }
  }

  function hasActiveProviderKey() {
    const providerId = state.settings.activeProvider || 'deepseek';
    const provider = AI_PROVIDERS[providerId];
    if (!provider) return false;
    const p = (state.settings.providers && state.settings.providers[providerId]) || {};
    if (provider.noKey) return true;
    if (!(p.apiKey || '').trim()) return false;
    if (provider.requiresFolderId && !(p.folderId || '').trim()) return false;
    if (provider.requiresProjectId && !(p.projectId || '').trim()) return false;
    return true;
  }

  function activeProviderSupportsVision() {
    const providerId = state.settings.activeProvider || 'deepseek';
    const provider = AI_PROVIDERS[providerId];
    return !!(provider && provider.supportsVision);
  }

  function populateProviderSelect() {
    if (!DOM.selectProvider) return;
    DOM.selectProvider.innerHTML = '';
    Object.keys(AI_PROVIDERS).forEach(function (id) {
      const p = AI_PROVIDERS[id];
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = p.label;
      DOM.selectProvider.appendChild(opt);
    });
    DOM.selectProvider.value = state.settings.activeProvider || 'deepseek';
    fillProviderUI();
  }

  function fillProviderUI() {
    const providerId = DOM.selectProvider.value;
    const provider = AI_PROVIDERS[providerId];
    if (!provider) return;
    if (!state.settings.providers) state.settings.providers = {};
    if (!state.settings.providers[providerId]) state.settings.providers[providerId] = {};
    const p = state.settings.providers[providerId];

    DOM.providerHint.textContent = provider.description || '';
    DOM.inputApiKey.value = p.apiKey || '';
    DOM.inputApiKey.placeholder = provider.keyPlaceholder || 'sk-...';
    DOM.inputApiKey.disabled = !!provider.noKey;
    DOM.keyHint.textContent = provider.keyHint || '';

    if (DOM.fieldFolderId) DOM.fieldFolderId.style.display = provider.requiresFolderId ? '' : 'none';
    if (DOM.inputFolderId) DOM.inputFolderId.value = p.folderId || '';

    if (DOM.fieldProjectId) DOM.fieldProjectId.style.display = provider.requiresProjectId ? '' : 'none';
    if (DOM.inputProjectId) DOM.inputProjectId.value = p.projectId || '';

    DOM.selectModel.innerHTML = '';
    let modelFound = false;
    provider.models.forEach(function (m) {
      const opt = document.createElement('option');
      opt.value = m;
      opt.textContent = m;
      if (m === p.model) modelFound = true;
      DOM.selectModel.appendChild(opt);
    });
    if (p.model && !modelFound) {
      const opt = document.createElement('option');
      opt.value = p.model;
      opt.textContent = p.model + ' (сохранённая)';
      DOM.selectModel.appendChild(opt);
    }
    DOM.selectModel.value = p.model || provider.models[0] || '';

    let hint = provider.supportsVision
      ? '✓ Поддерживает изображения'
      : '✗ Без изображений — фото пойдёт через локальный OCR';
    if (provider.requiresFolderId) hint += ' · Требуется Folder ID';
    if (provider.requiresProjectId) hint += ' · Требуется Project ID';
    DOM.modelHint.textContent = hint;
  }

  function handleProviderChange() {
    const oldProviderId = state.settings.activeProvider;
    const oldProvider = AI_PROVIDERS[oldProviderId];
    if (oldProviderId && oldProvider) {
      if (!state.settings.providers) state.settings.providers = {};
      const pSettings = {
        apiKey: (DOM.inputApiKey.value || '').trim(),
        model: DOM.selectModel.value
      };
      if (oldProvider.requiresFolderId) pSettings.folderId = (DOM.inputFolderId.value || '').trim();
      if (oldProvider.requiresProjectId) pSettings.projectId = (DOM.inputProjectId.value || '').trim();
      state.settings.providers[oldProviderId] = pSettings;
    }
    state.settings.activeProvider = DOM.selectProvider.value;
    fillProviderUI();
    showTestResult('', '');
    window.JarvisAudio.tabSwitch();
  }

  /* ------------------------------------------------------------------------
     22. ОФЛАЙН-ПАРСЕР (с автоопределением проекта)
     ------------------------------------------------------------------------ */

  function _parseDeadline(line, now) {
    const dayOffsets = [
      { re: /завтра/i, offset: 1 },
      { re: /послезавтра/i, offset: 2 },
      { re: /сегодня/i, offset: 0 }
    ];
    for (let i = 0; i < dayOffsets.length; i++) {
      if (dayOffsets[i].re.test(line)) {
        const d = new Date(now);
        d.setDate(d.getDate() + dayOffsets[i].offset);
        const tm = line.match(/в\s+(\d{1,2})[:.](\d{2})/);
        if (tm) d.setHours(parseInt(tm[1], 10), parseInt(tm[2], 10), 0, 0);
        else d.setHours(18, 0, 0, 0);
        return d.toISOString();
      }
    }
    const weekdays = [
      { name: 'понедельник', day: 1 }, { name: 'вторник', day: 2 },
      { name: 'среду', day: 3 }, { name: 'четверг', day: 4 },
      { name: 'пятницу', day: 5 }, { name: 'субботу', day: 6 },
      { name: 'воскресенье', day: 0 }
    ];
    for (let i = 0; i < weekdays.length; i++) {
      if (new RegExp(weekdays[i].name, 'i').test(line)) {
        const d = new Date(now);
        let diff = weekdays[i].day - d.getDay();
        if (diff <= 0) diff += 7;
        d.setDate(d.getDate() + diff);
        d.setHours(18, 0, 0, 0);
        return d.toISOString();
      }
    }
    const tm = line.match(/в\s+(\d{1,2})[:.](\d{2})/);
    if (tm) {
      const d = new Date(now);
      d.setHours(parseInt(tm[1], 10), parseInt(tm[2], 10), 0, 0);
      if (d.getTime() < now.getTime()) d.setDate(d.getDate() + 1);
      return d.toISOString();
    }
    return null;
  }

  /**
   * Автоопределение проекта по тексту задачи.
   * Ищет название проекта (case-insensitive) во всём тексте.
   * Возвращает id проекта или null.
   */
  function autoDetectProject(text, projects) {
    if (!text || !projects || !projects.length) return null;
    const lower = text.toLowerCase();
    let best = null;
    let bestLen = 0;
    for (let i = 0; i < projects.length; i++) {
      const p = projects[i];
      if (!p.name) continue;
      const nameLower = p.name.toLowerCase();
      if (nameLower.length < 3) continue;
      if (lower.indexOf(nameLower) !== -1 && nameLower.length > bestLen) {
        best = p.id;
        bestLen = nameLower.length;
      }
    }
    return best;
  }

  async function offlineParse(text) {
    const projects = await window.JarvisStorage.getAll('projects');
    const tasks = [];
    const meetings = [];
    if (!text) return { tasks: tasks, meetings: meetings };

    const lines = text.split(/[.\n;!?]+/).map(function (l) { return l.trim(); }).filter(Boolean);
    const now = new Date();

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line || line.length < 3) continue;

      const isMeeting = /встреч|созвон|звонок|митинг|переговор|собеседован/i.test(line);

      let projectId = autoDetectProject(line, projects);
      if (!projectId && i === 0) {
        /* Иногда проект указан отдельным блоком в начале — попробуем весь текст */
        projectId = autoDetectProject(text, projects);
      }

      const deadline = _parseDeadline(line, now);
      let priority = 'medium';
      if (/\b(срочно|важно|критично|asap|high)\b/i.test(line)) priority = 'high';
      else if (/\b(низкий|потом|неважно|low)\b/i.test(line)) priority = 'low';

      if (isMeeting) {
        meetings.push({
          title: line,
          topic: line,
          participants: [],
          date: deadline || window.JarvisStorage.nowISO(),
          projectId: projectId
        });
      } else {
        tasks.push({
          title: line,
          priority: priority,
          deadline: deadline,
          projectId: projectId,
          action: 'create'
        });
      }
    }
    return { tasks: tasks, meetings: meetings };
  }

  /* ------------------------------------------------------------------------
     23. ПРИМЕНЕНИЕ ЗАДАЧ + ВСТРЕЧ
     ------------------------------------------------------------------------ */

  async function applyParsedTasks(parsed) {
    const existingTasks = await window.JarvisStorage.getAll('tasks');
    const existingProjects = await window.JarvisStorage.getAll('projects');
    const existingMeetings = await window.JarvisStorage.getAll('meetings');

    const taskList = parsed && Array.isArray(parsed.tasks) ? parsed.tasks : [];
    const meetingList = parsed && Array.isArray(parsed.meetings) ? parsed.meetings : [];
    let created = 0, updated = 0;

    for (let i = 0; i < meetingList.length; i++) {
      const m = meetingList[i];
      if (!m || !m.title) continue;
      const dup = existingMeetings.find(function (em) {
        return similarity((em.title || '').toLowerCase(), m.title.toLowerCase()) > 0.6;
      });
      if (dup) continue;
      const newMeeting = {
        id: window.JarvisStorage.genId(),
        title: m.title,
        topic: m.topic || m.title,
        participants: m.participants || [],
        date: m.date || window.JarvisStorage.nowISO(),
        lastSummary: m.lastSummary || '',
        openQuestions: m.openQuestions || [],
        projectId: m.projectId || null,
        createdAt: window.JarvisStorage.nowISO(),
        updatedAt: window.JarvisStorage.nowISO()
      };
      await window.JarvisStorage.put('meetings', newMeeting);
      existingMeetings.push(newMeeting);
      created++;
    }

    for (let i = 0; i < taskList.length; i++) {
      const item = taskList[i];
      if (!item || !item.title) continue;
      const title = String(item.title).trim();
      if (!title) continue;

      if (item.action === 'update' && item.existingId) {
        const existing = existingTasks.find(function (t) { return t.id === item.existingId; });
        if (existing) {
          if (item.priority) existing.priority = item.priority;
          if (item.deadline !== undefined) existing.deadline = item.deadline;
          if (typeof item.done === 'boolean') existing.done = item.done;
          if (item.tip) existing.tip = item.tip;
          if (item.projectId) existing.projectId = item.projectId;
          existing.updatedAt = window.JarvisStorage.nowISO();
          await window.JarvisStorage.put('tasks', existing);
          updated++;
          continue;
        }
      }

      const matched = existingTasks.find(function (t) {
        return similarity((t.title || '').toLowerCase(), title.toLowerCase()) > 0.6;
      });
      if (matched) {
        if (item.priority) matched.priority = item.priority;
        if (item.deadline) matched.deadline = item.deadline;
        if (typeof item.done === 'boolean') matched.done = item.done;
        if (item.tip) matched.tip = item.tip;
        if (item.projectId) matched.projectId = item.projectId;
        matched.updatedAt = window.JarvisStorage.nowISO();
        await window.JarvisStorage.put('tasks', matched);
        updated++;
        continue;
      }

      let projectId = item.projectId || null;
      if (!projectId) {
        /* Автоопределение проекта */
        projectId = autoDetectProject(title, existingProjects);
      }
      if (!projectId && item.projectName) {
        const found = existingProjects.find(function (p) {
          return (p.name || '').toLowerCase().indexOf(String(item.projectName).toLowerCase()) !== -1;
        });
        if (found) projectId = found.id;
        else {
          const np = {
            id: window.JarvisStorage.genId(),
            name: String(item.projectName),
            dept: item.projectDept || '',
            description: '',
            createdAt: window.JarvisStorage.nowISO(),
            updatedAt: window.JarvisStorage.nowISO()
          };
          await window.JarvisStorage.put('projects', np);
          existingProjects.push(np);
          projectId = np.id;
        }
      }

      const newTask = {
        id: window.JarvisStorage.genId(),
        projectId: projectId,
        title: title,
        done: false,
        priority: item.priority || 'medium',
        deadline: item.deadline || null,
        tip: item.tip || null,
        createdAt: window.JarvisStorage.nowISO(),
        updatedAt: window.JarvisStorage.nowISO()
      };
      await window.JarvisStorage.put('tasks', newTask);
      existingTasks.push(newTask);
      created++;
    }

    return { created: created, updated: updated };
  }

  /* ------------------------------------------------------------------------
     24. ОБРАБОТКА ВВОДА
     ------------------------------------------------------------------------ */

  async function processUserInput(text, imageBase64, imageMime) {
    if (!text && !imageBase64) return;

    let processedText = text || '';
    if (state.settings.anonymize && processedText) {
      processedText = window.JarvisStorage.anonymizeText(processedText);
    }

    toast('Анализирую...', 'info', 2000);
    setReactorState('listening');
    let parsed = null;

    try {
      const activeId = state.settings.activeProvider || 'deepseek';
      const isLocalProvider = activeId === 'ollama';

      if (hasActiveProviderKey() && (navigator.onLine || isLocalProvider) && (processedText || imageBase64)) {
        try {
          const existingTasks = await window.JarvisStorage.getAll('tasks');
          const existingProjects = await window.JarvisStorage.getAll('projects');
          const contextTasks = existingTasks.slice(0, 50).map(function (t) {
            return { id: t.id, title: t.title, projectId: t.projectId, done: !!t.done, priority: t.priority };
          });
          const contextProjects = existingProjects.map(function (p) { return { id: p.id, name: p.name }; });

          const visionOk = !imageBase64 || activeProviderSupportsVision();
          const useImage = imageBase64 && visionOk ? imageBase64 : null;

          let prompt = 'Ты — Jarvis. Пользователь ввёл:\n"' + processedText + '"\n\n';
          if (useImage) prompt += 'Также приложено изображение. Проанализируй его и извлеки задачи/события.\n\n';
          else if (imageBase64 && !visionOk) prompt += '(Изображение приложено, но текущий провайдер его не обрабатывает — работай только с текстом.)\n\n';

          prompt +=
            'Существующие задачи:\n' + JSON.stringify(contextTasks) + '\n\n' +
            'Существующие проекты:\n' + JSON.stringify(contextProjects) + '\n\n' +
            'Извлеки задачи/события. Если это обновление существующей задачи — используй её id как existingId и action: "update". Если новая — action: "create". Если упомянут проект — обязательно укажи projectName (может быть новым — проект будет создан). Если из текста не очевидно, к какому проекту относится задача — попробуй сопоставить по смыслу с существующими проектами.\n\n' +
            'Формат ответа (строгий JSON):\n' +
            '{\n' +
            '  "tasks": [{"title":"название","projectName":"название или null","priority":"high|medium|low","deadline":"ISO-дата или null","action":"create|update","existingId":"id или null","tip":["шаг 1","шаг 2"] или null}],\n' +
            '  "meetings": [{"title":"название","topic":"тема","date":"ISO-дата","participants":["..."],"projectName":"или null"}],\n' +
            '  "reply": "краткий ответ (1-2 предложения)"\n' +
            '}';

          if (useImage) {
            const raw = await callAI(prompt, useImage, imageMime);
            let cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
            try { parsed = JSON.parse(cleaned); }
            catch (e) {
              const match = cleaned.match(/\{[\s\S]*\}/);
              if (match) parsed = JSON.parse(match[0]);
            }
          } else {
            parsed = await callAIStructured(prompt + '\n\nВерни ТОЛЬКО валидный JSON без markdown-обёртки.');
          }
        } catch (aiErr) {
          log('warn', 'AI не сработал (' + aiErr.message + '), офлайн-парсер');
          toast('ИИ недоступен (' + (aiErr.message || '').slice(0, 60) + '). Использую офлайн-парсер.', 'warn', 5000);
          parsed = null;
        }
      } else if (!hasActiveProviderKey()) {
        /* Молча — офлайн-парсер */
      }

      if (!parsed && processedText) {
        parsed = await offlineParse(processedText);
        log('info', 'Использован офлайн-парсер');
      }

      if (!parsed) {
        toast('Не удалось разобрать ввод', 'error');
        window.JarvisAudio.error();
        return;
      }

      const result = await applyParsedTasks(parsed);
      const reply = (parsed && parsed.reply) || (
        'Создано: ' + result.created + (result.updated ? '. Обновлено: ' + result.updated : '') + '.'
      );

      toast(reply, 'success', 4000);
      log('info', 'Обработка: создано ' + result.created + ', обновлено ' + result.updated);

      if (state.settings.voiceEnabled !== false) {
        speakText(reply);
      }

      await refreshCurrentPanel();
      if (state.currentProjectId) await renderProjectDetailBody(state.currentProjectId);

    } catch (err) {
      log('error', 'Ошибка обработки: ' + err.message);
      toast('Ошибка: ' + err.message, 'error', 4000);
      window.JarvisAudio.error();
    } finally {
      updateReactorState();
    }
  }

  /* ------------------------------------------------------------------------
     25. ГОЛОСОВОЙ ВВОД (длительность 60с, шумодав)
     ------------------------------------------------------------------------ */

  function isSecureContext() {
    const host = window.location.hostname;
    return window.location.protocol === 'https:' ||
           host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
  }

  function startVoice() {
    if (state.listening) return;

    if (!isSecureContext()) {
      toast('🎙 Голос работает только на HTTPS или localhost. Откройте приложение по https:// или http://localhost.', 'error', 7000);
      log('error', 'Голос: небезопасный контекст');
      return;
    }

    if (!window.JarvisAudio.recognition.available()) {
      toast('🎙 Этот браузер не поддерживает распознавание речи. Используйте Chrome / Edge / Safari — или введите текст (⌨️).', 'error', 7000);
      log('error', 'SpeechRecognition не поддерживается');
      return;
    }

    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: 'microphone' }).then(function (st) {
        if (st.state === 'denied') {
          toast('🎙 Микрофон запрещён. Разрешите в настройках браузера.', 'error', 6000);
          log('error', 'Микрофон запрещён');
          return;
        }
        _doStartVoice();
      }).catch(function () { _doStartVoice(); });
    } else {
      _doStartVoice();
    }
  }

  async function _doStartVoice() {
    /* Пробуем запросить микрофон с шумодавом, чтобы браузер применил constraints */
    if (state.settings && state.settings.noiseSuppression !== false && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true }
        });
        /* Сразу освобождаем — мы только «прогрели» настройки */
        stream.getTracks().forEach(function (t) { t.stop(); });
      } catch (_) {}
    }

    state.listening = true;
    updateReactorState();
    DOM.btnVoice.classList.add('recording');
    DOM.statusIndicator.textContent = 'СЛУШАЮ...';
    window.JarvisAudio.listenStart();

    if (state.voiceTimeout) clearTimeout(state.voiceTimeout);
    state.voiceTimeout = setTimeout(function () {
      if (state.listening) {
        toast('⏱ Время ожидания истекло (60 с)', 'warn', 2000);
        stopVoice();
      }
    }, 60000);

    _startRecognitionLoop();
  }

  function _startRecognitionLoop() {
    if (!state.listening) return;

    const ok = window.JarvisAudio.recognition.start({
      onResult: function (text, isFinal) {
        if (!isFinal && text) DOM.statusIndicator.textContent = '... ' + text.slice(-25);
        if (isFinal && text && state.listening) {
          const captured = text;
          state.listening = false;
          setTimeout(function () { _finishRecognition(captured); }, 50);
        }
      },
      onWakeWord: function () {
        log('info', 'Пробуждено слово Jarvis');
        window.JarvisAudio.success();
      },
      onError: function (err) {
        log('error', 'Recognition error: ' + err.error);
        if (err.error === 'not-allowed' || err.error === 'service-not-allowed') {
          toast('🎙 Нет доступа к микрофону. Разрешите в настройках браузера.', 'error', 6000);
          stopVoice();
          return;
        }
        if (err.error === 'network') {
          toast('🎙 Ошибка сети при распознавании', 'error', 4000);
          stopVoice();
          return;
        }
      },
      onEnd: function () {
        if (state.listening) {
          if (recognitionRestartTimer) clearTimeout(recognitionRestartTimer);
          recognitionRestartTimer = setTimeout(function () {
            recognitionRestartTimer = null;
            if (state.listening) _startRecognitionLoop();
          }, 200);
        }
      }
    });

    if (!ok) {
      log('error', 'recognition.start вернул false');
      toast('🎙 Не удалось запустить распознавание. Проверьте микрофон.', 'error', 5000);
      stopVoice();
    }
  }

  function _finishRecognition(capturedText) {
    state.listening = false;
    if (state.voiceTimeout) { clearTimeout(state.voiceTimeout); state.voiceTimeout = null; }
    if (recognitionRestartTimer) { clearTimeout(recognitionRestartTimer); recognitionRestartTimer = null; }
    updateReactorState();
    DOM.btnVoice.classList.remove('recording');
    DOM.statusIndicator.textContent = 'ГОТОВ';
    window.JarvisAudio.listenStop();
    try { window.JarvisAudio.recognition.abort(); } catch (_) {}
    if (capturedText) processUserInput(capturedText);
  }

  function stopVoice() {
    _finishRecognition(null);
  }

  function toggleVoice() {
    if (state.listening) stopVoice();
    else startVoice();
  }

  /* --- Диктовка в поле ввода (для форм) --- */

  function startDictationInto(inputEl, buttonEl) {
    if (!inputEl) return;
    if (!isSecureContext()) {
      toast('🎙 Диктовка работает только на HTTPS или localhost.', 'error', 6000);
      return;
    }
    if (!window.JarvisAudio.recognition.available()) {
      toast('🎙 Браузер не поддерживает распознавание речи.', 'error', 6000);
      return;
    }
    if (activeDictation) {
      /* Уже идёт — остановим */
      try { window.JarvisAudio.recognition.abort(); } catch (_) {}
      if (activeDictation.buttonEl) activeDictation.buttonEl.classList.remove('loading');
      activeDictation = null;
      return;
    }

    const originalText = inputEl.value || '';
    const originalPlaceholder = inputEl.placeholder;

    activeDictation = { inputEl: inputEl, buttonEl: buttonEl, originalPlaceholder: originalPlaceholder };

    if (buttonEl) {
      buttonEl.classList.add('loading');
      buttonEl.dataset.originalText = buttonEl.textContent;
      buttonEl.textContent = '⏹ Остановить диктовку';
    }

    inputEl.placeholder = '🎙 Говорите...';
    if (typeof inputEl.focus === 'function') inputEl.focus();

    let finalParts = [originalText ? originalText + ' ' : ''];

    window.JarvisAudio.recognition.start({
      onResult: function (text, isFinal) {
        if (text) {
          if (isFinal) {
            finalParts.push(text.trim() + ' ');
            inputEl.value = finalParts.join('').trim();
          } else {
            inputEl.value = (finalParts.join('') + text).trim();
          }
        }
      },
      onWakeWord: function () {},
      onError: function (err) {
        log('error', 'Dictation error: ' + err.error);
        endDictation();
      },
      onEnd: function () {
        /* Ничего не делаем — пользователь сам остановит */
      }
    });
  }

  function endDictation() {
    if (!activeDictation) return;
    const { inputEl, buttonEl } = activeDictation;
    if (buttonEl) {
      buttonEl.classList.remove('loading');
      if (buttonEl.dataset.originalText) {
        buttonEl.textContent = buttonEl.dataset.originalText;
      }
    }
    if (inputEl) {
      inputEl.placeholder = activeDictation.originalPlaceholder || '';
    }
    try { window.JarvisAudio.recognition.abort(); } catch (_) {}
    activeDictation = null;
  }

  /* ------------------------------------------------------------------------
     26. КАМЕРА + OCR + ФАЙЛЫ
     ------------------------------------------------------------------------ */

  async function loadTesseract() {
    if (window.Tesseract) return window.Tesseract;
    return new Promise(function (resolve, reject) {
      function tryLoad(url, onFail) {
        const s = document.createElement('script');
        s.src = url;
        s.onload = function () { if (window.Tesseract) resolve(window.Tesseract); else onFail(); };
        s.onerror = onFail;
        document.head.appendChild(s);
      }
      tryLoad(
        'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js',
        function () {
          tryLoad(
            'https://unpkg.com/tesseract.js@5/dist/tesseract.min.js',
            function () { reject(new Error('OCR load failed from both CDNs')); }
          );
        }
      );
    });
  }

  async function ocrImage(file) {
    const T = await loadTesseract();
    const result = await T.recognize(file, 'rus+eng');
    return (result && result.data && result.data.text) || '';
  }

  function openCamera() {
    if (!DOM.inputCamera) return;
    DOM.inputCamera.value = '';
    DOM.inputCamera.click();
  }

  async function handleCameraFile(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (!file.type || file.type.indexOf('image/') !== 0) {
      toast('Файл не является изображением', 'error');
      return;
    }

    let base64Data = null;
    try {
      const b64 = await fileToBase64(file);
      base64Data = b64.split(',')[1] || b64;
    } catch (e) {
      toast('Не удалось прочитать файл', 'error');
      return;
    }

    let caption = '';
    try {
      caption = window.prompt('Опишите, что нужно сделать с изображением (или оставьте пустым):', '') || '';
    } catch (_) { caption = ''; }

    const activeId = state.settings.activeProvider || 'deepseek';
    const provider = AI_PROVIDERS[activeId];
    const useVision = !!(provider && provider.supportsVision);

    if (!useVision) {
      toast('Распознаю текст с фото (OCR)...', 'info', 4000);
      try {
        const ocrText = await ocrImage(file);
        if (ocrText && ocrText.trim()) {
          caption = (caption ? caption + '\n' : '') + ocrText.trim();
          toast('Текст с фото распознан', 'success', 2500);
        } else {
          toast('Текст на фото не найден', 'warn', 3000);
        }
      } catch (e) {
        log('warn', 'OCR failed: ' + e.message);
        toast('OCR не сработал. Задача создана по вашему комментарию.', 'warn', 4000);
      }
      base64Data = null;
    }

    await processUserInput(
      caption || 'Проанализируй изображение и извлеки задачи.',
      base64Data,
      file.type
    );
  }

  /* --- Загрузка произвольного файла из дока --- */

  function openFilePicker() {
    if (!DOM.inputFile) return;
    DOM.inputFile.value = '';
    DOM.inputFile.click();
  }

  async function handleFileFromDevice(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    /* Если это изображение — обработаем как фото */
    if (file.type && file.type.indexOf('image/') === 0) {
      let base64Data = null;
      try {
        const b64 = await fileToBase64(file);
        base64Data = b64.split(',')[1] || b64;
      } catch (e) {
        toast('Не удалось прочитать файл', 'error');
        return;
      }
      let caption = '';
      try { caption = window.prompt('Опишите файл (или оставьте пустым):', '') || ''; } catch (_) { caption = ''; }

      const activeId = state.settings.activeProvider || 'deepseek';
      const provider = AI_PROVIDERS[activeId];
      const useVision = !!(provider && provider.supportsVision);
      if (!useVision) {
        base64Data = null;
      }
      await processUserInput(caption || 'Проанализируй изображение и извлеки задачи.', base64Data, file.type);
      return;
    }

    /* Текстовые файлы — читаем содержимое */
    const isText = file.type && (file.type.indexOf('text/') === 0 ||
      /\.(txt|md|csv|json|log|xml|yml|yaml)$/i.test(file.name || ''));
    if (isText) {
      try {
        const text = await file.text();
        await processUserInput(text.slice(0, 20000));
      } catch (e) {
        toast('Не удалось прочитать файл: ' + e.message, 'error');
      }
      return;
    }

    toast('Формат файла "' + (file.type || file.name) + '" пока не поддерживается для разбора. Откройте вкладку «Чат» и прикрепите файл там.', 'warn', 5000);
  }

  /* ------------------------------------------------------------------------
     27. ЧАТ С ИИ
     ------------------------------------------------------------------------ */

  async function renderChat() {
    const container = DOM.chatMessages;
    if (!container) return;
    const messages = await window.JarvisStorage.getChatMessages();

    if (!messages.length) {
      container.innerHTML = '<div class="chat-empty">Чат пуст. Напишите Джарвису или прикрепите файл/фото. Из сообщений можно создавать задачи.</div>';
      return;
    }

    const html = messages.map(function (m) {
      const roleClass = m.role === 'user' ? 'user' : (m.role === 'system' ? 'system' : 'assistant');
      const time = formatTimestamp(m.time);

      let attachmentsHtml = '';
      if (Array.isArray(m.attachments) && m.attachments.length) {
        attachmentsHtml = m.attachments.map(function (a) {
          if (a.type === 'image' && a.dataUrl) {
            return '<div class="chat-message-attachment"><img src="' + a.dataUrl + '" alt="' + escapeHtml(a.name || 'image') + '"></div>';
          }
          if (a.type === 'audio' && a.dataUrl) {
            return '<div class="chat-message-attachment"><audio controls src="' + a.dataUrl + '" style="max-width:220px"></audio></div>';
          }
          return '<div class="chat-message-attachment">📎 ' + escapeHtml(a.name || 'файл') + ' <small>(' + Math.round((a.size || 0) / 1024) + ' КБ)</small></div>';
        }).join('');
      }

      let actionsHtml = '';
      if (m.role === 'assistant') {
        actionsHtml =
          '<div class="chat-message-actions">' +
            '<button class="chat-action-btn" data-chat-to-task="' + escapeHtml(m.id) + '">→ В задачу</button>' +
            '<button class="chat-action-btn" data-chat-speak="' + escapeHtml(m.id) + '">🔊 Озвучить</button>' +
          '</div>';
      }

      return (
        '<div class="chat-message ' + roleClass + '" data-chat-msg-id="' + escapeHtml(m.id) + '">' +
          attachmentsHtml +
          escapeHtml(m.text || '') +
          (time ? '<span class="chat-message-time">' + escapeHtml(time) + '</span>' : '') +
          actionsHtml +
        '</div>'
      );
    }).join('');

    container.innerHTML = html;
    container.scrollTop = container.scrollHeight;
  }

  function renderChatTyping() {
    const container = DOM.chatMessages;
    if (!container) return;
    const typing = document.createElement('div');
    typing.className = 'chat-typing';
    typing.id = 'chat-typing';
    typing.innerHTML = '<span class="dot"></span><span class="dot"></span><span class="dot"></span> <span>Jarvis думает...</span>';
    container.appendChild(typing);
    container.scrollTop = container.scrollHeight;
  }

  function removeChatTyping() {
    const typing = document.getElementById('chat-typing');
    if (typing && typing.parentNode) typing.parentNode.removeChild(typing);
  }

  async function handleChatFileSelect(event) {
    const files = event.target.files;
    if (!files || !files.length) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const dataUrl = await fileToBase64(file);
        let type = 'file';
        if (file.type && file.type.indexOf('image/') === 0) type = 'image';
        else if (file.type && file.type.indexOf('audio/') === 0) type = 'audio';

        state.chat.pendingAttachments.push({
          type: type,
          name: file.name || 'file',
          mime: file.type || 'application/octet-stream',
          size: file.size || 0,
          dataUrl: dataUrl
        });
      } catch (e) {
        toast('Не удалось прочитать файл ' + (file.name || '') + ': ' + e.message, 'error');
      }
    }

    if (state.chat.pendingAttachments.length) {
      toast('Прикреплено файлов: ' + state.chat.pendingAttachments.length, 'success', 2000);
    }
    event.target.value = '';
  }

  async function sendChatMessage(text) {
    if (state.chat.busy) return;
    const trimmed = (text || '').trim();
    const attachments = state.chat.pendingAttachments.slice();

    if (!trimmed && !attachments.length) return;

    state.chat.busy = true;
    DOM.btnChatSend.disabled = true;
    state.chat.pendingAttachments = [];
    if (DOM.chatInput) DOM.chatInput.value = '';

    try {
      /* Сохраняем сообщение пользователя */
      await window.JarvisStorage.appendChatMessage({
        role: 'user',
        text: trimmed || (attachments.length ? '(вложение)' : ''),
        attachments: attachments
      });
      await renderChat();
      renderChatTyping();

      /* Собираем историю для ИИ */
      const history = await window.JarvisStorage.getChatMessages();
      const recent = history.slice(-12);

      let messagesBlock = '';
      for (let i = 0; i < recent.length; i++) {
        const m = recent[i];
        if (m.role === 'user') messagesBlock += 'Пользователь: ' + (m.text || '') + '\n';
        else if (m.role === 'assistant') messagesBlock += 'Jarvis: ' + (m.text || '') + '\n';
      }

      /* Проверяем, есть ли изображение-вложение в текущем сообщении */
      let imageBase64 = null;
      let imageMime = null;
      for (let i = 0; i < attachments.length; i++) {
        if (attachments[i].type === 'image' && attachments[i].dataUrl) {
          const match = attachments[i].dataUrl.match(/^data:([^;]+);base64,(.*)$/);
          if (match) {
            imageMime = match[1];
            imageBase64 = match[2];
            break;
          }
        }
      }

      /* Если есть вложения-файлы — добавляем описание */
      let attachmentsNote = '';
      if (attachments.length) {
        attachmentsNote = '\nПриложенные файлы: ' + attachments.map(function (a) { return a.name + ' (' + a.mime + ')'; }).join(', ');
      }

      const prompt =
        'История чата:\n' + messagesBlock + '\n' +
        'Ответь на последнее сообщение пользователя. Будь кратким и по делу.' + attachmentsNote;

      let reply = '';
      try {
        if (hasActiveProviderKey() && (navigator.onLine || (state.settings.activeProvider === 'ollama'))) {
          if (imageBase64 && activeProviderSupportsVision()) {
            reply = await callAI(prompt, imageBase64, imageMime);
          } else {
            reply = await callAI(prompt);
          }
        } else {
          reply = 'ИИ не подключён. Откройте «Система → Мозги и API» и вставьте ключ. Пока что я могу создавать задачи из вашего текста — используйте ⌨️ внизу.';
        }
      } catch (err) {
        reply = 'Ошибка ИИ: ' + (err.message || 'неизвестная');
        log('error', 'Chat AI error: ' + err.message);
      }

      removeChatTyping();
      await window.JarvisStorage.appendChatMessage({
        role: 'assistant',
        text: reply
      });
      await renderChat();

      if (state.settings.voiceEnabled !== false) {
        speakText(reply.slice(0, 600));
      }

    } catch (err) {
      removeChatTyping();
      toast('Ошибка чата: ' + err.message, 'error');
    } finally {
      state.chat.busy = false;
      DOM.btnChatSend.disabled = false;
    }
  }

  async function chatMessageToTask(msgId) {
    const messages = await window.JarvisStorage.getChatMessages();
    const msg = messages.find(function (m) { return m.id === msgId; });
    if (!msg) return;

    await openTaskModal(null);
    DOM.inputTaskTitle.value = (msg.text || '').slice(0, 500);
  }

  async function chatMessageSpeak(msgId) {
    const messages = await window.JarvisStorage.getChatMessages();
    const msg = messages.find(function (m) { return m.id === msgId; });
    if (!msg || !msg.text) return;
    speakText(msg.text.slice(0, 1000));
  }

  async function clearChat() {
    let confirmed = false;
    try { confirmed = window.confirm('Очистить историю чата?'); } catch (_) { confirmed = true; }
    if (!confirmed) return;
    await window.JarvisStorage.clearChat();
    await renderChat();
    toast('Чат очищен', 'success');
  }

  async function discussTaskWithJarvis(taskId) {
    const task = await window.JarvisStorage.get('tasks', taskId);
    if (!task) return;

    const contextLines = [];
    contextLines.push('Обсуждаем задачу: "' + (task.title || '') + '"');
    if (task.priority) contextLines.push('Приоритет: ' + task.priority);
    if (task.deadline) contextLines.push('Дедлайн: ' + formatDate(task.deadline));
    if (task.tip) {
      const steps = Array.isArray(task.tip) ? task.tip : [String(task.tip)];
      contextLines.push('Совет: ' + steps.join('; '));
    }

    await window.JarvisStorage.appendChatMessage({
      role: 'system',
      text: '📌 ' + contextLines.join(' · ') + '. Задайте вопрос Джарвису по этой задаче.'
    });

    switchTab('chat');
    await renderChat();
    if (DOM.chatInput) {
      DOM.chatInput.placeholder = 'Спросите про задачу «' + (task.title || '').slice(0, 30) + '...»';
      DOM.chatInput.focus();
    }
  }

  /* ------------------------------------------------------------------------
     28. МОДАЛЬНЫЕ ОКНА (ручной ввод, проект)
     ------------------------------------------------------------------------ */

  function openManualInput() {
    DOM.modalTitle.textContent = 'Ручной ввод';
    DOM.formManualInput.classList.remove('hidden');
    DOM.formNewProject.classList.add('hidden');
    DOM.formTaskEdit.classList.add('hidden');
    DOM.modalInput.classList.remove('hidden');
    DOM.textareaManual.value = '';
    DOM.textareaManual.placeholder = 'Например: Завтра в 10:00 встреча с Ивановым, обсудить запуск продукта. Подготовить презентацию к четвергу.';
    setTimeout(function () { DOM.textareaManual.focus(); }, 100);
  }

  function openNewProjectModal() {
    DOM.modalTitle.textContent = 'Новый проект';
    DOM.formManualInput.classList.add('hidden');
    DOM.formNewProject.classList.remove('hidden');
    DOM.formTaskEdit.classList.add('hidden');
    DOM.modalInput.classList.remove('hidden');
    DOM.inputProjectName.value = '';
    DOM.inputProjectDept.value = '';
    DOM.textareaProjectDesc.value = '';
    setTimeout(function () { DOM.inputProjectName.focus(); }, 100);
  }

  async function handleManualSubmit(event) {
    event.preventDefault();
    const text = DOM.textareaManual.value.trim();
    if (!text) return;
    closeModal();
    await processUserInput(text);
  }

  async function handleNewProjectSubmit(event) {
    event.preventDefault();
    const name = DOM.inputProjectName.value.trim();
    if (!name) { toast('Введите название проекта', 'error'); return; }
    const project = {
      id: window.JarvisStorage.genId(),
      name: name,
      dept: DOM.inputProjectDept.value.trim(),
      description: DOM.textareaProjectDesc.value.trim(),
      createdAt: window.JarvisStorage.nowISO(),
      updatedAt: window.JarvisStorage.nowISO()
    };
    await window.JarvisStorage.put('projects', project);
    closeModal();
    window.JarvisAudio.success();
    toast('Проект создан', 'success');
    log('info', 'Создан проект: ' + name);
    await renderProjects();
  }

  /* ------------------------------------------------------------------------
     29. БЭКАП
     ------------------------------------------------------------------------ */

  async function exportBackup() {
    try {
      const json = await window.JarvisStorage.exportBackup();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const date = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = 'jarvis-backup-' + date + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      window.JarvisAudio.success();
      toast('Бэкап скачан', 'success');
      log('info', 'Экспортирован бэкап');
    } catch (e) {
      toast('Ошибка экспорта: ' + e.message, 'error');
    }
  }

  async function importBackup(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = await window.JarvisStorage.importBackup(text);
      if (!result || !result.ok) {
        toast('Ошибка импорта: ' + (result ? result.error : 'unknown'), 'error');
        event.target.value = '';
        return;
      }
      window.JarvisAudio.success();
      toast('Бэкап восстановлен', 'success');
      log('info', 'Импортирован бэкап');
      await loadSettings();
      await refreshCurrentPanel();
    } catch (e) {
      toast('Ошибка импорта: ' + e.message, 'error');
    }
    event.target.value = '';
  }

  /* ------------------------------------------------------------------------
     30. ОЗВУЧКА СВОДКИ
     ------------------------------------------------------------------------ */

  async function voiceSummary() {
    const tasks = await window.JarvisStorage.getAll('tasks');
    const projects = await window.JarvisStorage.getAll('projects');
    const meetings = await window.JarvisStorage.getAll('meetings');
    const active = tasks.filter(function (t) { return !t.done; });
    const overdue = active.filter(function (t) { return isOverdue(t.deadline); });
    const dueSoon = active.filter(function (t) { return isDueSoon(t.deadline); });

    let summary = 'Сводка дня. ';
    summary += 'Активных задач: ' + active.length + '. ';
    if (overdue.length) summary += 'Просрочено: ' + overdue.length + '. ';
    if (dueSoon.length) summary += 'Срочно на сегодня: ' + dueSoon.length + '. ';
    summary += 'Проектов: ' + projects.length + '. ';

    if (overdue.length) {
      summary += 'Просрочено: ' + overdue.slice(0, 3).map(function (t) { return t.title; }).join(', ') + '. ';
    }

    const upcoming = meetings
      .filter(function (m) { return m.date && new Date(m.date).getTime() >= Date.now(); })
      .sort(function (a, b) { return new Date(a.date) - new Date(b.date); });
    if (upcoming.length) {
      summary += 'Ближайшая встреча: ' + upcoming[0].title + ', ' + formatDate(upcoming[0].date) + '. ';
    }

    speakText(summary);
    toast('🔊 Озвучиваю сводку...', 'info', 2000);
  }

  /* ------------------------------------------------------------------------
     31. НАПОМИНАНИЯ (локальные уведомления)
     ------------------------------------------------------------------------ */

  async function ensureNotificationPermission() {
    if (!('Notification' in window)) {
      toast('Уведомления не поддерживаются этим браузером', 'error');
      return false;
    }
    if (Notification.permission === 'granted') {
      toast('Уведомления уже разрешены', 'success');
      return true;
    }
    if (Notification.permission === 'denied') {
      toast('Уведомления запрещены. Разрешите их в настройках браузера.', 'error', 5000);
      return false;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        toast('Уведомления разрешены', 'success');
        return true;
      }
      toast('Уведомления не разрешены', 'warn');
      return false;
    } catch (e) {
      toast('Не удалось запросить разрешение: ' + e.message, 'error');
      return false;
    }
  }

  function showLocalNotification(title, body, tag) {
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        const opts = { body: body, tag: tag, icon: './icon.svg', badge: './icon.svg', renotify: false };
        try {
          new Notification(title, opts);
          return;
        } catch (_) {}
      }
    } catch (_) {}

    /* Fallback: баннер в UI */
    showReminderBanner(title, body);
  }

  function showReminderBanner(title, body) {
    const banner = document.createElement('div');
    banner.className = 'reminder-banner';
    banner.innerHTML = '<strong>' + escapeHtml(title) + '</strong><br>' + escapeHtml(body);
    banner.addEventListener('click', function () { banner.remove(); });
    document.body.appendChild(banner);
    setTimeout(function () {
      if (banner.parentNode) banner.parentNode.removeChild(banner);
    }, 15000);
  }

  async function checkReminders() {
    if (!state.settings || !state.settings.remindersEnabled) return;
    const minutes = state.settings.reminderMinutes || 15;
    const now = Date.now();

    try {
      const tasks = await window.JarvisStorage.getAll('tasks');
      const meetings = await window.JarvisStorage.getAll('meetings');

      for (let i = 0; i < tasks.length; i++) {
        const t = tasks[i];
        if (t.done || !t.deadline) continue;
        const dl = new Date(t.deadline).getTime();
        if (isNaN(dl)) continue;
        const diff = dl - now;
        if (diff > 0 && diff <= minutes * 60000) {
          const slot = Math.floor(dl / 60000);
          const key = 'task:' + t.id + ':' + slot;
          if (!state.reminders.shown.has(key)) {
            state.reminders.shown.add(key);
            const mins = Math.max(1, Math.round(diff / 60000));
            showLocalNotification(
              '⏰ Задача: ' + (t.title || ''),
              'Дедлайн через ' + mins + ' мин' + (t.projectId ? ' · проект' : ''),
              key
            );
            log('info', 'Напоминание о задаче: ' + (t.title || ''));
          }
        }
      }

      for (let i = 0; i < meetings.length; i++) {
        const m = meetings[i];
        if (!m.date) continue;
        const mt = new Date(m.date).getTime();
        if (isNaN(mt)) continue;
        const diff = mt - now;
        if (diff > 0 && diff <= minutes * 60000) {
          const slot = Math.floor(mt / 60000);
          const key = 'meeting:' + m.id + ':' + slot;
          if (!state.reminders.shown.has(key)) {
            state.reminders.shown.add(key);
            const mins = Math.max(1, Math.round(diff / 60000));
            showLocalNotification(
              '👥 Встреча: ' + (m.title || ''),
              'Через ' + mins + ' мин' + (m.topic ? ' · ' + m.topic : ''),
              key
            );
            log('info', 'Напоминание о встрече: ' + (m.title || ''));
          }
        }
      }
    } catch (e) {
      log('warn', 'checkReminders: ' + e.message);
    }
  }

  function startReminderLoop() {
    if (state.reminders.timer) {
      clearInterval(state.reminders.timer);
      state.reminders.timer = null;
    }
    if (!state.settings || !state.settings.remindersEnabled) return;
    state.reminders.timer = setInterval(checkReminders, 30000);
    checkReminders();
  }

  /* ------------------------------------------------------------------------
     32. SERVICE WORKER + СЕТЬ
     ------------------------------------------------------------------------ */

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol === 'file:') return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').then(function () {
        log('info', 'SW зарегистрирован');
      }).catch(function (err) {
        log('warn', 'SW не зарегистрирован: ' + err.message);
      });
    });
  }

  function updateNetworkIndicator() {
    const ind = DOM.networkIndicator;
    if (!ind) return;
    if (navigator.onLine) { ind.classList.remove('offline'); ind.title = 'Онлайн'; }
    else { ind.classList.add('offline'); ind.title = 'Офлайн'; }
  }

  /* ------------------------------------------------------------------------
     33. СОХРАНЕНИЕ ТИПА В WIKI
     ------------------------------------------------------------------------ */

  async function saveTaskTipToWiki(taskId) {
    const task = await window.JarvisStorage.get('tasks', taskId);
    if (!task || !task.tip) return;
    await window.JarvisStorage.put('wiki', {
      id: window.JarvisStorage.genId(),
      title: task.title || 'Решение',
      content: 'Сохранено из задачи',
      steps: Array.isArray(task.tip) ? task.tip : [String(task.tip)],
      tags: [],
      createdAt: window.JarvisStorage.nowISO()
    });
    window.JarvisAudio.success();
    toast('Сохранено в Wiki', 'success');
    log('info', 'Совет сохранён в Wiki: ' + (task.title || ''));
  }

  /* ------------------------------------------------------------------------
     34. СОБЫТИЯ
     ------------------------------------------------------------------------ */

  function bindEvents() {
    $$('.tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () { switchTab(btn.dataset.tab); });
    });
    $$('.subtab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const parent = btn.closest('.tab-panel');
        if (parent) switchSubtab(parent.dataset.panel, btn.dataset.subtab);
      });
    });

    DOM.btnVoice.addEventListener('click', toggleVoice);
    DOM.btnText.addEventListener('click', openManualInput);
    DOM.btnCamera.addEventListener('click', openCamera);
    DOM.inputCamera.addEventListener('change', handleCameraFile);
    if (DOM.btnFile) DOM.btnFile.addEventListener('click', openFilePicker);
    if (DOM.inputFile) DOM.inputFile.addEventListener('change', handleFileFromDevice);

    DOM.btnBriefing.addEventListener('click', openBriefing);
    DOM.btnAlarm.addEventListener('click', toggleAlarm);
    DOM.btnNewProject.addEventListener('click', openNewProjectModal);
    DOM.btnVoiceSummary.addEventListener('click', voiceSummary);
    DOM.btnBriefingClose.addEventListener('click', closeBriefing);
    if (DOM.btnBriefingVoice) DOM.btnBriefingVoice.addEventListener('click', speakBriefing);

    DOM.btnProjectBack.addEventListener('click', closeProjectDetail);
    DOM.btnProjectDelete.addEventListener('click', deleteCurrentProject);

    DOM.btnModalClose.addEventListener('click', closeModal);
    DOM.btnManualCancel.addEventListener('click', closeModal);
    DOM.btnProjectCancel.addEventListener('click', closeModal);
    DOM.formManualInput.addEventListener('submit', handleManualSubmit);
    DOM.formNewProject.addEventListener('submit', handleNewProjectSubmit);
    DOM.formTaskEdit.addEventListener('submit', handleTaskSubmit);
    if (DOM.btnTaskCancel) DOM.btnTaskCancel.addEventListener('click', closeModal);
    if (DOM.btnTaskDelete) DOM.btnTaskDelete.addEventListener('click', function () {
      const id = DOM.inputTaskId.value;
      if (id) deleteTaskById(id);
    });

    if (DOM.btnManualVoice) DOM.btnManualVoice.addEventListener('click', function () {
      startDictationInto(DOM.textareaManual, DOM.btnManualVoice);
    });
    if (DOM.btnProjectVoice) DOM.btnProjectVoice.addEventListener('click', function () {
      startDictationInto(DOM.inputProjectName, DOM.btnProjectVoice);
    });

    DOM.modalInput.addEventListener('click', function (e) {
      if (e.target === DOM.modalInput) {
        endDictation();
        closeModal();
      }
    });

    DOM.selectProvider.addEventListener('change', handleProviderChange);
    DOM.btnSaveSettings.addEventListener('click', saveSettingsFromForm);
    if (DOM.btnTestConnection) DOM.btnTestConnection.addEventListener('click', function () { testConnection(); });
    if (DOM.btnEnableNotifications) DOM.btnEnableNotifications.addEventListener('click', ensureNotificationPermission);
    if (DOM.selectTheme) DOM.selectTheme.addEventListener('change', function () {
      applyTheme(DOM.selectTheme.value);
      /* Сохраняем сразу, чтобы тема применилась без «Сохранить настройки» */
      if (state.settings) {
        state.settings.theme = DOM.selectTheme.value;
        window.JarvisStorage.saveSettings({ theme: DOM.selectTheme.value }).catch(function () {});
      }
    });

    if (DOM.btnGoToApi) {
      DOM.btnGoToApi.addEventListener('click', function () {
        switchTab('system');
        switchSubtab('system', 'api');
        setTimeout(function () {
          if (DOM.inputApiKey) DOM.inputApiKey.focus();
        }, 300);
      });
    }

    DOM.selectVoice.addEventListener('change', function () {
      window.JarvisAudio.speech.setVoice(DOM.selectVoice.value);
    });

    DOM.btnAddTag.addEventListener('click', addTag);
    DOM.inputNewTag.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); addTag(); }
    });

    DOM.btnExportJson.addEventListener('click', exportBackup);
    DOM.btnImportJson.addEventListener('click', function () { DOM.inputImportJson.click(); });
    DOM.inputImportJson.addEventListener('change', importBackup);

    DOM.projectsList.addEventListener('click', function (e) {
      const card = e.target.closest('.project-card');
      if (card) openProjectDetail(card.dataset.projectId);
    });

    /* Задачи: тулбар фильтров */
    if (DOM.tasksSearch) {
      DOM.tasksSearch.addEventListener('input', function () {
        state.taskFilters.search = DOM.tasksSearch.value || '';
        renderTasks();
      });
    }
    if (DOM.tasksFilterProject) {
      DOM.tasksFilterProject.addEventListener('change', function () {
        state.taskFilters.projectId = DOM.tasksFilterProject.value || '';
        renderTasks();
      });
    }
    if (DOM.tasksFilterPriority) {
      DOM.tasksFilterPriority.addEventListener('change', function () {
        state.taskFilters.priority = DOM.tasksFilterPriority.value || '';
        renderTasks();
      });
    }
    if (DOM.tasksFilterStatus) {
      DOM.tasksFilterStatus.addEventListener('change', function () {
        state.taskFilters.status = DOM.tasksFilterStatus.value || '';
        renderTasks();
      });
    }
    if (DOM.btnNewTask) {
      DOM.btnNewTask.addEventListener('click', function () {
        openTaskModal(null, {});
      });
    }

    /* Чат */
    if (DOM.btnChatSend) DOM.btnChatSend.addEventListener('click', function () { sendChatMessage(DOM.chatInput.value); });
    if (DOM.chatInput) DOM.chatInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendChatMessage(DOM.chatInput.value);
      }
    });
    if (DOM.btnChatAttach) DOM.btnChatAttach.addEventListener('click', function () {
      DOM.inputChatFile.value = '';
      DOM.inputChatFile.click();
    });
    if (DOM.inputChatFile) DOM.inputChatFile.addEventListener('change', handleChatFileSelect);
    if (DOM.btnChatVoice) DOM.btnChatVoice.addEventListener('click', function () {
      startDictationInto(DOM.chatInput, DOM.btnChatVoice);
    });
    if (DOM.btnChatClear) DOM.btnChatClear.addEventListener('click', clearChat);

    /* Глобальный делегированный клик */
    document.addEventListener('click', async function (e) {
      /* Календарь: навигация */
      const calNav = e.target.closest('[data-calendar-nav]');
      if (calNav) {
        calendarNavigate(calNav.dataset.calendarNav === 'prev' ? -1 : 1);
        return;
      }
      /* Календарь: выбор дня */
      const calDay = e.target.closest('[data-calendar-day]');
      if (calDay && calDay.dataset.calendarDay) {
        calendarSelectDay(calDay.dataset.calendarDay);
        return;
      }
      /* Календарь: добавить событие */
      const calAdd = e.target.closest('#btn-calendar-add');
      if (calAdd) {
        openManualInput();
        DOM.textareaManual.placeholder = 'Например: Встреча ' + (state.calendar.selectedDate || '') + ' в 15:00 с командой, обсудить запуск';
        return;
      }
      /* Календарь: удалить событие */
      const calDel = e.target.closest('[data-calendar-delete]');
      if (calDel) {
        const parts = calDel.dataset.calendarDelete.split(':');
        const type = parts[0];
        const id = parts.slice(1).join(':');
        try {
          if (type === 'task') await window.JarvisStorage.remove('tasks', id);
          else if (type === 'meeting') await window.JarvisStorage.remove('meetings', id);
          window.JarvisAudio.click();
          toast('Удалено', 'success', 2000);
          await renderCalendar();
        } catch (err) {
          toast('Ошибка удаления: ' + err.message, 'error');
        }
        return;
      }

      /* Кнопка «Новая задача в проект» из деталей проекта */
      const addTaskProject = e.target.closest('[data-add-task-for-project]');
      if (addTaskProject) {
        openTaskModal(null, { projectId: addTaskProject.dataset.addTaskForProject });
        return;
      }

      /* Задача: чекбокс */
      const checkbox = e.target.closest('[data-task-toggle]');
      if (checkbox) {
        e.stopPropagation();
        await toggleTask(checkbox.dataset.taskToggle);
        return;
      }
      /* Задача: редактировать */
      const editTask = e.target.closest('[data-task-edit]');
      if (editTask) {
        e.stopPropagation();
        await openTaskModal(editTask.dataset.taskEdit);
        return;
      }
      /* Задача: удалить */
      const delTask = e.target.closest('[data-task-delete]');
      if (delTask) {
        e.stopPropagation();
        await deleteTaskById(delTask.dataset.taskDelete);
        return;
      }
      /* Задача: озвучить */
      const speakTask = e.target.closest('[data-task-speak]');
      if (speakTask) {
        e.stopPropagation();
        await speakTaskById(speakTask.dataset.taskSpeak);
        return;
      }
      /* Задача: обсудить с Джарвисом */
      const discussTask = e.target.closest('[data-task-discuss]');
      if (discussTask) {
        e.stopPropagation();
        await discussTaskWithJarvis(discussTask.dataset.taskDiscuss);
        return;
      }

      /* Совет Джарвиса */
      const tipToggle = e.target.closest('[data-tip-toggle]');
      if (tipToggle) {
        e.stopPropagation();
        const tipId = tipToggle.dataset.tipToggle;
        const tipBody = document.querySelector('[data-tip-body="' + tipId + '"]');
        if (tipBody) tipBody.classList.toggle('hidden');
        return;
      }
      /* Сохранить в Wiki */
      const saveWikiBtn = e.target.closest('[data-save-wiki]');
      if (saveWikiBtn) {
        e.stopPropagation();
        await saveTaskTipToWiki(saveWikiBtn.dataset.saveWiki);
        return;
      }
      /* Отчёт по встрече */
      const reportBtn = e.target.closest('[data-meeting-report]');
      if (reportBtn) {
        await handleMeetingReport(reportBtn.dataset.meetingReport);
        return;
      }
      /* Удалить тег */
      const tagRemove = e.target.closest('[data-tag-remove]');
      if (tagRemove) {
        await removeTag(tagRemove.dataset.tagRemove);
        return;
      }
      /* Чат: сообщение → задача */
      const chatToTask = e.target.closest('[data-chat-to-task]');
      if (chatToTask) {
        await chatMessageToTask(chatToTask.dataset.chatToTask);
        return;
      }
      /* Чат: озвучить */
      const chatSpeak = e.target.closest('[data-chat-speak]');
      if (chatSpeak) {
        await chatMessageSpeak(chatSpeak.dataset.chatSpeak);
        return;
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (activeDictation) { endDictation(); return; }
        if (!DOM.modalInput.classList.contains('hidden')) closeModal();
        if (!DOM.briefingDrawer.classList.contains('hidden')) closeBriefing();
        if (!DOM.projectDetail.classList.contains('hidden')) closeProjectDetail();
      }
    });

    window.addEventListener('online', function () {
      updateNetworkIndicator();
      toast('Соединение восстановлено', 'success');
    });
    window.addEventListener('offline', function () {
      updateNetworkIndicator();
      toast('Работаем в офлайн-режиме', 'warn');
    });
  }

  /* ------------------------------------------------------------------------
     35. ИНИЦИАЛИЗАЦИЯ
     ------------------------------------------------------------------------ */

  async function init() {
    cacheDom();
    await window.JarvisStorage.init();
    await loadSettings();
    bindEvents();
    updateNetworkIndicator();
    setReactorState('idle');
    window.JarvisAudio.setWakeWord('jarvis');
    registerSW();
    await renderProjects();

    if (window.JarvisStorage.isFallback()) {
      toast('Хранилище: localStorage (IndexedDB недоступен)', 'warn', 5000);
    } else if (window.JarvisStorage.isMemory()) {
      toast('Внимание: данные не сохраняются (in-memory)', 'error', 6000);
    }

    /* Автопроверка ИИ при запуске */
    if (state.settings && state.settings.autoCheck !== false && hasActiveProviderKey()) {
      setTimeout(function () { testConnection({ silent: true }); }, 800);
    }

    log('info', 'Jarvis инициализирован');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
