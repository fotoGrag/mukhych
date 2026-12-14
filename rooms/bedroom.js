const BedroomLocation = {
  id: 'bedroom',
  name: 'Спальня',

  assets: {
    bg: 'assets/room_bg.png',
    back: 'assets/room_back.png'
  },

  perspective: {
    floorTopPercent: 34,
    floorBottomPercent: 0,
    minScale: 0.45,
    maxScale: 1.75
  },

  walkBounds: {
    minX: 18,
    maxX: 82,
    minY: 0,
    maxY: 100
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

    // 1. Судьба предметов в зависимости от ценности (value) и бюджета
    if (Math.random() < 0.15) {
      const inRoom = this.state.items.filter(i => i.status === 'in_room');

      // ОСТРЫЙ КРИЗИС (бюджет <= 15 или пришли коллекторы) -> выносит ценную мебель (value >= 80)
      if (budget <= 15 || collectorsActive) {
        const heavyItems = inRoom.filter(i => i.group === 'furniture' && i.value >= 80);
        if (heavyItems.length > 0 && Math.random() < 0.4) {
          const item = heavyItems[Math.floor(Math.random() * heavyItems.length)];
          item.status = 'sold';
          world.showSubtitle(`*вынес из спальни: ${this.getItemDisplayName(item).toLowerCase()}*`);
        }
      }
      // НАЧАЛЬНАЯ НЕХВАТКА ДЕНЕГ (budget < 45) -> продает вещи средней/низкой ценности (хобби)
      else if (budget < 45) {
        const affordableToSell = inRoom.filter(i => i.group === 'hobby' && i.value <= 60);
        if (affordableToSell.length > 0) {
          const item = affordableToSell[Math.floor(Math.random() * affordableToSell.length)];
          item.status = 'sold';
          world.showSubtitle(`Продал ${this.getItemDisplayName(item).toLowerCase()} (надо закрыть долги).`);
        }
      }
      // ИМПУЛЬСИВНАЯ ХОТЕЛКА (например, катушка для пленки) -> сливает самую дешевую мелочь (value <= 20)
      else if (Math.random() < 0.12) {
        const cheapItems = inRoom.filter(i => i.value <= 20);
        if (cheapItems.length > 0) {
          const item = cheapItems[Math.floor(Math.random() * cheapItems.length)];
          item.status = 'sold';
          world.showSubtitle(`Продал ${this.getItemDisplayName(item).toLowerCase()} (захотелось купить катушку для пленки).`);
        }
      }
      // БЮДЖЕТ В НОРМЕ -> чистюля уносит вещи категории hobby в кладовку
      else if (traits.includes('neat_freak') || Math.random() < 0.08) {
        const roomHobbies = inRoom.filter(i => i.group === 'hobby');
        if (roomHobbies.length > 0) {
          const item = roomHobbies[Math.floor(Math.random() * roomHobbies.length)];
          item.status = 'in_closet';
          world.showSubtitle(`*унес ${this.getItemDisplayName(item).toLowerCase()} в кладовку*`);
        }
      }

      this.saveRoomState();
      this.renderRoomObjects();
    }

    // 2. Перестановка или баррикада
    if (collectorsActive && this.state.furnitureLayout !== 'barricade' && Math.random() < 0.3) {
      this.state.furnitureLayout = 'barricade';
      this.saveRoomState();
      this.renderRoomObjects();
      world.showSubtitle('*двигает мебель к двери*');
    } else if (brainState.mood === 'extremely_negative' && Math.random() < 0.15) {
      this.state.furnitureLayout = this.state.furnitureLayout === 'normal' ? 'shifted' : 'normal';
      this.saveRoomState();
      this.renderRoomObjects();
      world.showSubtitle('*с грохотом сдвинул мебель*');
    }

    // 3. Наклеивание фото из Obsidian на стену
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

