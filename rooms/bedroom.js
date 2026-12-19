const BedroomLocation = {
  id: 'bedroom',
  name: 'Спальня',

  assets: {
    bg: 'assets/bedroom/BG/room_bg.png',
    back: 'assets/bedroom/BG/room_back.png'
  },

  // Перспектива ПЕРЕДНЕГО фона
  perspective: {
    floorTopPercent: 33,
    floorBottomPercent: -45,
    minScale: 0.98,
    maxScale: 3.1
  },

  // Перспектива ЗАДНЕГО фона
  backPerspective: {
    floorTopPercent: 18,
    floorBottomPercent: -45,
    minScale: 1.32,
    maxScale: 3.1
  },

  walkBounds: {
    minX: 14,
    maxX: 86,
    minY: 0,
    maxY: 100
  },

  backWalkBounds: {
    minX: 25,
    maxX: 75,
    minY: 10,
    maxY: 90
  },

  furnitureVisuals: {
    sofa: {
      side: 'back',
      sprite: 'assets/bedroom/base%20Furniture/sofa.png',
      x: 28,
      y: 32,
      width: '132vh',
      height: '66vh'
    }
  },

  // Настройки поверхности дивана
  sofaSeatHeightPercent: 23.5, // Высота горизонтальной поверхности подушек от низа дивана
  canSitOnSofa: true,

  // Динамическая позиция дивана с учётом того, сдвинут он или нет
  getSofaDynamicConfig() {
    const cfg = this.furnitureVisuals.sofa;
    let shiftX = 0;
    let shiftY = 0;
    let rot = 0;
    if (this.state.furnitureLayout === 'shifted') {
      shiftX = 6;
      shiftY = 4;
      rot = -3;
    } else if (this.state.furnitureLayout === 'barricade') {
      shiftX = 28;
      shiftY = 12;
      rot = 8;
    }
    return {
      centerX: cfg.x + shiftX,
      centerY: cfg.y + shiftY,
      rot
    };
  },

  // Перевод визуальной X-координаты экрана в координату мира с учётом перспективы
  screenXToWorldX(screenX, worldY) {
    const depthFactor = Math.max(0, Math.min(1.3, worldY / 100));
    const perspectiveScale = 0.55 + 0.45 * depthFactor;
    return 50 + (screenX - 50) / perspectiveScale;
  },

  // Прямоугольник дивана на полу (куда нельзя наступать при обычной ходьбе)
  getSofaBounds() {
    const pos = this.getSofaDynamicConfig();
    const worldCenterX = this.screenXToWorldX(pos.centerX, pos.centerY);
    return {
      centerX: worldCenterX,
      minX: 0,                  // Закрываем весь левый край комнаты за диваном
      maxX: worldCenterX + 36,  // И правый край с небольшим запасом
      minY: 0,                  // От самой задней стенки
      maxY: pos.centerY + 18    // И передний край дивана с запасом
    };
  },

  // Проверка: попадает ли точка (x, y) на полу внутрь дивана
  isPointInsideSofa(x, y) {
    const sofaItem = this.state.items.find(i => i.id === 'sofa');
    if (!sofaItem || sofaItem.status !== 'in_room') return false;
    const b = this.getSofaBounds();
    return x >= b.minX && x <= b.maxX && y >= b.minY && y <= b.maxY;
  },

  // Две горизонтальные оси строго по центру мягких подушек дивана (далеко от правого подлокотника!)
  getSofaSeatTarget() {
    const pos = this.getSofaDynamicConfig();
    const seatVisualCenterX = pos.centerX - 8;
    const targetScreenX = seatVisualCenterX + (Math.random() * 22 - 11);

    // Выбираем либо переднюю дорожку (y = pos.centerY), либо глубокую к спинке (y = pos.centerY - 4)
    const isDeepLane = Math.random() < 0.5;
    const targetY = isDeepLane ? (pos.centerY - 4) : pos.centerY;

    return {
      x: this.screenXToWorldX(targetScreenX, targetY),
      y: targetY
    };
  },

  // Универсальные методы для движка locations.js:
  isPointBlocked(x, y, zone) {
    if (zone === 'back') {
      return this.isPointInsideSofa(x, y);
    }
    return false;
  },

  getSurfaceLift(world) {
    if (world.isLookingBack && world.mukhych.onSurface && this.sofaSeatHeightPercent) {
      let lift = this.sofaSeatHeightPercent;
      if (this.state?.furnitureLayout === 'shifted') {
        lift += 1.2;
      }
      if (world.mukhych.state === 'sitting') {
        lift -= 2.5;
      }
      return lift;
    }
    return 0;
  },

  // Флаг на будущее: запрыгивание на диван с разбега при переходе с переднего плана (пока выключено)
  enableSofaJumpMechanics: false,

  // Плавная посадка на диван: X не меняется, а по Y подходим к переднему краю подушек, чтобы ножки свешивались с края
  startSitDownSequence(world) {
    if (!world || world.mukhych.zone !== 'back' || !world.mukhych.onSurface) return;
    if (world.mukhych.state === 'sitting' || world.mukhych.isSittingDown) return;

    const pos = this.getSofaDynamicConfig();
    const frontEdgeY = pos.centerY; // Передний край сиденья дивана

    // Если он стоит глубже (у спинки) — сначала делает шаг вперёд по Y к переднему краю (X не трогаем!)
    if (Math.abs(world.mukhych.y - frontEdgeY) > 1.2) {
      world.mukhych.pendingSitAfterStep = true;
      world.mukhych.state = 'walking';
      world.mukhych.targetX = world.mukhych.x; // X остаётся строго тем же!
      world.mukhych.targetY = frontEdgeY;
      return;
    }

    world.mukhych.pendingSitAfterStep = false;
    world.mukhych.isSittingDown = true;
    world.mukhych.state = 'sitting';
    world.mukhych.sitStyle = 'squat';
    world.mukhych.direction = 'front';
    world.mukhych.emotionHoldUntil = Date.now() + 1600;

    // Заглушка под будущий спрайт приседания на корточки (assets/emotions/sit/squat.png)
    world.showSubtitle('[ЗАГЛУШКА: Мухыч присаживается на корточки]');
    world.renderSprite();

    setTimeout(() => {
      if (world.mukhych.zone !== 'back' || !world.mukhych.onSurface) {
        world.mukhych.isSittingDown = false;
        return;
      }
      world.mukhych.isSittingDown = false;
      world.mukhych.state = 'sitting';
      world.mukhych.sitStyle = 'cute';
      world.mukhych.direction = 'front';
      world.mukhych.emotionHoldUntil = 0;
      world.renderSprite();
    }, 1500);
  },


  pickCustomWalkTarget(world) {
    const sofaItem = this.state.items.find(i => i.id === 'sofa');
    if (!sofaItem || sofaItem.status !== 'in_room') {
      world.mukhych.onSurface = false;
      world.mukhych.approachingSofa = false;
      world.mukhych.descendingMode = null;
      world.mukhych.plannedSofaJump = false;
      return null;
    }

    // 1. Если он в ПЕРЕДНЕЙ зоне и только что решил перейти назад (switchingZone) —
    // закладываем решение о прыжке с разбега ДО перехода на задний фон (пока выключено)
    if (this.enableSofaJumpMechanics && world.mukhych.zone === 'front' && world.mukhych.switchingZone) {
      if (Math.random() < 0.25) {
        world.mukhych.plannedSofaJump = true;
        // С небольшим шансом (30%) он забудет прибавить скорость и потом споткнётся/упадёт
        world.mukhych.willFailSofaJump = Math.random() < 0.30;
        if (!world.mukhych.willFailSofaJump) {
          world.mukhych.speedMultiplier = 1.35; // Чуть прибавляет скорость для прыжка
        }
      }
      return null;
    }

    if (world.mukhych.zone !== 'back') return null;

    // 2. Если на заднем фоне уже запланирован прыжок на диван с разбега
    if (this.enableSofaJumpMechanics && world.mukhych.plannedSofaJump) {
      world.mukhych.plannedSofaJump = false;
      const sb = this.getSofaBounds();
      world.mukhych.jumpingToSofa = true;
      return {
        x: Math.max(22, Math.min(68, sb.centerX)),
        y: Math.min(86, sb.maxY + 2)
      };
    }

    // 3. Если уже на диване — либо слезает на пол, либо садится прямо на месте (через корточки), либо делает пару шагов по подушкам
    if (world.mukhych.onSurface) {
      if (Math.random() < 0.35) {
        const sb = this.getSofaBounds();
        const descendWay = Math.random() < 0.5 ? 'back' : 'front';

        world.mukhych.onSurface = false;
        world.mukhych.descendingSurface = true;
        world.mukhych.descendingMode = descendWay;
        world.mukhych.sofaCooldownUntil = Date.now() + 3 * 60 * 1000;
        world.mukhych.zoneSwitchCooldownUntil = Date.now() + 8000;

        world.changeDirection(descendWay);

        return {
          x: Math.max(20, Math.min(80, sb.centerX + (Math.random() * 24 - 12))),
          y: Math.min(88, sb.maxY + 8)
        };
      }
      if (Math.random() < 0.70) {
        this.startSitDownSequence(world);
        return null;
      }
      return this.getSofaSeatTarget();
    }

    // 4. Обычный заход на диван с пола: подходит вплотную и замедляется, чтобы спокойно залезть
    const canClimbSofa = Date.now() > (world.mukhych.sofaCooldownUntil || 0);
    if (this.canSitOnSofa && canClimbSofa && Math.random() < 0.15) {
      const sb = this.getSofaBounds();
      world.mukhych.approachingSofa = true;
      world.mukhych.speedMultiplier = 0.65; // Замедляется перед тем как залезть на диван
      return {
        x: Math.max(22, Math.min(68, sb.centerX + (Math.random() * 20 - 10))),
        y: Math.min(86, sb.maxY + 3)
      };
    }

    return null;
  },

  // Вызывается в locations.js, как только Мухыч дошёл до точки назначения
  onReachTarget(world) {
    // 0. Дошёл до переднего края подушки дивана -> теперь садится на корточки и садится
    if (world.mukhych.pendingSitAfterStep) {
      world.mukhych.pendingSitAfterStep = false;
      this.startSitDownSequence(world);
      return;
    }
    // А. Обычный заход на диван (замедленный, с чёткой паузой 1.8 сек под спрайт залезания)
    if (world.mukhych.approachingSofa) {
      world.mukhych.approachingSofa = false;
      world.mukhych.switchingZone = false;
      world.mukhych.speedMultiplier = 1.0; // Возвращаем нормальную скорость
      world.mukhych.state = 'idle';
      world.changeDirection('back');

      world.showSubtitle('[ЗАГЛУШКА: Мухыч неспешно забирается на диван]');
      // Ставим удержание с небольшим запасом (2100 мс > 1800 мс), чтобы startLoop не перехватил цель раньше времени
      world.mukhych.emotionHoldUntil = Date.now() + 2100;

      setTimeout(() => {
        if (world.mukhych.zone !== 'back') return;
        const seatTarget = this.getSofaSeatTarget();
        world.mukhych.switchingZone = false;
        world.mukhych.descendingMode = null;
        world.mukhych.onSurface = true;
        world.mukhych.x = seatTarget.x;
        world.mukhych.y = seatTarget.y;
        world.mukhych.state = 'idle';
        world.mukhych.emotionHoldUntil = 0;
        world.renderSprite();

        // Сразу после того как встал на подушку — присаживается на корточки и садится в той же точке
        this.startSitDownSequence(world);
      }, 1800);
      return;
    }

    // Б. Заготовка под прыжок с разбега (сработает только если включить enableSofaJumpMechanics = true)
    if (world.mukhych.jumpingToSofa) {
      world.mukhych.jumpingToSofa = false;
      world.mukhych.speedMultiplier = 1.0;
      const failed = Boolean(world.mukhych.willFailSofaJump);
      world.mukhych.willFailSofaJump = false;

      if (failed) {
        // Не прибавил скорость -> споткнулся и упал перед диваном
        world.mukhych.state = 'idle';
        world.showSubtitle('[ЗАГЛУШКА: Мухыч не допрыгнул до дивана и упал]');
        world.mukhych.emotionHoldUntil = Date.now() + 2200;
      } else {
        // Успешно запрыгнул с разбега
        world.showSubtitle('[ЗАГЛУШКА: Мухыч с разбега запрыгивает на диван]');
        world.mukhych.emotionHoldUntil = Date.now() + 1100;
        setTimeout(() => {
          if (world.mukhych.zone !== 'back') return;
          const seatTarget = this.getSofaSeatTarget();
          world.mukhych.onSurface = true;
          world.mukhych.x = seatTarget.x;
          world.mukhych.y = seatTarget.y;
          world.mukhych.state = 'idle';
          world.renderSprite();
        }, 1100);
      }
      return;
    }

    // В. Спустился с дивана на пол -> финальный кадр-заглушка слезания (задом или передом)
    if (world.mukhych.descendingMode) {
      const way = world.mukhych.descendingMode;
      world.mukhych.descendingMode = null;
      world.mukhych.state = 'idle';
      world.changeDirection(way);

      const stubLabel = way === 'back'
        ? '[ЗАГЛУШКА: Мухыч слезает с дивана задом]'
        : '[ЗАГЛУШКА: Мухыч слезает с дивана передом]';

      world.showSubtitle(stubLabel);
      world.mukhych.emotionHoldUntil = Date.now() + 1400;
      world.renderSprite();
    }
  },



  state: JSON.parse(localStorage.getItem('mukhych_bedroom_state')) || {
    furnitureLayout: 'normal',
    messLevel: 0,
    items: [
      { id: 'mattress', name: 'Матрас', group: 'furniture', value: 85, status: 'in_room' },
      { id: 'sofa', name: 'Диван', group: 'furniture', value: 100, status: 'in_room' },
      { id: 'camera', name: 'Камера', customName: null, group: 'hobby', value: 50, status: 'in_room' },
      { id: 'notebook', name: 'Блокнот', group: 'hobby', value: 10, status: 'in_room' },
      { id: 'pen', name: 'Ручка', group: 'hobby', value: 5, status: 'in_room' }
    ]
  },

  saveRoomState() {
    localStorage.setItem('mukhych_bedroom_state', JSON.stringify(this.state));
  },

  setCameraModel(modelName) {
    const cam = this.state.items.find(i => i.id === 'camera');
    if (cam && modelName) {
      cam.customName = modelName;
      this.saveRoomState();
    }
  },

  addItem(itemObj) {
    if (!this.state.items.some(i => i.id === itemObj.id)) {
      this.state.items.push({ status: 'in_room', ...itemObj });
      this.saveRoomState();
      this.renderRoomObjects();
    }
  },

  getItemDisplayName(item) {
    return item.customName ? `${item.name} (${item.customName})` : item.name;
  },

  onEnter(world, brainState) {
    const favCam = brainState?.traits?.favorite_camera?.lockedValue;
    if (favCam) this.setCameraModel(favCam);

    this.applyTraitsToRoom(brainState);
    this.renderRoomObjects();
  },

  applyTraitsToRoom(brainState) {
    if (!brainState) return;
    const traits = brainState.personalityTraits || [];

    if (traits.includes('lazy')) {
      this.state.messLevel = Math.min(3, this.state.messLevel + 1);
    } else if (traits.includes('neat_freak')) {
      this.state.messLevel = 0;
      const roomHobbies = this.state.items.filter(i => i.group === 'hobby' && i.status === 'in_room');
      if (roomHobbies.length > 0 && Math.random() < 0.35) {
        const item = roomHobbies[Math.floor(Math.random() * roomHobbies.length)];
        item.status = 'in_closet';
      }
    }

    this.saveRoomState();
  },
  async onTick(world, brainState) {
    if (!brainState) return;
    const traits = brainState.personalityTraits || [];
    const budget = brainState.budget ?? 100;
    const collectorsActive = Boolean(brainState.collectorsAtDoor);

       // 1. ВЗАИМОДЕЙСТВИЕ С ДИВАНОМ: Приступ пинков (до 2 мин в ярости или до 4 мин вяло/в задумчивости)
    const sofaItem = this.state.items.find(i => i.id === 'sofa');
    const now = Date.now();

    // Состояние активного приступа долбёжки по дивану
    if (!this.sofaKickSession) {
      this.sofaKickSession = { active: false, endTime: 0, cooldownUntil: 0, mode: 'angry' };
    }

    // Проверяем, не пора ли завершить текущий приступ
    if (this.sofaKickSession.active && now >= this.sofaKickSession.endTime) {
      this.sofaKickSession.active = false;
      this.sofaKickSession.cooldownUntil = now + 25 * 60 * 1000; // Долгая пауза 25 минут после приступа
    }

    // Заготовка триггеров: злой ИЛИ глубоко задумался (потом свяжем с мыслями/словами)
    const isAngry = brainState.mood === 'extremely_negative';
    const isDeepThinking = Boolean(brainState.isDeepThinking); // Заготовка на будущее

    if (
      sofaItem &&
      sofaItem.status === 'in_room' &&
      world.mukhych.zone === 'back' &&
      !world.mukhych.onSurface &&
      (isAngry || isDeepThinking || this.sofaKickSession.active)
    ) {
      const sb = this.getSofaBounds();
      const distToSofaX = Math.max(0, sb.minX - world.mukhych.x, world.mukhych.x - sb.maxX);
      const distToSofaY = Math.max(0, sb.minY - world.mukhych.y, world.mukhych.y - sb.maxY);

      // Если приступ ещё не начат — запускаем его с низким базовым шансом (3%) после кулдауна
      if (!this.sofaKickSession.active && now > this.sofaKickSession.cooldownUntil && Math.random() < 0.03) {
        const mode = isAngry ? 'angry' : 'sluggish';
        // В ярости — до 2 минут быстро; вяло/в мыслях — до 4 минут медленно
        const durationMs = mode === 'angry'
          ? (45 + Math.random() * 75) * 1000   // от 45 сек до 2 минут
          : (90 + Math.random() * 150) * 1000; // от 1.5 до 4 минут

        this.sofaKickSession = {
          active: true,
          endTime: now + durationMs,
          cooldownUntil: 0,
          mode
        };
      }

      // Если приступ активен — подходим вплотную и пинаем в нужном темпе
      if (this.sofaKickSession.active) {
        if (distToSofaX <= 15 && distToSofaY <= 15) {
          const kickInterval = this.sofaKickSession.mode === 'angry' ? 2500 : 7500;
          if (now > (this.lastSingleKickTime || 0)) {
            this.lastSingleKickTime = now + kickInterval;
            world.mukhych.state = 'idle';
            world.changeDirection('side', world.mukhych.x < sb.centerX ? -1 : 1);

            const stubText = this.sofaKickSession.mode === 'angry'
              ? '[ЗАГЛУШКА: Мухыч яростно долбит диван]'
              : '[ЗАГЛУШКА: Мухыч задумчиво и вяло пинает диван]';
            world.showSubtitle(stubText);

            setTimeout(() => {
              if (sofaItem.status !== 'in_room') return;
              // В ярости сдвигает диван чаще, вяло — редко
              const shiftChance = this.sofaKickSession.mode === 'angry' ? 0.5 : 0.15;
              if (Math.random() < shiftChance) {
                this.state.furnitureLayout = this.state.furnitureLayout === 'normal' ? 'shifted' : 'normal';
                this.saveRoomState();
                this.renderRoomObjects();

                const newBounds = this.getSofaBounds();
                if (this.isPointInsideSofa(world.mukhych.x, world.mukhych.y)) {
                  world.mukhych.y = newBounds.maxY + 6;
                  world.renderSprite();
                }
              }
            }, 400);
          }
        } else {
          // Идёт вплотную к краю дивана
          world.mukhych.state = 'walking';
          world.mukhych.targetX = Math.max(20, Math.min(80, sb.centerX + (Math.random() * 20 - 10)));
          world.mukhych.targetY = Math.min(88, sb.maxY + 5);
        }
      }
    }

    // 2. Экономика и судьба предметов
    const lastTrade = this.state.lastItemActionTime || 0;
    const tenMinutes = 10 * 60 * 1000;

    if (now - lastTrade > tenMinutes && Math.random() < 0.03) {
      const inRoom = this.state.items.filter(i => i.status === 'in_room');
      let changed = false;

      if (budget <= 15 || collectorsActive) {
        const heavyItems = inRoom.filter(i => i.group === 'furniture' && i.value >= 80);
        if (heavyItems.length > 0 && Math.random() < 0.4) {
          heavyItems[Math.floor(Math.random() * heavyItems.length)].status = 'sold';
          changed = true;
        }
      } else if (budget < 45) {
        const affordableToSell = inRoom.filter(i => i.group === 'hobby' && i.value <= 60);
        if (affordableToSell.length > 0) {
          affordableToSell[Math.floor(Math.random() * affordableToSell.length)].status = 'sold';
          changed = true;
        }
      } else if (Math.random() < 0.15) {
        const cheapItems = inRoom.filter(i => i.value <= 20);
        if (cheapItems.length > 0) {
          cheapItems[Math.floor(Math.random() * cheapItems.length)].status = 'sold';
          changed = true;
        }
      } else if (traits.includes('neat_freak') || Math.random() < 0.1) {
        const roomHobbies = inRoom.filter(i => i.group === 'hobby');
        if (roomHobbies.length > 0) {
          roomHobbies[Math.floor(Math.random() * roomHobbies.length)].status = 'in_closet';
          changed = true;
        }
      }

      if (changed) {
        this.state.lastItemActionTime = now;
        this.saveRoomState();
        this.renderRoomObjects();
      }
    }

    // 3. Баррикада спальни ОТ ИГРОКА (пока отключено)
    const ENABLE_PLAYER_BARRICADE = false;
    const playerInBedroom = !world.playerRoom || world.playerRoom === 'bedroom';

    if (ENABLE_PLAYER_BARRICADE && !playerInBedroom && this.state.furnitureLayout !== 'barricade') {
      const canBarricade = false;
      if (canBarricade && Math.random() < 0.02) {
        this.state.furnitureLayout = 'barricade';
        this.saveRoomState();
        this.renderRoomObjects();
      }
    }
},
  async renderRoomObjects() {
    const roomLayer = document.getElementById('gameViewport');
    if (!roomLayer) return;

    let propsContainer = document.getElementById('bedroomPropsLayer');
    if (!propsContainer) {
      propsContainer = document.createElement('div');
      propsContainer.id = 'bedroomPropsLayer';
      propsContainer.style.cssText = 'position:absolute; inset:0; pointer-events:none; z-index:5;';
      roomLayer.appendChild(propsContainer);
    }

    const isBack = Boolean(window.mukhychWorld?.isLookingBack);
    const sofaItem = this.state.items.find(i => i.id === 'sofa');
    const sofaSideMatch = (this.furnitureVisuals.sofa.side === 'back') === isBack;

    let sofaEl = document.getElementById('bedroomSofaObj');
    if (sofaItem && sofaItem.status === 'in_room') {
      const cfg = this.furnitureVisuals.sofa;
      const dyn = this.getSofaDynamicConfig();
      const depth = dyn.centerY / 100;
      const p = isBack ? this.backPerspective : this.perspective;
      const bottomPos = p.floorTopPercent - depth * (p.floorTopPercent - p.floorBottomPercent);

      if (!sofaEl) {
        sofaEl = document.createElement('div');
        sofaEl.id = 'bedroomSofaObj';
        propsContainer.appendChild(sofaEl);
      }

      sofaEl.style.cssText = `
        position: absolute;
        left: ${dyn.centerX}%;
        bottom: ${bottomPos}%;
        width: ${cfg.width};
        height: ${cfg.height};
        transform: translateX(-50%) rotate(${dyn.rot}deg);
        transition: left 0.35s cubic-bezier(0.2, 1.4, 0.4, 1), bottom 0.35s ease, transform 0.35s ease;
        z-index: ${Math.round(10 + depth * 50)};
        display: ${sofaSideMatch ? 'flex' : 'none'};
        align-items: flex-end;
        justify-content: center;
      `;

      if (window.mukhychWorld && window.mukhychWorld.checkAsset(cfg.sprite)) {
        if (!sofaEl.querySelector('img')) {
          sofaEl.innerHTML = `<img src="${cfg.sprite}" style="width:100%; height:100%; object-fit:contain;" alt="Диван">`;
        }
      } else if (!sofaEl.dataset.placeholderSet) {
        sofaEl.dataset.placeholderSet = '1';
        sofaEl.innerHTML = `
          <div style="width:100%; height:70%; border:2px dashed #5c5449; background:rgba(24,22,20,0.65); color:#a89984; display:flex; align-items:center; justify-content:center; font-size:12px;">
            [ДИВАН: ${this.state.furnitureLayout}]
          </div>
        `;
      }
    } else if (sofaEl) {
      sofaEl.remove();
    }

    const activeItemIds = this.state.items
      .filter(i => i.status === 'in_room')
      .map(i => i.id)
      .join(',');

    roomLayer.dataset.items = activeItemIds;
    roomLayer.dataset.furniture = this.state.furnitureLayout;
    roomLayer.dataset.mess = this.state.messLevel;
  }
};

if (window.mukhychWorld) {
  window.mukhychWorld.registerRoom(BedroomLocation);
}
