import { cellSpawn, pointsFor } from "../_shared/zivljenjske-faze.mjs";

const LINES = {
  left: [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => r * 4 + c)),
  right: [0, 1, 2, 3].map((r) => [3, 2, 1, 0].map((c) => r * 4 + c)),
  up: [0, 1, 2, 3].map((c) => [0, 1, 2, 3].map((r) => r * 4 + c)),
  down: [0, 1, 2, 3].map((c) => [3, 2, 1, 0].map((r) => r * 4 + c)),
};

export function createGame(rng = Math.random) {
  const state = {
    rng,
    cells: Array(16).fill(null),
    score: 0,
    nextId: 1,
    celebrated: false,
  };
  spawn(state);
  spawn(state);
  return state;
}

export function spawn(state) {
  const empty = [];
  state.cells.forEach((cell, index) => {
    if (!cell) empty.push(index);
  });
  if (!empty.length) return null;
  const at = empty[Math.floor(state.rng() * empty.length)];
  const stage = state.rng() < cellSpawn ? 0 : 1;
  const tile = { id: state.nextId++, stage };
  state.cells[at] = tile;
  return { tile, at };
}

function slide(state, dir) {
  const lines = LINES[dir];
  if (!lines) return { moved: false, gained: 0, motions: [], merged: [] };
  const next = Array(16).fill(null);
  const motions = [];
  const merged = [];
  let gained = 0;
  for (const indexes of lines) {
    const items = indexes.map((index) => state.cells[index]).filter(Boolean);
    const out = [];
    for (let i = 0; i < items.length; i++) {
      const a = items[i];
      const b = items[i + 1];
      if (b && a.stage === b.stage && a.stage < 8) {
        const stage = a.stage + 1;
        const tile = { id: state.nextId++, stage };
        const to = indexes[out.length];
        out.push(tile);
        gained += pointsFor(stage);
        merged.push(stage);
        motions.push({ id: a.id, to, remove: true });
        motions.push({ id: b.id, to, remove: true });
        i += 1;
      } else {
        const to = indexes[out.length];
        out.push(a);
        motions.push({ id: a.id, to, remove: false });
      }
    }
    out.forEach((tile, k) => {
      next[indexes[k]] = tile;
    });
  }
  let moved = false;
  for (let i = 0; i < 16; i++) {
    const before = state.cells[i];
    const after = next[i];
    if ((before && before.id) !== (after && after.id)) moved = true;
  }
  if (moved) {
    state.cells = next;
    state.score += gained;
  }
  return { moved, gained, motions, merged };
}

export function move(state, dir) {
  const slid = slide(state, dir);
  if (!slid.moved) return slid;
  const spawned = spawn(state);
  return { ...slid, spawned };
}

export function canMove(cells) {
  for (const dir of Object.keys(LINES)) {
    const trial = { rng: () => 0, cells: cells.slice(), score: 0, nextId: 1 };
    if (slide(trial, dir).moved) return true;
  }
  return false;
}

export function highestStage(cells) {
  let best = -1;
  for (const cell of cells) if (cell && cell.stage > best) best = cell.stage;
  return best;
}
