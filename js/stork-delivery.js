(function () {
  "use strict";

  var W = 360;
  var H = 520;
  var GROUND = 58;
  var BEST_KEY = "zz.stork.best";
  var KINDS = ["dimnik", "smreka", "oblak", "balon", "perilo", "zmaj"];
  var stop = null;

  function bestScore() {
    try {
      var n = Number(localStorage.getItem(BEST_KEY) || "0");
      return isNaN(n) ? 0 : n;
    } catch (e) {
      return 0;
    }
  }

  function saveBest(n) {
    try {
      localStorage.setItem(BEST_KEY, String(n));
    } catch (e) {}
  }

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  function hits(cx, cy, r, x, y, w, h) {
    var nx = Math.max(x, Math.min(cx, x + w));
    var ny = Math.max(y, Math.min(cy, y + h));
    var dx = cx - nx;
    var dy = cy - ny;
    return dx * dx + dy * dy < r * r;
  }

  function roundRect(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function ink(ctx, width) {
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = "#1a1a1a";
    ctx.lineWidth = width || 2.6;
    ctx.stroke();
  }

  function limb(ctx, x1, y1, cx, cy, x2, y2) {
    ctx.lineCap = "round";
    ctx.strokeStyle = "#1a1a1a";
    ctx.lineWidth = 5.2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();
    ctx.strokeStyle = "#f2a01a";
    ctx.lineWidth = 2.8;
    ctx.stroke();
  }

  // Self-contained fallback if the illustrated sheet is unavailable offline.
  function drawVectorStork(ctx, x, y, tilt, wing) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    limb(ctx, -10, 8, -34, 14, -54, 6);
    limb(ctx, -4, 10, -26, 22, -48, 18);
    ctx.strokeStyle = "#f2a01a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-54, 6);
    ctx.lineTo(-62, 10);
    ctx.moveTo(-54, 6);
    ctx.lineTo(-60, 2);
    ctx.moveTo(-54, 6);
    ctx.lineTo(-58, 8);
    ctx.moveTo(-48, 18);
    ctx.lineTo(-56, 22);
    ctx.moveTo(-48, 18);
    ctx.lineTo(-54, 14);
    ctx.moveTo(-48, 18);
    ctx.lineTo(-52, 20);
    ctx.stroke();

    ctx.save();
    ctx.translate(-8, -6);
    ctx.rotate(-1.25 + wing * 0.42);
    var fans = [
      [-0.55, 50],
      [-0.28, 62],
      [0.0, 72],
      [0.28, 64],
      [0.54, 50]
    ];
    var fi;
    for (fi = 0; fi < fans.length; fi++) {
      ctx.save();
      ctx.rotate(fans[fi][0]);
      var len = fans[fi][1];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.55, -7, len, 0);
      ctx.quadraticCurveTo(len * 0.62, 8, len * 0.28, 5);
      ctx.closePath();
      ctx.fillStyle = "#fffef8";
      ctx.fill();
      ink(ctx, 2.1);
      ctx.restore();
    }
    ctx.restore();

    ctx.fillStyle = "#fffef8";
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.quadraticCurveTo(-32, -8, -30, 2);
    ctx.quadraticCurveTo(-34, 10, -16, 10);
    ctx.closePath();
    ctx.fill();
    ink(ctx, 2.2);

    ctx.beginPath();
    ctx.ellipse(0, 4, 24, 14, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ink(ctx, 2.6);

    ctx.beginPath();
    ctx.moveTo(12, -2);
    ctx.quadraticCurveTo(24, -10, 30, -22);
    ctx.quadraticCurveTo(22, -12, 14, 8);
    ctx.closePath();
    ctx.fill();
    ink(ctx, 2.4);

    ctx.beginPath();
    ctx.arc(36, -26, 12, 0, Math.PI * 2);
    ctx.fill();
    ink(ctx, 2.5);

    ctx.beginPath();
    ctx.ellipse(41, -28, 5.2, 4, -0.15, 0, Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ink(ctx, 1.8);
    ctx.fillStyle = "#1a1a1a";
    ctx.beginPath();
    ctx.ellipse(42.5, -28, 1.7, 2.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(43.2, -28.8, 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#1a1a1a";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(34, -36);
    ctx.quadraticCurveTo(40, -34, 44, -32);
    ctx.stroke();

    ctx.fillStyle = "#f2a01a";
    ctx.beginPath();
    ctx.moveTo(44, -30);
    ctx.quadraticCurveTo(78, -40, 98, -18);
    ctx.quadraticCurveTo(76, -16, 46, -16);
    ctx.closePath();
    ctx.fill();
    ink(ctx, 2.4);
    ctx.fillStyle = "#e08a12";
    ctx.beginPath();
    ctx.moveTo(46, -18);
    ctx.quadraticCurveTo(74, -14, 92, -16);
    ctx.quadraticCurveTo(72, -8, 46, -12);
    ctx.closePath();
    ctx.fill();
    ink(ctx, 2.1);

    ctx.fillStyle = "#fffef8";
    ctx.beginPath();
    ctx.moveTo(78, -18);
    ctx.quadraticCurveTo(64, 0, 60, 22);
    ctx.quadraticCurveTo(58, 40, 72, 46);
    ctx.quadraticCurveTo(90, 44, 92, 26);
    ctx.quadraticCurveTo(94, 4, 86, -16);
    ctx.closePath();
    ctx.fill();
    ink(ctx, 2.4);

    ctx.fillStyle = "#f6c7a4";
    ctx.beginPath();
    ctx.arc(74, 34, 12, 0, Math.PI * 2);
    ctx.fill();
    ink(ctx, 2.3);
    ctx.fillStyle = "#f2a01a";
    ctx.beginPath();
    ctx.moveTo(68, 24);
    ctx.quadraticCurveTo(74, 18, 80, 25);
    ctx.quadraticCurveTo(75, 27, 68, 24);
    ctx.fill();
    ink(ctx, 1.7);
    ctx.fillStyle = "#1a1a1a";
    ctx.beginPath();
    ctx.arc(70, 33, 1.35, 0, Math.PI * 2);
    ctx.arc(78, 33, 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#c47b62";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(74, 37, 3.2, 0.25, Math.PI - 0.25);
    ctx.stroke();
    ctx.fillStyle = "#f6c7a4";
    ctx.beginPath();
    ctx.ellipse(62, 40, 5, 3.4, 0.7, 0, Math.PI * 2);
    ctx.fill();
    ink(ctx, 1.8);

    ctx.restore();
  }

  function arcade(ctx, label, value, x) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    ctx.font = "800 11px 'Arial Black', Impact, sans-serif";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#102033";
    ctx.fillStyle = "#fff";
    ctx.strokeText(label, x, 28);
    ctx.fillText(label, x, 28);
    ctx.font = "900 28px 'Arial Black', Impact, sans-serif";
    ctx.lineWidth = 6;
    ctx.strokeText(String(value), x, 56);
    ctx.fillStyle = "#ffe56a";
    ctx.fillText(String(value), x, 56);
    ctx.restore();
  }

  function drawCourier(ctx, sheet, x, y, tilt, phase, ready) {
    if (!sheet.complete || !sheet.naturalWidth) {
      drawVectorStork(ctx, x, y, tilt, Math.sin(phase) * 0.7);
      return;
    }
    // The four cels share a breast anchor: the stork flaps without the
    // body or bundle jumping around the physics position between frames.
    var index = ready ? 0 : Math.round(1.5 * (1 + Math.sin(phase)));
    var cw = sheet.naturalWidth / 2, ch = sheet.naturalHeight / 2;
    var width = ready ? 255 : 142;
    var height = width * ch / cw;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt * 0.64);
    ctx.drawImage(sheet, (index % 2) * cw, Math.floor(index / 2) * ch, cw, ch,
      -width * 0.435, -height * 0.58, width, height);
    ctx.restore();
  }

  function brick(ctx, x, y, w, h) {
    ctx.fillStyle = "#b5523a";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#8d3b2a";
    ctx.fillRect(x, y, w, 8);
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 1;
    var row;
    for (row = 0; row < h; row += 10) {
      ctx.beginPath();
      ctx.moveTo(x, y + row);
      ctx.lineTo(x + w, y + row);
      ctx.stroke();
    }
  }

  function drawObstacle(ctx, kind, x, y, w, h, top) {
    if (h <= 0) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    if (kind === "dimnik") {
      brick(ctx, x + 8, y, w - 16, h);
      ctx.fillStyle = "#6e4b3a";
      if (top) ctx.fillRect(x, y + h - 10, w, 10);
      else ctx.fillRect(x, y, w, 10);
    } else if (kind === "smreka") {
      var base = top ? y + h : y;
      var dir = top ? -1 : 1;
      var i;
      ctx.fillStyle = "#2f6b45";
      for (i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(x + w / 2, base + dir * (18 + i * 28));
        ctx.lineTo(x - 4, base + dir * (i * 28));
        ctx.lineTo(x + w + 4, base + dir * (i * 28));
        ctx.fill();
      }
      ctx.fillStyle = "#6b4a32";
      ctx.fillRect(x + w / 2 - 5, top ? y : y + h - 16, 10, 16);
    } else if (kind === "oblak") {
      ctx.fillStyle = "#f7fbff";
      var step;
      for (step = 0; step < h; step += 22) {
        ctx.beginPath();
        ctx.arc(x + w / 2, y + step + 12, 20, 0, Math.PI * 2);
        ctx.arc(x + 12, y + step + 16, 14, 0, Math.PI * 2);
        ctx.arc(x + w - 12, y + step + 16, 14, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === "balon") {
      var colors = ["#e25b4a", "#f0c14a", "#5aa7d6", "#7dba6a"];
      var n;
      for (n = 0; n < Math.ceil(h / 28); n++) {
        var by = top ? y + h - 18 - n * 26 : y + 18 + n * 26;
        ctx.fillStyle = colors[n % colors.length];
        ctx.beginPath();
        ctx.ellipse(x + w / 2, by, 14, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(40,30,20,0.25)";
        ctx.beginPath();
        ctx.moveTo(x + w / 2, by + (top ? -18 : 18));
        ctx.lineTo(x + w / 2, top ? y + h : y);
        ctx.stroke();
      }
    } else if (kind === "perilo") {
      ctx.strokeStyle = "#5c6570";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 6, top ? y + h : y);
      ctx.lineTo(x + 6, top ? y : y + h);
      ctx.moveTo(x + w - 6, top ? y + h : y);
      ctx.lineTo(x + w - 6, top ? y : y + h);
      ctx.stroke();
      var shirts = ["#f4efe4", "#d7e4f2", "#f3d2cf"];
      var s;
      for (s = 0; s < 3; s++) {
        var sy = top ? y + 8 + s * (h / 3) : y + h - 36 - s * (h / 3);
        ctx.fillStyle = shirts[s];
        roundRect(ctx, x + 14, sy, w - 28, 28, 4);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = "#e23b4a";
      var k;
      for (k = 0; k < Math.ceil(h / 36); k++) {
        var ky = top ? y + h - 20 - k * 34 : y + 20 + k * 34;
        ctx.beginPath();
        ctx.moveTo(x + w / 2, ky - 16);
        ctx.lineTo(x + w - 6, ky);
        ctx.lineTo(x + w / 2, ky + 16);
        ctx.lineTo(x + 6, ky);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = "#6e5438";
      ctx.beginPath();
      ctx.moveTo(x + w / 2, top ? y + h : y);
      ctx.lineTo(x + w / 2, top ? y : y + h);
      ctx.stroke();
    }
    ctx.restore();
  }

  function start(root) {
    var best = bestScore();
    root.innerHTML =
      '<div class="stork-game">' +
      '<p class="visually-hidden">Premagane ovire: <span data-score>0</span>. Rekord: <span data-best>' +
      best +
      "</span>.</p>" +
      '<canvas width="' +
      W +
      '" height="' +
      H +
      '" tabindex="0" aria-label="Štorkljina dostava"></canvas>' +
      '<p class="stork-game__hint" data-hint>Pritisni presledek ali tapni, da štorklja zamahne s krili.</p>' +
      '<button type="button" class="stork-game__again" data-again hidden>Še en let</button>' +
      "</div>";

    var canvas = root.querySelector("canvas");
    var ctx = canvas.getContext("2d");
    // Loading starts on opening the drawer, not on every homepage visit.
    var sheet = new Image();
    sheet.src = root.getAttribute("data-flight-sheet");
    var scoreEl = root.querySelector("[data-score]");
    var bestEl = root.querySelector("[data-best]");
    var hint = root.querySelector("[data-hint]");
    var again = root.querySelector("[data-again]");
    var ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * ratio;
    canvas.height = H * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    var mode = "ready";
    var y = H * 0.42;
    var vy = 0;
    var wing = 0;
    var pipes = [];
    var score = 0;
    var scroll = 0;
    var since = 0;
    var last = 0;
    var raf = 0;
    var alive = true;

    function reset() {
      mode = "ready";
      y = H * 0.42;
      vy = 0;
      pipes = [];
      score = 0;
      since = 0;
      scoreEl.textContent = "0";
      hint.textContent = "Pritisni presledek ali tapni, da štorklja zamahne s krili.";
      again.hidden = true;
    }

    function flap() {
      if (mode === "dead") {
        reset();
        return;
      }
      if (mode === "ready") {
        mode = "play";
        hint.textContent = "Pelji otroka med ovirami.";
      }
      vy = -360;
      wing = -1.1;
    }

    function spawn() {
      var gap = Math.max(150, 190 - score * 2);
      var margin = 64;
      var first = pipes.length === 0 && score === 0;
      var gapY = first ? H * 0.42 : rand(margin + gap / 2, H - GROUND - margin - gap / 2);
      pipes.push({
        x: W + 10,
        gapY: gapY,
        gap: gap,
        w: 68,
        kind: KINDS[Math.floor(Math.random() * KINDS.length)],
        scored: false
      });
    }

    function tick(now) {
      if (!alive) return;
      if (!last) last = now;
      var dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      var hover = Math.sin(now / 280) * 8;
      if (mode === "ready") {
        y = H * 0.42 + hover;
        vy = 0;
      } else if (mode === "play") {
        vy += 1280 * dt;
        y += vy * dt;
        since += dt;
        scroll += 150 * dt;
        var speed = 158 + Math.min(score, 20) * 4;
        pipes.forEach(function (pipe) {
          pipe.x -= speed * dt;
          if (!pipe.scored && pipe.x + pipe.w < 96) {
            pipe.scored = true;
            score += 1;
            scoreEl.textContent = String(score);
            if (score > best) {
              best = score;
              bestEl.textContent = String(best);
              saveBest(best);
            }
          }
        });
        pipes = pipes.filter(function (pipe) {
          return pipe.x + pipe.w > -20;
        });
        if (!pipes.length || pipes[pipes.length - 1].x < W - 196) spawn();
        var r = 20;
        var crashed = y > H - GROUND - r || y < r;
        pipes.forEach(function (pipe) {
          var topH = pipe.gapY - pipe.gap / 2;
          var botY = pipe.gapY + pipe.gap / 2;
          if (hits(96, y, r, pipe.x, 0, pipe.w, topH) || hits(96, y, r, pipe.x, botY, pipe.w, H - GROUND - botY)) {
            crashed = true;
          }
        });
        if (crashed) {
          mode = "dead";
          hint.textContent = "Štorklja se je zaletela. Še en let?";
          again.hidden = false;
        }
      }
      wing += dt * (mode === "play" ? 14 : 6);
      paint(now, hover);
      raf = window.requestAnimationFrame(tick);
    }

    function paint(now) {
      var sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#74bfdc");
      sky.addColorStop(0.7, "#d0edf3");
      sky.addColorStop(1, "#fff0ce");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = "#ffe7a3";
      ctx.beginPath();
      ctx.arc(292, 118, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(255,255,255,0.85)";
      var c;
      for (c = 0; c < 3; c++) {
        var cx = ((c * 140 - scroll * 0.25) % (W + 80)) + 40;
        if (cx < -40) cx += W + 80;
        ctx.beginPath();
        ctx.arc(cx, 90 + c * 18, 16, 0, Math.PI * 2);
        ctx.arc(cx + 18, 94 + c * 18, 12, 0, Math.PI * 2);
        ctx.arc(cx - 16, 96 + c * 18, 11, 0, Math.PI * 2);
        ctx.fill();
      }

      // Distant hills sit behind the obstacle silhouettes.
      ctx.fillStyle = "#b5d4ce";
      ctx.beginPath();
      ctx.moveTo(0, H - 83);
      ctx.bezierCurveTo(44, 436, 73, 399, 110, 413);
      ctx.bezierCurveTo(158, 431, 166, 394, 205, 396);
      ctx.bezierCurveTo(233, 398, 239, 426, 271, 421);
      ctx.bezierCurveTo(305, 413, 328, 401, W, 419);
      ctx.lineTo(W, H - GROUND);
      ctx.lineTo(0, H - GROUND);
      ctx.fill();

      pipes.forEach(function (pipe) {
        var topH = pipe.gapY - pipe.gap / 2;
        var botY = pipe.gapY + pipe.gap / 2;
        drawObstacle(ctx, pipe.kind, pipe.x, 0, pipe.w, topH, true);
        drawObstacle(ctx, pipe.kind, pipe.x, botY, pipe.w, H - GROUND - botY, false);
      });

      ctx.fillStyle = "#7dbe6e";
      ctx.fillRect(0, H - GROUND, W, GROUND);
      ctx.fillStyle = "#68a85b";
      ctx.fillRect(0, H - GROUND, W, 8);
      var house;
      for (house = 0; house < 4; house++) {
        var span = W + 50;
        var hx = ((house * 120 - scroll * 0.55) % span + span) % span - 30;
        ctx.fillStyle = "#f4efe4";
        ctx.fillRect(hx, H - GROUND - 28, 34, 28);
        ctx.fillStyle = "#c4563c";
        ctx.beginPath();
        ctx.moveTo(hx - 4, H - GROUND - 28);
        ctx.lineTo(hx + 17, H - GROUND - 46);
        ctx.lineTo(hx + 38, H - GROUND - 28);
        ctx.fill();
      }

      var tilt = mode === "play" ? Math.max(-0.55, Math.min(0.85, vy / 620)) : -0.08;
      drawCourier(ctx, sheet, mode === "ready" ? 163 : 96, y, tilt, wing, mode === "ready");

      arcade(ctx, "OVIRE", score, 78);
      arcade(ctx, "REKORD", best, W - 78);
      if (mode === "ready") {
        plate(ctx, "Štorkljina dostava", 348, 22);
        plate(ctx, "Pripelji otroka mimo ovir", 378, 14);
      } else if (mode === "dead") {
        plate(ctx, "Zaletela se je", 250, 22);
      }
    }

    function plate(ctx, text, y, size) {
      ctx.save();
      ctx.font = "700 " + size + "px sans-serif";
      ctx.textAlign = "center";
      var w = ctx.measureText(text).width;
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      roundRect(ctx, (W - w) / 2 - 14, y - size, w + 28, size + 14, 10);
      ctx.fill();
      ctx.fillStyle = "#1a3348";
      ctx.fillText(text, W / 2, y);
      ctx.restore();
    }

    function onKey(ev) {
      if (!root.isConnected) return;
      if (ev.key !== " " && ev.key !== "ArrowUp") return;
      var typing = ev.target && /^(INPUT|TEXTAREA)$/.test(ev.target.tagName);
      if (typing) return;
      ev.preventDefault();
      flap();
    }

    function onPointer(ev) {
      if (ev.target === again) return;
      ev.preventDefault();
      flap();
    }

    canvas.addEventListener("pointerdown", onPointer);
    again.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      reset();
      canvas.focus();
    });
    window.addEventListener("keydown", onKey);
    raf = window.requestAnimationFrame(tick);
    window.setTimeout(function () {
      if (alive) canvas.focus({ preventScroll: true });
    }, 40);

    return function () {
      alive = false;
      window.cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
    };
  }

  document.addEventListener("site-drawer:open", function (ev) {
    if (stop) {
      stop();
      stop = null;
    }
    var mount = ev.detail && ev.detail.mount;
    var root = mount && mount.querySelector('[data-play-root="stork"]');
    if (!root) return;
    stop = start(root);
  });

  document.addEventListener("site-drawer:close", function () {
    if (stop) {
      stop();
      stop = null;
    }
  });

  var openRoot = document.querySelector("#site-drawer [data-play-root='stork']");
  if (!openRoot) openRoot = document.querySelector("main [data-play-root='stork']");
  if (openRoot) stop = start(openRoot);
})();
