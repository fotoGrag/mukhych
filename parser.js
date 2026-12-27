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
  const todayStr = window.mukhychTime.getLocalDateStr();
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
      <strong>ХАРАКТЕР И НАСТРОЕНИЕ:</strong><br>
      • Шкала настроения: <b>${window.mukhychCharacter.state.moodScore}/10</b> — <b>${window.mukhychCharacter.getMoodLabel()}</b><br>
      • Искры: <b>${window.mukhychCharacter.state.sparks}</b>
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
  const todayStr = window.mukhychTime.getLocalDateStr();
  periodInput.value = todayStr;
  localStorage.setItem('mukhych_period_start', todayStr);
  localStorage.removeItem('mukhych_bedroom_state');
  window.mukhychTime.resetForNewPeriod(todayStr);
  window.mukhychBrain.state = window.mukhychBrain.loadState();
  if (window.mukhychCharacter) window.mukhychCharacter.resetForNewPeriod();
  await window.mukhychMemory.clearAllMemory();
  if (window.mukhychWorld) window.mukhychWorld.loadRoom('bedroom');
  renderBrainPanel();
  await analyzeFromMemory();
  alert(`Новый период начат (${todayStr})! Время синхронизировано с телефоном, база прошлого периода стерта.`);
});

document.getElementById('deathResetBtn').addEventListener('click', async () => {
  window.mukhychBrain.triggerPlayerDeath();
  periodInput.value = localStorage.getItem('mukhych_period_start');
  renderBrainPanel();
  await analyzeFromMemory();
  alert('Игрок погиб. Искаженный период начат: старая музыка НЕ стерта!');
});

document.getElementById('fileInput').addEventListener('change', async (event) => {
  const allFiles = Array.from(event.target.files);
  const audioFiles = allFiles.filter(f => /\.(mp3|m4a|wav|ogg|flac|aac)$/i.test(f.name));

  const canReadPast = window.mukhychBrain.state.canReadPastPeriods;
  const bannedSongs = window.mukhychBrain.state.bannedPastSongs || [];

  for (const file of audioFiles) {
    const cleanName = file.name.replace(/\.[^/.]+$/, '');
    if (!canReadPast && bannedSongs.includes(cleanName)) continue;
    await window.mukhychMemory.saveAudioFile(cleanName, file);
  }

  await analyzeFromMemory();
});

async function analyzeFromMemory() {
  const savedAudio = await window.mukhychMemory.getAllAudio();
  const songNames = savedAudio.map(t => t.name);
  const chosenSongName = window.mukhychBrain.decide('favorite_song', songNames);

  const chosenCam = window.mukhychCharacter
    ? window.mukhychCharacter.chooseCameraByScales()
    : null;

  if (chosenCam && typeof BedroomLocation !== 'undefined') {
    BedroomLocation.setCameraModel(chosenCam);
  }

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
  renderResults({ savedAudio, chosenSongName, chosenCam });
}

function renderResults(data) {
  const out = document.getElementById('output');
  const camTrait = window.mukhychBrain?.state?.traits?.favorite_camera;
  const isCamLocked = Boolean(camTrait?.lockedValue);

  out.innerHTML = `
    <div class="card brain-card">
      <strong>В ПАМЯТИ ПЕРИОДА (сохранено в телефоне):</strong><br>
      • Камера: <span id="techSelectedCamera"><b>${data.chosenCam || 'нет'}</b> ${data.chosenCam ? (isCamLocked ? '(закреплена)' : '(выбирает)') : ''}</span><br>
      • Треков в памяти: <b>${data.savedAudio.length}</b><br>
      • Выбранный трек: <b>${data.chosenSongName || 'нет'}</b>
    </div>
  `;
}

function updateTechPanelCamera(camName) {
  const camEl = document.getElementById('techSelectedCamera');
  if (!camEl) return;
  const camTrait = window.mukhychBrain?.state?.traits?.favorite_camera;
  const isCamLocked = Boolean(camTrait?.lockedValue);
  camEl.innerHTML = `<b>${camName || 'нет'}</b> ${camName ? (isCamLocked ? '(закреплена)' : '(выбирает)') : ''}`;
}

renderBrainPanel();
analyzeFromMemory();
