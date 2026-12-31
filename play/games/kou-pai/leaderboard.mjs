const rankingPrefix = "koupai.scores.90.";
const limit = 10;
const temporary = new Map();

function entries(track) {
  const prefix = rankingPrefix + track.id + ".";
  const records = new Map(temporary.get(track.id));
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (!key?.startsWith(prefix)) continue;
      try {
        const saved = JSON.parse(localStorage.getItem(key));
        if (saved && Number.isInteger(saved.score) && saved.score >= 0 && saved.score <= track.chart.length * 1000 &&
            Number.isInteger(saved.accuracy) && saved.accuracy >= 0 && saved.accuracy <= 100 &&
            Number.isInteger(saved.combo) && saved.combo >= 0 && saved.combo <= track.chart.length &&
            Number.isFinite(saved.playedAt) && saved.playedAt > 0 && saved.playedAt <= 8.64e15) {
          records.set(key.slice(prefix.length), saved);
        }
      } catch { /* skip a damaged record */ }
    }
  } catch { /* the current session can still show its own results */ }
  return [...records].sort(([idA, a], [idB, b]) =>
    b.score - a.score || b.combo - a.combo || b.playedAt - a.playedAt || idA.localeCompare(idB)
  );
}

export function scoresFor(track) {
  return entries(track).slice(0, limit).map(([, record]) => record);
}

export function addScore(track, { score, accuracy, combo }) {
  const playedAt = Date.now();
  const id = globalThis.crypto?.randomUUID?.() || playedAt + "-" + Math.random().toString(36).slice(2);
  const prefix = rankingPrefix + track.id + ".";
  const record = { score, accuracy, combo, playedAt };
  try {
    localStorage.setItem(prefix + id, JSON.stringify(record));
  } catch {
    const scores = temporary.get(track.id) || new Map();
    scores.set(id, record);
    temporary.set(track.id, scores);
  }
  const ranked = entries(track);
  for (const [pastId] of ranked.slice(limit)) {
    temporary.get(track.id)?.delete(pastId);
    try { localStorage.removeItem(prefix + pastId); } catch { /* scores still show for this session */ }
  }
  return ranked.slice(0, limit).map(([, result]) => result);
}

export function isScoreStorageKey(key) {
  return key === null || key.startsWith(rankingPrefix);
}
