// character_st/scales_db.js — Фиксированные шкалы (0–10): эмоциональность, опасность, эгоцентричность

window.MUKHYCH_SCALES_DB = {
  // 1. Профили настроений (я поставил примерные значения — поправь на свой вкус)
  moods: {
    apathy:             { emotionality: 0, danger: 1, egocentrism: 1 },
    extremely_negative: { emotionality: 9, danger: 8, egocentrism: 7 },
    neutral:            { emotionality: 4, danger: 4, egocentrism: 5 },
    inspired:           { emotionality: 8, danger: 5, egocentrism: 7 },
    euphoria:           { emotionality: 10, danger: 7, egocentrism: 9 }
  },

  // 2. Профили всех 22 камер (проставь свои баллы от 0 до 10)
  cameras: {
    'зенит':       { emotionality: 3, danger: 7, egocentrism: 9 },
    'китаец':      { emotionality: 9, danger: 5, egocentrism: 6 },
    'мыльница':    { emotionality: 8, danger: 3, egocentrism: 4 },
    'hipstamatic': { emotionality: 9, danger: 2, egocentrism: 10 },
    'HOGA':        { emotionality: 2, danger: 2, egocentrism: 5 },
    'CPM35':       { emotionality: 5, danger: 2, egocentrism: 3 },
    'InstC':       { emotionality: 7, danger: 5, egocentrism: 1 },
    'DHALF':       { emotionality: 10, danger: 9, egocentrism: 10 },
    'RAFR':        { emotionality: 4, danger: 2, egocentrism: 4 },
    'CCDR':        { emotionality: 9, danger: 4, egocentrism: 4 },
    'OFMR':        { emotionality: 5, danger: 4, egocentrism: 5 },
    'NT16':        { emotionality: 9, danger: 8, egocentrism: 8 },
    'Dexp':        { emotionality: 10, danger: 5, egocentrism: 6 },
    'KV88':        { emotionality: 7, danger: 3, egocentrism: 1 },
    'GRF':         { emotionality: 6, danger: 3, egocentrism: 2 },
    'DSLIDE':      { emotionality: 10, danger: 1, egocentrism: 10 },
    'InstSQC':     { emotionality: 9, danger: 5, egocentrism: 9 },
    '135SR':       { emotionality: 7, danger: 10, egocentrism: 8 },
    'FXNR':        { emotionality: 9, danger: 1, egocentrism: 1 },
    'InstSQ':      { emotionality: 2, danger: 4, egocentrism: 9 },
    'CT2F':        { emotionality: 5, danger: 3, egocentrism: 7 },
    'DQS':         { emotionality: 2, danger: 2, egocentrism: 4 }
  },

  // 3. Заготовка на будущее под черты характера (пока пусто)
  traits: {}
};
