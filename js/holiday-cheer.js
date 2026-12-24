(function () {
  var root = document.getElementById("holiday-cheer");
  if (!root) return;

  var STORE = "zz.holiday.closed";
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var textEl = document.getElementById("holiday-cheer-text");
  var closeBtn = document.getElementById("holiday-cheer-close");
  var snowCanvas = null;
  var sparkCanvas = null;
  var snowRaf = 0;
  var sparkRaf = 0;

  function ljubljanaYmd(now) {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Ljubljana",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(now);
  }

  function isLocalPreview() {
    return location.hostname === "localhost" || location.hostname === "127.0.0.1";
  }

  function previewPhase() {
    if (!isLocalPreview()) return "";
    var preview = new URLSearchParams(location.search).get("prazniki");
    if (preview === "bozic" || preview === "novo") return preview;
    return "";
  }

  function previewNow() {
    if (!isLocalPreview()) return null;
    var raw = new URLSearchParams(location.search).get("danes");
    if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
    return new Date(raw + "T12:00:00+01:00");
  }

  function ljubljanaParts(now) {
    var ymd = ljubljanaYmd(now);
    return {
      year: Number(ymd.slice(0, 4)),
      month: ymd.slice(5, 7),
      day: ymd.slice(8, 10)
    };
  }

  function newYearFor(now) {
    var parts = ljubljanaParts(now);
    if (parts.month === "01") return parts.year;
    return parts.year + 1;
  }

  function phaseFor(now) {
    var preview = previewPhase();
    if (preview === "bozic") return "christmas";
    if (preview === "novo") return "newyear";
    var parts = ljubljanaParts(now);
    if (parts.month === "12" && parts.day >= "24" && parts.day <= "26") return "christmas";
    if (parts.month === "12" && parts.day >= "27") return "newyear";
    if (parts.month === "01" && parts.day === "01") return "newyear";
    return "";
  }

  function copyFor(phase, year) {
    if (phase === "christmas") {
      return "Hvala, da nas spremljate! Vesel božič in srečno novo leto " + year + "!";
    }
    return "Hvala, da nas spremljate! Srečno novo leto " + year + "!";
  }

  function greeted() {
    try {
      return sessionStorage.getItem(STORE) === "1";
    } catch (e) {
      return false;
    }
  }

  function markGreeted() {
    try {
      sessionStorage.setItem(STORE, "1");
    } catch (e) {}
  }

  function resizeCanvas(canvas) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + "px";
    canvas.style.height = window.innerHeight + "px";
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function makeFlakeSprite(draw, color) {
    var size = 36;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var canvas = document.createElement("canvas");
    canvas.width = Math.ceil(size * dpr);
    canvas.height = Math.ceil(size * dpr);
    var spriteCtx = canvas.getContext("2d");
    spriteCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    spriteCtx.translate(size / 2, size / 2);
    spriteCtx.strokeStyle = color;
    spriteCtx.fillStyle = color;
    spriteCtx.lineCap = "round";
    spriteCtx.lineJoin = "round";
    draw(spriteCtx, 14);
    canvas.logicalSize = size;
    return canvas;
  }

  function drawCrystal(ctx, r) {
    var i;
    ctx.lineWidth = 1.35;
    for (i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((Math.PI / 3) * i);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r);
      ctx.moveTo(0, -r * 0.42);
      ctx.lineTo(r * 0.3, -r * 0.66);
      ctx.moveTo(0, -r * 0.42);
      ctx.lineTo(-r * 0.3, -r * 0.66);
      ctx.moveTo(0, -r * 0.7);
      ctx.lineTo(r * 0.18, -r * 0.88);
      ctx.moveTo(0, -r * 0.7);
      ctx.lineTo(-r * 0.18, -r * 0.88);
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawDendrite(ctx, r) {
    var i;
    ctx.lineWidth = 1.15;
    for (i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((Math.PI / 3) * i);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r);
      ctx.moveTo(0, -r * 0.28);
      ctx.lineTo(r * 0.22, -r * 0.46);
      ctx.moveTo(0, -r * 0.28);
      ctx.lineTo(-r * 0.22, -r * 0.46);
      ctx.moveTo(0, -r * 0.5);
      ctx.lineTo(r * 0.34, -r * 0.72);
      ctx.moveTo(0, -r * 0.5);
      ctx.lineTo(-r * 0.34, -r * 0.72);
      ctx.moveTo(0, -r * 0.72);
      ctx.lineTo(r * 0.16, -r * 0.9);
      ctx.moveTo(0, -r * 0.72);
      ctx.lineTo(-r * 0.16, -r * 0.9);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPlate(ctx, r) {
    var i;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (i = 0; i < 6; i++) {
      var angle = (Math.PI / 3) * i - Math.PI / 6;
      var x = Math.cos(angle) * r * 0.78;
      var y = Math.sin(angle) * r * 0.78;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    for (i = 0; i < 6; i++) {
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r);
      ctx.rotate(Math.PI / 3);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
    ctx.stroke();
  }

  function flakeColor() {
    if (document.body.classList.contains("dark")) return "rgba(244,241,234,0.92)";
    return "rgba(74,108,136,0.88)";
  }

  function buildFlakeSprites() {
    var color = flakeColor();
    return [
      makeFlakeSprite(drawCrystal, color),
      makeFlakeSprite(drawDendrite, color),
      makeFlakeSprite(drawPlate, color)
    ];
  }

  function startSnow() {
    snowCanvas = document.createElement("canvas");
    snowCanvas.className = "holiday-snow";
    snowCanvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(snowCanvas);
    var ctx = resizeCanvas(snowCanvas);
    var sprites = buildFlakeSprites();
    var spriteTheme = document.body.classList.contains("dark") ? "dark" : "light";
    var flakes = [];
    var count = Math.max(16, Math.min(34, Math.round(window.innerWidth / 38)));
    var i;
    for (i = 0; i < count; i++) {
      flakes.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        size: 11 + Math.random() * 7,
        s: 0.26 + Math.random() * 0.5,
        w: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.018,
        kind: i % 3,
        o: 0.5 + Math.random() * 0.38
      });
    }

    function tick() {
      var theme = document.body.classList.contains("dark") ? "dark" : "light";
      if (theme !== spriteTheme) {
        sprites = buildFlakeSprites();
        spriteTheme = theme;
      }
      if (document.hidden) {
        snowRaf = window.requestAnimationFrame(tick);
        return;
      }
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      flakes.forEach(function (flake) {
        var sprite = sprites[flake.kind];
        flake.w += 0.012;
        flake.y += flake.s;
        flake.x += Math.sin(flake.w) * 0.35;
        flake.rot += flake.spin;
        if (flake.y > window.innerHeight + flake.size) {
          flake.y = -flake.size;
          flake.x = Math.random() * window.innerWidth;
        }
        ctx.save();
        ctx.translate(flake.x, flake.y);
        ctx.rotate(flake.rot);
        ctx.globalAlpha = flake.o;
        ctx.drawImage(sprite, -flake.size / 2, -flake.size / 2, flake.size, flake.size);
        ctx.restore();
      });
      snowRaf = window.requestAnimationFrame(tick);
    }

    tick();
  }

  function resizeCardCanvas(canvas) {
    var rect = root.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var width = Math.max(1, Math.round(rect.width));
    var height = Math.max(1, Math.round(rect.height));
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function sparkColors() {
    if (document.body.classList.contains("dark")) {
      return ["#f0d48a", "#e8c36a", "#f7f1de", "#c6a15a", "#d7e3ee"];
    }
    return ["#9a6d1f", "#c4922e", "#b8893a", "#7a5a22", "#3d6a86"];
  }

  function startSparks() {
    sparkCanvas = document.getElementById("holiday-cheer-fireworks");
    if (!sparkCanvas) return;
    var ctx = resizeCardCanvas(sparkCanvas);
    var particles = [];
    var rockets = [];
    var colors = sparkColors();
    var nextLaunch = 0;
    var started = Date.now();
    var side = 0;

    function burst(x, y) {
      var n = 22 + Math.floor(Math.random() * 8);
      var i;
      colors = sparkColors();
      for (i = 0; i < n; i++) {
        var angle = (Math.PI * 2 * i) / n + Math.random() * 0.18;
        var speed = 0.85 + Math.random() * 1.15;
        particles.push({
          x: x,
          y: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1.25,
          color: colors[i % colors.length]
        });
      }
    }

    function launch(width, height) {
      var left = side % 2 === 0;
      side += 1;
      rockets.push({
        x: left ? width * (0.1 + Math.random() * 0.08) : width * (0.82 + Math.random() * 0.06),
        y: height - 6,
        vx: (left ? 0.12 : -0.12) + (Math.random() - 0.5) * 0.08,
        vy: -1.45 - Math.random() * 0.28,
        targetY: left ? height * (0.28 + Math.random() * 0.16) : height * (0.48 + Math.random() * 0.16)
      });
    }

    function tick() {
      if (root.hidden) {
        sparkRaf = 0;
        return;
      }
      var width = sparkCanvas.clientWidth || root.clientWidth;
      var height = sparkCanvas.clientHeight || root.clientHeight;
      var elapsed = Date.now() - started;
      ctx.clearRect(0, 0, width, height);
      if (elapsed >= nextLaunch) {
        launch(width, height);
        nextLaunch = elapsed + 900 + Math.random() * 500;
      }
      rockets = rockets.filter(function (rocket) {
        rocket.x += rocket.vx;
        rocket.y += rocket.vy;
        rocket.vy += 0.012;
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = sparkColors()[0];
        ctx.beginPath();
        ctx.arc(rocket.x, rocket.y, 1.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.arc(rocket.x, rocket.y + 4, 1.2, 0, Math.PI * 2);
        ctx.fill();
        if (rocket.y <= rocket.targetY) {
          burst(rocket.x, rocket.y);
          return false;
        }
        return true;
      });
      particles = particles.filter(function (p) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.018;
        p.vx *= 0.985;
        p.life -= 0.014;
        if (p.life <= 0) return false;
        var alpha = Math.min(Math.max(p.life, 0), 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = p.color;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 7;
        ctx.lineWidth = 1.8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.x - p.vx * 4.4, p.y - p.vy * 4.4);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return true;
      });
      ctx.globalAlpha = 1;
      sparkRaf = window.requestAnimationFrame(tick);
    }

    tick();
  }

  function hideCard() {
    if (root.hidden) return;
    root.classList.remove("is-in");
    root.classList.add("is-out");
    window.setTimeout(function () {
      root.hidden = true;
    }, reduceMotion ? 0 : 400);
    markGreeted();
    if (sparkRaf) {
      window.cancelAnimationFrame(sparkRaf);
      sparkRaf = 0;
    }
  }

  function onResize() {
    if (snowCanvas) resizeCanvas(snowCanvas);
    if (sparkCanvas) resizeCardCanvas(sparkCanvas);
  }

  var now = previewNow() || new Date();
  var phase = phaseFor(now);
  if (!phase) return;

  var year = newYearFor(now);
  STORE = "zz.holiday.closed." + year;

  if (!reduceMotion) startSnow();
  window.addEventListener("resize", onResize);

  if (greeted() && !previewPhase()) return;

  textEl.textContent = copyFor(phase, year);
  root.hidden = false;
  root.classList.add("is-in");
  if (!reduceMotion) window.requestAnimationFrame(startSparks);

  closeBtn.addEventListener("click", hideCard);
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") hideCard();
  });
})();
