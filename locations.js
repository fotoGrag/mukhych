class MukhychWorld {
  constructor() {
    this.rooms = {};
    this.currentRoom = null;
    this.cameraAngle = 0;
    this.isLookingBack = false;
    this.mukhychSprites = {
      idle: {
        front: ['assets/neutral/idle/idle_front.png'],
        side: ['assets/neutral/idle/idle_side.png'],
        back: ['assets/neutral/idle/idle_back.png']
      },
      emotions: {
        tilt: 'assets/emotions/idle%20front/idle_front_tilt.png',
        tiltHand: 'assets/emotions/idle%20front/idle_front_tilt_hand.png',
        interactSwitch: null,   // заглушка под будущий спрайт у выключателя
        interactCurtains: null  // заглушка под будущий спрайт у штор
      },
      walk: {
        side: [
          'assets/neutral/walk/walk_1.png',
          'assets/neutral/walk/walk_2.png',
          'assets/neutral/idle/idle_side.png',
          'assets/neutral/walk/walk_3.png',
          'assets/neutral/walk/walk_4.png',
          'assets/neutral/idle/idle_side.png'
        ],
        front: [
          'assets/neutral/walk/walk_front_1.png',
          'assets/neutral/walk/walk_front_2.png',
          'assets/neutral/idle/idle_front.png',
          'assets/neutral/walk/walk_front_3.png',
          'assets/neutral/walk/walk_front_4.png',
          'assets/neutral/idle/idle_front.png'
        ],
        back: [
          'assets/neutral/walk/walk_back_1.png',
          'assets/neutral/walk/walk_back_2.png',
          'assets/neutral/idle/idle_back.png',
          'assets/neutral/walk/walk_back_3.png',
          'assets/neutral/walk/walk_back_4.png',
          'assets/neutral/idle/idle_back.png'
        ]
      },
      sitting: {
        squat: ['assets/neutral/sit/squat.png'],
        cute: ['assets/emotions/sit/sit_cute_1.png']
      },
      lying: {
        stomachIdle: 'assets/emotions/lie/lie_stomach_idle.png',
        stomachLeg1: 'assets/emotions/lie/lie_stomach_leg_1.png',
        stomachLeg2: 'assets/emotions/lie/lie_stomach_leg_2.png'
      }
    };

    // Запас под вынос ступни при шаге, чтобы нога не залезала на текстуру мебели
    this.footPadding = {
      x: 4.5,
      y: 3.5
    };
    // Точная компенсация по каждому кадру шага
    this.walkStrideFix = {
      frontLow: 0,
      frontHigh: 0,
      backSwing: -12.5,      // оставляем идеальную высоту ног на красной линии
      backIdleScaleY: 0.94   // чуть прижимаем макушку стоячего кадра (0.96 = -4% высоты), чтобы не подскакивала
    };

    this.mukhych = {
      x: 50,
      y: 65,
      targetX: 50,
      targetY: 65,
      facing: 1,
      direction: 'front',
      state: 'idle',
      animFrame: 0,
      onSurface: false,
      surfaceId: null,
      surfaceLocalX: 0,
      surfaceLocalY: 0,
      lieFrame: 'stomachIdle',
      liePace: 0.25,
      lieNextSwitchAt: 0,
      lieLastLeg: 'stomachLeg2',
      lieUntil: 0
    };

    this.loadedAssets = {};
    this.imageCache = {};
    setTimeout(() => this.preloadAllSprites(), 2000);
    this.initControls();
    this.startLoop();
  }

  registerRoom(roomConfig) {
    this.rooms[roomConfig.id] = roomConfig;
    if (!this.currentRoom) {
      this.loadRoom(roomConfig.id);
    }
  }

  ensureBackBgLayer() {
    const mainBg = document.getElementById('roomWorldLayer');
    if (!mainBg) return null;
    let backBg = document.getElementById('roomBackWorldLayer');
    if (!backBg) {
      backBg = document.createElement('div');
      backBg.id = 'roomBackWorldLayer';
      backBg.style.cssText = 'position:absolute; inset:0; width:100%; height:100%; background-size:cover; background-position:center; display:none; z-index:1;';
      mainBg.parentElement.insertBefore(backBg, mainBg.nextSibling);
    }
    return backBg;
  }

  loadRoom(roomId) {
    const room = this.rooms[roomId];
    if (!room) {
      console.error(`Комната ${roomId} не найдена!`);
      return;
    }

    this.currentRoom = room;
    this.cameraAngle = 0;
    this.isLookingBack = false;

    const bgEl = document.getElementById('roomWorldLayer');
    const backEl = document.getElementById('behindBackLayer');
    const backBg = this.ensureBackBgLayer();

    if (backEl) backEl.style.display = 'none';
    if (backBg) {
      backBg.style.display = 'none';
      if (room.assets.back && this.checkAsset(room.assets.back)) {
        backBg.style.backgroundImage = `url('${room.assets.back}')`;
      }
    }
    if (bgEl) {
      bgEl.style.display = 'block';
      bgEl.style.width = '150%';
      bgEl.style.left = '-25%';
      bgEl.style.transform = 'translateX(0%)';
      bgEl.style.transition = 'none';
      if (this.checkAsset(room.assets.bg)) {
        bgEl.style.backgroundImage = `url('${room.assets.bg}')`;
        bgEl.classList.remove('placeholder-room');
      }
    }

    if (typeof room.onEnter === 'function') {
      room.onEnter(this, window.mukhychBrain?.state);
    }

    this.resolveOverlaps();
    this.renderSprite();
  }

  preloadAllSprites() {
    const allPaths = [
      ...Object.values(this.mukhychSprites.idle).flat(),
      ...Object.values(this.mukhychSprites.emotions),
      ...Object.values(this.mukhychSprites.walk).flat(),
      ...Object.values(this.mukhychSprites.sitting).flat(),
      ...Object.values(this.mukhychSprites.lying),
      'assets/bedroom/BG/room_bg.png',
      'assets/bedroom/BG/room_back.png',
      'assets/bedroom/base%20Furniture/sofa.png',
      'assets/bedroom/base%20Furniture/curtains_open.png',
      'assets/bedroom/base%20Furniture/curtains_half.png',
      'assets/bedroom/base%20Furniture/curtains_closed.png',
      'assets/bedroom/base%20Furniture/lighton.png',
      'assets/bedroom/base%20Furniture/lightoff.png'
    ];
    allPaths.forEach(path => this.checkAsset(path));
  }

  checkAsset(path) {
    if (!path) return false;
    if (this.loadedAssets[path] !== undefined) return this.loadedAssets[path];
    const img = new Image();
    this.imageCache[path] = img;
    img.onload = () => {
      this.loadedAssets[path] = true;
      const bgEl = document.getElementById('roomWorldLayer');
      const backBg = this.ensureBackBgLayer();
      if (this.currentRoom) {
        if (bgEl && this.currentRoom.assets.bg === path) {
          bgEl.style.backgroundImage = `url('${path}')`;
          bgEl.classList.remove('placeholder-room');
        }
        if (backBg && this.currentRoom.assets.back === path) {
          backBg.style.backgroundImage = `url('${path}')`;
        }
      }

      if (typeof this.currentRoom?.renderRoomObjects === 'function') {
        this.currentRoom.renderRoomObjects();
      }
      this.renderSprite();
    };
    img.onerror = () => { this.loadedAssets[path] = false; };
    img.src = path;
    this.loadedAssets[path] = false;
    return false;
  }

  initControls() {
    let touchStartX = 0;

    document.addEventListener('touchstart', (e) => {
      if (e.target.closest('#techPanel') || e.target.closest('button')) return;
      touchStartX = e.touches[0].clientX;
    }, { passive: true });

    document.addEventListener('touchend', (e) => {
      if (e.target.closest('#techPanel') || e.target.closest('button')) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) > 40) {
        this.turnCamera(dx > 0 ? -35 : 35);
      }
    }, { passive: true });

    document.addEventListener('keydown', (e) => {
      const techPanel = document.getElementById('techPanel');
      if (techPanel && techPanel.classList.contains('open')) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.key === 'ф' || e.key === 'Ф') {
        this.turnCamera(-35);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D' || e.key === 'в' || e.key === 'В') {
        this.turnCamera(35);
      }
    });
  }

  turnCamera(delta) {
    if (!this.currentRoom) return;
    if (this.cameraLocked) return;

    const bgEl = document.getElementById('roomWorldLayer');
    const backEl = document.getElementById('behindBackLayer');
    const backBg = this.ensureBackBgLayer();

    if (this.isLookingBack) {
      this.isLookingBack = false;
      this.cameraAngle = delta > 0 ? -70 : 70;
      if (backEl) backEl.style.display = 'none';
      if (backBg) backBg.style.display = 'none';
      if (bgEl) bgEl.style.display = 'block';
    } else {
      this.cameraAngle += delta;

      if (this.cameraAngle > 100 || this.cameraAngle < -100) {
        this.isLookingBack = true;
        if (backEl) backEl.style.display = 'none';
        if (bgEl) bgEl.style.display = 'none';
        if (backBg) backBg.style.display = 'block';

        if (typeof this.currentRoom.renderRoomObjects === 'function') {
          this.currentRoom.renderRoomObjects();
        }
        this.renderSprite();
        return;
      }
    }

    if (bgEl) {
      bgEl.style.transform = `translateX(${-this.cameraAngle * 0.25}%)`;
    }
    if (typeof this.currentRoom.renderRoomObjects === 'function') {
      this.currentRoom.renderRoomObjects();
    }
    this.renderSprite();
  }

  showSubtitle(text) {
    if (!text) return;
    if (text.startsWith('[ЗАГЛУШКА:')) {
      console.debug(text);
      return;
    }
    const sub = document.getElementById('gameSubtitle');
    if (sub) {
      sub.textContent = text;
      sub.style.opacity = '1';
      clearTimeout(this.subTimer);
      this.subTimer = setTimeout(() => { sub.style.opacity = '0'; }, 3500);
    }
  }

  // === УНИВЕРСАЛЬНАЯ СИСТЕМА КОЛЛИЗИЙ И ПОВЕРХНОСТЕЙ ВСЕЙ МЕБЕЛИ ===

  getActiveFurnitureColliders(zone) {
    if (!this.currentRoom || typeof this.currentRoom.getFurnitureColliders !== 'function') {
      return [];
    }
    return this.currentRoom.getFurnitureColliders(zone) || [];
  }

  isFloorPointBlocked(x, y, zone, usePadding = true) {
    const padX = usePadding ? this.footPadding.x : 0;
    const padY = usePadding ? this.footPadding.y : 0;
    const colliders = this.getActiveFurnitureColliders(zone);

    for (const item of colliders) {
      const b = item.solid;
      if (!b) continue;
      if (
        x >= (b.minX - padX) &&
        x <= (b.maxX + padX) &&
        y >= (b.minY - padY) &&
        y <= (b.maxY + padY)
      ) {
        return item;
      }
    }
    return null;
  }

  isStepBlocked(x1, y1, x2, y2, zone) {
    const steps = 4;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      const hit = this.isFloorPointBlocked(px, py, zone, true);
      if (hit) return hit;
    }
    return null;
  }
  // Проверка, подходит ли мебель по ширине для лежания (1.0 = полный рост; на будущее <= 0.5 для позы до таза)
  canLieOnSurface(surfObj) {
    if (!surfObj || !surfObj.surface) return false;
    const widthRatio = surfObj.surface.widthInBodyLengths ?? 0;
    return widthRatio >= 1.0;
  }

  // Режим ритма ног по текущему настроению
  getLyingMoodProfile() {
    const mood = window.mukhychBrain?.state?.mood || 'neutral';
    const score = window.mukhychCharacter?.state?.moodScore ?? 5;

    if (mood === 'apathy' || score < 4) {
      return {
        mode: 'low',
        startChance: 0.18,
        paceStep: 0.22,
        targetMin: 0.0,
        targetMax: 0.25,
        idleRange: [6.0, 11.0],
        legRange: [3.5, 6.0],
        maxDurationMs: null
      };
    }

    if (score >= 9) {
      return {
        mode: 'peak',
        startChance: 0.85,
        paceStep: 0.45,
        targetMin: 0.65,
        targetMax: 1.0,
        idleRange: [0.9, 2.6],
        legRange: [0.9, 2.4],
        maxDurationMs: (18 + Math.random() * 14) * 1000
      };
    }

    return {
      mode: 'normal',
      startChance: 0.72,
      paceStep: 0.36,
      targetMin: 0.35,
      targetMax: 0.9,
      idleRange: [1.3, 5.2],
      legRange: [1.2, 3.6],
      maxDurationMs: null
    };
  }

  // Запуск позы лежания на животе
  startLying(durationMs) {
    const now = Date.now();
    const profile = this.getLyingMoodProfile();
    const finalDuration = profile.maxDurationMs
      ? Math.min(durationMs, profile.maxDurationMs)
      : durationMs;

    this.mukhych.state = 'lying';
    this.mukhych.lieFrame = 'stomachIdle';
    this.mukhych.liePace = profile.targetMin + Math.random() * (profile.targetMax - profile.targetMin) * 0.5;
    this.mukhych.lieLastLeg = Math.random() < 0.5 ? 'stomachLeg1' : 'stomachLeg2';
    this.mukhych.lieNextSwitchAt = now + Math.round((1200 + Math.random() * 2200));
    this.mukhych.lieUntil = now + finalDuration;
    this.renderSprite();
  }

  // Живой ритм ног с разгоном, торможением и привязкой к настроению
  updateLyingCycle() {
    if (this.mukhych.state !== 'lying') return;
    const now = Date.now();
    if (now < (this.mukhych.lieNextSwitchAt || 0)) return;

    const profile = this.getLyingMoodProfile();
    const targetPace = profile.targetMin + Math.random() * (profile.targetMax - profile.targetMin);
    const delta = Math.max(-profile.paceStep, Math.min(profile.paceStep, targetPace - this.mukhych.liePace));
    this.mukhych.liePace = Math.max(0, Math.min(1, this.mukhych.liePace + delta));
    const pace = this.mukhych.liePace;

    // С поднятой ноги всегда возвращаемся в промежуточный кадр stomachIdle
    if (this.mukhych.lieFrame !== 'stomachIdle') {
      this.mukhych.lieFrame = 'stomachIdle';
      const [minIdle, maxIdle] = profile.idleRange;
      const idleSec = minIdle + (1 - pace) * (maxIdle - minIdle);
      this.mukhych.lieNextSwitchAt = now + Math.round(idleSec * 1000);
      this.renderSprite();
      return;
    }

    // При апатии или настроении < 4 чаще остаётся лежать неподвижно на stomachIdle
    if (Math.random() > profile.startChance) {
      const [minIdle, maxIdle] = profile.idleRange;
      const waitSec = minIdle + (1 - pace) * (maxIdle - minIdle);
      this.mukhych.lieNextSwitchAt = now + Math.round(waitSec * 1000);
      return;
    }

    let nextLeg;
    if (profile.mode === 'low' && Math.random() < 0.65) {
      nextLeg = this.mukhych.lieLastLeg;
    } else {
      nextLeg = this.mukhych.lieLastLeg === 'stomachLeg1' ? 'stomachLeg2' : 'stomachLeg1';
    }
    this.mukhych.lieLastLeg = nextLeg;
    this.mukhych.lieFrame = nextLeg;

    const [minLeg, maxLeg] = profile.legRange;
    const legSec = minLeg + (1 - pace) * (maxLeg - minLeg);
    this.mukhych.lieNextSwitchAt = now + Math.round(legSec * 1000);
    this.renderSprite();
  }

  getCurrentSurfaceObject() {
    if (!this.mukhych.onSurface || !this.mukhych.surfaceId) return null;
    const colliders = this.getActiveFurnitureColliders(this.mukhych.zone);
    return colliders.find(c => c.id === this.mukhych.surfaceId) || null;
  }
  syncSurfaceLocalFromWorld(surfObj = null) {
    const obj = surfObj || this.getCurrentSurfaceObject();
    if (!obj || !obj.surface) return;
    const ox = obj.surface.originX ?? obj.solid?.centerX ?? this.mukhych.x;
    const oy = obj.surface.originY ?? obj.surface.frontSitY ?? this.mukhych.y;
    this.mukhych.surfaceLocalX = this.mukhych.x - ox;
    this.mukhych.surfaceLocalY = this.mukhych.y - oy;
  }

  applySurfaceLocalToWorld(surfObj = null) {
    const obj = surfObj || this.getCurrentSurfaceObject();
    if (!obj || !obj.surface) return;
    const ox = obj.surface.originX ?? obj.solid?.centerX ?? this.mukhych.x;
    const oy = obj.surface.originY ?? obj.surface.frontSitY ?? this.mukhych.y;
    const wb = obj.surface.walkBounds;
    const rawX = ox + (this.mukhych.surfaceLocalX || 0);
    const rawY = oy + (this.mukhych.surfaceLocalY || 0);
    this.mukhych.x = wb ? Math.max(wb.minX, Math.min(wb.maxX, rawX)) : rawX;
    this.mukhych.y = wb ? Math.max(wb.minY, Math.min(wb.maxY, rawY)) : rawY;
  }
  getFurnitureOffset(id, room = this.currentRoom) {
    if (!room || !room.state) return { dx: 0, dy: 0, rot: 0 };
    if (!room.state.furnitureOffsets) {
      room.state.furnitureOffsets = {};
      if (room.state.furnitureLayout === 'shifted') {
        room.state.furnitureOffsets[id] = { dx: 6, dy: 4, rot: -3 };
      } else if (room.state.furnitureLayout === 'barricade') {
        room.state.furnitureOffsets[id] = { dx: 28, dy: 12, rot: 8 };
      }
    }
    return room.state.furnitureOffsets[id] || { dx: 0, dy: 0, rot: 0 };
  }

  moveFurnitureBy(id, deltaX = 0, deltaY = 0, deltaRot = 0, room = this.currentRoom) {
    if (!room || !room.state) return;
    const cur = this.getFurnitureOffset(id, room);
    room.state.furnitureOffsets[id] = {
      dx: Number((cur.dx + deltaX).toFixed(2)),
      dy: Number((cur.dy + deltaY).toFixed(2)),
      rot: Number((cur.rot + deltaRot).toFixed(2))
    };
    if (typeof room.saveRoomState === 'function') {
      room.saveRoomState();
    }
    if (room === this.currentRoom) {
      if (typeof room.renderRoomObjects === 'function') {
        room.renderRoomObjects();
      }
      this.resolveOverlaps();
      this.renderSprite();
    }
  }

  resetFurnitureOffsets(id = null, room = this.currentRoom) {
    if (!room || !room.state) return;
    if (!room.state.furnitureOffsets) room.state.furnitureOffsets = {};
    if (id) {
      room.state.furnitureOffsets[id] = { dx: 0, dy: 0, rot: 0 };
    } else {
      room.state.furnitureOffsets = {};
    }
    room.state.furnitureLayout = 'normal';
    if (typeof room.saveRoomState === 'function') {
      room.saveRoomState();
    }
    if (room === this.currentRoom) {
      if (typeof room.renderRoomObjects === 'function') {
        room.renderRoomObjects();
      }
      this.resolveOverlaps();
      this.renderSprite();
    }
  }

  resolveOverlaps() {
    if (!this.currentRoom) return;
    if (!this.mukhych.zone) this.mukhych.zone = 'front';

    if (this.mukhych.onSurface) {
      const surfObj = this.getCurrentSurfaceObject();
      if (!surfObj || !surfObj.surface) {
        this.mukhych.onSurface = false;
        this.mukhych.surfaceId = null;
      } else {
        this.applySurfaceLocalToWorld(surfObj);
        return;
      }
    }

    const hit = this.isFloorPointBlocked(this.mukhych.x, this.mukhych.y, this.mukhych.zone, true);
    if (hit && hit.solid) {
      const safeY = hit.solid.maxY + this.footPadding.y + 1.5;
      const bounds = this.mukhych.zone === 'back'
        ? (this.currentRoom.backWalkBounds || { minX: 20, maxX: 80, minY: 10, maxY: 90 })
        : (this.currentRoom.walkBounds || { minX: 14, maxX: 86, minY: 0, maxY: 100 });

      if (safeY <= bounds.maxY) {
        this.mukhych.y = safeY;
      } else {
        const leftExit = hit.solid.minX - this.footPadding.x - 1.5;
        const rightExit = hit.solid.maxX + this.footPadding.x + 1.5;
        this.mukhych.x = (rightExit <= bounds.maxX) ? rightExit : Math.max(bounds.minX, leftExit);
      }
    }
  }

  findFreeFloorPoint(zone) {
    const isBackZone = zone === 'back';
    const bounds = (isBackZone && this.currentRoom.backWalkBounds)
      ? this.currentRoom.backWalkBounds
      : (this.currentRoom.walkBounds || { minX: 18, maxX: 82, minY: 0, maxY: 100 });

    for (let attempt = 0; attempt < 30; attempt++) {
      const tx = Math.floor(Math.random() * (bounds.maxX - bounds.minX)) + bounds.minX;
      const ty = Math.floor(Math.random() * (bounds.maxY - bounds.minY)) + bounds.minY;
      if (!this.isFloorPointBlocked(tx, ty, zone, true)) {
        return { x: tx, y: ty };
      }
    }
    return {
      x: Math.round((bounds.minX + bounds.maxX) / 2),
      y: Math.max(bounds.minY, bounds.maxY - 6)
    };
  }
  pickNewWalkTarget() {
    if (!this.currentRoom) return;
    if (this.mukhych.state === 'hidden_behind' || this.mukhych.state === 'under_bed') return;

    if (!this.mukhych.zone) this.mukhych.zone = 'front';

    // 1. Специальные действия комнаты (залезть на мебель, слезть и т.д.)
    if (typeof this.currentRoom.pickCustomWalkTarget === 'function') {
      const customTarget = this.currentRoom.pickCustomWalkTarget(this);
      if (customTarget) {
        this.mukhych.state = 'walking';
        this.mukhych.targetX = customTarget.x;
        this.mukhych.targetY = customTarget.y;
        return;
      }
      if (this.mukhych.state === 'sitting' || this.mukhych.isSittingDown) return;
      if (this.mukhych.state === 'lying') return;

    }

    // 2. Если на поверхности мебели — ходим внутри её walkBounds
    if (this.mukhych.onSurface) {
      const surfObj = this.getCurrentSurfaceObject();
      if (surfObj && surfObj.surface && surfObj.surface.walkBounds) {
        const wb = surfObj.surface.walkBounds;
        this.mukhych.state = 'walking';
        this.mukhych.targetX = wb.minX + Math.random() * (wb.maxX - wb.minX);
        this.mukhych.targetY = wb.minY + Math.random() * (wb.maxY - wb.minY);
        return;
      } else {
        this.mukhych.onSurface = false;
        this.mukhych.surfaceId = null;
      }
    }

    // 3. Обычная пауза на полу
    if (Math.random() < 0.4) {
      this.mukhych.state = 'idle';
      return;
    }

    // 4. Переход между передним и задним планом
    const canSwitchZone = Date.now() > (this.mukhych.zoneSwitchCooldownUntil || 0);
    if (!this.mukhych.onSurface && canSwitchZone && Math.random() < 0.30) {
      let side = window.mukhychBrain
        ? window.mukhychBrain.pickApproachSide(this.mukhych.x)
        : (Math.random() < 0.5 ? 'left' : 'right');

      const otherSide = side === 'left' ? 'right' : 'left';

      // Если выбранный край закрыт или в 1 стрелочке от перекрытия, а другой полностью чист — берём чистый край
      if (
        (this.isZoneExitBlockedByCamera(side) || this.isZoneExitNearlyBlockedByCamera(side)) &&
        !this.isZoneExitBlockedByCamera(otherSide) &&
        !this.isZoneExitNearlyBlockedByCamera(otherSide) &&
        Math.random() < 0.75
      ) {
        side = otherSide;
      }

      this.mukhych.state = 'walking';
      this.mukhych.switchingZone = true;
      this.mukhych.pushingThroughExit = this.decidePushVsRethink(side, false);
      this.mukhych.switchSide = side;
      this.mukhych.targetX = side === 'left' ? -14 : 114;
      this.mukhych.targetY = 128;
      return;
    }

    // 5. Случайная свободная точка на полу (вне любой мебели)
    this.mukhych.switchingZone = false;

    const freePt = this.findFreeFloorPoint(this.mukhych.zone);
    this.mukhych.state = 'walking';
    this.mukhych.targetX = freePt.x;
    this.mukhych.targetY = freePt.y;
  }

  isFootOnFloor() {
    if (this.mukhych.state !== 'walking') return true;
    const frames = this.mukhychSprites.walk[this.mukhych.direction];
    if (!frames || frames.length === 0) return true;
    const currentPath = frames[this.mukhych.animFrame % frames.length] || '';
    return currentPath.includes('idle_');
  }

  changeDirection(targetDir, preferredFacing = null) {
    if (this.mukhych.isTurning) return;

    const currentDir = this.mukhych.direction;
    const currentFacing = this.mukhych.facing;
    const nextFacing = preferredFacing !== null ? preferredFacing : currentFacing;

    if (currentDir === targetDir && currentFacing === nextFacing) return;

    const footDown = this.isFootOnFloor();
    const mood = window.mukhychBrain?.state?.mood || 'neutral';
    const spinChanceByMood = {
      apathy: 0.1,
      extremely_negative: 0.85,
      neutral: 0.5,
      inspired: 0.75,
      euphoria: 0.9
    };

    const spinChance = spinChanceByMood[mood] ?? 0.5;
    const spinOnOneFoot = !footDown && Math.random() < spinChance;
    const useWalkMidFrame = !footDown && spinOnOneFoot;

    if (!footDown && !spinOnOneFoot) {
      this.mukhych.animFrame = 2;
    }

    const isAngry = mood === 'extremely_negative';
    const baseDelay = isAngry ? 110 : 220;
    const turnDelay = spinOnOneFoot ? Math.round(baseDelay * 0.45) : baseDelay;

    const isSideFlip = currentDir === 'side' && targetDir === 'side' && currentFacing !== nextFacing;

    if (isSideFlip) {
      this.mukhych.isTurning = true;
      this.mukhych.turnWithWalkSprite = useWalkMidFrame;

      const shoulder = window.mukhychBrain
        ? window.mukhychBrain.pickTurnShoulder(this.mukhych.x)
        : (Math.random() < 0.5 ? 'right' : 'left');

      const turningLeftToRight = currentFacing === 1 && nextFacing === -1;
      const midDir = (shoulder === 'right')
        ? (turningLeftToRight ? 'front' : 'back')
        : (turningLeftToRight ? 'back' : 'front');

      this.mukhych.direction = midDir;
      this.renderSprite();

      setTimeout(() => {
        this.mukhych.facing = nextFacing;
        this.mukhych.direction = 'side';
        this.mukhych.isTurning = false;
        this.mukhych.turnWithWalkSprite = false;
        this.renderSprite();
      }, turnDelay);
      return;
    }

    const isFullTurn = (currentDir === 'back' && targetDir === 'front') ||
                       (currentDir === 'front' && targetDir === 'back');

    if (preferredFacing !== null) {
      this.mukhych.facing = preferredFacing;
    }

    if (isFullTurn) {
      this.mukhych.isTurning = true;
      this.mukhych.turnWithWalkSprite = useWalkMidFrame;
      this.mukhych.direction = 'side';

      if (preferredFacing === null) {
        const shoulder = window.mukhychBrain
          ? window.mukhychBrain.pickTurnShoulder(this.mukhych.x)
          : (Math.random() < 0.5 ? 'right' : 'left');
        const isBackToFront = currentDir === 'back';
        this.mukhych.facing = (shoulder === 'right')
          ? (isBackToFront ? -1 : 1)
          : (isBackToFront ? 1 : -1);
      }
      this.renderSprite();

      setTimeout(() => {
        this.mukhych.direction = targetDir;
        this.mukhych.isTurning = false;
        this.mukhych.turnWithWalkSprite = false;
        this.renderSprite();
      }, turnDelay);
    } else {
      this.mukhych.direction = targetDir;
      this.renderSprite();
    }
  }

  setEmotion(emotionKey, minDurationMs = 5000, invertSide = false) {
    this.mukhych.activeEmotion = emotionKey;
    this.mukhych.emotionInvertSide = Boolean(invertSide);
    this.mukhych.emotionHoldUntil = emotionKey ? (Date.now() + minDurationMs) : 0;
    this.renderSprite();
  }

  isEmotionLocked() {
    return Date.now() < (this.mukhych.emotionHoldUntil || 0);
  }

  isZoneExitBlockedByCamera(side, angleOverride = null) {
    if (this.isLookingBack || this.mukhych.zone === 'back') return false;
    const angle = angleOverride !== null ? angleOverride : this.cameraAngle;
    const exitWorldX = side === 'left' ? -14 : 114;
    const exitDepth = 1.28;
    const perspectiveX = 50 + (exitWorldX - 50) * (0.55 + 0.45 * exitDepth);
    const screenX = perspectiveX - angle * 0.375;
    return (side === 'left' && screenX > -6) || (side === 'right' && screenX < 106);
  }

  isZoneExitNearlyBlockedByCamera(side) {
    if (this.isZoneExitBlockedByCamera(side)) return true;
    const oneStepLeft = this.isZoneExitBlockedByCamera(side, this.cameraAngle - 35);
    const oneStepRight = this.isZoneExitBlockedByCamera(side, this.cameraAngle + 35);
    return oneStepLeft || oneStepRight;
  }

  // Берёт решение из модульной таблицы весов в story.js (лимит 1–3 перестроения)
  decidePushVsRethink(side, isSuddenBlockOnMove = false) {
    if (window.mukhychStory?.decideBlockedPathOnMove) {
      return window.mukhychStory.decideBlockedPathOnMove(this, side) === 'proceed_to_exit';
    }
    return Math.random() < 0.75;
  }

  // Перевыбор маршрута (срабатывает редко и максимум 1–3 раза)
  rethinkBlockedZoneSwitch(side) {
    this.mukhych.zoneRethinkCount = (this.mukhych.zoneRethinkCount || 0) + 1;
    const otherSide = side === 'left' ? 'right' : 'left';
    const otherBlocked = this.isZoneExitBlockedByCamera(otherSide);

    if (!otherBlocked) {
      this.mukhych.switchSide = otherSide;
      this.mukhych.targetX = otherSide === 'left' ? -14 : 114;
      this.mukhych.targetY = 128;
      return;
    }

    this.mukhych.switchingZone = false;
    this.mukhych.switchSide = null;
    this.mukhych.zoneSwitchCooldownUntil = Date.now() + 4500;

    const freePt = this.findFreeFloorPoint(this.mukhych.zone);
    this.mukhych.state = 'walking';
    this.mukhych.targetX = freePt.x;
    this.mukhych.targetY = freePt.y;
  }

  startLoop() {
    let idleTick = 0;
    let stepDistanceAccum = 0;

    setInterval(() => {
      if (!this.currentRoom) return;
      if (!this.mukhych.zone) this.mukhych.zone = 'front';
      if (this.isEmotionLocked()) return;

      if (this.mukhych.state === 'lying') {
        this.updateLyingCycle();
      }

      const canActFromIdle = this.mukhych.state === 'idle' && Math.random() < 0.015;
      const canStandUpFromSit =
        this.mukhych.state === 'sitting' &&
        !this.mukhych.isSittingDown &&
        Date.now() >= (this.mukhych.sitUntil || 0);
      const canStandUpFromLie =
        this.mukhych.state === 'lying' &&
        Date.now() >= (this.mukhych.lieUntil || 0);

      if (canActFromIdle || canStandUpFromSit || canStandUpFromLie) {
        if (this.mukhych.state === 'lying') {
          this.mukhych.state = 'idle';
          this.renderSprite();
        }
        this.pickNewWalkTarget();
      }


      if (typeof this.currentRoom.onTick === 'function' && Math.random() < 0.003) {
        this.currentRoom.onTick(this, window.mukhychBrain?.state);
      }

      const mood = window.mukhychBrain?.state?.mood || 'neutral';
      let currentSpeed = 0.14;
      if (mood === 'extremely_negative') {
        currentSpeed = 1.25;
      } else if (mood === 'apathy') {
        currentSpeed = 0.045;
      } else if (mood === 'euphoria' || mood === 'inspired') {
        currentSpeed = 0.22;
      }
      currentSpeed *= (this.mukhych.speedMultiplier || 1);

      if (this.mukhych.state === 'walking') {
        const dx = this.mukhych.targetX - this.mukhych.x;
        const dy = this.mukhych.targetY - this.mukhych.y;
        const dist = Math.hypot(dx, dy);
        // Если Мухыч уже идёт на выход, а игрок резко повернул камеру и перекрыл проход:
        if (this.mukhych.switchingZone && dist >= 1.2) {
          const side = this.mukhych.switchSide || (this.mukhych.targetX < 50 ? 'left' : 'right');
          const isNowBlocked = this.isZoneExitBlockedByCamera(side);

          // Проверяем один раз в момент, когда проход внезапно закрыли прямо перед носом
          if (isNowBlocked && !this.mukhych.wasExitBlockedLastTick) {
            const willPush = this.decidePushVsRethink(side, true);
            this.mukhych.pushingThroughExit = willPush;
            if (!willPush) {
              this.mukhych.wasExitBlockedLastTick = false;
              this.rethinkBlockedZoneSwitch(side);
              this.renderSprite();
              return;
            }
          }
          this.mukhych.wasExitBlockedLastTick = isNowBlocked;
        } else {
          this.mukhych.wasExitBlockedLastTick = false;
        }


        if (dist < 1.2) {
          if (this.mukhych.switchingZone) {
            const side = this.mukhych.switchSide || (this.mukhych.x < 50 ? 'left' : 'right');
            if (this.isZoneExitBlockedByCamera(side) && window.mukhychStory) {
              window.mukhychStory.handleBlockedPath(this, side);
              this.renderSprite();
              return;
            }

            this.mukhych.switchingZone = false;
            this.mukhych.switchSide = null;
            this.mukhych.zoneRethinkCount = 0;
            this.mukhych.maxZoneRethinks = null;
            this.mukhych.onSurface = false;
            this.mukhych.surfaceId = null;
            this.mukhych.zone = this.mukhych.zone === 'front' ? 'back' : 'front';
            this.mukhych.x = side === 'left' ? 92 : 8;
            this.mukhych.y = 118;

            const freePt = this.findFreeFloorPoint(this.mukhych.zone);
            this.mukhych.targetX = freePt.x;
            this.mukhych.targetY = freePt.y;
          } else {
            this.mukhych.state = 'idle';
            this.mukhych.descendingSurface = false;
            stepDistanceAccum = 0;
            if (typeof this.currentRoom.onReachTarget === 'function') {
              this.currentRoom.onReachTarget(this);
            }
          }

          this.renderSprite();
        } else {
          const nextFacing = Math.abs(dx) > 0.2 ? (dx > 0 ? -1 : 1) : this.mukhych.facing;
          let nextDir = this.mukhych.direction;

          if (Math.abs(dx) >= Math.abs(dy) * 0.8) {
            nextDir = 'side';
          } else {
            nextDir = dy > 0 ? 'front' : 'back';
          }

          if (!this.mukhych.isTurning && !this.mukhych.descendingMode) {
            this.changeDirection(nextDir, nextFacing);
          }

          const stepX = (dx / dist) * currentSpeed;
          const stepY = (dy / dist) * (currentSpeed * 0.75);
          const nextX = this.mukhych.x + stepX;
          const nextY = this.mukhych.y + stepY;

          // 1. На поверхности мебели — удерживаем строго внутри её walkBounds
          if (this.mukhych.onSurface) {
            const surfObj = this.getCurrentSurfaceObject();
            if (surfObj && surfObj.surface) {
              const wb = surfObj.surface.walkBounds;
              this.mukhych.x = Math.max(wb.minX, Math.min(wb.maxX, nextX));
              this.mukhych.y = Math.max(wb.minY, Math.min(wb.maxY, nextY));
            } else {
              this.mukhych.onSurface = false;
              this.mukhych.surfaceId = null;
            }
          }
          // 2. На полу — проверяем столкновение с жёстким коллайдером мебели
          else if (!this.mukhych.descendingSurface && !this.mukhych.switchingZone) {
            const hit = this.isStepBlocked(this.mukhych.x, this.mukhych.y, nextX, nextY, this.mukhych.zone);
            if (hit) {
              const canSlideX = !this.isStepBlocked(this.mukhych.x, this.mukhych.y, nextX, this.mukhych.y, this.mukhych.zone);
              const canSlideY = !this.isStepBlocked(this.mukhych.x, this.mukhych.y, this.mukhych.x, nextY, this.mukhych.zone);

              if (canSlideX && Math.abs(stepX) > 0.01) {
                this.mukhych.x = nextX;
              } else if (canSlideY && Math.abs(stepY) > 0.01) {
                this.mukhych.y = nextY;
              } else {
                const freePt = this.findFreeFloorPoint(this.mukhych.zone);
                this.mukhych.targetX = freePt.x;
                this.mukhych.targetY = freePt.y;
                return;
              }
            } else {
              this.mukhych.x = nextX;
              this.mukhych.y = nextY;
            }
          }
          // 3. Специальный переход или спуск
          else {
            this.mukhych.x = nextX;
            this.mukhych.y = nextY;
          }

          const currentStepLength = this.mukhych.direction === 'back' ? 2.6 : 4.5;
          stepDistanceAccum += Math.hypot(stepX, stepY);
          if (stepDistanceAccum >= currentStepLength) {
            stepDistanceAccum -= currentStepLength;
            this.mukhych.animFrame++;
            this.renderSprite();
          }
        }
      } else {
        idleTick++;
        if (this.mukhych.state === 'idle' && !this.mukhych.isTurning && !this.isEmotionLocked() && Math.random() < 0.004) {
          const dirs = ['side', 'back'];
          const randomDir = dirs[Math.floor(Math.random() * dirs.length)];
          this.changeDirection(randomDir);
        }

        if (idleTick % 25 === 0) {
          this.mukhych.animFrame++;

          if (this.mukhych.direction === 'front') {
            const baseTiltChance = 0.0025;
            const baseHandChance = 0.45;
            const now = Date.now();

            if (this.mukhych.activeEmotion === 'tilt') {
              if (Math.random() < baseHandChance) {
                this.setEmotion('tiltHand', 5000);
              } else {
                this.setEmotion(null, 0);
                this.mukhych.tiltCooldownUntil = now + 18 * 60 * 1000;
              }
            } else if (this.mukhych.activeEmotion === 'tiltHand') {
              this.setEmotion(null, 0);
              this.mukhych.tiltCooldownUntil = now + 18 * 60 * 1000;
            } else {
              const canTilt = now > (this.mukhych.tiltCooldownUntil || 0);
              if (canTilt && Math.random() < baseTiltChance) {
                this.setEmotion('tilt', 5000);
              }
            }
          } else if (this.mukhych.activeEmotion) {
            this.setEmotion(null, 0);
          }

          this.renderSprite();
        }
      }
    }, 20);
  }

  renderSprite() {
    const spriteEl = document.getElementById('mukhychSprite');
    if (!spriteEl || !this.currentRoom) return;

    if (!this.mukhych.zone) this.mukhych.zone = 'front';
    // Страховка: если координаты сбились в NaN или улетели далеко за пределы комнаты — возвращаем на пол
    if (!Number.isFinite(this.mukhych.x) || !Number.isFinite(this.mukhych.y) || Math.abs(this.mukhych.x) > 250 || Math.abs(this.mukhych.y) > 250) {
      this.mukhych.x = 50;
      this.mukhych.y = 55;
      this.mukhych.onSurface = false;
      this.mukhych.surfaceId = null;
      this.mukhych.switchingZone = false;
      this.mukhych.state = 'idle';
    }

    const isVisibleInCurrentView = (this.mukhych.zone === 'back') === this.isLookingBack;

    if (!isVisibleInCurrentView || this.mukhych.state === 'hidden_behind' || this.mukhych.state === 'under_bed') {
      spriteEl.style.display = 'none';
      return;
    } else {
      spriteEl.style.display = 'flex';
    }

    const depthFactor = Math.max(0, Math.min(1.3, this.mukhych.y / 100));
    const p = (this.isLookingBack && this.currentRoom.backPerspective)
      ? this.currentRoom.backPerspective
      : (this.currentRoom.perspective || {
          floorTopPercent: 34,
          floorBottomPercent: 0,
          minScale: 0.45,
          maxScale: 1.75
        });

    let surfaceLift = 0;
    const surfObj = this.getCurrentSurfaceObject();
    if (surfObj && surfObj.surface) {
      surfaceLift = (typeof surfObj.surface.customLift === 'number')
        ? surfObj.surface.customLift
        : (surfObj.surface.liftPercent || 0);
      if (this.mukhych.state === 'sitting' && this.mukhych.sitStyle !== 'squat') {
        surfaceLift -= 5.5;
      }
    }
    if (surfObj && surfObj.surface && surfObj.surface.rotationDeg) {
      const rad = (surfObj.surface.rotationDeg * Math.PI) / 180;
      const localX = this.mukhych.surfaceLocalX || 0;
      // В CSS положительный rotate крутит по часовой стрелке: при localX < 0 край поднимается, при отрицательном rot — опускается
      surfaceLift -= localX * Math.sin(rad) * 1.6;
    }

    const poseKey = this.mukhych.state === 'lying'
      ? (this.mukhych.onSurface ? 'lyingSurface' : 'lyingFloor')
      : (this.mukhych.state === 'sitting'
          ? (this.mukhych.sitStyle === 'squat' ? 'squat' : 'sitting')
          : null);
    const devTune = (poseKey && window.mukhychDevPoseTune?.[poseKey]) || null;
    const poseScalePresets = {
      lyingFloor: 1.28,
      lyingSurface: 1.09,
      sitting: 1,
      squat: 1
    };
    const poseBottomPerScale = {
      lyingFloor: -16.5,
      lyingSurface: -2.6,
      sitting: 0,
      squat: 0
    };

    const dir = this.mukhych.direction;
    const baseScale = p.minScale + depthFactor * (p.maxScale - p.minScale);
    const poseScaleMult = devTune ? devTune.scaleMult : (poseKey ? poseScalePresets[poseKey] : 1);
    const scale = baseScale * poseScaleMult;

    const baseBottomFix = poseKey ? poseBottomPerScale[poseKey] * scale : 0;
    const poseBottomFix = devTune ? (baseBottomFix + devTune.bottomFix) : baseBottomFix;
    const bottomPos = p.floorTopPercent - depthFactor * (p.floorTopPercent - p.floorBottomPercent) + surfaceLift + poseBottomFix;
    const perspectiveX = 50 + (this.mukhych.x - 50) * (0.55 + 0.45 * depthFactor);

    const cameraShiftX = this.isLookingBack ? 0 : (-this.cameraAngle * 0.375);
    spriteEl.style.left = `${perspectiveX + cameraShiftX}%`;
    spriteEl.style.bottom = `${bottomPos}%`;

    let zIndex = Math.round(10 + depthFactor * 50);
    if (surfObj && surfObj.zIndex) {
      zIndex = surfObj.zIndex + 5;
    }
    spriteEl.style.zIndex = zIndex;
    spriteEl.style.transformOrigin = 'bottom center';

    let frames = [];
    let forceFlipX = null;

    if (this.mukhych.state === 'sitting') {
      this.mukhych.direction = 'front';
      const sitType = this.mukhych.sitStyle || 'cute';
      frames = this.mukhychSprites.sitting[sitType] || this.mukhychSprites.sitting.cute;
    } else if (this.mukhych.state === 'lying') {
      const lieKey = this.mukhych.lieFrame || 'stomachIdle';
      const liePath = this.mukhychSprites.lying[lieKey] || this.mukhychSprites.lying.stomachIdle;
      frames = [liePath];
    } else if (this.mukhych.isTurning) {
      frames = this.mukhychSprites.walk[dir]?.length ? this.mukhychSprites.walk[dir] : this.mukhychSprites.walk.side;
    } else if (this.mukhych.state === 'idle') {
      if (dir === 'front' && this.mukhych.activeEmotion) {
        const emoPath = this.mukhychSprites.emotions[this.mukhych.activeEmotion];
        if (emoPath) {
          frames = [emoPath];
          const hand = window.mukhychBrain?.state?.handedness || 'right';
          let baseFlip = hand === 'right' ? -1 : (hand === 'left' ? 1 : (Math.random() < 0.5 ? -1 : 1));
          if (this.mukhych.emotionInvertSide) {
            baseFlip *= -1;
          }
          forceFlipX = baseFlip;
        }
      }
      if (!frames.length) {
        frames = this.mukhychSprites.idle[dir]?.length ? this.mukhychSprites.idle[dir] : this.mukhychSprites.idle.front;
      }
    } else if (this.mukhych.state === 'walking') {
      frames = this.mukhychSprites.walk[dir]?.length ? this.mukhychSprites.walk[dir] : this.mukhychSprites.walk.side;
    } else {
      frames = this.mukhychSprites.idle.front;
    }

    const currentPath = frames[this.mukhych.animFrame % frames.length];
    const isSideSprite =
      (currentPath.includes('walk_') &&
        !currentPath.includes('walk_back_') &&
        !currentPath.includes('walk_front_')) ||
      currentPath.includes('idle_side') ||
      currentPath.includes('lie_');

    const flipX =
      forceFlipX !== null
        ? forceFlipX
        : isSideSprite
          ? this.mukhych.facing
          : 1;

    let strideTranslateY = 0;
    let strideScaleYMult = 1;
    if (this.mukhych.state === 'walking' && (dir === 'front' || dir === 'back')) {
      if (currentPath.includes('walk_back_')) {
        strideTranslateY = this.walkStrideFix.backSwing;
      } else if (dir === 'back' && currentPath.includes('idle_back')) {
        strideScaleYMult = this.walkStrideFix.backIdleScaleY ?? 1;
      } else if (currentPath.includes('walk_front_1') || currentPath.includes('walk_front_2')) {
        strideTranslateY = this.walkStrideFix.frontLow;
      } else if (currentPath.includes('walk_front_3') || currentPath.includes('walk_front_4')) {
        strideTranslateY = this.walkStrideFix.frontHigh;
      }
    }

    spriteEl.style.transform = `translate(-50%, ${-strideTranslateY}%) scale(${scale * flipX}, ${scale * strideScaleYMult})`;


    if (this.checkAsset(currentPath)) {
      spriteEl.classList.remove('placeholder-sprite');
      spriteEl.style.pointerEvents = 'none';
      let imgEl = spriteEl.querySelector('img');
      let hitEl = spriteEl.querySelector('#mukhychHitbox');
      if (!imgEl) {
        spriteEl.innerHTML = '';
        imgEl = document.createElement('img');
        imgEl.alt = 'Мухыч';
        imgEl.style.pointerEvents = 'none';
        spriteEl.appendChild(imgEl);

        hitEl = document.createElement('div');
        hitEl.id = 'mukhychHitbox';
        hitEl.style.cssText = 'position:absolute; top:5%; bottom:0; left:32%; width:36%; pointer-events:auto;';
        spriteEl.appendChild(hitEl);
      }
      if (imgEl.getAttribute('src') !== currentPath) {
        imgEl.src = currentPath;
      }

    } else {
      spriteEl.classList.add('placeholder-sprite');
      const actionText = this.mukhych.state === 'walking' ? 'ИДЁТ' : 'СТОИТ';
      spriteEl.innerHTML = [
        `<div style="transform: scaleX(${flipX}); text-align:center;">`,
        `  <b>[МУХЫЧ]</b><br>`,
        `  <small>${actionText} (${dir})</small><br>`,
        `  <span style="font-size:10px; opacity:0.7;">${currentPath}</span>`,
        `</div>`
      ].join('');
    }
  }
}

window.mukhychWorld = new MukhychWorld();

