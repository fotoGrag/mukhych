class MukhychBrain {
  constructor() {
    this.storageKey = 'mukhych_brain_state_v2';
    this.state = this.loadState();
  }

  getDefaultState(periodStart = null, nextPeriodThreshold = 4, deathInheritance = null, pastHeardSongs = []) {
    const relationships = ['in_love', 'enemy', 'obsession', 'friendly'];
    const initialRelationship = relationships[Math.floor(Math.random() * relationships.length)];

    return {
      periodStart: periodStart || localStorage.getItem('mukhych_period_start') || new Date().toISOString().slice(0, 10),
      threshold: nextPeriodThreshold,
      timeSpeedMultiplier: 1.0,
      contrarianMode: false,
      relationship: initialRelationship,
      relationshipFormed: true,
      mood: 'neutral',
      fatigue: 20,
      hunger: 20,
      playerHunger: 0,
      yesterdayOffense: 0,
      silentStareWeight: deathInheritance ? 60 : 10,
      hauntedMemory: Boolean(deathInheritance),
      canReadPastPeriods: Boolean(deathInheritance),
      bookmarkedNotes: deathInheritance ? deathInheritance.bookmarkedNotes : [],
      
      // Память на музыку:
      heardSongsThisPeriod: [], // Какие треки уже играли в этом периоде
      bannedPastSongs: deathInheritance ? [] : pastHeardSongs, // Треки из прошлых периодов (недоступны, если не было смерти)
      
      traits: {}
    };
  }

  loadState() {
    const raw = localStorage.getItem(this.storageKey);
    const currentPeriod = localStorage.getItem('mukhych_period_start');

    if (!raw) {
      const fresh = this.getDefaultState(currentPeriod);
      this.saveState(fresh);
      return fresh;
    }

    const parsed = JSON.parse(raw);

    if (currentPeriod && parsed.periodStart !== currentPeriod) {
      const newThreshold = parsed.timeSpeedMultiplier > 1.5
        ? Math.min(parsed.threshold + 3, 10)
        : Math.max(4, parsed.threshold - 1);

      // Переносим прослушанные в прошлом периоде песни в черный список нового периода
      const allPastSongs = Array.from(new Set([
        ...(parsed.bannedPastSongs || []),
        ...(parsed.heardSongsThisPeriod || [])
      ]));

      const fresh = this.getDefaultState(currentPeriod, newThreshold, null, allPastSongs);
      this.saveState(fresh);
      return fresh;
    }

    return parsed;
  }

  saveState(stateToSave = this.state) {
    localStorage.setItem(this.storageKey, JSON.stringify(stateToSave));
  }

  // Записать трек в список прослушанных в текущем периоде
  registerHeardSong(songName) {
    if (!songName) return;
    if (!this.state.heardSongsThisPeriod) this.state.heardSongsThisPeriod = [];
    if (!this.state.heardSongsThisPeriod.includes(songName)) {
      this.state.heardSongsThisPeriod.push(songName);
      this.saveState();
    }
  }

  bookmarkNote(noteSummary) {
    if (!this.state.bookmarkedNotes.some(n => n.name === noteSummary.name)) {
      this.state.bookmarkedNotes.push(noteSummary);
      if (this.state.bookmarkedNotes.length > 10) this.state.bookmarkedNotes.shift();
      this.saveState();
    }
  }

  triggerPlayerDeath() {
    const today = new Date().toISOString().slice(0, 10);
    localStorage.setItem('mukhych_period_start', today);
    const inheritance = { bookmarkedNotes: [...this.state.bookmarkedNotes] };
    // При смерти игрока запрет на старую музыку тоже снимается!
    this.state = this.getDefaultState(today, this.state.threshold, inheritance, []);
    this.saveState();
    return this.state;
  }

  decide(category, options, externalWeights = null) {
    if (!options || options.length === 0) return null;

    if (!this.state.traits[category]) {
      this.state.traits[category] = {
        mode: 'random',
        history: {},
        lockedValue: null,
        attempts: 0
      };
    }

    const trait = this.state.traits[category];

    if ((trait.mode === 'dominant' || trait.mode === 'rare_love') && trait.lockedValue) {
      if (options.includes(trait.lockedValue)) return trait.lockedValue;
    }

    if (this.state.contrarianMode) {
      const rarest = this.pickLeastUsed(options, externalWeights || trait.history);
      trait.mode = 'rare_love';
      trait.lockedValue = rarest;
      this.recalculateGlobalMeta();
      this.saveState();
      return rarest;
    }

    if (trait.mode === 'pure_chaos') {
      return options[Math.floor(Math.random() * options.length)];
    }

    const chosen = options[Math.floor(Math.random() * options.length)];
    trait.attempts += 1;
    trait.history[chosen] = (trait.history[chosen] || 0) + 1;

    const currentCount = trait.history[chosen];
    const otherCounts = options.filter(opt => opt !== chosen).map(opt => trait.history[opt] || 0);
    const maxOther = otherCounts.length > 0 ? Math.max(...otherCounts) : 0;

    if (currentCount >= this.state.threshold && (currentCount - maxOther) >= 2) {
      trait.mode = 'dominant';
      trait.lockedValue = chosen;
      this.recalculateGlobalMeta();
      this.saveState();
      return chosen;
    }

    if (trait.attempts >= this.state.threshold * 2) {
      const roll = Math.random();
      if (roll < 0.20) {
        const rarest = this.pickLeastUsed(options, externalWeights || trait.history);
        trait.mode = 'rare_love';
        trait.lockedValue = rarest;
        this.recalculateGlobalMeta();
        this.saveState();
        return rarest;
      }
      if (roll < 0.45) {
        trait.mode = 'pure_chaos';
        this.saveState();
        return chosen;
      }
    }

    this.saveState();
    return chosen;
  }

  pickLeastUsed(options, weightsMap) {
    let minCount = Infinity;
    let rarestCandidates = [];
    options.forEach(opt => {
      const count = weightsMap[opt] || 0;
      if (count < minCount) {
        minCount = count;
        rarestCandidates = [opt];
      } else if (count === minCount) {
        rarestCandidates.push(opt);
      }
    });
    return rarestCandidates[Math.floor(Math.random() * rarestCandidates.length)];
  }

  recalculateGlobalMeta() {
    const allTraits = Object.values(this.state.traits);
    const lockedTraits = allTraits.filter(t => t.mode === 'dominant' || t.mode === 'rare_love');
    if (lockedTraits.length === 0) return;

    this.state.timeSpeedMultiplier = Number((1.0 + lockedTraits.length * 0.15).toFixed(2));
    const rareTraits = lockedTraits.filter(t => t.mode === 'rare_love');
    if (lockedTraits.length >= 3 && (rareTraits.length / lockedTraits.length) >= 0.30) {
      this.state.contrarianMode = true;
    }
  }
}

window.mukhychBrain = new MukhychBrain();
