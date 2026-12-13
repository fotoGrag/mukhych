// memory.js — Долговременная память Мухыча на базе IndexedDB (заметки + музыка + фотографии)

class MukhychMemory {
  constructor() {
    this.dbName = 'MukhychVaultDB';
    this.dbVersion = 2; // Обновили версию для добавления хранилища картинок
    this.db = null;
  }

  async init() {
    if (this.db) return this.db;

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.dbVersion);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains('notes')) {
          db.createObjectStore('notes', { keyPath: 'name' });
        }
        if (!db.objectStoreNames.contains('audio')) {
          db.createObjectStore('audio', { keyPath: 'name' });
        }
        if (!db.objectStoreNames.contains('images')) {
          db.createObjectStore('images', { keyPath: 'fileName' });
        }
      };

      request.onsuccess = (event) => {
        this.db = event.target.result;
        resolve(this.db);
      };

      request.onerror = (event) => {
        console.error('Ошибка базы памяти Мухыча:', event.target.error);
        reject(event.target.error);
      };
    });
  }

  async saveNote(noteObj) {
    await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('notes', 'readwrite');
      tx.objectStore('notes').put(noteObj);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async getAllNotes() {
    await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('notes', 'readonly');
      const req = tx.objectStore('notes').getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async saveAudioFile(name, fileBlob) {
    await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('audio', 'readwrite');
      tx.objectStore('audio').put({ name, blob: fileBlob });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async getAllAudio() {
    await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('audio', 'readonly');
      const req = tx.objectStore('audio').getAll();
      req.onsuccess = () => {
        const items = req.result || [];
        resolve(items.map(item => ({
          name: item.name,
          url: URL.createObjectURL(item.blob)
        })));
      };
      req.onerror = () => reject(req.error);
    });
  }

  // Сохранить фотографию в память периода (для наклейки на экран, стену или спрайт порванного фото)
  async saveImageFile(fileName, fileBlob) {
    await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('images', 'readwrite');
      tx.objectStore('images').put({ fileName, blob: fileBlob });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  // Получить все сохраненные фотографии периода
  async getAllImages() {
    await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('images', 'readonly');
      const req = tx.objectStore('images').getAll();
      req.onsuccess = () => {
        const items = req.result || [];
        resolve(items.map(item => ({
          fileName: item.fileName,
          url: URL.createObjectURL(item.blob)
        })));
      };
      req.onerror = () => reject(req.error);
    });
  }

  // Полная очистка памяти при смене периода
  async clearAllMemory() {
    await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['notes', 'audio', 'images'], 'readwrite');
      tx.objectStore('notes').clear();
      tx.objectStore('audio').clear();
      tx.objectStore('images').clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }
}

window.mukhychMemory = new MukhychMemory();
