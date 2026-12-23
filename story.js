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

  // Вспомогательный выбор действия из словаря { действие: вес }
  pickWeightedAction(weightsMap) {
    const entries = Object.entries(weightsMap).filter(([_, w]) => w > 0);
    if (entries.length === 0) return 'push_normal';
    const total = entries.reduce((sum, [_, w]) => sum + w, 0);
    let r = Math.random() * total;
    for (const [action, weight] of entries) {
      r -= weight;
      if (r <= 0) return action;
    }
    return entries[entries.length - 1][0];
  }

  // === ГРУППА БАЗОВЫХ ДЕЙСТВИЙ: ПЕРЕКРЫТИЕ ПРОХОДА (веса + модификаторы) ===
  getBlockedPathWeights(context = 'on_arrive') {
    const b = window.mukhychBrain?.state;
    const rel = b?.relationship || 'friendly';
    const mood = b?.mood || 'neutral';
    // Задел под будущие черты характера (суммируются сюда же)
    const traits = b?.personalityTraits || [];

    // 1. БАЗОВЫЕ ВЕСА (работают сами по себе без всяких модификаторов)
    const weights = {
      rethink_route: context === 'on_move' ? 25 : 0, // перестроить маршрут на ходу (до 1–3 раз)
      approach_no_push: 20,  // дойти, постоять и отступить, не трогая экран
      push_gentle: 15,       // минимально и бережно сдвинуть край (~48°)
      push_normal: 35,       // обычное лёгкое отталкивание (~62°)
      push_forceful: 15,     // напористый поворот (~78°)
      push_violent: 10,      // резкий сильный бросок камеры (~96°)
      push_sluggish: 5       // вялый сдвиг без сил (~48°, медленно)
    };

    // 2. МОДИФИКАТОРЫ ОТ ОТНОШЕНИЯ К ИГРОКУ (сдвигают шансы, не делая их 100%)
    if (rel === 'enemy') {
      weights.approach_no_push = Math.max(2, weights.approach_no_push - 15);
      weights.push_gentle = 0;
      weights.push_normal += 5;
      weights.push_forceful += 25;
      weights.push_violent += 45;
    } else if (rel === 'obsession') {
      weights.approach_no_push = Math.max(5, weights.approach_no_push - 10);
      weights.push_gentle = 5;
      weights.push_forceful += 40;
      weights.push_violent += 15;
    } else if (rel === 'friendly') {
      weights.push_normal += 25;
      weights.push_gentle += 10;
      weights.push_violent = Math.max(2, weights.push_violent - 8);
    } else if (rel === 'in_love') {
      weights.approach_no_push += 45;
      weights.push_gentle += 40;
      weights.push_normal = 5;
      weights.push_forceful = 0;
      weights.push_violent = 0;
    }

    // 3. МОДИФИКАТОРЫ ОТ НАСТРОЕНИЯ (отдельный слой поверх отношений)
    if (mood === 'apathy') {
      // В апатии не способен на резкие толчки — только вялый сдвиг или отступление
      weights.push_gentle = 0;
      weights.push_normal = 0;
      weights.push_forceful = 0;
      weights.push_violent = 0;
      weights.push_sluggish += 65;
      weights.approach_no_push += 20;
    } else if (mood === 'extremely_negative') {
      weights.rethink_route = Math.max(0, weights.rethink_route - 20);
      weights.approach_no_push = 0;
      weights.push_gentle = 0;
      weights.push_forceful += 20;
      weights.push_violent += 50;
    }

    // 4. МОДИФИКАТОРЫ ОТ ЧЕРТ ХАРАКТЕРА (сюда легко дописывать новые черты без переделки кода)
    // Пример на будущее:
    // if (traits.includes('impulsive')) { weights.push_violent += 20; weights.rethink_route -= 10; }
    // if (traits.includes('shy')) { weights.approach_no_push += 25; weights.push_gentle += 15; }

    return weights;
  }

  // Вызывается из locations.js при резком перекрытии на ходу: решает, перестроить маршрут или идти до конца
  decideBlockedPathOnMove(world, side) {
    if (!world.mukhych.maxZoneRethinks) {
      world.mukhych.maxZoneRethinks = 1 + Math.floor(Math.random() * 3);
    }
    const used = world.mukhych.zoneRethinkCount || 0;
    if (used >= world.mukhych.maxZoneRethinks) {
      return 'proceed_to_exit'; // лимит 1–3 перестроения исчерпан — идёт до края
    }

    const weights = this.getBlockedPathWeights('on_move');
    const chosen = this.pickWeightedAction(weights);
    return chosen === 'rethink_route' ? 'rethink_route' : 'proceed_to_exit';
  }

  // Реакция, когда Мухыч дошёл до перекрытого края
  randMs(minSec, maxSec) {
    return Math.round((minSec + Math.random() * (maxSec - minSec)) * 1000);
  }

  pickHeadTiltSequence(world) {
    const roll = Math.random();
    let rawSteps = [];

    if (roll < 0.45) {
      rawSteps = [
        { emotion: 'tilt', ms: this.randMs(3.0, 6.0) }
      ];
    } else if (roll < 0.72) {
      rawSteps = [
        { emotion: 'tilt', ms: this.randMs(2.5, 4.5) },
        { emotion: 'tiltHand', ms: this.randMs(2.0, 4.0) }
      ];
    } else if (roll < 0.86) {
      rawSteps = [
        { emotion: 'tilt', ms: this.randMs(2.0, 3.5) },
        { emotion: 'tiltHand', ms: this.randMs(2.0, 4.0) },
        { emotion: 'tilt', ms: this.randMs(1.8, 3.0) }
      ];
    } else if (roll < 0.93) {
      rawSteps = [
        { emotion: 'idleHand', ms: this.randMs(2.0, 3.5), stub: true },
        { emotion: 'tilt', ms: this.randMs(1.5, 2.5) },
        { emotion: 'tiltHand', ms: this.randMs(2.0, 4.0) },
        { emotion: 'tilt', ms: this.randMs(1.8, 3.0) }
      ];
    } else {
      const keepHeadTurnedWithoutHand = Math.random() < 0.5;
      rawSteps = [
        { emotion: 'tilt', ms: this.randMs(2.0, 3.5) },
        { emotion: 'tiltHand', ms: this.randMs(2.0, 4.0) },
        { emotion: 'tiltHand', ms: this.randMs(2.0, 3.5), invertSide: true, stub: true },
        keepHeadTurnedWithoutHand
          ? { emotion: 'tilt', ms: this.randMs(2.0, 3.5), invertSide: true, stub: true }
          : { emotion: 'tiltHand', ms: this.randMs(2.0, 3.5) }
      ];
    }

    const availableEmotions = world.mukhychSprites?.emotions || {};
    return rawSteps.filter(step => Boolean(availableEmotions[step.emotion]));
  }

  playOptionalHeadTiltReaction(world, baseFastHoldMs = 850) {
    world.setEmotion(null, 0);
    world.mukhych.state = 'idle';
    world.mukhych.direction = 'front';
    world.renderSprite();

    const tiltChance = 0.22;
    if (Math.random() >= tiltChance) {
      world.mukhych.emotionHoldUntil = Date.now() + baseFastHoldMs;
      return baseFastHoldMs;
    }

    const steps = this.pickHeadTiltSequence(world);
    if (steps.length === 0) {
      world.mukhych.emotionHoldUntil = Date.now() + baseFastHoldMs;
      return baseFastHoldMs;
    }

    const initialStandMs = 350;
    const totalReactionMs = initialStandMs + steps.reduce((sum, s) => sum + s.ms, 0);
    world.mukhych.emotionHoldUntil = Date.now() + totalReactionMs;

    let elapsed = initialStandMs;
    steps.forEach((step) => {
      const startAt = elapsed;
      elapsed += step.ms;
      setTimeout(() => {
        if (world.mukhych.state !== 'idle' || world.mukhych.direction !== 'front') return;
        world.setEmotion(step.emotion, step.ms + 100, Boolean(step.invertSide));
      }, startAt);
    });

    setTimeout(() => {
      if (world.mukhych.state === 'idle' && world.mukhych.direction === 'front') {
        world.setEmotion(null, 0);
      }
    }, totalReactionMs - 100);

    return totalReactionMs;
  }

  handleBlockedPath(world, side) {
    world.mukhych.pathBlockCount = (world.mukhych.pathBlockCount || 0) + 1;
    const attempts = world.mukhych.pathBlockCount;

    if (!world.mukhych.maxBlockAttempts) {
      world.mukhych.maxBlockAttempts = 1 + Math.floor(Math.random() * 3);
    }

    const weights = this.getBlockedPathWeights('on_arrive');
    // Если попытки терпения уже накопились — снижаем шанс просто уйти без толчка (но не до 0)
    if (attempts >= world.mukhych.maxBlockAttempts) {
      weights.approach_no_push = Math.round(weights.approach_no_push * 0.25);
    }

    const action = this.pickWeightedAction(weights);
    const isPushAction = action.startsWith('push_');

    const baseHold = isPushAction ? 3400 : 850;
    const reactionDuration = this.playOptionalHeadTiltReaction(world, baseHold);
    const holdDuration = isPushAction ? Math.max(3400, reactionDuration) : reactionDuration;

    // 1. Ветка: дошёл, посмотрел, но НЕ стал отодвигать игрока и отступил
    if (action === 'approach_no_push') {
      const isInLove = window.mukhychBrain?.state?.relationship === 'in_love';
      const retreatCooldown = isInLove ? 45000 : 25000;
      this.say('[ЗАГЛУШКА: Мухыч дошёл до края, но не стал отодвигать экран и отступил]', 3500);

      setTimeout(() => {
        world.setEmotion(null, 0);
        world.mukhych.emotionHoldUntil = 0;
        world.mukhych.switchingZone = false;
        world.mukhych.switchSide = null;
        world.mukhych.zoneSwitchCooldownUntil = Date.now() + retreatCooldown;
        world.pickNewWalkTarget();
      }, holdDuration);
      return;
    }

    // 2. Ветка: отодвигает экран с силой и стилем выбранного базового действия
    const pushConfigs = {
      push_gentle: {
        angle: 48,
        transition: 'transform 0.75s ease-out',
        stub: '[ЗАГЛУШКА: Мухыч минимально и бережно сдвигает край экрана]'
      },
      push_normal: {
        angle: 62,
        transition: 'transform 0.55s cubic-bezier(0.34, 1.45, 0.64, 1)',
        stub: '[ЗАГЛУШКА: Мухыч легонько пихает экран в сторону, чтобы пройти]'
      },
      push_forceful: {
        angle: 78,
        transition: 'transform 0.28s ease-in-out',
        stub: '[ЗАГЛУШКА: Мухыч напористо поворачивает экран]'
      },
      push_violent: {
        angle: 96,
        transition: 'transform 0.12s cubic-bezier(0.1, 0.9, 0.2, 1)',
        stub: '[ЗАГЛУШКА: Мухыч резко вырывает и отшвыривает экран в сторону]'
      },
      push_sluggish: {
        angle: 48,
        transition: 'transform 0.95s ease-out',
        stub: '[ЗАГЛУШКА: вяло и без сил отодвигает край экрана]'
      }
    };

    const cfg = pushConfigs[action] || pushConfigs.push_normal;
    world.cameraLocked = true;
    this.say(cfg.stub, 4000);

    const neededAngle = side === 'left' ? cfg.angle : -cfg.angle;

    setTimeout(() => {
      const bgEl = document.getElementById('roomWorldLayer');
      world.cameraAngle = neededAngle;
      if (bgEl) {
        bgEl.style.transition = cfg.transition;
        bgEl.style.transform = `translateX(${-world.cameraAngle * 0.25}%)`;
        setTimeout(() => { bgEl.style.transition = 'none'; }, 1000);
      }
      world.renderSprite();
    }, 2200);

    setTimeout(() => {
      world.setEmotion(null, 0);
      world.mukhych.emotionHoldUntil = 0;
      world.mukhych.pathBlockCount = 0;
      world.mukhych.maxBlockAttempts = null;
      world.mukhych.zoneRethinkCount = 0;
      world.mukhych.maxZoneRethinks = null;
      world.mukhych.state = 'walking';
      world.mukhych.switchingZone = true;
      world.mukhych.targetX = side === 'left' ? -14 : 114;
      world.mukhych.targetY = 128;

      setTimeout(() => { world.cameraLocked = false; }, 1500);
    }, holdDuration);
  }

  // === ГРУППА ДЕЙСТВИЙ: СВЕТ И ШТОРКИ В СПАЛЬНЕ (утро, вечер и спонтанные действия по весам) ===

  onPlayerToggledSwitch(isOn) {
    if (this.waitingPlayerSwitch && isOn) {
      this.waitingPlayerSwitch = false;
      this.say('[ЗАГЛУШКА: игрок щёлкнул выключатель по просьбе дружбана]', 3000);
    }
    // Запоминаем, что игрок сам переключил свет, чтобы Мухыч не дёргал его обратно в ту же секунду
    this.lightingActionCooldownUntil = Date.now() + 90 * 1000;
  }

  // Суточный случайный сдвиг личного расписания Мухыча (может выключить свет чуть до рассвета или уже после)
  getDailyPersonalLightOffset(dateStr) {
    if (!this.personalLightOffset || this.personalLightOffsetDate !== dateStr) {
      this.personalLightOffsetDate = dateStr;
      // От -25 минут (до рассвета/заката) до +35 минут (после наступления света/темноты)
      this.personalLightOffset = Math.floor(Math.random() * 61) - 25;
    }
    return this.personalLightOffset;
  }

  // Таблица весов для света и штор (базовые шансы + модификаторы от времени суток, отношений, настроения и черт)
  getLightingActionWeights(world, bedroom, nat) {
    const b = window.mukhychBrain?.state;
    const rel = b?.relationship || 'friendly';
    const mood = b?.mood || 'neutral';
    const traits = b?.personalityTraits || [];

    const lightOn = Boolean(bedroom.state.lightOn);
    const curtainsClosed = Boolean(bedroom.state.curtainsClosed);
    const personalShift = this.getDailyPersonalLightOffset(nat.dateStr);

    // Определяем, пора ли по ощущениям Мухыча считать, что уже утро/светло или вечер/темно
    const feelsMorning = nat.nowMins >= (nat.dawnStart + personalShift) && nat.nowMins < (nat.duskStart - 30);
    const feelsEvening = nat.nowMins >= (nat.duskStart + personalShift) || nat.nowMins < (nat.dawnStart - 30);

    // 1. БАЗОВЫЕ ВЕСА (действия доступны всегда, если состояние отличается от целевого)
    const weights = {
      none: 85, // ничего не менять прямо сейчас
      turn_light_on: !lightOn ? 4 : 0,
      turn_light_off: lightOn ? 4 : 0,
      open_curtains: curtainsClosed ? 4 : 0,
      close_curtains: !curtainsClosed ? 4 : 0,
      ask_player_switch: (!lightOn && feelsEvening) ? 2 : 0
    };

    // 2. МОДИФИКАТОРЫ ОТ ВРЕМЕНИ СУТОК (утро / вечер)
    if (feelsMorning) {
      if (lightOn) weights.turn_light_off += 75;       // утром очень вероятно выключает свет
      if (curtainsClosed) weights.open_curtains += 65; // утром открывает шторки
      weights.turn_light_on = Math.max(0, weights.turn_light_on - 3);
      weights.close_curtains = Math.max(0, weights.close_curtains - 3);
    } else if (feelsEvening) {
      if (!lightOn) weights.turn_light_on += 70;       // когда темнеет — очень вероятно включает свет
      if (!curtainsClosed) weights.close_curtains += 65; // вечером закрывает шторки
      weights.turn_light_off = Math.max(0, weights.turn_light_off - 3);
      weights.open_curtains = Math.max(0, weights.open_curtains - 3);
    }

    // 3. МОДИФИКАТОРЫ ОТ ОТНОШЕНИЯ К ИГРОКУ
    if (rel === 'friendly' && feelsEvening && !lightOn) {
      weights.ask_player_switch += 45; // дружбан часто просит игрока щёлкнуть выключатель
    } else if (rel === 'enemy') {
      if (!curtainsClosed && feelsEvening) weights.close_curtains += 20;
    }

    // 4. МОДИФИКАТОРЫ ОТ НАСТРОЕНИЯ
    if (mood === 'apathy') {
      weights.none += 120; // в апатии реже встаёт ради света/штор
      weights.ask_player_switch = 0;
    }

    // 5. МОДИФИКАТОРЫ ОТ БУДУЩИХ ЧЕРТ ХАРАКТЕРА (сюда легко дописывать новые влияния)
    // Пример: if (traits.includes('night_owl')) { weights.open_curtains -= 30; weights.close_curtains += 20; }

    return weights;
  }

  // Вызывается из BedroomLocation.onTick — управляет светом и шторами без привязки только к вечеру
  updateEveningRoutine(world, bedroom) {
    if (!world || !bedroom || !window.mukhychTime) return;

    // Если уже идёт выполнение действия со светом или шторами — продолжаем шаг
    if (this.activeLightTask) {
      this.processLightingTask(world, bedroom);
      return;
    }

    const now = Date.now();
    if (now < (this.lightingActionCooldownUntil || 0)) return;
    if (world.mukhych.state === 'lying' || world.mukhych.state === 'sitting' || world.mukhych.isSittingDown) return;

    const nat = window.mukhychTime.getNaturalLightStage();
    const weights = this.getLightingActionWeights(world, bedroom, nat);
    const chosenAction = this.pickWeightedAction(weights);

    if (chosenAction === 'none') {
      this.lightingActionCooldownUntil = now + 12000;
      return;
    }

    this.activeLightTask = { action: chosenAction };
    this.processLightingTask(world, bedroom);
  }

  // Пошаговое выполнение выбранного действия (подойти -> заглушка спрайта / обычное стояние -> переключить)
  processLightingTask(world, bedroom) {
    const task = this.activeLightTask;
    if (!task) return;
    if (Date.now() < (world.mukhych.emotionHoldUntil || 0)) return;

    const act = task.action;

    // Просьба к игроку (без ходьбы)
    if (act === 'ask_player_switch') {
      this.waitingPlayerSwitch = true;
      this.say('[ЗАГЛУШКА: дружбан просит тебя включить свет на задней стене]', 5000);
      this.activeLightTask = null;
      this.lightingActionCooldownUntil = Date.now() + 3 * 60 * 1000;
      return;
    }

    // Действия со шторами (передний план, x: 31, y: 16)
    if (act === 'open_curtains' || act === 'close_curtains') {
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

      // Останавливается: если есть спрайт interactCurtains — ставит его, иначе обычное стояние (back)
      world.mukhych.state = 'idle';
      world.changeDirection('back');
      if (world.mukhychSprites?.emotions?.interactCurtains) {
        world.setEmotion('interactCurtains', 1600);
      }

      const shouldClose = act === 'close_curtains';
      bedroom.setCurtainsClosed(shouldClose, world);
      this.say(shouldClose ? '[ЗАГЛУШКА: Мухыч задергивает шторы]' : '[ЗАГЛУШКА: Мухыч открывает шторы]', 3000);

      world.mukhych.emotionHoldUntil = Date.now() + 1600;
      this.activeLightTask = null;
      this.lightingActionCooldownUntil = Date.now() + 60 * 1000;
      return;
    }

    // Действия с выключателем света (задний план, x: 74, y: 84)
    if (act === 'turn_light_on' || act === 'turn_light_off') {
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

      // Останавливается у выключателя: если появится спрайт interactSwitch — применит, иначе обычное стояние (side)
      world.mukhych.state = 'idle';
      world.changeDirection('side', 1);
      if (world.mukhychSprites?.emotions?.interactSwitch) {
        world.setEmotion('interactSwitch', 1500);
      }

      const shouldTurnOn = act === 'turn_light_on';
      bedroom.setLightOn(shouldTurnOn, world, false);

      world.mukhych.emotionHoldUntil = Date.now() + 1500;
      this.activeLightTask = null;
      this.lightingActionCooldownUntil = Date.now() + 60 * 1000;
    }
  }
}

window.mukhychStory = new MukhychStory();
