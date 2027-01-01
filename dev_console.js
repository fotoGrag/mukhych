(function initMukhychDevConsole() {
  if (document.getElementById('mukhychDevToggle')) return;

  const btn = document.createElement('button');
  btn.id = 'mukhychDevToggle';
  btn.textContent = '[DEV]';
  btn.style.cssText = 'position:fixed; top:10px; left:10px; z-index:900; padding:5px 9px; font-size:11px; background:#1c1b19; color:#e4dfd7; border:1px solid #7a7165; cursor:pointer;';

  const panel = document.createElement('div');
  panel.id = 'mukhychDevPanel';
  panel.style.cssText = 'position:fixed; top:42px; left:10px; width:255px; max-height:80vh; overflow-y:auto; z-index:900; padding:8px; background:rgba(20,19,18,0.95); color:#e4dfd7; border:1px solid #7a7165; font-size:11px; display:none; flex-direction:column; gap:5px;';

  // Верхняя панель вкладок: [Общее] + [Комнаты автоматически]
  const tabsBar = document.createElement('div');
  tabsBar.style.cssText = 'display:flex; gap:4px; flex-wrap:wrap; border-bottom:1px solid #5c5449; padding-bottom:5px;';
  panel.appendChild(tabsBar);

  const generalBody = document.createElement('div');
  generalBody.style.cssText = 'display:flex; flex-direction:column; gap:5px;';
  panel.appendChild(generalBody);

  const roomBody = document.createElement('div');
  roomBody.style.cssText = 'display:none; flex-direction:column; gap:6px;';
  panel.appendChild(roomBody);

  let activeTab = 'general'; // 'general' или id комнаты

  function renderTabs() {
    tabsBar.innerHTML = '';
    const w = window.mukhychWorld;
    const roomIds = Object.keys(w?.rooms || {});

    const makeTabBtn = (id, title) => {
      const tb = document.createElement('button');
      tb.textContent = title;
      const isAct = activeTab === id;
      tb.style.cssText = `padding:4px 7px; font-size:10px; cursor:pointer; border:1px solid #7a7165; background:${isAct ? '#26235c' : '#2b2927'}; color:#e4dfd7; font-weight:${isAct ? 'bold' : 'normal'};`;
      tb.addEventListener('click', () => {
        activeTab = id;
        if (id === 'general') {
          generalBody.style.display = 'flex';
          roomBody.style.display = 'none';
        } else {
          generalBody.style.display = 'none';
          roomBody.style.display = 'flex';
          if (w && w.currentRoom?.id !== id) w.loadRoom(id);
          refreshRoomTab?.();
        }
        renderTabs();
      });
      tabsBar.appendChild(tb);
    };

    makeTabBtn('general', 'Общее');
    roomIds.forEach(rid => makeTabBtn(rid, w.rooms[rid]?.name || rid));
  }

  btn.addEventListener('click', () => {
    const opening = panel.style.display === 'none';
    panel.style.display = opening ? 'flex' : 'none';
    if (opening) renderTabs();
  });

  function addGroup(title, target = generalBody) {
    const el = document.createElement('div');
    el.textContent = title;
    el.style.cssText = 'margin-top:4px; color:#a89984; font-weight:bold; border-bottom:1px solid #3c3836; padding-bottom:2px;';
    target.appendChild(el);
    return el;
  }

  function addBtn(label, onClick, target = generalBody) {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = 'padding:5px 6px; font-size:11px; text-align:left; background:#2b2927; color:#e4dfd7; border:1px solid #5c5449; cursor:pointer;';
    b.addEventListener('click', onClick);
    target.appendChild(b);
    return b;
  }

  function makeSlider(labelText, min, max, step, onInput) {
    const wrap = document.createElement('label');
    wrap.style.cssText = 'display:flex; flex-direction:column; gap:2px; font-size:10px; color:#d5c4a1;';
    const titleSpan = document.createElement('span');
    titleSpan.textContent = labelText;
    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.style.width = '100%';
    input.addEventListener('input', () => onInput(Number(input.value)));
    wrap.appendChild(titleSpan);
    wrap.appendChild(input);
    return { wrap, input, titleSpan };
  }


  function resetLocks(w) {
    w.cancelActiveInteraction?.();
    if (window.mukhychStory) {
      window.mukhychStory.activeLightTask = null;
    }
    w.mukhych.isTransitioningPose = false;
    w.mukhych.isSittingDown = false;
    w.mukhych.pendingSitAfterStep = false;
    w.mukhych.approachingSurfaceId = null;
    w.mukhych.approachSeatFromFloor = null;
    w.mukhych.surfaceTask = null;
    w.mukhych.descendingSurface = false;
    w.mukhych.descendingFromZ = null;
    w.mukhych.descendingMode = null;
    w.mukhych.isDescendingSupport = false;
    w.mukhych.climbingReverse = false;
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

  function runSofaGoal(w, options, forceFromFloor = false) {
    if (!w) return;
    resetLocks(w);
    w.goToSurfaceAction('sofa', { durationMs: 60000, forceFromFloor, ...options });
  }

  addGroup('Цели (живой сценарий)');
  addBtn('Цель: сесть с пола на край (без кортанов)', () => {
    runSofaGoal(window.mukhychWorld, { spot: 'cushions', climbMode: 'direct', pose: 'sit' }, true);
  });
  addBtn('Цель: залезть на диван и сесть (через кортаны)', () => {
    runSofaGoal(window.mukhychWorld, { spot: 'cushions', climbMode: 'climb', pose: 'sit' }, true);
  });
  addBtn('Цель: пойти и сесть (спинка)', () => {
    runSofaGoal(window.mukhychWorld, { spot: 'backrest', climbMode: 'climb', pose: 'sit' }, false);
  });
  addBtn('Цель: пойти и лечь на диван', () => {
    runSofaGoal(window.mukhychWorld, { spot: 'cushions', climbMode: 'climb', pose: 'lie' }, false);
  });

  addBtn('Цель: слезть с дивана на пол', () => {
    const w = window.mukhychWorld;
    if (!w || !w.mukhych.onSurface) return;
    resetLocks(w);
    w.transitionSupportToFloor();
  });

  addBtn('Цель: лечь на пол (здесь)', () => {
    const w = window.mukhychWorld;
    if (!w) return;
    resetLocks(w);
    w.mukhych.onSurface = false;
    w.mukhych.surfaceId = null;
    const nextFacing = w.mukhych.facing === -1 ? 1 : -1;
    w.startLying(60000, 'side', nextFacing);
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
    w.mukhych.isTransitioningPose = false;
  });

  addGroup('Передний фон');
  addBtn('Пол (перед): стоять в центре', () => {
    const w = window.mukhychWorld;
    if (!w) return;
    placeOnFloor(w, 'front', 50, 50);
    w.mukhych.state = 'idle';
    w.mukhych.direction = 'front';
    w.renderSprite();
  });
  addBtn('Пол (перед): лечь в центре', () => {
    const w = window.mukhychWorld;
    if (!w) return;
    const nextFacing = w.mukhych.facing === -1 ? 1 : -1;
    placeOnFloor(w, 'front', nextFacing === -1 ? 42 : 58, 50);
    w.startLying(60000, 'side', nextFacing);
  });
  addBtn('Шторы: мгновенно откр / закр', () => {
    const room = window.mukhychWorld?.currentRoom;
    if (room) room.setCurtainsClosed(!room.state.curtainsClosed, window.mukhychWorld);
  });

  addGroup('Задний фон (мгновенно)');
  addBtn('Пол (зад, у дивана): стоять', () => {
    const w = window.mukhychWorld;
    if (!w) return;
    placeOnFloor(w, 'back', 66, 62);
    w.mukhych.state = 'idle';
    w.mukhych.direction = 'front';
    w.renderSprite();
  });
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
  addBtn('Диван: лечь (влево / вправо)', () => {
    const w = window.mukhychWorld;
    const sofa = w?.getActiveFurnitureColliders('back')?.find(c => c.id === 'sofa');
    if (!w || !sofa) return;
    placeOnSofa(w);
    const wb = sofa.surface.walkBounds;
    const lieBounds = w.getSurfacePoseBoundsX?.(sofa, 'lying') || wb;
    const facingDir = w.mukhych.facing === -1 ? 1 : -1;
    w.mukhych.sitSpot = null;
    w.mukhych.lieSpot = 'cushions';
    w.mukhych.x = facingDir === -1 ? lieBounds.minX : lieBounds.maxX;
    w.mukhych.y = wb.maxY;
    w.syncSurfaceLocalFromWorld();
    w.startLying(60000, 'side', facingDir);
  });
  addBtn('Пол (зад): лечь перед диваном', () => {
    const w = window.mukhychWorld;
    if (!w) return;
    placeOnFloor(w, 'back', 52, 68);
    const nextFacing = w.mukhych.facing === -1 ? 1 : -1;
    w.startLying(60000, 'side', nextFacing);
  });

  addGroup('Диван и свет');
  addBtn('Диван: толкнуть вправо (dx +8)', () => {
    window.mukhychWorld?.moveFurnitureBy('sofa', 8, 0, 0);
  });
  addBtn('Диван: выдвинуть вперёд (dy +8)', () => {
    window.mukhychWorld?.moveFurnitureBy('sofa', 0, 8, 0);
  });
  addBtn('Диван: вернуть в (0, 0, 0)', () => {
    window.mukhychWorld?.resetFurnitureOffsets('sofa');
  });
  addBtn('Свет: мгновенно вкл / выкл', () => {
    const room = window.mukhychWorld?.currentRoom;
    if (room) room.setLightOn(!room.state.lightOn, window.mukhychWorld, true);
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


  // === ПОДГОНКА МАСШТАБА И ВЫСОТЫ ПОЗ (lying / sitting / squat; ходьба не трогается) ===
  window.mukhychDevPoseTune = {
    lyingFloor: { scaleMult: 1.0, bottomFix: 0 },
    lyingSurface: { scaleMult: 0.88, bottomFix: 0 },
    sitting: { scaleMult: 1.0, bottomFix: 0 },
    squat: { scaleMult: 1.0, bottomFix: 0 }
  };

  let activeTunePose = 'lyingFloor';
  addGroup('Подгонка позы (без ходьбы)');

  const poseReadout = document.createElement('div');
  poseReadout.style.cssText = 'font-family:monospace; font-size:10px; padding:4px; background:#141312; border:1px solid #3c3836; color:#e4dfd7;';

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
  // === ВКЛАДКА КОМНАТЫ: КОЛЛАЙДЕРЫ ПО КЛИКУ НА МЕБЕЛЬ + ПЛАНЫ + ПОЯС ===
  let debugOverlay = null;
  let debugTimer = null;
  let selFurn = null;

  function worldToScreenPoint(world, wx, wy) {
    const depth = Math.max(0, Math.min(1.3, wy / 100));
    const p = (world.isLookingBack && world.currentRoom.backPerspective)
      ? world.currentRoom.backPerspective
      : world.currentRoom.perspective;
    const bottomPercent = p.floorTopPercent - depth * (p.floorTopPercent - p.floorBottomPercent);
    const spread = wx < 50
      ? (p?.depthSpreadLeft ?? p?.depthSpread ?? 0.45)
      : (p?.depthSpreadRight ?? p?.depthSpread ?? 0.45);
    const perspX = 50 + (wx - 50) * ((1 - spread) + spread * depth);
    const camShift = world.isLookingBack ? 0 : (-world.cameraAngle * 0.375);
    return { left: perspX + camShift, bottom: bottomPercent };
  }

  function makeBox(left, bottom, right, top, borderStyle, bgColor, labelText) {
    const box = document.createElement('div');
    box.style.cssText = `position:absolute; left:${left}%; bottom:${bottom}%; width:${Math.max(0.5, right - left)}%; height:${Math.max(0.5, top - bottom)}%; border:${borderStyle}; background:${bgColor}; box-sizing:border-box; pointer-events:none;`;
    if (labelText) {
      const tag = document.createElement('span');
      tag.textContent = labelText;
      tag.style.cssText = 'position:absolute; top:2px; left:2px; font-size:9px; padding:1px 3px; background:rgba(0,0,0,0.75); color:#fff; white-space:nowrap;';
      box.appendChild(tag);
    }
    return box;
  }

  function makeTrap(pTL, pTR, pBR, pBL, borderStyle, bgColor, labelText) {
    const left = Math.min(pBL.left, pBR.left, pTL.left, pTR.left);
    const right = Math.max(pBL.left, pBR.left, pTL.left, pTR.left);
    const bottom = Math.min(pBL.bottom, pBR.bottom, pTL.bottom, pTR.bottom);
    const top = Math.max(pBL.bottom, pBR.bottom, pTL.bottom, pTR.bottom);
    const box = makeBox(left, bottom, right, top, borderStyle, bgColor, labelText);
    const bw = Math.max(0.001, right - left), bh = Math.max(0.001, top - bottom);
    const pct = (pt) => `${(((pt.left - left) / bw) * 100).toFixed(1)}% ${(100 - ((pt.bottom - bottom) / bh) * 100).toFixed(1)}%`;
    box.style.clipPath = `polygon(${pct(pTL)}, ${pct(pTR)}, ${pct(pBR)}, ${pct(pBL)})`;
    return box;
  }

  function bindFurnitureClicks(enable) {
    const w = window.mukhychWorld;
    const room = w?.currentRoom;
    if (!room?.furnitureVisuals) return;
    Object.keys(room.furnitureVisuals).forEach((id) => {
      const el = document.getElementById(`roomFurn_${room.id}_${id}`);
      if (!el) return;
      el.style.pointerEvents = enable ? 'auto' : 'none';
      el.style.cursor = enable ? 'pointer' : 'default';
      if (!el.dataset.devClickBound) {
        el.dataset.devClickBound = '1';
        el.addEventListener('click', (e) => {
          if (!debugOverlay) return;
          e.stopPropagation();
          selFurn = (selFurn === id) ? null : id;
          drawColliderFrames();
          refreshRoomTab();
        });
      }
    });
  }

  function drawColliderFrames() {
    if (!debugOverlay) return;
    debugOverlay.innerHTML = '';
    const w = window.mukhychWorld;
    if (!w || !w.currentRoom) return;

    bindFurnitureClicks(true);
    const zone = w.isLookingBack ? 'back' : 'front';
    const wbRoom = w.getZoneWalkBounds(zone);

    // 1. Всегда показываем границы пола текущего плана
    debugOverlay.appendChild(makeTrap(
      worldToScreenPoint(w, wbRoom.minX, wbRoom.minY),
      worldToScreenPoint(w, wbRoom.maxX, wbRoom.minY),
      worldToScreenPoint(w, wbRoom.maxX, wbRoom.maxY),
      worldToScreenPoint(w, wbRoom.minX, wbRoom.maxY),
      '2px dashed #00d8ff', 'rgba(0, 216, 255, 0.04)', `Пол (${zone}) [y:${wbRoom.minY}..${wbRoom.maxY}]`
    ));

    // 2. Коллайдер мебели — ТОЛЬКО для той, по которой тыкнули мышкой
    if (selFurn) {
      const item = w.getActiveFurnitureColliders(zone).find(c => c.id === selFurn);
      if (item?.solid) {
        const s = item.solid;
        const fMinX = s.frontMinX ?? s.minX, fMaxX = s.frontMaxX ?? s.maxX;
        const bMinX = s.backMinX ?? (s.minX + (s.sideBevel || 0));
        const bMaxX = s.backMaxX ?? (s.maxX - (s.sideBevel || 0));

        debugOverlay.appendChild(makeTrap(
          worldToScreenPoint(w, bMinX, s.minY), worldToScreenPoint(w, bMaxX, s.minY),
          worldToScreenPoint(w, fMaxX, s.maxY), worldToScreenPoint(w, fMinX, s.maxY),
          '2px solid #ff4d4d', 'rgba(255,77,77,0.18)', `${item.id} [y:${Math.round(s.minY)}..${Math.round(s.maxY)}]`
        ));

        const fDS = 0.55 + 0.45 * Math.max(0, Math.min(1.3, s.maxY / 100));
        const bDS = 0.55 + 0.45 * Math.max(0, Math.min(1.3, s.minY / 100));
        const basePadX = w.footPadding?.x || 0, basePadY = w.footPadding?.y || 0;
        const fPX = basePadX / fDS, fPY = basePadY / Math.max(0.75, fDS);
        const bPX = basePadX / bDS, bPY = basePadY / Math.max(0.75, bDS);

        debugOverlay.appendChild(makeTrap(
          worldToScreenPoint(w, bMinX - bPX, s.minY - bPY),
          worldToScreenPoint(w, bMaxX + bPX, s.minY - bPY),
          worldToScreenPoint(w, fMaxX + fPX, s.maxY + fPY),
          worldToScreenPoint(w, fMinX - fPX, s.maxY + fPY),
          '1px dashed #ffae42', 'rgba(255,174,66,0.09)', '+footPadding'
        ));
      }
      if (item?.surface?.walkBounds) {
        const wb = item.surface.walkBounds, lift = item.surface.liftPercent || 0;
        const s1 = worldToScreenPoint(w, wb.minX, wb.minY), s2 = worldToScreenPoint(w, wb.maxX, wb.maxY);
        debugOverlay.appendChild(makeBox(Math.min(s1.left, s2.left), Math.min(s1.bottom, s2.bottom) + lift, Math.max(s1.left, s2.left), Math.max(s1.bottom, s2.bottom) + lift, '2px solid #4dff88', 'rgba(77,255,136,0.14)', 'walkBounds'));
      }
    }

    // 3. Пояс и точка Мухыча — ТОЛЬКО если он сейчас на этом же плане!
    if ((w.mukhych.zone === 'back') === Boolean(w.isLookingBack)) {
      const mPt = worldToScreenPoint(w, w.mukhych.x, w.mukhych.y);
      const dot = document.createElement('div');
      dot.style.cssText = `position:absolute; left:${mPt.left}%; bottom:${mPt.bottom}%; width:8px; height:8px; transform:translate(-50%, 50%); border-radius:50%; background:#4da6ff; border:1px solid #fff;`;
      debugOverlay.appendChild(dot);

      const curLvl = w.getCurrentPoseLevel ? w.getCurrentPoseLevel() : 3;
      const hipH = w.getScaledHipHeight ? w.getScaledHipHeight(curLvl) : (w.poseHipHeight?.[curLvl] ?? 0);
      const supportLift = w.getCurrentSupportLift ? w.getCurrentSupportLift() : 0;
      const hipLine = document.createElement('div');
      hipLine.style.cssText = `position:absolute; left:${mPt.left - 8}%; bottom:${mPt.bottom + supportLift + hipH}%; width:16%; height:2px; background:#00d8ff;`;
      debugOverlay.appendChild(hipLine);
    }
  }

  // Строим интерфейс вкладки комнаты (внутри roomBody)
  const showColBtn = addBtn('Отображать коллайдеры: ВЫКЛ', () => {
    const vp = document.getElementById('gameViewport');
    if (!vp) return;
    if (debugOverlay) {
      debugOverlay.remove(); debugOverlay = null;
      clearInterval(debugTimer); debugTimer = null;
      bindFurnitureClicks(false);
      showColBtn.textContent = 'Отображать коллайдеры: ВЫКЛ';
      refreshRoomTab();
      return;
    }
    debugOverlay = document.createElement('div');
    debugOverlay.style.cssText = 'position:absolute; inset:0; pointer-events:none; z-index:88;';
    vp.appendChild(debugOverlay);
    drawColliderFrames();
    debugTimer = setInterval(drawColliderFrames, 200);
    showColBtn.textContent = 'Отображать коллайдеры: ВКЛ';
    refreshRoomTab();
  }, roomBody);
  showColBtn.style.background = '#3b2424';

  const planSwitchBtn = addBtn('План: ПЕРЕДНИЙ (переключить)', () => {
    const w = window.mukhychWorld;
    if (!w) return;
    selFurn = null;
    switchView(!w.isLookingBack);
    if (debugOverlay) drawColliderFrames();
    refreshRoomTab();
  }, roomBody);

  // Свои настройки пола и стен для активного плана (переднего или заднего)
  addGroup('Границы пола и стен плана', roomBody);
  const floorInfo = document.createElement('div');
  floorInfo.style.cssText = 'font-family:monospace; font-size:10px; color:#00d8ff; line-height:1.4;';
  roomBody.appendChild(floorInfo);

  const floorSliders = {};
  [
    ['depthSpreadLeft', 'Наклон левой стены (left)', 0.05, 0.95, 0.01],
    ['depthSpreadRight', 'Наклон правой стены (right)', 0.05, 0.95, 0.01],
    ['minX', 'Левая стена (minX)', -120, 45, 0.5],
    ['maxX', 'Правая стена (maxX)', 55, 220, 0.5],
    ['minY', 'Задняя стена (minY)', -40, 50, 0.5],
    ['maxY', 'Передний край (maxY)', 60, 140, 0.5],
    ['floorTopPercent', 'Высота плинтуса (top)', 10, 70, 0.5]
  ].forEach(([k, title, min, max, st]) => {
    const sl = makeSlider(title, min, max, st, (val) => {
      const w = window.mukhychWorld, room = w?.currentRoom;
      if (!room) return;
      const isBack = Boolean(w.isLookingBack);
      const wb = isBack ? room.backWalkBounds : room.walkBounds;
      const p = isBack ? (room.backPerspective || room.perspective) : room.perspective;
      if (k === 'floorTopPercent') { if (p) p.floorTopPercent = val; }
      else if (k === 'depthSpreadLeft' || k === 'depthSpreadRight') {
        if (p) {
          p.depthSpreadLeft = p.depthSpreadLeft ?? p.depthSpread ?? 0.45;
          p.depthSpreadRight = p.depthSpreadRight ?? p.depthSpread ?? 0.45;
          p[k] = val;
        }
      }
      else if (wb) wb[k] = val;
      w.currentRoom?.renderRoomObjects?.();
      w.renderSprite();
      if (debugOverlay) drawColliderFrames();
      refreshRoomTab();
    });
    floorSliders[k] = sl.input;
    roomBody.appendChild(sl.wrap);
  });


  // Блок настроек мебели — появляется ТОЛЬКО когда тыкнули по мебели на экране
  const furnBox = document.createElement('div');
  furnBox.style.cssText = 'display:none; flex-direction:column; gap:5px; padding:6px; background:#151413; border:1px solid #ff4d4d;';
  roomBody.appendChild(furnBox);

  const furnTitle = document.createElement('div');
  furnTitle.style.cssText = 'font-family:monospace; font-size:10px; color:#ff4d4d; font-weight:bold;';
  furnBox.appendChild(furnTitle);

  const colProps = [
    ['leftWidth', 'Низ лево (leftWidth)', 2, 80],
    ['rightWidth', 'Низ право (rightWidth)', 2, 80],
    ['backLeftWidth', 'Верх лево (backLeftWidth)', 2, 80],
    ['backRightWidth', 'Верх право (backRightWidth)', 2, 80],
    ['backDepth', 'Верхняя грань (backDepth)', 0, 80],
    ['frontDepth', 'Нижняя грань (frontDepth)', -30, 60],
    ['sideBevel', 'Скос трапеции (sideBevel)', 0, 40]
  ];
  const colInputs = {};

  function applyColEdit() {
    const w = window.mukhychWorld;
    if (!w) return;
    w.currentRoom?.renderRoomObjects?.();
    w.resolveOverlaps();
    if (w.mukhych.state === 'walking') { w.mukhych.waypoints = []; w.mukhych.state = 'idle'; }
    w.renderSprite();
    if (debugOverlay) drawColliderFrames();
    refreshRoomTab();
  }

  colProps.forEach(([key, title, min, max]) => {
    const sl = makeSlider(title, min, max, 0.5, (val) => {
      const cfg = window.mukhychWorld?.currentRoom?.furnitureVisuals?.[selFurn];
      if (cfg?.solidOffset) { cfg.solidOffset[key] = val; applyColEdit(); }
    });
    colInputs[key] = sl.input;
    furnBox.appendChild(sl.wrap);
  });

  const passBtn = addBtn('Проход сзади: ДА', () => {
    const cfg = window.mukhychWorld?.currentRoom?.furnitureVisuals?.[selFurn];
    if (cfg) { cfg.allowPassBehind = cfg.allowPassBehind === false; applyColEdit(); }
  }, furnBox);

  const copyBtn = addBtn('Скопировать solidOffset', () => {
    const cfg = window.mukhychWorld?.currentRoom?.furnitureVisuals?.[selFurn];
    if (!cfg) return;
    navigator.clipboard?.writeText(`solidOffset: ${JSON.stringify(cfg.solidOffset)},\nallowPassBehind: ${cfg.allowPassBehind !== false},`);
    copyBtn.textContent = 'Скопировано!';
    setTimeout(() => { copyBtn.textContent = 'Скопировать solidOffset'; }, 1000);
  }, furnBox);

  let activeHipLvl = 2;
  addGroup('Высота пояса Мухыча', roomBody);
  const hipReadout = document.createElement('div');
  hipReadout.style.cssText = 'font-family:monospace; font-size:10px; color:#00d8ff;';
  roomBody.appendChild(hipReadout);

  const hipSlider = makeSlider('Уровень пояса (%)', 0, 45, 0.5, (val) => {
    const w = window.mukhychWorld;
    if (w?.poseHipHeight) { w.poseHipHeight[activeHipLvl] = val; refreshRoomTab(); if (debugOverlay) drawColliderFrames(); }
  });
  [2, 1, 3, 0].forEach(lvl => addBtn(`Пояс: lvl ${lvl}`, () => { activeHipLvl = lvl; refreshRoomTab(); }, roomBody));
  roomBody.appendChild(hipSlider.wrap);

  function refreshRoomTab() {
    const w = window.mukhychWorld, room = w?.currentRoom;
    if (!room) return;
    const isBack = Boolean(w.isLookingBack);
    planSwitchBtn.textContent = `План: ${isBack ? 'ЗАДНИЙ' : 'ПЕРЕДНИЙ'} (переключить)`;

    const wb = isBack ? room.backWalkBounds : room.walkBounds;
    const p = isBack ? (room.backPerspective || room.perspective) : room.perspective;
    if (wb && p) {
      const spL = p.depthSpreadLeft ?? p.depthSpread ?? 0.45;
      const spR = p.depthSpreadRight ?? p.depthSpread ?? 0.45;
      floorSliders.depthSpreadLeft.value = String(spL);
      floorSliders.depthSpreadRight.value = String(spR);
      floorSliders.minX.value = String(wb.minX);
      floorSliders.maxX.value = String(wb.maxX);
      floorSliders.minY.value = String(wb.minY);
      floorSliders.maxY.value = String(wb.maxY);
      floorSliders.floorTopPercent.value = String(p.floorTopPercent);
      floorInfo.textContent = `X:[${wb.minX}..${wb.maxX}] Y:[${wb.minY}..${wb.maxY}] top:${p.floorTopPercent} L:${spL.toFixed(2)} R:${spR.toFixed(2)}`;
    }

    const cfg = (debugOverlay && selFurn) ? room.furnitureVisuals?.[selFurn] : null;
    if (cfg?.solidOffset) {
      furnBox.style.display = 'flex';
      const so = cfg.solidOffset;
      furnTitle.textContent = `Выбрано тыком: ${selFurn}`;
      colProps.forEach(([k]) => {
        const val = k === 'backLeftWidth' ? (so.backLeftWidth ?? so.leftWidth)
          : k === 'backRightWidth' ? (so.backRightWidth ?? so.rightWidth)
          : (so[k] ?? 0);
        colInputs[k].value = String(val);
      });
      passBtn.textContent = `Проход сзади: ${cfg.allowPassBehind !== false ? 'ДА' : 'НЕТ'}`;
    } else {
      furnBox.style.display = 'none';
    }

    const hipVal = w?.poseHipHeight?.[activeHipLvl] ?? 0;
    hipSlider.input.value = String(hipVal);
    hipReadout.textContent = `Пояс lvl ${activeHipLvl}: ${hipVal}%`;

  } document.body.appendChild(btn);
  document.body.appendChild(panel);
})();
