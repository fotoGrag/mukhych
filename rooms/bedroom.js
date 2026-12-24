const BedroomLocation = {
  id: 'bedroom',
  name: 'Спальня',

  assets: {
    bg: 'assets/bedroom/BG/room_bg.png',
    back: 'assets/bedroom/BG/room_back.png'
  },

  perspective: {
    floorTopPercent: 33,
    floorBottomPercent: -45,
    minScale: 0.98,
    maxScale: 3.1
  },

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

  // Единый реестр всей мебели комнаты (сюда легко добавлять новую мебель)
  furnitureVisuals: {
    sofa: {
      side: 'back',
      sprite: 'assets/bedroom/base%20Furniture/sofa.png',
      x: 28,
      y: 32,
      width: '132vh',
      height: '66vh',

      // Жёсткое основание на полу (симметрично по контуру картинки дивана при любом сдвиге)
      solidOffset: {
        leftWidth: 46,
        rightWidth: 46,
        backDepth: 18,
        frontDepth: 24
      },

      // Свойства поверхности сверху (на подлокотники и подушки можно наступать, за края и в спинку — нет)
      surface: {
        widthInBodyLengths: 1.35, // Подходит по росту для лежания (>= 1.0)
        liftPercent: 24.5,
        lieLiftPercent: -13.0,      // Строго на подушках сиденья (спинка для лежания запрещена)
        walkOffset: {
          left: -24,
          right: 24,
          back: -4,
          front: 3
        }
      }
    }
  },

  // Интерактивные точки этой комнаты (для универсального подхода из story.js)
  interactables: {
    curtains: {
      zone: 'front',
      objectScreenX: 29.8,
      objectDepthY: 8,
      reachDist: 2.2,
      faceDir: 'back',
      facing: null,
      emotion: 'interactCurtains',
      holdMs: 1600
    },
    lightSwitch: {
      zone: 'back',
      objectScreenX: 84,
      objectDepthY: 16,
      reachDist: 2.2,
      faceDir: 'side',
      facing: -1,
      emotion: 'interactSwitch',
      holdMs: 1500
    }
  },

  getInteractable(id) {
    return this.interactables?.[id] || null;
  },

  screenXToWorldX(screenX, worldY) {
    const depthFactor = Math.max(0, Math.min(1.3, worldY / 100));
    const perspectiveScale = 0.55 + 0.45 * depthFactor;
    return 50 + (screenX - 50) / perspectiveScale;
  },

  getSofaDynamicConfig() {
    const cfg = this.furnitureVisuals.sofa;
    const off = window.mukhychWorld
      ? window.mukhychWorld.getFurnitureOffset('sofa', this)
      : { dx: 0, dy: 0, rot: 0 };
    return {
      centerX: cfg.x + off.dx,
      centerY: cfg.y + off.dy,
      rot: off.rot,
      extraLift: 0
    };
  },

  getFurnitureColliders(zone) {
    const result = [];
    const sofaItem = this.state.items.find(i => i.id === 'sofa');

    if (sofaItem && sofaItem.status === 'in_room' && this.furnitureVisuals.sofa.side === zone) {
      const cfg = this.furnitureVisuals.sofa;
      const dyn = this.getSofaDynamicConfig();
      const worldCenterX = this.screenXToWorldX(dyn.centerX, dyn.centerY);
      const frontEdgeY = dyn.centerY + cfg.solidOffset.frontDepth;
      const depth = dyn.centerY / 100;

      result.push({
        id: 'sofa',
        side: 'back',
        zIndex: Math.round(10 + depth * 50),
        solid: {
          centerX: worldCenterX,
          minX: worldCenterX - cfg.solidOffset.leftWidth,
          maxX: worldCenterX + cfg.solidOffset.rightWidth,
          minY: Math.max(0, dyn.centerY - cfg.solidOffset.backDepth),
          maxY: frontEdgeY
        },

        surface: {
          originX: worldCenterX,
          originY: dyn.centerY,
          rotationDeg: dyn.rot,
          widthInBodyLengths: cfg.surface.widthInBodyLengths ?? 0,
          liftPercent: cfg.surface.liftPercent + dyn.extraLift,
          customLift: (window.mukhychWorld?.mukhych?.state === 'lying')
            ? ((window.mukhychWorld?.mukhych?.lieSpot === 'backrest' ? 14.5 : (cfg.surface.lieLiftPercent ?? 9.5)) + dyn.extraLift)
            : (window.mukhychWorld?.mukhych?.state === 'sitting'
                ? ((window.mukhychWorld?.mukhych?.sitSpot === 'backrest' ? 24.0 : 15.5) + dyn.extraLift)
                : (cfg.surface.liftPercent + dyn.extraLift)),
          frontSitY: dyn.centerY,
          walkBounds: {
            minX: worldCenterX + cfg.surface.walkOffset.left,
            maxX: worldCenterX + cfg.surface.walkOffset.right,
            minY: dyn.centerY + cfg.surface.walkOffset.back,
            maxY: dyn.centerY + cfg.surface.walkOffset.front
          }
        }
      });
    }

    return result;
  },
  getSofaSeatTarget(spot = 'cushions') {
    const sofaCollider = this.getFurnitureColliders('back').find(c => c.id === 'sofa');
    if (!sofaCollider) return { x: 40, y: 32 };
    const wb = sofaCollider.surface.walkBounds;

    // Если лезет на левую высокую часть спинки — берём узкий ровный участок слева
    if (spot === 'backrest') {
      const leftPartMaxX = wb.minX + (wb.maxX - wb.minX) * 0.35;
      return {
        x: wb.minX + Math.random() * (leftPartMaxX - wb.minX),
        y: wb.minY // Ближе к спинке
      };
    }

    const isDeepLane = Math.random() < 0.5;
    return {
      x: wb.minX + Math.random() * (wb.maxX - wb.minX),
      y: isDeepLane ? wb.minY : wb.maxY
    };
  },

  enableSofaJumpMechanics: false,

  startSitDownSequence(world, preferredSpot = null) {
    if (!world || world.mukhych.zone !== 'back' || !world.mukhych.onSurface) return;
    if (world.mukhych.state === 'sitting' || world.mukhych.isSittingDown) return;

    const sofaCollider = this.getFurnitureColliders('back').find(c => c.id === 'sofa');
    if (!sofaCollider) return;

    const spot = preferredSpot || world.mukhych.sitSpot || (Math.random() < 0.20 ? 'backrest' : 'cushions');
    world.mukhych.sitSpot = spot;

    const wb = sofaCollider.surface.walkBounds;
    const targetY = (spot === 'backrest') ? wb.minY : sofaCollider.surface.frontSitY;
    let targetX = world.mukhych.x;

    if (spot === 'backrest') {
      const leftPartMaxX = wb.minX + (wb.maxX - wb.minX) * 0.35;
      if (targetX > leftPartMaxX) {
        targetX = wb.minX + Math.random() * (leftPartMaxX - wb.minX);
      }
    }

    if (Math.hypot(world.mukhych.x - targetX, world.mukhych.y - targetY) > 1.2) {
      world.mukhych.pendingSitAfterStep = true;
      world.mukhych.state = 'walking';
      world.mukhych.targetX = targetX;
      world.mukhych.targetY = targetY;
      return;
    }

    world.mukhych.pendingSitAfterStep = false;
    world.mukhych.isSittingDown = true;
    world.mukhych.state = 'sitting';
    world.mukhych.sitStyle = 'squat';
    world.mukhych.direction = 'front';
    world.mukhych.emotionHoldUntil = Date.now() + 1600;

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

      const now = Date.now();
      const canLongSit = now > (world.mukhych.longSitCooldownUntil || 0);
      if (canLongSit && Math.random() < 0.08) {
        // Долгая посиделка (3–6 мин) — не чаще чем раз в ~2 часа
        world.mukhych.sitUntil = now + (180 + Math.random() * 180) * 1000;
        world.mukhych.longSitCooldownUntil = now + 2 * 60 * 60 * 1000;
      } else {
        // Короткая база (10–25 сек), чтобы не зависал без дела
        world.mukhych.sitUntil = now + (10 + Math.random() * 15) * 1000;
      }

      world.renderSprite();
    }, 1500);
  },

  // Расчёт длительности лежания для спальни (база 25-65 сек, раз в 2 часа — 2.5-4.5 мин)
  getBedroomLieDurationMs(world) {
    const now = Date.now();
    const canLongLie = now > (world.mukhych.longLieCooldownUntil || 0);
    if (canLongLie && Math.random() < 0.08) {
      world.mukhych.longLieCooldownUntil = now + 2 * 60 * 60 * 1000;
      return (150 + Math.random() * 120) * 1000;
    }
    return (25 + Math.random() * 40) * 1000;
  },

  pickCustomWalkTarget(world) {
    const now = Date.now();
    const canLieNow = now > (world.mukhych.lieCooldownUntil || 0);
    const sofaCollider = this.getFurnitureColliders('back').find(c => c.id === 'sofa');

    if (!sofaCollider) {
      if (world.mukhych.surfaceId === 'sofa') {
        world.mukhych.onSurface = false;
        world.mukhych.surfaceId = null;
        world.mukhych.sitSpot = null;
      }
      world.mukhych.approachingSofa = false;
      world.mukhych.descendingMode = null;
      world.mukhych.plannedSofaJump = false;
    }

    // 1. Действия на поверхности широкой мебели (диван)
    if (sofaCollider && world.mukhych.zone === 'back' && world.mukhych.onSurface && world.mukhych.surfaceId === 'sofa') {
      if (world.mukhych.state === 'sitting') {
        if (now < (world.mukhych.sitUntil || 0)) {
          return null;
        }
        world.mukhych.state = 'idle';
        world.mukhych.sitSpot = null;
        world.mukhych.lieSpot = null;
        world.mukhych.reSitCooldownUntil = now + 25000;
        world.renderSprite();
      }

      // Может лечь на диван (строго на подушки, со сдвигом под направление ног, чтобы не свисали в воздух)
      if (canLieNow && world.canLieOnSurface(sofaCollider) && Math.random() < 0.14) {
        const wb = sofaCollider.surface.walkBounds;
        const facingDir = Math.random() < 0.5 ? 1 : -1;
        const safeX = facingDir === -1 ? (wb.minX + 5) : (wb.maxX - 6);

        world.mukhych.sitSpot = null;
        world.mukhych.lieSpot = 'cushions';
        world.mukhych.x = safeX;
        world.mukhych.y = wb.maxY;
        world.syncSurfaceLocalFromWorld(sofaCollider);
        world.mukhych.facing = facingDir;
        world.mukhych.lieCooldownUntil = now + 4 * 60 * 1000;
        world.startLying(this.getBedroomLieDurationMs(world));
        return null;
      }


      if (Math.random() < 0.65) {
        const sb = sofaCollider.solid;
        const descendWay = Math.random() < 0.5 ? 'back' : 'front';

        world.mukhych.onSurface = false;
        world.mukhych.surfaceId = null;
        world.mukhych.sitSpot = null;
        world.mukhych.descendingSurface = true;
        world.mukhych.descendingMode = descendWay;
        world.mukhych.sofaCooldownUntil = now + 3 * 60 * 1000;
        world.mukhych.zoneSwitchCooldownUntil = now + 8000;

        world.changeDirection(descendWay);

        return {
          x: Math.max(20, Math.min(80, sb.centerX + (Math.random() * 20 - 10))),
          y: Math.min(88, sb.maxY + world.footPadding.y + 5)
        };
      }

      if (now > (world.mukhych.reSitCooldownUntil || 0) && Math.random() < 0.40) {
        this.startSitDownSequence(world);
        return null;
      }

      world.mukhych.sitSpot = 'cushions';
      return this.getSofaSeatTarget('cushions');
    }

    // 2. Может лечь прямо на свободный пол в спальне (с проверкой, что он не обрежется нижним краем экрана)
    if (!world.mukhych.onSurface && canLieNow && Math.random() < 0.05) {
      const marginX = 14;
      const minFloorY = world.mukhych.zone === 'back' ? 22 : 16;

      // Считаем реальную экранную высоту спрайта в текущей точке, чтобы не торчала одна макушка снизу экрана
      const p = world.mukhych.zone === 'back' ? this.backPerspective : this.perspective;
      const depth = Math.max(0, Math.min(1.3, world.mukhych.y / 100));
      const approxScale = (p.minScale + depth * (p.maxScale - p.minScale)) * 1.28;
      const approxBottom = p.floorTopPercent - depth * (p.floorTopPercent - p.floorBottomPercent) - 16.5 * approxScale;
      const isVisibleInViewport = approxBottom >= -18;

      const safeOnFloor =
        isVisibleInViewport &&
        world.mukhych.y >= minFloorY &&
        world.mukhych.x >= 26 &&
        world.mukhych.x <= 74 &&
        !world.isFloorPointBlocked(world.mukhych.x - marginX, world.mukhych.y, world.mukhych.zone, true) &&
        !world.isFloorPointBlocked(world.mukhych.x + marginX, world.mukhych.y, world.mukhych.zone, true);

      if (safeOnFloor) {
        world.mukhych.facing = Math.random() < 0.5 ? 1 : -1;
        world.mukhych.lieCooldownUntil = now + 7 * 60 * 1000;
        world.startLying(this.getBedroomLieDurationMs(world));
        return null;
      }
    }

    // 3. Обычный заход на диван с пола (только в задней зоне)
    if (sofaCollider && world.mukhych.zone === 'back') {
      const canClimbSofa = now > (world.mukhych.sofaCooldownUntil || 0);
      if (canClimbSofa && Math.random() < 0.15) {
        const sb = sofaCollider.solid;
        world.mukhych.approachingSofa = true;
        world.mukhych.speedMultiplier = 0.65;
        return {
          x: Math.max(22, Math.min(68, sb.centerX + (Math.random() * 16 - 8))),
          y: Math.min(86, sb.maxY + world.footPadding.y + 1.5)
        };
      }
    }

    return null;
  },


  onReachTarget(world) {
    if (world.mukhych.pendingSitAfterStep) {
      world.mukhych.pendingSitAfterStep = false;
      this.startSitDownSequence(world);
      return;
    }

    if (world.mukhych.approachingSofa) {
      world.mukhych.approachingSofa = false;
      world.mukhych.switchingZone = false;
      world.mukhych.speedMultiplier = 1.0;
      world.mukhych.state = 'idle';
      world.changeDirection('back');

      world.showSubtitle('[ЗАГЛУШКА: Мухыч неспешно забирается на диван]');
      world.mukhych.emotionHoldUntil = Date.now() + 2100;

      setTimeout(() => {
        if (world.mukhych.zone !== 'back') return;
        const seatTarget = this.getSofaSeatTarget();
        world.mukhych.switchingZone = false;
        world.mukhych.descendingMode = null;
        world.mukhych.onSurface = true;
        world.mukhych.surfaceId = 'sofa';
        world.mukhych.x = seatTarget.x;
        world.mukhych.y = seatTarget.y;
        world.syncSurfaceLocalFromWorld();
        world.mukhych.state = 'idle';
        world.mukhych.emotionHoldUntil = 0;
        world.renderSprite();

        this.startSitDownSequence(world);
      }, 1800);
      return;
    }

    if (world.mukhych.jumpingToSofa) {
      world.mukhych.jumpingToSofa = false;
      world.mukhych.speedMultiplier = 1.0;
      const failed = Boolean(world.mukhych.willFailSofaJump);
      world.mukhych.willFailSofaJump = false;

      if (failed) {
        world.mukhych.state = 'idle';
        world.showSubtitle('[ЗАГЛУШКА: Мухыч не допрыгнул до дивана и упал]');
        world.mukhych.emotionHoldUntil = Date.now() + 2200;
      } else {
        world.showSubtitle('[ЗАГЛУШКА: Мухыч с разбега запрыгивает на диван]');
        world.mukhych.emotionHoldUntil = Date.now() + 1100;
        setTimeout(() => {
          if (world.mukhych.zone !== 'back') return;
          const seatTarget = this.getSofaSeatTarget();
          world.mukhych.onSurface = true;
          world.mukhych.surfaceId = 'sofa';
          world.mukhych.x = seatTarget.x;
          world.mukhych.y = seatTarget.y;
          world.mukhych.state = 'idle';
          world.renderSprite();
        }, 1100);
      }
      return;
    }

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
    curtainsClosed: false,
    lightOn: false,
    eveningHandledDate: null,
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

    if (window.mukhychTime) {
      const nat = window.mukhychTime.getNaturalLightStage();
      if (nat.stage === 3 && this.state.eveningHandledDate !== nat.dateStr && !this.state.curtainsClosed) {
        this.state.curtainsClosed = true;
        this.state.eveningHandledDate = nat.dateStr;
        this.saveRoomState();
      }
    }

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
    this.updateRoomLighting();
    if (window.mukhychStory && typeof window.mukhychStory.updateEveningRoutine === 'function') {
      window.mukhychStory.updateEveningRoutine(world, this);
    }
    const traits = brainState.personalityTraits || [];
    const budget = brainState.budget ?? 100;
    const collectorsActive = Boolean(brainState.collectorsAtDoor);

    const sofaCollider = this.getFurnitureColliders('back').find(c => c.id === 'sofa');
    const now = Date.now();

    if (!this.sofaKickSession) {
      this.sofaKickSession = { active: false, endTime: 0, cooldownUntil: 0, mode: 'angry' };
    }

    if (this.sofaKickSession.active && now >= this.sofaKickSession.endTime) {
      this.sofaKickSession.active = false;
      this.sofaKickSession.cooldownUntil = now + 25 * 60 * 1000;
    }

    const isAngry = brainState.mood === 'extremely_negative';
    const isDeepThinking = Boolean(brainState.isDeepThinking);

    if (
      sofaCollider &&
      world.mukhych.zone === 'back' &&
      !world.mukhych.onSurface &&
      (isAngry || isDeepThinking || this.sofaKickSession.active)
    ) {
      const sb = sofaCollider.solid;
      const distToSofaX = Math.max(0, sb.minX - world.mukhych.x, world.mukhych.x - sb.maxX);
      const distToSofaY = Math.max(0, sb.minY - world.mukhych.y, world.mukhych.y - sb.maxY);

      if (!this.sofaKickSession.active && now > this.sofaKickSession.cooldownUntil && Math.random() < 0.03) {
        const mode = isAngry ? 'angry' : 'sluggish';
        const durationMs = mode === 'angry'
          ? (45 + Math.random() * 75) * 1000
          : (90 + Math.random() * 150) * 1000;

        this.sofaKickSession = {
          active: true,
          endTime: now + durationMs,
          cooldownUntil: 0,
          mode
        };
      }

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
              const shiftChance = this.sofaKickSession.mode === 'angry' ? 0.5 : 0.15;
              if (Math.random() < shiftChance) {
                this.state.furnitureLayout = this.state.furnitureLayout === 'normal' ? 'shifted' : 'normal';
                this.saveRoomState();
                this.renderRoomObjects();
                world.resolveOverlaps();
                world.renderSprite();
              }
            }, 400);
          }
        } else {
          world.mukhych.state = 'walking';
          world.mukhych.targetX = Math.max(20, Math.min(80, sb.centerX + (Math.random() * 20 - 10)));
          world.mukhych.targetY = Math.min(88, sb.maxY + world.footPadding.y + 2);
        }
      }
    }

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
        world.resolveOverlaps();
      }
    }

    const ENABLE_PLAYER_BARRICADE = false;
    const playerInBedroom = !world.playerRoom || world.playerRoom === 'bedroom';

    if (ENABLE_PLAYER_BARRICADE && !playerInBedroom && this.state.furnitureLayout !== 'barricade') {
      const canBarricade = false;
      if (canBarricade && Math.random() < 0.02) {
        this.state.furnitureLayout = 'barricade';
        this.saveRoomState();
        this.renderRoomObjects();
        world.resolveOverlaps();
      }
    }
  },

  setCurtainsClosed(closed, world = window.mukhychWorld) {
    const targetClosed = Boolean(closed);
    if (this.state.curtainsClosed === targetClosed && !this.curtainsTransitionHalf) return;

    // Сначала ставим промежуточный кадр полузакрытых штор на 350 мс
    this.curtainsTransitionHalf = true;
    this.renderRoomObjects();

    setTimeout(() => {
      this.curtainsTransitionHalf = false;
      this.state.curtainsClosed = targetClosed;
      this.saveRoomState();
      this.updateRoomLighting();
      this.renderRoomObjects();
    }, 350);
  },

  setLightOn(isOn, world = window.mukhychWorld, byPlayer = false) {
    this.state.lightOn = Boolean(isOn);
    this.saveRoomState();
    this.updateRoomLighting();
    this.renderRoomObjects();
    if (world && !byPlayer) {
      world.showSubtitle(isOn ? '[ЗАГЛУШКА: Мухыч щёлкает выключатель — свет включён]' : '[ЗАГЛУШКА: Мухыч выключает свет]');
    }
  },

  updateRoomLighting() {
    const roomLayer = document.getElementById('gameViewport');
    if (!roomLayer || !window.mukhychTime) return;

    let overlay = document.getElementById('bedroomLightOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'bedroomLightOverlay';
      overlay.style.cssText = 'position:absolute; inset:0; pointer-events:none; z-index:95; transition: background 1.4s ease, box-shadow 1.4s ease;';
      roomLayer.appendChild(overlay);
    }

    const lightState = window.mukhychTime.getRoomLightingState(this.state.curtainsClosed, this.state.lightOn);

    if (lightState.mode === 'lamp') {
      overlay.style.background = 'radial-gradient(circle at 50% 18%, rgba(255, 232, 155, 0.14) 0%, rgba(255, 214, 110, 0.08) 55%, rgba(28, 22, 12, 0.22) 100%)';
      overlay.style.boxShadow = 'inset 0 0 95px rgba(25, 19, 8, 0.24)';
      return;
    }

    const stagePresets = [
      { center: 'rgba(8, 10, 20, 0.00)', edge: 'rgba(8, 10, 20, 0.00)', inset: 'none' },
      { center: 'rgba(8, 10, 20, 0.18)', edge: 'rgba(6, 8, 16, 0.36)', inset: 'inset 0 0 80px rgba(5, 7, 15, 0.30)' },
      { center: 'rgba(7, 9, 18, 0.38)', edge: 'rgba(5, 6, 14, 0.58)', inset: 'inset 0 0 110px rgba(4, 5, 12, 0.48)' },
      { center: 'rgba(6, 8, 16, 0.58)', edge: 'rgba(4, 5, 11, 0.78)', inset: 'inset 0 0 140px rgba(3, 4, 10, 0.65)' },
      { center: 'rgba(3, 4, 9, 0.86)', edge: 'rgba(2, 2, 5, 0.96)', inset: 'inset 0 0 180px rgba(1, 1, 3, 0.92)' },
      { center: 'rgba(2, 2, 6, 0.92)', edge: 'rgba(1, 1, 3, 0.98)', inset: 'inset 0 0 210px rgba(0, 0, 2, 0.96)' },
      { center: 'rgba(1, 1, 3, 0.96)', edge: 'rgba(0, 0, 1, 0.995)', inset: 'inset 0 0 240px rgba(0, 0, 1, 0.99)' }
    ];

    const st = stagePresets[lightState.effectiveStage] || stagePresets[0];
    overlay.style.background = `radial-gradient(circle at 50% 42%, ${st.center} 0%, ${st.edge} 100%)`;
    overlay.style.boxShadow = st.inset;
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

      sofaEl.style.cssText = [
        'position: absolute;',
        `left: ${dyn.centerX}%;`,
        `bottom: ${bottomPos}%;`,
        `width: ${cfg.width};`,
        `height: ${cfg.height};`,
        'transform: translateX(-50%);',
        'transition: left 0.35s cubic-bezier(0.2, 1.4, 0.4, 1), bottom 0.35s ease, transform 0.35s ease;',
        `z-index: ${Math.round(10 + depth * 50)};`,
        `display: ${sofaSideMatch ? 'flex' : 'none'};`,
        'align-items: flex-end;',
        'justify-content: center;'
      ].join(' ');

      if (window.mukhychWorld && window.mukhychWorld.checkAsset(cfg.sprite)) {
        if (!sofaEl.querySelector('img')) {
          sofaEl.innerHTML = `<img src="${cfg.sprite}" style="width:100%; height:100%; object-fit:contain;" alt="Диван">`;
        }
      } else if (!sofaEl.dataset.placeholderSet) {
        sofaEl.dataset.placeholderSet = '1';
        sofaEl.innerHTML = `<div style="width:100%; height:70%; border:2px dashed #5c5449; background:rgba(24,22,20,0.65); color:#a89984; display:flex; align-items:center; justify-content:center; font-size:12px;">[ДИВАН: ${this.state.furnitureLayout}]</div>`;
      }
    } else if (sofaEl) {
      sofaEl.remove();
    }
    const frontWallLayer = document.getElementById('roomWorldLayer') || propsContainer;
    let curtainsEl = document.getElementById('bedroomCurtainsObj');
    if (!curtainsEl) {
      curtainsEl = document.createElement('div');
      curtainsEl.id = 'bedroomCurtainsObj';
      frontWallLayer.appendChild(curtainsEl);
    }
    const curtainsSprite = this.curtainsTransitionHalf
      ? 'assets/bedroom/base%20Furniture/curtains_half.png'
      : (this.state.curtainsClosed
          ? 'assets/bedroom/base%20Furniture/curtains_closed.png'
          : 'assets/bedroom/base%20Furniture/curtains_open.png');

    const curtainsX = this.interactables?.curtains?.objectScreenX ?? 29.8;
    curtainsEl.style.cssText = `position:absolute; left:${curtainsX}%; top:2.0%; width:46vh; height:56vh; transform:translateX(-50%); display:${!isBack ? 'flex' : 'none'}; align-items:flex-start; justify-content:center; pointer-events:none; z-index:6;`;

    curtainsEl.innerHTML = (window.mukhychWorld && window.mukhychWorld.checkAsset(curtainsSprite))
      ? `<img src="${curtainsSprite}" style="width:100%; height:100%; object-fit:contain; object-position:top center;" alt="Шторы">`
      : '';

    let switchEl = document.getElementById('bedroomLightSwitchObj');
    if (!switchEl) {
      switchEl = document.createElement('div');
      switchEl.id = 'bedroomLightSwitchObj';
      switchEl.addEventListener('click', () => {
        const nextState = !this.state.lightOn;
        this.setLightOn(nextState, window.mukhychWorld, true);
        if (window.mukhychStory) {
          window.mukhychStory.onPlayerToggledSwitch(nextState);
        }
      });
      propsContainer.appendChild(switchEl);
    }
    const switchSprite = this.state.lightOn
      ? 'assets/bedroom/base%20Furniture/lighton.png'
      : 'assets/bedroom/base%20Furniture/lightoff.png';

    const switchX = this.interactables?.lightSwitch?.objectScreenX ?? 84;
    switchEl.style.cssText = `position:absolute; left:${switchX}%; top:44%; width:9vh; height:11vh; transform:translateX(-50%); pointer-events:auto; cursor:pointer; display:${isBack ? 'flex' : 'none'}; align-items:center; justify-content:center; z-index:4;`;
    if (window.mukhychWorld && window.mukhychWorld.checkAsset(switchSprite)) {
      switchEl.innerHTML = `<img src="${switchSprite}" style="width:100%; height:100%; object-fit:contain;" alt="Выключатель">`;
    } else {
      switchEl.innerHTML = `<div style="padding:4px 6px; border:1.5px dashed #26235c; background:rgba(240,238,232,0.85); color:#26235c; font-size:10px; text-align:center;">[СВЕТ: ${this.state.lightOn ? 'ВКЛ' : 'ВЫКЛ'}]</div>`;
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
