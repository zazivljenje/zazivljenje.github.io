// World units are canvas pixels; the simulation clock is in seconds.
export const W = 600, H = 320, GROUND = 256;
export const RUNNER_X = 32, RUNNER_W = 114;
const LEFT = RUNNER_X + 17, RIGHT = RUNNER_X + RUNNER_W - 12;
const GRAVITY = 1160, TAKEOFF = 510;
export const obstacles = [
  { kind: "cone", width: 24, height: 31 },
  { kind: "puddle", width: 48, height: 5 },
  { kind: "branch", width: 40, height: 20 }
];

export function newRun(random = Math.random) {
  const first = Math.floor(random() * obstacles.length);
  return { mode: "ready", distance: 0, cleared: 0, height: 0, vy: 0,
    road: [{ ...obstacles[first], x: W + 12, passed: false }] };
}

export function jump(run) {
  if (run.mode === "ready") run.mode = "running";
  if (run.mode !== "running" || run.height > 0 || run.vy > 0) return false;
  run.vy = TAKEOFF;
  return true;
}

export function speed(run) {
  return Math.min(390, 235 + run.distance * 0.004);
}

function step(run, dt, random) {
  const pace = speed(run), dx = pace * dt;
  run.height = Math.max(0, run.height + run.vy * dt - GRAVITY * dt * dt / 2);
  run.vy = run.height > 0 ? run.vy - GRAVITY * dt : 0;
  run.distance += dx;
  for (const o of run.road) {
    o.x -= dx;
    if (o.passed) continue;
    if (o.x + o.width <= LEFT) {
      o.passed = true;
      run.cleared++;
    } else if (o.x + 2 < RIGHT && o.x + o.width - 2 > LEFT && run.height + 2 < o.height) {
      run.mode = "over";
      return;
    }
  }
  if (run.road[0].x + run.road[0].width < 0) run.road.shift();
  const last = run.road[run.road.length - 1];
  if (last.x < W) {
    const previous = obstacles.findIndex(o => o.kind === last.kind);
    const next = (previous + 1 + Math.floor(random() * (obstacles.length - 1))) % obstacles.length;
    // Time between obstacles exceeds a complete jump even at maximum speed.
    run.road.push({ ...obstacles[next], x: last.x + last.width + pace * (1.22 + random() * 0.55), passed: false });
  }
}

export function advance(run, seconds, random = Math.random) {
  // Substeps keep small obstacles solid on low-refresh devices.
  for (let left = seconds; left > 0 && run.mode === "running";) {
    const dt = Math.min(left, 1 / 120);
    step(run, dt, random);
    left -= dt;
  }
}
