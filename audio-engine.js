/* ==========================================================================
   JARVIS PWA — audio-engine.js
   Файл 5/7
   Назначение:
     - Синтез всех звуков через Web Audio API (без внешних MP3).
     - Виброотклик (Vibration API).
     - Голосовой синтез (SpeechSynthesis) — озвучивание сводок и ответов.
     - Распознавание речи (SpeechRecognition / webkitSpeechRecognition)
       с детекцией ключевого слова «Jarvis».
   Публичный API: window.JarvisAudio
   ========================================================================== */

'use strict';

(function (global) {
  /* ------------------------------------------------------------------------
     1. ВНУТРЕННЕЕ СОСТОЯНИЕ
     ------------------------------------------------------------------------ */

  const state = {
    ctx: null,               // AudioContext
    masterGain: null,        // общий гейн
    enabled: true,           // звук включён
    volume: 0.7,             // 0..1
    humNode: null,           // текущий узел гула (для остановки)
    humGain: null,
    voiceEnabled: true,
    selectedVoiceURI: '',    // выбранный голос синтеза
    recognition: null,       // активный объект распознавания
    recognitionActive: false,
    recognitionLang: 'ru-RU',
    wakeWord: 'jarvis',
    onWakeWord: null,        // колбэк при детекции ключевого слова
    onRecognitionResult: null,
    onRecognitionError: null,
    onRecognitionEnd: null,
    lastError: null
  };

  /* ------------------------------------------------------------------------
     2. УТИЛИТЫ
     ------------------------------------------------------------------------ */

  function log(...args) {
    if (typeof console !== 'undefined' && console.log) {
      console.log('[JarvisAudio]', ...args);
    }
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  /** Ленивая инициализация AudioContext с учётом autoplay-политик. */
  function ensureContext() {
    if (state.ctx) return state.ctx;

    const Ctx = global.AudioContext || global.webkitAudioContext;
    if (!Ctx) {
      log('Web Audio API недоступен');
      return null;
    }

    try {
      state.ctx = new Ctx();
    } catch (e) {
      log('AudioContext init error', e);
      return null;
    }

    state.masterGain = state.ctx.createGain();
    state.masterGain.gain.value = state.volume;
    state.masterGain.connect(state.ctx.destination);

    return state.ctx;
  }

  /** Разблокировка контекста после первого пользовательского жеста. */
  function unlock() {
    const ctx = ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  /* ------------------------------------------------------------------------
     3. БАЗОВЫЕ СИНТЕЗАТОРЫ
     ------------------------------------------------------------------------ */

  /**
   * Короткий тональный сигнал.
   * @param {Object} opts
   * @param {number} opts.freq      — частота (Гц)
   * @param {number} opts.duration  — длительность (сек)
   * @param {string} opts.type      — 'sine' | 'square' | 'triangle' | 'sawtooth'
   * @param {number} opts.volume    — 0..1
   * @param {number} opts.attack    — сек
   * @param {number} opts.decay     — сек
   * @param {number} opts.detune    — центов
   * @param {number} opts.delay     — задержка старта (сек)
   */
  function tone(opts) {
    if (!state.enabled) return;
    const ctx = ensureContext();
    if (!ctx) return;
    unlock();

    const o = Object.assign({
      freq: 440,
      duration: 0.12,
      type: 'sine',
      volume: 0.5,
      attack: 0.005,
      decay: 0.08,
      detune: 0,
      delay: 0
    }, opts || {});

    const now = ctx.currentTime + o.delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = o.type;
    osc.frequency.setValueAtTime(o.freq, now);
    osc.detune.setValueAtTime(o.detune, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(
      Math.max(0.0002, o.volume), now + o.attack
    );
    gain.gain.exponentialRampToValueAtTime(
      0.0001, now + o.attack + o.decay
    );

    osc.connect(gain);
    gain.connect(state.masterGain);

    osc.start(now);
    osc.stop(now + o.attack + o.decay + 0.02);

    try {
      osc.onended = () => {
        try { osc.disconnect(); } catch (_) {}
        try { gain.disconnect(); } catch (_) {}
      };
    } catch (_) {}
  }

  /**
   * Шумовой всплеск (для «воздушных» эффектов).
   * @param {Object} opts
   * @param {number} opts.duration  — сек
   * @param {number} opts.volume    — 0..1
   * @param {string} opts.filter    — 'lowpass' | 'highpass' | 'bandpass'
   * @param {number} opts.freq      — частота фильтра
   * @param {number} opts.delay     — задержка старта (сек)
   */
  function noise(opts) {
    if (!state.enabled) return;
    const ctx = ensureContext();
    if (!ctx) return;
    unlock();

    const o = Object.assign({
      duration: 0.18,
      volume: 0.35,
      filter: 'bandpass',
      freq: 1200,
      delay: 0
    }, opts || {});

    const now = ctx.currentTime + o.delay;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * o.duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const flt = ctx.createBiquadFilter();
    flt.type = o.filter;
    flt.frequency.setValueAtTime(o.freq, now);
    flt.Q.setValueAtTime(1.2, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(
      Math.max(0.0002, o.volume), now + 0.01
    );
    gain.gain.exponentialRampToValueAtTime(
      0.0001, now + o.duration
    );

    src.connect(flt);
    flt.connect(gain);
    gain.connect(state.masterGain);

    src.start(now);
    src.stop(now + o.duration + 0.02);

    try {
      src.onended = () => {
        try { src.disconnect(); } catch (_) {}
        try { flt.disconnect(); } catch (_) {}
        try { gain.disconnect(); } catch (_) {}
      };
    } catch (_) {}
  }

  /* ------------------------------------------------------------------------
     4. ЗВУКОВЫЕ ПРЕСЕТЫ
     ------------------------------------------------------------------------ */

  /** Мягкий клик интерфейса. */
  function click() {
    tone({ freq: 880, duration: 0.05, type: 'triangle', volume: 0.35, decay: 0.04 });
    tone({ freq: 1320, duration: 0.04, type: 'sine', volume: 0.18, decay: 0.03, delay: 0.01 });
    vibrate(8);
  }

  /** Клик по вкладке / переключателю. */
  function tabSwitch() {
    tone({ freq: 660, duration: 0.06, type: 'sine', volume: 0.30, decay: 0.05 });
    vibrate(6);
  }

  /** Успешное действие. */
  function success() {
    tone({ freq: 660, duration: 0.09, type: 'sine', volume: 0.35, decay: 0.07 });
    tone({ freq: 990, duration: 0.12, type: 'sine', volume: 0.32, decay: 0.10, delay: 0.09 });
    vibrate([8, 30, 12]);
  }

  /** Ошибка. */
  function error() {
    tone({ freq: 220, duration: 0.14, type: 'sawtooth', volume: 0.28, decay: 0.12 });
    tone({ freq: 165, duration: 0.16, type: 'sawtooth', volume: 0.24, decay: 0.14, delay: 0.10 });
    vibrate([20, 40, 20]);
  }

  /** Старт прослушивания — короткий «вдох» + гул. */
  function listenStart() {
    noise({ duration: 0.14, volume: 0.22, filter: 'highpass', freq: 2200 });
    tone({ freq: 520, duration: 0.10, type: 'sine', volume: 0.28, decay: 0.08 });
    startHum();
    vibrate(14);
  }

  /** Окончание прослушивания. */
  function listenStop() {
    stopHum();
    tone({ freq: 440, duration: 0.10, type: 'sine', volume: 0.26, decay: 0.08 });
    vibrate(10);
  }

  /** Энергетический гул во время прослушивания. */
  function startHum() {
    if (!state.enabled) return;
    if (state.humNode) return; // уже играет
    const ctx = ensureContext();
    if (!ctx) return;
    unlock();

    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(110, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(165, now);
    osc2.detune.setValueAtTime(6, now);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(4.5, now);

    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(0.08, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.12);
    gain.gain.setValueAtTime(0.22, now + 0.5);

    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(state.masterGain);

    osc1.start(now);
    osc2.start(now);
    lfo.start(now);

    state.humNode = { osc1, osc2, lfo, gain };
    state.humGain = gain;
  }

  /** Остановка гула. */
  function stopHum() {
    if (!state.humNode) return;
    const ctx = state.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const { osc1, osc2, lfo, gain } = state.humNode;

    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    } catch (_) {}

    const stopAt = now + 0.25;
    try { osc1.stop(stopAt); } catch (_) {}
    try { osc2.stop(stopAt); } catch (_) {}
    try { lfo.stop(stopAt); } catch (_) {}

    setTimeout(() => {
      try { osc1.disconnect(); } catch (_) {}
      try { osc2.disconnect(); } catch (_) {}
      try { lfo.disconnect(); } catch (_) {}
      try { gain.disconnect(); } catch (_) {}
    }, 400);

    state.humNode = null;
    state.humGain = null;
  }

  /** Аккорд выхода из брифинга. */
  function briefingChord() {
    const notes = [523.25, 659.25, 783.99]; // C5 E5 G5
    notes.forEach((f, i) => {
      tone({
        freq: f,
        duration: 0.22,
        type: 'sine',
        volume: 0.30,
        decay: 0.20,
        delay: i * 0.06
      });
    });
    vibrate([10, 40, 10]);
  }

  /** Тревожный импульс (тревожная кнопка). */
  function alarmPulse() {
    tone({ freq: 880, duration: 0.14, type: 'square', volume: 0.28, decay: 0.10 });
    tone({ freq: 660, duration: 0.16, type: 'square', volume: 0.24, decay: 0.14, delay: 0.14 });
    tone({ freq: 880, duration: 0.14, type: 'square', volume: 0.28, decay: 0.10, delay: 0.30 });
    vibrate([30, 60, 30, 60, 30]);
  }

  /** Снятие тревоги. */
  function alarmOff() {
    tone({ freq: 660, duration: 0.10, type: 'sine', volume: 0.24, decay: 0.08 });
    tone({ freq: 440, duration: 0.14, type: 'sine', volume: 0.22, decay: 0.12, delay: 0.10 });
    vibrate(12);
  }

  /** Уведомление о новом брифинге. */
  function briefingStart() {
    noise({ duration: 0.18, volume: 0.20, filter: 'bandpass', freq: 1800 });
    tone({ freq: 990, duration: 0.12, type: 'sine', volume: 0.30, decay: 0.10 });
    tone({ freq: 1320, duration: 0.14, type: 'sine', volume: 0.26, decay: 0.12, delay: 0.10 });
    vibrate(16);
  }

  /* ------------------------------------------------------------------------
     5. ВИБРАЦИЯ
     ------------------------------------------------------------------------ */

  function vibrate(pattern) {
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(pattern);
      }
    } catch (_) {}
  }

  /* ------------------------------------------------------------------------
     6. SPEECH SYNTHESIS (озвучивание)
     ------------------------------------------------------------------------ */

  const speech = {
    available() {
      return typeof global.speechSynthesis !== 'undefined' &&
             typeof global.SpeechSynthesisUtterance !== 'undefined';
    },

    /** Получить список голосов (может быть асинхронно). */
    getVoices() {
      if (!this.available()) return [];
      try {
        return global.speechSynthesis.getVoices() || [];
      } catch (_) {
        return [];
      }
    },

    /** Дождаться загрузки голосов. */
    waitForVoices(timeoutMs) {
      return new Promise((resolve) => {
        if (!this.available()) {
          resolve([]);
          return;
        }
        const existing = this.getVoices();
        if (existing && existing.length) {
          resolve(existing);
          return;
        }
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          resolve(this.getVoices());
        };
        const timer = setTimeout(finish, timeoutMs || 1200);
        try {
          global.speechSynthesis.onvoiceschanged = () => {
            clearTimeout(timer);
            finish();
          };
        } catch (_) {}
      });
    },

    /** Выбрать голос по URI или по языку. */
    setVoice(voiceURI) {
      state.selectedVoiceURI = voiceURI || '';
    },

    /** Найти подходящий голос. */
    pickVoice() {
      const voices = this.getVoices();
      if (!voices || !voices.length) return null;

      if (state.selectedVoiceURI) {
        const found = voices.find(v => v.voiceURI === state.selectedVoiceURI);
        if (found) return found;
      }

      // Приоритет: русский, затем английский
      const ru = voices.find(v => /^ru/i.test(v.lang));
      if (ru) return ru;

      const en = voices.find(v => /^en/i.test(v.lang));
      if (en) return en;

      return voices[0];
    },

    /**
     * Озвучить текст.
     * @param {string} text
     * @param {Object} [opts]
     * @param {number} [opts.rate=1]
     * @param {number} [opts.pitch=1]
     * @param {number} [opts.volume=1]
     * @param {function} [opts.onEnd]
     * @param {function} [opts.onStart]
     */
    speak(text, opts) {
      if (!state.voiceEnabled) return;
      if (!this.available()) return;
      if (!text || !String(text).trim()) return;

      const o = Object.assign({ rate: 1.0, pitch: 1.0, volume: 1.0 }, opts || {});

      try {
        global.speechSynthesis.cancel();
      } catch (_) {}

      const utter = new global.SpeechSynthesisUtterance(String(text));
      utter.lang = 'ru-RU';
      utter.rate = clamp(o.rate, 0.5, 2.0);
      utter.pitch = clamp(o.pitch, 0, 2);
      utter.volume = clamp(o.volume, 0, 1);

      const voice = this.pickVoice();
      if (voice) utter.voice = voice;

      if (typeof o.onStart === 'function') {
        utter.onstart = () => { try { o.onStart(); } catch (_) {} };
      }
      if (typeof o.onEnd === 'function') {
        utter.onend = () => { try { o.onEnd(); } catch (_) {} };
      }
      utter.onerror = () => {
        if (typeof o.onEnd === 'function') {
          try { o.onEnd(); } catch (_) {}
        }
      };

      try {
        global.speechSynthesis.speak(utter);
      } catch (e) {
        log('speak error', e);
      }
    },

    stop() {
      if (!this.available()) return;
      try { global.speechSynthesis.cancel(); } catch (_) {}
    },

    isSpeaking() {
      if (!this.available()) return false;
      try { return global.speechSynthesis.speaking; } catch (_) { return false; }
    }
  };

  /* ------------------------------------------------------------------------
     7. SPEECH RECOGNITION (распознавание речи)
     ------------------------------------------------------------------------ */

  const recognition = {
    available() {
      return typeof global.SpeechRecognition !== 'undefined' ||
             typeof global.webkitSpeechRecognition !== 'undefined';
    },

    /** Создать объект распознавания. */
    create() {
      if (!this.available()) return null;
      const SR = global.SpeechRecognition || global.webkitSpeechRecognition;
      const rec = new SR();
      rec.lang = state.recognitionLang;
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      return rec;
    },

    /**
     * Запустить распознавание с детекцией ключевого слова «Jarvis».
     * @param {Object} handlers
     * @param {function} handlers.onResult(text, isFinal)
     * @param {function} handlers.onWakeWord(text)
     * @param {function} handlers.onError(error)
     * @param {function} handlers.onEnd()
     * @returns {boolean} — удалось ли запустить
     */
    start(handlers) {
      if (!this.available()) {
        if (handlers && handlers.onError) {
          handlers.onError({ error: 'not-supported', message: 'SpeechRecognition не поддерживается' });
        }
        return false;
      }

      if (state.recognitionActive) {
        return true;
      }

      const rec = this.create();
      if (!rec) return false;

      state.recognition = rec;
      state.recognitionActive = true;
      state.onRecognitionResult = handlers && handlers.onResult || null;
      state.onWakeWord = handlers && handlers.onWakeWord || null;
      state.onRecognitionError = handlers && handlers.onError || null;
      state.onRecognitionEnd = handlers && handlers.onEnd || null;

      const wakeRegex = new RegExp(`\\b${state.wakeWord}\\b`, 'i');

      rec.onresult = (event) => {
        try {
          let interim = '';
          let finalText = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const result = event.results[i];
            const transcript = (result[0] && result[0].transcript) || '';
            if (result.isFinal) {
              finalText += transcript + ' ';
            } else {
              interim += transcript + ' ';
            }
          }

          const full = (finalText || interim).trim();

          // Детекция ключевого слова
          if (full && wakeRegex.test(full)) {
            if (typeof state.onWakeWord === 'function') {
              try { state.onWakeWord(full); } catch (_) {}
            }
          }

          if (typeof state.onRecognitionResult === 'function') {
            try { state.onRecognitionResult(full, !!finalText); } catch (_) {}
          }
        } catch (e) {
          log('onresult error', e);
        }
      };

      rec.onerror = (event) => {
        try {
          if (typeof state.onRecognitionError === 'function') {
            state.onRecognitionError({
              error: event.error || 'unknown',
              message: event.message || ''
            });
          }
        } catch (_) {}
      };

      rec.onend = () => {
        state.recognitionActive = false;
        try {
          if (typeof state.onRecognitionEnd === 'function') {
            state.onRecognitionEnd();
          }
        } catch (_) {}
      };

      try {
        rec.start();
        return true;
      } catch (e) {
        state.recognitionActive = false;
        if (typeof state.onRecognitionError === 'function') {
          try { state.onRecognitionError({ error: 'start-failed', message: String(e) }); } catch (_) {}
        }
        return false;
      }
    },

    /** Остановить распознавание. */
    stop() {
      if (!state.recognition) {
        state.recognitionActive = false;
        return;
      }
      try {
        state.recognition.stop();
      } catch (_) {}
      state.recognitionActive = false;
    },

    /** Прервать распознавание. */
    abort() {
      if (!state.recognition) {
        state.recognitionActive = false;
        return;
      }
      try {
        state.recognition.abort();
      } catch (_) {}
      state.recognitionActive = false;
    },

    isActive() {
      return state.recognitionActive;
    },

    setLang(lang) {
      state.recognitionLang = lang || 'ru-RU';
    },

    setWakeWord(word) {
      state.wakeWord = (word || 'jarvis').toLowerCase();
    }
  };

  /* ------------------------------------------------------------------------
     8. ПУБЛИЧНЫЙ API
     ------------------------------------------------------------------------ */

  const JarvisAudio = {
    /* --- Управление звуком --- */
    setEnabled(v) {
      state.enabled = !!v;
      if (!state.enabled) {
        this.stopHum();
      }
    },
    isEnabled() {
      return state.enabled;
    },
    setVolume(v) {
      state.volume = clamp(Number(v) || 0, 0, 1);
      if (state.masterGain) {
        try { state.masterGain.gain.value = state.volume; } catch (_) {}
      }
    },
    getVolume() {
      return state.volume;
    },
    unlock,

    /* --- Пресеты --- */
    click,
    tabSwitch,
    success,
    error,
    listenStart,
    listenStop,
    startHum,
    stopHum,
    briefingChord,
    briefingStart,
    alarmPulse,
    alarmOff,
    vibrate,

    /* --- Речь --- */
    speech,
    recognition,

    /* --- Диагностика --- */
    isSupported() {
      return {
        audio: !!(global.AudioContext || global.webkitAudioContext),
        speechSynthesis: speech.available(),
        speechRecognition: recognition.available(),
        vibration: !!(typeof navigator !== 'undefined' && navigator.vibrate)
      };
    },

    /* --- Голос для синтеза --- */
    setVoiceEnabled(v) {
      state.voiceEnabled = !!v;
      if (!state.voiceEnabled) speech.stop();
    },
    isVoiceEnabled() {
      return state.voiceEnabled;
    },

    /* --- Конфигурация распознавания --- */
    setWakeWord(word) {
      recognition.setWakeWord(word);
    },
    setRecognitionLang(lang) {
      recognition.setLang(lang);
    }
  };

  /* ------------------------------------------------------------------------
     9. АВТОРАЗБЛОКИРОВКА AUDIO CONTEXT
        Первый пользовательский жест разблокирует контекст.
     ------------------------------------------------------------------------ */

  function attachUnlock() {
    const handler = () => {
      unlock();
      try {
        global.removeEventListener('pointerdown', handler);
        global.removeEventListener('touchstart', handler);
        global.removeEventListener('keydown', handler);
      } catch (_) {}
    };
    try {
      global.addEventListener('pointerdown', handler, { once: true, passive: true });
      global.addEventListener('touchstart', handler, { once: true, passive: true });
      global.addEventListener('keydown', handler, { once: true });
    } catch (_) {}
  }

  attachUnlock();

  /* ------------------------------------------------------------------------
     10. ЭКСПОРТ
     ------------------------------------------------------------------------ */

  global.JarvisAudio = JarvisAudio;

  log('loaded');

})(typeof window !== 'undefined' ? window : globalThis);