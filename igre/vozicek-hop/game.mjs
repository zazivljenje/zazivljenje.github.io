import { W, H, newRun, jump, advance } from "./engine.mjs";
import { paint, scenery } from "./draw.mjs";

const here = path => new URL(path, import.meta.url).href;
// A record for this open page, without writing a cookie or a visitor identifier.
let best = 0;

class StrollerRun extends HTMLElement {
  connectedCallback() {
    if (this.cleanup) return;
    if (!document.getElementById("vozicek-styles")) {
      const link = document.createElement("link");
      link.id = "vozicek-styles"; link.rel = "stylesheet"; link.href = here("game.css");
      document.head.append(link);
    }

    const embedded = !!this.closest("#site-drawer");
    const heading = embedded ? "h2" : "h1";
    this.innerHTML = `
      <${heading} class="jog-title"${embedded ? ' id="site-drawer-title"' : ""}>Voziček hop!</${heading}>
      <div class="jog-track">
        <canvas tabindex="0" role="button" aria-keyshortcuts="Space ArrowUp Enter P"></canvas>
        <span class="jog-prompt" aria-hidden="true" hidden></span>
        <button type="button" class="jog-pause" aria-label="Premor" title="Premor (P)" hidden>Ⅱ</button>
      </div>
      <span class="jog-status" role="status" aria-atomic="true"></span>`;

    const canvas = this.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const message = this.querySelector(".jog-status"), prompt = this.querySelector(".jog-prompt");
    const pause = this.querySelector(".jog-pause");
    const bg = scenery(), sprite = new Image();
    const ratio = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio);
    ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
    let run = newRun(), asset = "loading", disposed = false, raf = 0, last = null;
    const abort = new AbortController();
    const listen = (target, type, fn) => target.addEventListener(type, fn, {signal: abort.signal});
    const draw = () => { if (asset === "loaded") paint(ctx, run, sprite, bg, best); };

    function sync() {
      const state = asset === "loaded" ? run.mode : asset;
      prompt.hidden = state !== "ready" && state !== "error";
      prompt.textContent = state === "ready" ? "Pritisni presledek ali ↑" :
        state === "error" ? "Slike ni bilo mogoče naložiti. Poskusi znova." : "";
      prompt.classList.toggle("jog-blink", state === "ready");
      pause.hidden = state !== "running";
      canvas.setAttribute("aria-label", {
        loading: "Pripravljamo stezo", error: "Poskusi znova",
        ready: "Začni tek: tapni, pritisni presledek ali ↑", running: "Skoči",
        paused: "Nadaljuj tek", over: "Začni nov tek"
      }[state]);
      message.textContent = {
        loading: "Pripravljamo stezo …", error: prompt.textContent,
        ready: prompt.textContent, running: "Na progi! Za premor pritisni P.",
        paused: "Premor. Tapni ali pritisni presledek za nadaljevanje.",
        over: `Konec teka. Premagane ovire: ${run.cleared}. Pot: ${Math.floor(run.distance/12)} m. Rekord v tej seji: ${best}.`
      }[state];
    }
    function tick(now) {
      raf = 0;
      if (disposed || run.mode !== "running") return;
      if (last !== null) advance(run, Math.min(0.1, (now - last) / 1000));
      last = now;
      best = Math.max(best, run.cleared);
      draw();
      if (run.mode === "running") raf = requestAnimationFrame(tick);
      else sync();
    }
    function schedule() {
      if (!raf) { last = null; raf = requestAnimationFrame(tick); }
    }
    function togglePause() {
      if (run.mode === "running") {
        run.mode = "paused"; cancelAnimationFrame(raf); raf = 0; last = null;
      } else if (run.mode === "paused") {
        run.mode = "running"; schedule();
      } else return;
      sync(); draw();
    }
    function action() {
      if (disposed || asset === "loading") return;
      if (asset === "error") { load(); return; }
      if (run.mode === "paused") { togglePause(); return; }
      if (run.mode === "over") run = newRun();
      const starting = run.mode === "ready";
      jump(run);
      if (starting) { sync(); schedule(); }
    }
    listen(canvas, "click", () => {
      canvas.focus({preventScroll:true}); action();
    });
    // Keep input local to the game; Space on the drawer's close button still closes it.
    listen(this, "keydown", e => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest("a")) return;
      if (e.code === "KeyP") {
        if (!e.repeat) togglePause();
        return;
      }
      if (e.code !== "ArrowUp" && !(e.code === "Space" && e.target === canvas) &&
          !(e.code === "Enter" && e.target === canvas)) return;
      e.preventDefault();
      if (!e.repeat) action();
    });
    listen(pause, "click", () => { canvas.focus({preventScroll:true}); togglePause(); });
    listen(document, "visibilitychange", () => {
      if (document.hidden && run.mode === "running") togglePause();
    });
    if (embedded) listen(document, "site-drawer:close", () => this.disconnectedCallback());
    this.cleanup = () => {
      disposed = true; abort.abort(); cancelAnimationFrame(raf); sprite.onload = sprite.onerror = null;
    };

    function load() {
      asset = "loading"; sync();
      sprite.src = here("../../images/games/stroller-run.svg");
    }
    sprite.onload = () => {
      if (disposed) return;
      asset = "loaded";
      sync(); draw();
      if (!embedded || document.activeElement?.matches(".site-drawer__close")) canvas.focus({preventScroll:true});
    };
    sprite.onerror = () => {
      asset = "error"; sync();
    };
    load();
    if ("serviceWorker" in navigator) {
      // Only the standalone game's URL is controlled by this worker.
      navigator.serviceWorker.register(here("sw.js")).catch(() => {});
    }
  }
  disconnectedCallback() {
    this.cleanup?.();
    this.cleanup = null;
  }
}

if (!customElements.get("stroller-run")) customElements.define("stroller-run", StrollerRun);
