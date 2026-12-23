(function () {
  var title = document.getElementById("home-igre");
  if (!title) return;

  var link = title.querySelector("a");
  var word = title.querySelector(".home-title__word");
  var pip = title.querySelector(".home-title__pip");
  if (!link || !word || !pip) return;

  var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var playing = false;
  var frame = 0;
  var started = 0;
  var hovering = false;
  var focused = false;

  var HOP_MS = 520;
  var EXIT_MS = 640;
  var HOLD_MS = 220;
  var RETURN_MS = 560;
  var REST_MS = 340;

  function reduced() {
    return motion.matches;
  }

  function active() {
    return hovering || focused;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smooth(t) {
    return t * t * (3 - 2 * t);
  }

  function layoutCenter() {
    return {
      x: pip.offsetLeft + pip.offsetWidth / 2,
      y: pip.offsetTop + pip.offsetHeight / 2
    };
  }

  function restPoint() {
    return layoutCenter();
  }

  function wordTextNode() {
    var node = word.firstChild;
    while (node) {
      if (node.nodeType === 3 && node.textContent) return node;
      node = node.nextSibling;
    }
    return null;
  }

  function letterPoints() {
    var text = wordTextNode();
    if (!text) return [];
    var root = link.getBoundingClientRect();
    var radius = pip.offsetHeight / 2;
    var points = [];
    var value = text.textContent || "";
    for (var i = 0; i < value.length; i++) {
      var range = document.createRange();
      range.setStart(text, i);
      range.setEnd(text, i + 1);
      var box = range.getBoundingClientRect();
      points.push({
        x: box.left - root.left + box.width / 2,
        y: box.top - root.top - radius + 1
      });
    }
    return points;
  }

  function hopHeight() {
    return Math.max(14, word.getBoundingClientRect().height * 0.55);
  }

  function flightPoint(from, to, t, height) {
    var x = lerp(from.x, to.x, t);
    var y = lerp(from.y, to.y, t) - 4 * height * t * (1 - t);
    return { x: x, y: y };
  }

  function hopPose(from, to, t, height) {
    var antic = 0.16;
    var land = 0.78;
    var settle = 0.92;
    if (!from || !to) return { x: 0, y: 0, sx: 1, sy: 1 };
    var pose = { x: from.x, y: from.y, sx: 1, sy: 1 };

    if (t < antic) {
      var a = smooth(t / antic);
      pose.x = from.x;
      pose.y = from.y + 2.4 * a;
      pose.sx = 1 + 0.34 * a;
      pose.sy = 1 - 0.38 * a;
      return pose;
    }

    if (t < land) {
      var u = (t - antic) / (land - antic);
      var ease = smooth(u);
      var air = flightPoint(from, to, ease, height);
      var stretch = Math.sin(Math.PI * u);
      pose.x = air.x;
      pose.y = air.y;
      pose.sx = 1 - 0.2 * stretch;
      pose.sy = 1 + 0.3 * stretch;
      if (t < antic + 0.1) {
        var take = (t - antic) / 0.1;
        pose.sx = lerp(1.34, pose.sx, take);
        pose.sy = lerp(0.62, pose.sy, take);
      }
      return pose;
    }

    if (t < settle) {
      var b = (t - land) / (settle - land);
      pose.x = to.x;
      pose.y = to.y + 1.6 * Math.sin(Math.PI * b);
      pose.sx = lerp(1.38, 1.16, b);
      pose.sy = lerp(0.62, 0.86, b);
      return pose;
    }

    var c = smooth((t - settle) / (1 - settle));
    pose.x = to.x;
    pose.y = to.y;
    pose.sx = lerp(1.16, 1, c);
    pose.sy = lerp(0.86, 1, c);
    return pose;
  }

  function place(pose, origin, opacity) {
    var dx = pose.x - origin.x;
    var dy = pose.y - origin.y;
    pip.style.transform =
      "translate(" + dx + "px, " + dy + "px) scale(" + pose.sx + ", " + pose.sy + ")";
    pip.style.opacity = String(clamp(opacity, 0, 1));
  }

  function resetPip() {
    pip.style.transform = "";
    pip.style.opacity = "";
    link.classList.remove("is-igre-playing");
    title.classList.remove("is-igre-playing");
  }

  function cycleDuration(count) {
    return count * HOP_MS + EXIT_MS + HOLD_MS + RETURN_MS + REST_MS;
  }

  function tick() {
    if (!playing || !active() || reduced()) {
      stop();
      return;
    }

    try {
      var letters = letterPoints();
      if (!letters.length) {
        stop();
        return;
      }

      link.classList.add("is-igre-playing");
      title.classList.add("is-igre-playing");

      var origin = layoutCenter();
      var rest = restPoint();
      var last = letters[letters.length - 1];
      var radius = pip.offsetWidth / 2;
      var exit = { x: last.x + Math.max(42, radius * 7), y: last.y };
      var enter = { x: rest.x - Math.max(28, radius * 4.5), y: rest.y };
      var height = hopHeight();
      var elapsed = Math.max(0, performance.now() - started) % cycleDuration(letters.length);
      var pose = { x: rest.x, y: rest.y, sx: 1, sy: 1 };
      var opacity = 1;
      var hopsEnd = letters.length * HOP_MS;

      if (elapsed < hopsEnd) {
        var hopIndex = Math.min(letters.length - 1, Math.floor(elapsed / HOP_MS));
        var t = (elapsed - hopIndex * HOP_MS) / HOP_MS;
        var from = hopIndex === 0 ? rest : letters[hopIndex - 1];
        pose = hopPose(from, letters[hopIndex], t, height);
      } else if (elapsed < hopsEnd + EXIT_MS) {
        var exitT = (elapsed - hopsEnd) / EXIT_MS;
        pose = hopPose(last, exit, exitT, height * 1.05);
        opacity = exitT < 0.55 ? 1 : Math.max(0, 1 - (exitT - 0.55) / 0.45);
      } else if (elapsed < hopsEnd + EXIT_MS + HOLD_MS) {
        pose = { x: enter.x, y: enter.y, sx: 1, sy: 1 };
        opacity = 0;
      } else if (elapsed < hopsEnd + EXIT_MS + HOLD_MS + RETURN_MS) {
        var returnT = (elapsed - hopsEnd - EXIT_MS - HOLD_MS) / RETURN_MS;
        pose = hopPose(enter, rest, returnT, height * 0.72);
        opacity = returnT < 0.12 ? returnT / 0.12 : 1;
      } else {
        var restT = (elapsed - hopsEnd - EXIT_MS - HOLD_MS - RETURN_MS) / REST_MS;
        pose = { x: rest.x, y: rest.y, sx: 1, sy: 1 };
        if (restT < 0.28) {
          var s = restT / 0.28;
          pose.sx = lerp(1.18, 1, s);
          pose.sy = lerp(0.84, 1, s);
        }
      }

      place(pose, origin, opacity);
      frame = requestAnimationFrame(tick);
    } catch (err) {
      stop();
    }
  }

  function start() {
    if (reduced() || playing || !active()) return;
    playing = true;
    started = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function stop() {
    playing = false;
    if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    resetPip();
  }

  function sync() {
    if (active() && !reduced()) start();
    else stop();
  }

  function enter() {
    hovering = true;
    sync();
  }
  function leave() {
    hovering = false;
    sync();
  }

  title.addEventListener("pointerenter", enter);
  title.addEventListener("pointerleave", leave);
  title.addEventListener("mouseenter", enter);
  title.addEventListener("mouseleave", leave);
  link.addEventListener("focusin", function () {
    focused = true;
    sync();
  });
  link.addEventListener("focusout", function () {
    focused = false;
    sync();
  });

  if (motion.addEventListener) {
    motion.addEventListener("change", sync);
  } else if (motion.addListener) {
    motion.addListener(sync);
  }
})();
