const version = new URL(import.meta.url).search;
const [
  { formatScore, related, shareSentence, stages },
  { canMove, createGame, highestStage, move },
  { icon },
] = await Promise.all([
  import(`../_shared/zivljenjske-faze.mjs${version}`),
  import(`./engine.mjs${version}`),
  import(`./ikone.mjs${version}`),
]);

const KEY = "zz.igre.lok.best";
const TITLE = "Lok življenja";
const HINT = "Uporabi puščice, podrsaj ali klikni gumbe.";
const WIN = "Od celice do dedka in babice – celotna pot življenja!";
const KEYS = {
  ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
  a: "left", d: "right", w: "up", s: "down",
};
const PAD = [
  ["up", "Gor", "M12 19V5M6 11l6-6 6 6"],
  ["left", "Levo", "M19 12H5M11 6l-6 6 6 6"],
  ["down", "Dol", "M12 5v14M6 13l6 6 6-6"],
  ["right", "Desno", "M5 12h14M13 6l6 6-6 6"],
];

const line = (d) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const WHATSAPP = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.04 2C6.58 2 2.15 6.4 2.15 11.83c0 1.74.46 3.44 1.34 4.94L2 22l5.38-1.4a10 10 0 0 0 4.66 1.18h.01c5.46 0 9.89-4.4 9.89-9.84C21.94 6.4 17.5 2 12.04 2m0 17.97h-.01a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.2.83.86-3.1-.2-.32a8.1 8.1 0 0 1-1.25-4.37c0-4.5 3.69-8.16 8.24-8.16 4.39 0 8.24 3.55 8.24 8.16 0 4.5-3.66 8.29-8.2 8.29m4.52-6.2c-.25-.12-1.47-.72-1.7-.8-.23-.09-.39-.12-.56.12-.16.25-.64.8-.78.96-.14.16-.29.18-.54.06-.25-.12-1.05-.38-2-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.14.16-.25.25-.41.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.42h-.48c-.16 0-.43.06-.66.31-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.56.12.16 1.75 2.67 4.23 3.74 1.49.64 2.08.7 2.83.59.43-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.14-1.18-.06-.1-.23-.16-.48-.28"/></svg>`;
const FACEBOOK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-7.2h2.42l.36-2.8H13.5V9.2c0-.81.22-1.36 1.39-1.36H16.4V5.32c-.24-.03-1.07-.1-2.03-.1-2.01 0-3.39 1.23-3.39 3.48v1.95H8.7v2.8h2.28V21H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2z"/></svg>`;
const MAIL = line(`<path d="M3.5 6.5h17v11h-17z"/><path d="m3.5 7 8.5 7 8.5-7"/>`);

const TEMPLATE = `
  <ol class="lok-arc" aria-label="Lok življenja, dosežene stopnje">${stages.map((stage, i) => {
    const t = (i / (stages.length - 1)) * 2 - 1;
    const lift = Math.round((1 - t * t) * 14);
    return `<li data-stage="${i}" title="${stage.name}" style="--lift:${lift};--fill:${stage.fill};--ink:${stage.ink}">${icon(i)}<span class="lok-sr">${stage.name}</span></li>`;
  }).join("")}</ol>
  <h1 class="lok-title">${TITLE}</h1>
  <div class="lok-bar">
    <p>Točke <strong data-score>0</strong></p>
    <p class="lok-best">Rekord <strong data-best>0</strong></p>
  </div>
  <div class="lok-stage">
    <div class="lok-board" tabindex="0" role="application" aria-label="Mreža ${TITLE}" aria-describedby="lok-hint">
      <div class="lok-cells">${"<i></i>".repeat(16)}</div>
      <div class="lok-tiles"></div>
    </div>
    <div class="lok-veil" data-end hidden>
      <div class="lok-veil__icon" data-end-icon></div>
      <h2 data-end-title></h2>
      <p data-end-copy></p>
      <div class="lok-actions">
        <button type="button" class="lok-btn lok-btn--main" data-continue>Nadaljuj</button>
        <button type="button" class="lok-btn" data-again>Nova igra</button>
        <button type="button" class="lok-btn" data-share>Deli</button>
      </div>
      <nav class="lok-share" data-links hidden aria-label="Deli izid">
        <a data-wa target="_blank" rel="noopener">${WHATSAPP}WhatsApp</a>
        <a data-fb target="_blank" rel="noopener">${FACEBOOK}Facebook</a>
        <a data-mail>${MAIL}E-pošta</a>
      </nav>
      <a class="lok-more" data-related></a>
    </div>
    <div class="lok-veil" data-pause hidden>
      <h2>Premor</h2>
      <button type="button" class="lok-btn lok-btn--main" data-resume>Nadaljuj</button>
    </div>
  </div>
  <p class="lok-hint" id="lok-hint" data-hint>${HINT}</p>
  <div class="lok-pad">${PAD.map(([dir, label, d]) =>
    `<button type="button" class="lok-btn" data-dir="${dir}" aria-label="${label}">${line(`<path d="${d}"/>`)}</button>`).join("")}</div>
  <p class="lok-live" aria-live="polite"></p>`;

function readBest() {
  try {
    const n = Number(localStorage.getItem(KEY));
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

function writeBest(n) {
  try {
    localStorage.setItem(KEY, String(n));
  } catch {
    /* storage blocked */
  }
}

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

class LifeBoard extends HTMLElement {
  connectedCallback() {
    if (this.built) return;
    this.built = true;
    if (!document.getElementById("zz-lok-css")) {
      const link = document.createElement("link");
      link.id = "zz-lok-css";
      link.rel = "stylesheet";
      link.href = new URL(`game.css${new URL(import.meta.url).search}`, import.meta.url).href;
      document.head.append(link);
    }
    this.innerHTML = TEMPLATE;
    const q = (sel) => this.querySelector(sel);
    if (this.closest("#site-drawer")) {
      const heading = document.createElement("h2");
      heading.className = "lok-title";
      heading.id = "site-drawer-title";
      heading.textContent = TITLE;
      q(".lok-title").replaceWith(heading);
    }
    this.board = q(".lok-board");
    this.tiles = q(".lok-tiles");
    this.scoreEl = q("[data-score]");
    this.bestEl = q("[data-best]");
    this.hint = q("[data-hint]");
    this.live = q(".lok-live");
    this.arc = q(".lok-arc");
    this.endVeil = q("[data-end]");
    this.pauseVeil = q("[data-pause]");
    this.links = q("[data-links]");
    q("[data-related]").href = related.href;
    q("[data-related]").textContent = related.label;
    this.best = readBest();
    this.bestEl.textContent = formatScore(this.best);

    this.abort = new AbortController();
    const on = (target, type, fn) => target.addEventListener(type, fn, { signal: this.abort.signal });
    on(document, "keydown", (event) => this.key(event));
    on(q("[data-again]"), "click", () => this.begin(true));
    on(q("[data-continue]"), "click", () => this.carryOn());
    on(q("[data-resume]"), "click", () => this.pause(false));
    on(q("[data-share]"), "click", () => this.share());
    on(q(".lok-pad"), "click", (event) => {
      const dir = event.target.closest("[data-dir]")?.dataset.dir;
      if (dir) this.slide(dir);
    });
    on(this.board, "pointerdown", (event) => {
      if (event.button !== 0) return;
      this.pointer = { x: event.clientX, y: event.clientY, id: event.pointerId };
      this.board.setPointerCapture(event.pointerId);
    });
    on(this.board, "pointerup", (event) => {
      const start = this.pointer;
      this.pointer = null;
      if (!start || start.id !== event.pointerId) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.hypot(dx, dy) < 25) return;
      this.slide(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
    });
    on(this.board, "pointercancel", () => { this.pointer = null; });
    this.begin(false);
  }

  disconnectedCallback() {
    this.abort?.abort();
    clearTimeout(this.hintTimer);
    this.built = false;
  }

  begin(focus) {
    clearTimeout(this.hintTimer);
    this.game = createGame();
    this.mode = "play";
    this.paused = false;
    this.busy = false;
    this.top = -1;
    this.endVeil.hidden = true;
    this.pauseVeil.hidden = true;
    this.classList.remove("is-over");
    this.tiles.replaceChildren();
    this.arc.querySelectorAll("li").forEach((li) => li.classList.remove("is-on", "is-top"));
    this.setHint(HINT, false);
    for (const tile of this.game.cells) if (tile) this.reach(tile.stage, false);
    this.paint(null, true);
    this.showScore();
    this.live.textContent = "Nova igra. Točke: 0.";
    if (focus) this.board.focus();
  }

  key(event) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target.closest?.("input, textarea, select, [contenteditable]")) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === "p") {
      if (this.mode !== "play") return;
      event.preventDefault();
      this.pause(!this.paused);
      return;
    }
    const dir = KEYS[key];
    if (!dir || this.mode !== "play" || this.paused) return;
    event.preventDefault();
    this.slide(dir);
  }

  pause(on) {
    this.paused = on;
    this.pauseVeil.hidden = !on;
    if (on) this.querySelector("[data-resume]").focus();
    else this.board.focus();
  }

  slide(dir) {
    if (this.mode !== "play" || this.paused || this.busy) return;
    const result = move(this.game, dir);
    if (!result.moved) return;
    this.busy = true;
    for (const step of result.motions) {
      const el = this.tiles.querySelector(`[data-id="${step.id}"]`);
      if (!el) continue;
      this.place(el, step.to);
      if (step.remove) el.classList.add("is-gone");
    }
    const done = () => {
      this.tiles.querySelectorAll(".is-gone").forEach((el) => el.remove());
      this.paint(result.spawned?.tile.id ?? null, false);
      let said = "";
      const found = [...result.merged];
      if (result.spawned) found.push(result.spawned.tile.stage);
      for (const stage of found) {
        if (this.reach(stage, true)) said = `${stages[stage].name}. ${stages[stage].message} `;
      }
      this.showScore();
      this.live.textContent = `${said}Točke: ${formatScore(this.game.score)}.`;
      this.busy = false;
      if (result.merged.includes(8) && !this.game.celebrated) {
        this.game.celebrated = true;
        this.finish(true);
      } else if (!canMove(this.game.cells)) {
        this.finish(false);
      }
    };
    if (calm()) done();
    else setTimeout(done, 120);
  }

  paint(spawnId, initial) {
    this.game.cells.forEach((tile, index) => {
      if (!tile) return;
      let el = this.tiles.querySelector(`[data-id="${tile.id}"]`);
      if (!el) {
        const stage = stages[tile.stage];
        el = document.createElement("div");
        el.className = `lok-tile ${initial || tile.id === spawnId ? "is-new" : "is-merged"}`;
        el.dataset.id = String(tile.id);
        el.style.setProperty("--fill", stage.fill);
        el.style.setProperty("--ink", stage.ink);
        el.innerHTML = `${icon(tile.stage)}<span>${stage.name}</span>`;
        this.tiles.append(el);
      }
      this.place(el, index);
    });
  }

  place(el, index) {
    el.style.setProperty("--c", String(index % 4));
    el.style.setProperty("--r", String(Math.floor(index / 4)));
  }

  reach(stage, announce) {
    this.arc.querySelector(`[data-stage="${stage}"]`)?.classList.add("is-on");
    if (stage <= this.top) return false;
    this.arc.querySelector(".is-top")?.classList.remove("is-top");
    this.arc.querySelector(`[data-stage="${stage}"]`)?.classList.add("is-top");
    this.top = stage;
    if (announce) this.setHint(stages[stage].message, true);
    return announce;
  }

  setHint(text, isStage) {
    clearTimeout(this.hintTimer);
    this.hint.textContent = text;
    this.hint.classList.toggle("is-stage", isStage);
    if (isStage) this.hintTimer = setTimeout(() => this.setHint(HINT, false), 3000);
  }

  showScore() {
    const score = this.game.score;
    this.scoreEl.textContent = formatScore(score);
    if (score > this.best) {
      this.best = score;
      this.bestEl.textContent = formatScore(score);
      writeBest(score);
    }
  }

  finish(won) {
    this.mode = "end";
    const top = highestStage(this.game.cells);
    const stage = stages[top];
    const badge = this.querySelector("[data-end-icon]");
    badge.innerHTML = icon(top);
    badge.style.setProperty("--fill", stage.fill);
    badge.style.setProperty("--ink", stage.ink);
    this.querySelector("[data-end-title]").textContent = won ? WIN : "Ni več potez.";
    this.querySelector("[data-end-copy]").textContent =
      `Najvišja stopnja: ${stage.name} · ${formatScore(this.game.score)} točk`;
    const again = this.querySelector("[data-again]");
    const carry = this.querySelector("[data-continue]");
    carry.hidden = !won;
    again.textContent = won ? "Nova igra" : "Poskusi znova";
    again.classList.toggle("lok-btn--main", !won);

    const text = shareSentence(TITLE, stage.name, this.game.score);
    const url = new URL(".", import.meta.url).href;
    this.shareText = { text, url };
    this.links.querySelector("[data-wa]").href =
      `https://api.whatsapp.com/send?text=${encodeURIComponent(`${text} ${url}`)}`;
    this.links.querySelector("[data-fb]").href =
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
    this.links.querySelector("[data-mail]").href =
      `mailto:?subject=${encodeURIComponent(text)}&body=${encodeURIComponent(url)}`;
    const native = typeof navigator.share === "function";
    this.links.hidden = native;
    this.querySelector("[data-share]").hidden = !native;

    this.endVeil.hidden = false;
    this.classList.add("is-over");
    this.live.textContent = `${won ? WIN : "Ni več potez."} Točke: ${formatScore(this.game.score)}.`;
    (won ? carry : again).focus();
  }

  carryOn() {
    this.endVeil.hidden = true;
    this.classList.remove("is-over");
    this.mode = "play";
    this.board.focus();
    if (!canMove(this.game.cells)) this.finish(false);
  }

  async share() {
    if (!this.shareText) return;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share(this.shareText);
        return;
      } catch (err) {
        if (err?.name === "AbortError") return;
      }
    }
    this.links.hidden = false;
  }
}

if (!customElements.get("life-board")) customElements.define("life-board", LifeBoard);
