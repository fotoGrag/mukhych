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
    minScale: 0.88,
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

  // Две горизонтальные оси на поверхности дивана: передняя (у края) и глубокая (ближе к спинке)
  getSofaSeatTarget() {
    const pos = this.getSofaDynamicConfig();
    const seatVisualCenterX = pos.centerX - 4;
    const targetScreenX = seatVisualCenterX + (Math.random() * 28 - 14);

    // Выбираем либо переднюю дорожку (y = pos.centerY), либо глубокую к спинке (y = pos.centerY - 5)
    const isDeepLane = Math.random() < 0.5;
    const targetY = isDeepLane ? (pos.centerY - 5) : pos.centerY;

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
      return lift;
    }
    return 0;
  },

  // Флаг на будущее: запрыгивание на диван с разбега при переходе с переднего плана (пока выключено)
  enableSofaJumpMechanics: false,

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

    // 3. Если уже на диване — либо слезает на пол (задом или передом), либо гуляет по двум осям подушек
    if (world.mukhych.onSurface) {
      if (Math.random() < 0.45) {
        const sb = this.getSofaBounds();
        const descendWay = Math.random() < 0.5 ? 'back' : 'front';

        world.mukhych.onSurface = false;
        world.mukhych.descendingSurface = true;
        world.mukhych.descendingMode = descendWay;
        world.mukhych.sofaCooldownUntil = Date.now() + 3 * 60 * 1000;
        // Запрещаем сразу телепортироваться/срываться в переднюю зону 8 секунд после спуска
        world.mukhych.zoneSwitchCooldownUntil = Date.now() + 8000;

        world.changeDirection(descendWay);

        return {
          x: Math.max(20, Math.min(80, sb.centerX + (Math.random() * 24 - 12))),
          y: Math.min(88, sb.maxY + 8)
        };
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
    wallStickers: [],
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
    this.initStickerStyleDemoPanel();
    this.stickPhotosImmediatelyForTest(world);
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

    // 4. Наклеивание фото из Obsidian на стену
    if (Math.random() < 0.25 && window.mukhychMemory) {
      const images = await window.mukhychMemory.getAllImages();
      if (images.length > 0 && this.state.wallStickers.length < 8) {
        const randomImg = images[Math.floor(Math.random() * images.length)];
        if (!this.state.wallStickers.some(s => s.fileName === randomImg.fileName)) {
          this.state.wallStickers.push({
            fileName: randomImg.fileName,
            x: Math.floor(Math.random() * 60) + 20,
            y: Math.floor(Math.random() * 25) + 15,
            rot: Math.floor(Math.random() * 30) - 15
          });
          this.saveRoomState();
          this.renderRoomObjects();
          world.showSubtitle('*шуршит скотчем у стены*');
        }
      }
    }
  },

  // === ВРЕМЕННАЯ ДЕМО-ПАНЕЛЬ ДЛЯ НАСТРОЙКИ СТИЛЯ ФОТО НА СТЕНЕ ===
  debugInstantWallStickers: true,

  getStickerStyleConfig() {
    return JSON.parse(localStorage.getItem('mukhych_sticker_style_demo')) || {
      grayscale: 85,
      contrast: 135,
      brightness: 105,
      sepia: 25,
      opacity: 92,
      size: 64
    };
  },

  saveStickerStyleConfig(cfg) {
    localStorage.setItem('mukhych_sticker_style_demo', JSON.stringify(cfg));
  },

  generateWallStickerSpot() {
    const wallRoll = Math.random();
    if (wallRoll < 0.25) {
      return {
        wall: 'left',
        x: Math.floor(Math.random() * 10) + 7,
        y: Math.floor(Math.random() * 26) + 22,
        rot: Math.floor(Math.random() * 12) - 6
      };
    } else if (wallRoll < 0.50) {
      return {
        wall: 'right',
        x: Math.floor(Math.random() * 10) + 82,
        y: Math.floor(Math.random() * 26) + 22,
        rot: Math.floor(Math.random() * 12) - 6
      };
    } else {
      let x = Math.floor(Math.random() * 50) + 25;
      let y = Math.floor(Math.random() * 34) + 14;
      if (x < 39 && y < 36) {
        x = Math.floor(Math.random() * 34) + 41;
      }
      return {
        wall: 'center',
        x,
        y,
        rot: Math.floor(Math.random() * 24) - 12
      };
    }
  },

  async stickPhotosImmediatelyForTest(world) {
    if (!this.debugInstantWallStickers || !window.mukhychMemory) return;
    const images = await window.mukhychMemory.getAllImages();
    if (!images || images.length === 0) return;

    let added = false;
    for (const img of images) {
      if (this.state.wallStickers.length >= 6) break;
      if (!this.state.wallStickers.some(s => s.fileName === img.fileName)) {
        const spot = this.generateWallStickerSpot();
        this.state.wallStickers.push({
          fileName: img.fileName,
          ...spot
        });
        added = true;
      }
    }

    if (added) {
      this.saveRoomState();
      this.renderRoomObjects(true);
      if (world) world.showSubtitle('*тест: наклеил фото на стену*');
    }
  },
  initStickerStyleDemoPanel() {
    if (document.getElementById('stickerDemoToggleBtn')) return;

    const btn = document.createElement('button');
    btn.id = 'stickerDemoToggleBtn';
    btn.textContent = '[СТИЛЬ ФОТО]';
    btn.style.cssText = `
      position: fixed; top: 10px; left: 10px; z-index: 500;
      background: rgba(22, 21, 20, 0.85); color: #d79921;
      border: 1px solid #5c5449; padding: 6px 10px;
      font-family: inherit; font-size: 11px;
    `;
    document.body.appendChild(btn);

    const panel = document.createElement('div');
    panel.id = 'stickerDemoPanel';
    panel.style.cssText = `
      display: none; position: fixed; top: 42px; left: 10px; z-index: 500;
      width: 255px; max-height: 82vh; overflow-y: auto;
      background: rgba(22, 21, 20, 0.92);
      border: 1px solid #7a7165; padding: 10px; font-size: 11px; color: #e4dfd7;
    `;

    const cfg = this.getStickerStyleConfig();
    panel.innerHTML = `
      <div style="margin-bottom:6px; color:#d79921;"><b>ДЕМО-СТИЛЬ ФОТО НА СТЕНЕ</b></div>
      <div style="margin-bottom:8px;">
        <label style="display:inline-block; padding:4px 8px; border:1px solid #d79921; color:#d79921; cursor:pointer; font-size:10px;">
          + Выбрать тестовое фото с телефона
          <input type="file" id="demoDirectPhotoInput" accept="image/*" multiple style="display:none;">
        </label>
      </div>
      <label>Ч/Б (grayscale): <span id="val_grayscale">${cfg.grayscale}%</span></label>
      <input type="range" id="rng_grayscale" min="0" max="100" value="${cfg.grayscale}" style="width:100%;">
      <label>Контраст: <span id="val_contrast">${cfg.contrast}%</span></label>
      <input type="range" id="rng_contrast" min="70" max="220" value="${cfg.contrast}" style="width:100%;">
      <label>Яркость: <span id="val_brightness">${cfg.brightness}%</span></label>
      <input type="range" id="rng_brightness" min="60" max="150" value="${cfg.brightness}" style="width:100%;">
      <label>Бумага/оттенок (sepia): <span id="val_sepia">${cfg.sepia}%</span></label>
      <input type="range" id="rng_sepia" min="0" max="100" value="${cfg.sepia}" style="width:100%;">
      <label>Прозрачность: <span id="val_opacity">${cfg.opacity}%</span></label>
      <input type="range" id="rng_opacity" min="50" max="100" value="${cfg.opacity}" style="width:100%;">
      <label>Размер: <span id="val_size">${cfg.size}px</span></label>
      <input type="range" id="rng_size" min="35" max="120" value="${cfg.size}" style="width:100%;">
      <div style="margin-top:8px; display:flex; gap:6px; flex-wrap:wrap;">
        <button id="btnStickMoreNow" type="button" style="font-size:10px; padding:4px 6px;">Перемешать по стенам</button>
        <button id="btnResetStickers" type="button" style="font-size:10px; padding:4px 6px;">Снять все</button>
      </div>
      <div id="stickerPresetReadout" style="margin-top:8px; padding:5px; background:#11100f; border:1px dashed #5c5449; font-size:10px; word-break:break-all; user-select:text; -webkit-user-select:text;"></div>
    `;
    document.body.appendChild(panel);

    btn.addEventListener('click', () => {
      panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
      this.stickPhotosImmediatelyForTest(window.mukhychWorld);
    });

    document.getElementById('demoDirectPhotoInput')?.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length || !window.mukhychMemory) return;
      for (const f of files) {
        await window.mukhychMemory.saveImageFile(f.name, f);
      }
      this.cachedStickerUrls = null;
      await this.stickPhotosImmediatelyForTest(window.mukhychWorld);
    });

    const keys = ['grayscale', 'contrast', 'brightness', 'sepia', 'opacity', 'size'];
    const updateReadout = (c) => {
      const ro = document.getElementById('stickerPresetReadout');
      if (ro) {
        ro.textContent = `gs:${c.grayscale} ct:${c.contrast} br:${c.brightness} sp:${c.sepia} op:${c.opacity} sz:${c.size}`;
      }
    };
    updateReadout(cfg);

    keys.forEach(k => {
      const inp = document.getElementById(`rng_${k}`);
      if (!inp) return;
      inp.addEventListener('input', () => {
        const cur = this.getStickerStyleConfig();
        cur[k] = Number(inp.value);
        const lbl = document.getElementById(`val_${k}`);
        if (lbl) lbl.textContent = k === 'size' ? `${cur[k]}px` : `${cur[k]}%`;
        this.saveStickerStyleConfig(cur);
        updateReadout(cur);
        this.renderRoomObjects(true);
      });
    });

    document.getElementById('btnStickMoreNow')?.addEventListener('click', async () => {
      this.state.wallStickers = [];
      await this.stickPhotosImmediatelyForTest(window.mukhychWorld);
    });

    document.getElementById('btnResetStickers')?.addEventListener('click', () => {
      this.state.wallStickers = [];
      this.saveRoomState();
      this.renderRoomObjects(true);
    });
  },
  getStickerTransform(sticker) {
    const rot = sticker.rot || 0;
    if (sticker.wall === 'left') {
      return `perspective(260px) rotateY(36deg) skewY(-14deg) rotate(${rot}deg)`;
    }
    if (sticker.wall === 'right') {
      return `perspective(260px) rotateY(-36deg) skewY(14deg) rotate(${rot}deg)`;
    }
    return `rotate(${rot}deg)`;
  },

  async renderRoomObjects(forceRebuildStickers = false) {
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

    let stickersLayer = document.getElementById('bedroomWallStickersLayer');
    if (!stickersLayer) {
      stickersLayer = document.createElement('div');
      stickersLayer.id = 'bedroomWallStickersLayer';
      stickersLayer.style.cssText = 'position:absolute; top:0; left:-25%; width:150%; height:100%; pointer-events:none; z-index:4;';
      propsContainer.appendChild(stickersLayer);
    }

    const camAngle = window.mukhychWorld?.cameraAngle || 0;
    stickersLayer.style.display = isBack ? 'none' : 'block';
    stickersLayer.style.transform = `translateX(${-camAngle * 0.25}%)`;

    if (this.state.wallStickers.length > 0 && window.mukhychMemory) {
      if (!this.cachedStickerUrls || forceRebuildStickers) {
        const savedImages = await window.mukhychMemory.getAllImages();
        this.cachedStickerUrls = Object.fromEntries(savedImages.map(i => [i.fileName, i.url]));
      }

      const st = this.getStickerStyleConfig();
      const filterStr = `grayscale(${st.grayscale}%) contrast(${st.contrast}%) brightness(${st.brightness}%) sepia(${st.sepia}%)`;

      const renderedCount = stickersLayer.querySelectorAll('img').length;
      if (forceRebuildStickers || renderedCount !== this.state.wallStickers.length) {
        stickersLayer.innerHTML = '';
        this.state.wallStickers.forEach(sticker => {
          const url = this.cachedStickerUrls[sticker.fileName];
          if (!url) return;
          const imgEl = document.createElement('img');
          imgEl.src = url;
          imgEl.style.cssText = `
            position: absolute;
            left: ${sticker.x}%;
            top: ${sticker.y}%;
            width: ${st.size}px;
            height: auto;
            max-height: ${Math.round(st.size * 1.25)}px;
            object-fit: cover;
            border: 2px solid rgba(235, 232, 224, 0.85);
            box-shadow: 0 2px 5px rgba(0, 0, 0, 0.35);
            transform: ${this.getStickerTransform(sticker)};
            filter: ${filterStr};
            opacity: ${st.opacity / 100};
          `;
          stickersLayer.appendChild(imgEl);
        });
      } else {
        stickersLayer.querySelectorAll('img').forEach(imgEl => {
          imgEl.style.width = `${st.size}px`;
          imgEl.style.maxHeight = `${Math.round(st.size * 1.25)}px`;
          imgEl.style.filter = filterStr;
          imgEl.style.opacity = `${st.opacity / 100}`;
        });
      }
    } else if (stickersLayer.innerHTML !== '') {
      stickersLayer.innerHTML = '';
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
