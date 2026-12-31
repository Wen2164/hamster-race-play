export const trackFiles = ["assets/neon-pulse.mp3", "assets/neon-pulse.ogg"];
export const trackDuration = 32;
export const displayBpm = 120;
const beatPeriod = 60 / displayBpm;
const beatPhase = -.024;

const measures = [
  [[0, "lip"], [2, "click"]],
  [[0, "lip"], [1, "lip"], [2, "click"], [3, "click"]],
  [[0, "click"], [1, "lip"], [3, "click"]],
  [[0, "lip"], [1, "click"], [2.5, "lip"], [3.5, "click"]],
  [[0, "lip"], [1.5, "lip"], [3, "click"]],
  [[0, "click"], [1, "lip"], [2, "click"], [3, "lip"]],
  [[0, "lip"], [1, "lip"], [2, "click"], [2.5, "click"]],
  [[0, "lip"], [1, "click"], [2.5, "lip"], [3.5, "click"]],
  [[0, "click"], [1, "lip"], [2, "lip"], [3, "click"]],
  [[0, "lip"], [1, "click"], [2, "lip"], [3, "click"]],
  [[0, "click"], [1, "lip"], [2, "click"], [3, "lip"]],
  [[0, "lip"], [1, "click"], [2, "lip"], [2.5, "lip"], [3.5, "click"]],
  [[0, "lip"], [1, "click"], [2, "lip"], [3, "click"]],
  [[0, "click"], [1, "lip"], [2, "click"], [3, "lip"]]
];

export const chart = measures.flatMap((measure, index) =>
  measure.map(([beat, lane]) => ({ lane, time: beatPhase + (4 + index * 4 + beat) * beatPeriod }))
);
