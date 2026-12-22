class MukhychBrain {
  constructor() {
    this.storageKey = 'mukhych_brain_state_v2';
    this.state = this.loadState();
  }

   getDefaultState(periodStart = null, deathInheritance = null, pastHeardSongs = []) {
    const startingRelationships = ['in_love', 'enemy', 'friendly'];
    const initialRelationship = startingRelationships[Math.floor(Math.random() * startingRelationships.length)];
    const handRoll = Math.random();
    const handedness = handRoll < 0.89 ? 'right' : (handRoll < 0.99 ? 'left' : 'ambidextrous');

    const learnPool = ['high', 'medium', 'low'];
    const learningSpeed = learnPool[Math.floor(Math.random() * learnPool.length)];

    return {
      periodStart: periodStart || localStorage.getItem('mukhych_period_start') || window.mukhychTime.getLocalDateStr(),
      learningSpeed: learningSpeed,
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
      const allPastSongs = Array.from(new Set([
        ...(parsed.bannedPastSongs || []),
        ...(parsed.heardSongsThisPeriod || [])
      ]));

      const fresh = this.getDefaultState(currentPeriod, null, allPastSongs);
      this.saveState(fresh);
      return fresh;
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

    // 4. Убираем устаревшие поля времени и редкого режима
    delete state.playerStats;
    delete state.timeSpeedMultiplier;
    delete state.periodStartTimestamp;
    delete state.contrarianMode;
    delete state.threshold;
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
    const today = window.mukhychTime.getLocalDateStr();
    localStorage.setItem('mukhych_period_start', today);
    const inheritance = { bookmarkedNotes: [...this.state.bookmarkedNotes] };
    this.state = this.getDefaultState(today, inheritance, []);
    window.mukhychTime.resetForNewPeriod(today);
    this.saveState();
    return this.state;
  }

  // Гибкая таблица связей: как уже закреплённые привычки/черты добавляют шанс новым вариантам
  getTraitSynergyBoosts(targetCategory, options) {
    const boosts = {};
    const locked = {};
    for (const [cat, tr] of Object.entries(this.state.traits || {})) {
      if (tr && tr.lockedValue) locked[cat] = tr.lockedValue;
    }

    const synergyRules = [
      {
        whenCategory: 'favorite_camera',
        whenValues: ['мыльница', 'HOGA', 'Dexp', 'KV88'],
        targetCategory: 'habit_style',
        boostOptions: { chaotic: 4, nocturnal: 2 }
      },
      {
        whenCategory: 'favorite_camera',
        whenValues: ['CPM35', 'InstSQ', 'InstSQC', 'DSLIDE'],
        targetCategory: 'habit_style',
        boostOptions: { aesthetic: 4, nostalgic: 3 }
      }
    ];

    for (const rule of synergyRules) {
      if (rule.targetCategory !== targetCategory) continue;
      const actualVal = locked[rule.whenCategory];
      if (actualVal && rule.whenValues.includes(actualVal)) {
        for (const [optName, bonus] of Object.entries(rule.boostOptions)) {
          if (options.includes(optName)) {
            boosts[optName] = (boosts[optName] || 0) + bonus;
          }
        }
      }
    }

    return boosts;
  }

  getLearningParams() {
    const profiles = {
      high: { threshold: 4, lead: 2, maxParallel: 3 },
      medium: { threshold: 8, lead: 3, maxParallel: 2 },
      low: { threshold: 15, lead: 5, maxParallel: 2 }
    };
    return profiles[this.state.learningSpeed] || profiles.medium;
  }

  // Универсальный механизм выбора и формирования привычек/черт с лимитом слотов и синергиями
  decide(category, options, externalWeights = null, extraBoosts = null) {
    if (!options || options.length === 0) return null;

    const { threshold, lead, maxParallel } = this.getLearningParams();

    if (!this.state.traits[category]) {
      const activeFormingCount = Object.values(this.state.traits)
        .filter(t => t && !t.lockedValue && t.isForming).length;

      this.state.traits[category] = {
        history: {},
        focusPool: [],
        lockedValue: null,
        isForming: activeFormingCount < maxParallel
      };
    }

    const trait = this.state.traits[category];
    if (!Array.isArray(trait.focusPool)) trait.focusPool = [];

    // 1. Если привычка/черта уже закреплена и вариант доступен — возвращаем её
    if (trait.lockedValue && options.includes(trait.lockedValue)) {
      return trait.lockedValue;
    }

    // 2. Если слоты формирования заняты другими привычками — пробуем разовый вариант без накопления
    if (!trait.isForming) {
      const activeFormingCount = Object.values(this.state.traits)
        .filter(t => t && !t.lockedValue && t.isForming).length;
      if (activeFormingCount < maxParallel) {
        trait.isForming = true;
      } else {
        return options[Math.floor(Math.random() * options.length)];
      }
    }

    // 3. Собираем веса: частота из заметок + синергии от уже готовых привычек + внешние бонусы
    const synergyBoosts = this.getTraitSynergyBoosts(category, options);
    const combinedWeights = {};
    options.forEach(opt => {
      const baseFreq = externalWeights ? (externalWeights[opt] || 1) : 1;
      const syn = synergyBoosts[opt] || 0;
      const ext = extraBoosts ? (extraBoosts[opt] || 0) : 0;
      combinedWeights[opt] = Math.max(1, baseFreq + syn + ext);
    });

    // 4. Формируем компактный фокус-пул (до 6 кандидатов: самые сильные + самые редкие + случайные)
    trait.focusPool = trait.focusPool.filter(opt => options.includes(opt));

    if (trait.focusPool.length < Math.min(6, options.length)) {
      const remaining = options.filter(opt => !trait.focusPool.includes(opt));
      const sorted = [...remaining].sort((a, b) => combinedWeights[b] - combinedWeights[a]);

      if (sorted[0] && trait.focusPool.length < 6) trait.focusPool.push(sorted[0]);
      const rarest = sorted[sorted.length - 1];
      if (rarest && !trait.focusPool.includes(rarest) && trait.focusPool.length < 6) {
        trait.focusPool.push(rarest);
      }

      const rest = options.filter(opt => !trait.focusPool.includes(opt));
      while (trait.focusPool.length < Math.min(6, options.length) && rest.length > 0) {
        const idx = Math.floor(Math.random() * rest.length);
        trait.focusPool.push(rest.splice(idx, 1)[0]);
      }
    }

    const candidates = trait.focusPool.length > 0 ? trait.focusPool : options;

    // 5. Взвешенный выбор внутри пула (учитывает и крайности, и бонусы от других привычек)
    const counts = candidates.map(c => combinedWeights[c]);
    const maxC = Math.max(...counts);
    const minC = Math.min(...counts);
    const weightedBag = [];

    candidates.forEach(c => {
      const val = combinedWeights[c];
      const extremeBonus = (val === maxC || val === minC) ? 1 : 0;
      const weight = Math.max(1, Math.min(8, Math.round(val / Math.max(1, minC)) + extremeBonus));
      for (let i = 0; i < weight; i++) weightedBag.push(c);
    });

    const chosen = weightedBag[Math.floor(Math.random() * weightedBag.length)];
    trait.history[chosen] = (trait.history[chosen] || 0) + 1;

    const currentCount = trait.history[chosen];
    const otherCounts = candidates.filter(opt => opt !== chosen).map(opt => trait.history[opt] || 0);
    const maxOther = otherCounts.length > 0 ? Math.max(...otherCounts) : 0;

    if (currentCount >= threshold && (currentCount - maxOther) >= lead) {
      trait.lockedValue = chosen;
      trait.isForming = false;
    }

    this.saveState();
    return chosen;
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


