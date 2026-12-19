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
        tiltHand: 'assets/emotions/idle%20front/idle_front_tilt_hand.png'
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
        squat: ['assets/emotions/sit/squat.png'],
        cute: ['assets/emotions/sit/sit_cute_1.png']
      }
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
      onSurface: false
    };

    this.loadedAssets = {};
    this.imageCache = {}; // Держим декодированные картинки в RAM, чтобы iOS Safari не моргал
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

    this.renderSprite();
  }

   preloadAllSprites() {
    const allPaths = [
      ...Object.values(this.mukhychSprites.idle).flat(),
      ...Object.values(this.mukhychSprites.emotions),
      ...Object.values(this.mukhychSprites.walk).flat(),
      ...Object.values(this.mukhychSprites.sitting).flat(),
      'assets/bedroom/BG/room_bg.png',
      'assets/bedroom/BG/room_back.png',
      'assets/bedroom/base%20Furniture/sofa.png'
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
      if (bgEl) {
        bgEl.style.display = 'block';
      }
    } else {
      this.cameraAngle += delta;

      if (this.cameraAngle > 100 || this.cameraAngle < -100) {
        this.isLookingBack = true;
        if (backEl) backEl.style.display = 'none';
        if (bgEl) bgEl.style.display = 'none';
        if (backBg) {
          backBg.style.display = 'block';
        }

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
    const sub = document.getElementById('gameSubtitle');
    if (sub) {
      sub.textContent = text;
      sub.style.opacity = '1';
      clearTimeout(this.subTimer);
      this.subTimer = setTimeout(() => { sub.style.opacity = '0'; }, 3500);
    }
  }

    pickNewWalkTarget() {
    if (!this.currentRoom) return;
    if (this.mukhych.state === 'hidden_behind' || this.mukhych.state === 'under_bed') return;

    if (!this.mukhych.zone) this.mukhych.zone = 'front';

    if (Math.random() < 0.4) {
      this.mukhych.state = 'idle';
      return;
    }

 const canSwitchZone = Date.now() > (this.mukhych.zoneSwitchCooldownUntil || 0);
 if (!this.mukhych.onSurface && canSwitchZone && Math.random() < 0.30) {
   this.mukhych.state = 'walking';
   this.mukhych.switchingZone = true;

   // Даём комнате заранее знать о переходе (для будущего планирования прыжка на диван)
   if (typeof this.currentRoom.pickCustomWalkTarget === 'function') {
     this.currentRoom.pickCustomWalkTarget(this);
   }

      const side = window.mukhychBrain
        ? window.mukhychBrain.pickApproachSide(this.mukhych.x)
        : (Math.random() < 0.5 ? 'left' : 'right');

      this.mukhych.switchSide = side;
      this.mukhych.targetX = side === 'left' ? -14 : 114;
      this.mukhych.targetY = 128;
      return;
 }


    this.mukhych.switchingZone = false;
    this.mukhych.pathBlockCount = 0;
    this.mukhych.maxBlockAttempts = null;
    const isBackZone = this.mukhych.zone === 'back';

    const bounds = (isBackZone && this.currentRoom.backWalkBounds)
      ? this.currentRoom.backWalkBounds
      : (this.currentRoom.walkBounds || { minX: 18, maxX: 82, minY: 0, maxY: 100 });

    let tx = Math.floor(Math.random() * (bounds.maxX - bounds.minX)) + bounds.minX;
    let ty = Math.floor(Math.random() * (bounds.maxY - bounds.minY)) + bounds.minY;

    if (!this.mukhych.onSurface && typeof this.currentRoom.isPointBlocked === 'function') {
      let guard = 0;
      while (this.currentRoom.isPointBlocked(tx, ty, this.mukhych.zone) && guard < 15) {
        tx = Math.floor(Math.random() * (bounds.maxX - bounds.minX)) + bounds.minX;
        ty = Math.floor(Math.random() * (bounds.maxY - bounds.minY)) + bounds.minY;
        guard++;
      }
    }

    this.mukhych.state = 'walking';
    this.mukhych.targetX = tx;
    this.mukhych.targetY = ty;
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
    // Если нога в воздухе: с вероятностью 55% быстро крутится на одной ноге (как в танце),
    // иначе сначала ставит вторую ногу на пол (idle) и поворачивается спокойно
       const mood = window.mukhychBrain?.state?.mood || 'neutral';
    // Заготовка вероятности резкого поворота на одной ноге по настроениям (потом настроишь точные проценты)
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
      this.mukhych.animFrame = 2; // Ставим обе ноги на пол (кадр idle в цикле шага)
    }

    const isAngry = window.mukhychBrain?.state?.mood === 'extremely_negative';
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
  // Запускает любую эмоцию/позу из папки emotions и фиксирует её минимум на minDurationMs (по умолчанию 5 сек)
  setEmotion(emotionKey, minDurationMs = 5000) {
    this.mukhych.activeEmotion = emotionKey;
    this.mukhych.emotionHoldUntil = emotionKey ? (Date.now() + minDurationMs) : 0;
    this.renderSprite();
  }

  isEmotionLocked() {
    return Date.now() < (this.mukhych.emotionHoldUntil || 0);
  }
  isZoneExitBlockedByCamera(side) {
    if (this.isLookingBack || this.mukhych.zone === 'back') return false;
    const depthFactor = Math.max(0, Math.min(1.3, this.mukhych.y / 100));
    const perspectiveX = 50 + (this.mukhych.x - 50) * (0.55 + 0.45 * depthFactor);
    const screenX = perspectiveX - this.cameraAngle * 0.375;
    return (side === 'left' && screenX > -6) || (side === 'right' && screenX < 106);
  }

  startLoop() {
    let idleTick = 0;
    let stepDistanceAccum = 0;
    const stepLength = 4.5;

    setInterval(() => {
      if (!this.currentRoom) return;
      if (!this.mukhych.zone) this.mukhych.zone = 'front';
      // Пока Мухыч держит любую эмоцию/позу из папки emotions (минимум 5 сек) — он не срывается с места и не крутится
      if (this.isEmotionLocked()) {
        return;
      }

       if (this.mukhych.state === 'idle' && Math.random() < 0.015) {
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
            this.mukhych.onSurface = false;
            this.mukhych.zone = this.mukhych.zone === 'front' ? 'back' : 'front';
            this.mukhych.x = side === 'left' ? 92 : 8;
            this.mukhych.y = 118;

            const nextBounds = this.mukhych.zone === 'back'
              ? (this.currentRoom.backWalkBounds || { minX: 25, maxX: 75, minY: 10, maxY: 85 })
              : (this.currentRoom.walkBounds || { minX: 18, maxX: 82, minY: 0, maxY: 95 });

            let tx = Math.floor(Math.random() * (nextBounds.maxX - nextBounds.minX)) + nextBounds.minX;
            let ty = Math.floor(Math.random() * (nextBounds.maxY - nextBounds.minY)) + nextBounds.minY;

            if (typeof this.currentRoom.isPointBlocked === 'function') {
              let guard = 0;
              while (this.currentRoom.isPointBlocked(tx, ty, this.mukhych.zone) && guard < 20) {
                tx = Math.floor(Math.random() * (nextBounds.maxX - nextBounds.minX)) + nextBounds.minX;
                ty = Math.floor(Math.random() * (nextBounds.maxY - nextBounds.minY)) + nextBounds.minY;
                guard++;
              }
            }

            this.mukhych.targetX = tx;
            this.mukhych.targetY = ty;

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

          this.mukhych.x += stepX;
          this.mukhych.y += stepY;

          if (!this.mukhych.onSurface && !this.mukhych.descendingSurface && typeof this.currentRoom.isPointBlocked === 'function') {
            if (this.currentRoom.isPointBlocked(this.mukhych.x, this.mukhych.y, this.mukhych.zone)) {
              this.mukhych.x -= stepX * 2;
              this.mukhych.y -= stepY * 2;
              this.pickNewWalkTarget();
              // Не даём ему зависнуть в idle прямо на углу мебели — сразу идём к свободной точке
              if (this.mukhych.state === 'idle') {
                const b = this.currentRoom.backWalkBounds || { minX: 30, maxX: 75, minY: 55, maxY: 88 };
                this.mukhych.state = 'walking';
                this.mukhych.targetX = b.maxX - 5;
                this.mukhych.targetY = b.maxY - 5;
              }
              return;
            }
          }

          stepDistanceAccum += Math.hypot(stepX, stepY);
          if (stepDistanceAccum >= stepLength) {
            stepDistanceAccum -= stepLength;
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
            const baseTiltChance = 0.0025; // Базовый шанс 0.25% (~раз в 20-25 минут)
            const baseHandChance = 0.45;   // Шанс поднять руку после наклона
            const now = Date.now();

            if (this.mukhych.activeEmotion === 'tilt') {
              if (Math.random() < baseHandChance) {
                this.setEmotion('tiltHand', 5000); // Держим руку минимум 5 секунд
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
                this.setEmotion('tilt', 5000); // Держим наклон минимум 5 секунд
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

    const surfaceLift = (typeof this.currentRoom.getSurfaceLift === 'function')
      ? this.currentRoom.getSurfaceLift(this)
      : 0;

    const bottomPos = p.floorTopPercent - depthFactor * (p.floorTopPercent - p.floorBottomPercent) + surfaceLift;
    const scale = p.minScale + depthFactor * (p.maxScale - p.minScale);
    const perspectiveX = 50 + (this.mukhych.x - 50) * (0.55 + 0.45 * depthFactor);

    const cameraShiftX = this.isLookingBack ? 0 : (-this.cameraAngle * 0.375);
    spriteEl.style.left = `${perspectiveX + cameraShiftX}%`;
    spriteEl.style.bottom = `${bottomPos}%`;
    spriteEl.style.zIndex = Math.round(10 + depthFactor * 50 + (this.mukhych.onSurface ? 25 : 0));
    spriteEl.style.transformOrigin = 'bottom center';

    let frames = [];
    let forceFlipX = null;
    const dir = this.mukhych.direction;

        if (this.mukhych.state === 'sitting') {
      this.mukhych.direction = 'front';
      const sitType = this.mukhych.sitStyle || 'cute';
      frames = this.mukhychSprites.sitting[sitType] || this.mukhychSprites.sitting.cute;
    } else if (this.mukhych.isTurning) {
      frames = this.mukhychSprites.walk[dir]?.length ? this.mukhychSprites.walk[dir] : this.mukhychSprites.walk.side;
    } else if (this.mukhych.state === 'idle') {
      if (dir === 'front' && this.mukhych.activeEmotion) {
        const emoPath = this.mukhychSprites.emotions[this.mukhych.activeEmotion];
        if (emoPath) {
          frames = [emoPath];
          const hand = window.mukhychBrain?.state?.handedness || 'right';
          if (hand === 'right') {
            forceFlipX = -1;
          } else if (hand === 'left') {
            forceFlipX = 1;
          } else {
            forceFlipX = Math.random() < 0.5 ? -1 : 1;
          }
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
    const isSideSprite = (currentPath.includes('walk_') && !currentPath.includes('walk_back_') && !currentPath.includes('walk_front_')) || currentPath.includes('idle_side');
    const flipX = forceFlipX !== null ? forceFlipX : (isSideSprite ? this.mukhych.facing : 1);

    spriteEl.style.transform = `translateX(-50%) scale(${scale * flipX}, ${scale})`;

    if (this.checkAsset(currentPath)) {
      spriteEl.classList.remove('placeholder-sprite');
      let imgEl = spriteEl.querySelector('img');
      if (!imgEl) {
        spriteEl.innerHTML = '';
        imgEl = document.createElement('img');
        imgEl.alt = 'Мухыч';
        spriteEl.appendChild(imgEl);
      }
      if (imgEl.getAttribute('src') !== currentPath) {
        imgEl.src = currentPath;
      }
    } else {
      spriteEl.classList.add('placeholder-sprite');
      const actionText = this.mukhych.state === 'walking' ? 'ИДЁТ' : 'СТОИТ';
      spriteEl.innerHTML = `
        <div style="transform: scaleX(${flipX}); text-align:center;">
          <b>[МУХЫЧ]</b><br>
          <small>${actionText} (${dir})</small><br>
          <span style="font-size:10px; opacity:0.7;">${currentPath}</span>
        </div>
      `;
    }
  }
}

window.mukhychWorld = new MukhychWorld();
