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
      state: 'idle',
      animFrame: 0
    };

    this.sprites = {
      roomBg: 'assets/room_bg.png',
      idle: ['assets/mukhych_idle_1.png', 'assets/mukhych_idle_2.png'],
      walk: ['assets/mukhych_walk_1.png', 'assets/mukhych_walk_2.png', 'assets/mukhych_walk_3.png'],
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
    let frameTick = 0;

    setInterval(() => {
      if (Math.random() < 0.008) {
        this.pickNewWalkTarget();
      }

      const isAngry = window.mukhychBrain?.state?.mood === 'extremely_negative';
      const currentSpeed = isAngry ? 0.55 : 0.14;
      const frameDelay = isAngry ? 6 : 22;

      if (this.mukhych.state === 'walking') {
        const dx = this.mukhych.targetX - this.mukhych.x;
        const dy = this.mukhych.targetY - this.mukhych.y;
        const dist = Math.hypot(dx, dy);

        if (dist < 1.2) {
          this.mukhych.state = 'idle';
        } else {
          if (Math.abs(dx) > 0.2) {
            this.mukhych.facing = dx > 0 ? 1 : -1;
          }
          this.mukhych.x += (dx / dist) * currentSpeed;
          this.mukhych.y += (dy / dist) * (currentSpeed * 0.75);
        }
      }

      frameTick++;
      if (frameTick % frameDelay === 0) {
        this.mukhych.animFrame++;
        this.renderSprite();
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

    spriteEl.style.left = `${perspectiveX}%`;
    spriteEl.style.bottom = `${bottomPos}%`;
    spriteEl.style.zIndex = Math.round(10 + depthFactor * 50);
    spriteEl.style.transformOrigin = 'bottom center';
    spriteEl.style.transform = `translateX(-50%) scale(${scale * this.mukhych.facing}, ${scale})`;

    if (this.mukhych.state === 'hidden_behind' || this.mukhych.state === 'under_bed') {
      spriteEl.style.display = 'none';
      return;
    } else {
      spriteEl.style.display = 'flex';
    }

    const frames = this.sprites[this.mukhych.state] || this.sprites.idle;
    const currentPath = frames[this.mukhych.animFrame % frames.length];

    if (this.checkAsset(currentPath)) {
      spriteEl.innerHTML = `<img src="${currentPath}" alt="Мухыч">`;
      spriteEl.classList.remove('placeholder-sprite');
    } else {
      spriteEl.classList.add('placeholder-sprite');
      const actionText = this.mukhych.state === 'walking' ? 'ИДЁТ' : 'СТОИТ';
      spriteEl.innerHTML = `
        <div style="transform: scaleX(${this.mukhych.facing}); text-align:center;">
          <b>[МУХЫЧ]</b><br>
          <small>${actionText} (Y:${Math.round(this.mukhych.y)}%)</small><br>
          <span style="font-size:10px; opacity:0.7;">масштаб ${scale.toFixed(2)}</span>
        </div>
      `;
    }
  }
}

window.mukhychWorld = new MukhychWorld();

