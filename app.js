/* ==========================================================================
   JARVIS PWA — app.js
   Файл 7/7 (финальная сборка: иерархия, time tracking, Kanban/Gantt,
               отчёты, чат-управление, будильник)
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
      pulse: 'summary', plan: 'tasks', base: 'wiki', chat: 'main', system: 'api'
    },
    currentProjectId: null,
    projectView: 'list', /* 'list' | 'kanban' | 'gantt' */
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
    reminders: { shown: new Set(), timer: null },
    chat: { busy: false, pendingAttachments: [] },
    reportsFilters: { period: 'week', dateFrom: '', dateTo: '', projectId: '', tag: '', author: '' }
  };

  let recognitionRestartTimer = null;
  let activeDictation = null;
  let cachedMaleVoice = null;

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
    DOM.btnNewMeeting = $('btn-new-meeting');

    DOM.wikiList = $('wiki-list');
    DOM.ideasList = $('ideas-list');

    DOM.chatMessages = $('chat-messages');
    DOM.chatInput = $('chat-input');
    DOM.btnChatSend = $('btn-chat-send');
    DOM.btnChatAttach = $('btn-chat-attach');
    DOM.btnChatVoice = $('btn-chat-voice');
    DOM.btnChatClear = $('btn-chat-clear');
    DOM.inputChatFile = $('input-chat-file');

    DOM.reportsContent = $('reports-content');
    DOM.selectReportPeriod = $('select-report-period');
    DOM.fieldReportCustomDates = $('field-report-custom-dates');
    DOM.inputReportDateFrom = $('input-report-date-from');
    DOM.inputReportDateTo = $('input-report-date-to');
    DOM.selectReportProject = $('select-report-project');
    DOM.inputReportTag = $('input-report-tag');
    DOM.inputReportAuthor = $('input-report-author');
    DOM.btnGenerateReport = $('btn-generate-report');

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
    DOM.toggleReminderSound = $('toggle-reminder-sound');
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
    DOM.btnProjectEdit = $('btn-project-edit');
    DOM.btnProjectDelete = $('btn-project-delete');
    DOM.projectViewSwitcher = $('project-view-switcher');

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
    DOM.inputProjectIdHidden = $('input-project-id-hidden');
    DOM.inputProjectName = $('input-project-name');
    DOM.inputProjectDept = $('input-project-dept');
    DOM.textareaProjectDesc = $('textarea-project-desc');
    DOM.inputProjectStart = $('input-project-start');
    DOM.inputProjectEnd = $('input-project-end');
    DOM.btnProjectCancel = $('btn-project-cancel');
    DOM.btnProjectVoice = $('btn-project-voice');

    DOM.formTaskEdit = $('form-task-edit');
    DOM.inputTaskId = $('input-task-id');
    DOM.inputTaskTitle = $('input-task-title');
    DOM.selectTaskType = $('select-task-type');
    DOM.selectTaskParent = $('select-task-parent');
    DOM.selectTaskProject = $('select-task-project');
    DOM.selectTaskPriority = $('select-task-priority');
    DOM.inputTaskDeadline = $('input-task-deadline');
    DOM.inputTaskTags = $('input-task-tags');
    DOM.textareaTaskTip = $('textarea-task-tip');
    DOM.btnTaskDelete = $('btn-task-delete');
    DOM.btnTaskCancel = $('btn-task-cancel');

    DOM.formMeetingEdit = $('form-meeting-edit');
    DOM.inputMeetingId = $('input-meeting-id');
    DOM.inputMeetingTitle = $('input-meeting-title');
    DOM.inputMeetingTopic = $('input-meeting-topic');
    DOM.inputMeetingDate = $('input-meeting-date');
    DOM.inputMeetingReminder = $('input-meeting-reminder');
    DOM.selectMeetingProject = $('select-meeting-project');
    DOM.textareaMeetingParticipants = $('textarea-meeting-participants');
    DOM.textareaMeetingSummary = $('textarea-meeting-summary');
    DOM.textareaMeetingQuestions = $('textarea-meeting-questions');
    DOM.btnMeetingDelete = $('btn-meeting-delete');
    DOM.btnMeetingCancel = $('btn-meeting-cancel');

    DOM.formTimeEntry = $('form-time-entry');
    DOM.inputTimeTaskId = $('input-time-task-id');
    DOM.inputTimeEntryId = $('input-time-entry-id');
    DOM.inputTimeTaskTitleReadonly = $('input-time-task-title-readonly');
    DOM.inputTimeMinutes = $('input-time-minutes');
    DOM.inputTimeDate = $('input-time-date');
    DOM.inputTimeAuthor = $('input-time-author');
    DOM.textareaTimeNote = $('textarea-time-note');
    DOM.btnTimeDelete = $('btn-time-delete');
    DOM.btnTimeCancel = $('btn-time-cancel');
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
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function formatDate(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      return String(d.getDate()).padStart(2, '0') + '.' +
             String(d.getMonth() + 1).padStart(2, '0') + ' ' +
             String(d.getHours()).padStart(2, '0') + ':' +
             String(d.getMinutes()).padStart(2, '0');
    } catch (_) { return ''; }
  }

  function formatDateShort(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      return String(d.getDate()).padStart(2, '0') + '.' +
             String(d.getMonth() + 1).padStart(2, '0');
    } catch (_) { return ''; }
  }

  function formatTime(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      return String(d.getHours()).padStart(2, '0') + ':' +
             String(d.getMinutes()).padStart(2, '0');
    } catch (_) { return ''; }
  }

  function formatTimestamp(ms) {
    try {
      const d = new Date(ms);
      return String(d.getHours()).padStart(2, '0') + ':' +
             String(d.getMinutes()).padStart(2, '0');
    } catch (_) { return ''; }
  }

  function formatMinutes(mins) {
    if (!mins || mins < 0) return '0м';
    const h = Math.floor(mins / 60);
    const m = Math.round(mins % 60);
    if (h > 0 && m > 0) return h + 'ч ' + m + 'м';
    if (h > 0) return h + 'ч';
    return m + 'м';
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
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 400);
    }, duration);
  }

  function similarity(a, b) {
    const ta = new Set(String(a).toLowerCase().split(/\s+/).filter(w => w.length > 2));
    const tb = new Set(String(b).toLowerCase().split(/\s+/).filter(w => w.length > 2));
    if (!ta.size || !tb.size) return 0;
    let inter = 0;
    ta.forEach(w => { if (tb.has(w)) inter++; });
    return (2 * inter) / (ta.size + tb.size);
  }

  function renderDonut(percent) {
    const radius = 40;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (percent / 100) * circumference;
    const color = progressColor(percent);
    return '<svg viewBox="0 0 96 96" width="96" height="96">' +
      '<circle class="donut-track" cx="48" cy="48" r="' + radius + '" stroke-width="8"/>' +
      '<circle class="donut-value" cx="48" cy="48" r="' + radius + '" stroke-width="8" stroke="' + color + '" ' +
      'stroke-dasharray="' + circumference + '" stroke-dashoffset="' + offset + '"/>' +
    '</svg>';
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

  function isoToDateTimeLocal(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      return d.getFullYear() + '-' +
        String(d.getMonth() + 1).padStart(2, '0') + '-' +
        String(d.getDate()).padStart(2, '0') + 'T' +
        String(d.getHours()).padStart(2, '0') + ':' +
        String(d.getMinutes()).padStart(2, '0');
    } catch (_) { return ''; }
  }

  function dateTimeLocalToIso(v) {
    if (!v) return null;
    try {
      const d = new Date(v);
      return isNaN(d.getTime()) ? null : d.toISOString();
    } catch (_) { return null; }
  }

  function parseTagsInput(raw) {
    if (!raw) return [];
    return raw.split(/[,\s]+/).map(s => s.trim()).filter(Boolean)
      .map(s => s.startsWith('#') ? s : '#' + s);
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
     5. ОЗВУЧКА (TTS)
     ------------------------------------------------------------------------ */

  function findMaleRussianVoice() {
    if (cachedMaleVoice) return cachedMaleVoice;
    if (typeof window.speechSynthesis === 'undefined') return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;

    const ruVoices = voices.filter(v => /^ru/i.test(v.lang || ''));
    const maleKeywords = ['yuri', 'yuriy', 'dmitry', 'dmitri', 'pavel', 'andrey',
      'alexey', 'mikhail', 'male', 'муж'];

    for (const v of ruVoices) {
      const n = (v.name || '').toLowerCase();
      for (const kw of maleKeywords) {
        if (n.indexOf(kw) !== -1) { cachedMaleVoice = v; return v; }
      }
    }
    if (ruVoices.length > 0) { cachedMaleVoice = ruVoices[0]; return cachedMaleVoice; }
    const enVoices = voices.filter(v => /^en/i.test(v.lang || ''));
    for (const v of enVoices) {
      const n = (v.name || '').toLowerCase();
      if (n.indexOf('male') !== -1 && n.indexOf('female') === -1) {
        cachedMaleVoice = v; return v;
      }
    }
    if (enVoices.length) { cachedMaleVoice = enVoices[0]; return cachedMaleVoice; }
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
      voice = voices.find(v => v.voiceURI === state.settings.voiceURI) || null;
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
    return { providerId, provider, settings: p, label: provider ? provider.label : providerId };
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
    state.apiStatus = { status, message: message || '', key: state.apiStatus.key };
    updateApiIndicator();
  }

  function updateApiIndicator() {
    const info = getActiveProviderInfo();
    const detected = detectApiStatus();
    let status, message;
    if (detected) { status = detected.status; message = detected.message; }
    else if (state.apiStatus.status === 'ok' || state.apiStatus.status === 'error') {
      status = state.apiStatus.status; message = state.apiStatus.message;
    } else { status = 'unknown'; message = 'Не проверено'; }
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
      DOM.apiSetupHint.classList.toggle('hidden', status !== 'none');
    }
  }

  function showTestResult(type, message) {
    if (!DOM.testConnectionResult) return;
    DOM.testConnectionResult.classList.remove('hidden', 'result-ok', 'result-error', 'result-warn');
    if (!message) { DOM.testConnectionResult.classList.add('hidden'); return; }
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
    if (!provider) { if (!silent) showTestResult('error', 'Провайдер не выбран'); return false; }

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
      if (!silent) showTestResult('error', 'Укажите API-ключ'); return false;
    }
    if (provider.requiresFolderId && !(pSettings.folderId || '').trim()) {
      if (!silent) showTestResult('error', 'Укажите Folder ID'); return false;
    }
    if (provider.requiresProjectId && !(pSettings.projectId || '').trim()) {
      if (!silent) showTestResult('error', 'Укажите Project ID'); return false;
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
      const res = await fetch(req.url, { method: 'POST', headers: req.headers, body: JSON.stringify(req.body) });
      if (!res.ok) {
        let errText = '';
        try { errText = await res.text(); } catch (_) {}
        const shortErr = errText.length > 200 ? errText.slice(0, 200) + '…' : errText;
        setApiStatus('error', 'HTTP ' + res.status);
        if (!silent) { showTestResult('error', 'HTTP ' + res.status + ': ' + shortErr); window.JarvisAudio.error(); }
        return false;
      }
      const data = await res.json();
      const text = provider.parseResponse(data);
      if (!text) throw new Error('Пустой ответ');
      setApiStatus('ok', 'OK');
      if (!silent) {
        showTestResult('ok', '✓ ' + provider.label + ' · ' + (pSettings.model || provider.models[0]) + ' — подключение OK.');
        window.JarvisAudio.success();
        log('info', 'Тест подключения OK: ' + provider.label);
      } else {
        log('info', 'Автопроверка OK: ' + provider.label);
      }
      return true;
    } catch (err) {
      setApiStatus('error', err.message);
      if (!silent) { showTestResult('error', 'Ошибка: ' + err.message); window.JarvisAudio.error(); }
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
    if (DOM.toggleReminderSound) DOM.toggleReminderSound.checked = state.settings.reminderSound !== false;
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

    startReminderLoop();
  }

  async function populateVoiceSelect() {
    if (!DOM.selectVoice) return;
    const voices = await window.JarvisAudio.speech.waitForVoices(1500);
    DOM.selectVoice.innerHTML = '<option value="">— По умолчанию (мужской русский) —</option>';
    const sorted = (voices || []).slice().sort((a, b) => {
      const aRu = /^ru/i.test(a.lang || '') ? 0 : 1;
      const bRu = /^ru/i.test(b.lang || '') ? 0 : 1;
      return aRu - bRu;
    });
    sorted.forEach(v => {
      const opt = document.createElement('option');
      opt.value = v.voiceURI;
      opt.textContent = (v.name || 'Voice') + ' (' + (v.lang || '?') + ')';
      DOM.selectVoice.appendChild(opt);
    });
    if (state.settings && state.settings.voiceURI) DOM.selectVoice.value = state.settings.voiceURI;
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
    const reminderMinutes = isFinite(reminderMinutesRaw)
      ? Math.max(1, Math.min(1440, reminderMinutesRaw)) : 15;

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
      reminderSound: !!DOM.toggleReminderSound.checked,
      reminderMinutes: reminderMinutes
    });

    state.settings = await window.JarvisStorage.saveSettings(newSettings);
    const newKey = (pSettings.apiKey || '') + '|' + providerId;
    if (state.apiStatus.key !== newKey) state.apiStatus = { status: 'unknown', message: '', key: newKey };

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
    $$('.tab-panel').forEach(el => el.classList.toggle('active', el.dataset.panel === tab));
    $$('.tab-btn').forEach(el => {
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
    panel.querySelectorAll('.subtab-btn').forEach(el => {
      const active = el.dataset.subtab === subtab;
      el.classList.toggle('active', active);
      el.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    panel.querySelectorAll('.subpanel').forEach(el => {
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
      else if (subtab === 'reports') await renderReports();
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
     10. ПРОЕКТЫ (render, edit, delete)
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

    const html = projects.map(p => {
      const pTasks = tasks.filter(t => t.projectId === p.id);
      const done = pTasks.filter(t => t.done).length;
      const total = pTasks.length;
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      const pClass = progressClass(pct);
      const overdue = pTasks.filter(t => !t.done && isOverdue(t.deadline)).length;

      let nearest = null;
      for (const t of pTasks) {
        if (t.done || !t.deadline) continue;
        const ts = new Date(t.deadline).getTime();
        if (isNaN(ts)) continue;
        if (nearest === null || ts < nearest) nearest = ts;
      }
      const nearestLabel = nearest !== null ? formatDate(new Date(nearest).toISOString()) : '—';

      let datesHtml = '';
      if (p.startDate || p.endDate) {
        datesHtml = '<div class="project-dates">' +
          (p.startDate ? '<span>▶ ' + escapeHtml(p.startDate) + '</span>' : '') +
          (p.endDate ? '<span>⏹ ' + escapeHtml(p.endDate) + '</span>' : '') +
        '</div>';
      }

      return '<div class="project-card" data-project-id="' + escapeHtml(p.id) + '">' +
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
        datesHtml +
        '<div class="project-meta">' +
          '<span>' + done + '/' + total + ' задач</span>' +
          '<span>Ближайший: ' + escapeHtml(nearestLabel) + '</span>' +
          '<span>' + overdue + ' просрочено</span>' +
        '</div>' +
      '</div>';
    }).join('');

    container.innerHTML = html;
  }

  async function openProjectDetail(projectId) {
    state.currentProjectId = projectId;
    state.projectView = 'list';
    const project = await window.JarvisStorage.get('projects', projectId);
    if (!project) { toast('Проект не найден', 'error'); return; }
    DOM.projectDetailTitle.textContent = project.name || 'Проект';
    updateProjectViewSwitcher();
    await renderProjectDetailBody(projectId);
    DOM.projectDetail.classList.remove('hidden');
    window.JarvisAudio.click();
  }

  function updateProjectViewSwitcher() {
    if (!DOM.projectViewSwitcher) return;
    DOM.projectViewSwitcher.querySelectorAll('.project-view-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.projectView === state.projectView);
    });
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
    const tasks = allTasks.filter(t => t.projectId === projectId);
    const entries = await window.JarvisStorage.getAll('timeEntries');

    const done = tasks.filter(t => t.done).length;
    const total = tasks.length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    const pClass = progressClass(pct);
    const overdue = tasks.filter(t => !t.done && isOverdue(t.deadline)).length;

    /* Время по проекту (все записи по задачам проекта и их потомкам) */
    const taskIds = new Set(tasks.map(t => t.id));
    const projectMinutes = entries.filter(e => taskIds.has(e.taskId))
      .reduce((s, e) => s + (e.minutes || 0), 0);

    let html = '';
    html += '<div class="analytics-card">' + renderDonut(pct) +
      '<div class="analytics-card-info">' +
        '<div class="analytics-card-title">Прогресс проекта</div>' +
        '<div class="analytics-card-sub">' + done + ' из ' + total + ' задач' +
          (overdue ? ', ' + overdue + ' просрочено' : '') + '</div>' +
      '</div>' +
    '</div>';
    html += '<div class="progress-bar ' + pClass + '"><div class="progress-fill" style="width:' + pct + '%"></div></div>';

    if (project.description) {
      html += '<p style="font-size:13px;color:var(--text-dim)">' + escapeHtml(project.description) + '</p>';
    }

    /* Метаданные: сроки + время */
    const metaParts = [];
    if (project.startDate) metaParts.push('▶ ' + escapeHtml(project.startDate));
    if (project.endDate) metaParts.push('⏹ ' + escapeHtml(project.endDate));
    if (projectMinutes > 0) metaParts.push('⏱ ' + formatMinutes(projectMinutes));
    if (metaParts.length) {
      html += '<div style="display:flex;gap:12px;flex-wrap:wrap;font-family:var(--font-main);font-size:11px;color:var(--text-muted)">' +
        metaParts.map(s => '<span>' + s + '</span>').join('') +
      '</div>';
    }

    html += '<button class="action-btn" data-add-task-for-project="' + escapeHtml(projectId) + '" style="margin-top:8px">+ Новая задача в проект</button>';

    if (state.projectView === 'list') {
      html += '<div class="section-title" style="margin-top:16px">Задачи</div>';
      if (!tasks.length) {
        html += '<div class="empty-state">Задач пока нет</div>';
      } else {
        html += '<div class="tasks-list">' + buildProjectTaskListHtml(tasks, allTasks, entries) + '</div>';
      }
    } else if (state.projectView === 'kanban') {
      html += '<div class="section-title" style="margin-top:16px">Kanban</div>';
      html += renderProjectKanban(tasks);
    } else if (state.projectView === 'gantt') {
      html += '<div class="section-title" style="margin-top:16px">Диаграмма Ганта</div>';
      html += renderProjectGantt(tasks, project);
    }

    DOM.projectDetailBody.innerHTML = html;
  }

  function buildProjectTaskListHtml(tasks, allTasks, entries) {
    /* Иерархический рендер задач внутри одного проекта */
    const taskMap = {};
    tasks.forEach(t => { taskMap[t.id] = t; });

    const childrenMap = {};
    tasks.forEach(t => {
      if (!t.parentId || !taskMap[t.parentId]) {
        /* Root or orphan */
        if (!childrenMap['__root__']) childrenMap['__root__'] = [];
        childrenMap['__root__'].push(t.id);
      } else {
        if (!childrenMap[t.parentId]) childrenMap[t.parentId] = [];
        childrenMap[t.parentId].push(t.id);
      }
    });

    const ownEntriesMap = {};
    entries.forEach(e => {
      if (!ownEntriesMap[e.taskId]) ownEntriesMap[e.taskId] = [];
      ownEntriesMap[e.taskId].push(e);
    });

    const totalCache = {};
    function computeTotal(taskId) {
      if (totalCache[taskId] !== undefined) return totalCache[taskId];
      const own = ownEntriesMap[taskId] || [];
      let sum = own.reduce((s, e) => s + (e.minutes || 0), 0);
      const children = childrenMap[taskId] || [];
      for (const cid of children) sum += computeTotal(cid);
      totalCache[taskId] = sum;
      return sum;
    }
    tasks.forEach(t => computeTotal(t.id));

    const sortedFlat = [];
    function walk(parentId, depth) {
      const children = (childrenMap[parentId] || []).slice();
      children.sort((aId, bId) => {
        const a = taskMap[aId], b = taskMap[bId];
        if (a.done !== b.done) return a.done ? 1 : -1;
        const pa = { high: 0, medium: 1, low: 2 }[a.priority] ?? 1;
        const pb = { high: 0, medium: 1, low: 2 }[b.priority] ?? 1;
        if (pa !== pb) return pa - pb;
        return (a.order || 0) - (b.order || 0);
      });
      for (const id of children) {
        sortedFlat.push({ task: taskMap[id], depth });
        walk(id, depth + 1);
      }
    }
    walk('__root__', 0);

    return sortedFlat.map(({ task, depth }) => renderTaskItem(task, {
      showProjectBadge: false,
      depth,
      hasChildren: (childrenMap[task.id] || []).length > 0,
      totalMinutes: totalCache[task.id] || 0,
      ownEntries: ownEntriesMap[task.id] || []
    })).join('');
  }

  function renderProjectKanban(tasks) {
    const stages = [
      { key: 'todo', label: 'К выполнению', icon: '📋' },
      { key: 'in-progress', label: 'В работе', icon: '⚙️' },
      { key: 'done', label: 'Готово', icon: '✅' }
    ];
    const byStage = { 'todo': [], 'in-progress': [], 'done': [] };
    tasks.forEach(t => {
      const stage = t.done ? 'done' : (t.stage || 'todo');
      if (!byStage[stage]) byStage[stage] = [];
      byStage[stage].push(t);
    });

    let html = '<div class="kanban-board">';
    stages.forEach((st, idx) => {
      const list = byStage[st.key] || [];
      html += '<div class="kanban-column ' + st.key + '" data-kanban-stage="' + st.key + '">';
      html += '<div class="kanban-column-header"><span>' + st.icon + ' ' + st.label + '</span>' +
        '<span class="kanban-count">' + list.length + '</span></div>';
      list.forEach(t => {
        const prevBtn = idx > 0
          ? '<button class="task-action-btn" data-kanban-move="' + escapeHtml(t.id) + ':' + stages[idx - 1].key + '" title="Назад">←</button>'
          : '';
        const nextBtn = idx < stages.length - 1
          ? '<button class="task-action-btn" data-kanban-move="' + escapeHtml(t.id) + ':' + stages[idx + 1].key + '" title="Вперёд">→</button>'
          : '';
        const priorityLabel = t.priority === 'high' ? 'Высокий' : t.priority === 'low' ? 'Низкий' : 'Средний';
        const priorityClass = t.priority === 'high' ? 'priority-high' : t.priority === 'low' ? 'priority-low' : 'priority-medium';
        html += '<div class="kanban-card" draggable="true" data-kanban-task="' + escapeHtml(t.id) + '" data-task-id="' + escapeHtml(t.id) + '">';
        html += '<div class="kanban-card-title">' + escapeHtml(t.title || '') + '</div>';
        html += '<div class="kanban-card-meta">';
        html += '<span class="task-priority ' + priorityClass + '">' + priorityLabel + '</span>';
        if (t.deadline) html += '<span>📅 ' + escapeHtml(formatDate(t.deadline)) + '</span>';
        html += '</div>';
        html += '<div class="task-item-actions">' + prevBtn + nextBtn +
          '<button class="task-action-btn" data-task-edit="' + escapeHtml(t.id) + '" title="Редактировать">✏️</button>' +
          '</div>';
        html += '</div>';
      });
      html += '</div>';
    });
    html += '</div>';
    return html;
  }

  function renderProjectGantt(tasks, project) {
    const withDates = tasks.filter(t => t.deadline);
    if (!withDates.length) {
      return '<div class="empty-state">Нет задач с дедлайнами. Установите дедлайн — они появятся на диаграмме.</div>';
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let minDate = new Date(today);
    let maxDate = new Date(today.getTime() + 14 * 24 * 3600 * 1000);

    withDates.forEach(t => {
      const dl = new Date(t.deadline);
      if (dl < minDate) minDate = new Date(dl);
      if (dl > maxDate) maxDate = new Date(dl);
      if (t.createdAt) {
        const created = new Date(t.createdAt);
        if (created < minDate) minDate = new Date(created);
      }
    });
    if (project && project.startDate) {
      const sd = new Date(project.startDate);
      if (!isNaN(sd.getTime()) && sd < minDate) minDate = new Date(sd);
    }
    if (project && project.endDate) {
      const ed = new Date(project.endDate);
      if (!isNaN(ed.getTime()) && ed > maxDate) maxDate = new Date(ed);
    }

    minDate.setHours(0, 0, 0, 0);
    maxDate.setHours(23, 59, 59, 0);
    const totalDays = Math.min(120, Math.ceil((maxDate - minDate) / (24 * 3600 * 1000)) + 1);
    maxDate = new Date(minDate.getTime() + totalDays * 24 * 3600 * 1000);

    const days = [];
    for (let i = 0; i < totalDays; i++) {
      days.push(new Date(minDate.getTime() + i * 24 * 3600 * 1000));
    }

    let html = '<div class="gantt-chart">';
    html += '<div class="gantt-timeline">';
    days.forEach(d => {
      const dow = d.getDay();
      const isWeekend = dow === 0 || dow === 6;
      const isToday = d.toDateString() === today.toDateString();
      const cls = 'gantt-day' + (isWeekend ? ' weekend' : '') + (isToday ? ' today' : '');
      html += '<div class="' + cls + '" title="' + d.toLocaleDateString('ru-RU') + '">' + d.getDate() + '</div>';
    });
    html += '</div>';

    withDates.forEach(t => {
      const created = t.createdAt ? new Date(t.createdAt) : new Date(t.deadline);
      const dl = new Date(t.deadline);
      const startDay = Math.max(0, Math.floor((created - minDate) / (24 * 3600 * 1000)));
      const endDay = Math.floor((dl - minDate) / (24 * 3600 * 1000));
      const leftPct = (startDay / totalDays) * 100;
      const widthPct = Math.max((endDay - startDay + 1) / totalDays * 100, 3);
      const isOverdue = !t.done && dl < new Date();
      const cls = 'gantt-bar priority-' + (t.priority || 'medium') +
        (t.done ? ' done' : '') + (isOverdue ? ' overdue' : '');
      html += '<div class="gantt-row">';
      html += '<div class="gantt-row-label" title="' + escapeHtml(t.title || '') + '">' + escapeHtml(t.title || '') + '</div>';
      html += '<div class="gantt-row-track">';
      html += '<div class="' + cls + '" style="left:' + leftPct + '%;width:' + widthPct + '%" ' +
        'data-task-edit="' + escapeHtml(t.id) + '" title="' + escapeHtml(t.title || '') + ' · ' + formatDate(t.deadline) + '">' +
        escapeHtml(t.title || '') + '</div>';
      html += '</div></div>';
    });

    html += '</div>';
    return html;
  }

  function renderTaskItem(t, opts) {
    const o = opts || {};
    const doneClass = t.done ? 'done' : '';
    const depth = o.depth || 0;
    const extraClass = depth === 1 ? ' subtask' : (depth >= 2 ? ' checklist' : '');
    const priorityClass = t.priority === 'high' ? 'priority-high' :
      t.priority === 'low' ? 'priority-low' : 'priority-medium';
    const priorityLabel = t.priority === 'high' ? 'Высокий' :
      t.priority === 'low' ? 'Низкий' : 'Средний';

    let deadlineHtml = '';
    if (t.deadline) {
      const color = isOverdue(t.deadline) && !t.done ? 'var(--coral)' : 'inherit';
      deadlineHtml = '<span style="color:' + color + '">📅 ' + escapeHtml(formatDate(t.deadline)) + '</span>';
    }

    let projectBadge = '';
    if (o.showProjectBadge && t.projectId && o.projectsMap && o.projectsMap[t.projectId]) {
      projectBadge = '<span class="task-project-badge" title="' +
        escapeHtml(o.projectsMap[t.projectId].name) + '">📁 ' +
        escapeHtml(o.projectsMap[t.projectId].name) + '</span>';
    }

    let typeBadge = '';
    if (t.type && t.type !== 'task') {
      const labels = { subtask: 'Подзадача', checklist: 'Чек-лист' };
      typeBadge = '<span class="task-type-badge type-' + escapeHtml(t.type) + '">' +
        (labels[t.type] || t.type) + '</span>';
    }

    let tagsHtml = '';
    if (Array.isArray(t.tags) && t.tags.length) {
      tagsHtml = '<div class="task-tags">' +
        t.tags.map(tag => '<span class="task-tag">' + escapeHtml(tag) + '</span>').join('') +
        '</div>';
    }

    let tipHtml = '';
    if (t.tip) {
      const tipContent = Array.isArray(t.tip)
        ? '<ol>' + t.tip.map(s => '<li>' + escapeHtml(s) + '</li>').join('') + '</ol>'
        : '<p>' + escapeHtml(t.tip) + '</p>';
      tipHtml =
        '<button class="jarvis-tip-toggle" data-tip-toggle="' + escapeHtml(t.id) + '">💡 Совет Джарвиса</button>' +
        '<div class="jarvis-tip-body hidden" data-tip-body="' + escapeHtml(t.id) + '">' +
          tipContent +
          '<button class="action-btn" style="margin-top:8px;padding:6px 10px;font-size:10px;width:auto" data-save-wiki="' + escapeHtml(t.id) + '">💾 Сохранить в Wiki</button>' +
        '</div>';
    }

    /* Time tracking block */
    let timeHtml = '';
    if (t.totalMinutes > 0 || (o.totalMinutes && o.totalMinutes > 0) || (o.ownEntries && o.ownEntries.length)) {
      const total = o.totalMinutes || 0;
      const own = o.ownEntries || [];
      if (total > 0 || own.length > 0) {
        timeHtml = '<div class="time-tracking-block">';
        timeHtml += '<div class="time-total"><span>⏱ Затрачено</span><strong>' + formatMinutes(total) + '</strong></div>';
        if (own.length) {
          timeHtml += own.slice(0, 3).map(e => {
            return '<div class="time-entry-row">' +
              '<span class="time-entry-author">' + escapeHtml(e.author || 'Автор') + '</span>' +
              '<span class="time-entry-minutes">' + formatMinutes(e.minutes) + '</span>' +
              (e.note ? '<span class="time-entry-note">' + escapeHtml(e.note) + '</span>' : '') +
              '</div>';
          }).join('');
          if (own.length > 3) {
            timeHtml += '<div class="time-entry-row" style="border:none">' +
              '<span class="time-entry-note">…и ещё ' + (own.length - 3) + ' записей</span></div>';
          }
        }
        timeHtml += '</div>';
      }
    }

    const actionsHtml =
      '<div class="task-item-actions">' +
        '<button class="task-action-btn" data-task-edit="' + escapeHtml(t.id) + '" title="Редактировать">📝 Изменить</button>' +
        '<button class="task-action-btn" data-task-add-time="' + escapeHtml(t.id) + '" title="Записать время">⏱ Время</button>' +
        '<button class="task-action-btn" data-task-speak="' + escapeHtml(t.id) + '" title="Озвучить">🔊</button>' +
        '<button class="discuss-btn" data-task-discuss="' + escapeHtml(t.id) + '" title="Обсудить с Джарвисом">🎙 Обсудить</button>' +
        '<button class="task-action-btn danger" data-task-delete="' + escapeHtml(t.id) + '" title="Удалить">🗑</button>' +
      '</div>';

    return '<div class="task-item ' + doneClass + extraClass + '" data-task-id="' + escapeHtml(t.id) + '">' +
      '<button class="task-checkbox ' + (t.done ? 'checked' : '') + '" data-task-toggle="' + escapeHtml(t.id) + '" aria-label="Отметить задачу">' + (t.done ? '✓' : '') + '</button>' +
      '<div class="task-body">' +
        '<div class="task-title">' + escapeHtml(t.title || '') + '</div>' +
        '<div class="task-meta">' +
          (t.priority ? '<span class="task-priority ' + priorityClass + '">' + priorityLabel + '</span>' : '') +
          typeBadge +
          deadlineHtml +
          projectBadge +
        '</div>' +
        tagsHtml +
        tipHtml +
        timeHtml +
        actionsHtml +
      '</div>' +
    '</div>';
  }

  async function toggleTask(taskId) {
    const task = await window.JarvisStorage.get('tasks', taskId);
    if (!task) return;
    task.done = !task.done;
    task.stage = task.done ? 'done' : 'todo';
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
    const pTasks = tasks.filter(t => t.projectId === state.currentProjectId);
    for (const t of pTasks) await window.JarvisStorage.remove('tasks', t.id);

    const meetings = await window.JarvisStorage.getAll('meetings');
    const pMeetings = meetings.filter(m => m.projectId === state.currentProjectId);
    for (const m of pMeetings) await window.JarvisStorage.remove('meetings', m.id);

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
      projects.forEach(p => {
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
      projects.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = p.name || 'Без названия';
        DOM.selectTaskProject.appendChild(opt);
      });
      DOM.selectTaskProject.value = current;
    }
    if (DOM.selectMeetingProject) {
      const current = DOM.selectMeetingProject.value || '';
      DOM.selectMeetingProject.innerHTML = '<option value="">— Без проекта —</option>';
      projects.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = p.name || 'Без названия';
        DOM.selectMeetingProject.appendChild(opt);
      });
      DOM.selectMeetingProject.value = current;
    }
  }

  async function populateTaskParentSelect() {
    if (!DOM.selectTaskParent) return;
    const tasks = await window.JarvisStorage.getAll('tasks');
    const currentId = DOM.inputTaskId ? DOM.inputTaskId.value : '';
    const current = DOM.selectTaskParent.value || '';

    /* Exclude current task and all descendants */
    const exclude = new Set();
    if (currentId) {
      exclude.add(currentId);
      let changed = true;
      while (changed) {
        changed = false;
        tasks.forEach(t => {
          if (t.parentId && exclude.has(t.parentId) && !exclude.has(t.id)) {
            exclude.add(t.id); changed = true;
          }
        });
      }
    }

    DOM.selectTaskParent.innerHTML = '<option value="">— Нет (корневая) —</option>';
    tasks.filter(t => !exclude.has(t.id)).forEach(t => {
      const opt = document.createElement('option');
      opt.value = t.id;
      const prefix = t.type === 'subtask' ? '  ⤷ ' : (t.type === 'checklist' ? '    ⋮ ' : '');
      opt.textContent = prefix + (t.title || 'Без названия');
      DOM.selectTaskParent.appendChild(opt);
    });
    DOM.selectTaskParent.value = current;
  }

  async function renderTasks() {
    const container = DOM.tasksList;
    if (!container) return;
    const projects = await window.JarvisStorage.getAll('projects');
    const projectsMap = {};
    projects.forEach(p => { projectsMap[p.id] = p; });

    let tasks = await window.JarvisStorage.getAll('tasks');
    const entries = await window.JarvisStorage.getAll('timeEntries');

    if (state.alarmMode) {
      tasks = tasks.filter(t => !t.done && (t.priority === 'high' || isOverdue(t.deadline) || isDueSoon(t.deadline)));
    }

    const f = state.taskFilters;
    if (f.search) {
      const s = f.search.toLowerCase();
      tasks = tasks.filter(t => (t.title || '').toLowerCase().indexOf(s) !== -1 ||
        (t.description || '').toLowerCase().indexOf(s) !== -1);
    }
    if (f.projectId) tasks = tasks.filter(t => t.projectId === f.projectId);
    if (f.priority) tasks = tasks.filter(t => t.priority === f.priority);
    if (f.status === 'active') tasks = tasks.filter(t => !t.done);
    else if (f.status === 'done') tasks = tasks.filter(t => !!t.done);

    if (!tasks.length) {
      container.innerHTML = '<div class="empty-state">Задач нет' + (state.alarmMode ? ' (тревожный режим)' : '') + '</div>';
      return;
    }

    /* Иерархический рендер */
    const filteredIds = new Set(tasks.map(t => t.id));
    const taskMap = {};
    tasks.forEach(t => { taskMap[t.id] = t; });

    const childrenMap = {};
    tasks.forEach(t => {
      if (t.parentId && filteredIds.has(t.parentId)) {
        if (!childrenMap[t.parentId]) childrenMap[t.parentId] = [];
        childrenMap[t.parentId].push(t.id);
      } else {
        if (!childrenMap['__root__']) childrenMap['__root__'] = [];
        childrenMap['__root__'].push(t.id);
      }
    });

    const allChildrenMap = {};
    const allTasks = await window.JarvisStorage.getAll('tasks');
    allTasks.forEach(t => {
      if (!t.parentId) return;
      if (!allChildrenMap[t.parentId]) allChildrenMap[t.parentId] = [];
      allChildrenMap[t.parentId].push(t.id);
    });

    const ownEntriesMap = {};
    entries.forEach(e => {
      if (!ownEntriesMap[e.taskId]) ownEntriesMap[e.taskId] = [];
      ownEntriesMap[e.taskId].push(e);
    });

    const totalCache = {};
    function computeTotal(taskId) {
      if (totalCache[taskId] !== undefined) return totalCache[taskId];
      const own = ownEntriesMap[taskId] || [];
      let sum = own.reduce((s, e) => s + (e.minutes || 0), 0);
      const children = allChildrenMap[taskId] || [];
      for (const cid of children) sum += computeTotal(cid);
      totalCache[taskId] = sum;
      return sum;
    }
    allTasks.forEach(t => computeTotal(t.id));

    const sortedFlat = [];
    function walk(parentId, depth) {
      const children = (childrenMap[parentId] || []).slice();
      children.sort((aId, bId) => {
        const a = taskMap[aId], b = taskMap[bId];
        if (a.done !== b.done) return a.done ? 1 : -1;
        const pa = { high: 0, medium: 1, low: 2 }[a.priority] ?? 1;
        const pb = { high: 0, medium: 1, low: 2 }[b.priority] ?? 1;
        if (pa !== pb) return pa - pb;
        if ((a.order || 0) !== (b.order || 0)) return (a.order || 0) - (b.order || 0);
        return (a.deadline || '9999') < (b.deadline || '9999') ? -1 : 1;
      });
      for (const id of children) {
        sortedFlat.push({ task: taskMap[id], depth });
        walk(id, depth + 1);
      }
    }
    walk('__root__', 0);

    container.innerHTML = sortedFlat.map(({ task, depth }) => renderTaskItem(task, {
      showProjectBadge: !f.projectId,
      projectsMap,
      depth,
      hasChildren: (allChildrenMap[task.id] || []).length > 0,
      totalMinutes: totalCache[task.id] || 0,
      ownEntries: ownEntriesMap[task.id] || []
    })).join('');
  }

  /* --- Модалка задачи --- */

  async function openTaskModal(taskId, opts) {
    const o = opts || {};
    await populateTaskFilters();

    DOM.modalTitle.textContent = taskId ? 'Редактировать задачу' : 'Новая задача';
    DOM.formManualInput.classList.add('hidden');
    DOM.formNewProject.classList.add('hidden');
    DOM.formMeetingEdit.classList.add('hidden');
    DOM.formTimeEntry.classList.add('hidden');
    DOM.formTaskEdit.classList.remove('hidden');
    DOM.modalInput.classList.remove('hidden');

    DOM.inputTaskId.value = '';
    DOM.inputTaskTitle.value = '';
    DOM.selectTaskType.value = 'task';
    DOM.selectTaskParent.value = '';
    DOM.selectTaskProject.value = o.projectId || '';
    DOM.selectTaskPriority.value = 'medium';
    DOM.inputTaskDeadline.value = '';
    DOM.inputTaskTags.value = '';
    DOM.textareaTaskTip.value = '';
    DOM.btnTaskDelete.style.display = 'none';

    if (taskId) {
      const task = await window.JarvisStorage.get('tasks', taskId);
      if (task) {
        DOM.inputTaskId.value = task.id;
        DOM.inputTaskTitle.value = task.title || '';
        DOM.selectTaskType.value = task.type || 'task';
        DOM.selectTaskProject.value = task.projectId || '';
        DOM.selectTaskPriority.value = task.priority || 'medium';
        DOM.inputTaskDeadline.value = isoToDateTimeLocal(task.deadline);
        DOM.inputTaskTags.value = (task.tags || []).join(', ');
        if (Array.isArray(task.tip)) DOM.textareaTaskTip.value = task.tip.join('\n');
        else if (typeof task.tip === 'string') DOM.textareaTaskTip.value = task.tip;
        DOM.btnTaskDelete.style.display = '';
      }
    }

    await populateTaskParentSelect();
    if (taskId) {
      const task = await window.JarvisStorage.get('tasks', taskId);
      if (task && task.parentId) DOM.selectTaskParent.value = task.parentId;
    }

    setTimeout(() => { if (DOM.inputTaskTitle) DOM.inputTaskTitle.focus(); }, 100);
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
    const type = DOM.selectTaskType.value || 'task';
    const parentId = DOM.selectTaskParent.value || null;
    const deadline = dateTimeLocalToIso(DOM.inputTaskDeadline.value);
    const tags = parseTagsInput(DOM.inputTaskTags.value);
    const tipLines = DOM.textareaTaskTip.value.split('\n').map(l => l.trim()).filter(Boolean);
    const tip = tipLines.length > 0 ? tipLines : null;

    if (id) {
      const task = await window.JarvisStorage.get('tasks', id);
      if (!task) { toast('Задача не найдена', 'error'); return; }
      task.title = title;
      task.projectId = projectId;
      task.priority = priority;
      task.type = type;
      task.parentId = parentId;
      task.deadline = deadline;
      task.tags = tags;
      task.tip = tip;
      task.updatedAt = window.JarvisStorage.nowISO();
      await window.JarvisStorage.put('tasks', task);
      toast('Задача обновлена', 'success');
      log('info', 'Задача обновлена: ' + title);
    } else {
      /* Новый order = max(order) + 1 в этом проекте */
      const existing = await window.JarvisStorage.getAll('tasks');
      const siblings = existing.filter(t => (t.projectId || null) === (projectId || null) &&
        (t.parentId || null) === (parentId || null));
      const maxOrder = siblings.reduce((m, t) => Math.max(m, t.order || 0), -1);

      const task = {
        id: window.JarvisStorage.genId(),
        projectId: projectId,
        parentId: parentId,
        type: type,
        title: title,
        description: '',
        done: false,
        stage: 'todo',
        priority: priority,
        deadline: deadline,
        tags: tags,
        tip: tip,
        order: maxOrder + 1,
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

    /* Удалить потомков тоже */
    const all = await window.JarvisStorage.getAll('tasks');
    const toDelete = new Set([taskId]);
    let changed = true;
    while (changed) {
      changed = false;
      all.forEach(t => {
        if (t.parentId && toDelete.has(t.parentId) && !toDelete.has(t.id)) {
          toDelete.add(t.id); changed = true;
        }
      });
    }
    for (const tid of toDelete) await window.JarvisStorage.remove('tasks', tid);

    toast('Удалено задач: ' + toDelete.size, 'success');
    window.JarvisAudio.click();
    log('info', 'Удалены задачи: ' + toDelete.size);
    closeModal();
    await refreshCurrentPanel();
    if (state.currentProjectId) await renderProjectDetailBody(state.currentProjectId);
  }

  async function speakTaskById(taskId) {
    const task = await window.JarvisStorage.get('tasks', taskId);
    if (!task) return;
    let text = 'Задача: ' + (task.title || '');
    if (task.deadline) text += '. Дедлайн: ' + formatDate(task.deadline);
    if (task.priority) {
      const p = task.priority === 'high' ? 'высокий приоритет' :
        task.priority === 'low' ? 'низкий приоритет' : 'средний приоритет';
      text += '. ' + p;
    }
    if (task.tip) {
      const steps = Array.isArray(task.tip) ? task.tip : [String(task.tip)];
      if (steps.length) text += '. Совет: ' + steps.slice(0, 3).join('. ');
    }
    speakText(text);
    toast('🔊 Озвучиваю задачу...', 'info', 2000);
  }

  /* ------------------------------------------------------------------------
     12. TIME TRACKING (модалка записи времени)
     ------------------------------------------------------------------------ */

  async function openTimeEntryModal(taskId, entryId) {
    if (!taskId) return;
    const task = await window.JarvisStorage.get('tasks', taskId);
    if (!task) { toast('Задача не найдена', 'error'); return; }

    DOM.modalTitle.textContent = entryId ? 'Редактировать время' : 'Записать время';
    DOM.formManualInput.classList.add('hidden');
    DOM.formNewProject.classList.add('hidden');
    DOM.formTaskEdit.classList.add('hidden');
    DOM.formMeetingEdit.classList.add('hidden');
    DOM.formTimeEntry.classList.remove('hidden');
    DOM.modalInput.classList.remove('hidden');

    DOM.inputTimeTaskId.value = taskId;
    DOM.inputTimeEntryId.value = '';
    DOM.inputTimeTaskTitleReadonly.value = task.title || '';
    DOM.inputTimeMinutes.value = 30;
    DOM.inputTimeDate.value = new Date().toISOString().slice(0, 10);
    DOM.inputTimeAuthor.value = (state.settings && state.settings.defaultTimeAuthor) || 'Вы';
    DOM.textareaTimeNote.value = '';
    DOM.btnTimeDelete.style.display = 'none';

    if (entryId) {
      const entries = await window.JarvisStorage.getTimeEntries(taskId);
      const entry = entries.find(e => e.id === entryId);
      if (entry) {
        DOM.inputTimeEntryId.value = entry.id;
        DOM.inputTimeMinutes.value = entry.minutes || 30;
        DOM.inputTimeDate.value = entry.date || new Date().toISOString().slice(0, 10);
        DOM.inputTimeAuthor.value = entry.author || 'Вы';
        DOM.textareaTimeNote.value = entry.note || '';
        DOM.btnTimeDelete.style.display = '';
      }
    }

    setTimeout(() => { if (DOM.inputTimeMinutes) DOM.inputTimeMinutes.focus(); }, 100);
  }

  async function handleTimeEntrySubmit(event) {
    event.preventDefault();
    const taskId = DOM.inputTimeTaskId.value;
    const entryId = DOM.inputTimeEntryId.value;
    const minutes = parseInt(DOM.inputTimeMinutes.value, 10);
    const date = DOM.inputTimeDate.value || new Date().toISOString().slice(0, 10);
    const author = (DOM.inputTimeAuthor.value || 'Вы').trim();
    const note = (DOM.textareaTimeNote.value || '').trim();

    if (!taskId || !minutes || minutes < 1) {
      toast('Укажите время в минутах (минимум 1)', 'error');
      return;
    }

    if (entryId) {
      await window.JarvisStorage.updateTimeEntry(entryId, {
        minutes, date, author, note
      });
      toast('Запись обновлена', 'success');
    } else {
      await window.JarvisStorage.addTimeEntry({
        taskId, minutes, date, author, note
      });
      toast('Время записано: ' + formatMinutes(minutes), 'success');
    }

    log('info', 'Time entry: ' + minutes + 'м на ' + taskId + ' от ' + author);
    closeModal();
    window.JarvisAudio.success();
    await refreshCurrentPanel();
    if (state.currentProjectId) await renderProjectDetailBody(state.currentProjectId);
  }

  async function deleteTimeEntryFromModal() {
    const entryId = DOM.inputTimeEntryId.value;
    if (!entryId) return;
    let confirmed = false;
    try { confirmed = window.confirm('Удалить запись времени?'); } catch (_) { confirmed = true; }
    if (!confirmed) return;
    await window.JarvisStorage.removeTimeEntry(entryId);
    toast('Запись удалена', 'success');
    closeModal();
    await refreshCurrentPanel();
    if (state.currentProjectId) await renderProjectDetailBody(state.currentProjectId);
  }

  /* ------------------------------------------------------------------------
     13. ВСТРЕЧИ (render, edit, create, delete)
     ------------------------------------------------------------------------ */

  async function renderMeetings() {
    const container = DOM.meetingsContent;
    if (!container) return;
    const meetings = await window.JarvisStorage.getAll('meetings');
    if (!meetings.length) {
      container.innerHTML = '<div class="empty-state">Встреч нет. Нажмите + чтобы создать.</div>';
      return;
    }
    meetings.sort((a, b) => (a.date || '9999') < (b.date || '9999') ? -1 : 1);
    container.innerHTML = meetings.map(m => {
      return '<div class="meeting-item" data-meeting-id="' + escapeHtml(m.id) + '">' +
        '<div class="task-title">' + escapeHtml(m.title || '') + '</div>' +
        (m.topic ? '<div style="font-size:12px;color:var(--text-dim);margin-top:4px">' + escapeHtml(m.topic) + '</div>' : '') +
        '<div class="task-meta">' +
          (m.date ? '<span>📅 ' + escapeHtml(formatDate(m.date)) + '</span>' : '') +
          (m.reminderMinutes ? '<span>🔔 ' + m.reminderMinutes + 'м</span>' : '') +
          (m.participants && m.participants.length ? '<span>👥 ' + escapeHtml(m.participants.join(', ')) + '</span>' : '') +
        '</div>' +
        (m.lastSummary ? '<div style="font-size:12px;color:var(--text-dim);margin-top:8px"><strong style="color:var(--lime)">Итоги:</strong> ' + escapeHtml(m.lastSummary) + '</div>' : '') +
        (m.openQuestions && m.openQuestions.length ? '<div style="font-size:12px;color:var(--amber);margin-top:6px"><strong>Вопросы:</strong> ' + m.openQuestions.map(escapeHtml).join('; ') + '</div>' : '') +
        '<div class="meeting-item-actions">' +
          '<button class="task-action-btn" data-meeting-edit="' + escapeHtml(m.id) + '">✏️ Изменить</button>' +
          '<button class="task-action-btn" data-meeting-report="' + escapeHtml(m.id) + '">📧 Отчёт</button>' +
          '<button class="task-action-btn danger" data-meeting-delete="' + escapeHtml(m.id) + '">🗑</button>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  async function openMeetingModal(meetingId) {
    await populateTaskFilters();
    DOM.modalTitle.textContent = meetingId ? 'Редактировать встречу' : 'Новая встреча';
    DOM.formManualInput.classList.add('hidden');
    DOM.formNewProject.classList.add('hidden');
    DOM.formTaskEdit.classList.add('hidden');
    DOM.formTimeEntry.classList.add('hidden');
    DOM.formMeetingEdit.classList.remove('hidden');
    DOM.modalInput.classList.remove('hidden');

    DOM.inputMeetingId.value = '';
    DOM.inputMeetingTitle.value = '';
    DOM.inputMeetingTopic.value = '';
    DOM.inputMeetingDate.value = '';
    DOM.inputMeetingReminder.value = (state.settings && state.settings.reminderMinutes) || 15;
    DOM.selectMeetingProject.value = '';
    DOM.textareaMeetingParticipants.value = '';
    DOM.textareaMeetingSummary.value = '';
    DOM.textareaMeetingQuestions.value = '';
    DOM.btnMeetingDelete.style.display = 'none';

    if (meetingId) {
      const m = await window.JarvisStorage.get('meetings', meetingId);
      if (m) {
        DOM.inputMeetingId.value = m.id;
        DOM.inputMeetingTitle.value = m.title || '';
        DOM.inputMeetingTopic.value = m.topic || '';
        DOM.inputMeetingDate.value = isoToDateTimeLocal(m.date);
        DOM.inputMeetingReminder.value = m.reminderMinutes || 15;
        DOM.selectMeetingProject.value = m.projectId || '';
        DOM.textareaMeetingParticipants.value = (m.participants || []).join('\n');
        DOM.textareaMeetingSummary.value = m.lastSummary || '';
        DOM.textareaMeetingQuestions.value = (m.openQuestions || []).join('\n');
        DOM.btnMeetingDelete.style.display = '';
      }
    }

    setTimeout(() => { if (DOM.inputMeetingTitle) DOM.inputMeetingTitle.focus(); }, 100);
  }

  async function handleMeetingSubmit(event) {
    event.preventDefault();
    const id = DOM.inputMeetingId.value;
    const title = DOM.inputMeetingTitle.value.trim();
    if (!title) { toast('Введите название встречи', 'error'); return; }
    const topic = (DOM.inputMeetingTopic.value || '').trim();
    const dateIso = dateTimeLocalToIso(DOM.inputMeetingDate.value) || new Date().toISOString();
    const reminderMinutes = parseInt(DOM.inputMeetingReminder.value, 10) || 15;
    const projectId = DOM.selectMeetingProject.value || null;
    const participants = DOM.textareaMeetingParticipants.value.split('\n').map(s => s.trim()).filter(Boolean);
    const lastSummary = (DOM.textareaMeetingSummary.value || '').trim();
    const openQuestions = DOM.textareaMeetingQuestions.value.split('\n').map(s => s.trim()).filter(Boolean);

    if (id) {
      const m = await window.JarvisStorage.get('meetings', id);
      if (!m) { toast('Встреча не найдена', 'error'); return; }
      Object.assign(m, {
        title, topic, date: dateIso, reminderMinutes, projectId, participants, lastSummary, openQuestions,
        updatedAt: window.JarvisStorage.nowISO()
      });
      await window.JarvisStorage.put('meetings', m);
      toast('Встреча обновлена', 'success');
    } else {
      const m = {
        id: window.JarvisStorage.genId(),
        title, topic, date: dateIso, reminderMinutes, projectId,
        participants, lastSummary, openQuestions,
        createdAt: window.JarvisStorage.nowISO(),
        updatedAt: window.JarvisStorage.nowISO()
      };
      await window.JarvisStorage.put('meetings', m);
      toast('Встреча создана', 'success');
    }

    closeModal();
    window.JarvisAudio.success();
    await refreshCurrentPanel();
  }

  async function deleteMeetingById(id) {
    if (!id) return;
    let confirmed = false;
    try { confirmed = window.confirm('Удалить встречу?'); } catch (_) { confirmed = true; }
    if (!confirmed) return;
    await window.JarvisStorage.remove('meetings', id);
    toast('Встреча удалена', 'success');
    window.JarvisAudio.click();
    closeModal();
    await refreshCurrentPanel();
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
      (meeting.openQuestions || []).map((q, i) => (i + 1) + '. ' + q).join('\n') || '—',
      '',
      'Обсуждение:', '[ваши заметки]',
      '', 'Решения:', '[решения]',
      '', 'Следующие шаги:', '[ ] ...'
    ];
    return { subject, body: lines.join('\n') };
  }

  async function handleMeetingReport(meetingId) {
    const m = await window.JarvisStorage.get('meetings', meetingId);
    if (!m) return;
    const report = generateMeetingReport(m);
    const mailto = 'mailto:?subject=' + encodeURIComponent(report.subject) +
      '&body=' + encodeURIComponent(report.body);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText('Тема: ' + report.subject + '\n\n' + report.body);
        toast('Отчёт скопирован в буфер', 'success', 3000);
      }
    } catch (_) { toast('Не удалось скопировать отчёт', 'warn'); }
    setTimeout(() => { try { window.location.href = mailto; } catch (_) {} }, 400);
  }

  /* ------------------------------------------------------------------------
     14. КАЛЕНДАРЬ
     ------------------------------------------------------------------------ */

  function getEventsMap(tasks, meetings) {
    const map = {};
    tasks.forEach(t => {
      if (!t.deadline) return;
      const key = dateKeyFromIso(t.deadline);
      if (!key) return;
      if (!map[key]) map[key] = [];
      map[key].push({
        type: 'task', id: t.id, title: t.title, date: t.deadline,
        done: !!t.done, priority: t.priority,
        overdue: !t.done && isOverdue(t.deadline)
      });
    });
    meetings.forEach(m => {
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
      return d.getFullYear() + '-' +
        String(d.getMonth() + 1).padStart(2, '0') + '-' +
        String(d.getDate()).padStart(2, '0');
    } catch (_) { return null; }
  }

  function monthLabel(year, month) {
    const months = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
      'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
    return months[month] + ' ' + year;
  }

  async function renderCalendar() {
    const container = DOM.calendarContent;
    if (!container) return;
    const tasks = await window.JarvisStorage.getAll('tasks');
    const meetings = await window.JarvisStorage.getAll('meetings');
    const eventsMap = getEventsMap(tasks, meetings);

    const cal = state.calendar;
    const year = cal.year, month = cal.month;
    const firstDay = new Date(year, month, 1);
    const startWeekday = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = new Date();
    const todayKey = today.getFullYear() + '-' +
      String(today.getMonth() + 1).padStart(2, '0') + '-' +
      String(today.getDate()).padStart(2, '0');
    const selectedKey = cal.selectedDate || todayKey;

    let html = '';
    html += '<div class="calendar-header">' +
      '<button class="calendar-nav-btn" data-calendar-nav="prev" aria-label="Предыдущий месяц">‹</button>' +
      '<div class="calendar-month-label">' + escapeHtml(monthLabel(year, month)) + '</div>' +
      '<button class="calendar-nav-btn" data-calendar-nav="next" aria-label="Следующий месяц">›</button>' +
    '</div>';

    html += '<div class="calendar-weekdays">' +
      ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(d => '<div class="calendar-weekday">' + d + '</div>').join('') +
    '</div>';

    html += '<div class="calendar-grid">';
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
        const taskEvents = dayEvents.filter(e => e.type === 'task');
        const meetingEvents = dayEvents.filter(e => e.type === 'meeting');
        const maxDots = 4;
        let shown = 0;
        taskEvents.slice(0, maxDots).forEach(e => {
          const cls = e.done ? 'done' : (e.overdue ? 'task overdue' : 'task');
          dots += '<span class="calendar-dot ' + cls + '"></span>';
          shown++;
        });
        meetingEvents.slice(0, Math.max(0, maxDots - shown)).forEach(() => {
          dots += '<span class="calendar-dot meeting"></span>';
        });
      }

      const cls = 'calendar-day' + (isToday ? ' today' : '') + (isSelected ? ' selected' : '');
      html += '<button class="' + cls + '" data-calendar-day="' + dateKey + '">' +
        '<span class="calendar-day-number">' + d + '</span>' +
        (dots ? '<span class="calendar-day-dots">' + dots + '</span>' : '') +
      '</button>';
    }
    html += '</div>';

    const dayEvents = eventsMap[selectedKey] || [];
    html += '<div class="calendar-events">';
    html += '<div class="calendar-events-title">' + escapeHtml(selectedKey.split('-').reverse().join('.')) + '</div>';
    if (!dayEvents.length) {
      html += '<div class="empty-state">Событий на этот день нет</div>';
    } else {
      dayEvents.sort((a, b) => new Date(a.date) - new Date(b.date));
      html += dayEvents.map(e => {
        const cls = 'calendar-event-item' +
          (e.type === 'meeting' ? ' meeting' : '') +
          (e.overdue ? ' overdue' : '') +
          (e.done ? ' done' : '');
        const icon = e.type === 'meeting' ? '👥' : (e.done ? '✅' : (e.overdue ? '⚠' : '⬜'));
        return '<div class="' + cls + '">' +
          '<span class="event-time">' + escapeHtml(formatTime(e.date)) + '</span>' +
          '<span class="event-title">' + icon + ' ' + escapeHtml(e.title || '') + '</span>' +
          '<button class="task-action-btn danger" data-calendar-delete="' + e.type + ':' + escapeHtml(e.id) + '" title="Удалить">×</button>' +
        '</div>';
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
     15. WIKI / ИДЕИ
     ------------------------------------------------------------------------ */

  async function renderWiki() {
    const container = DOM.wikiList;
    if (!container) return;
    const wiki = await window.JarvisStorage.getAll('wiki');
    if (!wiki.length) { container.innerHTML = '<div class="empty-state">Wiki-решений пока нет</div>'; return; }
    container.innerHTML = wiki.map(w => {
      const stepsHtml = Array.isArray(w.steps) && w.steps.length
        ? '<ol style="padding-left:18px;margin-top:8px;color:var(--text-dim);font-size:13px">' +
          w.steps.map(s => '<li style="margin-bottom:3px">' + escapeHtml(s) + '</li>').join('') + '</ol>' : '';
      const tagsHtml = w.tags && w.tags.length
        ? '<div class="task-meta" style="margin-top:8px">' +
          w.tags.map(t => '<span style="padding:2px 8px;border-radius:999px;border:1px solid var(--glass-border);font-size:9px">' + escapeHtml(t) + '</span>').join('') +
        '</div>' : '';
      return '<div class="wiki-item" data-wiki-id="' + escapeHtml(w.id) + '">' +
        '<div class="task-title">' + escapeHtml(w.title || '') + '</div>' +
        (w.content ? '<div style="font-size:12px;color:var(--text-dim);margin-top:4px">' + escapeHtml(w.content) + '</div>' : '') +
        stepsHtml + tagsHtml +
      '</div>';
    }).join('');
  }

  async function renderIdeas() {
    const container = DOM.ideasList;
    if (!container) return;
    const ideas = await window.JarvisStorage.getAll('ideas');
    if (!ideas.length) { container.innerHTML = '<div class="empty-state">Идей пока нет</div>'; return; }
    container.innerHTML = ideas.map(i => {
      const potential = i.potential || 'medium';
      const color = potential === 'high' ? 'var(--lime)' : potential === 'low' ? 'var(--text-muted)' : 'var(--amber)';
      const label = potential === 'high' ? 'Высокий потенциал' : potential === 'low' ? 'Низкий потенциал' : 'Средний потенциал';
      return '<div class="idea-item" data-idea-id="' + escapeHtml(i.id) + '">' +
        '<div style="font-size:13px;color:var(--text);line-height:1.45">' + escapeHtml(i.text || '') + '</div>' +
        '<div class="task-meta" style="margin-top:8px">' +
          '<span class="task-priority" style="color:' + color + '">' + label + '</span>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  /* ------------------------------------------------------------------------
     16. АНАЛИТИКА / УЗКИЕ МЕСТА
     ------------------------------------------------------------------------ */

  async function renderAnalytics() {
    const container = DOM.analyticsContent;
    if (!container) return;
    const projects = await window.JarvisStorage.getAll('projects');
    const tasks = await window.JarvisStorage.getAll('tasks');
    const total = tasks.length;
    const done = tasks.filter(t => t.done).length;
    const overdue = tasks.filter(t => !t.done && isOverdue(t.deadline)).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    const highCount = tasks.filter(t => !t.done && t.priority === 'high').length;
    const medCount = tasks.filter(t => !t.done && t.priority === 'medium').length;
    const lowCount = tasks.filter(t => !t.done && t.priority === 'low').length;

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
    stats.forEach(s => {
      html += '<div class="analytics-card" style="flex-direction:column;align-items:flex-start;gap:4px">' +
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
      projects.forEach(p => {
        const pTasks = tasks.filter(t => t.projectId === p.id);
        const pDone = pTasks.filter(t => t.done).length;
        const pTotal = pTasks.length;
        const pPct = pTotal > 0 ? Math.round((pDone / pTotal) * 100) : 0;
        const pClass = progressClass(pPct);
        html += '<div class="analytics-card" style="flex-direction:column;align-items:stretch;gap:6px">' +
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
    const overdue = tasks.filter(t => !t.done && isOverdue(t.deadline));
    const dueSoon = tasks.filter(t => !t.done && isDueSoon(t.deadline));
    if (!overdue.length && !dueSoon.length) {
      container.innerHTML = '<div class="empty-state">Узких мест не обнаружено. Отличная работа!</div>';
      return;
    }
    let html = '';
    if (overdue.length) {
      html += '<div class="section-title">Просрочено</div>';
      overdue.sort((a, b) => (a.deadline || '') < (b.deadline || '') ? -1 : 1);
      overdue.forEach(t => {
        html += '<div class="bottleneck-item">' +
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
      dueSoon.sort((a, b) => (a.deadline || '') < (b.deadline || '') ? -1 : 1);
      dueSoon.forEach(t => {
        html += '<div class="bottleneck-item">' +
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
     17. ОТЧЁТЫ (time tracking)
     ------------------------------------------------------------------------ */

  async function populateReportProjectSelect() {
    if (!DOM.selectReportProject) return;
    const projects = await window.JarvisStorage.getAll('projects');
    const current = DOM.selectReportProject.value || '';
    DOM.selectReportProject.innerHTML = '<option value="">Все проекты</option>';
    projects.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name || 'Без названия';
      DOM.selectReportProject.appendChild(opt);
    });
    DOM.selectReportProject.value = current;
  }

  async function renderReports() {
    const container = DOM.reportsContent;
    if (!container) return;

    const f = state.reportsFilters;
    const tasks = await window.JarvisStorage.getAll('tasks');
    const entries = await window.JarvisStorage.getAll('timeEntries');
    const projects = await window.JarvisStorage.getAll('projects');

    const now = new Date();
    let dateFrom, dateTo;
    if (f.period === 'today') {
      dateFrom = now.toISOString().slice(0, 10);
      dateTo = dateFrom;
    } else if (f.period === 'week') {
      const weekStart = new Date(now);
      const dow = now.getDay();
      const diff = dow === 0 ? 6 : dow - 1;
      weekStart.setDate(now.getDate() - diff);
      weekStart.setHours(0, 0, 0, 0);
      dateFrom = weekStart.toISOString().slice(0, 10);
      dateTo = now.toISOString().slice(0, 10);
    } else if (f.period === 'month') {
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      dateFrom = monthStart.toISOString().slice(0, 10);
      dateTo = now.toISOString().slice(0, 10);
    } else {
      dateFrom = f.dateFrom || '2020-01-01';
      dateTo = f.dateTo || now.toISOString().slice(0, 10);
    }

    let filtered = entries.filter(e => {
      if (e.date < dateFrom || e.date > dateTo) return false;
      if (f.author && (e.author || '').toLowerCase().indexOf(f.author.toLowerCase()) === -1) return false;
      return true;
    });

    const taskMap = {};
    tasks.forEach(t => { taskMap[t.id] = t; });

    if (f.projectId) {
      filtered = filtered.filter(e => {
        let t = taskMap[e.taskId];
        while (t) {
          if (t.projectId === f.projectId) return true;
          if (!t.parentId) break;
          t = taskMap[t.parentId];
        }
        return false;
      });
    }

    if (f.tag) {
      const tagLower = f.tag.toLowerCase().replace(/^#/, '');
      filtered = filtered.filter(e => {
        let t = taskMap[e.taskId];
        while (t) {
          if (Array.isArray(t.tags) && t.tags.some(tag => tag.toLowerCase().replace(/^#/, '') === tagLower)) return true;
          if (!t.parentId) break;
          t = taskMap[t.parentId];
        }
        return false;
      });
    }

    let totalMinutes = 0;
    const byAuthor = {};
    const byProject = {};
    const byTag = {};
    const byTask = {};

    filtered.forEach(e => {
      totalMinutes += (e.minutes || 0);
      const author = e.author || 'Без автора';
      byAuthor[author] = (byAuthor[author] || 0) + e.minutes;

      const task = taskMap[e.taskId];
      if (task) {
        const project = task.projectId ? projects.find(p => p.id === task.projectId) : null;
        const projName = project ? project.name : 'Без проекта';
        byProject[projName] = (byProject[projName] || 0) + e.minutes;

        const tags = new Set();
        let t = task;
        while (t) {
          if (Array.isArray(t.tags)) t.tags.forEach(tag => tags.add(tag));
          if (!t.parentId) break;
          t = taskMap[t.parentId];
        }
        if (tags.size === 0) byTag['(без тегов)'] = (byTag['(без тегов)'] || 0) + e.minutes;
        else tags.forEach(tag => byTag[tag] = (byTag[tag] || 0) + e.minutes);

        byTask[e.taskId] = (byTask[e.taskId] || 0) + e.minutes;
      }
    });

    let html = '';
    html += '<div class="report-summary-card">' +
      '<div class="report-total">' + formatMinutes(totalMinutes) + '</div>' +
      '<div class="report-label">Всего за период · ' + filtered.length + ' записей</div>' +
    '</div>';

    if (!filtered.length) {
      html += '<div class="empty-state">Нет записей за выбранный период</div>';
      container.innerHTML = html;
      return;
    }

    if (Object.keys(byAuthor).length) {
      html += '<div class="section-title">По авторам</div>';
      Object.entries(byAuthor).sort((a, b) => b[1] - a[1]).forEach(([author, mins]) => {
        html += '<div class="report-row"><span class="report-name">' + escapeHtml(author) + '</span>' +
          '<span class="report-value">' + formatMinutes(mins) + '</span></div>';
      });
    }

    if (Object.keys(byProject).length) {
      html += '<div class="section-title" style="margin-top:16px">По проектам</div>';
      Object.entries(byProject).sort((a, b) => b[1] - a[1]).forEach(([proj, mins]) => {
        html += '<div class="report-row"><span class="report-name">' + escapeHtml(proj) + '</span>' +
          '<span class="report-value">' + formatMinutes(mins) + '</span></div>';
      });
    }

    if (Object.keys(byTag).length) {
      html += '<div class="section-title" style="margin-top:16px">По тегам</div>';
      Object.entries(byTag).sort((a, b) => b[1] - a[1]).forEach(([tag, mins]) => {
        html += '<div class="report-row"><span class="report-name">' + escapeHtml(tag) + '</span>' +
          '<span class="report-value">' + formatMinutes(mins) + '</span></div>';
      });
    }

    html += '<div class="section-title" style="margin-top:16px">Топ задач</div>';
    Object.entries(byTask).sort((a, b) => b[1] - a[1]).slice(0, 20).forEach(([taskId, mins]) => {
      const task = taskMap[taskId];
      if (!task) return;
      html += '<div class="report-row"><span class="report-name">' + escapeHtml(task.title || '') + '</span>' +
        '<span class="report-value">' + formatMinutes(mins) + '</span></div>';
    });

    container.innerHTML = html;
  }

  /* ------------------------------------------------------------------------
     18. ТЕГИ
     ------------------------------------------------------------------------ */

  async function renderTags() {
    const container = DOM.tagsList;
    if (!container) return;
    const tags = await window.JarvisStorage.getAll('tags');
    if (!tags.length) { container.innerHTML = '<div class="empty-state">Тегов пока нет</div>'; return; }
    container.innerHTML = tags.map(t =>
      '<div class="tag-item">' +
        '<span class="tag-name">' + escapeHtml(t.name || '') + '</span>' +
        '<button class="tag-remove" data-tag-remove="' + escapeHtml(t.id) + '" aria-label="Удалить">×</button>' +
      '</div>'
    ).join('');
  }

  async function addTag() {
    const input = DOM.inputNewTag;
    if (!input) return;
    const name = input.value.trim();
    if (!name) return;
    const existing = await window.JarvisStorage.getAll('tags');
    const dup = existing.some(t => (t.name || '').toLowerCase() === name.toLowerCase());
    if (dup) { toast('Такой тег уже существует', 'warn'); return; }
    await window.JarvisStorage.put('tags', { id: window.JarvisStorage.genId(), name });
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
     19. ЛОГИ
     ------------------------------------------------------------------------ */

  async function renderLogs() {
    const container = DOM.logsContent;
    if (!container) return;
    const logs = await window.JarvisStorage.getLogs(50);
    if (!logs.length) { container.innerHTML = '<div class="empty-state">Логов пока нет</div>'; return; }
    container.innerHTML = logs.map(l => {
      const t = new Date(l.time || 0);
      const time = String(t.getHours()).padStart(2, '0') + ':' +
        String(t.getMinutes()).padStart(2, '0') + ':' +
        String(t.getSeconds()).padStart(2, '0');
      const cls = l.level === 'error' ? 'log-entry log-error' : 'log-entry';
      return '<div class="' + cls + '"><span class="log-time">' + time + '</span>' + escapeHtml(l.message || '') + '</div>';
    }).join('');
  }

  /* ------------------------------------------------------------------------
     20. БРИФИНГ
     ------------------------------------------------------------------------ */

  async function openBriefing() {
    window.JarvisAudio.briefingStart();
    const meetings = await window.JarvisStorage.getAll('meetings');
    const projects = await window.JarvisStorage.getAll('projects');
    const validIds = new Set(projects.map(p => p.id));

    const now = Date.now();
    const upcoming = meetings
      .filter(m => {
        if (m.projectId && !validIds.has(m.projectId)) return false;
        return m.date && new Date(m.date).getTime() >= now;
      })
      .sort((a, b) => new Date(a.date) - new Date(b.date));

    let html = '';
    let voiceText = '';

    if (!upcoming.length) {
      html = '<div class="briefing-block">' +
        '<div class="briefing-block-title">Встреч не запланировано</div>' +
        '<p>В ближайшее время нет запланированных встреч.</p>' +
      '</div>';
      voiceText = 'Брифинг. В ближайшее время встреч не запланировано.';
    } else {
      const next = upcoming[0];
      const nextTime = new Date(next.date);
      const diff = nextTime.getTime() - now;
      const hours = Math.floor(diff / 3600000);
      const minutes = Math.floor((diff % 3600000) / 60000);

      html += '<div class="briefing-block">' +
        '<div class="briefing-block-title">Ближайшая встреча</div>' +
        '<p><strong>' + escapeHtml(next.title || '') + '</strong></p>' +
        (next.topic ? '<p>' + escapeHtml(next.topic) + '</p>' : '') +
        '<p style="color:var(--cyan);font-size:11px;margin-top:4px">Через ' + hours + 'ч ' + minutes + 'м</p>' +
      '</div>';

      voiceText = 'Брифинг. Ближайшая встреча: ' + (next.title || '') +
        '. Через ' + hours + ' часов ' + minutes + ' минут. ';

      if (next.participants && next.participants.length) {
        html += '<div class="briefing-block">' +
          '<div class="briefing-block-title">Участники</div>' +
          '<ul>' + next.participants.map(p => '<li>' + escapeHtml(p) + '</li>').join('') + '</ul>' +
        '</div>';
        voiceText += 'Участники: ' + next.participants.join(', ') + '. ';
      }
      if (next.lastSummary) {
        html += '<div class="briefing-block">' +
          '<div class="briefing-block-title">Итоги прошлого обсуждения</div>' +
          '<p>' + escapeHtml(next.lastSummary) + '</p>' +
        '</div>';
        voiceText += 'Итоги: ' + next.lastSummary + '. ';
      }
      if (next.openQuestions && next.openQuestions.length) {
        html += '<div class="briefing-block">' +
          '<div class="briefing-block-title">Зависшие вопросы</div>' +
          '<ul>' + next.openQuestions.map(q => '<li>' + escapeHtml(q) + '</li>').join('') + '</ul>' +
        '</div>';
        voiceText += 'Вопросы: ' + next.openQuestions.join('. ') + '. ';
      }
    }

    DOM.briefingBody.innerHTML = html;
    DOM.briefingDrawer._voiceText = voiceText;
    DOM.briefingDrawer.classList.remove('hidden');
    DOM.btnBriefing.classList.add('flash');
    setTimeout(() => DOM.btnBriefing.classList.remove('flash'), 1500);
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
     21. ТРЕВОЖНЫЙ РЕЖИМ
     ------------------------------------------------------------------------ */

  async function toggleAlarm() {
    state.alarmMode = !state.alarmMode;
    if (state.alarmMode) {
      DOM.btnAlarm.classList.add('active');
      window.JarvisAudio.alarmPulse();
      const allTasks = await window.JarvisStorage.getAll('tasks');
      const critical = allTasks.filter(t => !t.done && (t.priority === 'high' || isOverdue(t.deadline) || isDueSoon(t.deadline)));
      switchTab('plan');
      switchSubtab('plan', 'tasks');
      if (!critical.length) toast('⚠ ТРЕВОЖНЫЙ РЕЖИМ: критических задач нет', 'warn', 5000);
      else toast('⚠ ТРЕВОЖНЫЙ РЕЖИМ: ' + critical.length + ' из ' + allTasks.length, 'warn', 5000);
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
     22. РЕЕСТР ИИ-ПРОВАЙДЕРОВ
     ------------------------------------------------------------------------ */

  const AI_PROVIDERS = {
    deepseek: {
      id: 'deepseek', label: 'DeepSeek',
      keyPlaceholder: 'sk-...', keyHint: 'platform.deepseek.com/api_keys',
      description: 'DeepSeek V4.1 Flash / V4 Pro. Flash поддерживает vision.',
      models: ['deepseek-flash', 'deepseek-v4-pro'],
      supportsVision: true, noKey: false,
      requiresFolderId: false, requiresProjectId: false,
      buildRequest: function (prompt, img, mime, o) {
        const messages = [];
        if (o.systemPrompt) messages.push({ role: 'system', content: o.systemPrompt });
        const userContent = [];
        if (img) userContent.push({ type: 'image_url', image_url: { url: 'data:' + (mime || 'image/jpeg') + ';base64,' + img } });
        userContent.push({ type: 'text', text: prompt });
        messages.push({ role: 'user', content: userContent.length === 1 && userContent[0].type === 'text' ? prompt : userContent });
        const body = { model: o.model, messages, max_tokens: 2048, temperature: 0.7, stream: false };
        if (o.structured && !img && shouldUseJsonResponseFormat(o.model)) body.response_format = { type: 'json_object' };
        return { url: 'https://api.deepseek.com/chat/completions', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + o.apiKey }, body };
      },
      parseResponse: data => (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || ''
    },

    gemini: {
      id: 'gemini', label: 'Google Gemini',
      keyPlaceholder: 'AIza...', keyHint: 'aistudio.google.com/apikey',
      description: 'Google Gemini. Есть бесплатный тариф, поддерживает изображения.',
      models: ['gemini-3-pro-preview', 'gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash', 'gemini-2.0-flash-lite'],
      supportsVision: true, noKey: false, requiresFolderId: false, requiresProjectId: false,
      buildRequest: function (prompt, img, mime, o) {
        const url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
          encodeURIComponent(o.model) + ':generateContent?key=' + encodeURIComponent(o.apiKey);
        const parts = [];
        if (img) parts.push({ inline_data: { mime_type: mime || 'image/jpeg', data: img } });
        parts.push({ text: prompt });
        const body = { contents: [{ role: 'user', parts }], systemInstruction: { parts: [{ text: o.systemPrompt || '' }] } };
        if (o.structured && !img) body.generationConfig = { responseMimeType: 'application/json' };
        return { url, headers: { 'Content-Type': 'application/json' }, body };
      },
      parseResponse: function (data) {
        const parts = (data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
        return parts.map(p => p.text || '').filter(Boolean).join('\n');
      }
    },

    claude: {
      id: 'claude', label: 'Anthropic Claude',
      keyPlaceholder: 'sk-ant-...', keyHint: 'console.anthropic.com',
      description: 'Claude от Anthropic. Сильные рассуждения, поддерживает изображения.',
      models: ['claude-opus-4-5', 'claude-sonnet-4-5', 'claude-haiku-4-5', 'claude-opus-4-1'],
      supportsVision: true, noKey: false, requiresFolderId: false, requiresProjectId: false,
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
          body: { model: o.model, max_tokens: 2048, system: o.systemPrompt || '', messages: [{ role: 'user', content }] }
        };
      },
      parseResponse: data => ((data && data.content) || []).map(p => p.text || '').filter(Boolean).join('\n')
    },

    openai: {
      id: 'openai', label: 'OpenAI GPT',
      keyPlaceholder: 'sk-...', keyHint: 'platform.openai.com/api-keys',
      description: 'OpenAI GPT-5 / GPT-4.1 / GPT-4o. Поддерживает изображения.',
      models: ['gpt-5', 'gpt-5-mini', 'gpt-5-nano', 'gpt-4.1', 'gpt-4o-mini', 'gpt-4o'],
      supportsVision: true, noKey: false, requiresFolderId: false, requiresProjectId: false,
      buildRequest: function (prompt, img, mime, o) {
        const messages = [];
        if (o.systemPrompt) messages.push({ role: 'system', content: o.systemPrompt });
        const userContent = [];
        if (img) userContent.push({ type: 'image_url', image_url: { url: 'data:' + (mime || 'image/jpeg') + ';base64,' + img } });
        userContent.push({ type: 'text', text: prompt });
        messages.push({ role: 'user', content: userContent.length === 1 && userContent[0].type === 'text' ? prompt : userContent });
        const body = { model: o.model, messages, max_tokens: 2048, temperature: 0.7 };
        if (o.structured && !img && shouldUseJsonResponseFormat(o.model)) body.response_format = { type: 'json_object' };
        return { url: 'https://api.openai.com/v1/chat/completions', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + o.apiKey }, body };
      },
      parseResponse: data => (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || ''
    },

    openrouter: {
      id: 'openrouter', label: 'OpenRouter',
      keyPlaceholder: 'sk-or-...', keyHint: 'openrouter.ai/keys',
      description: 'Один ключ — десятки моделей (Claude, GPT, Gemini, DeepSeek...).',
      models: ['anthropic/claude-sonnet-4-5', 'openai/gpt-5-mini', 'google/gemini-2.5-flash', 'deepseek/deepseek-flash', 'meta-llama/llama-3.3-70b-instruct'],
      supportsVision: true, noKey: false, requiresFolderId: false, requiresProjectId: false,
      buildRequest: function (prompt, img, mime, o) {
        const messages = [];
        if (o.systemPrompt) messages.push({ role: 'system', content: o.systemPrompt });
        const userContent = [];
        if (img) userContent.push({ type: 'image_url', image_url: { url: 'data:' + (mime || 'image/jpeg') + ';base64,' + img } });
        userContent.push({ type: 'text', text: prompt });
        messages.push({ role: 'user', content: userContent.length === 1 && userContent[0].type === 'text' ? prompt : userContent });
        const body = { model: o.model, messages, max_tokens: 2048, temperature: 0.7 };
        if (o.structured && !img && shouldUseJsonResponseFormat(o.model)) body.response_format = { type: 'json_object' };
        return {
          url: 'https://openrouter.ai/api/v1/chat/completions',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + o.apiKey, 'HTTP-Referer': 'https://jarvis.local', 'X-Title': 'Jarvis PWA' },
          body
        };
      },
      parseResponse: data => (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || ''
    },

    ollama: {
      id: 'ollama', label: 'Ollama (локально)',
      keyPlaceholder: 'Ключ не нужен', keyHint: 'ollama.com',
      description: 'Локальный сервер Ollama. Работает без интернета.',
      models: ['llama3.3', 'llama3.2', 'qwen2.5', 'gemma3', 'phi4', 'mistral', 'deepseek-r1', 'llava'],
      supportsVision: false, noKey: true, requiresFolderId: false, requiresProjectId: false,
      buildRequest: function (prompt, img, mime, o) {
        const messages = [];
        if (o.systemPrompt) messages.push({ role: 'system', content: o.systemPrompt });
        messages.push({ role: 'user', content: prompt });
        const body = { model: o.model, messages, stream: false };
        if (o.structured && !img) body.format = 'json';
        return { url: 'http://localhost:11434/v1/chat/completions', headers: { 'Content-Type': 'application/json' }, body };
      },
      parseResponse: data => (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || ''
    },

    yandex: {
      id: 'yandex', label: 'Яндекс (Yandex AI Studio)',
      keyPlaceholder: 'AQVN...', keyHint: 'console.yandex.cloud',
      description: 'Alice AI LLM, YandexGPT 5, gpt-oss. OpenAI-совместимый API, нужен folder_id.',
      models: ['aliceai-llm/latest', 'aliceai-llm-flash/latest', 'yandexgpt-5-pro/latest', 'yandexgpt-5-lite/latest', 'gpt-oss-20b/latest'],
      supportsVision: false, noKey: false, requiresFolderId: true, requiresProjectId: false,
      buildRequest: function (prompt, img, mime, o) {
        const modelUri = 'gpt://' + o.folderId + '/' + o.model;
        const messages = [];
        if (o.systemPrompt) messages.push({ role: 'system', content: o.systemPrompt });
        messages.push({ role: 'user', content: prompt });
        const body = { model: modelUri, messages, max_tokens: 2048, temperature: 0.7 };
        if (o.structured && !img && shouldUseJsonResponseFormat(o.model)) body.response_format = { type: 'json_object' };
        return {
          url: 'https://llm.api.cloud.yandex.net/v1/chat/completions',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Api-Key ' + o.apiKey, 'X-Folder-ID': o.folderId },
          body
        };
      },
      parseResponse: data => (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || ''
    },

    mws: {
      id: 'mws', label: 'MWS Cloud (GPT Model Hub)',
      keyPlaceholder: 'sk-...', keyHint: 'mws.ru → GPT Model Hub → API-ключ',
      description: 'MWS Cloud GPT Model Hub. Open-source модели. Нужен project_id.',
      models: ['qwen3.6-35b-a3b', 'qwen3-32b', 'qwen3-coder-480b', 'gpt-oss-120b', 'gpt-oss-20b', 'deepseek-r1-distill-qwen-32b'],
      supportsVision: false, noKey: false, requiresFolderId: false, requiresProjectId: true,
      buildRequest: function (prompt, img, mime, o) {
        const url = 'https://gpt.mwsapis.ru/projects/' + encodeURIComponent(o.projectId) + '/openai/v1/chat/completions';
        const messages = [];
        if (o.systemPrompt) messages.push({ role: 'system', content: o.systemPrompt });
        messages.push({ role: 'user', content: prompt });
        const body = { model: o.model, messages, max_tokens: 2048, temperature: 0.7 };
        if (o.structured && !img && shouldUseJsonResponseFormat(o.model)) body.response_format = { type: 'json_object' };
        return { url, headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + o.apiKey }, body };
      },
      parseResponse: data => (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || ''
    }
  };

  /* ------------------------------------------------------------------------
     23. ЕДИНЫЙ ВЫЗОВ ИИ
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
      apiKey, model, systemPrompt: (opts && opts.systemPromptOverride) || settings.systemPrompt || '',
      folderId, projectId, structured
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
      if (!text) { setApiStatus('error', 'Пустой ответ'); throw new Error('EMPTY_RESPONSE'); }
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
    let cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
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
    Object.keys(AI_PROVIDERS).forEach(id => {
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
    provider.models.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m; opt.textContent = m;
      if (m === p.model) modelFound = true;
      DOM.selectModel.appendChild(opt);
    });
    if (p.model && !modelFound) {
      const opt = document.createElement('option');
      opt.value = p.model; opt.textContent = p.model + ' (сохранённая)';
      DOM.selectModel.appendChild(opt);
    }
    DOM.selectModel.value = p.model || provider.models[0] || '';

    let hint = provider.supportsVision ? '✓ Поддерживает изображения' : '✗ Без изображений (OCR/офлайн)';
    if (provider.requiresFolderId) hint += ' · Требуется Folder ID';
    if (provider.requiresProjectId) hint += ' · Требуется Project ID';
    DOM.modelHint.textContent = hint;
  }

  function handleProviderChange() {
    const oldProviderId = state.settings.activeProvider;
    const oldProvider = AI_PROVIDERS[oldProviderId];
    if (oldProviderId && oldProvider) {
      if (!state.settings.providers) state.settings.providers = {};
      const pSettings = { apiKey: (DOM.inputApiKey.value || '').trim(), model: DOM.selectModel.value };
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
     24. ОФЛАЙН-ПАРСЕР + auto-detect project
     ------------------------------------------------------------------------ */

  function _parseDeadline(line, now) {
    const dayOffsets = [
      { re: /завтра/i, offset: 1 },
      { re: /послезавтра/i, offset: 2 },
      { re: /сегодня/i, offset: 0 }
    ];
    for (const d of dayOffsets) {
      if (d.re.test(line)) {
        const dd = new Date(now);
        dd.setDate(dd.getDate() + d.offset);
        const tm = line.match(/в\s+(\d{1,2})[:.](\d{2})/);
        if (tm) dd.setHours(parseInt(tm[1], 10), parseInt(tm[2], 10), 0, 0);
        else dd.setHours(18, 0, 0, 0);
        return dd.toISOString();
      }
    }
    const weekdays = [
      { name: 'понедельник', day: 1 }, { name: 'вторник', day: 2 },
      { name: 'среду', day: 3 }, { name: 'четверг', day: 4 },
      { name: 'пятницу', day: 5 }, { name: 'субботу', day: 6 },
      { name: 'воскресенье', day: 0 }
    ];
    for (const w of weekdays) {
      if (new RegExp(w.name, 'i').test(line)) {
        const dd = new Date(now);
        let diff = w.day - dd.getDay();
        if (diff <= 0) diff += 7;
        dd.setDate(dd.getDate() + diff);
        dd.setHours(18, 0, 0, 0);
        return dd.toISOString();
      }
    }
    const tm = line.match(/в\s+(\d{1,2})[:.](\d{2})/);
    if (tm) {
      const dd = new Date(now);
      dd.setHours(parseInt(tm[1], 10), parseInt(tm[2], 10), 0, 0);
      if (dd.getTime() < now.getTime()) dd.setDate(dd.getDate() + 1);
      return dd.toISOString();
    }
    return null;
  }

  function autoDetectProject(text, projects) {
    if (!text || !projects || !projects.length) return null;
    const lower = text.toLowerCase();
    let best = null, bestLen = 0;
    for (const p of projects) {
      if (!p.name) continue;
      const nameLower = p.name.toLowerCase();
      if (nameLower.length < 3) continue;
      if (lower.indexOf(nameLower) !== -1 && nameLower.length > bestLen) {
        best = p.id; bestLen = nameLower.length;
      }
    }
    return best;
  }

  async function offlineParse(text) {
    const projects = await window.JarvisStorage.getAll('projects');
    const tasks = [];
    const meetings = [];
    if (!text) return { tasks, meetings };

    const lines = text.split(/[.\n;!?]+/).map(l => l.trim()).filter(Boolean);
    const now = new Date();

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line || line.length < 3) continue;
      const isMeeting = /встреч|созвон|звонок|митинг|переговор|собеседован/i.test(line);

      let projectId = autoDetectProject(line, projects);
      if (!projectId && i === 0) projectId = autoDetectProject(text, projects);

      const deadline = _parseDeadline(line, now);
      let priority = 'medium';
      if (/\b(срочно|важно|критично|asap|high)\b/i.test(line)) priority = 'high';
      else if (/\b(низкий|потом|неважно|low)\b/i.test(line)) priority = 'low';

      if (isMeeting) {
        meetings.push({
          title: line, topic: line, participants: [],
          date: deadline || window.JarvisStorage.nowISO(),
          projectId
        });
      } else {
        tasks.push({
          title: line, priority, deadline, projectId, action: 'create'
        });
      }
    }
    return { tasks, meetings };
  }

  /* ------------------------------------------------------------------------
     25. ПРИМЕНЕНИЕ ЗАДАЧ + ВСТРЕЧ + UPDATES
     ------------------------------------------------------------------------ */

  async function applyParsedTasks(parsed) {
    const existingTasks = await window.JarvisStorage.getAll('tasks');
    const existingProjects = await window.JarvisStorage.getAll('projects');
    const existingMeetings = await window.JarvisStorage.getAll('meetings');

    const taskList = (parsed && Array.isArray(parsed.tasks)) ? parsed.tasks : [];
    const meetingList = (parsed && Array.isArray(parsed.meetings)) ? parsed.meetings : [];
    const updatesList = (parsed && Array.isArray(parsed.updates)) ? parsed.updates : [];
    let created = 0, updated = 0;

    /* Встречи */
    for (const m of meetingList) {
      if (!m || !m.title) continue;
      const dup = existingMeetings.find(em => similarity((em.title || '').toLowerCase(), m.title.toLowerCase()) > 0.6);
      if (dup) continue;
      const newMeeting = {
        id: window.JarvisStorage.genId(),
        title: m.title, topic: m.topic || m.title,
        participants: m.participants || [],
        date: m.date || window.JarvisStorage.nowISO(),
        reminderMinutes: 15,
        lastSummary: m.lastSummary || '',
        openQuestions: m.openQuestions || [],
        projectId: m.projectId || autoDetectProject(m.title, existingProjects),
        createdAt: window.JarvisStorage.nowISO(),
        updatedAt: window.JarvisStorage.nowISO()
      };
      await window.JarvisStorage.put('meetings', newMeeting);
      existingMeetings.push(newMeeting);
      created++;
    }

    /* Задачи */
    for (const item of taskList) {
      if (!item || !item.title) continue;
      const title = String(item.title).trim();
      if (!title) continue;

      if (item.action === 'update' && item.existingId) {
        const existing = existingTasks.find(t => t.id === item.existingId);
        if (existing) {
          if (item.priority) existing.priority = item.priority;
          if (item.deadline !== undefined) existing.deadline = item.deadline;
          if (typeof item.done === 'boolean') existing.done = item.done;
          if (item.tip) existing.tip = item.tip;
          if (item.projectId) existing.projectId = item.projectId;
          if (item.tags) existing.tags = item.tags;
          existing.updatedAt = window.JarvisStorage.nowISO();
          await window.JarvisStorage.put('tasks', existing);
          updated++;
          continue;
        }
      }

      const matched = existingTasks.find(t => similarity((t.title || '').toLowerCase(), title.toLowerCase()) > 0.6);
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
      if (!projectId) projectId = autoDetectProject(title, existingProjects);
      if (!projectId && item.projectName) {
        const found = existingProjects.find(p => (p.name || '').toLowerCase().indexOf(String(item.projectName).toLowerCase()) !== -1);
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

      /* order = max siblings + 1 */
      const siblings = existingTasks.filter(t => (t.projectId || null) === (projectId || null) && !t.parentId);
      const maxOrder = siblings.reduce((m, t) => Math.max(m, t.order || 0), -1);

      const newTask = {
        id: window.JarvisStorage.genId(),
        projectId, parentId: null, type: 'task',
        title, done: false, stage: 'todo',
        priority: item.priority || 'medium',
        deadline: item.deadline || null,
        tags: item.tags || [],
        tip: item.tip || null,
        order: maxOrder + 1,
        createdAt: window.JarvisStorage.nowISO(),
        updatedAt: window.JarvisStorage.nowISO()
      };
      await window.JarvisStorage.put('tasks', newTask);
      existingTasks.push(newTask);
      created++;
    }

    /* Updates (priority/deadline/order по existingId) */
    for (const u of updatesList) {
      if (!u || !u.existingId) continue;
      const t = existingTasks.find(x => x.id === u.existingId);
      if (!t) continue;
      if (u.priority) t.priority = u.priority;
      if (u.deadline !== undefined) t.deadline = u.deadline;
      if (u.order !== undefined) t.order = u.order;
      t.updatedAt = window.JarvisStorage.nowISO();
      await window.JarvisStorage.put('tasks', t);
      updated++;
    }

    return { created, updated };
  }

  /* ------------------------------------------------------------------------
     26. ОБРАБОТКА ВВОДА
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
          const contextTasks = existingTasks.slice(0, 50).map(t => ({
            id: t.id, title: t.title, projectId: t.projectId, done: !!t.done, priority: t.priority
          }));
          const contextProjects = existingProjects.map(p => ({ id: p.id, name: p.name }));

          const visionOk = !imageBase64 || activeProviderSupportsVision();
          const useImage = imageBase64 && visionOk ? imageBase64 : null;

          let prompt = 'Ты — Jarvis. Пользователь ввёл:\n"' + processedText + '"\n\n';
          if (useImage) prompt += 'Также приложено изображение. Проанализируй и извлеки задачи/события.\n\n';
          else if (imageBase64 && !visionOk) prompt += '(Изображение не обрабатывается провайдером — работай с текстом.)\n\n';

          prompt +=
            'Существующие задачи:\n' + JSON.stringify(contextTasks) + '\n\n' +
            'Существующие проекты:\n' + JSON.stringify(contextProjects) + '\n\n' +
            'Извлеки задачи/события И команды изменения задач. Если пользователь просит изменить приоритет, дедлайн или порядок — верни это в "updates".\n\n' +
            'Формат ответа (строгий JSON):\n' +
            '{\n' +
            '  "tasks": [{"title":"...","projectName":"название или null","priority":"high|medium|low","deadline":"ISO-дата или null","action":"create|update","existingId":"id или null","tip":["шаг 1"] или null,"tags":["#tag1"]}],\n' +
            '  "meetings": [{"title":"...","topic":"...","date":"ISO-дата","participants":["..."],"projectName":"или null"}],\n' +
            '  "updates": [{"existingId":"id","priority":"high|medium|low","deadline":"ISO-дата или null","order":0}],\n' +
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
      if (state.settings.voiceEnabled !== false) speakText(reply);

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
     27. ГОЛОСОВОЙ ВВОД
     ------------------------------------------------------------------------ */

  function isSecureContext() {
    const host = window.location.hostname;
    return window.location.protocol === 'https:' ||
      host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
  }

  function startVoice() {
    if (state.listening) return;
    if (!isSecureContext()) {
      toast('🎙 Голос работает только на HTTPS или localhost.', 'error', 7000);
      return;
    }
    if (!window.JarvisAudio.recognition.available()) {
      toast('🎙 Браузер не поддерживает распознавание речи.', 'error', 7000);
      return;
    }
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: 'microphone' }).then(st => {
        if (st.state === 'denied') {
          toast('🎙 Микрофон запрещён.', 'error', 6000);
          return;
        }
        _doStartVoice();
      }).catch(() => _doStartVoice());
    } else _doStartVoice();
  }

  async function _doStartVoice() {
    if (state.settings && state.settings.noiseSuppression !== false &&
        navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true }
        });
        stream.getTracks().forEach(t => t.stop());
      } catch (_) {}
    }
    state.listening = true;
    updateReactorState();
    DOM.btnVoice.classList.add('recording');
    DOM.statusIndicator.textContent = 'СЛУШАЮ...';
    window.JarvisAudio.listenStart();

    if (state.voiceTimeout) clearTimeout(state.voiceTimeout);
    state.voiceTimeout = setTimeout(() => {
      if (state.listening) { toast('⏱ Время ожидания истекло (60 с)', 'warn', 2000); stopVoice(); }
    }, 60000);

    _startRecognitionLoop();
  }

  function _startRecognitionLoop() {
    if (!state.listening) return;
    const ok = window.JarvisAudio.recognition.start({
      onResult: (text, isFinal) => {
        if (!isFinal && text) DOM.statusIndicator.textContent = '... ' + text.slice(-25);
        if (isFinal && text && state.listening) {
          const captured = text;
          state.listening = false;
          setTimeout(() => _finishRecognition(captured), 50);
        }
      },
      onWakeWord: () => { log('info', 'Пробуждено слово Jarvis'); window.JarvisAudio.success(); },
      onError: err => {
        log('error', 'Recognition error: ' + err.error);
        if (err.error === 'not-allowed' || err.error === 'service-not-allowed') {
          toast('🎙 Нет доступа к микрофону.', 'error', 6000); stopVoice(); return;
        }
        if (err.error === 'network') {
          toast('🎙 Ошибка сети при распознавании', 'error', 4000); stopVoice(); return;
        }
      },
      onEnd: () => {
        if (state.listening) {
          if (recognitionRestartTimer) clearTimeout(recognitionRestartTimer);
          recognitionRestartTimer = setTimeout(() => {
            recognitionRestartTimer = null;
            if (state.listening) _startRecognitionLoop();
          }, 200);
        }
      }
    });
    if (!ok) {
      toast('🎙 Не удалось запустить распознавание.', 'error', 5000);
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

  function stopVoice() { _finishRecognition(null); }
  function toggleVoice() { if (state.listening) stopVoice(); else startVoice(); }

  function startDictationInto(inputEl, buttonEl) {
    if (!inputEl) return;
    if (!isSecureContext()) { toast('🎙 Диктовка работает только на HTTPS.', 'error', 6000); return; }
    if (!window.JarvisAudio.recognition.available()) { toast('🎙 Браузер не поддерживает распознавание.', 'error', 6000); return; }

    if (activeDictation) {
      try { window.JarvisAudio.recognition.abort(); } catch (_) {}
      if (activeDictation.buttonEl) activeDictation.buttonEl.classList.remove('loading');
      activeDictation = null;
      return;
    }

    const originalText = inputEl.value || '';
    const originalPlaceholder = inputEl.placeholder;
    activeDictation = { inputEl, buttonEl, originalPlaceholder };

    if (buttonEl) {
      buttonEl.classList.add('loading');
      buttonEl.dataset.originalText = buttonEl.textContent;
      buttonEl.textContent = '⏹ Остановить диктовку';
    }
    inputEl.placeholder = '🎙 Говорите...';
    if (typeof inputEl.focus === 'function') inputEl.focus();

    let finalParts = [originalText ? originalText + ' ' : ''];
    window.JarvisAudio.recognition.start({
      onResult: (text, isFinal) => {
        if (text) {
          if (isFinal) { finalParts.push(text.trim() + ' '); inputEl.value = finalParts.join('').trim(); }
          else inputEl.value = (finalParts.join('') + text).trim();
        }
      },
      onWakeWord: () => {},
      onError: err => { log('error', 'Dictation error: ' + err.error); endDictation(); },
      onEnd: () => {}
    });
  }

  function endDictation() {
    if (!activeDictation) return;
    const { inputEl, buttonEl } = activeDictation;
    if (buttonEl) {
      buttonEl.classList.remove('loading');
      if (buttonEl.dataset.originalText) buttonEl.textContent = buttonEl.dataset.originalText;
    }
    if (inputEl) inputEl.placeholder = activeDictation.originalPlaceholder || '';
    try { window.JarvisAudio.recognition.abort(); } catch (_) {}
    activeDictation = null;
  }

  /* ------------------------------------------------------------------------
     28. КАМЕРА + OCR + ФАЙЛЫ
     ------------------------------------------------------------------------ */

  async function loadTesseract() {
    if (window.Tesseract) return window.Tesseract;
    return new Promise((resolve, reject) => {
      function tryLoad(url, onFail) {
        const s = document.createElement('script');
        s.src = url;
        s.onload = () => { if (window.Tesseract) resolve(window.Tesseract); else onFail(); };
        s.onerror = onFail;
        document.head.appendChild(s);
      }
      tryLoad('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js',
        () => tryLoad('https://unpkg.com/tesseract.js@5/dist/tesseract.min.js',
          () => reject(new Error('OCR load failed from both CDNs'))));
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
      toast('Файл не является изображением', 'error'); return;
    }
    let base64Data = null;
    try {
      const b64 = await fileToBase64(file);
      base64Data = b64.split(',')[1] || b64;
    } catch (e) { toast('Не удалось прочитать файл', 'error'); return; }

    let caption = '';
    try { caption = window.prompt('Опишите файл (или оставьте пустым):', '') || ''; } catch (_) { caption = ''; }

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
        toast('OCR не сработал.', 'warn', 4000);
      }
      base64Data = null;
    }

    await processUserInput(caption || 'Проанализируй изображение и извлеки задачи.', base64Data, file.type);
  }

  function openFilePicker() {
    if (!DOM.inputFile) return;
    DOM.inputFile.value = '';
    DOM.inputFile.click();
  }

  async function handleFileFromDevice(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    if (file.type && file.type.indexOf('image/') === 0) {
      let base64Data = null;
      try {
        const b64 = await fileToBase64(file);
        base64Data = b64.split(',')[1] || b64;
      } catch (e) { toast('Не удалось прочитать файл', 'error'); return; }
      let caption = '';
      try { caption = window.prompt('Опишите файл:', '') || ''; } catch (_) { caption = ''; }
      const activeId = state.settings.activeProvider || 'deepseek';
      const provider = AI_PROVIDERS[activeId];
      if (!(provider && provider.supportsVision)) base64Data = null;
      await processUserInput(caption || 'Проанализируй изображение.', base64Data, file.type);
      return;
    }

    const isText = file.type && (file.type.indexOf('text/') === 0 ||
      /\.(txt|md|csv|json|log|xml|yml|yaml)$/i.test(file.name || ''));
    if (isText) {
      try {
        const text = await file.text();
        await processUserInput(text.slice(0, 20000));
      } catch (e) { toast('Не удалось прочитать: ' + e.message, 'error'); }
      return;
    }

    toast('Формат "' + (file.type || file.name) + '" не поддерживается здесь. Используйте вкладку «Чат» для вложений.', 'warn', 5000);
  }

  /* ------------------------------------------------------------------------
     29. ЧАТ (с auto-recognition + task commands + attachments)
     ------------------------------------------------------------------------ */

  function autoResizeChatInput(el) {
    const input = el || DOM.chatInput;
    if (!input) return;
    input.style.height = 'auto';
    const maxH = 120;
    const newH = Math.min(input.scrollHeight, maxH);
    input.style.height = Math.max(newH, 40) + 'px';
    input.style.overflowY = input.scrollHeight > maxH ? 'auto' : 'hidden';
  }

  function resetChatInput() {
    const input = DOM.chatInput;
    if (!input) return;
    input.value = '';
    input.style.height = '40px';
    input.style.overflowY = 'hidden';
    try { if (typeof input.setSelectionRange === 'function') input.setSelectionRange(0, 0); } catch (_) {}
    autoResizeChatInput(input);
  }

  async function renderChat() {
    const container = DOM.chatMessages;
    if (!container) return;
    const messages = await window.JarvisStorage.getChatMessages();

    if (!messages.length) {
      container.innerHTML = '<div class="chat-empty">Чат пуст. Напишите Джарвису.<br>Попробуйте: «Создай задачу подготовить отчёт по проекту Запуск X до пятницы»</div>';
      return;
    }

    const html = messages.map(m => {
      const roleClass = m.role === 'user' ? 'user' : (m.role === 'system' ? 'system' : 'assistant');
      const time = formatTimestamp(m.time);
      let attachmentsHtml = '';
      if (Array.isArray(m.attachments) && m.attachments.length) {
        attachmentsHtml = m.attachments.map(a => {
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
        actionsHtml = '<div class="chat-message-actions">' +
          '<button class="chat-action-btn" data-chat-to-task="' + escapeHtml(m.id) + '">→ В задачу</button>' +
          '<button class="chat-action-btn" data-chat-speak="' + escapeHtml(m.id) + '">🔊 Озвучить</button>' +
        '</div>';
      }
      return '<div class="chat-message ' + roleClass + '" data-chat-msg-id="' + escapeHtml(m.id) + '">' +
        attachmentsHtml + escapeHtml(m.text || '') +
        (time ? '<span class="chat-message-time">' + escapeHtml(time) + '</span>' : '') +
        actionsHtml +
      '</div>';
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
    const t = document.getElementById('chat-typing');
    if (t && t.parentNode) t.parentNode.removeChild(t);
  }

  async function handleChatFileSelect(event) {
    const files = event.target.files;
    if (!files || !files.length) return;
    for (const file of files) {
      try {
        const dataUrl = await fileToBase64(file);
        let type = 'file';
        if (file.type && file.type.indexOf('image/') === 0) type = 'image';
        else if (file.type && file.type.indexOf('audio/') === 0) type = 'audio';
        state.chat.pendingAttachments.push({
          type, name: file.name || 'file', mime: file.type || 'application/octet-stream',
          size: file.size || 0, dataUrl
        });
      } catch (e) {
        toast('Не удалось прочитать файл: ' + e.message, 'error');
      }
    }
    if (state.chat.pendingAttachments.length) {
      toast('Прикреплено файлов: ' + state.chat.pendingAttachments.length, 'success', 2000);
    }
    event.target.value = '';
  }

  /* Автораспознавание команд создания задач/проектов */
  function detectCreateIntent(text) {
    const t = (text || '').toLowerCase();
    return /^(созда[йт]|добав[ьт]|новая|новый|запиши|поставь)\s+(задач|проект)/i.test(t) ||
           /\b(созда[йт]|добав[ьт]) (задачу|проект)\b/i.test(t);
  }

  /* Управление задачами через чат: приоритеты, дедлайны, порядок */
  async function tryApplyChatTaskCommands(text) {
    const t = (text || '').trim();
    if (!t) return null;

    const tasks = await window.JarvisStorage.getAll('tasks');
    if (!tasks.length) return null;

    const lower = t.toLowerCase();
    let action = null;
    let taskName = null;
    let value = null;

    /* Приоритет */
    if (/сдела[йт].*срочн|подними приоритет|поставь высокий приоритет/i.test(lower)) {
      action = 'priority'; value = 'high';
    } else if (/снизь приоритет|поставь низкий приоритет/i.test(lower)) {
      action = 'priority'; value = 'low';
    } else if (/поставь средний приоритет/i.test(lower)) {
      action = 'priority'; value = 'medium';
    }
    if (action === 'priority') {
      const m = t.match(/(?:сдела[йт]|подними приоритет|снизь приоритет|поставь .*? приоритет)\s+(.+?)(?:\s+срочн|\s*$)/i);
      taskName = m ? m[1].trim().replace(/[«»"']/g, '') : null;
    }

    /* Дедлайн */
    if (!action) {
      const mDeadline = t.match(/(?:дедлайн|срок|перенеси|сдвинь)\s+(.+?)\s+на\s+(.+)/i);
      if (mDeadline) {
        action = 'deadline';
        taskName = mDeadline[1].trim().replace(/[«»"']/g, '');
        const parsedDate = _parseDeadline(mDeadline[2], new Date());
        if (parsedDate) value = parsedDate;
      }
    }

    /* Порядок */
    if (!action) {
      const mUp = t.match(/(?:перемести|подними|поставь)\s+(.+?)\s+выше/i);
      const mDown = t.match(/(?:перемести|опусти)\s+(.+?)\s+ниже/i);
      if (mUp) { action = 'order-up'; taskName = mUp[1].trim().replace(/[«»"']/g, ''); }
      else if (mDown) { action = 'order-down'; taskName = mDown[1].trim().replace(/[«»"']/g, ''); }
    }

    if (!action || !taskName) return null;

    /* Найти задачу по имени */
    let matched = tasks.find(x => similarity((x.title || '').toLowerCase(), taskName.toLowerCase()) > 0.5);
    if (!matched) {
      matched = tasks.find(x => (x.title || '').toLowerCase().indexOf(taskName.toLowerCase()) !== -1);
    }
    if (!matched) return null;

    /* Применить */
    if (action === 'priority' && value) {
      matched.priority = value;
      matched.updatedAt = window.JarvisStorage.nowISO();
      await window.JarvisStorage.put('tasks', matched);
      const label = value === 'high' ? 'высокий' : value === 'low' ? 'низкий' : 'средний';
      await window.JarvisStorage.appendChatMessage({
        role: 'assistant',
        text: '✓ Приоритет задачи «' + matched.title + '» теперь ' + label + '.'
      });
      await renderChat();
      await refreshCurrentPanel();
      if (state.currentProjectId) await renderProjectDetailBody(state.currentProjectId);
      return 'priority';
    }

    if (action === 'deadline' && value) {
      matched.deadline = value;
      matched.updatedAt = window.JarvisStorage.nowISO();
      await window.JarvisStorage.put('tasks', matched);
      await window.JarvisStorage.appendChatMessage({
        role: 'assistant',
        text: '✓ Дедлайн задачи «' + matched.title + '» перенесён на ' + formatDate(value) + '.'
      });
      await renderChat();
      await refreshCurrentPanel();
      if (state.currentProjectId) await renderProjectDetailBody(state.currentProjectId);
      return 'deadline';
    }

    if (action === 'order-up' || action === 'order-down') {
      const siblings = tasks.filter(x => (x.projectId || null) === (matched.projectId || null) &&
        (x.parentId || null) === (matched.parentId || null));
      siblings.sort((a, b) => (a.order || 0) - (b.order || 0));
      const idx = siblings.findIndex(x => x.id === matched.id);
      if (idx === -1) return null;
      const swapIdx = action === 'order-up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= siblings.length) {
        await window.JarvisStorage.appendChatMessage({
          role: 'assistant',
          text: '⚠ Задача «' + matched.title + '» уже ' + (action === 'order-up' ? 'в самом верху' : 'в самом низу') + '.'
        });
        await renderChat();
        return action;
      }
      const a = siblings[idx], b = siblings[swapIdx];
      const tmp = a.order || 0;
      a.order = b.order || 0;
      b.order = tmp;
      a.updatedAt = window.JarvisStorage.nowISO();
      b.updatedAt = window.JarvisStorage.nowISO();
      await window.JarvisStorage.put('tasks', a);
      await window.JarvisStorage.put('tasks', b);
      await window.JarvisStorage.appendChatMessage({
        role: 'assistant',
        text: '✓ Задача «' + a.title + '» перемещена ' + (action === 'order-up' ? 'выше' : 'ниже') + '.'
      });
      await renderChat();
      await refreshCurrentPanel();
      if (state.currentProjectId) await renderProjectDetailBody(state.currentProjectId);
      return action;
    }

    return null;
  }

  async function sendChatMessage(text) {
    if (state.chat.busy) return;
    const trimmed = (text || '').trim();
    const attachments = state.chat.pendingAttachments.slice();
    if (!trimmed && !attachments.length) return;

    state.chat.busy = true;
    DOM.btnChatSend.disabled = true;
    state.chat.pendingAttachments = [];

    /* Сброс ДО первого await (баг #2) */
    resetChatInput();

    try {
      await window.JarvisStorage.appendChatMessage({
        role: 'user',
        text: trimmed || (attachments.length ? '(вложение)' : ''),
        attachments
      });
      await renderChat();
      renderChatTyping();

      /* 1. Auto-detection команд управления (priority/deadline/order) */
      if (trimmed && !attachments.length) {
        const commandResult = await tryApplyChatTaskCommands(trimmed);
        if (commandResult) {
          removeChatTyping();
          return;
        }
      }

      /* 2. Auto-detection создания задачи/проекта */
      if (trimmed && !attachments.length && detectCreateIntent(trimmed)) {
        removeChatTyping();
        await window.JarvisStorage.appendChatMessage({
          role: 'system',
          text: '🔄 Обрабатываю команду создания...'
        });
        await renderChat();
        await processUserInput(trimmed);
        return;
      }

      /* 3. Обычный чат с ИИ */
      const history = await window.JarvisStorage.getChatMessages();
      const recent = history.slice(-12);
      let messagesBlock = '';
      for (const m of recent) {
        if (m.role === 'user') messagesBlock += 'Пользователь: ' + (m.text || '') + '\n';
        else if (m.role === 'assistant') messagesBlock += 'Jarvis: ' + (m.text || '') + '\n';
      }

      let imageBase64 = null, imageMime = null;
      for (const a of attachments) {
        if (a.type === 'image' && a.dataUrl) {
          const match = a.dataUrl.match(/^data:([^;]+);base64,(.*)$/);
          if (match) { imageMime = match[1]; imageBase64 = match[2]; break; }
        }
      }

      let attachmentsNote = '';
      if (attachments.length) {
        attachmentsNote = '\nПриложенные файлы: ' + attachments.map(a => a.name + ' (' + a.mime + ')').join(', ');
      }

      const prompt = 'История чата:\n' + messagesBlock +
        '\nОтветь на последнее сообщение пользователя. Будь кратким.' + attachmentsNote;

      let reply = '';
      try {
        if (hasActiveProviderKey() && (navigator.onLine || state.settings.activeProvider === 'ollama')) {
          if (imageBase64 && activeProviderSupportsVision()) {
            reply = await callAI(prompt, imageBase64, imageMime);
          } else {
            reply = await callAI(prompt);
          }
        } else {
          reply = 'ИИ не подключён. Откройте «Система → Мозги и API» и вставьте ключ.';
        }
      } catch (err) {
        reply = 'Ошибка ИИ: ' + (err.message || 'неизвестная');
        log('error', 'Chat AI error: ' + err.message);
      }

      removeChatTyping();
      await window.JarvisStorage.appendChatMessage({ role: 'assistant', text: reply });
      await renderChat();
      if (state.settings.voiceEnabled !== false) speakText(reply.slice(0, 600));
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
    const msg = messages.find(m => m.id === msgId);
    if (!msg) return;
    await openTaskModal(null);
    DOM.inputTaskTitle.value = (msg.text || '').slice(0, 500);
  }

  async function chatMessageSpeak(msgId) {
    const messages = await window.JarvisStorage.getChatMessages();
    const msg = messages.find(m => m.id === msgId);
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
    const ctx = [];
    ctx.push('Обсуждаем задачу: "' + (task.title || '') + '"');
    if (task.priority) ctx.push('Приоритет: ' + task.priority);
    if (task.deadline) ctx.push('Дедлайн: ' + formatDate(task.deadline));
    if (task.tip) {
      const steps = Array.isArray(task.tip) ? task.tip : [String(task.tip)];
      ctx.push('Совет: ' + steps.join('; '));
    }
    await window.JarvisStorage.appendChatMessage({
      role: 'system',
      text: '📌 ' + ctx.join(' · ') + '. Задайте вопрос по этой задаче.'
    });
    switchTab('chat');
    await renderChat();
    if (DOM.chatInput) {
      DOM.chatInput.placeholder = 'Спросите про «' + (task.title || '').slice(0, 30) + '...»';
      DOM.chatInput.focus();
    }
  }

  /* ------------------------------------------------------------------------
     30. МОДАЛЬНЫЕ ОКНА (ручной ввод, проект)
     ------------------------------------------------------------------------ */

  function openManualInput() {
    DOM.modalTitle.textContent = 'Ручной ввод';
    DOM.formManualInput.classList.remove('hidden');
    DOM.formNewProject.classList.add('hidden');
    DOM.formTaskEdit.classList.add('hidden');
    DOM.formMeetingEdit.classList.add('hidden');
    DOM.formTimeEntry.classList.add('hidden');
    DOM.modalInput.classList.remove('hidden');
    DOM.textareaManual.value = '';
    DOM.textareaManual.placeholder = 'Например: Завтра в 10:00 встреча с Ивановым, обсудить запуск продукта.';
    setTimeout(() => { if (DOM.textareaManual) DOM.textareaManual.focus(); }, 100);
  }

  async function openProjectModal(projectId) {
    DOM.modalTitle.textContent = projectId ? 'Редактировать проект' : 'Новый проект';
    DOM.formManualInput.classList.add('hidden');
    DOM.formTaskEdit.classList.add('hidden');
    DOM.formMeetingEdit.classList.add('hidden');
    DOM.formTimeEntry.classList.add('hidden');
    DOM.formNewProject.classList.remove('hidden');
    DOM.modalInput.classList.remove('hidden');

    DOM.inputProjectIdHidden.value = '';
    DOM.inputProjectName.value = '';
    DOM.inputProjectDept.value = '';
    DOM.textareaProjectDesc.value = '';
    DOM.inputProjectStart.value = '';
    DOM.inputProjectEnd.value = '';

    if (projectId) {
      const p = await window.JarvisStorage.get('projects', projectId);
      if (p) {
        DOM.inputProjectIdHidden.value = p.id;
        DOM.inputProjectName.value = p.name || '';
        DOM.inputProjectDept.value = p.dept || '';
        DOM.textareaProjectDesc.value = p.description || '';
        DOM.inputProjectStart.value = p.startDate || '';
        DOM.inputProjectEnd.value = p.endDate || '';
      }
    }
    setTimeout(() => { if (DOM.inputProjectName) DOM.inputProjectName.focus(); }, 100);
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
    const id = DOM.inputProjectIdHidden.value;
    const name = DOM.inputProjectName.value.trim();
    if (!name) { toast('Введите название проекта', 'error'); return; }

    const startDate = DOM.inputProjectStart.value || null;
    const endDate = DOM.inputProjectEnd.value || null;

    if (id) {
      const p = await window.JarvisStorage.get('projects', id);
      if (!p) { toast('Проект не найден', 'error'); return; }
      p.name = name;
      p.dept = DOM.inputProjectDept.value.trim();
      p.description = DOM.textareaProjectDesc.value.trim();
      p.startDate = startDate;
      p.endDate = endDate;
      p.updatedAt = window.JarvisStorage.nowISO();
      await window.JarvisStorage.put('projects', p);
      toast('Проект обновлён', 'success');
      if (state.currentProjectId === id) {
        DOM.projectDetailTitle.textContent = name;
        await renderProjectDetailBody(id);
      }
    } else {
      const project = {
        id: window.JarvisStorage.genId(),
        name, dept: DOM.inputProjectDept.value.trim(),
        description: DOM.textareaProjectDesc.value.trim(),
        startDate, endDate,
        createdAt: window.JarvisStorage.nowISO(),
        updatedAt: window.JarvisStorage.nowISO()
      };
      await window.JarvisStorage.put('projects', project);
      toast('Проект создан', 'success');
      log('info', 'Создан проект: ' + name);
    }

    closeModal();
    window.JarvisAudio.success();
    await renderProjects();
  }

  /* ------------------------------------------------------------------------
     31. БЭКАП
     ------------------------------------------------------------------------ */

  async function exportBackup() {
    try {
      const json = await window.JarvisStorage.exportBackup();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'jarvis-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      window.JarvisAudio.success();
      toast('Бэкап скачан', 'success');
    } catch (e) { toast('Ошибка экспорта: ' + e.message, 'error'); }
  }

  async function importBackup(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = await window.JarvisStorage.importBackup(text);
      if (!result || !result.ok) {
        toast('Ошибка импорта: ' + (result ? result.error : 'unknown'), 'error');
        event.target.value = ''; return;
      }
      window.JarvisAudio.success();
      toast('Бэкап восстановлен', 'success');
      await loadSettings();
      await refreshCurrentPanel();
    } catch (e) { toast('Ошибка импорта: ' + e.message, 'error'); }
    event.target.value = '';
  }

  /* ------------------------------------------------------------------------
     32. ОЗВУЧКА СВОДКИ
     ------------------------------------------------------------------------ */

  async function voiceSummary() {
    const tasks = await window.JarvisStorage.getAll('tasks');
    const projects = await window.JarvisStorage.getAll('projects');
    const meetings = await window.JarvisStorage.getAll('meetings');
    const active = tasks.filter(t => !t.done);
    const overdue = active.filter(t => isOverdue(t.deadline));
    const dueSoon = active.filter(t => isDueSoon(t.deadline));

    let summary = 'Сводка дня. ';
    summary += 'Активных задач: ' + active.length + '. ';
    if (overdue.length) summary += 'Просрочено: ' + overdue.length + '. ';
    if (dueSoon.length) summary += 'Срочно на сегодня: ' + dueSoon.length + '. ';
    summary += 'Проектов: ' + projects.length + '. ';
    if (overdue.length) {
      summary += 'Просрочено: ' + overdue.slice(0, 3).map(t => t.title).join(', ') + '. ';
    }
    const upcoming = meetings
      .filter(m => m.date && new Date(m.date).getTime() >= Date.now())
      .sort((a, b) => new Date(a.date) - new Date(b.date));
    if (upcoming.length) {
      summary += 'Ближайшая встреча: ' + upcoming[0].title + ', ' + formatDate(upcoming[0].date) + '. ';
    }
    speakText(summary);
    toast('🔊 Озвучиваю сводку...', 'info', 2000);
  }

  /* ------------------------------------------------------------------------
     33. БУДИЛЬНИК / НАПОМИНАНИЯ
     ------------------------------------------------------------------------ */

  async function ensureNotificationPermission() {
    if (!('Notification' in window)) { toast('Уведомления не поддерживаются', 'error'); return false; }
    if (Notification.permission === 'granted') { toast('Уведомления уже разрешены', 'success'); return true; }
    if (Notification.permission === 'denied') { toast('Уведомления запрещены в браузере', 'error', 5000); return false; }
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') { toast('Уведомления разрешены', 'success'); return true; }
      toast('Уведомления не разрешены', 'warn'); return false;
    } catch (e) { toast('Ошибка: ' + e.message, 'error'); return false; }
  }

  function showLocalNotification(title, body, tag) {
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        const opts = { body, tag, icon: './icon.svg', badge: './icon.svg', renotify: false };
        try { new Notification(title, opts); return; } catch (_) {}
      }
    } catch (_) {}
    showReminderBanner(title, body);
  }

  function showReminderBanner(title, body) {
    const banner = document.createElement('div');
    banner.className = 'reminder-banner';
    banner.innerHTML = '<strong>' + escapeHtml(title) + '</strong><br>' + escapeHtml(body);
    banner.addEventListener('click', () => banner.remove());
    document.body.appendChild(banner);
    setTimeout(() => { if (banner.parentNode) banner.parentNode.removeChild(banner); }, 15000);
  }

  function playReminderSound() {
    if (!state.settings || state.settings.reminderSound === false) return;
    try {
      if (window.JarvisAudio && window.JarvisAudio.success) window.JarvisAudio.success();
    } catch (_) {}
  }

  async function checkReminders() {
    if (!state.settings || !state.settings.remindersEnabled) return;
    const defaultMinutes = state.settings.reminderMinutes || 15;
    const now = Date.now();

    try {
      const tasks = await window.JarvisStorage.getAll('tasks');
      const meetings = await window.JarvisStorage.getAll('meetings');

      for (const t of tasks) {
        if (t.done || !t.deadline) continue;
        const dl = new Date(t.deadline).getTime();
        if (isNaN(dl)) continue;
        const diff = dl - now;
        if (diff > 0 && diff <= defaultMinutes * 60000) {
          const slot = Math.floor(dl / 60000);
          const key = 'task:' + t.id + ':' + slot;
          if (!state.reminders.shown.has(key)) {
            state.reminders.shown.add(key);
            const mins = Math.max(1, Math.round(diff / 60000));
            showLocalNotification('⏰ Задача: ' + (t.title || ''), 'Дедлайн через ' + mins + ' мин', key);
            playReminderSound();
            log('info', 'Напоминание о задаче: ' + (t.title || ''));
          }
        }
      }

      for (const m of meetings) {
        if (!m.date) continue;
        const mt = new Date(m.date).getTime();
        if (isNaN(mt)) continue;
        const mMinutes = m.reminderMinutes || defaultMinutes;
        const diff = mt - now;
        if (diff > 0 && diff <= mMinutes * 60000) {
          const slot = Math.floor(mt / 60000);
          const key = 'meeting:' + m.id + ':' + slot;
          if (!state.reminders.shown.has(key)) {
            state.reminders.shown.add(key);
            const mins = Math.max(1, Math.round(diff / 60000));
            showLocalNotification('👥 Встреча: ' + (m.title || ''),
              'Через ' + mins + ' мин' + (m.topic ? ' · ' + m.topic : ''), key);
            playReminderSound();
            log('info', 'Напоминание о встрече: ' + (m.title || ''));
          }
        }
      }
    } catch (e) { log('warn', 'checkReminders: ' + e.message); }
  }

  function startReminderLoop() {
    if (state.reminders.timer) { clearInterval(state.reminders.timer); state.reminders.timer = null; }
    if (!state.settings || !state.settings.remindersEnabled) return;
    state.reminders.timer = setInterval(checkReminders, 30000);
    checkReminders();
  }

  /* ------------------------------------------------------------------------
     34. SERVICE WORKER + СЕТЬ
     ------------------------------------------------------------------------ */

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol === 'file:') return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js')
        .then(() => log('info', 'SW зарегистрирован'))
        .catch(err => log('warn', 'SW не зарегистрирован: ' + err.message));
    });
  }

  function updateNetworkIndicator() {
    const ind = DOM.networkIndicator;
    if (!ind) return;
    if (navigator.onLine) { ind.classList.remove('offline'); ind.title = 'Онлайн'; }
    else { ind.classList.add('offline'); ind.title = 'Офлайн'; }
  }

  /* ------------------------------------------------------------------------
     35. СОХРАНЕНИЕ ТИПА В WIKI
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
     36. СОБЫТИЯ
     ------------------------------------------------------------------------ */

  function bindEvents() {
    $$('.tab-btn').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
    $$('.subtab-btn').forEach(btn => btn.addEventListener('click', () => {
      const parent = btn.closest('.tab-panel');
      if (parent) switchSubtab(parent.dataset.panel, btn.dataset.subtab);
    }));

    DOM.btnVoice.addEventListener('click', toggleVoice);
    DOM.btnText.addEventListener('click', openManualInput);
    DOM.btnCamera.addEventListener('click', openCamera);
    DOM.inputCamera.addEventListener('change', handleCameraFile);
    if (DOM.btnFile) DOM.btnFile.addEventListener('click', openFilePicker);
    if (DOM.inputFile) DOM.inputFile.addEventListener('change', handleFileFromDevice);

    DOM.btnBriefing.addEventListener('click', openBriefing);
    DOM.btnAlarm.addEventListener('click', toggleAlarm);
    DOM.btnNewProject.addEventListener('click', () => openProjectModal(null));
    DOM.btnVoiceSummary.addEventListener('click', voiceSummary);
    DOM.btnBriefingClose.addEventListener('click', closeBriefing);
    if (DOM.btnBriefingVoice) DOM.btnBriefingVoice.addEventListener('click', speakBriefing);

    DOM.btnProjectBack.addEventListener('click', closeProjectDetail);
    if (DOM.btnProjectEdit) DOM.btnProjectEdit.addEventListener('click', () => {
      if (state.currentProjectId) openProjectModal(state.currentProjectId);
    });
    DOM.btnProjectDelete.addEventListener('click', deleteCurrentProject);

    /* Переключатель вида в проекте */
    if (DOM.projectViewSwitcher) {
      DOM.projectViewSwitcher.addEventListener('click', e => {
        const btn = e.target.closest('.project-view-btn');
        if (!btn) return;
        state.projectView = btn.dataset.projectView || 'list';
        updateProjectViewSwitcher();
        window.JarvisAudio.click();
        if (state.currentProjectId) renderProjectDetailBody(state.currentProjectId);
      });
    }

    DOM.btnModalClose.addEventListener('click', closeModal);
    DOM.btnManualCancel.addEventListener('click', closeModal);
    DOM.btnProjectCancel.addEventListener('click', closeModal);
    DOM.formManualInput.addEventListener('submit', handleManualSubmit);
    DOM.formNewProject.addEventListener('submit', handleNewProjectSubmit);
    DOM.formTaskEdit.addEventListener('submit', handleTaskSubmit);
    DOM.formMeetingEdit.addEventListener('submit', handleMeetingSubmit);
    DOM.formTimeEntry.addEventListener('submit', handleTimeEntrySubmit);
    if (DOM.btnTaskCancel) DOM.btnTaskCancel.addEventListener('click', closeModal);
    if (DOM.btnTaskDelete) DOM.btnTaskDelete.addEventListener('click', () => {
      const id = DOM.inputTaskId.value; if (id) deleteTaskById(id);
    });
    if (DOM.btnMeetingCancel) DOM.btnMeetingCancel.addEventListener('click', closeModal);
    if (DOM.btnMeetingDelete) DOM.btnMeetingDelete.addEventListener('click', () => {
      const id = DOM.inputMeetingId.value; if (id) deleteMeetingById(id);
    });
    if (DOM.btnTimeCancel) DOM.btnTimeCancel.addEventListener('click', closeModal);
    if (DOM.btnTimeDelete) DOM.btnTimeDelete.addEventListener('click', deleteTimeEntryFromModal);

    if (DOM.btnManualVoice) DOM.btnManualVoice.addEventListener('click', () => startDictationInto(DOM.textareaManual, DOM.btnManualVoice));
    if (DOM.btnProjectVoice) DOM.btnProjectVoice.addEventListener('click', () => startDictationInto(DOM.inputProjectName, DOM.btnProjectVoice));

    DOM.modalInput.addEventListener('click', e => {
      if (e.target === DOM.modalInput) { endDictation(); closeModal(); }
    });

    DOM.selectProvider.addEventListener('change', handleProviderChange);
    DOM.btnSaveSettings.addEventListener('click', saveSettingsFromForm);
    if (DOM.btnTestConnection) DOM.btnTestConnection.addEventListener('click', () => testConnection());
    if (DOM.btnEnableNotifications) DOM.btnEnableNotifications.addEventListener('click', ensureNotificationPermission);
    if (DOM.selectTheme) DOM.selectTheme.addEventListener('change', () => {
      applyTheme(DOM.selectTheme.value);
      if (state.settings) {
        state.settings.theme = DOM.selectTheme.value;
        window.JarvisStorage.saveSettings({ theme: DOM.selectTheme.value }).catch(() => {});
      }
    });

    if (DOM.btnGoToApi) DOM.btnGoToApi.addEventListener('click', () => {
      switchTab('system'); switchSubtab('system', 'api');
      setTimeout(() => { if (DOM.inputApiKey) DOM.inputApiKey.focus(); }, 300);
    });

    DOM.selectVoice.addEventListener('change', () => {
      window.JarvisAudio.speech.setVoice(DOM.selectVoice.value);
    });

    DOM.btnAddTag.addEventListener('click', addTag);
    DOM.inputNewTag.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); addTag(); }
    });

    DOM.btnExportJson.addEventListener('click', exportBackup);
    DOM.btnImportJson.addEventListener('click', () => DOM.inputImportJson.click());
    DOM.inputImportJson.addEventListener('change', importBackup);

    DOM.projectsList.addEventListener('click', e => {
      const card = e.target.closest('.project-card');
      if (card) openProjectDetail(card.dataset.projectId);
    });

    if (DOM.tasksSearch) DOM.tasksSearch.addEventListener('input', () => {
      state.taskFilters.search = DOM.tasksSearch.value || '';
      renderTasks();
    });
    if (DOM.tasksFilterProject) DOM.tasksFilterProject.addEventListener('change', () => {
      state.taskFilters.projectId = DOM.tasksFilterProject.value || '';
      renderTasks();
    });
    if (DOM.tasksFilterPriority) DOM.tasksFilterPriority.addEventListener('change', () => {
      state.taskFilters.priority = DOM.tasksFilterPriority.value || '';
      renderTasks();
    });
    if (DOM.tasksFilterStatus) DOM.tasksFilterStatus.addEventListener('change', () => {
      state.taskFilters.status = DOM.tasksFilterStatus.value || '';
      renderTasks();
    });
    if (DOM.btnNewTask) DOM.btnNewTask.addEventListener('click', () => openTaskModal(null, {}));
    if (DOM.btnNewMeeting) DOM.btnNewMeeting.addEventListener('click', () => openMeetingModal(null));

    /* Reports controls */
    if (DOM.selectReportPeriod) DOM.selectReportPeriod.addEventListener('change', () => {
      state.reportsFilters.period = DOM.selectReportPeriod.value;
      if (DOM.fieldReportCustomDates) {
        DOM.fieldReportCustomDates.style.display = state.reportsFilters.period === 'custom' ? '' : 'none';
      }
    });
    if (DOM.inputReportDateFrom) DOM.inputReportDateFrom.addEventListener('change', () => {
      state.reportsFilters.dateFrom = DOM.inputReportDateFrom.value || '';
    });
    if (DOM.inputReportDateTo) DOM.inputReportDateTo.addEventListener('change', () => {
      state.reportsFilters.dateTo = DOM.inputReportDateTo.value || '';
    });
    if (DOM.selectReportProject) DOM.selectReportProject.addEventListener('change', () => {
      state.reportsFilters.projectId = DOM.selectReportProject.value || '';
    });
    if (DOM.inputReportTag) DOM.inputReportTag.addEventListener('input', () => {
      state.reportsFilters.tag = DOM.inputReportTag.value || '';
    });
    if (DOM.inputReportAuthor) DOM.inputReportAuthor.addEventListener('input', () => {
      state.reportsFilters.author = DOM.inputReportAuthor.value || '';
    });
    if (DOM.btnGenerateReport) DOM.btnGenerateReport.addEventListener('click', () => {
      renderReports();
      window.JarvisAudio.click();
    });

    /* Чат */
    if (DOM.btnChatSend) DOM.btnChatSend.addEventListener('click', () => sendChatMessage(DOM.chatInput ? DOM.chatInput.value : ''));
    if (DOM.chatInput) {
      DOM.chatInput.addEventListener('keydown', e => {
        if (e.key === 'Enter' && !e.shiftKey) {
          const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints && navigator.maxTouchPoints > 0);
          if (isTouch) return;
          e.preventDefault();
          sendChatMessage(DOM.chatInput.value);
        }
      });
      DOM.chatInput.addEventListener('input', () => autoResizeChatInput(DOM.chatInput));
      DOM.chatInput.addEventListener('blur', () => {
        if (!DOM.chatInput.value.trim()) {
          DOM.chatInput.style.height = '40px';
          DOM.chatInput.style.overflowY = 'hidden';
        }
      });
      autoResizeChatInput(DOM.chatInput);
    }
    if (DOM.btnChatAttach) DOM.btnChatAttach.addEventListener('click', () => {
      DOM.inputChatFile.value = ''; DOM.inputChatFile.click();
    });
    if (DOM.inputChatFile) DOM.inputChatFile.addEventListener('change', handleChatFileSelect);
    if (DOM.btnChatVoice) DOM.btnChatVoice.addEventListener('click', () => startDictationInto(DOM.chatInput, DOM.btnChatVoice));
    if (DOM.btnChatClear) DOM.btnChatClear.addEventListener('click', clearChat);

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && DOM.chatInput) autoResizeChatInput(DOM.chatInput);
    });

    /* Kanban DnD (desktop) */
    document.addEventListener('dragstart', e => {
      const card = e.target.closest('.kanban-card');
      if (!card) return;
      e.dataTransfer.setData('text/plain', card.dataset.kanbanTask || '');
      card.classList.add('dragging');
    });
    document.addEventListener('dragend', e => {
      const card = e.target.closest('.kanban-card');
      if (card) card.classList.remove('dragging');
      document.querySelectorAll('.kanban-column.drag-over').forEach(c => c.classList.remove('drag-over'));
    });
    document.addEventListener('dragover', e => {
      const col = e.target.closest('.kanban-column');
      if (!col) return;
      e.preventDefault();
      col.classList.add('drag-over');
    });
    document.addEventListener('dragleave', e => {
      const col = e.target.closest('.kanban-column');
      if (col && !col.contains(e.relatedTarget)) col.classList.remove('drag-over');
    });
    document.addEventListener('drop', async e => {
      const col = e.target.closest('.kanban-column');
      if (!col) return;
      e.preventDefault();
      const taskId = e.dataTransfer.getData('text/plain');
      const stage = col.dataset.kanbanStage;
      col.classList.remove('drag-over');
      if (taskId && stage) {
        await moveTaskToStage(taskId, stage);
      }
    });

    /* Делегированный клик */
    document.addEventListener('click', async e => {
      const calNav = e.target.closest('[data-calendar-nav]');
      if (calNav) { calendarNavigate(calNav.dataset.calendarNav === 'prev' ? -1 : 1); return; }

      const calDay = e.target.closest('[data-calendar-day]');
      if (calDay && calDay.dataset.calendarDay) { calendarSelectDay(calDay.dataset.calendarDay); return; }

      const calAdd = e.target.closest('#btn-calendar-add');
      if (calAdd) {
        openManualInput();
        DOM.textareaManual.placeholder = 'Например: Встреча ' + (state.calendar.selectedDate || '') + ' в 15:00 с командой';
        return;
      }
      const calDel = e.target.closest('[data-calendar-delete]');
      if (calDel) {
        const parts = calDel.dataset.calendarDelete.split(':');
        const type = parts[0], id = parts.slice(1).join(':');
        try {
          if (type === 'task') await window.JarvisStorage.remove('tasks', id);
          else if (type === 'meeting') await window.JarvisStorage.remove('meetings', id);
          window.JarvisAudio.click();
          toast('Удалено', 'success', 2000);
          await renderCalendar();
        } catch (err) { toast('Ошибка: ' + err.message, 'error'); }
        return;
      }

      const addTaskProject = e.target.closest('[data-add-task-for-project]');
      if (addTaskProject) { openTaskModal(null, { projectId: addTaskProject.dataset.addTaskForProject }); return; }

      /* Kanban: перемещение стрелками */
      const kanbanMove = e.target.closest('[data-kanban-move]');
      if (kanbanMove) {
        e.stopPropagation();
        const [taskId, stage] = kanbanMove.dataset.kanbanMove.split(':');
        await moveTaskToStage(taskId, stage);
        return;
      }

      const checkbox = e.target.closest('[data-task-toggle]');
      if (checkbox) { e.stopPropagation(); await toggleTask(checkbox.dataset.taskToggle); return; }

      const editTask = e.target.closest('[data-task-edit]');
      if (editTask) { e.stopPropagation(); await openTaskModal(editTask.dataset.taskEdit); return; }

      const delTask = e.target.closest('[data-task-delete]');
      if (delTask) { e.stopPropagation(); await deleteTaskById(delTask.dataset.taskDelete); return; }

      const speakTask = e.target.closest('[data-task-speak]');
      if (speakTask) { e.stopPropagation(); await speakTaskById(speakTask.dataset.taskSpeak); return; }

      const discussTask = e.target.closest('[data-task-discuss]');
      if (discussTask) { e.stopPropagation(); await discussTaskWithJarvis(discussTask.dataset.taskDiscuss); return; }

      const addTime = e.target.closest('[data-task-add-time]');
      if (addTime) { e.stopPropagation(); await openTimeEntryModal(addTime.dataset.taskAddTime, null); return; }

      const tipToggle = e.target.closest('[data-tip-toggle]');
      if (tipToggle) {
        e.stopPropagation();
        const tipBody = document.querySelector('[data-tip-body="' + tipToggle.dataset.tipToggle + '"]');
        if (tipBody) tipBody.classList.toggle('hidden');
        return;
      }
      const saveWikiBtn = e.target.closest('[data-save-wiki]');
      if (saveWikiBtn) { e.stopPropagation(); await saveTaskTipToWiki(saveWikiBtn.dataset.saveWiki); return; }

      const editMeeting = e.target.closest('[data-meeting-edit]');
      if (editMeeting) { e.stopPropagation(); await openMeetingModal(editMeeting.dataset.meetingEdit); return; }

      const delMeeting = e.target.closest('[data-meeting-delete]');
      if (delMeeting) { e.stopPropagation(); await deleteMeetingById(delMeeting.dataset.meetingDelete); return; }

      const reportBtn = e.target.closest('[data-meeting-report]');
      if (reportBtn) { await handleMeetingReport(reportBtn.dataset.meetingReport); return; }

      const tagRemove = e.target.closest('[data-tag-remove]');
      if (tagRemove) { await removeTag(tagRemove.dataset.tagRemove); return; }

      const chatToTask = e.target.closest('[data-chat-to-task]');
      if (chatToTask) { await chatMessageToTask(chatToTask.dataset.chatToTask); return; }

      const chatSpeak = e.target.closest('[data-chat-speak]');
      if (chatSpeak) { await chatMessageSpeak(chatSpeak.dataset.chatSpeak); return; }
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (activeDictation) { endDictation(); return; }
        if (!DOM.modalInput.classList.contains('hidden')) closeModal();
        if (!DOM.briefingDrawer.classList.contains('hidden')) closeBriefing();
        if (!DOM.projectDetail.classList.contains('hidden')) closeProjectDetail();
      }
    });

    window.addEventListener('online', () => { updateNetworkIndicator(); toast('Соединение восстановлено', 'success'); });
    window.addEventListener('offline', () => { updateNetworkIndicator(); toast('Работаем в офлайн-режиме', 'warn'); });
  }

  async function moveTaskToStage(taskId, stage) {
    const task = await window.JarvisStorage.get('tasks', taskId);
    if (!task) return;
    task.stage = stage;
    task.done = stage === 'done';
    task.updatedAt = window.JarvisStorage.nowISO();
    await window.JarvisStorage.put('tasks', task);
    window.JarvisAudio.click();
    if (state.currentProjectId) await renderProjectDetailBody(state.currentProjectId);
    await refreshCurrentPanel();
  }

  /* ------------------------------------------------------------------------
     37. ИНИЦИАЛИЗАЦИЯ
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
    await populateTaskFilters();
    await populateReportProjectSelect();

    if (window.JarvisStorage.isFallback()) {
      toast('Хранилище: localStorage (IndexedDB недоступен)', 'warn', 5000);
    } else if (window.JarvisStorage.isMemory()) {
      toast('Внимание: данные не сохраняются (in-memory)', 'error', 6000);
    }

    if (state.settings && state.settings.autoCheck !== false && hasActiveProviderKey()) {
      setTimeout(() => testConnection({ silent: true }), 800);
    }

    log('info', 'Jarvis инициализирован');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
