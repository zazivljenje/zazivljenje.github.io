export const W = 640, H = 400, X = 151, RELEASE = X - 27, CAPACITY = 5, POINTS = 10;
export const MOUTH = 40;
const rand = (rng, lo, hi) => lo + rng() * (hi - lo);
// Leave falling gifts and their targets alive just off screen at top speed.
const LEFT_EDGE = -128;
export const flightSpeed = time => 92 + 108 * time / (time + 32);

function cottage(x, rng) {
  const width = Math.round(rand(rng, 104, 151));
  const roof = Math.round(rand(rng, 274, 320));
  return {x, width, roof, chimney: Math.round(width * .65), lip: roof - 27,
    style: Math.floor(rng() * 3), delivered: false};
}

export function newFlight(rng = Math.random) {
  const s = {mode: "ready", y: 145, vy: 0, lifting: false, stock: 3, score: 0,
    distance: 0, time: 0, reload: 0, houses: [], pickups: [], drops: [], sparks: [],
    bird: null, birdWait: 3.5, nextHeading: rng() < .5 ? -1 : 1, rng};
  let x = 225;
  while (x < W + 200) {
    const h = cottage(x, rng); s.houses.push(h);
    x += h.width + rand(rng, 60, 110);
  }
  s.pickups.push({x: 382, y: 133, phase: 0}, {x: 680, y: 174, phase: 2});
  return s;
}

export function lift(s, on) {
  if (s.mode === "ready" && on) s.mode = "flying";
  if (s.mode !== "flying") return;
  if (on && !s.lifting) s.vy = Math.min(s.vy, -58);
  s.lifting = on;
}

export function drop(s) {
  if (s.mode !== "flying" || !s.stock || s.reload > 0) return false;
  s.stock--; s.reload = .19;
  s.drops.push({x: RELEASE, y: s.y + 17, vy: 56});
  return true;
}

export function pause(s) {
  if (s.mode === "flying") { s.mode = "paused"; s.lifting = false; }
  else if (s.mode === "paused") s.mode = "flying";
}

export const pickupY = (s, p) => p.y + Math.sin(s.time * 2.4 + p.phase) * 4;
const ENTRY = W + 22, CROSSING = ENTRY + 24;
const unit = n => Math.max(0, Math.min(1, n));

export function newBird(time, heading, rng) {
  // Roll once on entry, never change course in response to the player.
  const diagonal = .36 * unit((time - 12) / 20);
  const zigzag = .24 * unit((time - 35) / 30);
  const roll = rng();
  const path = roll < diagonal / 2 ? "rise" : roll < diagonal ? "sink" :
    roll < diagonal + zigzag ? "zigzag" : "level";
  const swing = path === "level" ? 0 : path === "zigzag" ? rand(rng, 15, 23) : rand(rng, 23, 34);
  // The entire course stays in this band, not just its starting point. With
  // at most 34 px either side of the centre, at least one of y=60 and y=215
  // clears the whole path and the sleigh's 20 px hit radius, even over high roofs.
  return {x: ENTRY, path, swing, lane: rand(rng, 66 + swing, 207 - swing),
    phase: rng()*2*Math.PI, wavelength: rand(rng, 300, 360),
    vx: heading < 0 ? -rand(rng, 54, 80) : rand(rng, 36, 54)};
}

export function birdY(b) {
  const travel = ENTRY - b.x;
  if (b.path === "zigzag") {
    // A rounded triangle wave: readable turns without sudden position changes.
    const wave = Math.sin(travel * 2*Math.PI / b.wavelength + b.phase);
    return b.lane + b.swing * Math.asin(.95 * wave) / Math.asin(.95);
  }
  if (b.path === "rise" || b.path === "sink") {
    const offset = b.swing * (2 * unit(travel / CROSSING) - 1);
    return b.lane + (b.path === "rise" ? -offset : offset);
  }
  return b.lane;
}
export const mouthX = h => h.x + h.chimney;
export const onTarget = (x, h) => Math.abs(x - mouthX(h)) <= MOUTH / 2 - 3;
// Low-pitched, snow-covered roofs; match the silhouette used by the renderer.
export function roofY(h, x) {
  const f = (x - h.x) / h.width;
  return h.roof + Math.min(1, Math.abs(f - .5) * 2) * 23;
}
function impact(s, house) {
  // Two forgiving hit circles: one for the sleigh, one for the reindeer.
  return [[X - 23, s.y + 13, 19], [X + 35, s.y + 5, 13]].some(([x, y, r]) =>
    (Math.abs(x - mouthX(house)) < MOUTH / 2 + r && y >= house.lip) ||
    (x + r > house.x && x - r < house.x + house.width && y >= roofY(house, x)));
}

function flash(s, x, y, kind) { s.sparks.push({x, y, kind, life: .85}); }

function birdContact(x, y, rx, ry) { return (x/rx)**2 + (y/ry)**2 < 1; }
function flyBird(s, dt, dx) {
  if (!s.bird) {
    s.birdWait -= dt;
    if (s.birdWait > 0) return false;
    s.bird = newBird(s.time, s.nextHeading, s.rng);
    s.nextHeading *= -1;
  }
  const b = s.bird;
  b.x += b.vx * dt - dx; // World velocity minus the sleigh's scrolling speed.
  if (b.x < -24) {
    s.bird = null;
    s.birdWait = rand(s.rng, 1.1, 2.8);
    return false;
  }
  const y = birdY(b) - s.y;
  // The sleigh and the reindeer count; the reins and wingtips do not.
  return birdContact(b.x - (X-26), y, 34, 20) || birdContact(b.x - (X+33), y, 28, 17);
}

function step(s, dt) {
  const dx = flightSpeed(s.time) * dt;
  s.time += dt; s.distance += dx; s.reload = Math.max(0, s.reload - dt);
  s.vy = Math.max(-156, Math.min(168, s.vy + (s.lifting ? -310 : 222) * dt));
  s.y += s.vy * dt;
  if (s.y < 55) { s.y = 55; s.vy = Math.max(0, s.vy); }

  for (const h of s.houses) h.x -= dx;
  if (s.houses[0].x + s.houses[0].width < LEFT_EDGE) s.houses.shift();
  const last = s.houses.at(-1);
  if (last.x + last.width < W + 55)
    s.houses.push(cottage(last.x + last.width + rand(s.rng, 60, 110), s.rng));

  if (s.y + 15 >= H - 12 || s.houses.some(h => impact(s, h)) || flyBird(s, dt, dx)) {
    s.mode = "over"; s.lifting = false; return;
  }
  for (let i = s.pickups.length - 1; i >= 0; i--) {
    const p = s.pickups[i]; p.x -= dx;
    if (s.stock < CAPACITY && Math.abs(p.x - X) < 44 && Math.abs(pickupY(s,p) - s.y) < 25) {
      s.stock++; flash(s, p.x, pickupY(s,p), "stock"); s.pickups.splice(i, 1);
    } else if (p.x < -18) s.pickups.splice(i, 1);
  }
  if (!s.pickups.length || s.pickups.at(-1).x < W - 130)
    s.pickups.push({x: W + rand(s.rng, 50, 124), y: rand(s.rng, 89, 205), phase: s.rng() * 6});

  for (let i = s.drops.length - 1; i >= 0; i--) {
    const p = s.drops[i], oldY = p.y;
    // Gifts descend above the same patch of ground while the village scrolls.
    p.x -= dx; p.vy += 460 * dt; p.y += p.vy * dt;
    let spent = p.y > H || p.x < LEFT_EDGE;
    for (const h of s.houses) {
      if (p.x < h.x || p.x > h.x + h.width) continue;
      if (oldY <= h.lip && p.y >= h.lip && Math.abs(p.x - mouthX(h)) <= MOUTH/2) {
        if (!h.delivered && onTarget(p.x, h)) {
          h.delivered = true; s.score += POINTS; flash(s, mouthX(h), h.lip - 5, "score");
        }
        spent = true; break;
      }
      if (p.y >= roofY(h, p.x)) { spent = true; break; }
    }
    if (spent) s.drops.splice(i, 1);
  }
  for (let i = s.sparks.length - 1; i >= 0; i--) {
    const p = s.sparks[i]; p.x -= dx; p.y -= 24 * dt; p.life -= dt;
    if (p.life <= 0) s.sparks.splice(i, 1);
  }
}

export function advance(s, seconds) {
  if (!Number.isFinite(seconds)) return;
  for (let t = Math.min(seconds, .12); t > 0 && s.mode === "flying"; t -= 1/120)
    step(s, Math.min(t, 1/120));
}
