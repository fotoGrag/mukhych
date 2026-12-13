class MukhychWorld {
  constructor() {
    this.currentLocation = 'room';
    this.cameraAngle = 0;
    this.isLookingBack = false;

    this.perspective = {
      floorTopPercent: 34,
      floorBottomPercent: 0,
      minScale: 0.45,
      maxScale: 1.75
    };

       this.mukhych = {
      x: 50,
      y: 65,
      targetX: 50,
      targetY: 65,
      facing: 1,
      direction: 'front', // 'front' (анфас) | 'side' (боком) | 'back' (спиной)
      state: 'idle',
      animFrame: 0
    };

        this.sprites = {
      roomBg: 'assets/room_bg.png',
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
        back: []
      },
      sitting: ['assets/mukhych_sit_1.png'],
      lying: ['assets/mukhych_lie_1.png']
    };


    this.loadedAssets = {};
    this.initControls();
    this.startLoop();
  }

  checkAsset(path) {
    if (this.loadedAssets[path] !== undefined) return this.loadedAssets[path];
    const img = new Image();
    img.onload = () => { this.loadedAssets[path] = true; };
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
  }

  turnCamera(delta) {
    if (this.isLookingBack) {
      this.isLookingBack = false;
      this.cameraAngle = delta > 0 ? -70 : 70;
      document.getElementById('behindBackLayer').style.display = 'none';
      document.getElementById('roomWorldLayer').style.display = 'block';
    } else {
      this.cameraAngle += delta;

      if (this.cameraAngle > 100 || this.cameraAngle < -100) {
        this.isLookingBack = true;
        const backEl = document.getElementById('behindBackLayer');
        if (this.checkAsset('assets/room_back.png')) {
          backEl.style.backgroundImage = "url('assets/room_back.png')";
          backEl.classList.remove('placeholder-room');
        }
        document.getElementById('roomWorldLayer').style.display = 'none';
        backEl.style.display = 'block';
        return;
      }
    }

    const roomLayer = document.getElementById('roomWorldLayer');
    if (roomLayer) {
      roomLayer.style.transform = `translateX(${-this.cameraAngle * 0.25}%)`;
    }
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
    if (this.mukhych.state === 'hidden_behind' || this.mukhych.state === 'under_bed') return;
    if (Math.random() < 0.4) {
      this.mukhych.state = 'idle';
      return;
    }
    this.mukhych.state = 'walking';
    this.mukhych.targetX = Math.floor(Math.random() * 64) + 18;
    this.mukhych.targetY = Math.floor(Math.random() * 100);
  }

   startLoop() {
    let idleTick = 0;
    let stepDistanceAccum = 0;
    const stepLength = 2.8; // Сколько единиц пути равен 1 полушаг (меньше = чаще перебирает ногами, больше = шире шаг)

    setInterval(() => {
      if (Math.random() < 0.008) {
        this.pickNewWalkTarget();
      }

      const isAngry = window.mukhychBrain?.state?.mood === 'extremely_negative';
      const currentSpeed = isAngry ? 0.55 : 0.14;

      if (this.mukhych.state === 'walking') {
        const dx = this.mukhych.targetX - this.mukhych.x;
        const dy = this.mukhych.targetY - this.mukhych.y;
        const dist = Math.hypot(dx, dy);

        if (dist < 1.2) {
          this.mukhych.state = 'idle';
          stepDistanceAccum = 0;
        } else {
          if (Math.abs(dx) > 0.2) {
            this.mukhych.facing = dx > 0 ? -1 : 1;
          }
          if (Math.abs(dx) >= Math.abs(dy) * 0.8) {
            this.mukhych.direction = 'side';
          } else {
            this.mukhych.direction = dy > 0 ? 'front' : 'back';
          }

          const stepX = (dx / dist) * currentSpeed;
          const stepY = (dy / dist) * (currentSpeed * 0.75);

          this.mukhych.x += stepX;
          this.mukhych.y += stepY;

          // Накапливаем реальное пройденное расстояние и переключаем кадр только когда пройден шаг!
          stepDistanceAccum += Math.hypot(stepX, stepY);
          if (stepDistanceAccum >= stepLength) {
            stepDistanceAccum -= stepLength;
            this.mukhych.animFrame++;
          }
        }
        this.renderSprite();
      } else {
        // Когда стоит/сидит/лежит — спокойный таймер дыхания
        idleTick++;
        if (idleTick % 25 === 0) {
          this.mukhych.animFrame++;
          this.renderSprite();
        }
      }
    }, 20);
  }


  renderSprite() {
    const spriteEl = document.getElementById('mukhychSprite');
    const bgEl = document.getElementById('roomWorldLayer');
    if (!spriteEl || !bgEl) return;

    if (this.checkAsset(this.sprites.roomBg)) {
      bgEl.style.backgroundImage = `url('${this.sprites.roomBg}')`;
      bgEl.classList.remove('placeholder-room');
    }

    const depthFactor = Math.max(0, Math.min(1, this.mukhych.y / 100));
    const p = this.perspective;

    const bottomPos = p.floorTopPercent - depthFactor * (p.floorTopPercent - p.floorBottomPercent);
    const scale = p.minScale + depthFactor * (p.maxScale - p.minScale);
    const perspectiveX = 50 + (this.mukhych.x - 50) * (0.55 + 0.45 * depthFactor);

    // Зеркалим по горизонтали только если он стоит/идет боком
        spriteEl.style.left = `${perspectiveX}%`;
    spriteEl.style.bottom = `${bottomPos}%`;
    spriteEl.style.zIndex = Math.round(10 + depthFactor * 50);
    spriteEl.style.transformOrigin = 'bottom center';

    if (this.mukhych.state === 'hidden_behind' || this.mukhych.state === 'under_bed') {
      spriteEl.style.display = 'none';
      return;
    } else {
      spriteEl.style.display = 'flex';
    }

    let frames = [];
    const dir = this.mukhych.direction;
    if (this.mukhych.state === 'walking') {
      frames = this.sprites.walk[dir]?.length ? this.sprites.walk[dir] : this.sprites.walk.side;
    } else if (this.mukhych.state === 'idle') {
      frames = this.sprites.idle[dir]?.length ? this.sprites.idle[dir] : this.sprites.idle.front;
    } else {
      frames = this.sprites[this.mukhych.state] || this.sprites.idle.front;
    }

    const currentPath = frames[this.mukhych.animFrame % frames.length];

    // Отражаем спрайт, только если сейчас показывается боковой кадр (walk_1..4 или idle_side)
    const isSideSprite = currentPath.includes('walk_') || currentPath.includes('idle_side');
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


