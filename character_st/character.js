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
            sparks: 0, // Счётчик искр (от действий в story.js и слов-флиртушек)
      lastMoodShiftTime: Date.now(),
      closeNames: {},    // Счётчик упоминаний близких людей (Лера, Леруся, Ника, Алёна...)
      obsessedNames: [], // Близкие имена, запомненные «намертво»
      famousNames: [],   // Известные/кумиры (Тарантино, Линч, Летов, Янка, СашБаш...)

      // Три группы слов-триггеров из заметок Obsidian:
      wordGroups: {
        flirt: [],   // «Флиртушки» (макс. 2 слова; закрыты для enemy/friendly, пока sparks < 3)
        disgust: [], // «Гадость какая» (макс. 4 слова; чаще заполняется при enemy)
        adore: []    // «Обожает» (макс. 2 слова; поднимает настроение)
      }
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

    // Проверяем группы слов-триггеров и их актуальные лимиты (flirt: 2, disgust: 4, adore: 2)
    state.wordGroups = state.wordGroups || { flirt: [], disgust: [], adore: [] };
    const groupLimits = { flirt: 2, disgust: 4, adore: 2 };

    for (const [groupKey, limit] of Object.entries(groupLimits)) {
      if (!Array.isArray(state.wordGroups[groupKey])) {
        state.wordGroups[groupKey] = [];
      } else if (state.wordGroups[groupKey].length > limit) {
        state.wordGroups[groupKey] = state.wordGroups[groupKey].slice(0, limit);
      }
    }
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

  // Проверка: открыта ли сейчас группа «Флиртушки»
  isFlirtGroupUnlocked() {
    const rel = window.mukhychBrain?.state?.relationship || 'friendly';
    if (rel === 'in_love' || rel === 'obsession') return true;
    // Для enemy и friendly открывается только если счётчик искр >= 3
    return (this.state.sparks || 0) >= 3;
  }

  // === РАСПРЕДЕЛЕНИЕ СЛОВ ИЗ OBSIDIAN ПО ГРУППАМ ХАРАКТЕРА ===
  assignTriggerWords(wordList) {
    if (!Array.isArray(wordList) || wordList.length === 0) return;

    const rel = window.mukhychBrain?.state?.relationship || 'friendly';
    const groups = this.state.wordGroups;

    // Убираем дубликаты между группами
    const usedWords = new Set([...groups.flirt, ...groups.disgust, ...groups.adore]);
    const available = wordList.filter(w => !usedWords.has(w));
    if (available.length === 0) return;

    const pickRandomAvailable = () => {
      if (available.length === 0) return null;
      const idx = Math.floor(Math.random() * available.length);
      return available.splice(idx, 1)[0];
    };

    // 1. «Флиртушки» (максимум 2 слова; только если группа разблокирована)
    if (this.isFlirtGroupUnlocked() && groups.flirt.length < 2) {
      const flirtChance = (rel === 'in_love' || rel === 'obsession') ? 0.65 : 0.45;
      if (Math.random() < flirtChance) {
        const w = pickRandomAvailable();
        if (w) groups.flirt.push(w);
      }
    }

    // 2. «Гадость какая» (максимум 4 слова)
    if (groups.disgust.length < 4) {
      let disgustChance = 0.35;
      if (rel === 'enemy') {
        disgustChance = 0.85; // В ненависти почти всегда цепляет новые раздражающие слова
      } else if (rel === 'in_love' || rel === 'friendly') {
        // 4-е слово для влюблённого или друга — огромная редкость (шанс 4%)
        disgustChance = groups.disgust.length === 3 ? 0.04 : 0.25;
      }

      if (Math.random() < disgustChance) {
        const w = pickRandomAvailable();
        if (w) groups.disgust.push(w);
      }
    }

    // 3. «Обожает» (максимум 2 слова)
    if (groups.adore.length < 2) {
      const adoreChance = (rel === 'enemy') ? 0.20 : 0.55;
      if (Math.random() < adoreChance) {
        const w = pickRandomAvailable();
        if (w) groups.adore.push(w);
      }
    }

    this.saveState();
  }

  // Обработка реакции на конкретное слово (когда игрок пишет/говорит или оно всплывает в свежей заметке)
  reactToWord(word) {
    if (!word) return null;
    const clean = word.toLowerCase();
    const groups = this.state.wordGroups;

    if (this.isFlirtGroupUnlocked() && groups.flirt.includes(clean)) {
      this.addSpark(1);
      this.changeMoodScore(1);
      return 'flirt';
    }
    if (groups.disgust.includes(clean)) {
      this.changeMoodScore(-2);
      return 'disgust';
    }
    if (groups.adore.includes(clean)) {
      this.changeMoodScore(2);
      return 'adore';
    }
    return null;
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

   // === ТОЧНЫЙ ПОИСК БЛИЗКИХ ЛЮДЕЙ VS ИЗВЕСТНЫХ ЛИЧНОСТЕЙ В ЗАМЕТКАХ ===
  analyzeNamesFromNotes(savedNotes) {
    if (!Array.isArray(savedNotes)) return;
    if (!this.state.closeNames) this.state.closeNames = {};
    if (!this.state.obsessedNames) this.state.obsessedNames = [];
    if (!this.state.famousNames) this.state.famousNames = [];

    const db = window.MUKHYCH_NAMES_DB || { closeNameGroups: {}, famousStems: [] };
    const wordToCloseName = {};
    for (const [canonical, forms] of Object.entries(db.closeNameGroups)) {
      forms.forEach(f => { wordToCloseName[f] = canonical; });
    }

    const closeCounts = {};
    const famousSet = new Set();

    for (const note of savedNotes) {
      const noteLower = note.text.toLowerCase();
      // Если в любой части заметки упоминается фамилия Летов — слово «Егор» в этой заметке относится к Егору Летову!
      const hasLetovInNote = /летов[а-яё]*/i.test(noteLower);

      const rawTags = (note.text.match(/#[а-яА-ЯёЁa-zA-Z0-9_-]+/g) || []).map(t => t.toLowerCase());
      const hasPhotos = /!\[\[[^\]]+\.(?:jpg|jpeg|png|webp|gif|heic)\]\]/i.test(note.text);
      const hasNeyaza = rawTags.some(t => t.startsWith('#неяза'));

      const hasAnyRatingOrUnrated = rawTags.some(t => {
        if (t.startsWith('#неяза')) return false;
        const isCam = typeof BASE_CAMERAS !== 'undefined' && BASE_CAMERAS.some(c => t.startsWith('#' + c.toLowerCase()));
        return !isCam;
      });

      const isNotSelfShotContext = hasPhotos && (hasNeyaza || !hasAnyRatingOrUnrated);

      const sentences = note.text
        .replace(/!\[\[[^\]]+\]\]/g, ' ')
        .replace(/#[а-яА-ЯёЁa-zA-Z0-9_-]+/g, ' ')
        .split(/[.!?\n]+/);

      for (const sentence of sentences) {
        const words = sentence.trim().split(/\s+/);
        for (let i = 0; i < words.length; i++) {
          const clean = words[i].replace(/[^а-яА-ЯёЁa-zA-Z-]/g, '');
          if (clean.length < 3) continue;

          const lower = clean.toLowerCase();

          // 1. Проверяем известных личностей
          const matchedFamous = db.famousStems.find(fs => lower.startsWith(fs));
          if (matchedFamous) {
            famousSet.add(clean.charAt(0).toUpperCase() + clean.slice(1));
            continue;
          }

          // Если в заметке упоминался Летов и встретилось слово «Егор» — отправляем в известных, а не в близких
          if (hasLetovInNote && lower.startsWith('егор')) {
            famousSet.add('Егор Летов');
            continue;
          }

          // 2. Ищем строго по словарю живых имён
          const canonicalClose = wordToCloseName[lower];
          if (canonicalClose) {
            const weight = isNotSelfShotContext ? 2 : 1;
            closeCounts[canonicalClose] = (closeCounts[canonicalClose] || 0) + weight;
          }
        }
      }
    }

    this.state.famousNames = Array.from(famousSet);
    this.state.closeNames = {};
    this.state.obsessedNames = [];

    for (const [display, score] of Object.entries(closeCounts)) {
      this.state.closeNames[display] = score;
      if (score >= 3 && !this.state.obsessedNames.includes(display)) {
        this.state.obsessedNames.push(display);
      }
    }

    this.saveState();
  }
}

window.mukhychCharacter = new MukhychCharacter();

