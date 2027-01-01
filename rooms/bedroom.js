const BedroomLocation = {
  id: 'bedroom',
  name: 'Спальня',

  assets: {
    bg: 'assets/bedroom/BG/room_bg.png',
    back: 'assets/bedroom/BG/room_back.png'
  },

  perspective: {
    floorTopPercent: 46.5,
    floorBottomPercent: -45,
    minScale: 0.98,
    maxScale: 3.1,
    depthSpreadLeft: 0.61,
    depthSpreadRight: 0.52
  },

  backPerspective: {
    floorTopPercent: 25,
    floorBottomPercent: -45,
    depthSpread: 0.18,
    minScale: 1.32,
    maxScale: 3.1
  },

  walkBounds: {
    minX: -54.5,
    maxX: 149,
    minY: 0,
    maxY: 100
  },

  backWalkBounds: {
    minX: -5.5,
    maxX: 105.5,
    minY: 17.5,
    maxY: 96
  },


  // Единый реестр всей мебели комнаты (сюда легко добавлять новую мебель)
  furnitureVisuals: {
sofa: {
  side: 'back',
  sprite: 'assets/bedroom/base%20Furniture/sofa.png',
  x: 42,
  y: 45,
  width: '132vh',
  height: '66vh',

  solidOffset: {
    leftWidth: 37.5,
    rightWidth: 37.5,
    backDepth: 22,
    frontDepth: -10,
    sideBevel: 5.5
  },

  allowPassBehind: true,

      screenCoverOffset: {
        left: -32,
        right: 18,
        height: 52
      },

      surface: {
        widthInBodyLengths: 1.35,
        liftPercent: 24.5,
        lieLiftPercent: -13.0,
        defaultSpot: 'cushions',
        walkOffset: {
          left: -24,
          right: 24,
          back: -4,
          front: 0
        },
        poseBounds: {
          lying: { left: -10, right: 10 },
          sitting: { left: -22, right: 22 }
        },
        spots: {
          cushions: {
            weight: 0.8,
            yMode: 'front',
            allowDirectFloorSit: true,
            seatLift: 24.5,
            customLift: -9
          },
          backrest: {
            weight: 0.2,
            xRatioMax: 0.35,
            yMode: 'back',
            allowDirectFloorSit: false,
            seatLift: 46,
            customLift: 18.5
          }
        },
        poseLift: {
          lying: 14.5,
          lyingBackrest: 22.0,
          squat: 21,
          cute: -9
        },
        spotSeatLift: {
          cushions: 24.5,
          backrest: 46
        }
      }
    }
  },


  // Интерактивные точки этой комнаты (для универсального подхода из story.js)
  interactables: {
    curtains: {
      zone: 'front',
      objectScreenX: 29.8,
      objectScreenY: 30,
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
      objectScreenY: 49,
      objectDepthY: 24.5,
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

  getFurnitureColliders(zone) {
    const result = [];
    const w = window.mukhychWorld;
    if (!w) return result;

    for (const [id, cfg] of Object.entries(this.furnitureVisuals)) {
      if (cfg.side !== zone) continue;
      const itemState = this.state.items.find(i => i.id === id);
      if (!itemState || itemState.status !== 'in_room') continue;

      let customLift = null;
      if (cfg.surface?.poseLift) {
        const pl = cfg.surface.poseLift;
        if (w.mukhych.state === 'lying') {
          customLift = (w.mukhych.lieSpot === 'backrest' && pl.lyingBackrest !== undefined) ? pl.lyingBackrest : (pl.lying ?? null);
        } else if (w.mukhych.state === 'sitting') {
          if (w.mukhych.sitStyle === 'squat') {
            customLift = pl.squat ?? null;
          } else {
            const spotCfg = cfg.surface.spots?.[w.mukhych.sitSpot];
            customLift = spotCfg?.customLift ?? pl.cute ?? null;
          }
        }
      }

      const col = w.buildFurnitureCollider(this, id, cfg, itemState.status, customLift);
      if (col) result.push(col);
    }

    return result;
  },

  // Тонкие обёртки для совместимости с кнопками из dev.js
  getSofaSeatTarget(spot = 'cushions') {
    return window.mukhychWorld?.getSurfaceSeatTarget('sofa', spot) || { x: 40, y: 32 };
  },

  startSitDownSequence(world, preferredSpot = null) {
    world?.startSitOnSurface('sofa', preferredSpot);
  },

  pickCustomWalkTarget(world) {
    const res = world.processSurfaceBehavior('sofa');
    return res ? res.target : null;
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
    // Периодически пробует камеру в комнате и формирует предпочтение (раз в ~5 минут)
    const camItem = this.state.items.find(i => i.id === 'camera');
    if (camItem && camItem.status === 'in_room' && window.mukhychCharacter) {
      const nextCamTry = this.nextCameraTryTime || 0;
      if (Date.now() >= nextCamTry && Math.random() < 0.04) {
        this.nextCameraTryTime = Date.now() + (240 + Math.random() * 240) * 1000;
        const pickedCam = window.mukhychCharacter.chooseCameraByScales();
        if (pickedCam) {
          this.setCameraModel(pickedCam);
          if (typeof renderBrainPanel === 'function') renderBrainPanel();
          if (typeof updateTechPanelCamera === 'function') updateTechPanelCamera(pickedCam);
        }
      }
    }

    const traits = brainState.personalityTraits || [];
    const budget = brainState.budget ?? 100;
    const collectorsActive = Boolean(brainState.collectorsAtDoor);

    const now = Date.now();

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
      overlay.style.background = 'radial-gradient(circle at 50% 18%, rgba(255, 232, 155, 0.05) 0%, rgba(255, 214, 110, 0.03) 55%, rgba(28, 22, 12, 0.22) 100%)';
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

    window.mukhychWorld?.renderRoomFurniture(this, 'bedroomPropsLayer');

    const propsContainer = document.getElementById('bedroomPropsLayer');
    const isBack = Boolean(window.mukhychWorld?.isLookingBack);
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
