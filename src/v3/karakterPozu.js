// Clean idle timeline on a 24-fps clock.
// Rotates ONLY between calm realistic tesbih swinging and longer phone checking.
export const IDLE_POZLAR = ['tesbih', 'telefon'];

const sway = [
  [0, 0, 0, 0, 0],
  [8, -0.09, -0.14, 0.08, 0.35],
  [16, -0.13, -0.20, 0.14, 0.70],
  [24, -0.07, -0.10, -0.04, 0.45],
  [32, 0.04, -0.04, -0.06, 0.15],
  [40, 0, 0, 0, 0],
];

const still = {
  breath: 0, look: 0, nod: 0, blink: 0, arm: 0, elbow: 0, wrist: 0, touch: 0,
  side: -1, poseName: null, poseIdx: -1, posePhase: 0, poseProgress: 0,
};
const blinks = [45, 135, 215, 223, 300];

// Realistic human pacing (at 24fps):
// tesbih: calm 0.65s per swing (~3.3s total)
// telefon: longer ~4.6s glance with slow 1.1s scroll rhythm
const POSE_CFG = {
  tesbih:  { beat: 16, duration: 80 },
  telefon: { beat: 26, duration: 112 },
};

function sampleSway(local) {
  if (local <= 0 || local >= sway[sway.length - 1][0]) return sway[0];
  for (let i = 1; i < sway.length; i++) {
    const a = sway[i - 1], b = sway[i];
    if (local <= b[0]) {
      const raw = (local - a[0]) / (b[0] - a[0]);
      const t = raw * raw * (3 - 2 * raw);
      return [
        local,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
        a[3] + (b[3] - a[3]) * t,
        a[4] + (b[4] - a[4]) * t,
      ];
    }
  }
  return sway[0];
}

export function karakterPozu(time, active, reduced, idleTime = time) {
  if (reduced) return still;
  const frame = Math.floor(time * 24);
  const cycle = frame % 329;
  const hold = Math.floor(frame / 3) * 3 / 24;
  const breath = Math.sin(hold * 2.45) * (active ? 1 : 0.58);

  const glance = (start, end) => {
    if (cycle < start || cycle > end) return 0;
    const edge = Math.min(cycle - start, end - cycle);
    return edge < 2 ? 0.28 : edge < 4 ? 0.74 : edge < 6 ? 1.06 : 1;
  };
  const look = glance(40, 72) - glance(172, 215);

  let blink = 0;
  for (const mark of blinks) {
    const dt = cycle - mark;
    if (dt >= 0 && dt <= 2) blink = [1, 1, 0.45][dt];
  }

  // Every ~12s (288 frames) while standing idle, alternate tesbih and telefon
  const period = 288;
  const idleF = idleTime * 24;
  const slot = Math.floor(idleF / period);
  const local = (idleF % period) - 72;
  const candidate = IDLE_POZLAR[slot % IDLE_POZLAR.length];
  const cfg = POSE_CFG[candidate];
  let poseName = null;
  let poseIdx = -1;
  let posePhase = 0;
  let poseProgress = 0;
  if (local >= 0 && local < cfg.duration) {
    poseName = candidate;
    poseIdx = Math.floor(local / cfg.beat) % 2;
    posePhase = (local % cfg.beat) / cfg.beat;
    poseProgress = local / cfg.duration;
  }
  const key = sampleSway(local);

  return {
    breath,
    look,
    blink,
    arm: key[1],
    elbow: key[2],
    wrist: key[3],
    touch: poseIdx >= 0 ? 0 : key[4],
    side: -1,
    poseName,
    poseIdx,
    posePhase,
    poseProgress,
    nod: 0.015 * Math.sin(hold * 1.66) + 0.011 * Math.sin(hold * 0.79),
  };
}
