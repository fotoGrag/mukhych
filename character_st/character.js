// character.js — Характер Мухыча, шкала настроений (0-10), искры и окрашенные слова-триггеры

class MukhychCharacter {
  constructor() {
    this.storageKey = 'mukhych_character_state_v1';
    this.state = this.loadState();
    this.startMoodCycle();
  }

  getDefaultState() {
    const rel = window.mukhychBrain?.state?.relationship || 'friendly';
    // Стартовое настроение зависит от отношения к игроку
    const initialScore = rel === 'enemy' ? 3 : (rel === 'in_love' ? 6 : 5);

    return {
      moodScore: initialScore, // Шкала от 0 (полнейшая апатия) до 10 (полное вдохновение)
      currentMood: this.scoreToMoodKey(initialScore),
      activeMoodsInPeriod: [this.scoreToMoodKey(initialScore)], // Какие настроения уже проявлялись в этом периоде
      sparks: 0, // Счётчик искр (от действий в story.js)
      lastMoodShiftTime: Date.now()
    };
  }

    loadState() {
    const raw = localStorage.getItem(this.storageKey);
    if (!raw) {
      const fresh = this.getDefaultState();
      this.saveState(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw);
    this.migrateState(parsed);
    this.syncMoodToBrain(parsed.currentMood);
    this.saveState(parsed);
    return parsed;
  }

  migrateState(state) {
    const defaults = this.getDefaultState();

    // Подставляем любые новые поля, которые добавятся позже
    for (const [key, defaultVal] of Object.entries(defaults)) {
      if (state[key] === undefined || state[key] === null) {
        state[key] = defaultVal;
      }
    }

    // Пересчитываем currentMood строго из moodScore на случай изменения порогов (0-10)
    state.moodScore = Math.max(0, Math.min(10, Number(state.moodScore) || 5));
    state.currentMood = this.scoreToMoodKey(state.moodScore);
  }


  saveState(stateToSave = this.state) {
    localStorage.setItem(this.storageKey, JSON.stringify(stateToSave));
  }

  resetForNewPeriod() {
    this.state = this.getDefaultState();
    this.syncMoodToBrain(this.state.currentMood);
    this.saveState();
  }

  // Перевод числа (0..10) в ключ настроения
  scoreToMoodKey(score) {
    if (score <= 1) return 'apathy';             // 0-1: Полнейшая апатия
    if (score <= 3) return 'extremely_negative'; // 2-3: Ярость / псих (носится по комнате!)
    if (score <= 6) return 'neutral';            // 4-6: Ровное / наблюдение
    if (score <= 8) return 'inspired';           // 7-8: Подъём / интерес
    return 'euphoria';                           // 9-10: Полное вдохновение
  }

  getMoodLabel(moodKey = this.state.currentMood) {
    const labels = {
      'apathy': 'Полнейшая апатия (0–1)',
      'extremely_negative': 'Психует / злость (2–3)',
      'neutral': 'Ровное / наблюдает (4–6)',
      'inspired': 'Подъём / интерес (7–8)',
      'euphoria': 'Полное вдохновение (9–10)'
    };
    return labels[moodKey] || moodKey;
  }

  // Синхронизируем настроение с brain.state.mood, чтобы locations.js и bedroom.js сразу реагировали
  syncMoodToBrain(moodKey) {
    if (window.mukhychBrain && window.mukhychBrain.state) {
      window.mukhychBrain.state.mood = moodKey;
      window.mukhychBrain.saveState();
    }
  }

  // Изменить шкалу настроения (на +delta или -delta)
  changeMoodScore(delta) {
    const nextScore = Math.max(0, Math.min(10, this.state.moodScore + delta));
    this.state.moodScore = nextScore;
    const newMood = this.scoreToMoodKey(nextScore);

    if (newMood !== this.state.currentMood) {
      this.state.currentMood = newMood;
      this.state.lastMoodShiftTime = Date.now();
      if (!this.state.activeMoodsInPeriod.includes(newMood)) {
        this.state.activeMoodsInPeriod.push(newMood);
      }
      this.syncMoodToBrain(newMood);
    }
    this.saveState();
    return newMood;
  }

  // === СИСТЕМА ИСКР (вызывается из story.js и при словах-флиртушках) ===
  addSpark(amount = 1) {
    this.state.sparks = Math.max(0, (this.state.sparks || 0) + amount);
    const b = window.mukhychBrain?.state;

    // Если искр накопилось много — отношение может потеплеть
    if (b && this.state.sparks >= 6 && (b.relationship === 'friendly' || b.relationship === 'enemy')) {
      b.relationship = 'in_love';
      window.mukhychBrain.saveState();
    }

    this.saveState();
    return this.state.sparks;
  }

  // === ПЕРИОДИЧНОСТЬ СМЕНЫ НАСТРОЕНИЙ В ЗАВИСИМОСТИ ОТ ОТНОШЕНИЯ ===
  startMoodCycle() {
    setInterval(() => {
      const rel = window.mukhychBrain?.state?.relationship || 'friendly';
      const now = Date.now();
      const minutesSinceShift = (now - (this.state.lastMoodShiftTime || now)) / 60000;

      // Разная периодичность смены настроения для каждого отношения:
      // enemy: резкие вспышки каждые ~4 мин; in_love: плавные качели каждые ~7 мин (может уйти в апатию);
      // obsession: частые перепады каждые ~3 мин; friendly: стабильный фон каждые ~10 мин.
      const intervalMins = {
        'enemy': 4,
        'obsession': 3,
        'in_love': 7,
        'friendly': 10
      }[rel] || 8;

      if (minutesSinceShift < intervalMins) return;

      let delta = 0;
      if (rel === 'enemy') {
        delta = Math.random() < 0.7 ? -1 : 1; // Тянет вниз в злость (2-3)
      } else if (rel === 'in_love') {
        // Влюблённый либо вдохновляется (7-10), либо скатывается в апатию (0-1)
        delta = Math.random() < 0.55 ? 1 : -2;
      } else if (rel === 'obsession') {
        delta = Math.random() < 0.5 ? 2 : -2; // Резкие качели от эйфории до психа
      } else {
        delta = Math.random() < 0.65 ? 1 : -1; // Дружбан чаще держится в плюсе
      }

           this.changeMoodScore(delta);
    }, 30 * 1000);
  }
  // Получить текущие шкалы (сейчас — от настроения; позже сюда добавятся черты характера)
  getCurrentScaleProfile() {
    const db = window.MUKHYCH_SCALES_DB;
    const moodKey = this.state.currentMood || 'neutral';
    return db?.moods?.[moodKey] || { emotionality: 5, danger: 5, egocentrism: 5 };
  }

  // Выбор камеры на основе фиксированных шкал (эмоциональность, опасность, эгоцентричность)
  chooseCameraByScales() {
    const db = window.MUKHYCH_SCALES_DB;
    if (!db || !db.cameras || !window.mukhychBrain) return null;

    const current = this.getCurrentScaleProfile();
    const cameraNames = Object.keys(db.cameras);
    const weights = {};

    cameraNames.forEach((camName) => {
      const c = db.cameras[camName];
      const diff =
        Math.abs((c.emotionality ?? 5) - current.emotionality) +
        Math.abs((c.danger ?? 5) - current.danger) +
        Math.abs((c.egocentrism ?? 5) - current.egocentrism);

      // Максимальная разница по 3 шкалам = 30. Чем ближе камера к настроению, тем выше её вес (от 1 до 16)
      weights[camName] = Math.max(1, Math.round((30 - diff) / 2));
    });

    return window.mukhychBrain.decide('favorite_camera', cameraNames, weights);
  }
}

window.mukhychCharacter = new MukhychCharacter();

