class MukhychBrain {
  constructor() {
    this.storageKey = 'mukhych_brain_state_v2';
    this.state = this.loadState();
    this.initTimeAndActivityTracker();
  }

  // Локальная дата телефона в формате YYYY-MM-DD (без сдвига в UTC)
  getLocalDateStr(dateObj = new Date()) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  getDefaultState(periodStart = null, nextPeriodThreshold = 4, deathInheritance = null, pastHeardSongs = []) {
    const startingRelationships = ['in_love', 'enemy', 'friendly'];
    const initialRelationship = startingRelationships[Math.floor(Math.random() * startingRelationships.length)];
    const todayStr = this.getLocalDateStr();
    const handRoll = Math.random();
    const handedness = handRoll < 0.89 ? 'right' : (handRoll < 0.99 ? 'left' : 'ambidextrous');

    return {
      periodStart: periodStart || localStorage.getItem('mukhych_period_start') || todayStr,
      periodStartTimestamp: Date.now(), // Точный момент старта периода для синхронизации времени
      threshold: nextPeriodThreshold,
      timeSpeedMultiplier: 1.0,
      contrarianMode: false,
      handedness: handedness,
      relationship: initialRelationship,
      relationshipFormed: true,
      mood: 'neutral',
      fatigue: 20,
      hunger: 20,
      playerHunger: 0,
      yesterdayOffense: 0,
      silentStareWeight: deathInheritance ? 60 : 10,
      hauntedMemory: Boolean(deathInheritance),
      canReadPastPeriods: Boolean(deathInheritance),
      bookmarkedNotes: deathInheritance ? deathInheritance.bookmarkedNotes : [],

      // Память на музыку:
      heardSongsThisPeriod: [],
      bannedPastSongs: deathInheritance ? [] : pastHeardSongs,

      // Статистика времени и режима игрока:
      playerStats: {
        dailyPlaySeconds: { [todayStr]: 0 }, // Сколько секунд проведено в игре по датам
        sleepLogs: [],                       // Записи: { date, sleepTime, wakeTime, sleepMins, wakeMins }
        lastActiveTimestamp: Date.now(),     // Последний миг активности в игре
        lastSeenHour: new Date().getHours()
      },

      traits: {}
    };
  }

  loadState() {
    const raw = localStorage.getItem(this.storageKey);
    const currentPeriod = localStorage.getItem('mukhych_period_start');

    if (!raw) {
      const fresh = this.getDefaultState(currentPeriod);
      this.saveState(fresh);
      return fresh;
    }

    const parsed = JSON.parse(raw);

    if (currentPeriod && parsed.periodStart !== currentPeriod) {
      const newThreshold = parsed.timeSpeedMultiplier > 1.5
        ? Math.min(parsed.threshold + 3, 10)
        : Math.max(4, parsed.threshold - 1);

      const allPastSongs = Array.from(new Set([
        ...(parsed.bannedPastSongs || []),
        ...(parsed.heardSongsThisPeriod || [])
      ]));

      const fresh = this.getDefaultState(currentPeriod, newThreshold, null, allPastSongs);
      this.saveState(fresh);
      return fresh;
    }

     // Защита для старых сохранений, где еще не было playerStats
    if (!parsed.playerStats) {
      const todayStr = this.getLocalDateStr();
      parsed.periodStartTimestamp = parsed.periodStartTimestamp || Date.now();
      parsed.playerStats = {
        dailyPlaySeconds: { [todayStr]: 0 },
        sleepLogs: [],
        lastActiveTimestamp: Date.now(),
        lastSeenHour: new Date().getHours()
      };
    }

    if (!parsed.handedness) {
      const r = Math.random();
      parsed.handedness = r < 0.89 ? 'right' : (r < 0.99 ? 'left' : 'ambidextrous');
      this.saveState(parsed);
    }

        this.migrateState(parsed);
    this.saveState(parsed);
    return parsed;
  }

  migrateState(state) {
    const defaults = this.getDefaultState(state.periodStart);

    // 1. Автоматически добавляем любые новые поля из getDefaultState
    for (const [key, defaultVal] of Object.entries(defaults)) {
      if (state[key] === undefined || state[key] === null) {
        state[key] = defaultVal;
      }
    }

    // 2. Проверяем актуальность отношения
    const validRelationships = ['in_love', 'enemy', 'obsession', 'friendly'];
    if (!validRelationships.includes(state.relationship)) {
      const startingPool = ['in_love', 'enemy', 'friendly'];
      state.relationship = startingPool[Math.floor(Math.random() * startingPool.length)];
    }

    // 3. Проверяем черты в state.traits
    if (state.traits && typeof state.traits === 'object') {
      for (const [traitKey, traitObj] of Object.entries(state.traits)) {
        if (!traitObj || typeof traitObj !== 'object') {
          delete state.traits[traitKey];
          continue;
        }
        if (!traitObj.history || typeof traitObj.history !== 'object') {
          traitObj.history = {};
        }
        if (traitObj.lockedValue === '') {
          traitObj.lockedValue = null;
          traitObj.mode = 'random';
        }
      }
    }

    // 4. Страхуем статистику игрока
    if (!state.playerStats || typeof state.playerStats !== 'object') {
      state.playerStats = defaults.playerStats;
    } else {
      state.playerStats.dailyPlaySeconds = state.playerStats.dailyPlaySeconds || {};
      state.playerStats.sleepLogs = Array.isArray(state.playerStats.sleepLogs) ? state.playerStats.sleepLogs : [];
    }
  }


  saveState(stateToSave = this.state) {
    localStorage.setItem(this.storageKey, JSON.stringify(stateToSave));
  }

  registerHeardSong(songName) {
    if (!songName) return;
    if (!this.state.heardSongsThisPeriod) this.state.heardSongsThisPeriod = [];
    if (!this.state.heardSongsThisPeriod.includes(songName)) {
      this.state.heardSongsThisPeriod.push(songName);
      this.saveState();
    }
  }

  bookmarkNote(noteSummary) {
    if (!this.state.bookmarkedNotes.some(n => n.name === noteSummary.name)) {
      this.state.bookmarkedNotes.push(noteSummary);
      if (this.state.bookmarkedNotes.length > 10) this.state.bookmarkedNotes.shift();
      this.saveState();
    }
  }

  triggerPlayerDeath() {
    const today = this.getLocalDateStr();
    localStorage.setItem('mukhych_period_start', today);
    const inheritance = { bookmarkedNotes: [...this.state.bookmarkedNotes] };
    this.state = this.getDefaultState(today, this.state.threshold, inheritance, []);
    this.saveState();
    return this.state;
  }
  // === СИСТЕМА ВРЕМЕНИ И РЕЖИМА ДНЯ ИГРОКА ===

  initTimeAndActivityTracker() {
    this.checkSleepAndReturn();

    // Каждую секунду считаем время в игре (только если вкладка реально открыта на экране)
    setInterval(() => {
      if (document.hidden) return;
      const now = Date.now();
      const todayStr = this.getLocalDateStr(new Date(now));
      const stats = this.state.playerStats;

      stats.dailyPlaySeconds[todayStr] = (stats.dailyPlaySeconds[todayStr] || 0) + 1;
      stats.lastActiveTimestamp = now;
      stats.lastSeenHour = new Date(now).getHours();

      // Сохраняем в память каждые 10 секунд, чтобы не грузить телефон
      if (stats.dailyPlaySeconds[todayStr] % 10 === 0) {
        this.saveState();
      }
    }, 1000);

    // Фиксируем момент закрытия/сворачивания вкладки и возвращения в игру
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.state.playerStats.lastActiveTimestamp = Date.now();
        this.state.playerStats.lastSeenHour = new Date().getHours();
        this.saveState();
      } else {
        this.checkSleepAndReturn();
      }
    });
  }

  // Проверка: уходил ли игрок спать и когда вернулся
  checkSleepAndReturn() {
    const stats = this.state.playerStats;
    const now = Date.now();
    const lastActive = stats.lastActiveTimestamp || now;
    const absenceHours = (now - lastActive) / (1000 * 60 * 60);

    const lastDate = new Date(lastActive);
    const sleepHour = lastDate.getHours();
    const isNightOrLateEvening = (sleepHour >= 20 || sleepHour <= 5);

    // Если игрок вышел вечером/ночью и отсутствовал больше 3 часов — записываем сон и пробуждение
    if (isNightOrLateEvening && absenceHours >= 3 && absenceHours <= 18) {
      const wakeDate = new Date(now);
      const sleepMins = lastDate.getHours() * 60 + lastDate.getMinutes();
      const wakeMins = wakeDate.getHours() * 60 + wakeDate.getMinutes();

      const formatTime = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      const dateKey = this.getLocalDateStr(wakeDate);

      // Записываем только 1 ночной сон за конкретную дату, чтобы дневные перерывы не путались
      if (!stats.sleepLogs.some(log => log.date === dateKey)) {
        stats.sleepLogs.push({
          date: dateKey,
          sleepTime: formatTime(lastDate),
          wakeTime: formatTime(wakeDate),
          sleepMins,
          wakeMins
        });
      }
    }

    stats.lastActiveTimestamp = now;
    stats.lastSeenHour = new Date(now).getHours();
    this.saveState();
  }

  // Получить текущий день периода (считает даже дни, когда игрок не заходил)
  getPeriodDayCount() {
    const startParts = (this.state.periodStart || this.getLocalDateStr()).split('-').map(Number);
    const startMidnight = new Date(startParts[0], startParts[1] - 1, startParts[2]).getTime();
    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const diffDays = Math.floor((todayMidnight - startMidnight) / (1000 * 60 * 60 * 24));
    return Math.max(1, diffDays + 1);
  }

  // Синхронизированное внутриигровое время (отталкивается от часов телефона при старте периода)
  getInGameTimeInfo() {
    const mult = this.state.timeSpeedMultiplier || 1.0;
    const startTs = this.state.periodStartTimestamp || Date.now();
    const elapsedRealMs = Date.now() - startTs;
    const inGameDate = new Date(startTs + elapsedRealMs * mult);

    const timeStr = `${String(inGameDate.getHours()).padStart(2, '0')}:${String(inGameDate.getMinutes()).padStart(2, '0')}`;
    const dateStr = this.getLocalDateStr(inGameDate);
    return { timeStr, dateStr, inGameDate };
  }

  // Сводка статистики времени в игре и сна для тех. панели и мозга Мухыча
  getFormattedPlayerStats() {
    const stats = this.state.playerStats;
    const todayStr = this.getLocalDateStr();
    const todaySec = stats.dailyPlaySeconds[todayStr] || 0;

    const allDays = Object.values(stats.dailyPlaySeconds);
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

    if (stats.sleepLogs.length > 0) {
      const last = stats.sleepLogs[stats.sleepLogs.length - 1];
      lastSleepStr = `ушла в ${last.sleepTime}, вернулась в ${last.wakeTime}`;

      // Корректное среднее через полночь (например 23:00 -> -60 мин, 01:00 -> +60 мин)
      const adjustedSleepMins = stats.sleepLogs.map(l => l.sleepMins >= 720 ? l.sleepMins - 1440 : l.sleepMins);
      const avgSleep = adjustedSleepMins.reduce((a, b) => a + b, 0) / adjustedSleepMins.length;
      const avgWake = stats.sleepLogs.reduce((a, b) => a + b.wakeMins, 0) / stats.sleepLogs.length;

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

  // === ЛОГИКА ВЫБОРА И ЧЕРТ ===

  decide(category, options, externalWeights = null) {
    if (!options || options.length === 0) return null;

    if (!this.state.traits[category]) {
      this.state.traits[category] = {
        mode: 'random',
        history: {},
        lockedValue: null,
        attempts: 0
      };
    }

    const trait = this.state.traits[category];

    if ((trait.mode === 'dominant' || trait.mode === 'rare_love') && trait.lockedValue) {
      if (options.includes(trait.lockedValue)) return trait.lockedValue;
    }

    if (this.state.contrarianMode) {
      const rarest = this.pickLeastUsed(options, externalWeights || trait.history);
      trait.mode = 'rare_love';
      trait.lockedValue = rarest;
      this.recalculateGlobalMeta();
      this.saveState();
      return rarest;
    }

    if (trait.mode === 'pure_chaos') {
      return options[Math.floor(Math.random() * options.length)];
    }

    const chosen = options[Math.floor(Math.random() * options.length)];
    trait.attempts += 1;
    trait.history[chosen] = (trait.history[chosen] || 0) + 1;

    const currentCount = trait.history[chosen];
    const otherCounts = options.filter(opt => opt !== chosen).map(opt => trait.history[opt] || 0);
    const maxOther = otherCounts.length > 0 ? Math.max(...otherCounts) : 0;

    if (currentCount >= this.state.threshold && (currentCount - maxOther) >= 2) {
      trait.mode = 'dominant';
      trait.lockedValue = chosen;
      this.recalculateGlobalMeta();
      this.saveState();
      return chosen;
    }

    if (trait.attempts >= this.state.threshold * 2) {
      const roll = Math.random();
      if (roll < 0.20) {
        const rarest = this.pickLeastUsed(options, externalWeights || trait.history);
        trait.mode = 'rare_love';
        trait.lockedValue = rarest;
        this.recalculateGlobalMeta();
        this.saveState();
        return rarest;
      }
      if (roll < 0.45) {
        trait.mode = 'pure_chaos';
        this.saveState();
        return chosen;
      }
    }

    this.saveState();
    return chosen;
  }

  pickLeastUsed(options, weightsMap) {
    let minCount = Infinity;
    let rarestCandidates = [];
    options.forEach(opt => {
      const count = weightsMap[opt] || 0;
      if (count < minCount) {
        minCount = count;
        rarestCandidates = [opt];
      } else if (count === minCount) {
        rarestCandidates.push(opt);
      }
    });
    return rarestCandidates[Math.floor(Math.random() * rarestCandidates.length)];
  }

    recalculateGlobalMeta() {
    const allTraits = Object.values(this.state.traits);
    const lockedTraits = allTraits.filter(t => t.mode === 'dominant' || t.mode === 'rare_love');
    if (lockedTraits.length === 0) return;

    this.state.timeSpeedMultiplier = Number((1.0 + lockedTraits.length * 0.15).toFixed(2));
    const rareTraits = lockedTraits.filter(t => t.mode === 'rare_love');
    if (lockedTraits.length >= 3 && (rareTraits.length / lockedTraits.length) >= 0.30) {
      this.state.contrarianMode = true;
    }
  }

  // === ВЕДУЩЕЕ КРЫЛО / СТОРОНА (ПРАВША / ЛЕВША / АМБИДЕКСТР) ===

  pickApproachSide(currentX = 50) {
    const h = this.state.handedness || 'right';
    if (h === 'ambidextrous') {
      if (currentX < 48) return 'left';
      if (currentX > 52) return 'right';
      return Math.random() < 0.5 ? 'left' : 'right';
    }
    if (h === 'right') return Math.random() < 0.9 ? 'right' : 'left';
    return Math.random() < 0.9 ? 'left' : 'right';
  }

  pickTurnShoulder(currentX = 50) {
    const h = this.state.handedness || 'right';
    if (h === 'ambidextrous') {
      return currentX < 50 ? 'right' : 'left';
    }
    if (h === 'right') return Math.random() < 0.8 ? 'right' : 'left';
    return Math.random() < 0.8 ? 'left' : 'right';
  }

  pickActionWing() {
    const h = this.state.handedness || 'right';
    if (h === 'ambidextrous') return Math.random() < 0.5 ? 'right' : 'left';
    if (h === 'right') return Math.random() < 0.9 ? 'right' : 'left';
    return Math.random() < 0.9 ? 'left' : 'right';
  }
}

window.mukhychBrain = new MukhychBrain();


