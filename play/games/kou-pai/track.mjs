export const countIn = 3;
const switchBeats = 3;
const songs = [
  {
    id: "coast", title: "海岸慢拍", bpm: 64, duration: 34,
    file: "assets/coast-slow-intro.mp3", firstBeat: 2, phase: -.024,
    patterns: [[0, 1], [0, 2], [0, 1, 2], [0, 2]]
  },
  {
    id: "tape", title: "午后磁带", bpm: 76, duration: 34,
    file: "assets/afternoon-tape-intro.mp3", firstBeat: 5, phase: -.026,
    patterns: [[0, 1, 2], [0, 2], [0, 1], [0, 1, 3]]
  },
  {
    id: "moon", title: "月光散步", bpm: 88, duration: 34,
    file: "assets/moonlight-walk-intro.mp3", firstBeat: 2, phase: -.028,
    patterns: [[0, 1], [0, 1, 2], [0, 1, 3], [0, 2, 3]]
  },
  {
    id: "neon-slow", title: "霓虹脉冲", bpm: 90, duration: 42.62,
    file: "assets/neon-pulse-slow-intro.mp3", firstBeat: 2, phase: -.052,
    patterns: [[0, 1, 2], [0, 2], [0, 1, 2, 3], [0, 1, 3]]
  }
];

function createTrack({ id, title, bpm, duration, file, firstBeat, phase, patterns }) {
  const secondsPerBeat = 60 / bpm;
  const timeOf = (beat) => beat * secondsPerBeat + phase;
  const chart = [];
  let start = firstBeat;
  for (let group = 0; ; group++) {
    const pattern = patterns[group % patterns.length];
    const last = start + pattern[pattern.length - 1];
    if (timeOf(last) > duration - 2) break;
    const lane = group % 2 === 0 ? "lip" : "click";
    for (const beat of pattern) chart.push({ lane, time: timeOf(start + beat) });
    // The first note of the next group follows two empty beats.
    start = last + switchBeats;
  }
  return {
    id, title, bpm, file, chart, switchGap: switchBeats * secondsPerBeat,
    lookAhead: Math.max(1.75, 2.45 * secondsPerBeat)
  };
}

export const tracks = songs.map(createTrack);
