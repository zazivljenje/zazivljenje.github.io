(function () {
  var node = document.getElementById("home-desk");
  if (!node) return;
  var data;
  try {
    data = JSON.parse(node.textContent || "");
  } catch (e) {
    return;
  }
  var items = Array.isArray(data.items) ? data.items : [];
  var RECENT = 15;
  var LIMIT = 5;
  var GAP = 30 * 60 * 1000;
  var STORE = "zz.desk.v1";
  var SESSION = "zz.desk.session";

  function norm(path) {
    if (!path) return "";
    try {
      path = new URL(path, location.origin).pathname;
    } catch (e) {}
    if (path.length > 1 && path.charAt(path.length - 1) === "/") path = path.slice(0, -1);
    return path;
  }

  function read(storage, key) {
    try {
      return JSON.parse(storage.getItem(key) || "");
    } catch (e) {
      return null;
    }
  }

  function byPath(path) {
    var key = norm(path);
    for (var i = 0; i < items.length; i++) {
      if (norm(items[i].path) === key) return items[i];
    }
    return null;
  }

  function allowMemory() {
    return !!(window.zzConsent && window.zzConsent.memory);
  }

  function allowMeasure() {
    return !!(window.zzConsent && window.zzConsent.measure);
  }

  function renderMissed() {
    var host = document.getElementById("home-missed");
    var cards = document.getElementById("home-missed-cards");
    if (!host || !cards || !allowMemory()) return;
    var now = Date.now();
    var session = read(sessionStorage, SESSION);
    var state = read(localStorage, STORE);
    var ids = items.map(function (item) { return norm(item.path); });
    var paths;

    function persist(next) {
      try {
        localStorage.setItem(STORE, JSON.stringify({ at: now, ids: ids }));
        sessionStorage.setItem(SESSION, JSON.stringify({ at: now, paths: next }));
      } catch (e) {}
    }

    if (session && Array.isArray(session.paths) && now - session.at < GAP) {
      paths = session.paths;
    } else if (!state || !Array.isArray(state.ids)) {
      paths = [];
      persist(paths);
    } else {
      var seen = {};
      var skip = {};
      state.ids.forEach(function (id) { seen[norm(id)] = true; });
      (data.skip || []).forEach(function (id) { skip[norm(id)] = true; });
      paths = [];
      items.forEach(function (item) {
        var key = norm(item.path);
        if (!key || seen[key] || skip[key] || paths.length >= LIMIT) return;
        paths.push(item.path);
      });
      persist(paths);
    }

    cards.textContent = "";
    var shown = 0;
    paths.forEach(function (path) {
      if (shown >= LIMIT) return;
      var item = byPath(path);
      if (!item) return;
      cards.appendChild(tile(item));
      shown += 1;
    });
    host.hidden = shown === 0;
    host.setAttribute("data-count", String(shown));
    if (window.zzHomeNote) window.zzHomeNote.missed = shown;
    if (window.zzPaintHomeNote) window.zzPaintHomeNote();
    if (shown === 1) {
      var only = cards.firstElementChild;
      if (only) only.classList.replace("home-card--tile", "home-card--row");
    }
  }

  function tile(item) {
    var article = document.createElement("article");
    article.className = "home-card home-card--tile";
    if (item.id) article.setAttribute("data-drawer", item.id);
    if (item.pos) article.style.setProperty("--img-pos", item.pos);

    if (item.image) {
      var media = document.createElement("a");
      media.className = "home-card__media";
      media.href = item.path;
      if (item.id) media.setAttribute("data-drawer", item.id);
      var img = document.createElement("img");
      img.src = item.image;
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      media.appendChild(img);
      if (item.play) {
        var play = document.createElement("span");
        play.className = "home-card__play";
        play.setAttribute("aria-hidden", "true");
        play.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
        media.appendChild(play);
      }
      article.appendChild(media);
    }

    var body = document.createElement("div");
    body.className = "home-card__body";
    if (item.kicker) {
      var kicker = document.createElement("p");
      kicker.className = "home-kicker";
      kicker.textContent = item.kicker;
      body.appendChild(kicker);
    }
    var title = document.createElement("h3");
    title.className = "home-card__title";
    var link = document.createElement("a");
    link.href = item.path;
    if (item.id) link.setAttribute("data-drawer", item.id);
    link.textContent = item.title || "";
    title.appendChild(link);
    body.appendChild(title);
    if (item.summary) {
      var summary = document.createElement("p");
      summary.className = "home-card__summary";
      summary.textContent = item.summary;
      body.appendChild(summary);
    }
    article.appendChild(body);
    return article;
  }

  function pool() {
    var seen = {};
    var out = [];
    var pinned = {};
    (data.skip || []).forEach(function (path) { pinned[norm(path)] = true; });
    function add(item) {
      var key = norm(item && item.path);
      if (!key || seen[key]) return;
      seen[key] = true;
      out.push(item);
    }
    items.forEach(function (item) {
      if (pinned[norm(item.path)]) add(item);
    });
    items.slice(0, RECENT).forEach(add);
    return out;
  }

  function shuffle(list) {
    var copy = list.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function rankItem(item) {
    var li = document.createElement("li");
    var link = document.createElement("a");
    link.href = item.path;
    if (item.id) link.setAttribute("data-drawer", item.id);
    if (item.pos) link.style.setProperty("--img-pos", item.pos);
    if (item.image) {
      var img = document.createElement("img");
      img.src = item.image;
      img.alt = "";
      img.loading = "lazy";
      link.appendChild(img);
    } else {
      var ph = document.createElement("span");
      ph.className = "home-rank__ph";
      ph.setAttribute("aria-hidden", "true");
      link.appendChild(ph);
    }
    var label = document.createElement("span");
    if (item.kicker) {
      var kicker = document.createElement("small");
      kicker.className = "home-kicker";
      kicker.textContent = item.kicker;
      label.appendChild(kicker);
    }
    label.appendChild(document.createTextNode(item.title || ""));
    link.appendChild(label);
    li.appendChild(link);
    return li;
  }

  function paintPopular(chosen) {
    var list = document.getElementById("home-popular");
    if (!list || !chosen.length) return;
    list.textContent = "";
    chosen.forEach(function (item) { list.appendChild(rankItem(item)); });
  }

  function eligible(path) {
    return /\/novice\/|\/pricevanja-za-zivljenje\/|\/podkasti\/|\/kratki-filmi\//.test(path);
  }

  function fillFrom(chosen) {
    var seen = {};
    chosen.forEach(function (item) { seen[norm(item.path)] = true; });
    shuffle(pool()).forEach(function (item) {
      if (chosen.length >= LIMIT) return;
      var key = norm(item.path);
      if (!key || seen[key]) return;
      seen[key] = true;
      chosen.push(item);
    });
    return chosen.slice(0, LIMIT);
  }

  function applyVisits(pages) {
    var ranked = pages.slice().sort(function (a, b) {
      return (Number(b.views) || 0) - (Number(a.views) || 0);
    });
    var chosen = [];
    var seen = {};
    ranked.forEach(function (row) {
      if (chosen.length >= LIMIT) return;
      var key = norm(row && (row.path || row.target_path || ""));
      if (!key || seen[key] || !eligible(key)) return;
      var item = byPath(key);
      if (!item) return;
      seen[key] = true;
      chosen.push(item);
    });
    paintPopular(fillFrom(chosen));
  }

  renderMissed();

  if (!allowMeasure()) return;
  var tracker = document.querySelector("script[data-key][data-endpoint]");
  var list = document.getElementById("home-popular");
  if (!tracker || !list) return;
  var endpoint = tracker.getAttribute("data-endpoint") || "";
  var root;
  try {
    root = new URL(endpoint).origin;
  } catch (e) {
    root = "https://test.blacksheepmeedia.com";
  }
  var url = root + "/v1/top-links?window=24h&limit=5";
  fetch(url, {
    method: "GET",
    credentials: "omit",
    headers: {
      Accept: "application/json",
      "X-Write-Key": tracker.getAttribute("data-key") || ""
    }
  }).then(function (res) {
    if (!res.ok) throw new Error("top-links");
    return res.json();
  }).then(function (body) {
    if (!body || !Array.isArray(body.links)) return;
    applyVisits(body.links);
  }).catch(function () {});
})();
