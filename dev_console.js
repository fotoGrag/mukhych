(function initMukhychDevConsole() {
  if (document.getElementById('mukhychDevToggle')) return;

  const btn = document.createElement('button');
  btn.id = 'mukhychDevToggle';
  btn.textContent = '[DEV]';
  btn.style.cssText = 'position:fixed; top:10px; left:10px; z-index:900; padding:5px 9px; font-size:11px; background:#1c1b19; color:#e4dfd7; border:1px solid #7a7165; cursor:pointer;';

  const panel = document.createElement('div');
  panel.id = 'mukhychDevPanel';
  panel.style.cssText = 'position:fixed; top:42px; left:10px; width:235px; max-height:78vh; overflow-y:auto; z-index:900; padding:8px; background:rgba(20,19,18,0.94); color:#e4dfd7; border:1px solid #7a7165; font-size:11px; display:none; flex-direction:column; gap:5px;';

  btn.addEventListener('click', () => {
    panel.style.display = panel.style.display === 'none' ? 'flex' : 'none';
  });

  function addGroup(title) {
    const el = document.createElement('div');
    el.textContent = title;
    el.style.cssText = 'margin-top:4px; color:#a89984; font-weight:bold; border-bottom:1px solid #3c3836; padding-bottom:2px;';
    panel.appendChild(el);
  }

  function addBtn(label, onClick) {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = 'padding:5px 6px; font-size:11px; text-align:left; background:#2b2927; color:#e4dfd7; border:1px solid #5c5449; cursor:pointer;';
    b.addEventListener('click', onClick);
    panel.appendChild(b);
  }

  function switchView(toBack) {
    const w = window.mukhychWorld;
    if (!w) return;
    w.isLookingBack = toBack;
    w.cameraAngle = toBack ? 110 : 0;
    const bgEl = document.getElementById('roomWorldLayer');
    const backBg = document.getElementById('roomBackWorldLayer');
    if (bgEl) {
      bgEl.style.display = toBack ? 'none' : 'block';
      bgEl.style.transform = 'translateX(0%)';
    }
    if (backBg) backBg.style.display = toBack ? 'block' : 'none';
    if (typeof w.currentRoom?.renderRoomObjects === 'function') {
      w.currentRoom.renderRoomObjects();
    }
    w.renderSprite();
  }

  function resetLocks(w) {
    w.cancelActiveInteraction?.();
    if (window.mukhychStory) {
      window.mukhychStory.activeLightTask = null;
    }
    w.mukhych.isSittingDown = false;
    w.mukhych.pendingSitAfterStep = false;
    w.mukhych.approachingSofa = false;
    w.mukhych.descendingSurface = false;
    w.mukhych.descendingFromZ = null;
    w.mukhych.descendingMode = null;
    w.mukhych.switchingZone = false;
    w.mukhych.emotionHoldUntil = 0;
  }

  function placeOnSofa(w) {
    resetLocks(w);
    w.mukhych.zone = 'back';
    switchView(true);
    w.mukhych.onSurface = true;
    w.mukhych.surfaceId = 'sofa';
  }

  function placeOnFloor(w, zone, x, y) {
    resetLocks(w);
    w.mukhych.zone = zone;
    switchView(zone === 'back');
    w.mukhych.onSurface = false;
    w.mukhych.surfaceId = null;
    w.mukhych.sitSpot = null;
    w.mukhych.lieSpot = null;
    w.mukhych.x = x;
    w.mukhych.y = y;
  }

  addGroup('Зона и стояние');
  addBtn('Пол (перед): стоять в центре', () => {
    const w = window.mukhychWorld;
    if (!w) return;
    placeOnFloor(w, 'front', 50, 50);
    w.mukhych.state = 'idle';
    w.mukhych.direction = 'front';
    w.renderSprite();
  });
  addBtn('Пол (зад, у дивана): стоять', () => {
    const w = window.mukhychWorld;
    if (!w) return;
    placeOnFloor(w, 'back', 66, 62);
    w.mukhych.state = 'idle';
    w.mukhych.direction = 'front';
    w.renderSprite();
  });

  addGroup('Сидение');
  addBtn('Диван: сесть на подушки', () => {
    const w = window.mukhychWorld;
    const room = w?.currentRoom;
    if (!w || !room) return;
    placeOnSofa(w);
    const pt = room.getSofaSeatTarget('cushions');
    w.mukhych.x = pt.x;
    w.mukhych.y = 32;
    w.mukhych.sitSpot = 'cushions';
    w.mukhych.state = 'sitting';
    w.mukhych.sitStyle = 'cute';
    w.mukhych.direction = 'front';
    w.mukhych.sitUntil = Date.now() + 60000;
    w.syncSurfaceLocalFromWorld();
    w.renderSprite();
  });
  addBtn('Диван: сесть на спинку', () => {
    const w = window.mukhychWorld;
    const room = w?.currentRoom;
    if (!w || !room) return;
    placeOnSofa(w);
    const pt = room.getSofaSeatTarget('backrest');
    w.mukhych.x = pt.x;
    w.mukhych.y = pt.y;
    w.mukhych.sitSpot = 'backrest';
    w.mukhych.state = 'sitting';
    w.mukhych.sitStyle = 'cute';
    w.mukhych.direction = 'front';
    w.mukhych.sitUntil = Date.now() + 60000;
    w.syncSurfaceLocalFromWorld();
    w.renderSprite();
  });
  addBtn('Диван: присесть на корточки', () => {
    const w = window.mukhychWorld;
    if (!w) return;
    placeOnSofa(w);
    w.mukhych.x = 34;
    w.mukhych.y = 32;
    w.mukhych.sitSpot = 'cushions';
    w.mukhych.state = 'sitting';
    w.mukhych.sitStyle = 'squat';
    w.mukhych.direction = 'front';
    w.mukhych.sitUntil = Date.now() + 60000;
    w.syncSurfaceLocalFromWorld();
    w.renderSprite();
  });

  addGroup('Лежание');
  addBtn('Диван: лечь (влево / вправо)', () => {
    const w = window.mukhychWorld;
    const sofa = w?.getActiveFurnitureColliders('back')?.find(c => c.id === 'sofa');
    if (!w || !sofa) return;
    placeOnSofa(w);
    const wb = sofa.surface.walkBounds;
    const facingDir = w.mukhych.facing === -1 ? 1 : -1;
    w.mukhych.sitSpot = null;
    w.mukhych.lieSpot = 'cushions';
    w.mukhych.facing = facingDir;
    w.mukhych.x = facingDir === -1 ? (wb.minX + 5) : (wb.maxX - 6);
    w.mukhych.y = wb.maxY;
    w.syncSurfaceLocalFromWorld();
    w.startLying(60000);
  });

  addBtn('Пол (перед): лечь в центре', () => {
    const w = window.mukhychWorld;
    if (!w) return;
    const nextFacing = w.mukhych.facing === -1 ? 1 : -1;
    placeOnFloor(w, 'front', nextFacing === -1 ? 42 : 58, 50);
    w.mukhych.facing = nextFacing;
    w.startLying(60000);
  });

  addBtn('Пол (зад): лечь перед диваном', () => {
    const w = window.mukhychWorld;
    if (!w) return;
    placeOnFloor(w, 'back', 52, 68);
    w.mukhych.facing = w.mukhych.facing === -1 ? 1 : -1;
    w.startLying(60000);
  });

  addGroup('Свет, шторы и диван');
  addBtn('Свет: мгновенно вкл / выкл', () => {
    const room = window.mukhychWorld?.currentRoom;
    if (room) room.setLightOn(!room.state.lightOn, window.mukhychWorld, true);
  });
  addBtn('Шторы: мгновенно откр / закр', () => {
    const room = window.mukhychWorld?.currentRoom;
    if (room) room.setCurtainsClosed(!room.state.curtainsClosed, window.mukhychWorld);
  });
  addBtn('Мухыч: подойти и дёрнуть шторы', () => {
    const w = window.mukhychWorld;
    const room = w?.currentRoom;
    const st = window.mukhychStory;
    if (!w || !room || !st) return;
    resetLocks(w);
    st.activeLightTask = { action: room.state.curtainsClosed ? 'open_curtains' : 'close_curtains' };
    st.processLightingTask(w, room);
  });
  addBtn('Мухыч: подойти и щёлкнуть свет', () => {
    const w = window.mukhychWorld;
    const room = w?.currentRoom;
    const st = window.mukhychStory;
    if (!w || !room || !st) return;
    resetLocks(w);
    st.activeLightTask = { action: room.state.lightOn ? 'turn_light_off' : 'turn_light_on' };
    st.processLightingTask(w, room);
  });

  addBtn('Диван: толкнуть вправо (dx +8)', () => {
    window.mukhychWorld?.moveFurnitureBy('sofa', 8, 0, 0);
  });

  addBtn('Диван: выдвинуть вперёд (dy +8)', () => {
    window.mukhychWorld?.moveFurnitureBy('sofa', 0, 8, 0);
  });

  addBtn('Диван: вернуть в (0, 0, 0)', () => {
    window.mukhychWorld?.resetFurnitureOffsets('sofa');
  });

  addGroup('Реакции и проход');
  addBtn('Тест: наклон головы / рука', () => {
    const w = window.mukhychWorld;
    const st = window.mukhychStory;
    if (!w || !st) return;
    placeOnFloor(w, 'front', 50, 55);
    const origRand = Math.random;
    Math.random = () => 0.05;
    st.playOptionalHeadTiltReaction(w, 850);
    Math.random = origRand;
  });
  addBtn('Тест: проход перекрыт (слева)', () => {
    const w = window.mukhychWorld;
    const st = window.mukhychStory;
    if (!w || !st) return;
    placeOnFloor(w, 'front', 18, 85);
    st.handleBlockedPath(w, 'left');
  });
  addBtn('Тест: проход перекрыт (справа)', () => {
    const w = window.mukhychWorld;
    const st = window.mukhychStory;
    if (!w || !st) return;
    placeOnFloor(w, 'front', 82, 85);
    st.handleBlockedPath(w, 'right');
  });

  // === ТЕСТ ФАЗ ОСВЕЩЕНИЯ (включая плавный рассвет и автореакцию Мухыча) ===
  const origGetNaturalLight = window.mukhychTime?.getNaturalLightStage?.bind(window.mukhychTime);
  let forcedPreset = null;

  if (window.mukhychTime && origGetNaturalLight) {
    window.mukhychTime.getNaturalLightStage = function () {
      const real = origGetNaturalLight();
      if (!forcedPreset) return real;
      return {
        ...real,
        stage: forcedPreset.stage,
        phase: forcedPreset.phase,
        label: forcedPreset.label,
        nowMins: forcedPreset.nowMins
      };
    };
  }

  function applyLightPreset(preset) {
    forcedPreset = preset;
    if (window.mukhychStory) {
      window.mukhychStory.lightingActionCooldownUntil = 0;
    }
    const room = window.mukhychWorld?.currentRoom;
    if (room && typeof room.updateRoomLighting === 'function') {
      room.updateRoomLighting();
    }
  }

  addGroup('Фазы освещения');
  addBtn('Реальное время (авто)', () => applyLightPreset(null));
  addBtn('Рассвет 1 (утро, stage 2)', () => applyLightPreset({ stage: 2, phase: 'dawn_1', label: 'Рассвет (этап 1)', nowMins: 6 * 60 + 5 }));
  addBtn('Рассвет 2 (утро, stage 1)', () => applyLightPreset({ stage: 1, phase: 'dawn_2', label: 'Рассвет (этап 2)', nowMins: 6 * 60 + 18 }));
  addBtn('День (stage 0)', () => applyLightPreset({ stage: 0, phase: 'day', label: 'День', nowMins: 13 * 60 }));
  addBtn('Сумерки 1 (вечер, stage 1)', () => applyLightPreset({ stage: 1, phase: 'dusk_1', label: 'Сумерки (этап 1)', nowMins: 20 * 60 + 5 }));
  addBtn('Сумерки 2 (вечер, stage 2)', () => applyLightPreset({ stage: 2, phase: 'dusk_2', label: 'Сумерки (этап 2)', nowMins: 20 * 60 + 18 }));
  addBtn('Ночь (stage 3)', () => applyLightPreset({ stage: 3, phase: 'night', label: 'Ночь', nowMins: 23 * 60 }));
  addBtn('Глубокая ночь (stage 4)', () => applyLightPreset({ stage: 4, phase: 'deep_night', label: 'Глубокая ночь', nowMins: 2 * 60 }));

  // === ПОДСВЕТКА РАМОК КОЛЛАЙДЕРОВ И ПОВЕРХНОСТЕЙ ===
  let debugOverlay = null;
  let debugTimer = null;

  function worldToScreenPoint(world, wx, wy) {
    const depth = Math.max(0, Math.min(1.3, wy / 100));
    const p = (world.isLookingBack && world.currentRoom.backPerspective)
      ? world.currentRoom.backPerspective
      : world.currentRoom.perspective;
    const bottomPercent = p.floorTopPercent - depth * (p.floorTopPercent - p.floorBottomPercent);
    const perspX = 50 + (wx - 50) * (0.55 + 0.45 * depth);
    const camShift = world.isLookingBack ? 0 : (-world.cameraAngle * 0.375);
    return {
      left: perspX + camShift,
      bottom: bottomPercent
    };
  }

  function makeBox(left, bottom, right, top, borderStyle, bgColor, labelText) {
    const box = document.createElement('div');
    const w = Math.max(0.5, right - left);
    const h = Math.max(0.5, top - bottom);
    box.style.cssText = `position:absolute; left:${left}%; bottom:${bottom}%; width:${w}%; height:${h}%; border:${borderStyle}; background:${bgColor}; box-sizing:border-box; pointer-events:none;`;
    if (labelText) {
      const tag = document.createElement('span');
      tag.textContent = labelText;
      tag.style.cssText = 'position:absolute; top:2px; left:2px; font-size:9px; padding:1px 3px; background:rgba(0,0,0,0.75); color:#fff; white-space:nowrap;';
      box.appendChild(tag);
    }
    return box;
  }

  function drawColliderFrames() {
    if (!debugOverlay) return;
    debugOverlay.innerHTML = '';
    const w = window.mukhychWorld;
    if (!w || !w.currentRoom) return;

    const zone = w.isLookingBack ? 'back' : 'front';
    const items = w.getActiveFurnitureColliders(zone);
    const padX = w.footPadding?.x || 0;
    const padY = w.footPadding?.y || 0;

    items.forEach((item) => {
      if (item.solid) {
        const s = item.solid;
        const pBL = worldToScreenPoint(w, s.frontMinX ?? s.minX, s.maxY);
        const pBR = worldToScreenPoint(w, s.frontMaxX ?? s.maxX, s.maxY);
        const pTL = worldToScreenPoint(w, s.backMinX ?? (s.minX + (s.sideBevel || 0)), s.minY);
        const pTR = worldToScreenPoint(w, s.backMaxX ?? (s.maxX - (s.sideBevel || 0)), s.minY);

        const left = Math.min(pBL.left, pBR.left, pTL.left, pTR.left);
        const right = Math.max(pBL.left, pBR.left, pTL.left, pTR.left);
        const bottom = Math.min(pBL.bottom, pBR.bottom, pTL.bottom, pTR.bottom);
        const top = Math.max(pBL.bottom, pBR.bottom, pTL.bottom, pTR.bottom);

        const bounds = w.getZoneWalkBounds ? w.getZoneWalkBounds(zone) : { minY: 0 };
        const behindOpen = s.allowPassBehind !== false && (s.minY - bounds.minY) >= 8;
        const label = `${item.id}: solid [y:${Math.round(s.minY)}..${Math.round(s.maxY)}] ${behindOpen ? 'сзади:проход' : 'сзади:стена'}`;

        const box = makeBox(left, bottom, right, top, '2px solid #ff4d4d', 'rgba(255, 77, 77, 0.18)', label);
        const bw = Math.max(0.001, right - left);
        const bh = Math.max(0.001, top - bottom);
        const pct = (pt) => `${(((pt.left - left) / bw) * 100).toFixed(1)}% ${(100 - ((pt.bottom - bottom) / bh) * 100).toFixed(1)}%`;
        box.style.clipPath = `polygon(${pct(pTL)}, ${pct(pTR)}, ${pct(pBR)}, ${pct(pBL)})`;
        debugOverlay.appendChild(box);

        const e1 = worldToScreenPoint(w, s.minX - padX, s.minY - padY);
        const e2 = worldToScreenPoint(w, s.maxX + padX, s.maxY + padY);
        debugOverlay.appendChild(
          makeBox(
            Math.min(e1.left, e2.left),
            Math.min(e1.bottom, e2.bottom),
            Math.max(e1.left, e2.left),
            Math.max(e1.bottom, e2.bottom),
            '1px dashed #ffae42',
            'rgba(255, 174, 66, 0.08)',
            `${item.id}: +footPadding`
          )
        );
      }

      if (item.surface && item.surface.walkBounds) {
        const wb = item.surface.walkBounds;
        const lift = item.surface.liftPercent || 0;
        const s1 = worldToScreenPoint(w, wb.minX, wb.minY);
        const s2 = worldToScreenPoint(w, wb.maxX, wb.maxY);
        debugOverlay.appendChild(
          makeBox(
            Math.min(s1.left, s2.left),
            Math.min(s1.bottom, s2.bottom) + lift,
            Math.max(s1.left, s2.left),
            Math.max(s1.bottom, s2.bottom) + lift,
            '2px solid #4dff88',
            'rgba(77, 255, 136, 0.14)',
            `${item.id}: walkBounds`
          )
        );
      }
    });

    // Точка опоры самого Мухыча (x, y)
    const mPt = worldToScreenPoint(w, w.mukhych.x, w.mukhych.y);
    const dot = document.createElement('div');
    dot.style.cssText = `position:absolute; left:${mPt.left}%; bottom:${mPt.bottom}%; width:8px; height:8px; transform:translate(-50%, 50%); border-radius:50%; background:#4da6ff; border:1px solid #fff;`;
    debugOverlay.appendChild(dot);
  }

  addGroup('Отладка границ');
  addBtn('Рамки коллайдеров: вкл / выкл', () => {
    const viewport = document.getElementById('gameViewport');
    if (!viewport) return;
    if (debugOverlay) {
      debugOverlay.remove();
      debugOverlay = null;
      clearInterval(debugTimer);
      debugTimer = null;
      return;
    }
    debugOverlay = document.createElement('div');
    debugOverlay.id = 'mukhychColliderDebug';
    debugOverlay.style.cssText = 'position:absolute; inset:0; pointer-events:none; z-index:88;';
    viewport.appendChild(debugOverlay);
    drawColliderFrames();
    debugTimer = setInterval(drawColliderFrames, 200);
  });

  // === ПОДГОНКА МАСШТАБА И ВЫСОТЫ ПОЗ (lying / sitting / squat; ходьба не трогается) ===
  window.mukhychDevPoseTune = {
    lyingFloor: { scaleMult: 1.28, bottomFix: 0 },
    lyingSurface: { scaleMult: 1.09, bottomFix: 0 },
    sitting: { scaleMult: 1.0, bottomFix: 0 },
    squat: { scaleMult: 1.0, bottomFix: 0 }
  };
  let activeTunePose = 'lyingFloor';
  addGroup('Подгонка позы (без ходьбы)');

  const poseReadout = document.createElement('div');
  poseReadout.style.cssText = 'font-family:monospace; font-size:10px; padding:4px; background:#141312; border:1px solid #3c3836; color:#e4dfd7;';

  function makeSlider(labelText, min, max, step, onInput) {
    const wrap = document.createElement('label');
    wrap.style.cssText = 'display:flex; flex-direction:column; gap:2px; font-size:10px; color:#d5c4a1;';
    wrap.textContent = labelText;
    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.style.width = '100%';
    input.addEventListener('input', () => onInput(Number(input.value)));
    wrap.appendChild(input);
    return { wrap, input };
  }

  const scaleSlider = makeSlider('Масштаб (scaleMult)', 0.4, 2.0, 0.01, (val) => {
    window.mukhychDevPoseTune[activeTunePose].scaleMult = val;
    refreshTuneUI();
    window.mukhychWorld?.renderSprite();
  });

  const bottomSlider = makeSlider('Сдвиг по Y (bottomFix, %)', -50, 50, 0.5, (val) => {
    window.mukhychDevPoseTune[activeTunePose].bottomFix = val;
    refreshTuneUI();
    window.mukhychWorld?.renderSprite();
  });

  function refreshTuneUI() {
    const t = window.mukhychDevPoseTune[activeTunePose];
    scaleSlider.input.value = String(t.scaleMult);
    bottomSlider.input.value = String(t.bottomFix);
    poseReadout.textContent = `${activeTunePose}: scaleMult=${t.scaleMult.toFixed(2)}, bottomFix=${t.bottomFix.toFixed(1)}`;
  }

  addBtn('Поза: lyingFloor (на полу)', () => { activeTunePose = 'lyingFloor'; refreshTuneUI(); });
  addBtn('Поза: lyingSurface (на мебели)', () => { activeTunePose = 'lyingSurface'; refreshTuneUI(); });
  addBtn('Поза: sitting (сидение)', () => { activeTunePose = 'sitting'; refreshTuneUI(); });
  addBtn('Поза: squat (корточки)', () => { activeTunePose = 'squat'; refreshTuneUI(); });
  panel.appendChild(scaleSlider.wrap);
  panel.appendChild(bottomSlider.wrap);
  panel.appendChild(poseReadout);
  refreshTuneUI();

  document.body.appendChild(btn);
  document.body.appendChild(panel);
})();
