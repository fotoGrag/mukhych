// memory.js — Долговременная память Мухыча на базе IndexedDB (только музыка)

class MukhychMemory {
  constructor() {
    this.dbName = 'MukhychVaultDB';
    this.dbVersion = 4;
    this.db = null;
  }

  async init() {
    if (this.db) return this.db;

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.dbVersion);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (db.objectStoreNames.contains('notes')) db.deleteObjectStore('notes');
        if (db.objectStoreNames.contains('note_edits')) db.deleteObjectStore('note_edits');
        if (!db.objectStoreNames.contains('audio')) {
          db.createObjectStore('audio', { keyPath: 'name' });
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

  async clearAllMemory() {
    await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['audio'], 'readwrite');
      tx.objectStore('audio').clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }
}

window.mukhychMemory = new MukhychMemory();
