class MukhychWorld {
  constructor() {
    this.rooms = {};
    this.currentRoom = null;
    this.cameraAngle = 0;
    this.isLookingBack = false;
    this.mukhychSprites = {
      idle: {
        front: ['assets/idle_front.png'],
        side: ['assets/idle_side.png'],
        back: ['assets/idle_back.png']
      },
      walk: {
        side: [
          'assets/walk_1.png',
          'assets/walk_2.png',
          'assets/idle_side.png',
          'assets/walk_3.png',
          'assets/walk_4.png',
          'assets/idle_side.png'
        ],
        front: [],
        back: [
          'assets/walk_back_1.png',
          'assets/walk_back_2.png',
          'assets/idle_back.png',
          'assets/walk_back_3.png',
          'assets/walk_back_4.png',
          'assets/idle_back.png'
        ]
      },
      sitting: ['assets/mukhych_sit_1.png'],
      lying: ['assets/mukhych_lie_1.png']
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
      onSofa: false
    };

    this.loadedAssets = {};
    this.preloadAllSprites();
    this.initControls();
    this.startLoop();
  }

  registerRoom(roomConfig) {
    this.rooms[roomConfig.id] = roomConfig;
    if (!this.currentRoom) {
      this.loadRoom(roomConfig.id);
    }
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

    if (backEl) backEl.style.display = 'none';
    if (bgEl) {
      bgEl.style.display = 'block';
      bgEl.style.width = '150%';
      bgEl.style.left = '-25%';
      bgEl.style.transform = 'translateX(0%)';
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
      ...Object.values(this.mukhychSprites.walk).flat(),
      'assets/room_bg.png',
      'assets/room_back.png',
      'assets/sofa.png'
    ];
    allPaths.forEach(path => this.checkAsset(path));
  }

  checkAsset(path) {
    if (!path) return false;
    if (this.loadedAssets[path] !== undefined) return this.loadedAssets[path];
    const img = new Image();
    img.onload = () => {
      this.loadedAssets[path] = true;
      const bgEl = document.getElementById('roomWorldLayer');
      if (bgEl && this.currentRoom) {
        if (!this.isLookingBack && this.currentRoom.assets.bg === path) {
          bgEl.style.backgroundImage = `url('${path}')`;
          bgEl.classList.remove('placeholder-room');
        } else if (this.isLookingBack && this.currentRoom.assets.back === path) {
          bgEl.style.backgroundImage = `url('${path}')`;
          bgEl.classList.remove('placeholder-room');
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

    const bgEl = document.getElementById('roomWorldLayer');
    const backEl = document.getElementById('behindBackLayer');

    if (this.isLookingBack) {
      this.isLookingBack = false;
      this.cameraAngle = delta > 0 ? -70 : 70;
      if (backEl) backEl.style.display = 'none';
      if (bgEl) {
        bgEl.style.display = 'block';
        bgEl.style.width = '150%';
        bgEl.style.left = '-25%';
        if (this.checkAsset(this.currentRoom.assets.bg)) {
          bgEl.style.backgroundImage = `url('${this.currentRoom.assets.bg}')`;
        }
      }
    } else {
      this.cameraAngle += delta;

      if (this.cameraAngle > 100 || this.cameraAngle < -100) {
        this.isLookingBack = true;
        if (backEl) backEl.style.display = 'none';
        if (bgEl) {
          bgEl.style.display = 'block';
          bgEl.style.width = '100%';
          bgEl.style.left = '0%';
          bgEl.style.transform = 'translateX(0%)';
          const backAsset = this.currentRoom.assets.back;
          if (backAsset && this.checkAsset(backAsset)) {
            bgEl.style.backgroundImage = `url('${backAsset}')`;
          }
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

    if (this.mukhych.onSofa && this.mukhych.zone === 'back') {
      if (Math.random() < 0.45 && typeof this.currentRoom.getSofaBounds === 'function') {
        const sb = this.currentRoom.getSofaBounds();
        this.mukhych.onSofa = false;
        this.mukhych.sofaCooldownUntil = Date.now() + 3 * 60 * 1000;
        this.mukhych.state = 'walking';
        this.mukhych.targetX = Math.max(20, Math.min(80, sb.centerX + (Math.random() * 24 - 12)));
        this.mukhych.targetY = Math.min(88, sb.maxY + 8);
        return;
      } else if (typeof this.currentRoom.getSofaSeatTarget === 'function') {
        const seatPt = this.currentRoom.getSofaSeatTarget();
        this.mukhych.state = 'walking';
        this.mukhych.targetX = seatPt.x;
        this.mukhych.targetY = seatPt.y;
        return;
      }
    }

    if (!this.mukhych.onSofa && Math.random() < 0.30) {
      this.mukhych.state = 'walking';
      this.mukhych.switchingZone = true;

      const side = window.mukhychBrain
        ? window.mukhychBrain.pickApproachSide(this.mukhych.x)
        : (Math.random() < 0.5 ? 'left' : 'right');

      this.mukhych.targetX = side === 'left'
        ? Math.floor(Math.random() * 13) + 12
        : Math.floor(Math.random() * 13) + 75;
      this.mukhych.targetY = 125;
      return;
    }

    this.mukhych.switchingZone = false;
       const isBackZone = this.mukhych.zone === 'back';
    const canClimbSofa = Date.now() > (this.mukhych.sofaCooldownUntil || 0);

    if (isBackZone && !this.mukhych.onSofa && canClimbSofa && typeof this.currentRoom.getSofaSeatTarget === 'function' && Math.random() < 0.005) {
      const seatPt = this.currentRoom.getSofaSeatTarget();
      this.mukhych.onSofa = true;
      this.mukhych.state = 'walking';
      this.mukhych.targetX = seatPt.x;
      this.mukhych.targetY = seatPt.y;
      return;
    }


    const bounds = (isBackZone && this.currentRoom.backWalkBounds)
      ? this.currentRoom.backWalkBounds
      : (this.currentRoom.walkBounds || { minX: 18, maxX: 82, minY: 0, maxY: 100 });

    let tx = Math.floor(Math.random() * (bounds.maxX - bounds.minX)) + bounds.minX;
    let ty = Math.floor(Math.random() * (bounds.maxY - bounds.minY)) + bounds.minY;

    if (isBackZone && !this.mukhych.onSofa && typeof this.currentRoom.isPointInsideSofa === 'function') {
      let guard = 0;
      while (this.currentRoom.isPointInsideSofa(tx, ty) && guard < 15) {
        tx = Math.floor(Math.random() * (bounds.maxX - bounds.minX)) + bounds.minX;
        ty = Math.floor(Math.random() * (bounds.maxY - bounds.minY)) + bounds.minY;
        guard++;
      }
    }

    this.mukhych.state = 'walking';
    this.mukhych.targetX = tx;
    this.mukhych.targetY = ty;
  }
    changeDirection(targetDir, preferredFacing = null) {
    if (this.mukhych.isTurning) return;

    const currentDir = this.mukhych.direction;
    const currentFacing = this.mukhych.facing;
    const nextFacing = preferredFacing !== null ? preferredFacing : currentFacing;

    // Если направление и поворот влево/вправо вообще не изменились — ничего не делаем
    if (currentDir === targetDir && currentFacing === nextFacing) return;

    // 1. Разворот С БОКА НА БОК (смотрел влево -> повернулся вправо, или наоборот)
    const isSideFlip = currentDir === 'side' && targetDir === 'side' && currentFacing !== nextFacing;

    if (isSideFlip) {
      this.mukhych.isTurning = true;

      // Определяем сторону поворота от ведущего крыла (правша/левша: 0.8 в ведущую сторону)
      const shoulder = window.mukhychBrain
        ? window.mukhychBrain.pickTurnShoulder(this.mukhych.x)
        : (Math.random() < 0.5 ? 'right' : 'left');

      // Если смотрит влево (facing === 1) и поворачивается вправо (facing === -1):
      // через правое плечо — это разворот лицом ('front'), через левое — спиной ('back')
      const turningLeftToRight = currentFacing === 1 && nextFacing === -1;
      const midDir = (shoulder === 'right')
        ? (turningLeftToRight ? 'front' : 'back')
        : (turningLeftToRight ? 'back' : 'front');

      this.mukhych.direction = midDir;
      this.renderSprite();

      const isAngry = window.mukhychBrain?.state?.mood === 'extremely_negative';
      const turnDelay = isAngry ? 110 : 220;

      setTimeout(() => {
        this.mukhych.facing = nextFacing;
        this.mukhych.direction = 'side';
        this.mukhych.isTurning = false;
        this.renderSprite();
      }, turnDelay);
      return;
    }

    // 2. Разворот СО СПИНЫ В АНФАС (или наоборот) через промежуточный бок
    const isFullTurn = (currentDir === 'back' && targetDir === 'front') ||
                       (currentDir === 'front' && targetDir === 'back');

    if (preferredFacing !== null) {
      this.mukhych.facing = preferredFacing;
    }

    if (isFullTurn) {
      this.mukhych.isTurning = true;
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

      const isAngry = window.mukhychBrain?.state?.mood === 'extremely_negative';
      const turnDelay = isAngry ? 110 : 220;

      setTimeout(() => {
        this.mukhych.direction = targetDir;
        this.mukhych.isTurning = false;
        this.renderSprite();
      }, turnDelay);
    } else {
      this.mukhych.direction = targetDir;
      this.renderSprite();
    }
  }

  startLoop() {
    let idleTick = 0;
    let stepDistanceAccum = 0;
    const stepLength = 4.5;

    setInterval(() => {
      if (!this.currentRoom) return;
      if (!this.mukhych.zone) this.mukhych.zone = 'front';

      if (Math.random() < 0.008) {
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

      if (this.mukhych.state === 'walking') {
        const dx = this.mukhych.targetX - this.mukhych.x;
        const dy = this.mukhych.targetY - this.mukhych.y;
        const dist = Math.hypot(dx, dy);

        if (dist < 1.2) {
          if (this.mukhych.switchingZone) {
            this.mukhych.switchingZone = false;
            this.mukhych.onSofa = false;
            this.mukhych.zone = this.mukhych.zone === 'front' ? 'back' : 'front';
            this.mukhych.y = 125;
            const nextBounds = this.mukhych.zone === 'back'
              ? (this.currentRoom.backWalkBounds || { minX: 25, maxX: 75, minY: 10, maxY: 85 })
              : (this.currentRoom.walkBounds || { minX: 18, maxX: 82, minY: 0, maxY: 95 });
            this.mukhych.targetX = Math.floor(Math.random() * (nextBounds.maxX - nextBounds.minX)) + nextBounds.minX;
            this.mukhych.targetY = Math.floor(Math.random() * (nextBounds.maxY - nextBounds.minY)) + nextBounds.minY;
          } else {
            this.mukhych.state = 'idle';
            stepDistanceAccum = 0;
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

          if (!this.mukhych.isTurning) {
            this.changeDirection(nextDir, nextFacing);
          }

          const stepX = (dx / dist) * currentSpeed;
          const stepY = (dy / dist) * (currentSpeed * 0.75);

          this.mukhych.x += stepX;
          this.mukhych.y += stepY;

          if (this.mukhych.zone === 'back' && !this.mukhych.onSofa && typeof this.currentRoom.isPointInsideSofa === 'function') {
            if (this.currentRoom.isPointInsideSofa(this.mukhych.x, this.mukhych.y)) {
              this.mukhych.x -= stepX;
              this.mukhych.y -= stepY;
              this.pickNewWalkTarget();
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
        if (!this.mukhych.isTurning && Math.random() < 0.004) {
          const dirs = ['front', 'side', 'back'];
          const randomDir = dirs[Math.floor(Math.random() * dirs.length)];
          this.changeDirection(randomDir);
        }
        if (idleTick % 25 === 0) {
          this.mukhych.animFrame++;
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

    const sofaLift = (this.isLookingBack && this.mukhych.onSofa && this.currentRoom.sofaSeatHeightPercent)
      ? this.currentRoom.sofaSeatHeightPercent
      : 0;

    const bottomPos = p.floorTopPercent - depthFactor * (p.floorTopPercent - p.floorBottomPercent) + sofaLift;
    const scale = p.minScale + depthFactor * (p.maxScale - p.minScale);
    const perspectiveX = 50 + (this.mukhych.x - 50) * (0.55 + 0.45 * depthFactor);

    spriteEl.style.left = `${perspectiveX}%`;
    spriteEl.style.bottom = `${bottomPos}%`;
    spriteEl.style.zIndex = Math.round(10 + depthFactor * 50 + (this.mukhych.onSofa ? 25 : 0));
    spriteEl.style.transformOrigin = 'bottom center';

        let frames = [];
    const dir = this.mukhych.direction;
    if (this.mukhych.isTurning || this.mukhych.state === 'idle') {
      frames = this.mukhychSprites.idle[dir]?.length ? this.mukhychSprites.idle[dir] : this.mukhychSprites.idle.front;
    } else if (this.mukhych.state === 'walking') {
      frames = this.mukhychSprites.walk[dir]?.length ? this.mukhychSprites.walk[dir] : this.mukhychSprites.walk.side;
    } else {
      frames = this.mukhychSprites[this.mukhych.state] || this.mukhychSprites.idle.front;
    }

    const currentPath = frames[this.mukhych.animFrame % frames.length];
    const isSideSprite = (currentPath.includes('walk_') && !currentPath.includes('walk_back_')) || currentPath.includes('idle_side');
    const flipX = isSideSprite ? this.mukhych.facing : 1;

    spriteEl.style.transform = `translateX(-50%) scale(${scale * flipX}, ${scale})`;

    if (this.checkAsset(currentPath)) {
      spriteEl.innerHTML = `<img src="${currentPath}" alt="Мухыч">`;
      spriteEl.classList.remove('placeholder-sprite');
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
