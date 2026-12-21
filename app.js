/* ==========================================================================
   JARVIS PWA — app.js
   Файл 7/7 (актуализированы модели ИИ на декабрь 2026 + structured output)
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
      system: 'api'
    },
    currentProjectId: null,
    alarmMode: false,
    listening: false,
    voiceTimeout: null,
    apiStatus: { status: 'unknown', message: '', key: '' }
  };

  let recognitionRestartTimer = null;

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
    DOM.panelSystem = $('panel-system');

    DOM.projectsList = $('projects-list');
    DOM.btnBriefing = $('btn-briefing');
    DOM.btnAlarm = $('btn-alarm');
    DOM.btnNewProject = $('btn-new-project');
    DOM.btnVoiceSummary = $('btn-voice-summary');
    DOM.analyticsContent = $('analytics-content');
    DOM.bottlenecksContent = $('bottlenecks-content');

    DOM.tasksList = $('tasks-list');
    DOM.calendarContent = $('calendar-content');
    DOM.meetingsContent = $('meetings-content');

    DOM.wikiList = $('wiki-list');
    DOM.ideasList = $('ideas-list');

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
    DOM.inputSystemPrompt = $('input-system-prompt');
    DOM.selectVoice = $('select-voice');
    DOM.toggleAnonymize = $('toggle-anonymize');
    DOM.togglePowersave = $('toggle-powersave');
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
    DOM.inputCamera = $('input-camera');

    DOM.projectDetail = $('project-detail');
    DOM.projectDetailTitle = $('project-detail-title');
    DOM.projectDetailBody = $('project-detail-body');
    DOM.btnProjectBack = $('btn-project-back');
    DOM.btnProjectDelete = $('btn-project-delete');

    DOM.briefingDrawer = $('briefing-drawer');
    DOM.briefingBody = $('briefing-body');
    DOM.btnBriefingClose = $('btn-briefing-close');

    DOM.modalInput = $('modal-input');
    DOM.modalTitle = $('modal-title');
    DOM.btnModalClose = $('btn-modal-close');
    DOM.formManualInput = $('form-manual-input');
    DOM.textareaManual = $('textarea-manual');
    DOM.btnManualCancel = $('btn-manual-cancel');
    DOM.formNewProject = $('form-new-project');
    DOM.inputProjectName = $('input-project-name');
    DOM.inputProjectDept = $('input-project-dept');
    DOM.textareaProjectDesc = $('textarea-project-desc');
    DOM.btnProjectCancel = $('btn-project-cancel');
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

  /**
   * Нужно ли добавлять response_format: { type: "json_object" } для модели.
   * Не добавляем для reasoning-моделей (они не поддерживают JSON-mode).
   */
  function shouldUseJsonResponseFormat(model) {
    const m = String(model || '').toLowerCase();
    if (!m) return true;
    if (/reasoner|thinking/.test(m)) return false;
    if (/deepseek-v4-pro/.test(m)) return false;
    if (/\bo[134](-|$)/.test(m)) return false; /* o3, o4-mini и т.п. */
    return true;
  }

  /* ------------------------------------------------------------------------
     4. ИНДИКАТОР API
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
    let detected = detectApiStatus();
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

  async function testConnection() {
    if (!DOM.btnTestConnection) return;

    const providerId = DOM.selectProvider.value;
    const provider = AI_PROVIDERS[providerId];
    if (!provider) {
      showTestResult('error', 'Провайдер не выбран');
      return;
    }

    const pSettings = {
      apiKey: (DOM.inputApiKey.value || '').trim(),
      model: DOM.selectModel.value || provider.models[0]
    };
    if (provider.requiresFolderId) pSettings.folderId = (DOM.inputFolderId.value || '').trim();
    if (provider.requiresProjectId) pSettings.projectId = (DOM.inputProjectId.value || '').trim();

    if (!provider.noKey && !pSettings.apiKey) {
      showTestResult('error', 'Укажите API-ключ');
      return;
    }
    if (provider.requiresFolderId && !pSettings.folderId) {
      showTestResult('error', 'Укажите Folder ID');
      return;
    }
    if (provider.requiresProjectId && !pSettings.projectId) {
      showTestResult('error', 'Укажите Project ID');
      return;
    }

    DOM.btnTestConnection.classList.add('loading');
    DOM.btnTestConnection.textContent = '⏳ Проверяю...';
    showTestResult('', '');

    try {
      const req = provider.buildRequest(
        'Ответь одним словом: OK',
        null, null,
        {
          apiKey: pSettings.apiKey,
          model: pSettings.model,
          systemPrompt: 'Ты — тестовый ассистент. Отвечай очень коротко.',
          folderId: pSettings.folderId || '',
          projectId: pSettings.projectId || '',
          structured: false
        }
      );

      const res = await fetch(req.url, {
        method: 'POST',
        headers: req.headers,
        body: JSON.stringify(req.body)
      });

      if (!res.ok) {
        let errText = '';
        try { errText = await res.text(); } catch (_) {}
        const shortErr = errText.length > 200 ? errText.slice(0, 200) + '…' : errText;
        showTestResult('error', 'HTTP ' + res.status + ': ' + shortErr);
        DOM.btnTestConnection.classList.remove('loading');
        DOM.btnTestConnection.textContent = '🔌 Проверить подключение';
        window.JarvisAudio.error();
        log('error', 'Тест подключения: HTTP ' + res.status);
        return;
      }

      const data = await res.json();
      const text = provider.parseResponse(data);
      if (!text) throw new Error('Пустой ответ');

      showTestResult('ok', '✓ ' + provider.label + ' · ' + pSettings.model + ' — подключение OK. Ответ: "' + text.slice(0, 40) + '"');
      DOM.btnTestConnection.classList.remove('loading');
      DOM.btnTestConnection.textContent = '🔌 Проверить подключение';
      window.JarvisAudio.success();
      log('info', 'Тест подключения OK: ' + provider.label + ' / ' + pSettings.model);

      state.apiStatus = { status: 'ok', message: 'Тест OK', key: '' };
      updateApiIndicator();

    } catch (err) {
      showTestResult('error', 'Ошибка: ' + err.message);
      DOM.btnTestConnection.classList.remove('loading');
      DOM.btnTestConnection.textContent = '🔌 Проверить подключение';
      window.JarvisAudio.error();
      log('error', 'Тест подключения failed: ' + err.message);
    }
  }

  /* ------------------------------------------------------------------------
     5. НАСТРОЙКИ
     ------------------------------------------------------------------------ */

  async function loadSettings() {
    state.settings = await window.JarvisStorage.getSettings();
    applySettings();
  }

  function applySettings() {
    if (state.settings.powerSave) document.body.classList.add('power-save');
    else document.body.classList.remove('power-save');

    window.JarvisAudio.setVoiceEnabled(state.settings.voiceEnabled !== false);
    window.JarvisAudio.speech.setVoice(state.settings.voiceURI || '');

    populateProviderSelect();

    if (DOM.inputSystemPrompt) DOM.inputSystemPrompt.value = state.settings.systemPrompt || '';
    if (DOM.toggleAnonymize) DOM.toggleAnonymize.checked = state.settings.anonymize !== false;
    if (DOM.togglePowersave) DOM.togglePowersave.checked = !!state.settings.powerSave;

    populateVoiceSelect();

    const info = getActiveProviderInfo();
    const currentKey = (info.settings.apiKey || '').trim() + '|' + info.providerId;
    if (state.apiStatus.key !== currentKey) {
      state.apiStatus = { status: 'unknown', message: '', key: currentKey };
    }
    updateApiIndicator();
  }

  async function populateVoiceSelect() {
    if (!DOM.selectVoice) return;
    const voices = await window.JarvisAudio.speech.waitForVoices(1500);
    DOM.selectVoice.innerHTML = '<option value="">— По умолчанию —</option>';
    voices.forEach(function (v) {
      const opt = document.createElement('option');
      opt.value = v.voiceURI;
      opt.textContent = v.name + ' (' + v.lang + ')';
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

    const newSettings = Object.assign({}, state.settings, {
      activeProvider: providerId,
      systemPrompt: DOM.inputSystemPrompt.value || '',
      voiceURI: DOM.selectVoice.value || '',
      anonymize: !!DOM.toggleAnonymize.checked,
      powerSave: !!DOM.togglePowersave.checked,
      voiceEnabled: state.settings.voiceEnabled !== false
    });

    state.settings = await window.JarvisStorage.saveSettings(newSettings);
    window.JarvisAudio.speech.setVoice(state.settings.voiceURI);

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
     6. РОУТИНГ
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
    } else if (tab === 'system') {
      if (subtab === 'tags') await renderTags();
      else if (subtab === 'backup') await renderLogs();
    }
  }

  /* ------------------------------------------------------------------------
     7. РЕАКТОР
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
     8. ПРОЕКТЫ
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
    html += '<div class="section-title" style="margin-top:16px">Задачи</div>';
    if (!tasks.length) {
      html += '<div class="empty-state">Задач пока нет</div>';
    } else {
      const sorted = tasks.slice().sort(function (a, b) {
        if (a.done !== b.done) return a.done ? 1 : -1;
        return (a.deadline || '9999') < (b.deadline || '9999') ? -1 : 1;
      });
      html += '<div class="tasks-list">';
      for (let i = 0; i < sorted.length; i++) html += renderTaskItem(sorted[i]);
      html += '</div>';
    }
    DOM.projectDetailBody.innerHTML = html;
  }

  function renderTaskItem(t) {
    const doneClass = t.done ? 'done' : '';
    const priorityClass = t.priority === 'high' ? 'priority-high' : t.priority === 'low' ? 'priority-low' : 'priority-medium';
    const priorityLabel = t.priority === 'high' ? 'Высокий' : t.priority === 'low' ? 'Низкий' : 'Средний';
    let deadlineHtml = '';
    if (t.deadline) {
      const color = isOverdue(t.deadline) && !t.done ? 'var(--coral)' : 'inherit';
      deadlineHtml = '<span style="color:' + color + '">📅 ' + escapeHtml(formatDate(t.deadline)) + '</span>';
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
    return (
      '<div class="task-item ' + doneClass + '" data-task-id="' + escapeHtml(t.id) + '">' +
        '<button class="task-checkbox ' + (t.done ? 'checked' : '') + '" data-task-toggle="' + escapeHtml(t.id) + '" aria-label="Отметить задачу">' + (t.done ? '✓' : '') + '</button>' +
        '<div class="task-body">' +
          '<div class="task-title">' + escapeHtml(t.title || '') + '</div>' +
          '<div class="task-meta">' +
            (t.priority ? '<span class="task-priority ' + priorityClass + '">' + priorityLabel + '</span>' : '') +
            deadlineHtml +
          '</div>' +
          tipHtml +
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
     9. ЗАДАЧИ
     ------------------------------------------------------------------------ */

  async function renderTasks() {
    const container = DOM.tasksList;
    if (!container) return;
    let tasks = await window.JarvisStorage.getAll('tasks');
    if (state.alarmMode) {
      tasks = tasks.filter(function (t) {
        return !t.done && (t.priority === 'high' || isOverdue(t.deadline) || isDueSoon(t.deadline));
      });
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
    container.innerHTML = tasks.map(renderTaskItem).join('');
  }

  /* ------------------------------------------------------------------------
     10. ВСТРЕЧИ (CRM)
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
     11. КАЛЕНДАРЬ
     ------------------------------------------------------------------------ */

  async function renderCalendar() {
    const container = DOM.calendarContent;
    if (!container) return;

    const tasks = await window.JarvisStorage.getAll('tasks');
    const meetings = await window.JarvisStorage.getAll('meetings');

    const events = [];
    tasks.forEach(function (t) {
      if (t.deadline) events.push({ id: t.id, date: t.deadline, type: 'task', title: t.title, done: !!t.done });
    });
    meetings.forEach(function (m) {
      if (m.date) events.push({ id: m.id, date: m.date, type: 'meeting', title: m.title });
    });

    let html = '<button id="btn-calendar-add" class="action-btn" style="margin-bottom:12px">+ Добавить событие</button>';

    if (!events.length) {
      container.innerHTML = html + '<div class="empty-state">Событий с датами нет</div>';
      return;
    }

    events.sort(function (a, b) { return a.date < b.date ? -1 : 1; });

    const groups = {};
    events.forEach(function (e) {
      const key = formatDateShort(e.date);
      if (!groups[key]) groups[key] = [];
      groups[key].push(e);
    });

    Object.keys(groups).forEach(function (dateKey) {
      html += '<div class="analytics-card" style="flex-direction:column;align-items:stretch;gap:6px">';
      html += '<div class="analytics-card-title" style="color:var(--lime)">📅 ' + escapeHtml(dateKey) + '</div>';
      groups[dateKey].forEach(function (e) {
        const icon = e.type === 'meeting' ? '👥' : (e.done ? '✅' : '⬜');
        const color = e.type === 'meeting' ? 'var(--cyan)' : 'inherit';
        html +=
          '<div style="color:' + color + ';font-size:13px;display:flex;justify-content:space-between;align-items:center;gap:8px">' +
            '<span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + icon + ' ' + escapeHtml(e.title || '') + '</span>' +
            '<button data-calendar-delete="' + e.type + ':' + escapeHtml(e.id) + '" ' +
              'style="color:var(--coral);font-size:18px;padding:2px 8px;background:none;border:none;cursor:pointer;line-height:1" ' +
              'title="Удалить">×</button>' +
          '</div>';
      });
      html += '</div>';
    });

    container.innerHTML = html;
  }

  /* ------------------------------------------------------------------------
     12. WIKI / ИДЕИ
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
     13. АНАЛИТИКА / УЗКИЕ МЕСТА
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
     14. ТЕГИ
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
     15. ЛОГИ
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
     16. БРИФИНГ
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
    if (!upcoming.length) {
      html =
        '<div class="briefing-block">' +
          '<div class="briefing-block-title">Встреч не запланировано</div>' +
          '<p>В ближайшее время нет запланированных встреч. Хороший момент, чтобы заняться стратегическими задачами.</p>' +
        '</div>';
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
      if (next.participants && next.participants.length) {
        html +=
          '<div class="briefing-block">' +
            '<div class="briefing-block-title">Участники</div>' +
            '<ul>' + next.participants.map(function (p) { return '<li>' + escapeHtml(p) + '</li>'; }).join('') + '</ul>' +
          '</div>';
      }
      if (next.lastSummary) {
        html +=
          '<div class="briefing-block">' +
            '<div class="briefing-block-title">Итоги прошлого обсуждения</div>' +
            '<p>' + escapeHtml(next.lastSummary) + '</p>' +
          '</div>';
      }
      if (next.openQuestions && next.openQuestions.length) {
        html +=
          '<div class="briefing-block">' +
            '<div class="briefing-block-title">Зависшие вопросы</div>' +
            '<ul>' + next.openQuestions.map(function (q) { return '<li>' + escapeHtml(q) + '</li>'; }).join('') + '</ul>' +
          '</div>';
      }
    }

    DOM.briefingBody.innerHTML = html;
    DOM.briefingDrawer.classList.remove('hidden');
    DOM.btnBriefing.classList.add('flash');
    setTimeout(function () { DOM.btnBriefing.classList.remove('flash'); }, 1500);
  }

  function closeBriefing() {
    DOM.briefingDrawer.classList.add('hidden');
    window.JarvisAudio.briefingChord();
  }

  /* ------------------------------------------------------------------------
     17. ТРЕВОЖНЫЙ РЕЖИМ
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
     18. РЕЕСТР ИИ-ПРОВАЙДЕРОВ (декабрь 2026)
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
     19. ЕДИНЫЙ ВЫЗОВ ИИ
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
      systemPrompt: settings.systemPrompt || '',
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
     20. ОФЛАЙН-ПАРСЕР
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

      let projectId = null;
      for (let j = 0; j < projects.length; j++) {
        const p = projects[j];
        if (p.name && line.toLowerCase().indexOf(p.name.toLowerCase()) !== -1) {
          projectId = p.id;
          break;
        }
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
     21. ПРИМЕНЕНИЕ ЗАДАЧ + ВСТРЕЧ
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
     22. ОБРАБОТКА ВВОДА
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
            'Извлеки задачи/события. Если это обновление существующей задачи — используй её id как existingId и action: "update". Если новая — action: "create". Если упомянут проект — укажи projectName.\n\n' +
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

      if (state.settings.voiceEnabled !== false) {
        window.JarvisAudio.speech.speak(reply);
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
     23. ГОЛОС
     ------------------------------------------------------------------------ */

  function startVoice() {
    if (state.listening) return;

    const host = window.location.hostname;
    const isSecure = window.location.protocol === 'https:' ||
                     host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
    if (!isSecure) {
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

  function _doStartVoice() {
    state.listening = true;
    updateReactorState();
    DOM.btnVoice.classList.add('recording');
    DOM.statusIndicator.textContent = 'СЛУШАЮ...';
    window.JarvisAudio.listenStart();

    if (state.voiceTimeout) clearTimeout(state.voiceTimeout);
    state.voiceTimeout = setTimeout(function () {
      if (state.listening) {
        toast('⏱ Время ожидания истекло', 'warn', 2000);
        stopVoice();
      }
    }, 15000);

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

  /* ------------------------------------------------------------------------
     24. КАМЕРА + OCR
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
        toast('OCR не сработал (нужен интернет для загрузки). Задача создана по вашему комментарию.', 'warn', 4000);
      }
      base64Data = null;
    }

    await processUserInput(
      caption || 'Проанализируй изображение и извлеки задачи.',
      base64Data,
      file.type
    );
  }

  function fileToBase64(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(reader.error); };
      reader.readAsDataURL(file);
    });
  }

  /* ------------------------------------------------------------------------
     25. МОДАЛЬНЫЕ ОКНА
     ------------------------------------------------------------------------ */

  function openManualInput() {
    DOM.modalTitle.textContent = 'Ручной ввод';
    DOM.formManualInput.classList.remove('hidden');
    DOM.formNewProject.classList.add('hidden');
    DOM.modalInput.classList.remove('hidden');
    DOM.textareaManual.value = '';
    DOM.textareaManual.placeholder = 'Например: Завтра в 10:00 встреча с Ивановым, обсудить запуск продукта. Подготовить презентацию к четвергу.';
    setTimeout(function () { DOM.textareaManual.focus(); }, 100);
  }

  function openNewProjectModal() {
    DOM.modalTitle.textContent = 'Новый проект';
    DOM.formManualInput.classList.add('hidden');
    DOM.formNewProject.classList.remove('hidden');
    DOM.modalInput.classList.remove('hidden');
    DOM.inputProjectName.value = '';
    DOM.inputProjectDept.value = '';
    DOM.textareaProjectDesc.value = '';
    setTimeout(function () { DOM.inputProjectName.focus(); }, 100);
  }

  function closeModal() {
    DOM.modalInput.classList.add('hidden');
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
     26. БЭКАП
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
     27. ОЗВУЧКА СВОДКИ
     ------------------------------------------------------------------------ */

  async function voiceSummary() {
    const tasks = await window.JarvisStorage.getAll('tasks');
    const projects = await window.JarvisStorage.getAll('projects');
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
    window.JarvisAudio.speech.speak(summary);
    toast('Озвучиваю сводку...', 'info');
  }

  /* ------------------------------------------------------------------------
     28. SERVICE WORKER + СЕТЬ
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
     29. СОХРАНЕНИЕ ТИПА В WIKI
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
     30. СОБЫТИЯ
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

    DOM.btnBriefing.addEventListener('click', openBriefing);
    DOM.btnAlarm.addEventListener('click', toggleAlarm);
    DOM.btnNewProject.addEventListener('click', openNewProjectModal);
    DOM.btnVoiceSummary.addEventListener('click', voiceSummary);
    DOM.btnBriefingClose.addEventListener('click', closeBriefing);

    DOM.btnProjectBack.addEventListener('click', closeProjectDetail);
    DOM.btnProjectDelete.addEventListener('click', deleteCurrentProject);

    DOM.btnModalClose.addEventListener('click', closeModal);
    DOM.btnManualCancel.addEventListener('click', closeModal);
    DOM.btnProjectCancel.addEventListener('click', closeModal);
    DOM.formManualInput.addEventListener('submit', handleManualSubmit);
    DOM.formNewProject.addEventListener('submit', handleNewProjectSubmit);

    DOM.modalInput.addEventListener('click', function (e) {
      if (e.target === DOM.modalInput) closeModal();
    });

    DOM.selectProvider.addEventListener('change', handleProviderChange);
    DOM.btnSaveSettings.addEventListener('click', saveSettingsFromForm);

    if (DOM.btnTestConnection) {
      DOM.btnTestConnection.addEventListener('click', testConnection);
    }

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

    document.addEventListener('click', async function (e) {
      const calAdd = e.target.closest('#btn-calendar-add');
      if (calAdd) {
        openManualInput();
        DOM.textareaManual.placeholder = 'Например: Встреча завтра в 15:00 с командой, обсудить запуск';
        return;
      }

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

      const checkbox = e.target.closest('[data-task-toggle]');
      if (checkbox) {
        e.stopPropagation();
        await toggleTask(checkbox.dataset.taskToggle);
        return;
      }

      const tipToggle = e.target.closest('[data-tip-toggle]');
      if (tipToggle) {
        e.stopPropagation();
        const tipId = tipToggle.dataset.tipToggle;
        const tipBody = document.querySelector('[data-tip-body="' + tipId + '"]');
        if (tipBody) tipBody.classList.toggle('hidden');
        return;
      }

      const saveWikiBtn = e.target.closest('[data-save-wiki]');
      if (saveWikiBtn) {
        e.stopPropagation();
        await saveTaskTipToWiki(saveWikiBtn.dataset.saveWiki);
        return;
      }

      const reportBtn = e.target.closest('[data-meeting-report]');
      if (reportBtn) {
        await handleMeetingReport(reportBtn.dataset.meetingReport);
        return;
      }

      const tagRemove = e.target.closest('[data-tag-remove]');
      if (tagRemove) {
        await removeTag(tagRemove.dataset.tagRemove);
        return;
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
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
     31. ИНИЦИАЛИЗАЦИЯ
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

    log('info', 'Jarvis инициализирован');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
