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

const periodInput = document.getElementById('periodStartInput');
const savedPeriod = localStorage.getItem('mukhych_period_start');

if (savedPeriod) {
  periodInput.value = savedPeriod;
} else {
  // Ставим ровно сегодняшний день по часам телефона!
  const todayStr = window.mukhychBrain.getLocalDateStr();
  periodInput.value = todayStr;
  localStorage.setItem('mukhych_period_start', todayStr);
}

function renderBrainPanel() {
  const b = window.mukhychBrain.state;
  const timeInfo = window.mukhychBrain.getInGameTimeInfo();
  const pStats = window.mukhychBrain.getFormattedPlayerStats();
  const panel = document.getElementById('brainStatus');

   panel.innerHTML = `
    <div class="card brain-card">
      <strong>СОСТОЯНИЕ МОЗГА МУХЫЧА:</strong><br>
      • Отношение: <b>${RELATION_LABELS[b.relationship] || b.relationship}</b><br>
      • Ведущее крыло: <b>${HANDEDNESS_LABELS[b.handedness] || b.handedness}</b><br>
      • Настроение: <b>${b.mood}</b> | Скорость времени: <b>x${b.timeSpeedMultiplier}</b><br>
      • Тяга к редкому (30%+): <b>${b.contrarianMode ? 'АКТИВНА' : 'нет'}</b><br>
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

      <strong>ВРЕМЯ МИРА И НАБЛЮДЕНИЕ ЗА ИГРОКОМ:</strong><br>
      • Идёт <b>День ${pStats.dayNumber}</b> (старт: ${b.periodStart})<br>
      • Внутриигровое время: <b>${timeInfo.timeStr}</b> (${timeInfo.dateStr})<br>
      • В игре сегодня: <b>${pStats.todayPlaytime}</b> | В среднем в день: <b>${pStats.avgPlaytime}</b><br>
      • Последний сон: <b>${pStats.lastSleepStr}</b><br>
      • Средний режим сна: <b>отбой ~${pStats.avgSleepStr} / подъём ~${pStats.avgWakeStr}</b>
    </div>
  `;
}

document.getElementById('savePeriodBtn').addEventListener('click', async () => {
  // При нажатии "Новый период" принудительно ставим сегодняшнюю дату и синхронизируем часы с телефоном
  const todayStr = window.mukhychBrain.getLocalDateStr();
  periodInput.value = todayStr;
  localStorage.setItem('mukhych_period_start', todayStr);
  localStorage.removeItem('mukhych_bedroom_state');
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
  const imageFiles = allFiles.filter(f => /\.(jpg|jpeg|png|webp|gif|heic)$/i.test(f.name));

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

  for (const file of imageFiles) {
    if (!canReadPast && file.lastModified < periodStart) continue;
    await window.mukhychMemory.saveImageFile(file.name, file);
  }

  await analyzeFromMemory(blockedNotes);
});

async function analyzeFromMemory(blockedNotes = []) {
  const savedNotes = await window.mukhychMemory.getAllNotes();
  const savedAudio = await window.mukhychMemory.getAllAudio();
  const savedImages = await window.mukhychMemory.getAllImages();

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
      attachedImages,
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
  renderResults({ parsedNotes, blockedNotes, cameraStats, ratingStats, validTriggerWords, savedAudio, savedImages, chosenCam, chosenWord, chosenSongName });
}

function renderResults(data) {
  const out = document.getElementById('output');
  out.innerHTML = `
    <div class="card brain-card">
      <strong>В ПАМЯТИ ПЕРИОДА (сохранено в телефоне):</strong><br>
      • Заметок: <b>${data.parsedNotes.length}</b> | Треков: <b>${data.savedAudio.length}</b> | Фотографий: <b>${data.savedImages.length}</b><br>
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
        ${data.parsedNotes.map(n => `<li><b>${n.name}</b> [${n.date}] — Камеры: ${n.cameras.join(', ') || 'нет'} | Фото: ${n.attachedImages.length} шт.</li>`).join('')}
      </ul>
    </div>
  `;
}

renderBrainPanel();
analyzeFromMemory([]);
// === АВТОМАТИЧЕСКАЯ ФОНОВАЯ СИНХРОНИЗАЦИЯ С ПРИВАТНЫМ GITHUB ===

const GitHubVaultSync = {
  getConfig() {
    return {
      token: localStorage.getItem('mukhych_gh_token') || '',
      owner: localStorage.getItem('mukhych_gh_owner') || '',
      repo: localStorage.getItem('mukhych_gh_repo') || ''
    };
  },

  setConfig(token, owner, repo) {
    localStorage.setItem('mukhych_gh_token', token.trim());
    localStorage.setItem('mukhych_gh_owner', owner.trim());
    localStorage.setItem('mukhych_gh_repo', repo.trim());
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
      if (showDebug) alert('Токен, ник или репозиторий не заданы.');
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
          localStorage.removeItem('mukhych_gh_token');
          localStorage.removeItem('mukhych_gh_owner');
          localStorage.removeItem('mukhych_gh_repo');
        }
        return;
      }

      const treeData = await treeRes.json();
      if (!treeData.tree) return;

      await window.mukhychMemory.init();

      const savedHashes = JSON.parse(localStorage.getItem('mukhych_gh_hashes') || '{}');
      const neededImages = new Set();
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
        alert(`Связь с ${owner}/${repo} есть, но заметок не найдено (всего файлов: ${treeData.tree.length}).`);
        return;
      }

      for (const item of mdBlobs) {
        const fileName = item.path.split('/').pop();
        if (savedHashes[item.path] === item.sha) continue;

        const blobRes = await fetch(item.url, { headers });
        if (!blobRes.ok) continue;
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
      }

      const imgBlobs = treeData.tree.filter(item => {
        if (item.type !== 'blob') return false;
        const baseName = item.path.split('/').pop();
        return /^IMG_/i.test(baseName) || /\.(jpg|jpeg|png|webp|gif|heic)$/i.test(baseName);
      });

      if (imgBlobs.length > 0) {
        for (const item of imgBlobs) {
          const fileName = item.path.split('/').pop();
          if (savedHashes[item.path] === item.sha) continue;

          const rawRes = await fetch(`${apiBase}/contents/${encodeURIComponent(item.path)}`, {
            headers: { ...headers, 'Accept': 'application/vnd.github.raw' }
          });
          if (!rawRes.ok) continue;
          const fileBlob = await rawRes.blob();

          await window.mukhychMemory.saveImageFile(fileName, fileBlob);
          savedHashes[item.path] = item.sha;
          hasUpdates = true;
        }
      }

      if (hasUpdates) {
        localStorage.setItem('mukhych_gh_hashes', JSON.stringify(savedHashes));
        await analyzeFromMemory([]);
        if (typeof BedroomLocation !== 'undefined' && BedroomLocation.stickPhotosImmediatelyForTest) {
          BedroomLocation.cachedStickerUrls = null;
          await BedroomLocation.stickPhotosImmediatelyForTest(window.mukhychWorld);
        }
        if (showDebug) alert(`Успешно обновлено! Новых заметок: ${loadedCount}, фото в базе: ${imgBlobs.length}`);
      } else if (showDebug) {
        alert(`Новых изменений нет (заметок: ${mdBlobs.length}, фото: ${imgBlobs.length} уже в памяти).`);
      }
    } catch (err) {
      alert(`Ошибка при обработке заметок: ${err.message}`);
    }
  }
};


window.GitHubVaultSync = GitHubVaultSync;

// Добавляем кнопку ручной синхронизации и сброса привязки прямо в тех. панель
const brainStatusEl = document.getElementById('brainStatus');
if (brainStatusEl && !document.getElementById('manualGhSyncBtn')) {
  const syncControls = document.createElement('div');
  syncControls.className = 'controls';
  syncControls.innerHTML = `
    <strong>Синхронизация с приватным GitHub:</strong><br>
    <button id="manualGhSyncBtn" type="button">Проверить и скачать заметки сейчас</button>
    <button id="resetGhConfigBtn" type="button" class="danger-btn">Сбросить токен/ник</button>
  `;
  brainStatusEl.parentNode.insertBefore(syncControls, brainStatusEl);

  document.getElementById('manualGhSyncBtn').addEventListener('click', () => {
    GitHubVaultSync.syncNow(true);
  });

    document.getElementById('resetGhConfigBtn').addEventListener('click', () => {
    localStorage.removeItem('mukhych_gh_token');
    localStorage.removeItem('mukhych_gh_owner');
    localStorage.removeItem('mukhych_gh_repo');
    localStorage.removeItem('mukhych_gh_hashes');
    localStorage.removeItem('mukhych_gh_declined'); // Сбрасываем и отказ
    alert('Привязка сброшена! Обнови страницу, чтобы ввести токен и репозиторий заново.');
  });
}

// Одноразовая привязка приватного репозитория на устройстве
const isGhDeclined = localStorage.getItem('mukhych_gh_declined') === 'true';

if (!GitHubVaultSync.getConfig().token && !isGhDeclined) {
  const token = prompt('Вставь GitHub токен для синхронизации Obsidian (или нажми Отмена):');
  if (token) {
    const owner = prompt('Введи свой ник на GitHub:');
    const repo = prompt('Введи название приватного репозитория:');
    if (owner && repo) {
      GitHubVaultSync.setConfig(token, owner, repo);
    }
  } else {
    // Пользователь нажал «Отмена» — запоминаем и больше не спрашиваем
    localStorage.setItem('mukhych_gh_declined', 'true');
  }
}


GitHubVaultSync.syncNow(false);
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
      twTrait.mode = 'random';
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
  analyzeFromMemory([]);
})();




