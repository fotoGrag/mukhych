// story.js — Сюжет, реплики Мухыча, реакции на действия игрока и вечерний сценарий

class MukhychStory {
  constructor() {
    this.lastSpeechTime = 0;
  }

  // Вывод любой сюжетной реплики в субтитры внизу экрана
  say(text, durationMs = 5500) {
    if (!text) return;
    if (text.startsWith('[ЗАГЛУШКА:')) {
      console.debug(text);
      return;
    }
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

  // Задел под сюжетную сцену пробуждения с аудиозаписью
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

    if (!world.mukhych.maxBlockAttempts) {
      const roll = Math.random();
      if (rel === 'enemy') {
        world.mukhych.maxBlockAttempts = roll < 0.75 ? 1 : (roll < 0.95 ? 2 : 3);
      } else if (rel === 'obsession') {
        world.mukhych.maxBlockAttempts = roll < 0.50 ? 1 : (roll < 0.85 ? 2 : 3);
      } else if (rel === 'friendly') {
        world.mukhych.maxBlockAttempts = roll < 0.15 ? 1 : (roll < 0.60 ? 2 : 3);
      } else {
        world.mukhych.maxBlockAttempts = roll < 0.05 ? 1 : (roll < 0.30 ? 2 : 3);
      }
    }

    const maxAttempts = world.mukhych.maxBlockAttempts;

    world.mukhych.state = 'idle';
    world.mukhych.direction = 'front';
    world.mukhych.emotionHoldUntil = Date.now() + 5200;

    world.setEmotion('tilt', 2300);
    setTimeout(() => {
      if (world.mukhych.direction === 'front') {
        world.setEmotion('tiltHand', 2600);
      }
    }, 2200);

    if (attempts >= maxAttempts) {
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
  // === ВЕЧЕРНИЙ СЦЕНАРИЙ: ШТОРКИ И ВЫКЛЮЧАТЕЛЬ ПО ОТНОШЕНИЮ К ИГРОКУ ===

  onPlayerToggledSwitch(isOn) {
    if (this.waitingPlayerSwitch && isOn) {
      this.waitingPlayerSwitch = false;
      this.say('[ЗАГЛУШКА: игрок щёлкнул выключатель по просьбе дружбана]', 3000);
    }
  }

  updateEveningRoutine(world, bedroom) {
    if (!world || !bedroom || !window.mukhychTime) return;
    const nat = window.mukhychTime.getNaturalLightStage();

    if (nat.stage !== 1 && nat.stage !== 2) return;
    if (bedroom.state.eveningHandledDate === nat.dateStr) return;

    if (!this.eveningTriggerStage || this.eveningTriggerDate !== nat.dateStr) {
      this.eveningTriggerDate = nat.dateStr;
      this.eveningTriggerStage = Math.random() < 0.5 ? 1 : 2;
    }

    if (nat.stage < this.eveningTriggerStage) return;

    if (!this.eveningTask) {
      const rel = window.mukhychBrain?.state?.relationship || 'friendly';
      let steps = [];
      if (rel === 'in_love' || rel === 'obsession') {
        steps = ['switch', 'curtains'];
      } else if (rel === 'enemy') {
        steps = ['curtains', 'switch'];
      } else {
        steps = ['ask_player_switch', 'curtains'];
      }

      this.eveningTask = {
        dateStr: nat.dateStr,
        rel,
        steps,
        stepIndex: 0
      };
    }

    this.processEveningTask(world, bedroom);
  }

  processEveningTask(world, bedroom) {
    const task = this.eveningTask;
    if (!task) return;

    if (Date.now() < (world.mukhych.emotionHoldUntil || 0)) return;

    const currentStep = task.steps[task.stepIndex];
    if (!currentStep) {
      bedroom.state.eveningHandledDate = task.dateStr;
      bedroom.saveRoomState();
      this.eveningTask = null;
      return;
    }

    if (currentStep === 'ask_player_switch') {
      this.waitingPlayerSwitch = true;
      this.say('[ЗАГЛУШКА: дружбан просит тебя включить свет на задней стене]', 5000);
      task.stepIndex++;
      return;
    }

    if (currentStep === 'curtains') {
      if (world.mukhych.zone !== 'front') {
        if (!world.mukhych.switchingZone) {
          const side = window.mukhychBrain ? window.mukhychBrain.pickApproachSide(world.mukhych.x) : 'left';
          world.mukhych.switchingZone = true;
          world.mukhych.switchSide = side;
          world.mukhych.state = 'walking';
          world.mukhych.targetX = side === 'left' ? -14 : 114;
          world.mukhych.targetY = 128;
        }
        return;
      }

      const distToWindow = Math.hypot(world.mukhych.x - 31, world.mukhych.y - 16);
      if (distToWindow > 8) {
        world.mukhych.state = 'walking';
        world.mukhych.targetX = 31;
        world.mukhych.targetY = 16;
        return;
      }

      world.mukhych.state = 'idle';
      world.changeDirection('back');
      bedroom.setCurtainsClosed(true, world);
      world.mukhych.emotionHoldUntil = Date.now() + 1800;
      task.stepIndex++;
      return;
    }

    if (currentStep === 'switch') {
      if (world.mukhych.zone !== 'back') {
        if (!world.mukhych.switchingZone) {
          const side = window.mukhychBrain ? window.mukhychBrain.pickApproachSide(world.mukhych.x) : 'right';
          world.mukhych.switchingZone = true;
          world.mukhych.switchSide = side;
          world.mukhych.state = 'walking';
          world.mukhych.targetX = side === 'left' ? -14 : 114;
          world.mukhych.targetY = 128;
        }
        return;
      }

      const distToSwitch = Math.hypot(world.mukhych.x - 74, world.mukhych.y - 84);
      if (distToSwitch > 8) {
        world.mukhych.state = 'walking';
        world.mukhych.targetX = 74;
        world.mukhych.targetY = 84;
        return;
      }

      world.mukhych.state = 'idle';
      world.changeDirection('side', 1);
      bedroom.setLightOn(true, world, false);
      world.mukhych.emotionHoldUntil = Date.now() + 1600;
      task.stepIndex++;
    }
  }
}

window.mukhychStory = new MukhychStory();
