// memory.js — Долговременная память Мухыча на базе IndexedDB (заметки + история правок + музыка + фото)

class MukhychMemory {
  constructor() {
    this.dbName = 'MukhychVaultDB';
    this.dbVersion = 3; // Версия 3: добавили таблицу истории изменений в заметках (note_edits)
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
        if (!db.objectStoreNames.contains('note_edits')) {
          db.createObjectStore('note_edits', { keyPath: 'id', autoIncrement: true });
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

  // Сравнение старого и нового текста заметки по строкам
  computeTextDiff(oldText, newText) {
    const oldLines = oldText.split('\n').map(l => l.trim()).filter(Boolean);
    const newLines = newText.split('\n').map(l => l.trim()).filter(Boolean);

    const oldSet = new Set(oldLines);
    const newSet = new Set(newLines);

    const added = newLines.filter(l => !oldSet.has(l));
    const removed = oldLines.filter(l => !newSet.has(l));

    return { added, removed };
  }

  // Сохранить заметку и зафиксировать, если в ней что-то изменили или стерли
  async saveNote(noteObj) {
    await this.init();

    // 1. Проверяем, была ли уже такая заметка в базе
    const existingNote = await new Promise((resolve) => {
      const tx = this.db.transaction('notes', 'readonly');
      const req = tx.objectStore('notes').get(noteObj.name);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });

    let detectedDiff = null;

    if (existingNote && existingNote.text !== noteObj.text) {
      const diff = this.computeTextDiff(existingNote.text, noteObj.text);
      if (diff.added.length > 0 || diff.removed.length > 0) {
        detectedDiff = {
          noteName: noteObj.name,
          timestamp: Date.now(),
          date: new Date().toLocaleString('ru-RU'),
          added: diff.added,
          removed: diff.removed
        };

        // Записываем факт правки в отдельную таблицу памяти
        await new Promise((resolve) => {
          const editTx = this.db.transaction('note_edits', 'readwrite');
          editTx.objectStore('note_edits').add(detectedDiff);
          editTx.oncomplete = () => resolve(true);
          editTx.onerror = () => resolve(false);
        });
      }
    }

    // 2. Сохраняем актуальную версию заметки
    await new Promise((resolve, reject) => {
      const tx = this.db.transaction('notes', 'readwrite');
      tx.objectStore('notes').put(noteObj);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });

    return detectedDiff; // Возвращаем правку (или null, если изменений не было)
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

  // Получить всю историю изменений в заметках (что дописано / стерто)
  async getAllNoteEdits() {
    await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('note_edits', 'readonly');
      const req = tx.objectStore('note_edits').getAll();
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

  async saveImageFile(fileName, fileBlob) {
    await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('images', 'readwrite');
      tx.objectStore('images').put({ fileName, blob: fileBlob });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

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

  async clearAllMemory() {
    await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(['notes', 'audio', 'images', 'note_edits'], 'readwrite');
      tx.objectStore('notes').clear();
      tx.objectStore('audio').clear();
      tx.objectStore('images').clear();
      tx.objectStore('note_edits').clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }
}

window.mukhychMemory = new MukhychMemory();
