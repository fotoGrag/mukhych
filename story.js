// story.js — Весь сюжет, реплики Мухыча, допросы по #неяза, выборы игрока и колыбельная

class MukhychStory {
  constructor() {
    this.lastSpeechTime = 0;
    this.askedNoteNames = JSON.parse(localStorage.getItem('mukhych_asked_neyaza') || '[]');
    this.startStoryLoop();
  }

  // Вывод любой сюжетной реплики в субтитры внизу экрана
  say(text, durationMs = 5500) {
    if (!text) return;
    const sub = document.getElementById('gameSubtitle');
    if (sub) {
      sub.textContent = text;
      sub.style.opacity = '1';
      if (window.mukhychWorld) {
        clearTimeout(window.mukhychWorld.subTimer);
        window.mukhychWorld.subTimer = setTimeout(() => {
          sub.style.opacity = '0';
        }, durationMs);
      }
    }
    this.lastSpeechTime = Date.now();
  }

  // Сюжетная сцена: допрос по #неяза (когда в заметке есть #неяза и фото)
  tryAskAboutNeyaza() {
    const b = window.mukhychBrain?.state;
    const c = window.mukhychCharacter?.state;
    if (!b || !c) return false;

    const rel = b.relationship || 'friendly';
    const sparks = c.sparks || 0;

    // В ненависти без искр вообще не спрашивает
    if (rel === 'enemy' && sparks === 0) return false;

    const askChance = {
      'obsession': 0.55,
      'friendly': 0.08,
      'in_love': 0.025,
      'enemy': 0.0
    }[rel] || 0.05;

    if (Math.random() > askChance) return false;

    const candidates = (b.bookmarkedNotes || []).filter(n =>
      (n.neyazaCount > 0 || (n.otherTags || []).includes('неяза')) &&
      (n.attachedImages || []).length > 0 &&
      (n.quotes || []).length > 0
    );

    if (candidates.length === 0) return false;

    const unasked = candidates.filter(n => !this.askedNoteNames.includes(n.name));
    const pool = unasked.length > 0 ? unasked : candidates;
    const chosenNote = pool[Math.floor(Math.random() * pool.length)];

    const quote = chosenNote.quotes[Math.floor(Math.random() * chosenNote.quotes.length)];
    const totalNeyaza = chosenNote.neyazaCount || 1;

    if (rel === 'obsession' && totalNeyaza >= 2 && window.mukhychCharacter) {
      window.mukhychCharacter.changeMoodScore(-2);
    }

    if (!this.askedNoteNames.includes(chosenNote.name)) {
      this.askedNoteNames.push(chosenNote.name);
      localStorage.setItem('mukhych_asked_neyaza', JSON.stringify(this.askedNoteNames));
    }

    const obsessedNames = c.obsessedNames || [];
    const suspectName = obsessedNames.length > 0 && Math.random() < 0.65
      ? obsessedNames[Math.floor(Math.random() * obsessedNames.length)]
      : null;

    let line = '';
    if (rel === 'obsession') {
      line = suspectName
        ? `«${quote}»... Это снова ${suspectName} тебя фотографировал? Отвечай, кто тебя снимал.`
        : `В твоей записи: «${quote}»... Кто тебя там фотографировал?`;
    } else if (rel === 'in_love') {
      line = `Я случайно увидел строчку «${quote}»... А кто тебя тогда сфоткал?`;
    } else {
      line = `Слушай, там где ты писала «${quote}» — кто тебя вообще фотографировал?`;
    }

       this.say(line, 6500);
    return true;
  }

  // Шуточная «ревность» к известным/кумирам (ТОЛЬКО при дружеском отношении friendly)
  tryJokinglyJealousOfFamous() {
    const b = window.mukhychBrain?.state;
    const c = window.mukhychCharacter?.state;
    if (!b || !c) return false;

    if (b.relationship !== 'friendly') return false;

    const famous = c.famousNames || [];
    if (famous.length === 0 || Math.random() > 0.15) return false;

    const idol = famous[Math.floor(Math.random() * famous.length)];
    this.say(`Ну конечно, куда мне до ${idol}... Про него-то ты вон сколько пишешь.`, 5500);
    return true;
  }

  // Задел под сюжетную сцену пробуждения с твоей переделанной аудиозаписью
  playWakeUpSingingScene() {
    this.say('*тихо мурлычет себе под нос знакомую мелодию...*', 5000);
  }

  startStoryLoop() {
    setInterval(() => {
      if (Date.now() - this.lastSpeechTime < 45 * 1000) return;
      if (!this.tryAskAboutNeyaza()) {
        this.tryJokinglyJealousOfFamous();
      }
    }, 15 * 1000);
  }
}

window.mukhychStory = new MukhychStory();
