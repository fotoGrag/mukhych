const BedroomLocation = {
  id: 'bedroom',
  name: 'Спальня',

  assets: {
    bg: 'assets/room_bg.png',
    back: 'assets/room_back.png'
  },

    // Перспектива ПЕРЕДНЕГО фона (глубокая комната с окном)
  perspective: {
    floorTopPercent: 33,
    floorBottomPercent: -65,
    minScale: 0.88,
    maxScale: 2.65
  },

  // Перспектива ЗАДНЕГО фона (стена близко к игроку, где стоит диван)
  backPerspective: {
    floorTopPercent: 18,     // Низкий плинтус как на 1-м скрине
    floorBottomPercent: -65,
    minScale: 1.45,          // Минимальный размер у этой стены крупнее, так как стена близко!
    maxScale: 2.65           // Максимальный размер впритык — такой же, как спереди
  },

  walkBounds: {
    minX: 14,
    maxX: 86,
    minY: 0,
    maxY: 100
  },

  // Более строгие границы для узкого пространства у задней стены
  backWalkBounds: {
    minX: 25,
    maxX: 75,
    minY: 10,
    maxY: 90
  },

  furnitureVisuals: {
    sofa: {
      side: 'back',              // Диван стоит у ЗАДНЕЙ стены (виден, когда оборачиваешься назад!)
      sprite: 'assets/sofa.png',
      x: 50,                     // По центру задней стены
      y: 5,                      // Вплотную к задней стене
      width: '105vh',            // Большой диван почти во всю ширину стены
      height: '58vh'
    }
  },



  // Базовое состояние спальни при старте периода
  state: JSON.parse(localStorage.getItem('mukhych_bedroom_state')) || {
    furnitureLayout: 'normal', // 'normal' | 'shifted' | 'barricade'
    wallStickers: [],
    messLevel: 0,

    // Базовые предметы в спальне:
    // group: 'furniture' | 'hobby'
    // value: примерная ценность (1-100), чтобы отличать продажу ради мелочи от реального кризиса
    // status: 'in_room' | 'in_closet' | 'sold'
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

  // Вспомогательный метод: подставить конкретную модель камеры из brain.js позже
  setCameraModel(modelName) {
    const cam = this.state.items.find(i => i.id === 'camera');
    if (cam && modelName) {
      cam.customName = modelName;
      this.saveRoomState();
    }
  },

  // Добавить новый предмет (например, когда в другом скрипте появится скейт)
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
    // Если в мозге уже выбрана любимая камера — сразу обновляем её название в комнате
    const favCam = brainState?.traits?.favorite_camera?.lockedValue;
    if (favCam) this.setCameraModel(favCam);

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
    const traits = brainState.personalityTraits || [];
    const budget = brainState.budget ?? 100;
    const collectorsActive = Boolean(brainState.collectorsAtDoor);

    // 1. ВЗАИМОДЕЙСТВИЕ С ДИВАНОМ: Подходит и пинает его (если психует или злой)
    const sofaItem = this.state.items.find(i => i.id === 'sofa');
    if (sofaItem && sofaItem.status === 'in_room' && brainState.mood === 'extremely_negative' && Math.random() < 0.25) {
      // Отправляем Мухыча прямо к дивану
      world.mukhych.state = 'walking';
      world.mukhych.targetX = this.furnitureVisuals.sofa.x + 15;
      world.mukhych.targetY = this.furnitureVisuals.sofa.y;

      // Через пару секунд, когда дойдет — пинает и сдвигает диван
      setTimeout(() => {
        if (sofaItem.status !== 'in_room') return;
        this.state.furnitureLayout = this.state.furnitureLayout === 'normal' ? 'shifted' : 'normal';
        this.saveRoomState();
        this.renderRoomObjects();
      }, 2200);
    }

        // 2. Экономика и судьба предметов (не чаще раза в 10 минут и с низким шансом)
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
      }
    }


     // 3. Баррикада спальни ОТ ИГРОКА (пока отключено; сработает только когда игрок в другой комнате)
    const ENABLE_PLAYER_BARRICADE = false;
    const playerInBedroom = !world.playerRoom || world.playerRoom === 'bedroom';

    if (ENABLE_PLAYER_BARRICADE && !playerInBedroom && this.state.furnitureLayout !== 'barricade') {
      const canBarricade = false; // TODO: подставить нужные черты/состояния (не зависит от вражды)
      if (canBarricade && Math.random() < 0.02) {
        this.state.furnitureLayout = 'barricade';
        this.saveRoomState();
        this.renderRoomObjects();
      }
    }


    // 4. Наклеивание фото из Obsidian на стену
    if (Math.random() < 0.25 && window.mukhychMemory) {
      const images = await window.mukhychMemory.getAllImages();
      if (images.length > 0 && this.state.wallStickers.length < 8) {
        const randomImg = images[Math.floor(Math.random() * images.length)];
        if (!this.state.wallStickers.some(s => s.fileName === randomImg.fileName)) {
          this.state.wallStickers.push({
            fileName: randomImg.fileName,
            x: Math.floor(Math.random() * 60) + 20,
            y: Math.floor(Math.random() * 25) + 15,
            rot: Math.floor(Math.random() * 30) - 15
          });
          this.saveRoomState();
          this.renderRoomObjects();
          world.showSubtitle('*шуршит скотчем у стены*');
        }
      }
    }
  },

  async renderRoomObjects() {
    const roomLayer = document.getElementById('roomWorldLayer');
    if (!roomLayer) return;

    let propsContainer = document.getElementById('bedroomPropsLayer');
    if (!propsContainer) {
      propsContainer = document.createElement('div');
      propsContainer.id = 'bedroomPropsLayer';
      propsContainer.style.cssText = 'position:absolute; inset:0; pointer-events:none; z-index:5;';
      roomLayer.appendChild(propsContainer);
    }
    propsContainer.innerHTML = '';

      // 1. Рендерим ДИВАН (только если он в комнате И игрок повернут к нужной стороне стены)
    const isBack = Boolean(window.mukhychWorld?.isLookingBack);
    const sofaItem = this.state.items.find(i => i.id === 'sofa');
    const sofaSideMatch = (this.furnitureVisuals.sofa.side === 'back') === isBack;

    if (sofaItem && sofaItem.status === 'in_room' && sofaSideMatch) {
      const cfg = this.furnitureVisuals.sofa;
      const depth = cfg.y / 100;
      const p = isBack ? this.backPerspective : this.perspective;
      const bottomPos = p.floorTopPercent - depth * (p.floorTopPercent - p.floorBottomPercent);


      // Сдвиг и наклон дивана после пинка или при баррикаде
      let shiftX = 0;
      let rot = 0;
      if (this.state.furnitureLayout === 'shifted') {
        shiftX = 6; // Сдвинулся в сторону от пинка
        rot = -3;
      } else if (this.state.furnitureLayout === 'barricade') {
        shiftX = 28; // Перегородил проход
        rot = 8;
      }

      const sofaEl = document.createElement('div');
      sofaEl.id = 'bedroomSofaObj';
      sofaEl.style.cssText = `
        position: absolute;
        left: ${cfg.x + shiftX}%;
        bottom: ${Math.max(0, bottomPos)}%;
        width: ${cfg.width};
        height: ${cfg.height};
        transform: translateX(-50%) rotate(${rot}deg);
        transition: left 0.35s cubic-bezier(0.2, 1.4, 0.4, 1), transform 0.35s ease;
        z-index: ${Math.round(10 + depth * 50)};
        display: flex;
        align-items: flex-end;
        justify-content: center;
      `;

      // Если картинка assets/sofa.png уже есть — покажем её, иначе аккуратную тетрадную заглушку
      if (window.mukhychWorld && window.mukhychWorld.checkAsset(cfg.sprite)) {
        sofaEl.innerHTML = `<img src="${cfg.sprite}" style="width:100%; height:100%; object-fit:contain;" alt="Диван">`;
      } else {
        sofaEl.innerHTML = `
          <div style="width:100%; height:70%; border:2px dashed #5c5449; background:rgba(24,22,20,0.65); color:#a89984; display:flex; align-items:center; justify-content:center; font-size:12px;">
            [ДИВАН: ${this.state.furnitureLayout}]
          </div>
        `;
      }
      propsContainer.appendChild(sofaEl);
    }

    // 2. Рендерим наклеенные фото из Obsidian
    if (this.state.wallStickers.length > 0 && window.mukhychMemory) {
      const savedImages = await window.mukhychMemory.getAllImages();
      const imgMap = Object.fromEntries(savedImages.map(i => [i.fileName, i.url]));

      this.state.wallStickers.forEach(sticker => {
        const url = imgMap[sticker.fileName];
        if (!url) return;
        const imgEl = document.createElement('img');
        imgEl.src = url;
        imgEl.style.cssText = `
          position: absolute;
          left: ${sticker.x}%;
          top: ${sticker.y}%;
          width: 55px;
          height: 55px;
          object-fit: cover;
          border: 2px solid #eee;
          box-shadow: 0 2px 6px rgba(0,0,0,0.6);
          transform: rotate(${sticker.rot}deg);
        `;
        propsContainer.appendChild(imgEl);
      });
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


