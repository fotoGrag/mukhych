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
        tilt: 'assets/emotions/idle%20front/idle_front_tilt_d.png',
        tiltHand: 'assets/emotions/idle%20front/idle_front_tilt_hand_d.png',
        angry: 'assets/emotions/idle%20front/idle_front_angry.png',
        interactSwitch: null,   // заглушка под будущий спрайт у выключателя
        interactCurtains: null  // заглушка под будущий спрайт у штор
      },
      walk: {
        side: [
          'assets/neutral/walk/walk_side_1_r.png',
          'assets/neutral/walk/walk_side_2_r.png',
          'assets/neutral/idle/idle_side.png',
          'assets/neutral/walk/walk_side_3_l.png',
          'assets/neutral/walk/walk_side_4_l.png',
          'assets/neutral/idle/idle_side.png'
        ],
        front: [
          'assets/neutral/walk/walk_front_1_l.png',
          'assets/neutral/walk/walk_front_2_l.png',
          'assets/neutral/idle/idle_front.png',
          'assets/neutral/walk/walk_front_3_r.png',
          'assets/neutral/walk/walk_front_4_r.png',
          'assets/neutral/idle/idle_front.png'
        ],
        back: [
          'assets/neutral/walk/walk_back_1_l.png',
          'assets/neutral/walk/walk_back_2_l.png',
          'assets/neutral/idle/idle_back.png',
          'assets/neutral/walk/walk_back_3_r.png',
          'assets/neutral/walk/walk_back_4_r.png',
          'assets/neutral/idle/idle_back.png'
        ]
      },
      sitting: {
        // Уровень 2 (корточки): подгруппа neutral для переходов + место под эмоциональные корточки
        squat: {
          neutral: {
            front: ['assets/neutral/sit/squat_front_d.png'],
            side: ['assets/neutral/sit/squat_side_r.png'],
            back: ['assets/neutral/sit/squat_back_d.png']
          }
        },
        // Уровень 1 (сидение на коленях): подгруппа neutral (заглушка под твои спрайты) + эмоциональные вариации
        eversit: {
          neutral: {
            front: null,
            side: null,
            back: null
          }
        },
        cute: ['assets/emotions/sit/sit_cute_1.png']
      },

      climbing: {
        back: [
          'assets/neutral/climb/surface_back_d.png',
          'assets/neutral/climb/surface_back_1_d.png'
        ]
      },
      // Группы сидения: на полу — только напольные позы; на мебели — все доступные
      sittingGroups: {
        floor: ['squat'],
        surface: ['squat', 'cute']
      },

      lying: {
        stomachIdle: 'assets/emotions/lie/lie_side_stomach.png',
        stomachLeg1: 'assets/emotions/lie/lie_side_stomach_l.png',
        stomachLeg2: 'assets/emotions/lie/lie_side_stomach_r.png'
      }
    };

    // Запас под вынос ступни при шаге, чтобы нога не залезала на текстуру мебели
    this.footPadding = { x: 3.5, y: 2.5 };

    // Единая дистанция вытянутой руки для взаимодействия со всеми предметами во всех комнатах
    this.armReach = 6;

    // Точная компенсация по каждому кадру шага
    this.walkStrideFix = {
      frontLow: 0,
      frontHigh: 0,
      backSwing: -12.5,      // оставляем идеальную высоту ног на красной линии
      backIdleScaleY: 0.94   // чуть прижимаем макушку стоячего кадра (0.96 = -4% высоты), чтобы не подскакивала
    };

    // Тестовая высота пояса/бедер для каждого уровня позы (в % экрана) — легко подстроить под себя
    this.poseHipHeight = {
      0: 3,   // лежание (уровень 0)
      1: 20.5,   // сидение (уровень 1)
      2: 9.5,   // корточки(уровень 2)
      3: 18   // стояние / высший (уровень 3)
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
    const backBg = this.ensureBackBgLayer();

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
      ...Object.values(this.mukhychSprites.sitting).flatMap(v => {
        if (!v) return [];
        if (Array.isArray(v)) return v;
        const src = v.neutral || v;
        return Object.values(src).flat().filter(Boolean);
      }),
      ...Object.values(this.mukhychSprites.lying),
      ...Object.values(this.mukhychSprites.climbing).flat(),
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
    const backBg = this.ensureBackBgLayer();

    if (this.isLookingBack) {
      this.isLookingBack = false;
      this.cameraAngle = delta > 0 ? -70 : 70;
      if (backBg) backBg.style.display = 'none';
      if (bgEl) bgEl.style.display = 'block';
    } else {
      this.cameraAngle += delta;

      if (this.cameraAngle > 100 || this.cameraAngle < -100) {
        this.isLookingBack = true;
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
  // Поиск мебели по всей текущей комнате (и на переднем, и на заднем плане)
  findFurnitureInRoom(furnitureId) {
    if (!this.currentRoom) return null;
    for (const zone of ['front', 'back']) {
      const found = this.getActiveFurnitureColliders(zone).find(c => c.id === furnitureId);
      if (found) return found;
    }
    return null;
  }

  // Единая формула глубины слоёв (z-index) для персонажа и любой мебели во всех комнатах
  getDepthZIndex(y) {
    const depthFactor = Math.max(0, Math.min(1.3, (y ?? 0) / 100));
    return Math.round(10 + depthFactor * 50);
  }

  // Универсальный сборщик коллайдера и поверхности для любой мебели в любой комнате
  buildFurnitureCollider(room, id, cfg, status = 'in_room', customLiftOverride = null) {
    if (!room || !cfg || status !== 'in_room') return null;

    const off = this.getFurnitureOffset(id, room);
    const centerX = cfg.x + off.dx;
    const centerY = cfg.y + off.dy;
    const so = cfg.solidOffset || { leftWidth: 20, rightWidth: 20, backDepth: 8, frontDepth: 12 };

    const p = cfg.side === 'back' ? (room.backPerspective || room.perspective) : room.perspective;
    const depth = Math.max(0, Math.min(1.3, centerY / 100));
    const baseDepth = Math.max(0, Math.min(1.3, (cfg.y ?? centerY) / 100));

    // Относительный масштаб мебели в перспективе мира (в исходной позиции = 1.0, ближе к экрану — растёт синхронно с Мухычем)
    const minS = p?.minScale ?? 1.0;
    const maxS = p?.maxScale ?? 3.1;
    const baseCharScale = minS + baseDepth * (maxS - minS);
    const curCharScale = minS + depth * (maxS - minS);
    const visualScale = baseCharScale > 0 ? (curCharScale / baseCharScale) : 1;

    const scaledFrontDepth = so.frontDepth * visualScale;
    const scaledBackDepth = so.backDepth;
    const backEdgeY = Math.max(0, centerY - scaledBackDepth);
    const frontEdgeY = Math.max(backEdgeY + 2, centerY + scaledFrontDepth);

const frontScale = this.getDepthXScale(frontEdgeY, cfg.side);
const backScale = this.getDepthXScale(backEdgeY, cfg.side);
const surfaceScale = this.getDepthXScale(centerY, cfg.side);

    const aspect = (typeof window !== 'undefined' && window.innerWidth > 0)
      ? (window.innerHeight / window.innerWidth)
      : 0.5625;
    let halfVisualW = null;
    if (typeof cfg.width === 'string' && cfg.width.endsWith('vh')) {
      const vhVal = parseFloat(cfg.width);
      if (Number.isFinite(vhVal)) halfVisualW = (vhVal * aspect) / 2;
    }

    const screenRatio = ((halfVisualW !== null) ? (aspect / 0.5625) : 1) * visualScale;
    const screenLeftW = so.leftWidth * screenRatio;
    const screenRightW = so.rightWidth * screenRatio;
    const backLeftW = (so.backLeftWidth ?? so.leftWidth) * screenRatio;
    const backRightW = (so.backRightWidth ?? so.rightWidth) * screenRatio;
    const bevel = (so.sideBevel ?? 0) * visualScale;

    const frontWorldCenterX = 50 + (centerX - 50) / frontScale;
    const backWorldCenterX = 50 + (centerX - 50) / backScale;
    const surfaceWorldCenterX = 50 + (centerX - 50) / surfaceScale;
    const surfaceRatioScale = screenRatio / surfaceScale;

    const frontMinX = frontWorldCenterX - screenLeftW / frontScale;
    const frontMaxX = frontWorldCenterX + screenRightW / frontScale;
    const backMinX = backWorldCenterX - (backLeftW - bevel) / backScale;
    const backMaxX = backWorldCenterX + (backRightW - bevel) / backScale;

    const bottomPct = p
      ? (p.floorTopPercent - depth * (p.floorTopPercent - p.floorBottomPercent))
      : 20;

    const collider = {
      id,
      side: cfg.side || 'front',
      centerX,
      centerY,
      visualScale,
      bottomPct,
      zIndex: this.getDepthZIndex(frontEdgeY),
      solid: {
        centerX: surfaceWorldCenterX,
        minX: Math.min(frontMinX, backMinX),
        maxX: Math.max(frontMaxX, backMaxX),
        frontMinX,
        frontMaxX,
        backMinX,
        backMaxX,
        minY: backEdgeY,
        maxY: frontEdgeY,
        sideBevel: bevel,
        allowPassBehind: cfg.allowPassBehind !== false
      }
    };

    if (cfg.screenCoverOffset) {
      collider.screenCover = {
        minX: centerX + (cfg.screenCoverOffset.left ?? -25) * visualScale,
        maxX: centerX + (cfg.screenCoverOffset.right ?? 25) * visualScale,
        bottomPct,
        topPct: bottomPct + (cfg.screenCoverOffset.height ?? 45) * visualScale
      };
    }

    if (cfg.surface) {
      const wo = cfg.surface.walkOffset || { left: -15, right: 15, back: -4, front: 3 };
      const baseLift = (cfg.surface.liftPercent || 0) * visualScale;
      const effectiveLift = customLiftOverride !== null ? (customLiftOverride * visualScale) : baseLift;

      let poseBounds = null;
      if (cfg.surface.poseBounds) {
        poseBounds = {};
        for (const [poseName, pb] of Object.entries(cfg.surface.poseBounds)) {
          poseBounds[poseName] = {
            minX: surfaceWorldCenterX + (pb.left ?? wo.left) * surfaceRatioScale,
            maxX: surfaceWorldCenterX + (pb.right ?? wo.right) * surfaceRatioScale
          };
        }
      }

      collider.surface = {
        originX: surfaceWorldCenterX,
        originY: centerY,
        rotationDeg: 0,
        widthInBodyLengths: cfg.surface.widthInBodyLengths ?? 0,
        liftPercent: baseLift,
        customLift: effectiveLift,
        frontSitY: centerY,
        poseBounds,
        spots: cfg.surface.spots || null,
        defaultSpot: cfg.surface.defaultSpot || null,
        spotSeatLift: cfg.surface.spotSeatLift || null,
        walkBounds: {
          minX: surfaceWorldCenterX + wo.left * surfaceRatioScale,
          maxX: surfaceWorldCenterX + wo.right * surfaceRatioScale,
          minY: centerY + wo.back * visualScale,
          maxY: centerY + wo.front * visualScale
        }
      };
    }

    return collider;
  }
  getDepthXScale(y, zone = (this.isLookingBack ? 'back' : 'front'), sideOrX = 50) {
    const depth = Math.max(0, Math.min(1.3, (y ?? 0) / 100));
    const p = (zone === 'back' && this.currentRoom?.backPerspective)
      ? this.currentRoom.backPerspective
      : this.currentRoom?.perspective;
    const isLeft = sideOrX === 'left' || (typeof sideOrX === 'number' && sideOrX < 50);
    const spread = isLeft
      ? (p?.depthSpreadLeft ?? p?.depthSpread ?? 0.45)
      : (p?.depthSpreadRight ?? p?.depthSpread ?? 0.45);
    return (1 - spread) + spread * depth;
  }

  getZoneWalkBounds(zone) {
    if (!this.currentRoom) return { minX: 14, maxX: 86, minY: 0, maxY: 100 };
    return zone === 'back'
      ? (this.currentRoom.backWalkBounds || { minX: 20, maxX: 80, minY: 10, maxY: 90 })
      : (this.currentRoom.walkBounds || { minX: 14, maxX: 86, minY: 0, maxY: 100 });
  }

isFloorPointBlocked(x, y, zone, usePadding = true, extraPad = 0) {
const depthScale = this.getDepthXScale(y, zone);
  const padX = usePadding ? ((this.footPadding.x + extraPad) / depthScale) : 0;
  const padY = usePadding ? ((this.footPadding.y + extraPad) / Math.max(0.75, depthScale)) : 0;
    const bounds = this.getZoneWalkBounds(zone);
    const colliders = this.getActiveFurnitureColliders(zone);
    const minPassGapBehind = 1.5;

    for (const item of colliders) {
      const b = item.solid;
      if (!b) continue;

      const extMinY = b.minY - padY;
      const extMaxY = b.maxY + padY;

      const behindGap = b.minY - bounds.minY;
      const behindClosed = !b.allowPassBehind || behindGap < minPassGapBehind;

      if (behindClosed && y < extMinY && y <= b.maxY + padY) {
        const bMin = b.backMinX ?? (b.minX + (b.sideBevel || 0));
        const bMax = b.backMaxX ?? (b.maxX - (b.sideBevel || 0));
        if (x >= (bMin - padX) && x <= (bMax + padX)) return item;
      }

      if (y < extMinY || y > extMaxY) continue;

      const spanY = Math.max(0.001, extMaxY - extMinY);
      const tDepth = Math.max(0, Math.min(1, (y - extMinY) / spanY));
      const fMin = b.frontMinX ?? b.minX;
      const fMax = b.frontMaxX ?? b.maxX;
      const bMin = b.backMinX ?? (b.minX + (b.sideBevel || 0));
      const bMax = b.backMaxX ?? (b.maxX - (b.sideBevel || 0));

      const effMinX = (bMin + (fMin - bMin) * tDepth) - padX;
      const effMaxX = (bMax + (fMax - bMax) * tDepth) + padX;

      if (x >= effMinX && x <= effMaxX) return item;
    }
    return null;
  }

  isStepBlocked(x1, y1, x2, y2, zone) {
    const steps = 16;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      const hit = this.isFloorPointBlocked(px, py, zone, true);
      if (hit) return hit;
    }
    return null;
  }
  planSurfaceDescend(surfObj) {
    if (!surfObj || !surfObj.solid) return null;
    const sb = surfObj.solid;
    const wb = surfObj.surface?.walkBounds || sb;
    const bounds = this.getZoneWalkBounds(this.mukhych.zone);
    const padX = this.footPadding.x + 2.0;
    const padY = this.footPadding.y + 2.5;
    const candidates = [];

    // 1. Спуск вперёд (перед диваном)
    const rawFrontY = sb.maxY + padY;
    const frontY = Math.min(bounds.maxY, rawFrontY);
    const frontX = Math.max(wb.minX, Math.min(wb.maxX, this.mukhych.x));
    if (rawFrontY <= bounds.maxY + 4 && !this.isFloorPointBlocked(frontX, frontY, this.mukhych.zone, false)) {
      candidates.push({
        side: 'front', edgeX: frontX, edgeY: wb.maxY, floorX: frontX, floorY: frontY,
        dist: Math.hypot(this.mukhych.x - frontX, this.mukhych.y - wb.maxY)
      });
    }

    // 2. Спуск влево
    const sideExitY = Math.min(bounds.maxY, sb.maxY);
    const leftX = sb.minX - padX;
    if (leftX >= bounds.minX - 6 && !this.isFloorPointBlocked(leftX, sideExitY, this.mukhych.zone, true)) {
      candidates.push({
        side: 'left', edgeX: wb.minX, edgeY: wb.maxY, floorX: leftX, floorY: sideExitY,
        dist: Math.hypot(this.mukhych.x - wb.minX, this.mukhych.y - wb.maxY) + 3
      });
    }

    // 3. Спуск вправо
    const rightX = sb.maxX + padX;
    if (rightX <= bounds.maxX + 6 && !this.isFloorPointBlocked(rightX, sideExitY, this.mukhych.zone, true)) {
      candidates.push({
        side: 'right', edgeX: wb.maxX, edgeY: wb.maxY, floorX: rightX, floorY: sideExitY,
        dist: Math.hypot(this.mukhych.x - wb.maxX, this.mukhych.y - wb.maxY) + 3
      });
    }

    if (candidates.length === 0) {
      // Если диван придвинут вплотную к краям — ищем ближайшую свободную точку перед ним
      const safeX = Math.max(bounds.minX, Math.min(bounds.maxX, sb.centerX));
      const safeY = Math.min(bounds.maxY, sb.maxY + 2);
      return {
        side: 'front', edgeX: Math.max(wb.minX, Math.min(wb.maxX, safeX)), edgeY: wb.maxY,
        floorX: safeX, floorY: safeY
      };
    }

    candidates.sort((a, b) => a.dist - b.dist);
    return candidates[0];
  }
  // Единый переход с поверхности мебели на пол ('auto' | 'step' | 'climb' | на будущее 'jump')
  transitionSupportToFloor({ mode = 'auto', onComplete = null } = {}) {
    if (!this.mukhych.onSurface) {
      if (typeof onComplete === 'function') onComplete();
      return;
    }
    if (this.mukhych.isTransitioningPose || this.mukhych.isDescendingSupport) return;

    const surfObj = this.getCurrentSurfaceObject();
    if (!surfObj || !surfObj.solid) {
      this.mukhych.onSurface = false;
      this.mukhych.surfaceId = null;
      this.mukhych.sitSpot = null;
      this.mukhych.lieSpot = null;
      if (typeof onComplete === 'function') onComplete();
      return;
    }

    const plan = this.planSurfaceDescend(surfObj);
    if (!plan) return;

    const supportLift = this.getCurrentSupportLift();
    const isSittingAtEdge =
      this.mukhych.state === 'sitting' &&
      this.mukhych.sitStyle !== 'squat' &&
      supportLift <= 2;

    const resolvedMode = mode === 'auto'
      ? (isSittingAtEdge ? 'step' : 'climb')
      : mode;

    const finishOnFloor = () => {
      const way = plan.side === 'front' ? 'front' : 'side';
      this.mukhych.onSurface = false;
      this.mukhych.surfaceId = null;
      this.mukhych.sitSpot = null;
      this.mukhych.lieSpot = null;
      this.mukhych.climbingReverse = false;
      this.mukhych.isDescendingSupport = false;
      this.mukhych.x = plan.floorX;
      this.mukhych.y = plan.floorY;
      this.mukhych.descendingSurface = true;
      this.mukhych.descendingFromZ = surfObj.zIndex || this.getDepthZIndex(surfObj.solid.maxY);
      this.mukhych.state = 'idle';
      this.mukhych.waypoints = [];
      if (plan.side === 'left') this.changeDirection('side', -1);
      else if (plan.side === 'right') this.changeDirection('side', 1);
      else this.changeDirection(way);
      this.renderSprite();
      if (typeof onComplete === 'function') onComplete();
    };

    // Режим 1: ноги уже у пола (сидит на краю) -> сразу сходит на пол без корточек
    if (resolvedMode === 'step') {
      finishOnFloor();
      return;
    }

    // Режим 2: спуск задом из глубины/лежания (сначала корточки lvl 2 на краю -> обратный climbing -> пол)
    this.mukhych.isDescendingSupport = true;
    const targetZone = this.mukhych.zone;

    const startReverseClimb = () => {
      if (this.mukhych.zone !== targetZone || !this.mukhych.onSurface) {
        this.mukhych.isDescendingSupport = false;
        return;
      }
      this.mukhych.x = plan.edgeX;
      this.mukhych.y = plan.edgeY;
      this.syncSurfaceLocalFromWorld(surfObj);
      this.mukhych.mirrorDominant = window.mukhychBrain ? window.mukhychBrain.shouldMirrorDominant() : false;
      this.mukhych.direction = 'back';
      this.mukhych.state = 'climbing';
      this.mukhych.climbingReverse = true;
      this.mukhych.animFrame = 0;
      this.mukhych.emotionHoldUntil = Date.now() + 1400;
      this.renderSprite();

      setTimeout(() => {
        if (this.mukhych.zone !== targetZone || this.mukhych.state !== 'climbing') return;
        this.mukhych.animFrame = 1;
        this.renderSprite();
      }, 650);

      setTimeout(() => {
        if (this.mukhych.zone !== targetZone || this.mukhych.state !== 'climbing') return;
        this.mukhych.emotionHoldUntil = 0;
        finishOnFloor();
      }, 1300);
    };

    if (this.getCurrentPoseLevel() === 2) {
      this.preparePoseTurn('back', null, startReverseClimb);
    } else {
      this.transitionToPose({
        targetLevel: 2,
        dir: 'back',
        onComplete: startReverseClimb
      });
    }
  }


  findPathAroundFurniture(startX, startY, endX, endY, zone) {
    const hit = this.isStepBlocked(startX, startY, endX, endY, zone);
    if (!hit) return [{ x: endX, y: endY }];

    const bounds = zone === 'back'
      ? (this.currentRoom.backWalkBounds || { minX: 20, maxX: 80, minY: 10, maxY: 90 })
      : (this.currentRoom.walkBounds || { minX: 14, maxX: 86, minY: 0, maxY: 100 });

 const minX = Math.min(bounds.minX, Math.floor(startX), Math.floor(endX));
 const maxX = Math.max(bounds.maxX, Math.ceil(startX), Math.ceil(endX));
    const minY = Math.min(bounds.minY, Math.floor(startY), Math.floor(endY));
    const maxY = Math.max(bounds.maxY, Math.ceil(startY), Math.ceil(endY));

    const step = 0.5;
    const cols = Math.max(2, Math.ceil((maxX - minX) / step) + 1);
    const rows = Math.max(2, Math.ceil((maxY - minY) / step) + 1);

    const toCell = (x, y) => ({
      c: Math.max(0, Math.min(cols - 1, Math.round((x - minX) / step))),
      r: Math.max(0, Math.min(rows - 1, Math.round((y - minY) / step)))
    });
    const toWorld = (c, r) => ({
      x: minX + c * step,
      y: minY + r * step
    });

    const startCell = toCell(startX, startY);
    const endCell = toCell(endX, endY);

    const key = (c, r) => `${c},${r}`;
    const queue = [startCell];
    const cameFrom = new Map();
    cameFrom.set(key(startCell.c, startCell.r), null);

    const dirs = [
      { dc: 1, dr: 0 },
      { dc: -1, dr: 0 },
      { dc: 0, dr: 1 },
      { dc: 0, dr: -1 },
      { dc: 1, dr: 1 },
      { dc: 1, dr: -1 },
      { dc: -1, dr: 1 },
      { dc: -1, dr: -1 }
    ];

    let foundKey = null;
    let bestFallback = startCell;
    let bestFallbackDist = Math.hypot(endCell.c - startCell.c, endCell.r - startCell.r);
    let safety = 0;

    while (queue.length > 0 && safety < 65000) {
      safety++;
      const cur = queue.shift();
      const curKey = key(cur.c, cur.r);

      if (cur.c === endCell.c && cur.r === endCell.r) {
        foundKey = curKey;
        break;
      }

      const dToEnd = Math.hypot(endCell.c - cur.c, endCell.r - cur.r);
      if (dToEnd < bestFallbackDist) {
        bestFallbackDist = dToEnd;
        bestFallback = cur;
      }

      for (let i = 0; i < dirs.length; i++) {
        const nc = cur.c + dirs[i].dc;
        const nr = cur.r + dirs[i].dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const nKey = key(nc, nr);
        if (cameFrom.has(nKey)) continue;

        const wPt = toWorld(nc, nr);
        if (this.isFloorPointBlocked(wPt.x, wPt.y, zone, true, 0.45)) continue;

        const prevWorld = toWorld(cur.c, cur.r);
        if (this.isStepBlocked(prevWorld.x, prevWorld.y, wPt.x, wPt.y, zone)) continue;

        cameFrom.set(nKey, cur);
        queue.push({ c: nc, r: nr });
      }
    }

    if (!foundKey) return null;

    const rawPath = [];
    let trace = endCell;
    while (trace) {
      rawPath.unshift(toWorld(trace.c, trace.r));
      trace = cameFrom.get(key(trace.c, trace.r));
    }

    if (rawPath.length > 0) {
      rawPath[rawPath.length - 1] = { x: endX, y: endY };
    }

    const smoothPath = [];
    let anchor = { x: startX, y: startY };
    for (let i = 0; i < rawPath.length; i++) {
      const next = rawPath[i + 1];
      if (!next || this.isStepBlocked(anchor.x, anchor.y, next.x, next.y, zone)) {
        smoothPath.push(rawPath[i]);
        anchor = rawPath[i];
      }
    }

    return smoothPath.length > 0 ? smoothPath : [{ x: endX, y: endY }];
  }
  setWalkDestination(destX, destY) {
    if (this.mukhych.onSurface || this.mukhych.descendingSurface || this.mukhych.switchingZone) {
      this.mukhych.waypoints = [];
      this.mukhych.state = 'walking';
      this.mukhych.targetX = destX;
      this.mukhych.targetY = destY;
      return true;
    }

    const path = this.findPathAroundFurniture(this.mukhych.x, this.mukhych.y, destX, destY, this.mukhych.zone);
    if (!path || path.length === 0) {
      this.mukhych.waypoints = [];
      this.mukhych.state = 'idle';
      this.renderSprite();
      return false;
    }

    const first = path.shift();
    this.mukhych.waypoints = path;
    this.mukhych.state = 'walking';
    this.mukhych.targetX = first.x;
    this.mukhych.targetY = first.y;
    return true;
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

  // Запуск позы лежания (в любую сторону через единый enterPose)
  startLying(durationMs, targetDir = null, targetFacing = null) {
    this.enterPose({
      state: 'lying',
      dir: targetDir,
      facing: targetFacing,
      onEnter: () => {
        const now = Date.now();
        const profile = this.getLyingMoodProfile();
        const finalDuration = profile.maxDurationMs
          ? Math.min(durationMs, profile.maxDurationMs)
          : durationMs;

        this.mukhych.lieFrame = 'stomachIdle';
        this.mukhych.liePace = profile.targetMin + Math.random() * (profile.targetMax - profile.targetMin) * 0.5;
        this.mukhych.lieLastLeg = Math.random() < 0.5 ? 'stomachLeg1' : 'stomachLeg2';
        this.mukhych.lieNextSwitchAt = now + Math.round((1200 + Math.random() * 2200));
        this.mukhych.lieUntil = now + finalDuration;
        this.mukhych.emotionHoldUntil = 0;
      }
    });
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
  getSurfacePoseBoundsX(surfObj, poseState = this.mukhych.state) {
    const wb = surfObj?.surface?.walkBounds;
    if (!wb) return null;
    const pb = surfObj?.surface?.poseBounds?.[poseState];
    return {
      minX: pb ? pb.minX : wb.minX,
      maxX: pb ? pb.maxX : wb.maxX
    };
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
    const pbX = this.getSurfacePoseBoundsX(obj) || wb;
    const rawX = ox + (this.mukhych.surfaceLocalX || 0);
    const rawY = oy + (this.mukhych.surfaceLocalY || 0);
    this.mukhych.x = pbX ? Math.max(pbX.minX, Math.min(pbX.maxX, rawX)) : rawX;
    this.mukhych.y = wb ? Math.max(wb.minY, Math.min(wb.maxY, rawY)) : rawY;
  }

  getFurnitureOffset(id, room = this.currentRoom) {
    if (!room || !room.state) return { dx: 0, dy: 0, rot: 0 };
    if (!room.state.furnitureOffsets) {
      room.state.furnitureOffsets = {};
      if (room.state.furnitureLayout === 'shifted') {
        room.state.furnitureOffsets[id] = { dx: 6, dy: 2, rot: 0 };
      } else if (room.state.furnitureLayout === 'barricade') {
        room.state.furnitureOffsets[id] = { dx: 28, dy: 6, rot: 0 };
      }
    }
    const off = room.state.furnitureOffsets[id] || { dx: 0, dy: 0, rot: 0 };
    return { dx: off.dx || 0, dy: off.dy || 0, rot: 0 };
  }

  moveFurnitureBy(id, deltaX = 0, deltaY = 0, deltaRot = 0, room = this.currentRoom) {
    if (!room || !room.state) return false;
    const cfg = room.furnitureVisuals?.[id];
    if (!cfg) return false;

    const cur = this.getFurnitureOffset(id, room);
    const nextDx = Number((cur.dx + deltaX).toFixed(2));
    const nextDy = Number((cur.dy + deltaY).toFixed(2));

    // Пробно считаем коллайдер на новой позиции и проверяем, не вылез ли он за границы стен комнаты
    room.state.furnitureOffsets[id] = { dx: nextDx, dy: nextDy, rot: 0 };
    const testCol = this.buildFurnitureCollider(room, id, cfg, 'in_room');
    const bounds = this.getZoneWalkBounds(cfg.side || 'front');

    if (testCol?.solid && bounds) {
      const s = testCol.solid;
      if (s.minX < bounds.minX || s.maxX > bounds.maxX || s.minY < bounds.minY || s.maxY > bounds.maxY) {
        // Откатываем сдвиг — мебель упёрлась в стену комнаты!
        room.state.furnitureOffsets[id] = cur;
        return false;
      }
    }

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
    return true;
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
      const bounds = this.getZoneWalkBounds(this.mukhych.zone);

      if (safeY <= bounds.maxY && !this.isFloorPointBlocked(this.mukhych.x, safeY, this.mukhych.zone, true)) {
        this.mukhych.y = safeY;
      } else {
        const freePt = this.findFreeFloorPoint(this.mukhych.zone);
        this.mukhych.x = freePt.x;
        this.mukhych.y = freePt.y;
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

  screenToFloorPoint(screenX, depthY = 12, zone = 'front') {
    const isBack = zone === 'back';
    const bounds = isBack
      ? (this.currentRoom?.backWalkBounds || { minX: 25, maxX: 75, minY: 10, maxY: 90 })
      : (this.currentRoom?.walkBounds || { minX: 14, maxX: 86, minY: 0, maxY: 100 });

    const clampedY = Math.max(bounds.minY, Math.min(bounds.maxY, depthY));
    const sideHint = screenX < 50 ? 'left' : 'right';
    const perspectiveScale = this.getDepthXScale(clampedY, zone, sideHint);
    const rawWorldX = 50 + (screenX - 50) / perspectiveScale;
    const clampedX = Math.max(bounds.minX, Math.min(bounds.maxX, rawWorldX));

    return { x: clampedX, y: clampedY };
  }

  isObjectCoveredByFurniture(cfg, zone) {
    if (!cfg || typeof cfg.objectScreenX !== 'number' || typeof cfg.objectScreenY !== 'number') return false;
    const objBottomFromBottom = 100 - cfg.objectScreenY;
    const colliders = this.getActiveFurnitureColliders(zone);

    for (const item of colliders) {
      const cov = item.screenCover;
      if (!cov) continue;

      if (
        cfg.objectScreenX >= cov.minX &&
        cfg.objectScreenX <= cov.maxX &&
        objBottomFromBottom >= cov.bottomPct &&
        objBottomFromBottom <= cov.topPct
      ) {
        return true;
      }
    }
    return false;
  }

  resolveInteractionApproach(targetX, targetY, zone, cfg = null) {
    if (this.isObjectCoveredByFurniture(cfg, zone)) {
      return { reachable: false, reason: 'covered' };
    }

    const blocker = this.isFloorPointBlocked(targetX, targetY, zone, true);
    if (!blocker) {
      return { reachable: true, x: targetX, y: targetY, viaSurface: null };
    }

    // Если точку перекрыла мебель, на которую можно залезть (есть surface.walkBounds)
    if (blocker.surface && blocker.surface.walkBounds && blocker.solid) {
      const wb = blocker.surface.walkBounds;
      const onSurfX = Math.max(wb.minX, Math.min(wb.maxX, targetX));
      const onSurfY = Math.max(wb.minY, Math.min(wb.maxY, targetY));

      // Проверяем, дотянется ли он с края поверхности мебели до самой цели (строго в пределах длины руки)
      const reachFromSurface = Math.hypot(onSurfX - targetX, onSurfY - targetY);
      if (reachFromSurface <= (this.armReach || 6)) {
        const bounds = zone === 'back'
          ? (this.currentRoom.backWalkBounds || { minX: 20, maxX: 80, minY: 10, maxY: 90 })
          : (this.currentRoom.walkBounds || { minX: 14, maxX: 86, minY: 0, maxY: 100 });

        const climbX = Math.max(bounds.minX, Math.min(bounds.maxX, blocker.solid.centerX));
        const climbY = Math.min(bounds.maxY, blocker.solid.maxY + this.footPadding.y + 1.5);

        return {
          reachable: true,
          x: onSurfX,
          y: onSurfY,
          viaSurface: {
            surfaceId: blocker.id,
            climbX,
            climbY,
            climbed: false
          }
        };
      }
    }

    // Если залезть нельзя — ищем ближайшую свободную точку на полу в радиусе руки
    const r = this.armReach || 6;
    const offsets = [
      { dx: -r, dy: 0 }, { dx: r, dy: 0 },
      { dx: 0, dy: r }, { dx: 0, dy: -r },
      { dx: -r, dy: r }, { dx: r, dy: r }
    ];

    let bestPt = null;
    let bestDist = Infinity;

    for (const off of offsets) {
      const cx = targetX + off.dx;
      const cy = targetY + off.dy;
      if (Math.hypot(cx - targetX, cy - targetY) > r) continue;
      if (!this.isFloorPointBlocked(cx, cy, zone, true)) {
        const d = Math.hypot(cx - this.mukhych.x, cy - this.mukhych.y);
        if (d < bestDist) {
          bestDist = d;
          bestPt = { x: cx, y: cy };
        }
      }
    }

    if (bestPt) {
      return { reachable: true, x: bestPt.x, y: bestPt.y, viaSurface: null };
    }

    return { reachable: false };
  }


   // === УНИВЕРСАЛЬНЫЙ ПОДХОД И ВЗАИМОДЕЙСТВИЕ С ЛЮБЫМ ОБЪЕКТОМ В ЛЮБОЙ КОМНАТЕ ===
  interactWithObject(cfg) {
    if (!cfg || !this.currentRoom) return;
    const zone = cfg.zone || 'front';

    let targetPt = { x: cfg.x, y: cfg.y };
    if (typeof cfg.objectScreenX === 'number') {
      targetPt = this.screenToFloorPoint(cfg.objectScreenX, cfg.objectDepthY ?? 12, zone);
      if (typeof cfg.standOffsetX === 'number') {
        targetPt.x += cfg.standOffsetX;
      } else if (cfg.faceDir === 'side') {
        const dirSign = cfg.facing === 1 ? 1 : -1;
        targetPt.x += dirSign * (this.armReach || 6);
      }
    }

    const plan = this.resolveInteractionApproach(targetPt.x, targetPt.y, zone, cfg);
    if (!plan.reachable) {
      this.showSubtitle('[ЗАГЛУШКА: Мухыч видит, что проход полностью забаррикадирован]');
      return;
    }

    if (this.mukhych.zone === zone && !this.mukhych.onSurface && !plan.viaSurface) {
      const testPath = this.findPathAroundFurniture(this.mukhych.x, this.mukhych.y, plan.x, plan.y, zone);
      if (!testPath || testPath.length === 0) {
        this.showSubtitle('[ЗАГЛУШКА: Мухыч видит, что проход перекрыт мебелью]');
        return;
      }
    }

    this.mukhych.activeInteraction = {
      zone,
      x: plan.x,
      y: plan.y,
      viaSurface: plan.viaSurface,
      reachDist: cfg.reachDist ?? 2.2,
      faceDir: cfg.faceDir || 'back',
      facing: cfg.facing ?? null,
      emotion: cfg.emotion || null,
      holdMs: cfg.holdMs ?? 1500,
      onInteract: cfg.onInteract,
      startedAt: Date.now()
    };
    this.stepActiveInteraction();
  }

  cancelActiveInteraction() {
    this.mukhych.activeInteraction = null;
  }

  stepActiveInteraction() {
    const task = this.mukhych.activeInteraction;
    if (!task) return false;

    if (Date.now() - task.startedAt > 35000) {
      this.cancelActiveInteraction();
      return false;
    }

    if (this.isEmotionLocked()) return true;

    // Если сейчас на другой мебели — сначала спускаемся на пол через transitionSupportToFloor
    if (this.mukhych.onSurface && (!task.viaSurface || this.mukhych.surfaceId !== task.viaSurface.surfaceId)) {
      if (!this.mukhych.isDescendingSupport && !this.mukhych.isTransitioningPose) {
        this.mukhych.isSittingDown = false;
        this.transitionSupportToFloor({
          onComplete: () => this.stepActiveInteraction()
        });
      }
      return true;
    }

    if (!this.canMoveInCurrentPose()) {
      if (!this.mukhych.isTransitioningPose) {
        this.mukhych.isSittingDown = false;
        this.mukhych.sitSpot = null;
        this.mukhych.lieSpot = null;
        this.transitionToPose({
          targetLevel: 3,
          onComplete: () => this.stepActiveInteraction()
        });
      }
      return true;
    }

    if (this.mukhych.zone !== task.zone) {
      if (!this.mukhych.switchingZone) {
        if ((this.mukhych.pathBlockCount || 0) >= 3) {
          this.cancelActiveInteraction();
          return false;
        }
        let side = window.mukhychBrain
          ? window.mukhychBrain.pickApproachSide(this.mukhych.x)
          : (Math.random() < 0.5 ? 'left' : 'right');
        const otherSide = side === 'left' ? 'right' : 'left';

        if (this.isZoneExitBlockedByFurniture(side, this.mukhych.zone)) {
          if (!this.isZoneExitBlockedByFurniture(otherSide, this.mukhych.zone)) {
            side = otherSide;
          } else {
            this.cancelActiveInteraction();
            this.showSubtitle('[ЗАГЛУШКА: Мухыч видит, что оба выхода заблокированы]');
            return false;
          }
        }
        this.startZoneSwitchWalk(side);
      }
      return true;
    }

    // Этап 1 умного маршрута: если нужно залезть на мебель-ступеньку
    if (task.viaSurface && !task.viaSurface.climbed) {
      const climbDist = Math.hypot(this.mukhych.x - task.viaSurface.climbX, this.mukhych.y - task.viaSurface.climbY);
      if (climbDist > 2.5) {
        this.mukhych.switchingZone = false;
        if (this.mukhych.state !== 'walking') {
          this.setWalkDestination(task.viaSurface.climbX, task.viaSurface.climbY);
        }
        return true;
      }

      // Подошёл к краю мебели -> залезает на её поверхность
      task.viaSurface.climbed = true;
      this.mukhych.waypoints = [];
      this.mukhych.onSurface = true;
      this.mukhych.surfaceId = task.viaSurface.surfaceId;
      this.mukhych.x = task.x;
      this.mukhych.y = task.y;
      this.syncSurfaceLocalFromWorld();
      this.mukhych.state = 'idle';
      this.renderSprite();
    }

    // Этап 2: идём к самой точке взаимодействия (по полу или уже по поверхности мебели)
    const dist = Math.hypot(this.mukhych.x - task.x, this.mukhych.y - task.y);
    if (dist > task.reachDist) {
      this.mukhych.switchingZone = false;
      const lastWp = (this.mukhych.waypoints && this.mukhych.waypoints.length > 0)
        ? this.mukhych.waypoints[this.mukhych.waypoints.length - 1]
        : { x: this.mukhych.targetX, y: this.mukhych.targetY };
      if (this.mukhych.state !== 'walking' || Math.hypot(lastWp.x - task.x, lastWp.y - task.y) > 1.5) {
        const canWalk = this.setWalkDestination(task.x, task.y);
        if (!canWalk) {
          this.cancelActiveInteraction();
          this.showSubtitle('[ЗАГЛУШКА: Мухыч видит, что подойти не получится]');
          return false;
        }
      }
      return true;
    }

    this.mukhych.state = 'idle';
    this.changeDirection(task.faceDir, task.facing);

    if (task.emotion && this.mukhychSprites?.emotions?.[task.emotion]) {
      this.setEmotion(task.emotion, task.holdMs);
    } else {
      this.mukhych.emotionHoldUntil = Date.now() + task.holdMs;
    }

    const callback = task.onInteract;
    this.cancelActiveInteraction();

    if (typeof callback === 'function') {
      callback(this);
    }
    this.renderSprite();
    return true;
  }
  // Проверяет, не перекрыт ли проход на переходную боковую зону мебелью (чтобы не телепортироваться сквозь диван/шкаф)
  isZoneExitBlockedByFurniture(side, zone = this.mukhych.zone) {
    const bounds = this.getZoneWalkBounds(zone);
    const gateX = side === 'left' ? (bounds.minX + 2) : (bounds.maxX - 2);
    const startY = Math.max(bounds.minY + 4, Math.min(bounds.maxY - 4, this.mukhych.y));

    // Проверяем саму точку выхода у края комнаты и несколько точек вдоль кромки к переднему плану
    const checkYs = [startY, Math.min(bounds.maxY - 2, 72), Math.min(bounds.maxY - 2, 84)];
    const allGateBlocked = checkYs.every(cy => Boolean(this.isFloorPointBlocked(gateX, cy, zone, true)));
    if (allGateBlocked) return true;

    // Проверяем, существует ли вообще путь от текущей позиции Мухыча до свободной точки у этого края
    const openGateY = checkYs.find(cy => !this.isFloorPointBlocked(gateX, cy, zone, true)) ?? startY;
    const path = this.findPathAroundFurniture(this.mukhych.x, this.mukhych.y, gateX, openGateY, zone);
    if (!path || path.length === 0) return true;

    const lastPt = path[path.length - 1];
    if (!lastPt || Math.hypot(lastPt.x - gateX, lastPt.y - openGateY) > 6) {
      return true;
    }

    return false;
  }

  getZoneExitPoint(side, zone = this.mukhych.zone, preferredY = null, angleOverride = null) {
    const bounds = this.getZoneWalkBounds(zone);
    const exitY = Math.min(115, (bounds.maxY || 100) + 12);
    const perspScale = this.getDepthXScale(exitY, zone, side);
    const angle = (zone === 'back' || this.isLookingBack)
      ? 0
      : (angleOverride !== null ? angleOverride : this.cameraAngle);

    const blockedByCam = this.isZoneExitBlockedByCamera(side, angle);
    // Если проход перекрыт камерой — останавливаемся ВНУТРИ экрана у кромки (10% / 90%), чтобы не скрываться за краем
    const targetScreenX = blockedByCam
      ? (side === 'left' ? 10 : 90)
      : (side === 'left' ? -16 : 116);

    const perspectiveX = targetScreenX + angle * 0.375;
    const rawExitX = 50 + (perspectiveX - 50) / perspScale;

    return { x: Number(rawExitX.toFixed(2)), y: exitY };
  }

  // Точка появления за самой кромкой экрана нового фона (чтобы он вышагивал из-за угла, а не телепортировался в кадр)
  getZoneEnterPoint(side, zone, angleOverride = null) {
    const bounds = this.getZoneWalkBounds(zone);
    const enterY = Math.min(110, (bounds.maxY || 100) + 8);
    const perspScale = this.getDepthXScale(enterY, zone, side);
    const angle = (zone === 'back' || this.isLookingBack)
      ? 0
      : (angleOverride !== null ? angleOverride : this.cameraAngle);

    // -14% / 114% — сразу за кромкой кадра нового плана
    const targetScreenX = side === 'left' ? -14 : 114;
    const perspectiveX = targetScreenX + angle * 0.375;
    const rawEnterX = 50 + (perspectiveX - 50) / perspScale;

    return { x: Number(rawEnterX.toFixed(2)), y: enterY };
  }

  startZoneSwitchWalk(side) {
    const zone = this.mukhych.zone;
    const bounds = this.getZoneWalkBounds(zone);
    const exitPt = this.getZoneExitPoint(side, zone);
    const rawGateX = side === 'left' ? (bounds.minX + 2) : (bounds.maxX - 2);
    const gateX = side === 'left'
      ? Math.max(rawGateX, exitPt.x + 4)
      : Math.min(rawGateX, exitPt.x - 4);
    const gateY = Math.max(bounds.minY + 4, Math.min(bounds.maxY - 2, exitPt.y));

    const pathToGate = this.findPathAroundFurniture(this.mukhych.x, this.mukhych.y, gateX, gateY, zone);
    if (!pathToGate || pathToGate.length === 0) {
      this.mukhych.state = 'idle';
      this.renderSprite();
      return;
    }

    pathToGate.push(exitPt);

    const first = pathToGate.shift();
    this.mukhych.waypoints = pathToGate;
    this.mukhych.state = 'walking';
    this.mukhych.switchingZone = true;
    this.mukhych.switchSide = side;
    this.mukhych.switchExitY = exitPt.y;
    this.mukhych.targetX = first.x;
    this.mukhych.targetY = first.y;
  }

  pickNewWalkTarget() {
    if (!this.currentRoom) return;
    if (this.mukhych.state === 'hidden_behind' || this.mukhych.state === 'under_bed') return;

    if (!this.mukhych.zone) this.mukhych.zone = 'front';

    // 1. Специальные действия комнаты (залезть на мебель, слезть и т.д.)
    if (typeof this.currentRoom.pickCustomWalkTarget === 'function') {
      const customTarget = this.currentRoom.pickCustomWalkTarget(this);
      if (customTarget) {
        this.setWalkDestination(customTarget.x, customTarget.y);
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
    // 2.5. Может лечь на свободный пол в любой зоне (передней или задней)
    const now = Date.now();
    if (!this.mukhych.onSurface && now > (this.mukhych.lieCooldownUntil || 0) && Math.random() < 0.08) {
      const marginX = 9;
      const minFloorY = this.mukhych.zone === 'back' ? 20 : 12;
      const bounds = this.getZoneWalkBounds(this.mukhych.zone);

      const safeOnFloor =
        this.mukhych.y >= minFloorY &&
        this.mukhych.y <= (bounds.maxY - 6) &&
        this.mukhych.x >= (bounds.minX + marginX) &&
        this.mukhych.x <= (bounds.maxX - marginX) &&
        !this.isFloorPointBlocked(this.mukhych.x - marginX, this.mukhych.y, this.mukhych.zone, true) &&
        !this.isFloorPointBlocked(this.mukhych.x + marginX, this.mukhych.y, this.mukhych.zone, true);

      if (safeOnFloor) {
        this.mukhych.facing = Math.random() < 0.5 ? 1 : -1;
        this.mukhych.lieCooldownUntil = now + 3 * 60 * 1000;
        this.startLying(this.getDefaultLieDurationMs());
        return;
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

      const sideFurnBlocked = this.isZoneExitBlockedByFurniture(side, this.mukhych.zone);
      const otherFurnBlocked = this.isZoneExitBlockedByFurniture(otherSide, this.mukhych.zone);

      if (sideFurnBlocked && otherFurnBlocked) {
        this.mukhych.zoneSwitchCooldownUntil = Date.now() + 6000;
        const freePt = this.findFreeFloorPoint(this.mukhych.zone);
        this.setWalkDestination(freePt.x, freePt.y);
        return;
      }

      if (sideFurnBlocked && !otherFurnBlocked) {
        side = otherSide;
      } else if (
        !otherFurnBlocked &&
        (this.isZoneExitBlockedByCamera(side) || this.isZoneExitNearlyBlockedByCamera(side)) &&
        !this.isZoneExitBlockedByCamera(otherSide) &&
        !this.isZoneExitNearlyBlockedByCamera(otherSide) &&
        Math.random() < 0.75
      ) {
        side = otherSide;
      }

      this.mukhych.pushingThroughExit = this.decidePushVsRethink(side, false);
      this.startZoneSwitchWalk(side);
      return;
    }

    // 5. Случайная свободная точка на полу (вне любой мебели)
    this.mukhych.switchingZone = false;

    const freePt = this.findFreeFloorPoint(this.mukhych.zone);
    this.setWalkDestination(freePt.x, freePt.y);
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

    if (!footDown && !spinOnOneFoot && !this.mukhych.justStartedWalking) {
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

  // Универсальный предварительный разворот перед любой позой (не меняет текущий state)
  preparePoseTurn(targetDir, targetFacing = null, onReady = null) {
    const needDirChange = this.mukhych.direction !== targetDir;
    const needFacingChange = targetFacing !== null && this.mukhych.facing !== targetFacing;

    if (!needDirChange && !needFacingChange && !this.mukhych.isTurning) {
      if (typeof onReady === 'function') onReady();
      return;
    }

    const mood = window.mukhychBrain?.state?.mood || 'neutral';
    const turnPauseMs = mood === 'extremely_negative' ? 260 : 420;
    this.mukhych.emotionHoldUntil = Date.now() + turnPauseMs + 100;

    if (needDirChange || needFacingChange) {
      this.changeDirection(targetDir, targetFacing);
    }

    setTimeout(() => {
      if (typeof onReady === 'function') onReady();
    }, turnPauseMs);
  }

  // Иерархия уровней позы: 0 (низший) -> 1 (псевдо-низший) -> 2 (средний) -> 3 (высший)
  getCurrentPoseLevel() {
    if (this.mukhych.state === 'lying') return 0;
    if (this.mukhych.state === 'sitting') {
      return this.mukhych.sitStyle === 'squat' ? 2 : 1;
    }
    return 3; // idle / walking
  }

  // Проверка, может ли Мухыч добираться до цели в текущей позе без вставания (задел под ползание)
  canMoveInCurrentPose() {
    const level = this.getCurrentPoseLevel();
    return level === 3; // в будущем сюда легко добавить ползание или гусиный шаг
  }

  // Подбор разрешённого стиля сидения для пола или мебели
  resolveAllowedSitStyle(preferredStyle = 'cute') {
    const groupKey = this.mukhych.onSurface ? 'surface' : 'floor';
    const allowed = this.mukhychSprites?.sittingGroups?.[groupKey] || ['squat'];
    if (allowed.includes(preferredStyle)) return preferredStyle;
    return allowed[0] || 'squat';
  }

  applyPoseLevelStep(level, targetDir, targetFacing) {
    if (level === 0) {
      this.mukhych.state = 'lying';
      this.mukhych.lieFrame = 'stomachIdle';
    } else if (level === 1) {
      this.mukhych.state = 'sitting';
      this.mukhych.sitStyle = this.resolveAllowedSitStyle(this.mukhych.desiredSitStyle || 'cute');
      if (this.mukhych.sitStyle === 'eversit' && (targetDir === 'side' || targetDir === 'back')) {
        this.mukhych.direction = targetDir;
      } else {
        this.mukhych.direction = 'front';
      }
    } else if (level === 2) {
      this.mukhych.state = 'sitting';
      this.mukhych.sitStyle = this.resolveAllowedSitStyle(this.mukhych.desiredSitStyle || 'squat');
      if (targetDir === 'side' || targetDir === 'back' || ['side', 'back'].includes(this.mukhych.direction)) {
        this.mukhych.direction = targetDir || this.mukhych.direction;
      } else {
        this.mukhych.direction = 'front';
      }
    } else {
      this.mukhych.state = 'idle';
      if (targetDir) this.mukhych.direction = targetDir;
      if (targetFacing !== null) this.mukhych.facing = targetFacing;
    }
    this.renderSprite();
  }

  // Реальная высота пояса в % экрана с учётом перспективы (масштаба персонажа на текущей глубине y)
  getScaledHipHeight(level) {
    const baseHip = this.poseHipHeight?.[level] ?? 10;
    const depthFactor = Math.max(0, Math.min(1.3, (this.mukhych.y ?? 0) / 100));
    const p = (this.isLookingBack && this.currentRoom?.backPerspective)
      ? this.currentRoom.backPerspective
      : (this.currentRoom?.perspective || { minScale: 1.0, maxScale: 3.1 });
    const charScale = p.minScale + depthFactor * (p.maxScale - p.minScale);
    return baseHip * charScale;
  }
  // Реальная высота опоры под спрайтом (0 на полу, либо актуальный customLift / liftPercent поверхности)
  getCurrentSupportLift() {
    if (!this.mukhych.onSurface) return 0;
    const surfObj = this.getCurrentSurfaceObject();
    if (!surfObj || !surfObj.surface) return 0;
    return (typeof surfObj.surface.customLift === 'number')
      ? surfObj.surface.customLift
      : (surfObj.surface.liftPercent || 0);
  }

   // Пошаговый переход по лестнице уровней (на полу: 3 <-> 2 <-> 0; на мебели: 3 <-> 2 <-> 1 <-> 0)
  transitionToPose({ targetLevel, targetSurfaceLift = null, skipIntermediate = false, dir = null, facing = null, guard = null, onComplete = null }) {
    if (this.mukhych.isTransitioningPose) return;

    const startLevel = this.getCurrentPoseLevel();
    const desiredDir = dir || this.mukhych.direction || 'front';
    const desiredFacing = facing !== null ? facing : (this.mukhych.facing || 1);

    const currentSupportLift = this.getCurrentSupportLift();
    const seatSurfaceWorld = targetSurfaceLift !== null ? targetSurfaceLift : currentSupportLift;

    // Какие стили сидения разрешены на целевой опоре
    const willBeOnSurface = targetSurfaceLift !== null ? true : this.mukhych.onSurface;
    const allowedSitStyles = this.mukhychSprites?.sittingGroups?.[willBeOnSurface ? 'surface' : 'floor'] || ['squat'];

    const hasEversitNeutral = Boolean(
      Object.values(this.mukhychSprites?.sitting?.eversit?.neutral || {}).some(v => Array.isArray(v) ? v.length > 0 : Boolean(v))
    );

    const stepDir = targetLevel >= startLevel ? 1 : -1;
    const steps = [];

    // Если уже сидим в эмоциональной позе (lvl 1) и решили лечь (lvl 0) — сначала переходим в нейтральный eversit (если он задан)
    if (startLevel === 1 && targetLevel === 0 && this.mukhych.sitStyle !== 'eversit' && hasEversitNeutral) {
      steps.push(1);
    }

    for (let lvl = startLevel + stepDir; stepDir > 0 ? lvl <= targetLevel : lvl >= targetLevel; lvl += stepDir) {
      const isFinal = lvl === targetLevel;
      if (!isFinal) {
        if (skipIntermediate) continue;

        // На проходной ступеньке lvl 1 разрешён ТОЛЬКО нейтральный eversit (пока он пустой — шаг пропускается)
        if (lvl === 1 && !hasEversitNeutral) continue;
        if (lvl === 2 && !allowedSitStyles.includes('squat')) continue;

        const midSupport = (targetSurfaceLift !== null && !this.mukhych.onSurface) ? seatSurfaceWorld : currentSupportLift;
        const midHipWorld = midSupport + this.getScaledHipHeight(lvl);
        if (midHipWorld < seatSurfaceWorld) continue;
      }
      steps.push(lvl);
    }

    this.mukhych.isTransitioningPose = true;
    const mood = window.mukhychBrain?.state?.mood || 'neutral';
    const stepDelay = mood === 'extremely_negative' ? 420 : (mood === 'apathy' ? 1100 : 750);

    const beginSteps = () => {
      let idx = 0;

      const nextStep = () => {
        if (typeof guard === 'function' && !guard()) {
          this.mukhych.isTransitioningPose = false;
          return;
        }
        const lvl = steps[idx];
        const isFinal = idx === steps.length - 1;
        idx++;

        this.mukhych.desiredSitStyle = (!isFinal && lvl === 1) ? 'eversit' : null;

        if (isFinal) {
          this.applyPoseLevelStep(lvl, desiredDir, desiredFacing);
          if (typeof onComplete === 'function') onComplete();
          this.mukhych.isTransitioningPose = false;
          this.renderSprite();
        } else {
          this.applyPoseLevelStep(lvl, desiredDir, desiredFacing);
          this.mukhych.emotionHoldUntil = Date.now() + stepDelay + 120;
          setTimeout(nextStep, stepDelay);
        }
      };

      setTimeout(nextStep, stepDelay);
    };

    if (targetLevel < startLevel) {
      this.preparePoseTurn(desiredDir, desiredFacing, beginSteps);
    } else {
      beginSteps();
    }
  }

  // Единый вход в любую позу через лестницу уровней
  enterPose({ state, sitStyle = 'cute', targetSurfaceLift = null, skipIntermediate = false, dir = null, facing = null, guard = null, onEnter = null }) {
    if (window.mukhychBrain) {
      this.mukhych.mirrorDominant = window.mukhychBrain.shouldMirrorDominant();
    }

    let targetLevel = 3;
    if (state === 'lying') targetLevel = 0;
    else if (state === 'sitting') targetLevel = sitStyle === 'squat' ? 2 : 1;

    this.transitionToPose({
      targetLevel,
      targetSurfaceLift,
      skipIntermediate,
      dir,
      facing,
      guard,
      onComplete: () => {
        if (typeof onEnter === 'function') onEnter();
        this.renderSprite();
      }
    });
  }

  setEmotion(emotionKey, minDurationMs = 5000, invertSide = false) {
    this.mukhych.activeEmotion = emotionKey;
    if (emotionKey) {
      const baseMirror = window.mukhychBrain
        ? window.mukhychBrain.shouldMirrorDominant()
        : false;
      this.mukhych.mirrorDominant = invertSide ? !baseMirror : baseMirror;
      this.mukhych.emotionHoldUntil = Date.now() + minDurationMs;
    } else {
      this.mukhych.mirrorDominant = false;
      this.mukhych.emotionHoldUntil = 0;
    }
    this.renderSprite();
  }

  isEmotionLocked() {
    return Date.now() < (this.mukhych.emotionHoldUntil || 0);
  }

  isZoneExitBlockedByCamera(side, angleOverride = null) {
    if (this.isLookingBack || this.mukhych.zone === 'back') return false;
    const angle = angleOverride !== null ? angleOverride : this.cameraAngle;
    const bounds = this.getZoneWalkBounds('front');
    const wallWorldX = side === 'left' ? bounds.minX : bounds.maxX;
    const checkY = bounds.maxY || 100;
    const perspScale = this.getDepthXScale(checkY, 'front', side);
    const wallPerspX = 50 + (wallWorldX - 50) * perspScale;
    const basePerspX = side === 'left' ? Math.max(-22, wallPerspX) : Math.min(122, wallPerspX);
    const screenX = basePerspX - angle * 0.375;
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
      this.startZoneSwitchWalk(otherSide);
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
      if (this.isEmotionLocked() || this.mukhych.isTransitioningPose || this.mukhych.isDescendingSupport) return;

      if (this.mukhych.state === 'lying') {
        this.updateLyingCycle();
      }
      if (this.mukhych.activeInteraction) {
        this.stepActiveInteraction();
      }

      const canActFromIdle = this.mukhych.state === 'idle' && Math.random() < 0.015;
      const canStandUpFromSit =
        this.mukhych.state === 'sitting' &&
        !this.mukhych.isSittingDown &&
        Date.now() >= (this.mukhych.sitUntil || 0);
      const canStandUpFromLie =
        this.mukhych.state === 'lying' &&
        Date.now() >= (this.mukhych.lieUntil || 0);

      if (!this.mukhych.activeInteraction && (canActFromIdle || canStandUpFromSit || canStandUpFromLie)) {
        if (this.mukhych.onSurface && (canStandUpFromSit || canStandUpFromLie)) {
          this.mukhych.surfaceCooldownUntil = Date.now() + 2 * 60 * 1000;
          this.transitionSupportToFloor({
            onComplete: () => this.pickNewWalkTarget()
          });
          return;
        }
        if (this.getCurrentPoseLevel() < 3) {
          this.transitionToPose({
            targetLevel: 3,
            onComplete: () => this.pickNewWalkTarget()
          });
          return;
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

        const reachRadius = (this.mukhych.waypoints && this.mukhych.waypoints.length > 0) ? 1.1 : 1.2;
        if (dist < reachRadius) {
          if (this.mukhych.waypoints && this.mukhych.waypoints.length > 0) {
            const nextPt = this.mukhych.waypoints.shift();
            this.mukhych.targetX = nextPt.x;
            this.mukhych.targetY = nextPt.y;
            this.renderSprite();
            return;
          }

          if (this.mukhych.switchingZone) {
            const side = this.mukhych.switchSide || (this.mukhych.x < 50 ? 'left' : 'right');
            if (this.isZoneExitBlockedByCamera(side) && window.mukhychStory) {
              window.mukhychStory.handleBlockedPath(this, side);
              this.renderSprite();
              return;
            }

             const nextZone = this.mukhych.zone === 'front' ? 'back' : 'front';
            const oppositeSide = side === 'left' ? 'right' : 'left';
            const enterPt = this.getZoneEnterPoint(oppositeSide, nextZone);

            this.mukhych.switchingZone = false;
            this.mukhych.switchSide = null;
            this.mukhych.switchExitY = null;
            this.mukhych.zoneRethinkCount = 0;
            this.mukhych.maxZoneRethinks = null;
            this.mukhych.onSurface = false;
            this.mukhych.surfaceId = null;
            this.mukhych.zone = nextZone;
            this.mukhych.x = enterPt.x;
            this.mukhych.y = enterPt.y;

            const freePt = this.findFreeFloorPoint(this.mukhych.zone);
            this.mukhych.targetX = freePt.x;
            this.mukhych.targetY = freePt.y;
          } else {
            this.mukhych.state = 'idle';
            this.mukhych.descendingSurface = false;
            this.mukhych.descendingFromZ = null;
            stepDistanceAccum = 0;
            if (!this.handleSurfaceReachTarget() && typeof this.currentRoom.onReachTarget === 'function') {
              this.currentRoom.onReachTarget(this);
            }
          }

          this.renderSprite();
        } else {
          const prevX = this.mukhych.x;
          const prevY = this.mukhych.y;

          const stepX = (dx / dist) * currentSpeed;
          const stepY = (dy / dist) * (currentSpeed * 0.75);
          const nextX = prevX + stepX;
          const nextY = prevY + stepY;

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
            const hit = this.isStepBlocked(prevX, prevY, nextX, nextY, this.mukhych.zone);
            if (hit) {
              const canSlideX = !this.isStepBlocked(prevX, prevY, nextX, prevY, this.mukhych.zone);
              const canSlideY = !this.isStepBlocked(prevX, prevY, prevX, nextY, this.mukhych.zone);

              if (canSlideX && Math.abs(stepX) > 0.01) {
                this.mukhych.x = nextX;
              } else if (canSlideY && Math.abs(stepY) > 0.01) {
                this.mukhych.y = nextY;
               } else {
                const pushSignX = this.mukhych.x < (hit.solid?.centerX ?? 50) ? -0.6 : 0.6;
                const pushSignY = this.mukhych.y < ((hit.solid?.minY + hit.solid?.maxY) / 2) ? -0.6 : 0.6;
                if (!this.isFloorPointBlocked(this.mukhych.x + pushSignX, this.mukhych.y, this.mukhych.zone, true)) {
                  this.mukhych.x += pushSignX;
                } else if (!this.isFloorPointBlocked(this.mukhych.x, this.mukhych.y + pushSignY, this.mukhych.zone, true)) {
                  this.mukhych.y += pushSignY;
                }
                const goalX = this.mukhych.activeInteraction ? this.mukhych.activeInteraction.x : this.mukhych.targetX;
                const goalY = this.mukhych.activeInteraction ? this.mukhych.activeInteraction.y : this.mukhych.targetY;
                this.mukhych.waypoints = [];
                this.mukhych.state = 'idle';
                if (Math.hypot(this.mukhych.x - goalX, this.mukhych.y - goalY) > 1.5) {
                  this.setWalkDestination(goalX, goalY);
                }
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

          // Направление анимации считаем строго по ФАКТИЧЕСКОМУ смещению за кадр
          const moveDx = this.mukhych.x - prevX;
          const moveDy = this.mukhych.y - prevY;
          const nextFacing = Math.abs(moveDx) > 0.01 ? (moveDx > 0 ? -1 : 1) : this.mukhych.facing;
          let nextDir = this.mukhych.direction;

          if (Math.abs(moveDx) >= Math.abs(moveDy) * 0.8) {
            nextDir = 'side';
          } else {
            nextDir = moveDy > 0 ? 'front' : 'back';
          }

          if (!this.mukhych.wasWalkingLastTick) {
            this.mukhych.wasWalkingLastTick = true;
            this.mukhych.justStartedWalking = true;
            this.mukhych.animFrame = this.getStartingWalkFrame(nextDir, nextFacing);
            stepDistanceAccum = 0;
          }

          if (!this.mukhych.isTurning && !this.mukhych.descendingMode) {
            this.changeDirection(nextDir, nextFacing);
          }
          this.mukhych.justStartedWalking = false;

          const currentStepLength = this.mukhych.direction === 'back' ? 2.6 : 4.5;
          stepDistanceAccum += Math.hypot(stepX, stepY);
          if (stepDistanceAccum >= currentStepLength) {
            stepDistanceAccum -= currentStepLength;
            this.mukhych.animFrame++;
            this.renderSprite();
          }
        }
      } else {
        this.mukhych.wasWalkingLastTick = false;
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
  // === УНИВЕРСАЛЬНАЯ МЕХАНИКА ПОВЕРХНОСТЕЙ ===
  // Единый сценарий подхода и действия на поверхности мебели (для игры, сюжета и DEV-консоли)
  goToSurfaceAction(surfaceId, { spot = null, climbMode = 'auto', pose = 'sit', durationMs = null, forceFromFloor = false } = {}) {
    if (!this.currentRoom) return false;
    const collider = this.findFurnitureInRoom(surfaceId);
    if (!collider || !collider.surface) return false;

    const targetZone = collider.side || 'front';
    const wb = collider.surface.walkBounds;
    const sb = collider.solid;
    const { spotKey, cfg } = this.resolveSurfaceSpotConfig(collider, spot);

    // 1. Если Мухыч УЖЕ на этой мебели и не требуется заходить с пола с нуля — действуем сразу на месте
    if (!forceFromFloor && this.mukhych.zone === targetZone && this.mukhych.onSurface && this.mukhych.surfaceId === surfaceId) {
      this.cancelActiveInteraction?.();
      this.mukhych.isTransitioningPose = false;
      this.mukhych.isDescendingSupport = false;
      this.mukhych.climbingReverse = false;
      this.mukhych.isSittingDown = false;
      this.mukhych.pendingSitAfterStep = false;
      this.mukhych.approachingSurfaceId = null;
      this.mukhych.surfaceTask = null;
      this.mukhych.emotionHoldUntil = 0;
      this.mukhych.state = 'idle';
      this.mukhych.sitStyle = null;

      if (pose === 'lie') {
        const lieBounds = this.getSurfacePoseBoundsX(collider, 'lying') || wb;
        const facingDir = this.mukhych.facing === -1 ? 1 : -1;
        this.mukhych.sitSpot = null;
        this.mukhych.lieSpot = spotKey;
        this.mukhych.x = facingDir === -1 ? lieBounds.minX : lieBounds.maxX;
        this.mukhych.y = wb.maxY;
        this.syncSurfaceLocalFromWorld(collider);
        this.startLying(durationMs ?? this.getDefaultLieDurationMs(), 'side', facingDir);
        return true;
      }

      if (pose === 'squat') {
        this.mukhych.sitSpot = spotKey;
        this.enterPose({
          state: 'sitting',
          sitStyle: 'squat',
          dir: 'front',
          onEnter: () => {
            this.mukhych.sitUntil = Date.now() + (durationMs ?? 20000);
          }
        });
        return true;
      }

      this.startSitOnSurface(surfaceId, spotKey);
      return true;
    }

    // 2. Вычисляем свободную точку подхода на полу перед краем этой мебели в её зоне
    const bounds = this.getZoneWalkBounds(targetZone);
    const spanX = wb.maxX - wb.minX;
    const minX = wb.minX + spanX * (cfg?.xRatioMin ?? 0);
    const maxX = wb.minX + spanX * (cfg?.xRatioMax ?? 1);
    const approachX = Math.max(bounds.minX, Math.min(bounds.maxX, minX + Math.random() * Math.max(0, maxX - minX)));
    const approachY = Math.min(bounds.maxY - 4, sb.maxY + this.footPadding.y + 1.5);

    const beginClimbOrSit = () => {
      this.mukhych.sitSpot = spotKey;
      this.mukhych.approachingSurfaceId = surfaceId;
      this.mukhych.approachSeatFromFloor = climbMode === 'direct' ? true : (climbMode === 'climb' ? false : null);
      this.mukhych.surfaceTask = { surfaceId, spot: spotKey, climbMode, pose, durationMs, forced: true };
      this.mukhych.speedMultiplier = 0.65;
      this.handleSurfaceReachTarget();
    };

    // Если уже стоим на полу в нужной зоне рядом с краем мебели — сразу запускаем посадку/подъём
    if (!this.mukhych.onSurface && this.mukhych.zone === targetZone && this.canMoveInCurrentPose() &&
        Math.hypot(this.mukhych.x - approachX, this.mukhych.y - approachY) <= 2.2) {
      beginClimbOrSit();
      return true;
    }

    // Иначе поручаем системе маршрутов встать, слезть с текущей мебели, перейти в нужную зону и подойти к краю
    this.mukhych.speedMultiplier = 0.65;
    this.interactWithObject({
      zone: targetZone,
      x: approachX,
      y: approachY,
      reachDist: 2.0,
      faceDir: 'back',
      holdMs: 0,
      onInteract: () => {
        beginClimbOrSit();
      }
    });
    return true;
  }


  resolveSurfaceSpotConfig(surfObj, requestedSpot = null) {
    const s = surfObj?.surface;
    if (!s) return { spotKey: null, cfg: null };
    const spots = s.spots;
    if (!spots || Object.keys(spots).length === 0) {
      return { spotKey: s.defaultSpot || null, cfg: null };
    }
    if (requestedSpot && spots[requestedSpot]) {
      return { spotKey: requestedSpot, cfg: spots[requestedSpot] };
    }
    const entries = Object.entries(spots);
    const totalWeight = entries.reduce((sum, [, c]) => sum + (c.weight ?? 1), 0);
    let r = Math.random() * totalWeight;
    for (const [key, cfg] of entries) {
      r -= (cfg.weight ?? 1);
      if (r <= 0) return { spotKey: key, cfg };
    }
    const [fallbackKey, fallbackCfg] = entries[0];
    return { spotKey: fallbackKey, cfg: fallbackCfg };
  }

  getSurfaceSeatTarget(surfaceId, spot = null) {
    const collider = this.getActiveFurnitureColliders(this.mukhych.zone).find(c => c.id === surfaceId);
    if (!collider || !collider.surface) return { x: 40, y: 32 };
    const wb = collider.surface.walkBounds;
    const { cfg } = this.resolveSurfaceSpotConfig(collider, spot);

    const spanX = wb.maxX - wb.minX;
    const minX = wb.minX + spanX * (cfg?.xRatioMin ?? 0);
    const maxX = wb.minX + spanX * (cfg?.xRatioMax ?? 1);
    const targetX = minX + Math.random() * Math.max(0, maxX - minX);

    let targetY;
    if (cfg?.yMode === 'back') targetY = wb.minY;
    else if (cfg?.yMode === 'front') targetY = collider.surface.frontSitY ?? wb.maxY;
    else targetY = Math.random() < 0.5 ? wb.minY : wb.maxY;

    return { x: targetX, y: targetY };
  }

  getSurfaceClimbPoint(surfaceId, preferredY = null) {
    const collider = this.getActiveFurnitureColliders(this.mukhych.zone).find(c => c.id === surfaceId);
    if (!collider || !collider.surface) return { x: this.mukhych.x, y: this.mukhych.y };
    const wb = collider.surface.walkBounds;
    const clampedX = Math.max(wb.minX, Math.min(wb.maxX, this.mukhych.x));
    const clampedY = preferredY !== null
      ? Math.max(wb.minY, Math.min(wb.maxY, preferredY))
      : wb.maxY;
    return { x: clampedX, y: clampedY };
  }

  startSitOnSurface(surfaceId, preferredSpot = null) {
    if (!this.mukhych.onSurface || this.mukhych.surfaceId !== surfaceId) return;
    if (this.mukhych.isSittingDown) return;
    if (this.mukhych.state === 'sitting' && this.mukhych.sitStyle !== 'squat') return;

    const collider = this.getActiveFurnitureColliders(this.mukhych.zone).find(c => c.id === surfaceId);
    if (!collider || !collider.surface) return;

    const { spotKey, cfg } = this.resolveSurfaceSpotConfig(collider, preferredSpot || this.mukhych.sitSpot);
    this.mukhych.sitSpot = spotKey;

    const wb = collider.surface.walkBounds;
    const targetY = cfg?.yMode === 'back' ? wb.minY : (collider.surface.frontSitY ?? wb.maxY);
    let targetX = this.mukhych.x;

    if (cfg && (typeof cfg.xRatioMin === 'number' || typeof cfg.xRatioMax === 'number')) {
      const spanX = wb.maxX - wb.minX;
      const zoneMinX = wb.minX + spanX * (cfg.xRatioMin ?? 0);
      const zoneMaxX = wb.minX + spanX * (cfg.xRatioMax ?? 1);
      if (targetX < zoneMinX || targetX > zoneMaxX) {
        targetX = zoneMinX + Math.random() * Math.max(0, zoneMaxX - zoneMinX);
      }
    }

    if (Math.hypot(this.mukhych.x - targetX, this.mukhych.y - targetY) > 1.2) {
      this.mukhych.pendingSitAfterStep = true;
      this.mukhych.sitStyle = null;
      this.mukhych.state = 'walking';
      this.mukhych.targetX = targetX;
      this.mukhych.targetY = targetY;
      return;
    }

    this.mukhych.pendingSitAfterStep = false;
    this.mukhych.isSittingDown = true;

    const spotSeatLift = cfg?.seatLift ?? collider.surface.spotSeatLift?.[spotKey] ?? null;

    this.enterPose({
      state: 'sitting',
      sitStyle: 'cute',
      targetSurfaceLift: spotSeatLift,
      dir: 'front',
      guard: () => {
        if (!this.mukhych.onSurface || this.mukhych.surfaceId !== surfaceId) {
          this.mukhych.isSittingDown = false;
          return false;
        }
        return true;
      },
      onEnter: () => {
        this.mukhych.isSittingDown = false;
        this.mukhych.emotionHoldUntil = 0;

        const now = Date.now();
        const canLongSit = now > (this.mukhych.longSitCooldownUntil || 0);
        if (canLongSit && Math.random() < 0.08) {
          this.mukhych.sitUntil = now + (180 + Math.random() * 180) * 1000;
          this.mukhych.longSitCooldownUntil = now + 2 * 60 * 60 * 1000;
        } else {
          this.mukhych.sitUntil = now + (10 + Math.random() * 15) * 1000;
        }
      }
    });
  }


  getDefaultLieDurationMs() {
    const now = Date.now();
    const canLongLie = now > (this.mukhych.longLieCooldownUntil || 0);
    if (canLongLie && Math.random() < 0.08) {
      this.mukhych.longLieCooldownUntil = now + 2 * 60 * 60 * 1000;
      return (150 + Math.random() * 120) * 1000;
    }
    return (25 + Math.random() * 40) * 1000;
  }

  processSurfaceBehavior(surfaceId) {
    const now = Date.now();
    const canLieNow = now > (this.mukhych.lieCooldownUntil || 0);
    const collider = this.getActiveFurnitureColliders(this.mukhych.zone).find(c => c.id === surfaceId);

    if (!collider) {
      if (this.mukhych.surfaceId === surfaceId) {
        this.mukhych.onSurface = false;
        this.mukhych.surfaceId = null;
        this.mukhych.sitSpot = null;
      }
      this.mukhych.approachingSurfaceId = null;
      this.mukhych.descendingMode = null;
      return null;
    }

    const defaultSpot = collider.surface?.defaultSpot || null;

    if (this.mukhych.onSurface && this.mukhych.surfaceId === surfaceId) {
      if (this.mukhych.state === 'sitting') {
        if (now < (this.mukhych.sitUntil || 0)) return { handled: true, target: null };
        this.mukhych.state = 'idle';
        this.mukhych.sitSpot = null;
        this.mukhych.lieSpot = null;
        this.mukhych.reSitCooldownUntil = now + 25000;
        this.renderSprite();
      }

      if (canLieNow && this.canLieOnSurface(collider) && Math.random() < 0.14) {
        const wb = collider.surface.walkBounds;
        const lieBounds = this.getSurfacePoseBoundsX(collider, 'lying') || wb;
        const facingDir = Math.random() < 0.5 ? 1 : -1;
        this.mukhych.sitSpot = null;
        this.mukhych.lieSpot = defaultSpot;
        this.mukhych.x = facingDir === -1 ? lieBounds.minX : lieBounds.maxX;
        this.mukhych.y = wb.maxY;
        this.syncSurfaceLocalFromWorld(collider);
        this.mukhych.facing = facingDir;
        this.mukhych.lieCooldownUntil = now + 4 * 60 * 1000;
        this.startLying(this.getDefaultLieDurationMs());
        return { handled: true, target: null };
      }

      if (Math.random() < 0.65) {
        this.mukhych.surfaceCooldownUntil = now + 3 * 60 * 1000;
        this.mukhych.zoneSwitchCooldownUntil = now + 8000;
        this.transitionSupportToFloor({
          onComplete: () => this.pickNewWalkTarget()
        });
        return { handled: true, target: null };
      }

      if (now > (this.mukhych.reSitCooldownUntil || 0) && Math.random() < 0.40) {
        this.startSitOnSurface(surfaceId);
        return { handled: true, target: null };
      }

      this.mukhych.sitSpot = defaultSpot;
      return { handled: true, target: this.getSurfaceSeatTarget(surfaceId, defaultSpot) };
    }

    if (!this.mukhych.onSurface && canLieNow && Math.random() < 0.05) {
      const marginX = 14;
      const minFloorY = this.mukhych.zone === 'back' ? 22 : 16;
      const p = (this.mukhych.zone === 'back' && this.currentRoom.backPerspective)
        ? this.currentRoom.backPerspective
        : this.currentRoom.perspective;
      const depth = Math.max(0, Math.min(1.3, this.mukhych.y / 100));
      const approxScale = (p.minScale + depth * (p.maxScale - p.minScale)) * 1.28;
      const approxBottom = p.floorTopPercent - depth * (p.floorTopPercent - p.floorBottomPercent) - 16.5 * approxScale;

      const safeOnFloor =
        approxBottom >= -18 &&
        this.mukhych.y >= minFloorY &&
        this.mukhych.x >= 26 &&
        this.mukhych.x <= 74 &&
        !this.isFloorPointBlocked(this.mukhych.x - marginX, this.mukhych.y, this.mukhych.zone, true) &&
        !this.isFloorPointBlocked(this.mukhych.x + marginX, this.mukhych.y, this.mukhych.zone, true);

      if (safeOnFloor) {
        const facingDir = Math.random() < 0.5 ? 1 : -1;
        this.mukhych.lieCooldownUntil = now + 3 * 60 * 1000;
        this.startLying(this.getDefaultLieDurationMs(), 'side', facingDir);
        return { handled: true, target: null };
      }
    }

    if (now > (this.mukhych.surfaceCooldownUntil || 0) && Math.random() < 0.15) {
      const sb = collider.solid;
      const wb = collider.surface.walkBounds;
      const bounds = this.getZoneWalkBounds(this.mukhych.zone);
      this.mukhych.approachingSurfaceId = surfaceId;
      this.mukhych.approachSeatFromFloor = Math.random() >= 0.05;
      this.mukhych.speedMultiplier = 0.65;

      const approachX = wb.minX + Math.random() * (wb.maxX - wb.minX);
      return {
        handled: true,
        target: {
          x: Math.max(bounds.minX, Math.min(bounds.maxX, approachX)),
          y: Math.min(bounds.maxY - 4, sb.maxY + this.footPadding.y + 1.5)
        }
      };
    }

    return null;
  }


  handleSurfaceReachTarget() {
    if (this.mukhych.pendingSitAfterStep) {
      this.mukhych.pendingSitAfterStep = false;
      if (this.mukhych.surfaceId) this.startSitOnSurface(this.mukhych.surfaceId);
      return true;
    }

    if (this.mukhych.approachingSurfaceId) {
      const surfId = this.mukhych.approachingSurfaceId;
      const targetZone = this.mukhych.zone;
      const rawFloorFlag = this.mukhych.approachSeatFromFloor;
      const task = this.mukhych.surfaceTask;
      this.mukhych.approachingSurfaceId = null;
      this.mukhych.approachSeatFromFloor = null;
      this.mukhych.surfaceTask = null;
      this.mukhych.switchingZone = false;
      this.mukhych.speedMultiplier = 1.0;
      this.mukhych.state = 'idle';

      const collider = this.getActiveFurnitureColliders(targetZone).find(c => c.id === surfId);
      if (!collider || !collider.surface) {
        this.renderSprite();
        return true;
      }

      if (collider.solid) {
        const clampedX = Math.max(collider.solid.minX, Math.min(collider.solid.maxX, this.mukhych.x));
        const clampedY = Math.max(collider.solid.minY, Math.min(collider.solid.maxY, this.mukhych.y));
        if (Math.hypot(this.mukhych.x - clampedX, this.mukhych.y - clampedY) > 5.5) {
          this.renderSprite();
          return true;
        }
      }

      const requestedSpot = task?.spot ?? this.mukhych.sitSpot;
      const { spotKey, cfg } = this.resolveSurfaceSpotConfig(collider, requestedSpot);
      const allowsDirect = cfg ? (cfg.allowDirectFloorSit !== false) : true;
      const wantClimbOnly = task?.climbMode === 'climb' || task?.pose === 'lie' || task?.pose === 'squat';
      const sitDirectlyFromFloor = !wantClimbOnly && allowsDirect && (typeof rawFloorFlag === 'boolean' ? rawFloorFlag : (Math.random() >= 0.05));
      const defaultSpot = collider.surface.defaultSpot || spotKey;
      const finalSpot = spotKey || defaultSpot;

      if (sitDirectlyFromFloor) {
        const wb = collider.surface.walkBounds;
        const seatX = Math.max(wb.minX, Math.min(wb.maxX, this.mukhych.x));
        const seatY = collider.surface.frontSitY ?? wb.maxY;

        this.mukhych.isSittingDown = true;
        this.mukhych.sitUntil = Date.now() + 20000;

        this.preparePoseTurn('front', null, () => {
          this.mukhych.onSurface = true;
          this.mukhych.surfaceId = surfId;
          this.mukhych.sitSpot = finalSpot;
          this.mukhych.x = seatX;
          this.mukhych.y = seatY;
          this.syncSurfaceLocalFromWorld(collider);
          this.applyPoseLevelStep(1, 'front', this.mukhych.facing);
          this.mukhych.isSittingDown = false;
          this.mukhych.emotionHoldUntil = 0;
          this.mukhych.sitUntil = Date.now() + (task?.durationMs ?? (12 + Math.random() * 18) * 1000);
        });
        return true;
      }

      this.mukhych.mirrorDominant = window.mukhychBrain ? window.mukhychBrain.shouldMirrorDominant() : false;
      this.mukhych.direction = 'back';
      this.mukhych.state = 'climbing';
      this.mukhych.climbingReverse = false;
      this.mukhych.animFrame = 0;
      this.mukhych.emotionHoldUntil = Date.now() + 2600;
      this.renderSprite();

      setTimeout(() => {
        if (this.mukhych.zone !== targetZone || this.mukhych.state !== 'climbing') return;
        this.mukhych.animFrame = 1;
        this.renderSprite();
      }, 650);

      setTimeout(() => {
        if (this.mukhych.zone !== targetZone || this.mukhych.state !== 'climbing') return;
        const climbPt = this.getSurfaceClimbPoint(surfId);
        this.mukhych.switchingZone = false;
        this.mukhych.descendingMode = null;
        this.mukhych.onSurface = true;
        this.mukhych.surfaceId = surfId;
        this.mukhych.sitSpot = finalSpot;
        this.mukhych.x = climbPt.x;
        this.mukhych.y = climbPt.y;
        this.syncSurfaceLocalFromWorld();

        this.mukhych.state = 'sitting';
        this.mukhych.sitStyle = 'squat';
        this.mukhych.direction = 'back';
        this.mukhych.sitUntil = Date.now() + 15000;
        this.renderSprite();

        setTimeout(() => {
          if (this.mukhych.zone !== targetZone || !this.mukhych.onSurface || this.mukhych.surfaceId !== surfId) return;
          this.mukhych.emotionHoldUntil = 0;

          if (task?.pose === 'lie') {
            this.goToSurfaceAction(surfId, { spot: finalSpot, pose: 'lie', durationMs: task.durationMs });
            return;
          }
          if (task?.pose === 'squat') {
            this.goToSurfaceAction(surfId, { spot: finalSpot, pose: 'squat', durationMs: task.durationMs });
            return;
          }

          if (!task?.forced) {
            const freshCol = this.getActiveFurnitureColliders(targetZone).find(c => c.id === surfId);
            const freshSpot = freshCol?.surface?.spots?.[this.mukhych.sitSpot];
            if (freshSpot && (typeof freshSpot.xRatioMin === 'number' || typeof freshSpot.xRatioMax === 'number') && freshCol?.surface?.walkBounds) {
              const wb = freshCol.surface.walkBounds;
              const spanX = wb.maxX - wb.minX;
              const zMin = wb.minX + spanX * (freshSpot.xRatioMin ?? 0);
              const zMax = wb.minX + spanX * (freshSpot.xRatioMax ?? 1);
              if ((this.mukhych.x < zMin || this.mukhych.x > zMax) && Math.random() < 0.30) {
                this.mukhych.sitSpot = defaultSpot;
              }
            }
          }
          this.startSitOnSurface(surfId, this.mukhych.sitSpot);
        }, 700);
      }, 1300);
      return true;
    }

    if (this.mukhych.descendingMode) {
      const way = this.mukhych.descendingMode;
      this.mukhych.descendingMode = null;
      this.mukhych.state = 'idle';
      this.changeDirection(way);
      this.showSubtitle('[ЗАГЛУШКА: Мухыч слезает с мебели]');
      this.mukhych.emotionHoldUntil = Date.now() + 1400;
      this.renderSprite();
      return true;
    }

    return false;
  }


  renderRoomFurniture(room, containerId = 'roomPropsLayer') {
    const roomLayer = document.getElementById('gameViewport');
    if (!roomLayer || !room || !room.furnitureVisuals) return;

    let container = document.getElementById(containerId);
    if (!container) {
      container = document.createElement('div');
      container.id = containerId;
      container.style.cssText = 'position:absolute; inset:0; pointer-events:none;';
      roomLayer.appendChild(container);
    }

    const isBack = Boolean(this.isLookingBack);

    for (const [id, cfg] of Object.entries(room.furnitureVisuals)) {
      const itemState = room.state?.items?.find(i => i.id === id);
      const domId = `roomFurn_${room.id}_${id}`;
      let el = document.getElementById(domId);

      if (!itemState || itemState.status !== 'in_room') {
        if (el) el.remove();
        continue;
      }

      const sideMatch = (cfg.side === 'back') === isBack;
      const off = this.getFurnitureOffset(id, room);
      const cx = cfg.x + off.dx;
      const cy = cfg.y + off.dy;
      const depth = cy / 100;
      const p = isBack ? (room.backPerspective || room.perspective) : room.perspective;
      const bottomPos = p.floorTopPercent - depth * (p.floorTopPercent - p.floorBottomPercent);

      const col = this.buildFurnitureCollider(room, id, cfg, itemState.status);
      const zIdx = col ? col.zIndex : 37;
      const scale = col?.visualScale ?? 1;

      if (!el) {
        el = document.createElement('div');
        el.id = domId;
        container.appendChild(el);
      }

      el.style.cssText = [
        'position: absolute;',
        `left: ${cx}%;`,
        `bottom: ${bottomPos}%;`,
        `width: ${cfg.width};`,
        `height: ${cfg.height};`,
        'transform-origin: bottom center;',
        `transform: translateX(-50%) scale(${scale});`,
        'transition: left 0.35s cubic-bezier(0.2, 1.4, 0.4, 1), bottom 0.35s ease, transform 0.35s ease;',
        `z-index: ${zIdx};`,
        `display: ${sideMatch ? 'flex' : 'none'};`,
        'align-items: flex-end;',
        'justify-content: center;'
      ].join(' ');

      if (this.checkAsset(cfg.sprite)) {
        if (!el.querySelector('img')) {
          el.innerHTML = `<img src="${cfg.sprite}" style="width:100%; height:100%; object-fit:contain;" alt="${id}">`;
        }
      } else if (!el.dataset.placeholderSet) {
        el.dataset.placeholderSet = '1';
        el.innerHTML = `<div style="width:100%; height:70%; border:2px dashed #5c5449; background:rgba(24,22,20,0.65); color:#a89984; display:flex; align-items:center; justify-content:center; font-size:12px;">[${id.toUpperCase()}]</div>`;
      }
    }
  }

  // Подменяет _r <-> _l для боковых спрайтов (кроме ходьбы walk_) при повороте вправо
  resolveHandedSidePath(path) {
    if (!path) return path;
    const cleanName = path.split('/').pop().replace(/\.[^/.]+$/, '');

    // Ходьбу не подменяем — там по очереди шагают обе ноги
    if (cleanName.startsWith('walk_')) return path;

    // Работает строго только для файлов со словом side
    if (!cleanName.includes('side')) return path;

    const match = path.match(/^(.*_)(l|r)(\.[a-zA-Z0-9]+)$/);
    if (!match) return path;

    const [, prefix, fileHand, ext] = match;
    const isFlippedRight = this.mukhych.facing === -1;

    // Если Мухыч лежит — сохраняем ту ногу, которая указана в кадре (l или r), просто учитывая поворот тела
    if (this.mukhych.state === 'lying') {
      if (!isFlippedRight) return path;
      const swappedLetter = fileHand === 'l' ? 'r' : 'l';
      const swappedPath = `${prefix}${swappedLetter}${ext}`;
      return this.checkAsset(swappedPath) ? swappedPath : path;
    }

    // Для остальных боковых поз (эмоции, действия рукой) — ориентируемся на ведущую руку
    const wantLeftHand = typeof this.mukhych.mirrorDominant === 'boolean'
      ? this.mukhych.mirrorDominant
      : (window.mukhychBrain ? window.mukhychBrain.shouldMirrorDominant() : false);

    const neededLetter = isFlippedRight
      ? (wantLeftHand ? 'r' : 'l')
      : (wantLeftHand ? 'l' : 'r');

    if (neededLetter === fileHand) return path;

    const swappedPath = `${prefix}${neededLetter}${ext}`;
    return this.checkAsset(swappedPath) ? swappedPath : path;
  }

  // Единая система отзеркаливания по названию файла
  resolveSpriteFlipX(path) {
    if (!path) return 1;
    const cleanName = path.split('/').pop().replace(/\.[^/.]+$/, '');

    // 1. Любой боковой спрайт (содержит 'side') зеркалится ТОЛЬКО от поворота тела (facing)
    if (cleanName.includes('side')) {
      return this.mukhych.facing;
    }

    // 2. Спрайт с ведущей стороной (_d) — нарисован под правшу, зеркалится по ведущей руке
    if (/_d$/.test(cleanName)) {
      const useLeft = typeof this.mukhych.mirrorDominant === 'boolean'
        ? this.mukhych.mirrorDominant
        : (window.mukhychBrain ? window.mukhychBrain.shouldMirrorDominant() : false);
      return useLeft ? -1 : 1;
    }

    // 3. Ходьба анфас/спиной и нейтральные позы без метки НИКОГДА не зеркалятся
    return 1;
  }

  // Определяет стартовый кадр шага, чтобы начинать ходьбу с ведущей ноги (_r или _l)
  getStartingWalkFrame(dir, facing = this.mukhych.facing) {
    const frames = this.mukhychSprites.walk?.[dir];
    if (!frames || frames.length === 0) return 0;

    const useLeftFoot = window.mukhychBrain
      ? window.mukhychBrain.shouldMirrorDominant()
      : false;

    const isSideFlippedRight = dir === 'side' && facing === -1;
    const neededLetter = isSideFlippedRight
      ? (useLeftFoot ? 'r' : 'l')
      : (useLeftFoot ? 'l' : 'r');

    const preferredSuffix = `_${neededLetter}`;
    const idx = frames.findIndex(path => {
      const cleanName = path.split('/').pop().replace(/\.[^/.]+$/, '');
      return cleanName.endsWith(preferredSuffix);
    });

    return idx !== -1 ? idx : 0;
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
      spriteEl.style.width = this.mukhych.state === 'lying' ? '46vh' : '38vh';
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
    }

    if (surfObj && surfObj.surface && surfObj.surface.rotationDeg) {
      const rad = (surfObj.surface.rotationDeg * Math.PI) / 180;
      const localX = this.mukhych.surfaceLocalX || 0;
      surfaceLift -= localX * Math.sin(rad) * 1.6;
    }

    const poseKey = this.mukhych.state === 'lying'
      ? (this.mukhych.onSurface ? 'lyingSurface' : 'lyingFloor')
      : (this.mukhych.state === 'sitting'
          ? (this.mukhych.sitStyle === 'squat' ? 'squat' : 'sitting')
          : null);
    const devTune = (poseKey && window.mukhychDevPoseTune?.[poseKey]) || null;
    const poseScalePresets = {
      lyingFloor: 1.0,
      lyingSurface: 0.88,
      sitting: 1,
      squat: 1
    };
    const poseBottomPerScale = {
      lyingFloor: -11.5,
      lyingSurface: -1.5,
      sitting: 0,
      squat: 0
    };

    const dir = this.mukhych.direction;
    const baseScale = p.minScale + depthFactor * (p.maxScale - p.minScale);
    let poseScaleMult = devTune ? devTune.scaleMult : (poseKey ? poseScalePresets[poseKey] : 1);

    // Авто-компенсация горизонтального спрайта по росту (если картинка шире, чем выше)
    if (this.mukhych.state === 'lying' && !devTune) {
      const lieImg = this.imageCache[this.mukhychSprites.lying[this.mukhych.lieFrame || 'stomachIdle']];
      if (lieImg && lieImg.naturalWidth > 0 && lieImg.naturalHeight > 0 && lieImg.naturalWidth > lieImg.naturalHeight) {
        const aspectBoost = (lieImg.naturalWidth / lieImg.naturalHeight) * 0.72;
        poseScaleMult = aspectBoost;
      }
    }

    const scale = baseScale * poseScaleMult;

    const baseBottomFix = poseKey ? poseBottomPerScale[poseKey] * scale : 0;
    const poseBottomFix = devTune ? (baseBottomFix + devTune.bottomFix) : baseBottomFix;
    const bottomPos = p.floorTopPercent - depthFactor * (p.floorTopPercent - p.floorBottomPercent) + surfaceLift + poseBottomFix;
    const perspectiveX = 50 + (this.mukhych.x - 50) * this.getDepthXScale(this.mukhych.y, this.mukhych.zone, this.mukhych.x);

    const cameraShiftX = this.isLookingBack ? 0 : (-this.cameraAngle * 0.375);
    spriteEl.style.left = `${perspectiveX + cameraShiftX}%`;
    spriteEl.style.bottom = `${bottomPos}%`;

    let zIndex = this.getDepthZIndex(this.mukhych.y);
    if (surfObj && surfObj.zIndex) {
      zIndex = surfObj.zIndex + 5;
    } else if (this.mukhych.descendingSurface && this.mukhych.descendingFromZ) {
      zIndex = Math.max(zIndex, this.mukhych.descendingFromZ + 5);
    } else {
      this.mukhych.descendingSurface = false;
      this.mukhych.descendingFromZ = null;
    }

    spriteEl.style.zIndex = zIndex;
    spriteEl.style.transformOrigin = 'bottom center';

    let frames = [];

    if (this.mukhych.state === 'sitting') {
      const sitType = this.mukhych.sitStyle || 'cute';
      let sitEntry = this.mukhychSprites.sitting[sitType] || this.mukhychSprites.sitting.cute;
      if (sitEntry && !Array.isArray(sitEntry) && sitEntry.neutral) {
        sitEntry = sitEntry.neutral;
      }
      if (Array.isArray(sitEntry)) {
        this.mukhych.direction = 'front';
        frames = sitEntry;
      } else {
        const dirFrames = sitEntry?.[this.mukhych.direction] || sitEntry?.front;
        if (Array.isArray(dirFrames) && dirFrames.length > 0) {
          this.mukhych.direction = sitEntry?.[this.mukhych.direction] ? this.mukhych.direction : 'front';
          frames = dirFrames;
        } else {
          this.mukhych.direction = 'front';
          frames = this.mukhychSprites.sitting.cute;
        }
      }
    } else if (this.mukhych.state === 'lying') {
      const lieKey = this.mukhych.lieFrame || 'stomachIdle';
      const liePath = this.mukhychSprites.lying[lieKey] || this.mukhychSprites.lying.stomachIdle;
      frames = [liePath];
    } else if (this.mukhych.state === 'climbing') {
      const baseClimb = this.mukhychSprites.climbing?.[dir] || this.mukhychSprites.climbing?.back || [];
      const climbFrames = this.mukhych.climbingReverse ? [...baseClimb].reverse() : baseClimb;
      frames = climbFrames.length ? climbFrames : this.mukhychSprites.idle.back;
    } else if (this.mukhych.isTurning) {
      frames = this.mukhychSprites.walk[dir]?.length ? this.mukhychSprites.walk[dir] : this.mukhychSprites.walk.side;
    } else if (this.mukhych.state === 'idle') {
      if (this.mukhych.activeEmotion) {
        const emoPath = this.mukhychSprites.emotions[this.mukhych.activeEmotion];
        if (emoPath) {
          frames = [emoPath];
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

    const rawPath = frames[this.mukhych.animFrame % frames.length];
    const currentPath = this.resolveHandedSidePath(rawPath);
    const flipX = this.resolveSpriteFlipX(currentPath);

    let strideTranslateY = 0;
    let strideScaleYMult = 1;
    if (this.mukhych.state === 'walking' && (dir === 'front' || dir === 'back')) {
      if (currentPath.includes('walk_back_1') || currentPath.includes('walk_back_3')) {
        strideTranslateY = this.walkStrideFix.backSwing + 3.0;
      } else if (currentPath.includes('walk_back_')) {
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
