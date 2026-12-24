const BASE_CAMERAS = [
  'мыльница', 'hipstamatic',
  'HOGA', 'CPM35', 'InstC',
  'DHALF', 'RAFR', 'CCDR', 'OFMR', 'NT16', 'Dexp', 'KV88', 'GRF',
  'DSLIDE', 'InstSQC', '135SR', 'FXNR', 'InstSQ', 'CT2F', 'DQS'
];

const RATING_TAGS = [
  'ОХУЕТЬ', 'удачное', 'неуд', 'худшее', 'троечка', 'СЛОВАВСЕЗАБЫТЫ', 'неоценивается'
];

const STOP_WORDS = new Set([
  'это', 'как', 'так', 'что', 'для', 'все', 'всё', 'она', 'они', 'оно',
  'был', 'была', 'было', 'были', 'быть', 'если', 'или', 'уже', 'еще', 'ещё',
  'меня', 'мне', 'мой', 'моя', 'мои', 'тебя', 'тебе', 'очень', 'просто', 'вообще', 'типо'
]);

const TECH_STOP_WORDS = new Set([
  // Расширения и имена медиафайлов
  'img', 'image', 'images', 'jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'mov', 'mp4', 'mp3', 'm4a', 'wav',
  'file', 'files', 'attachment', 'attachments', 'preview', 'thumb', 'thumbnail', 'photo', 'pic', 'dsc', 'pxl',
  // Разметка Obsidian, HTML, CSS и JS
  'http', 'https', 'www', 'com', 'org', 'net', 'html', 'css', 'div', 'span', 'class', 'style', 'src', 'href', 'alt',
  'const', 'let', 'var', 'function', 'return', 'async', 'await', 'true', 'false', 'null', 'undefined',
  'includes', 'indexof', 'match', 'replace', 'split', 'filter', 'map', 'push', 'length', 'text', 'data',
  'page', 'pages', 'cam', 'camera', 'tag', 'tags', 'note', 'notes', 'link', 'url', 'path', 'md'
]);


const KEYBOARD_NEIGHBORS = {
  'й': 'цф', 'ц': 'йуфы', 'у': 'цкыв', 'к': 'уева', 'е': 'кнвп', 'н': 'егпр', 'г': 'ншро', 'ш': 'гщло', 'щ': 'шздл', 'з': 'щхдж', 'х': 'зъжэ',
  'ф': 'йцыч', 'ы': 'цфвчс', 'в': 'уыасч', 'а': 'квпсм', 'п': 'еарми', 'р': 'нпоит', 'о': 'грлт', 'л': 'шодь', 'д': 'щлжбь', 'ж': 'здэюб', 'э': 'хжю',
  'я': 'фч', 'ч': 'яыс', 'с': 'чвам', 'м': 'сапи', 'и': 'мпрт', 'т': 'ироь', 'ь': 'тлб', 'б': 'ьдю', 'ю': 'бжэ'
};

const RELATION_LABELS = {
  'in_love': 'Влюблен (бережный, но скатывается в апатию или одержимость)',
  'enemy': 'Главный враг (ненависть, кладовка, скримеры)',
  'obsession': 'Одержимость (гиперконтроль, риск смерти игрока)',
  'friendly': 'Дружбан (движ, спорт, музыка, может начать пить/курить)'
};

const HANDEDNESS_LABELS = {
  'right': 'Правша',
  'left': 'Левша',
  'ambidextrous': 'Амбидекстр'
};

const LEARNING_LABELS = {
  'high': 'Высокая (порог 4, отрыв 2, слотов 3)',
  'medium': 'Средняя (порог 8, отрыв 3, слотов 2)',
  'low': 'Низкая (порог 15, отрыв 5, слотов 2)'
};


const periodInput = document.getElementById('periodStartInput');
const savedPeriod = localStorage.getItem('mukhych_period_start');

if (savedPeriod) {
  periodInput.value = savedPeriod;
} else {
  // Ставим ровно сегодняшний день по часам телефона!
  const todayStr = window.mukhychTime.getLocalDateStr()
  periodInput.value = todayStr;
  localStorage.setItem('mukhych_period_start', todayStr);
}

function renderBrainPanel() {
  const b = window.mukhychBrain.state;
  const t = window.mukhychTime;
  const timeInfo = t.getInGameTimeInfo();
  const pStats = t.getFormattedPlayerStats();
  const periodInfo = t.getPeriodProgressInfo();
  const panel = document.getElementById('brainStatus');

  panel.innerHTML = `
    <div class="card brain-card">
      <strong>СОСТОЯНИЕ МОЗГА МУХЫЧА:</strong><br>
      • Ведущее крыло: <b>${HANDEDNESS_LABELS[b.handedness] || b.handedness}</b> | Обучаемость: <b>${LEARNING_LABELS[b.learningSpeed] || b.learningSpeed}</b><br>
      • Настроение: <b>${b.mood}</b> | Коэффициент сжатия мира: <b>x${periodInfo.multiplier}</b><br>
      • Память прошлого периода: <b>${b.canReadPastPeriods ? 'ОТКРЫТА' : 'заблокирована'}</b>
    </div>
    ${window.mukhychCharacter ? `
    <div class="card brain-card">
      <strong>ХАРАКТЕР, НАСТРОЕНИЕ И СЛОВА-ТРИГГЕРЫ:</strong><br>
      • Близкие имена: <b>${Object.keys(window.mukhychCharacter.state.closeNames || {}).join(', ') || 'нет'}</b> (намертво: <b>${(window.mukhychCharacter.state.obsessedNames || []).join(', ') || 'нет'}</b>)<br>
      • Известные (не ревнует): <b>${(window.mukhychCharacter.state.famousNames || []).join(', ') || 'нет'}</b>
      • Шкала настроения: <b>${window.mukhychCharacter.state.moodScore}/10</b> — <b>${window.mukhychCharacter.getMoodLabel()}</b><br>
      • Искры: <b>${window.mukhychCharacter.state.sparks}</b> ${window.mukhychCharacter.isFlirtGroupUnlocked() ? '(Флиртушки ОТКРЫТЫ)' : '(Флиртушки закрыты до 3 искр)'}<br>
      • Флиртушки (до 2): <b>${window.mukhychCharacter.state.wordGroups.flirt.join(', ') || 'пусто'}</b><br>
      • Гадость какая (до 4): <b>${window.mukhychCharacter.state.wordGroups.disgust.join(', ') || 'пусто'}</b><br>
      • Обожает (до 2): <b>${window.mukhychCharacter.state.wordGroups.adore.join(', ') || 'пусто'}</b>
    </div>` : ''}
    <div class="card">
      <strong>ВРЕМЯ МИРА (1:1) И СРОК ПЕРИОДА:</strong><br>
      • Время (1:1 с телефоном): <b>${timeInfo.timeStr}</b> (${timeInfo.dateStr})<br>
      • Идёт <b>День ${pStats.dayNumber}</b> из <b>${periodInfo.totalDays} дн.</b> (база: 180 дн. / x${periodInfo.multiplier}, осталось: <b>${periodInfo.remainingDays} дн.</b>)<br>
      • В игре сегодня: <b>${pStats.todayPlaytime}</b> | В среднем в день: <b>${pStats.avgPlaytime}</b><br>
      • Последний сон: <b>${pStats.lastSleepStr}</b><br>
      • Средний режим сна: <b>отбой ~${pStats.avgSleepStr} / подъём ~${pStats.avgWakeStr}</b>
    </div>
  `;
}


document.getElementById('savePeriodBtn').addEventListener('click', async () => {
  // При нажатии "Новый период" принудительно ставим сегодняшнюю дату и синхронизируем часы с телефоном
  const todayStr = window.mukhychTime.getLocalDateStr()
  periodInput.value = todayStr;
  localStorage.setItem('mukhych_period_start', todayStr);
  localStorage.removeItem('mukhych_bedroom_state');
  window.mukhychTime.resetForNewPeriod(todayStr);
  window.mukhychBrain.state = window.mukhychBrain.loadState();
  if (window.mukhychCharacter) window.mukhychCharacter.resetForNewPeriod();
  await window.mukhychMemory.clearAllMemory();
  if (window.mukhychWorld) window.mukhychWorld.loadRoom('bedroom');
  renderBrainPanel();
  await analyzeFromMemory([]);
  alert(`Новый период начат (${todayStr})! Время синхронизировано с телефоном, база прошлого периода стерта.`);
});


document.getElementById('deathResetBtn').addEventListener('click', async () => {
  window.mukhychBrain.triggerPlayerDeath();
  periodInput.value = localStorage.getItem('mukhych_period_start');
  renderBrainPanel();
  await analyzeFromMemory([]);
  alert('Игрок погиб. Искаженный период начат: старые заметки, фото и музыка НЕ стерты!');
});

function detectBaseCamera(tag) {
  const cleanTag = tag.replace('#', '');
  for (const cam of BASE_CAMERAS) {
    if (cleanTag.toLowerCase().startsWith(cam.toLowerCase())) return cam;
  }
  return null;
}

function normalizeWord(word) {
  return word.toLowerCase().replace(/(.)\1{2,}/g, '$1');
}

function getStem(word) {
  if (word.length <= 4) return word;
  if (word.length <= 6) return word.slice(0, 4);
  return word.slice(0, 5);
}

function editDistance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 99;
  const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

function isKeyboardTypo(typoWord, validWord) {
  if (typoWord.length !== validWord.length) return false;
  let diffs = 0;
  for (let i = 0; i < typoWord.length; i++) {
    if (typoWord[i] !== validWord[i]) {
      diffs++;
      const neighbors = KEYBOARD_NEIGHBORS[validWord[i]] || '';
      if (!neighbors.includes(typoWord[i])) return false;
    }
  }
  return diffs === 1;
}

document.getElementById('fileInput').addEventListener('change', async (event) => {
  const allFiles = Array.from(event.target.files);
  const mdFiles = allFiles.filter(f => f.name.toLowerCase().endsWith('.md'));
  const audioFiles = allFiles.filter(f => /\.(mp3|m4a|wav|ogg|flac|aac)$/i.test(f.name));

  const periodStart = new Date(periodInput.value).getTime();
  const canReadPast = window.mukhychBrain.state.canReadPastPeriods;
  const bannedSongs = window.mukhychBrain.state.bannedPastSongs || [];
  const blockedNotes = [];

  for (const file of mdFiles) {
    if (!canReadPast && file.lastModified < periodStart) {
      blockedNotes.push(file.name);
      continue;
    }
    const text = await file.text();
    await window.mukhychMemory.saveNote({
      name: file.name,
      lastModified: file.lastModified,
      date: new Date(file.lastModified).toLocaleString('ru-RU'),
      text: text
    });
  }

  for (const file of audioFiles) {
    const cleanName = file.name.replace(/\.[^/.]+$/, '');
    if (!canReadPast && bannedSongs.includes(cleanName)) continue;
    await window.mukhychMemory.saveAudioFile(cleanName, file);
  }

  await analyzeFromMemory(blockedNotes);
});

async function analyzeFromMemory(blockedNotes = []) {
  const savedNotes = await window.mukhychMemory.getAllNotes();
  const savedAudio = await window.mukhychMemory.getAllAudio();

  const cameraStats = {};
  const ratingStats = {};
  const rawWordList = [];
  const parsedNotes = [];

  for (const note of savedNotes) {
    const rawTags = note.text.match(/#[а-яА-ЯёЁa-zA-Z0-9_-]+/g) || [];
    const noteCameras = [];
    const noteRatings = [];
    const otherTags = [];

    const attachedImages = [...note.text.matchAll(/!\[\[([^\]]+\.(?:jpg|jpeg|png|webp|gif|heic))\]\]/gi)]
      .map(match => match[1].split('/').pop());

    rawTags.forEach(tag => {
      const clean = tag.replace('#', '');
      const baseCam = detectBaseCamera(tag);
      if (baseCam) {
        noteCameras.push(baseCam);
        cameraStats[baseCam] = (cameraStats[baseCam] || 0) + 1;
      } else if (RATING_TAGS.some(r => r.toLowerCase() === clean.toLowerCase())) {
        noteRatings.push(clean);
        ratingStats[clean] = (ratingStats[clean] || 0) + 1;
      } else {
        otherTags.push(clean);
      }
    });

      const cleanText = note.text
      .replace(/```[\s\(\S\)]*?```/g, ' ')        // Вырезаем блоки кода, если они есть в заметках
      .replace(/`[^`]+`/g, ' ')               // Вырезаем строчный код
      .replace(/!\[\[[^\]]+\]\]/g, ' ')       // Вырезаем вложения ![[фото.jpeg]] до подсчёта слов!
      .replace(/\[\[[^\]]+\]\]/g, ' ')        // Вырезаем внутренние ссылки Obsidian [[...]]
      .replace(/https?:\/\/[^\s]+/gi, ' ')    // Вырезаем любые веб-ссылки
      .replace(/#[а-яА-ЯёЁa-zA-Z0-9_-]+/g, ' ') // Вырезаем хештеги целиком
      .replace(/[^а-яА-ЯёЁa-zA-Z\s]/g, ' ');

    const words = cleanText.split(/\s+/).filter(w => {
      const lower = w.toLowerCase();
      return lower.length >= 3 || lower === 'ты';
    });

    words.forEach(w => {
      const norm = normalizeWord(w);
      // Игнорируем стоп-слова, технические термины и короткие латинские слова (меньше 4 букв)
      const isShortLatin = /^[a-z]+$/.test(norm) && norm.length < 4;
      if (!STOP_WORDS.has(norm) && !TECH_STOP_WORDS.has(norm) && !isShortLatin) {
        rawWordList.push(norm);
      }
    });


        const neyazaCount = otherTags.filter(t => t.toLowerCase() === 'неяза').length;

    const cleanQuotes = note.text
      .replace(/!\[\[[^\]]+\]\]/g, '')
      .replace(/#[а-яА-ЯёЁa-zA-Z0-9_-]+/g, '')
      .split(/[.!?\n]+/)
      .map(s => s.trim())
      .filter(s => s.length >= 12 && s.length <= 140);

    const summary = {
      name: note.name,
      date: note.date,
      cameras: [...new Set(noteCameras)],
      ratings: noteRatings,
      otherTags,
      neyazaCount,
      quotes: cleanQuotes
    };

    parsedNotes.push(summary);
    if (neyazaCount > 0 || noteRatings.includes('ОХУЕТЬ')) {
      window.mukhychBrain.bookmarkNote(summary);
    }
  }

  const exactLongCounts = {};
  rawWordList.forEach(w => {
    if (w.length >= 11) exactLongCounts[w] = (exactLongCounts[w] || 0) + 1;
  });

  const stemCounts = {};
  const stemExamples = {};
  const singleLongWords = [];

  rawWordList.forEach(w => {
    if (w.length >= 11 && exactLongCounts[w] === 1) {
      singleLongWords.push(w);
      return;
    }
    const stem = w.length >= 11 ? w : getStem(w);
    stemCounts[stem] = (stemCounts[stem] || 0) + 1;
    if (!stemExamples[stem] || w.length < stemExamples[stem].length) stemExamples[stem] = w;
  });

  const knownStems = Object.keys(stemCounts).filter(s => s.length >= 4);
  singleLongWords.forEach(longWord => {
    knownStems.forEach(stem => {
      if (longWord.includes(stem)) stemCounts[stem] += 1;
    });
  });

  const allStems = Object.keys(stemCounts);
  allStems.forEach(suspect => {
    if (stemCounts[suspect] !== 1) return;
    for (const target of allStems) {
      if (suspect === target || stemCounts[target] < 1) continue;
      const isClose = (suspect.length >= 4 && editDistance(suspect, target) === 1) || isKeyboardTypo(suspect, target);
      if (isClose) {
        stemCounts[target] += 1;
        delete stemCounts[suspect];
        break;
      }
    }
  });

  const validTriggerWords = Object.entries(stemCounts)
    .filter(([_, count]) => count >= 2)
    .map(([stem, count]) => [stemExamples[stem] || stem, count])
    .sort((a, b) => b[1] - a[1]);

  const camList = Object.keys(cameraStats);
  const wordList = validTriggerWords.map(w => w[0]);
  const songNames = savedAudio.map(t => t.name);

  const chosenCam = window.mukhychBrain.decide('favorite_camera', camList, cameraStats);
  if (chosenCam && typeof BedroomLocation !== 'undefined') {
    BedroomLocation.setCameraModel(chosenCam); // <-- Передаем выбранную камеру в спальню
  }

      const chosenWord = window.mukhychBrain.decide('trigger_word', wordList, Object.fromEntries(validTriggerWords));
  if (window.mukhychCharacter) {
    if (wordList.length > 0) {
      window.mukhychCharacter.assignTriggerWords(wordList);
    }
    window.mukhychCharacter.analyzeNamesFromNotes(savedNotes);
  }

  const chosenSongName = window.mukhychBrain.decide('favorite_song', songNames);

  if (chosenSongName) {
    window.mukhychBrain.registerHeardSong(chosenSongName);
    const trackObj = savedAudio.find(t => t.name === chosenSongName);
    if (trackObj) {
      document.getElementById('playerBox').style.display = 'block';
      document.getElementById('currentTrackTitle').textContent = trackObj.name;
      document.getElementById('mukhychAudioPlayer').src = trackObj.url;
    }
  } else {
    document.getElementById('playerBox').style.display = 'none';
  }

  renderBrainPanel();
  renderResults({ parsedNotes, blockedNotes, cameraStats, ratingStats, validTriggerWords, savedAudio, chosenCam, chosenWord, chosenSongName });
}

function renderResults(data) {
  const out = document.getElementById('output');
  out.innerHTML = `
    <div class="card brain-card">
      <strong>В ПАМЯТИ ПЕРИОДА (сохранено в телефоне):</strong><br>
      • Заметок: <b>${data.parsedNotes.length}</b> | Треков: <b>${data.savedAudio.length}</b><br>
      • Камера: <b>${data.chosenCam || 'нет'}</b> | Слово: <b>${data.chosenWord || 'нет'}</b>
    </div>
    <div class="card">
      <strong>Камеры:</strong> ${JSON.stringify(data.cameraStats)}<br>
      <strong>Оценки:</strong> ${JSON.stringify(data.ratingStats)}
    </div>
    <div class="card">
      <strong>Слова-триггеры:</strong><br>
      ${data.validTriggerWords.map(([w, c]) => `${w} (${c})`).join(', ') || 'Нет'}
    </div>
    <div class="card">
      <strong>Заметки в памяти периода:</strong>
      <ul>
${data.parsedNotes.map(n => `<li><b>${n.name}</b> [${n.date}] — Камеры: ${n.cameras.join(', ') || 'нет'} </li>`).join('')}
      </ul>
    </div>
  `;
}

renderBrainPanel();
// === АВТОМАТИЧЕСКАЯ ФОНОВАЯ СИНХРОНИЗАЦИЯ С ПРИВАТНЫМ GITHUB (С ШИФРОВАНИЕМ ТОКЕНА) ===

const GitHubVaultSync = {
  _unlockedToken: '',

  async _deriveKey(pin, salt) {
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      enc.encode(pin),
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    );
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  },

  async saveEncryptedToken(token, pin) {
    const enc = new TextEncoder();
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await this._deriveKey(pin, salt);
    const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(token.trim()));

    const toB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
    localStorage.setItem('mukhych_gh_token_enc', JSON.stringify({
      salt: toB64(salt),
      iv: toB64(iv),
      data: toB64(cipherBuf)
    }));
    localStorage.removeItem('mukhych_gh_token');
    this._unlockedToken = token.trim();
  },

  async unlockToken(pin) {
    const raw = localStorage.getItem('mukhych_gh_token_enc');
    if (!raw || !pin) return false;
    try {
      const { salt, iv, data } = JSON.parse(raw);
      const fromB64 = (str) => Uint8Array.from(atob(str), c => c.charCodeAt(0));
      const key = await this._deriveKey(pin, fromB64(salt));
      const plainBuf = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: fromB64(iv) },
        key,
        fromB64(data)
      );
      this._unlockedToken = new TextDecoder().decode(plainBuf);
      return true;
    } catch (_) {
      this._unlockedToken = '';
      return false;
    }
  },

  hasEncryptedToken() {
    return Boolean(localStorage.getItem('mukhych_gh_token_enc'));
  },

  getConfig() {
    return {
      token: this._unlockedToken,
      owner: localStorage.getItem('mukhych_gh_owner') || '',
      repo: localStorage.getItem('mukhych_gh_repo') || ''
    };
  },

  async setConfig(token, owner, repo, pin) {
    localStorage.setItem('mukhych_gh_owner', owner.trim());
    localStorage.setItem('mukhych_gh_repo', repo.trim());
    await this.saveEncryptedToken(token, pin);
  },

  decodeBase64UTF8(base64Str) {
    const clean = (base64Str || '').replace(/[^A-Za-z0-9+/=]/g, '');
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes);
  },

  async syncNow(showDebug = false) {
    const { token, owner, repo } = this.getConfig();
    if (!token || !owner || !repo) {
      if (showDebug) {
        alert(this.hasEncryptedToken()
          ? 'Токен зашифрован. Нажми «Разблокировать и скачать» и введи свой PIN.'
          : 'Токен, ник или репозиторий не заданы.');
      }
      return;
    }

    const apiBase = ['https://', 'api.', 'github', '.com/repos/', owner, '/', repo].join('');

    try {
      const headers = {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/vnd.github+json'
      };

      const treeRes = await fetch(`${apiBase}/git/trees/main?recursive=1`, { headers });
      if (!treeRes.ok) {
        const errData = await treeRes.json().catch(() => ({}));
        alert(`Ошибка GitHub (${treeRes.status}): ${errData.message || 'проверь токен/ник/репо'}`);
        if (treeRes.status === 401 || treeRes.status === 404) {
          this._unlockedToken = '';
          localStorage.removeItem('mukhych_gh_token_enc');
          localStorage.removeItem('mukhych_gh_owner');
          localStorage.removeItem('mukhych_gh_repo');
        }
        return;
      }

      const treeData = await treeRes.json();
      if (!treeData.tree) return;

      await window.mukhychMemory.init();

      const savedHashes = JSON.parse(localStorage.getItem('mukhych_gh_hashes') || '{}');
      let hasUpdates = false;
      let loadedCount = 0;

      const mdBlobs = treeData.tree.filter(item => {
        if (item.type !== 'blob') return false;
        const baseName = item.path.split('/').pop();
        if (/^README/i.test(baseName)) return false;
        const isImage = /^IMG_/i.test(baseName) || /\.(jpg|jpeg|png|webp|gif|heic)$/i.test(baseName);
        return item.path.toLowerCase().endsWith('.md') || !isImage;
      });

      if (showDebug && mdBlobs.length === 0) {
        alert(`Связь с ${owner}/${repo} есть, но заметок не найдено.`);
        return;
      }

      const newItems = mdBlobs.filter(item => savedHashes[item.path] !== item.sha);
      const BATCH_SIZE = 8;

      for (let i = 0; i < newItems.length; i += BATCH_SIZE) {
        const batch = newItems.slice(i, i + BATCH_SIZE);
        await Promise.all(batch.map(async (item) => {
          try {
            const fileName = item.path.split('/').pop();
            const blobRes = await fetch(item.url, { headers });
            if (!blobRes.ok) return;
            const blobData = await blobRes.json();
            const text = this.decodeBase64UTF8(blobData.content);

            await window.mukhychMemory.saveNote({
              name: fileName,
              lastModified: Date.now(),
              date: new Date().toLocaleString('ru-RU'),
              text: text
            });

            savedHashes[item.path] = item.sha;
            hasUpdates = true;
            loadedCount++;
          } catch (_) {}
        }));
      }

      if (hasUpdates) {
        localStorage.setItem('mukhych_gh_hashes', JSON.stringify(savedHashes));
        await analyzeFromMemory([]);
        if (showDebug) alert(`Успешно обновлено! Новых заметок: ${loadedCount}`);
      } else if (showDebug) {
        alert(`Новых изменений нет (все ${mdBlobs.length} заметок уже в памяти).`);
      }
    } catch (err) {
      alert(`Ошибка при обработке заметок: ${err.message}`);
    }
  }
};
window.GitHubVaultSync = GitHubVaultSync;

// Если от прошлого запуска остался старый открытый токен — сразу удаляем его из localStorage
if (localStorage.getItem('mukhych_gh_token')) {
  localStorage.removeItem('mukhych_gh_token');
}

// Добавляем кнопки ручной синхронизации, разблокировки PIN и сброса привязки в тех. панель
const brainStatusEl = document.getElementById('brainStatus');
if (brainStatusEl && !document.getElementById('manualGhSyncBtn')) {
  const syncControls = document.createElement('div');
  syncControls.className = 'controls';
  syncControls.innerHTML = `
    <strong>Синхронизация с приватным GitHub:</strong><br>
    <button id="manualGhSyncBtn" type="button">Проверить и скачать заметки</button>
    <button id="resetGhConfigBtn" type="button" class="danger-btn">Сбросить токен/ник</button>
  `;
  brainStatusEl.parentNode.insertBefore(syncControls, brainStatusEl);

  document.getElementById('manualGhSyncBtn').addEventListener('click', async () => {
    if (!GitHubVaultSync.getConfig().token && GitHubVaultSync.hasEncryptedToken()) {
      const pin = prompt('Введи PIN для разблокировки GitHub-токена:');
      if (!pin) return;
      const ok = await GitHubVaultSync.unlockToken(pin);
      if (!ok) {
        alert('Неверный PIN!');
        return;
      }
    }
    GitHubVaultSync.syncNow(true);
  });

  document.getElementById('resetGhConfigBtn').addEventListener('click', () => {
    GitHubVaultSync._unlockedToken = '';
    localStorage.removeItem('mukhych_gh_token');
    localStorage.removeItem('mukhych_gh_token_enc');
    localStorage.removeItem('mukhych_gh_owner');
    localStorage.removeItem('mukhych_gh_repo');
    localStorage.removeItem('mukhych_gh_hashes');
    localStorage.removeItem('mukhych_gh_declined');
    alert('Привязка сброшена! Обнови страницу, чтобы ввести токен и PIN заново.');
  });
}

// Одноразовая привязка приватного репозитория на устройстве (с шифрованием по PIN)
const isGhDeclined = localStorage.getItem('mukhych_gh_declined') === 'true';

if (!GitHubVaultSync.hasEncryptedToken() && !isGhDeclined) {
  const token = prompt('Вставь GitHub токен для синхронизации Obsidian (или нажми Отмена):');
  if (token) {
    const owner = prompt('Введи свой ник на GitHub:');
    const repo = prompt('Введи название приватного репозитория:');
    const pin = prompt('Придумай короткий PIN/пароль для шифрования токена:');
    if (owner && repo && pin) {
      GitHubVaultSync.setConfig(token, owner, repo, pin).then(() => {
        GitHubVaultSync.syncNow(false);
      });
    }
  } else {
    localStorage.setItem('mukhych_gh_declined', 'true');
  }
}

setTimeout(() => GitHubVaultSync.syncNow(false), 3000);
setInterval(() => GitHubVaultSync.syncNow(false), 3 * 60 * 1000);


// === АВТООЧИСТКА ТЕХНИЧЕСКОГО МУСОРА ИЗ УЖЕ СОХРАНЁННЫХ ЧЕРТ И ГРУПП ===
(function purgeTechGarbageFromSavedState() {
  const isGarbageWord = (word) => {
    if (!word) return true;
    const norm = normalizeWord(String(word).replace(/^#/, ''));
    const isShortLatin = /^[a-z]+$/.test(norm) && norm.length < 4;
    return STOP_WORDS.has(norm) || TECH_STOP_WORDS.has(norm) || isShortLatin;
  };

  // 1. Чистим группы слов-триггеров в характере (Флиртушки, Гадость какая, Обожает)
  if (window.mukhychCharacter && window.mukhychCharacter.state?.wordGroups) {
    const groups = window.mukhychCharacter.state.wordGroups;
    let charChanged = false;

    ['flirt', 'disgust', 'adore'].forEach(groupKey => {
      if (Array.isArray(groups[groupKey])) {
        const cleaned = groups[groupKey].filter(w => !isGarbageWord(w));
        if (cleaned.length !== groups[groupKey].length) {
          groups[groupKey] = cleaned;
          charChanged = true;
        }
      }
    });

    if (charChanged) {
      window.mukhychCharacter.saveState();
    }
  }

  // 2. Чистим закреплённое слово-триггер и историю слов в мозге Мухыча
  if (window.mukhychBrain && window.mukhychBrain.state?.traits?.trigger_word) {
    const twTrait = window.mukhychBrain.state.traits.trigger_word;
    let brainChanged = false;

    if (twTrait.lockedValue && isGarbageWord(twTrait.lockedValue)) {
      twTrait.lockedValue = null;
      brainChanged = true;
    }

    if (twTrait.history) {
      Object.keys(twTrait.history).forEach(w => {
        if (isGarbageWord(w)) {
          delete twTrait.history[w];
          brainChanged = true;
        }
      });
    }

    if (brainChanged) {
      window.mukhychBrain.saveState();
    }
  }

  // 3. Сразу пересчитываем слова на основе очищенных заметок
  setTimeout(() => analyzeFromMemory([]), 400);
})();




