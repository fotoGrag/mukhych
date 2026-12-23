// time.js — Вся логика времени 1:1, 6-месячного периода, коэффициента сжатия и наблюдения за режимом игрока

class MukhychTime {
  constructor() {
    this.storageKey = 'mukhych_time_state_v1';
    this.BASE_PERIOD_DAYS = 180; // Базовая длительность периода при коэффициенте 1.0 (6 месяцев)
    this.state = this.loadState();
    this.initTimeAndActivityTracker();
  }

  getLocalDateStr(dateObj = new Date()) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  getDefaultState(periodStart = null) {
    const todayStr = this.getLocalDateStr();
    return {
      periodStart: periodStart || localStorage.getItem('mukhych_period_start') || todayStr,
      periodStartTimestamp: Date.now(),
      timeSpeedMultiplier: 1.0, // 1.0 = ровно 180 дней (6 месяцев); выше = период сжимается
      dailyPlaySeconds: { [todayStr]: 0 },
      sleepLogs: [],
      lastActiveTimestamp: Date.now(),
      lastSeenHour: new Date().getHours()
    };
  }

  loadState() {
    const raw = localStorage.getItem(this.storageKey);
    const currentPeriod = localStorage.getItem('mukhych_period_start');

    if (!raw) {
      const fresh = this.getDefaultState(currentPeriod);
      // Если в старом сохранении brain.js уже была статистика времени/сна — бережно переносим её
      try {
        const oldBrainRaw = localStorage.getItem('mukhych_brain_state_v2');
        if (oldBrainRaw) {
          const oldBrain = JSON.parse(oldBrainRaw);
          if (oldBrain.periodStartTimestamp) fresh.periodStartTimestamp = oldBrain.periodStartTimestamp;
          if (oldBrain.playerStats) {
            if (oldBrain.playerStats.dailyPlaySeconds) fresh.dailyPlaySeconds = oldBrain.playerStats.dailyPlaySeconds;
            if (Array.isArray(oldBrain.playerStats.sleepLogs)) fresh.sleepLogs = oldBrain.playerStats.sleepLogs;
            if (oldBrain.playerStats.lastActiveTimestamp) fresh.lastActiveTimestamp = oldBrain.playerStats.lastActiveTimestamp;
            if (typeof oldBrain.playerStats.lastSeenHour === 'number') fresh.lastSeenHour = oldBrain.playerStats.lastSeenHour;
          }
        }
      } catch (_) {}

      this.saveState(fresh);
      return fresh;
    }

    const parsed = JSON.parse(raw);

    // Если начат новый период — сбрасываем таймер периода и коэффициент на 1.0
    if (currentPeriod && parsed.periodStart !== currentPeriod) {
      const fresh = this.getDefaultState(currentPeriod);
      this.saveState(fresh);
      return fresh;
    }

    // Страховка полей
    const defaults = this.getDefaultState(parsed.periodStart);
    for (const [k, v] of Object.entries(defaults)) {
      if (parsed[k] === undefined || parsed[k] === null) parsed[k] = v;
    }
    parsed.dailyPlaySeconds = parsed.dailyPlaySeconds || {};
    parsed.sleepLogs = Array.isArray(parsed.sleepLogs) ? parsed.sleepLogs : [];
    if (!parsed.timeSpeedMultiplier || parsed.timeSpeedMultiplier < 0.25) {
      parsed.timeSpeedMultiplier = 1.0;
    }

    this.saveState(parsed);
    return parsed;
  }

  saveState(stateToSave = this.state) {
    localStorage.setItem(this.storageKey, JSON.stringify(stateToSave));
  }

  resetForNewPeriod(newDateStr = null) {
    const todayStr = newDateStr || this.getLocalDateStr();
    localStorage.setItem('mukhych_period_start', todayStr);
    this.state = this.getDefaultState(todayStr);
    this.saveState();
    return this.state;
  }

  // Изменение коэффициента скорости мира (сжимает или растягивает жизнь периода, но не крутит часы!)
  setSpeedMultiplier(newMultiplier) {
    const clamped = Math.max(0.5, Math.min(180, Number(newMultiplier) || 1.0));
    this.state.timeSpeedMultiplier = Number(clamped.toFixed(2));
    this.saveState();
    return this.state.timeSpeedMultiplier;
  }

  adjustSpeedMultiplier(delta) {
    return this.setSpeedMultiplier((this.state.timeSpeedMultiplier || 1.0) + delta);
  }

  // Часы мира ВСЕГДА идут 1:1 с реальным временем телефона
  getInGameTimeInfo() {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const dateStr = this.getLocalDateStr(now);
    return {
      timeStr,
      dateStr,
      hour: now.getHours(),
      minute: now.getMinutes(),
      inGameDate: now
    };
  }

  // Суточный случайный сдвиг рассвета и заката (от -10 до +10 минут на каждый день)
  getDailySunShiftMinutes(dateStr = null) {
    const key = dateStr || this.getLocalDateStr();
    if (!this.state.dailySunShifts) this.state.dailySunShifts = {};
    if (typeof this.state.dailySunShifts[key] !== 'number') {
      this.state.dailySunShifts[key] = Math.floor(Math.random() * 21) - 10;
      this.saveState();
    }
    return this.state.dailySunShifts[key];
  }

  // Естественный этап освещённости на улице (0 = день, 1 = сумерки/рассвет 1, 2 = сумерки/рассвет 2, 3 = ночь, 4 = глубокая ночь)
  getNaturalLightStage() {
    const now = new Date();
    const dateStr = this.getLocalDateStr(now);
    const shift = this.getDailySunShiftMinutes(dateStr);
    const nowMins = now.getHours() * 60 + now.getMinutes();

    const deepNightStart = 1 * 60 + shift; // ~01:00 ± 10 мин (глубокая ночь)
    const deepNightEnd = 3 * 60 + shift;   // ~03:00 ± 10 мин (конец глубокой ночи)

    // Постепенный рассвет (~06:00 ± 10 мин -> +12 мин -> +24 мин -> полный день)
    const dawnStart = 6 * 60 + shift;
    const dawnMid = dawnStart + 12;
    const dayStart = dawnStart + 24;

    // Постепенный закат (~20:00 ± 10 мин -> +12 мин -> +24 мин -> ночь)
    const duskStart = 20 * 60 + shift;
    const duskMid = duskStart + 12;
    const nightStart = duskStart + 24;

    if (nowMins >= deepNightStart && nowMins < deepNightEnd) {
      return { stage: 4, phase: 'deep_night', label: 'Глубокая ночь', shift, dateStr, nowMins, dawnStart, duskStart };
    }
    if (nowMins >= dawnStart && nowMins < dawnMid) {
      return { stage: 2, phase: 'dawn_1', label: 'Рассвет (этап 1)', shift, dateStr, nowMins, dawnStart, duskStart };
    }
    if (nowMins >= dawnMid && nowMins < dayStart) {
      return { stage: 1, phase: 'dawn_2', label: 'Рассвет (этап 2)', shift, dateStr, nowMins, dawnStart, duskStart };
    }
    if (nowMins >= dayStart && nowMins < duskStart) {
      return { stage: 0, phase: 'day', label: 'День', shift, dateStr, nowMins, dawnStart, duskStart };
    }
    if (nowMins >= duskStart && nowMins < duskMid) {
      return { stage: 1, phase: 'dusk_1', label: 'Сумерки (этап 1)', shift, dateStr, nowMins, dawnStart, duskStart };
    }
    if (nowMins >= duskMid && nowMins < nightStart) {
      return { stage: 2, phase: 'dusk_2', label: 'Сумерки (этап 2)', shift, dateStr, nowMins, dawnStart, duskStart };
    }
    return { stage: 3, phase: 'night', label: 'Ночь', shift, dateStr, nowMins, dawnStart, duskStart };
  }

  // Итоговое освещение спальни с учётом закрытых шторок (+2 этапа темноты) и лампочки
  getRoomLightingState(curtainsClosed = false, lightOn = false) {
    const nat = this.getNaturalLightStage();
    if (lightOn) {
      return {
        mode: 'lamp',
        effectiveStage: 0,
        naturalStage: nat.stage,
        label: 'Включена лампочка (тёплый свет)',
        dateStr: nat.dateStr
      };
    }

    const effectiveStage = Math.min(6, nat.stage + (curtainsClosed ? 2 : 0));
    return {
      mode: 'natural',
      effectiveStage,
      naturalStage: nat.stage,
      label: `${nat.label}${curtainsClosed ? ' + шторы закрыты' : ''}`,
      dateStr: nat.dateStr
    };
  }

  // Какой по счёту реальный день периода сейчас идёт
  getPeriodDayCount() {
    const startParts = (this.state.periodStart || this.getLocalDateStr()).split('-').map(Number);
    const startMidnight = new Date(startParts[0], startParts[1] - 1, startParts[2]).getTime();
    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const diffDays = Math.floor((todayMidnight - startMidnight) / (1000 * 60 * 60 * 24));
    return Math.max(1, diffDays + 1);
  }

  // Расчёт 6-месячного периода с учётом коэффициента сжатия (180 дней / speedMultiplier)
  getPeriodProgressInfo() {
    const mult = this.state.timeSpeedMultiplier || 1.0;
    const totalDays = Math.max(1, Number((this.BASE_PERIOD_DAYS / mult).toFixed(1)));
    const elapsedDaysExact = Math.max(0, (Date.now() - (this.state.periodStartTimestamp || Date.now())) / (1000 * 60 * 60 * 24));
    const remainingDays = Math.max(0, Number((totalDays - elapsedDaysExact).toFixed(1)));
    const progressPercent = Math.min(100, Number(((elapsedDaysExact / totalDays) * 100).toFixed(1)));

    return {
      multiplier: mult,
      baseDays: this.BASE_PERIOD_DAYS,
      totalDays,
      elapsedDays: Number(elapsedDaysExact.toFixed(1)),
      remainingDays,
      progressPercent,
      isExpired: elapsedDaysExact >= totalDays
    };
  }

  // === ТРЕКЕР ВРЕМЕНИ В ИГРЕ И СНА ИГРОКА ===

  initTimeAndActivityTracker() {
    this.checkSleepAndReturn();

    setInterval(() => {
      if (document.hidden) return;
      const now = Date.now();
      const todayStr = this.getLocalDateStr(new Date(now));

      this.state.dailyPlaySeconds[todayStr] = (this.state.dailyPlaySeconds[todayStr] || 0) + 1;
      this.state.lastActiveTimestamp = now;
      this.state.lastSeenHour = new Date(now).getHours();

      if (this.state.dailyPlaySeconds[todayStr] % 10 === 0) {
        this.saveState();
      }
    }, 1000);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.state.lastActiveTimestamp = Date.now();
        this.state.lastSeenHour = new Date().getHours();
        this.saveState();
      } else {
        this.checkSleepAndReturn();
      }
    });
  }

  checkSleepAndReturn() {
    const now = Date.now();
    const lastActive = this.state.lastActiveTimestamp || now;
    const absenceHours = (now - lastActive) / (1000 * 60 * 60);

    const lastDate = new Date(lastActive);
    const sleepHour = lastDate.getHours();
    const isNightOrLateEvening = (sleepHour >= 20 || sleepHour <= 5);

    if (isNightOrLateEvening && absenceHours >= 3 && absenceHours <= 18) {
      const wakeDate = new Date(now);
      const sleepMins = lastDate.getHours() * 60 + lastDate.getMinutes();
      const wakeMins = wakeDate.getHours() * 60 + wakeDate.getMinutes();

      const formatTime = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      const dateKey = this.getLocalDateStr(wakeDate);

      if (!this.state.sleepLogs.some(log => log.date === dateKey)) {
        this.state.sleepLogs.push({
          date: dateKey,
          sleepTime: formatTime(lastDate),
          wakeTime: formatTime(wakeDate),
          sleepMins,
          wakeMins
        });
      }
    }

    this.state.lastActiveTimestamp = now;
    this.state.lastSeenHour = new Date(now).getHours();
    this.saveState();
  }

  getFormattedPlayerStats() {
    const todayStr = this.getLocalDateStr();
    const todaySec = this.state.dailyPlaySeconds[todayStr] || 0;

    const allDays = Object.values(this.state.dailyPlaySeconds);
    const totalSec = allDays.reduce((a, b) => a + b, 0);
    const avgSec = allDays.length > 0 ? Math.round(totalSec / allDays.length) : 0;

    const fmtDuration = (sec) => {
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      return h > 0 ? `${h}ч ${m}м` : `${m}м ${sec % 60}с`;
    };

    const fmtMinsToClock = (mins) => {
      const normalized = ((Math.round(mins) % 1440) + 1440) % 1440;
      const h = Math.floor(normalized / 60);
      const m = normalized % 60;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    };

    let avgSleepStr = 'нет данных';
    let avgWakeStr = 'нет данных';
    let lastSleepStr = 'нет данных';

    if (this.state.sleepLogs.length > 0) {
      const last = this.state.sleepLogs[this.state.sleepLogs.length - 1];
      lastSleepStr = `ушла в ${last.sleepTime}, вернулась в ${last.wakeTime}`;

      const adjustedSleepMins = this.state.sleepLogs.map(l => l.sleepMins >= 720 ? l.sleepMins - 1440 : l.sleepMins);
      const avgSleep = adjustedSleepMins.reduce((a, b) => a + b, 0) / adjustedSleepMins.length;
      const avgWake = this.state.sleepLogs.reduce((a, b) => a + b.wakeMins, 0) / this.state.sleepLogs.length;

      avgSleepStr = fmtMinsToClock(avgSleep);
      avgWakeStr = fmtMinsToClock(avgWake);
    }

    return {
      dayNumber: this.getPeriodDayCount(),
      todayPlaytime: fmtDuration(todaySec),
      avgPlaytime: fmtDuration(avgSec),
      lastSleepStr,
      avgSleepStr,
      avgWakeStr
    };
  }
}

window.mukhychTime = new MukhychTime();
