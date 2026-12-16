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
    this.syncMoodToBrain(parsed.currentMood);
    return parsed;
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

  // === УМНЫЙ ПОИСК БЛИЗКИХ ЛЮДЕЙ VS ИЗВЕСТНЫХ ЛИЧНОСТЕЙ В ЗАМЕТКАХ ===
  analyzeNamesFromNotes(savedNotes) {
    if (!Array.isArray(savedNotes)) return;
    if (!this.state.closeNames) this.state.closeNames = {};
    if (!this.state.obsessedNames) this.state.obsessedNames = [];
    if (!this.state.famousNames) this.state.famousNames = [];

    const knownCloseStems = [
      'лер', 'лерус', 'лерк', 'ник', 'вероник', 'алён', 'ален', 'алёнк', 'аленк',
      'саш', 'сашк', 'маш', 'машк', 'даш', 'дашк', 'наст', 'настюш', 'кат', 'катюш',
      'лиз', 'лизок', 'полин', 'поль', 'сон', 'сонь', 'ксюш', 'ксен', 'юл', 'юль',
      'ол', 'оль', 'тан', 'тань', 'ан', 'ань', 'анют', 'жен', 'жень', 'ван', 'вань',
      'дим', 'димк', 'лёш', 'леш', 'макс', 'артём', 'артем', 'никит', 'кирилл', 'денис',
      'игор', 'кост', 'рома', 'ромк', 'влада', 'влад', 'миш', 'гриш', 'тимур', 'глеб'
    ];

    const famousStems = [
      'тарантин', 'линч', 'тёрнер', 'тернер', 'уильямс', 'янк', 'дягилев',
      'летов', 'сашбаш', 'башлачёв', 'башлачев', 'цой', 'кобейн', 'мориям', 'майер',
      'нолан', 'финчер', 'кубрик', 'хичкок', 'триер', 'джармуш', 'балабанов',
      'земфир', 'мумий', 'киш', 'горшок', 'хованск', 'дудь', 'достоевск', 'чехов', 'есенин'
    ];

    const ignoreWords = new Set([
      'я', 'мы', 'ты', 'он', 'она', 'они', 'оно', 'сегодня', 'вчера', 'завтра',
      'утром', 'вечером', 'ночью', 'днём', 'потом', 'после', 'когда', 'если',
      'просто', 'очень', 'кстати', 'короче', 'вообще', 'мухыч', 'обсидиан', 'пленка', 'плёнка',
      'камера', 'фотка', 'фотки', 'фото', 'заметка', 'песня', 'фильм', 'кино', 'альбом', 'книга'
    ]);

    const closeCounts = {};
    const closeDisplay = {};
    const famousSet = new Set(this.state.famousNames);

    for (const note of savedNotes) {
      const rawTags = (note.text.match(/#[а-яА-ЯёЁa-zA-Z0-9_-]+/g) || []).map(t => t.toLowerCase());
      const hasPhotos = /!\[\[[^\]]+\.(?:jpg|jpeg|png|webp|gif|heic)\]\]/i.test(note.text);
      const hasNeyaza = rawTags.some(t => t.startsWith('#неяза'));

      // Любой тег оценки (включая #неоценивается), если не стоит #неяза, означает твои собственные снимки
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
          if (ignoreWords.has(lower)) continue;

          const matchedFamous = famousStems.find(fs => lower.startsWith(fs));
          if (matchedFamous) {
            famousSet.add(clean.charAt(0).toUpperCase() + clean.slice(1));
            continue;
          }

          const prevLower = (words[i - 1] || '').replace(/[^а-яА-ЯёЁa-zA-Z-]/g, '').toLowerCase();
          const nextLower = (words[i + 1] || '').replace(/[^а-яА-ЯёЁa-zA-Z-]/g, '').toLowerCase();
          if (famousStems.some(fs => prevLower.startsWith(fs) || nextLower.startsWith(fs))) {
            famousSet.add(clean.charAt(0).toUpperCase() + clean.slice(1));
            continue;
          }

          const matchedCloseStem = knownCloseStems.find(cs => lower.startsWith(cs) && lower.length <= cs.length + 3);
          const isCapitalizedMidSentence = i > 0 && /^[А-ЯЁ][а-яё]+$/.test(clean);

          if (matchedCloseStem || (isCapitalizedMidSentence && isNotSelfShotContext)) {
            const key = matchedCloseStem || (lower.length <= 4 ? lower : lower.slice(0, lower.length - 1));
            const weight = isNotSelfShotContext ? 2 : 1;

            closeCounts[key] = (closeCounts[key] || 0) + weight;
            const prettyName = clean.charAt(0).toUpperCase() + clean.slice(1);
            if (!closeDisplay[key] || prettyName.length < closeDisplay[key].length) {
              closeDisplay[key] = prettyName;
            }
          }
        }
      }
    }

    this.state.famousNames = Array.from(famousSet);
    this.state.closeNames = {};

    for (const [key, score] of Object.entries(closeCounts)) {
      const display = closeDisplay[key];
      this.state.closeNames[display] = score;

      if (score >= 3 && !this.state.obsessedNames.includes(display)) {
        this.state.obsessedNames.push(display);
      }
    }

    this.saveState();
  }
}

window.mukhychCharacter = new MukhychCharacter();
