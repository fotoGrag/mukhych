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
  // Реакция на перекрытие прохода игроком (диапазон 1-3 попытки по отношению + учёт апатии)
  handleBlockedPath(world, side) {
    world.mukhych.pathBlockCount = (world.mukhych.pathBlockCount || 0) + 1;
    const attempts = world.mukhych.pathBlockCount;
    const b = window.mukhychBrain?.state;
    const rel = b?.relationship || 'friendly';
    const mood = b?.mood || 'neutral';

    // При первой попытке загадываем порог терпения от 1 до 3 в зависимости от отношения
    if (!world.mukhych.maxBlockAttempts) {
      const roll = Math.random();
      if (rel === 'enemy') {
        world.mukhych.maxBlockAttempts = roll < 0.75 ? 1 : (roll < 0.95 ? 2 : 3);
      } else if (rel === 'obsession') {
        world.mukhych.maxBlockAttempts = roll < 0.50 ? 1 : (roll < 0.85 ? 2 : 3);
      } else if (rel === 'friendly') {
        world.mukhych.maxBlockAttempts = roll < 0.15 ? 1 : (roll < 0.60 ? 2 : 3);
      } else {
        // in_love — самый терпеливый
        world.mukhych.maxBlockAttempts = roll < 0.05 ? 1 : (roll < 0.30 ? 2 : 3);
      }
    }

    const maxAttempts = world.mukhych.maxBlockAttempts;

    world.mukhych.state = 'idle';
    world.mukhych.direction = 'front';
    world.mukhych.emotionHoldUntil = Date.now() + 5200;

    // Обязательная цепочка поз: сначала наклон головы (tilt), потом подставляет руку (tiltHand)
    world.setEmotion('tilt', 2300);
    setTimeout(() => {
      if (world.mukhych.direction === 'front') {
        world.setEmotion('tiltHand', 2600);
      }
    }, 2200);

    // Достигнут предел терпения (от 1 до 3) -> сдвигает экран или отступает
    if (attempts >= maxAttempts) {
      // Влюблённый базово не трогает экран игрока — просто отступает на 2 минуты
      if (rel === 'in_love' && Math.random() < 0.85) {
        this.say('[ЗАГЛУШКА: Мухыч не решается тронуть экран и отступает]', 3500);
        setTimeout(() => {
          world.setEmotion(null, 0);
          world.mukhych.emotionHoldUntil = 0;
          world.mukhych.pathBlockCount = 0;
          world.mukhych.maxBlockAttempts = null;
          world.mukhych.switchingZone = false;
          world.mukhych.switchSide = null;
          world.mukhych.zoneSwitchCooldownUntil = Date.now() + 2 * 60 * 1000;
          world.pickNewWalkTarget();
        }, 4800);
        return;
      }

      world.cameraLocked = true;
      const isApathy = mood === 'apathy';

      if (isApathy) {
        this.say('[ЗАГЛУШКА: в апатии вяло и без сил отодвигает край экрана]', 4000);
      } else {
        const stubByRel = {
          enemy: '[ЗАГЛУШКА: Мухыч резко вырывает и отшвыривает экран в сторону]',
          friendly: '[ЗАГЛУШКА: Мухыч легонько пихает экран в сторону, чтобы пройти]',
          in_love: '[ЗАГЛУШКА: Мухыч минимально и бережно сдвигает край экрана]',
          obsession: '[ЗАГЛУШКА: Мухыч принудительно поворачивает экран]'
        };
        this.say(stubByRel[rel] || '[ЗАГЛУШКА: Мухыч сдвигает экран, чтобы пройти]', 4000);
      }

      // В апатии сил нет — даже враг не отшвыривает резко, а едва сдвигает на минимальный проход
      const transitionByRel = {
        enemy: 'transform 0.12s cubic-bezier(0.1, 0.9, 0.2, 1)',
        friendly: 'transform 0.55s cubic-bezier(0.34, 1.45, 0.64, 1)',
        in_love: 'transform 0.75s ease-out',
        obsession: 'transform 0.28s ease-in-out'
      };
      const angleByRel = {
        enemy: 96,
        obsession: 78,
        friendly: 62,
        in_love: 48
      };

      const finalTransition = isApathy ? 'transform 0.9s ease-out' : (transitionByRel[rel] || 'transform 0.45s ease');
      const absAngle = isApathy ? 48 : (angleByRel[rel] ?? 62);
      const neededAngle = side === 'left' ? absAngle : -absAngle;

      setTimeout(() => {
        const bgEl = document.getElementById('roomWorldLayer');
        world.cameraAngle = neededAngle;
        if (bgEl) {
          bgEl.style.transition = finalTransition;
          bgEl.style.transform = `translateX(${-world.cameraAngle * 0.25}%)`;
          setTimeout(() => { bgEl.style.transition = 'none'; }, 950);
        }
        if (typeof world.currentRoom?.renderRoomObjects === 'function') {
          world.currentRoom.renderRoomObjects();
        }
        world.renderSprite();
      }, 2600);

      setTimeout(() => {
        world.setEmotion(null, 0);
        world.mukhych.emotionHoldUntil = 0;
        world.mukhych.pathBlockCount = 0;
        world.mukhych.maxBlockAttempts = null;
        world.mukhych.state = 'walking';
        world.mukhych.switchingZone = true;
        world.mukhych.targetX = side === 'left' ? -14 : 114;
        world.mukhych.targetY = 128;

        setTimeout(() => { world.cameraLocked = false; }, 1500);
      }, 4800);
      return;
    }

    // Попытки до предела терпения: наклон головы -> рука, затем обход с другой стороны или пауза 2 мин
    this.say(`[ЗАГЛУШКА: проход перекрыт (${attempts}/${maxAttempts}) — наклон головы -> рука]`, 4200);
    setTimeout(() => {
      world.setEmotion(null, 0);
      world.mukhych.emotionHoldUntil = 0;

      if (Math.random() < 0.40) {
        world.mukhych.switchingZone = false;
        world.mukhych.switchSide = null;
        world.mukhych.pathBlockCount = 0;
        world.mukhych.maxBlockAttempts = null;
        world.mukhych.zoneSwitchCooldownUntil = Date.now() + 2 * 60 * 1000;
        world.pickNewWalkTarget();
      } else {
        const oppositeSide = side === 'left' ? 'right' : 'left';
        world.mukhych.switchSide = oppositeSide;
        world.mukhych.switchingZone = true;
        world.mukhych.state = 'walking';
        world.mukhych.targetX = oppositeSide === 'left' ? -14 : 114;
        world.mukhych.targetY = 128;
      }
    }, 4800);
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
