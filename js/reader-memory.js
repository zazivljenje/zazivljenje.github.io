/**
 * Reader memory. One protocol for any page that ships the same catalog.
 *
 * Catalog JSON (version 1):
 *   { version, model, generated,
 *     items: [{ id, kind, title, url, image, date, mustSee, embedding }] }
 *   kind is news, short, or game. Games have no embedding.
 *   embedding is L2-normalized. Cosine similarity is a dot product.
 *   space "dense": embedding is a float array.
 *   space "sparse": embedding is [termIndex, weight, termIndex, weight, ...].
 *   date is YYYY-MM-DD. mustSee is separate from any homepage "featured" flag.
 *
 * Marker:
 *   <div data-reader-memory
 *        data-reader-catalog="/reader/catalog.json"
 *        data-reader-ui
 *        data-reader-read="article-id"
 *        data-reader-play="game-id"
 *        data-reader-drawers="site-drawer:open"
 *        data-reader-storage="zz.reader.v1"
 *        data-reader-reveal="4"
 *        data-reader-recommend="3"
 *        data-reader-gap="30"></div>
 *   data-reader-ui paints the strip. data-reader-read records that id.
 *   data-reader-play records a game. data-reader-drawers is an event whose
 *   detail.id is a catalog id or a game drawer id.
 *   data-reader-gap is the quiet period, in minutes, that still counts as one visit.
 *
 * localStorage record:
 *   { v, joinedAt, lastVisit, releasedAt, visitMissed, visitQueue,
 *     seen:{id:iso}, shown:{id:iso}, pending:[id], played:{id:iso},
 *     streak:{ current, best, lastDay } }
 *   seen  = opened (article, short, or drawer)
 *   shown = included in this reader's strip
 *   pending = new since they joined, not yet shown
 *   played = opened a game
 *   streak still counts a local Europe/Ljubljana day when the reader opens a
 *   piece or a game. The count stays in localStorage and is not shown.
 * A new visit (after the quiet period) counts pieces dated after the previous
 * visit, then reveals revealPerVisit of the unshown backlog plus every
 * mustSee item this browser has not been shown yet. The rest waits for a
 * later visit. Recommendations are the decay-weighted mean of the latest reads.
 *
 * Programmatic use:
 *   var memory = ReaderMemory.open(catalog, { storage: localStorage });
 *   memory.noteRead(id);
 *   memory.notePlay(id);
 *   var view = memory.beginVisit();
 *   // view.missed, view.queue, view.recommendations, view.shorts,
 *   // view.play, view.streak
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.ReaderMemory = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var DEFAULTS = {
    storageKey: "zz.reader.v1",
    sessionKey: "zz.reader.session",
    revealPerVisit: 4,
    recommendCount: 3,
    shortCount: 2,
    recentCount: 5,
    decay: 0.72,
    visitGapMs: 30 * 60 * 1000,
    minScore: 0.02,
    timeZone: "Europe/Ljubljana"
  };

  function day(value) {
    return String(value || "").slice(0, 10);
  }

  function isAfter(itemDay, visitIso) {
    var left = day(itemDay);
    var right = day(visitIso);
    return Boolean(left && right && left > right);
  }

  function localDay(date, timeZone) {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: timeZone || DEFAULTS.timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(date || new Date());
  }

  function shiftDay(isoDay, delta) {
    var parts = String(isoDay || "").split("-");
    var utc = Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]) + delta);
    return new Date(utc).toISOString().slice(0, 10);
  }

  function christmasSeason(isoDay) {
    return String(isoDay || "").slice(5, 7) === "12" && Number(String(isoDay).slice(8, 10)) <= 25;
  }

  function memoryStore(storage, key) {
    return {
      read: function () {
        try {
          var parsed = JSON.parse(storage.getItem(key) || "");
          if (!parsed || parsed.v !== 1) return null;
          return parsed;
        } catch (err) {
          return null;
        }
      },
      write: function (value) {
        storage.setItem(key, JSON.stringify(value));
      }
    };
  }

  function blank() {
    return {
      v: 1,
      joinedAt: "",
      lastVisit: "",
      releasedAt: 0,
      visitMissed: 0,
      visitQueue: [],
      seen: {},
      shown: {},
      pending: [],
      played: {},
      streak: { current: 0, best: 0, lastDay: "" }
    };
  }

  function dot(a, b) {
    var score = 0;
    var length = a.length < b.length ? a.length : b.length;
    for (var i = 0; i < length; i++) score += a[i] * b[i];
    return score;
  }

  function unit(vector) {
    var sum = 0;
    for (var i = 0; i < vector.length; i++) sum += vector[i] * vector[i];
    var scale = Math.sqrt(sum) || 1;
    var out = new Array(vector.length);
    for (var j = 0; j < vector.length; j++) out[j] = vector[j] / scale;
    return out;
  }

  function prune(map, limit) {
    var keys = Object.keys(map);
    if (keys.length <= limit) return map;
    keys.sort(function (a, b) {
      return map[a] < map[b] ? -1 : map[a] > map[b] ? 1 : 0;
    });
    keys.slice(0, keys.length - limit).forEach(function (key) {
      delete map[key];
    });
    return map;
  }

  function kindOf(item) {
    if (item && item.kind) return item.kind;
    var url = String((item && item.url) || "");
    if (url.indexOf("/kratki-filmi/") !== -1) return "short";
    if (url.indexOf("/igre/") !== -1) return "game";
    return "news";
  }

  function hashIndex(text, size) {
    var hash = 0;
    var value = String(text || "");
    for (var i = 0; i < value.length; i++) hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
    return size ? hash % size : 0;
  }

  function open(catalog, options) {
    var opts = options || {};
    var items = (catalog && catalog.items) || [];
    var sparse = Boolean(catalog && catalog.space === "sparse");
    var byId = {};
    var aliases = {};
    items.forEach(function (item) {
      if (!item || !item.id) return;
      byId[item.id] = item;
      if (item.drawer) aliases[item.drawer] = item.id;
      if (item.hash) aliases[item.hash] = item.id;
    });
    var store = memoryStore(opts.storage, opts.storageKey || DEFAULTS.storageKey);
    var session = memoryStore(opts.session, opts.sessionKey || DEFAULTS.sessionKey);
    var timeZone = opts.timeZone || DEFAULTS.timeZone;
    var now = opts.now || function () { return new Date().toISOString(); };
    var clock = opts.clock || function () { return Date.now(); };
    var todayFn = opts.today || function () { return localDay(new Date(clock()), timeZone); };
    var revealPerVisit = opts.revealPerVisit || DEFAULTS.revealPerVisit;
    var recommendCount = opts.recommendCount == null ? DEFAULTS.recommendCount : opts.recommendCount;
    var shortCount = opts.shortCount == null ? DEFAULTS.shortCount : opts.shortCount;
    var recentCount = opts.recentCount || DEFAULTS.recentCount;
    var decay = opts.decay == null ? DEFAULTS.decay : opts.decay;
    var visitGapMs = opts.visitGapMs == null ? DEFAULTS.visitGapMs : opts.visitGapMs;
    var minScore = opts.minScore == null ? DEFAULTS.minScore : opts.minScore;

    function load() {
      var state = store.read() || blank();
      state.seen = state.seen || {};
      state.shown = state.shown || {};
      state.played = state.played || {};
      state.pending = Array.isArray(state.pending) ? state.pending : [];
      state.visitQueue = Array.isArray(state.visitQueue) ? state.visitQueue : [];
      state.visitMissed = state.visitMissed || 0;
      state.streak = state.streak || { current: 0, best: 0, lastDay: "" };
      return state;
    }

    function save(state) {
      prune(state.seen, 400);
      prune(state.shown, 400);
      prune(state.played, 80);
      store.write(state);
    }

    function resolve(id) {
      if (!id) return "";
      if (byId[id]) return id;
      return aliases[id] || "";
    }

    function known(id) {
      return Boolean(resolve(id));
    }

    function touchStreak(state) {
      var today = todayFn();
      var streak = state.streak || { current: 0, best: 0, lastDay: "" };
      if (streak.lastDay === today) {
        state.streak = streak;
        return streak;
      }
      if (streak.lastDay && streak.lastDay === shiftDay(today, -1)) streak.current += 1;
      else streak.current = 1;
      streak.lastDay = today;
      if (streak.current > (streak.best || 0)) streak.best = streak.current;
      state.streak = streak;
      return streak;
    }

    function noteRead(id) {
      var key = resolve(id);
      if (!key) return false;
      var item = byId[key];
      if (kindOf(item) === "game") return notePlay(key);
      var state = load();
      var stamp = now();
      if (!state.seen[key]) state.seen[key] = stamp;
      if (!state.shown[key]) state.shown[key] = stamp;
      state.pending = state.pending.filter(function (pendingId) { return pendingId !== key; });
      touchStreak(state);
      save(state);
      return true;
    }

    function notePlay(id) {
      var key = resolve(id);
      if (!key || kindOf(byId[key]) !== "game") return false;
      var state = load();
      state.played[key] = now();
      touchStreak(state);
      save(state);
      return true;
    }

    function published(item) {
      var today = day(now());
      return !item.date || item.date <= today;
    }

    function isNews(item) {
      return kindOf(item) === "news";
    }

    function arrivedSince(state, visitIso) {
      return items.filter(function (item) {
        return isNews(item) && published(item) && isAfter(item.date, visitIso) && !state.seen[item.id];
      });
    }

    function fillPending(state, visitIso) {
      var have = {};
      state.pending.forEach(function (id) { have[id] = true; });
      var fresh = arrivedSince(state, visitIso).filter(function (item) {
        return !state.shown[item.id] && !have[item.id];
      });
      fresh.sort(function (a, b) {
        return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
      });
      state.pending = fresh.map(function (item) { return item.id; }).concat(
        state.pending.filter(function (id) {
          return byId[id] && isNews(byId[id]) && !state.seen[id] && !state.shown[id];
        })
      );
    }

    function pickQueue(state) {
      var must = items.filter(function (item) {
        return isNews(item) && published(item) && item.mustSee && !state.shown[item.id] && !state.seen[item.id];
      });
      must.sort(function (a, b) {
        return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
      });
      var mustSet = {};
      must.forEach(function (item) { mustSet[item.id] = true; });
      var room = [];
      var later = [];
      state.pending.forEach(function (id) {
        if (!byId[id] || !isNews(byId[id]) || state.seen[id] || state.shown[id] || mustSet[id]) return;
        if (room.length < revealPerVisit) room.push(id);
        else later.push(id);
      });
      state.pending = later;
      return must.map(function (item) { return item.id; }).concat(room);
    }

    function recentIds(state) {
      var recent = Object.keys(state.seen).filter(function (id) {
        return byId[id] && byId[id].embedding;
      });
      recent.sort(function (a, b) {
        return state.seen[a] < state.seen[b] ? 1 : state.seen[a] > state.seen[b] ? -1 : 0;
      });
      return recent.slice(0, recentCount);
    }

    function scoreItems(state, skip, kind) {
      var recent = recentIds(state);
      if (!recent.length) return [];
      var scored = [];
      if (sparse) {
        var acc = {};
        recent.forEach(function (id, index) {
          var weight = Math.pow(decay, index);
          var embedding = byId[id].embedding;
          for (var i = 0; i < embedding.length; i += 2) {
            var term = embedding[i];
            acc[term] = (acc[term] || 0) + weight * embedding[i + 1];
          }
        });
        var sum = 0;
        for (var term in acc) sum += acc[term] * acc[term];
        var scale = Math.sqrt(sum) || 1;
        for (var key in acc) acc[key] /= scale;
        items.forEach(function (item) {
          if (kindOf(item) !== kind || !published(item) || !item.embedding || state.seen[item.id] || skip[item.id]) return;
          var score = 0;
          var embedding = item.embedding;
          for (var i = 0; i < embedding.length; i += 2) {
            var weight = acc[embedding[i]];
            if (weight) score += weight * embedding[i + 1];
          }
          if (score >= minScore) scored.push({ item: item, score: score });
        });
      } else {
        var dim = byId[recent[0]].embedding.length;
        var dense = [];
        for (var d = 0; d < dim; d++) dense[d] = 0;
        recent.forEach(function (id, index) {
          var weight = Math.pow(decay, index);
          var embedding = byId[id].embedding;
          for (var i = 0; i < dim; i++) dense[i] += weight * (embedding[i] || 0);
        });
        dense = unit(dense);
        items.forEach(function (item) {
          if (kindOf(item) !== kind || !published(item) || !item.embedding || state.seen[item.id] || skip[item.id]) return;
          var score = dot(dense, item.embedding);
          if (score >= minScore) scored.push({ item: item, score: score });
        });
      }
      scored.sort(function (a, b) { return b.score - a.score; });
      return scored;
    }

    function recommend(state, queueIds) {
      var skip = {};
      queueIds.forEach(function (id) { skip[id] = true; });
      return scoreItems(state, skip, "news").slice(0, recommendCount);
    }

    function recommendShorts(state, skipIds) {
      var skip = {};
      (skipIds || []).forEach(function (id) { skip[id] = true; });
      var scored = scoreItems(state, skip, "short").slice(0, shortCount);
      if (scored.length) return scored;
      var fallback = items.filter(function (item) {
        return kindOf(item) === "short" && published(item) && !state.seen[item.id] && !skip[item.id];
      });
      fallback.sort(function (a, b) {
        return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
      });
      return fallback.slice(0, shortCount).map(function (item) {
        return { item: item, score: 0 };
      });
    }

    function playedToday(state) {
      var today = todayFn();
      return Object.keys(state.played).some(function (id) {
        return localDay(new Date(state.played[id]), timeZone) === today;
      });
    }

    function watchedShortToday(state) {
      return Boolean(lastWatchedShortToday(state));
    }

    function lastWatchedShortToday(state) {
      var today = todayFn();
      var latest = null;
      var latestStamp = "";
      Object.keys(state.seen).forEach(function (id) {
        var item = byId[id];
        if (!item || kindOf(item) !== "short") return;
        var stamp = state.seen[id];
        if (localDay(new Date(stamp), timeZone) !== today) return;
        if (!latestStamp || stamp > latestStamp) {
          latestStamp = stamp;
          latest = item;
        }
      });
      return latest;
    }

    function lastWatchedShortBeforeToday(state) {
      var today = todayFn();
      var latest = null;
      var latestStamp = "";
      Object.keys(state.seen).forEach(function (id) {
        var item = byId[id];
        if (!item || kindOf(item) !== "short") return;
        var stamp = state.seen[id];
        if (localDay(new Date(stamp), timeZone) === today) return;
        if (!latestStamp || stamp > latestStamp) {
          latestStamp = stamp;
          latest = item;
        }
      });
      return latest;
    }

    function pickPlay(state) {
      if (playedToday(state)) return null;
      var today = todayFn();
      var season = christmasSeason(today);
      var games = items.filter(function (item) {
        if (kindOf(item) !== "game") return false;
        if (item.season === "christmas" && !season) return false;
        return true;
      });
      var daily = games.filter(function (item) { return item.daily; });
      var pool = daily.length ? daily : games;
      if (!pool.length) return null;
      return pool[hashIndex(today + "|play", pool.length)];
    }

    function streakView(state) {
      var today = todayFn();
      var streak = state.streak || { current: 0, best: 0, lastDay: "" };
      var alive = streak.lastDay === today || streak.lastDay === shiftDay(today, -1);
      return {
        current: alive ? streak.current || 0 : 0,
        best: streak.best || 0,
        lastDay: streak.lastDay || "",
        today: streak.lastDay === today,
        alive: alive
      };
    }

    function pack(state, missed, queueIds) {
      var queue = [];
      queueIds.forEach(function (id) {
        var item = byId[id];
        if (item && !state.seen[item.id]) queue.push(item);
      });
      var news = recommend(state, queueIds);
      var skipShorts = news.map(function (row) { return row.item.id; });
      return {
        missed: missed,
        queue: queue,
        recommendations: news,
        shorts: recommendShorts(state, skipShorts),
        play: pickPlay(state),
        streak: streakView(state),
        watchedShortToday: watchedShortToday(state),
        lastWatchedShortToday: lastWatchedShortToday(state),
        lastWatchedShortBeforeToday: lastWatchedShortBeforeToday(state),
        playedToday: playedToday(state)
      };
    }

    function beginVisit() {
      var state = load();
      var snap = session.read();
      if (snap && snap.visit) return pack(state, snap.missed || 0, snap.queueIds || []);

      var stamp = clock();
      if (!state.joinedAt) {
        var joined = now();
        state.joinedAt = joined;
        state.lastVisit = joined;
        state.releasedAt = stamp;
        var firstQueue = pickQueue(state);
        firstQueue.forEach(function (id) { state.shown[id] = joined; });
        state.visitMissed = 0;
        state.visitQueue = firstQueue;
        save(state);
        session.write({ v: 1, visit: true, missed: 0, queueIds: firstQueue });
        return pack(state, 0, firstQueue);
      }

      if (state.releasedAt && stamp - state.releasedAt < visitGapMs) {
        var sameQueue = state.visitQueue || [];
        var sameMissed = state.visitMissed || 0;
        session.write({ v: 1, visit: true, missed: sameMissed, queueIds: sameQueue });
        return pack(state, sameMissed, sameQueue);
      }

      var previous = state.lastVisit || state.joinedAt;
      var missed = arrivedSince(state, previous).length;
      fillPending(state, previous);
      var queueIds = pickQueue(state);
      var seenAt = now();
      queueIds.forEach(function (id) { state.shown[id] = seenAt; });
      state.lastVisit = seenAt;
      state.releasedAt = stamp;
      state.visitMissed = missed;
      state.visitQueue = queueIds;
      save(state);
      session.write({ v: 1, visit: true, missed: missed, queueIds: queueIds });
      return pack(state, missed, queueIds);
    }

    return {
      noteRead: noteRead,
      notePlay: notePlay,
      beginVisit: beginVisit,
      known: known
    };
  }

  function countLabel(count) {
    var mod100 = count % 100;
    var mod10 = count % 10;
    if (mod10 === 1 && mod100 !== 11) return count + " novica";
    if (mod10 === 2 && mod100 !== 12) return count + " novici";
    if ((mod10 === 3 || mod10 === 4) && mod100 !== 13 && mod100 !== 14) return count + " novice";
    return count + " novic";
  }

  var PLAY_ACCUSATIVE = {
    "Križanka": "Križanko",
    "Juha črk": "Juho črk",
    "Beseda dneva": "Besedo dneva",
    "Štorkljina dostava": "Štorkljino dostavo",
    "Božična zračna pošta": "Božično zračno pošto"
  };

  function playInviteParts(title) {
    var name = String(title || "");
    var inflected = PLAY_ACCUSATIVE[name] || name;
    if (name === "Juha črk") {
      return {
        prefix: "Si danes že preizkusil(a) kakšno igro? Pokusi ",
        link: inflected,
        suffix: "!"
      };
    }
    return {
      prefix: "Si danes že preizkusil(a) kakšno igro? Igraj ",
      link: inflected,
      suffix: /!$/.test(name) ? "" : "!"
    };
  }

  function playInvite(title) {
    var parts = playInviteParts(title);
    return parts.prefix + parts.link + parts.suffix;
  }

  function playInviteLeadParts(title) {
    var parts = playInviteParts(title);
    return [
      { text: parts.prefix },
      { text: parts.link, italic: true },
      { text: parts.suffix }
    ];
  }

  function similarShortLead(watched, recommended) {
    var xxx = watched && watched.title ? watched.title : "";
    var yyy = recommended && recommended.title ? recommended.title : "";
    return "Gledal(a) si " + xxx + ". Morda te zanima tudi " + yyy + ".";
  }

  function similarShortLeadParts(watched, recommended) {
    var xxx = watched && watched.title ? watched.title : "";
    var yyy = recommended && recommended.title ? recommended.title : "";
    return [
      { text: "Gledal(a) si " },
      { text: xxx, italic: true },
      { text: ". Morda te zanima tudi " },
      { text: yyy, italic: true },
      { text: "." }
    ];
  }

  function card(item) {
    var link = document.createElement("a");
    var kind = kindOf(item);
    link.className = "reader-memory__card" + (kind && kind !== "news" ? " reader-memory__card--" + kind : "");
    link.href = item.url;
    if (item.id) link.setAttribute("data-drawer", item.drawer || item.id);
    if (item.image) {
      var img = document.createElement("img");
      img.src = item.image;
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      link.appendChild(img);
    }
    var title = document.createElement("span");
    title.className = "reader-memory__title";
    title.textContent = item.title || "";
    link.appendChild(title);
    if (item.mustSee) {
      var flag = document.createElement("span");
      flag.className = "reader-memory__flag";
      flag.textContent = "Za vse";
      link.appendChild(flag);
    }
    return link;
  }

  function unwrap(row) {
    return row && (row.item || row);
  }

  function mixStrip(view) {
    var articles = (view.recommendations || []).map(unwrap).filter(Boolean);
    var shorts = (view.shorts || []).map(unwrap).filter(Boolean);
    var games = view.play ? [view.play] : [];
    var pools = [articles, shorts, games];
    var mixed = [];
    var cap = 6;
    var step = 0;
    while (mixed.length < cap && step < 24) {
      var pool = pools[step % pools.length];
      if (pool.length) mixed.push(pool.shift());
      step += 1;
      if (!articles.length && !shorts.length && !games.length) break;
    }
    return mixed;
  }

  function offer(view) {
    if (view.play) {
      return {
        href: view.play.url,
        title: view.play.title,
        label: playInvite(view.play.title),
        leadParts: playInviteLeadParts(view.play.title),
        drawer: view.play.drawer || view.play.id || "",
        kind: "play"
      };
    }
    var short = view.shorts && view.shorts[0] && (view.shorts[0].item || view.shorts[0]);
    if (short) {
      var watched = view.watchedShortToday
        ? view.lastWatchedShortToday
        : view.lastWatchedShortBeforeToday;
      return {
        href: short.url,
        title: short.title,
        label: watched && watched.title
          ? similarShortLead(watched, short)
          : "Morda te zanima ta kratek posnetek.",
        leadParts: watched && watched.title
          ? similarShortLeadParts(watched, short)
          : null,
        drawer: short.id,
        kind: "short"
      };
    }
    return null;
  }

  function render(host, view) {
    var cardsHost = host.querySelector("[data-reader-cards]") || host.querySelector(".reader-memory__row");
    if (cardsHost) cardsHost.replaceChildren();
    var mixed = mixStrip(view);
    if (!mixed.length) {
      host.hidden = true;
    } else {
      host.hidden = false;
      mixed.forEach(function (item) {
        if (cardsHost) cardsHost.appendChild(card(item));
      });
    }
    if (window.zzHomeNote) {
      window.zzHomeNote.pick = offer(view);
      window.zzHomeNote.streak = null;
      window.zzHomeNote.streakPick = null;
    }
    if (window.zzPaintHomeNote) window.zzPaintHomeNote();
  }

  function numberAttr(node, name) {
    var raw = node.getAttribute(name);
    if (!raw) return null;
    var value = Number(raw);
    return isFinite(value) ? value : null;
  }

  function mount() {
    var nodes = document.querySelectorAll("[data-reader-memory]");
    if (!nodes.length) return Promise.resolve(null);
    var catalogUrl = "/reader/catalog.json";
    var storageKey = DEFAULTS.storageKey;
    var revealPerVisit = null;
    var recommendCount = null;
    var gapMin = null;
    var drawerEvent = "";
    nodes.forEach(function (node) {
      catalogUrl = node.getAttribute("data-reader-catalog") || catalogUrl;
      storageKey = node.getAttribute("data-reader-storage") || storageKey;
      var reveal = numberAttr(node, "data-reader-reveal");
      if (reveal != null) revealPerVisit = reveal;
      var recommend = numberAttr(node, "data-reader-recommend");
      if (recommend != null) recommendCount = recommend;
      var gap = numberAttr(node, "data-reader-gap");
      if (gap != null) gapMin = gap;
      drawerEvent = node.getAttribute("data-reader-drawers") || drawerEvent;
    });

    return fetch(catalogUrl)
      .then(function (response) {
        if (!response.ok) throw new Error("catalog " + response.status);
        return response.json();
      })
      .then(function (catalog) {
        var memory = open(catalog, {
          storage: window.localStorage,
          session: window.sessionStorage,
          storageKey: storageKey,
          revealPerVisit: revealPerVisit || undefined,
          recommendCount: recommendCount == null ? undefined : recommendCount,
          visitGapMs: gapMin == null ? undefined : gapMin * 60 * 1000
        });
        nodes.forEach(function (node) {
          var playId = node.getAttribute("data-reader-play");
          if (playId) memory.notePlay(playId);
          var id = node.getAttribute("data-reader-read");
          if (id) memory.noteRead(id);
        });
        var ui = null;
        nodes.forEach(function (node) {
          if (node.hasAttribute("data-reader-ui")) ui = node;
        });
        function paint() {
          if (ui) render(ui, memory.beginVisit());
        }
        if (drawerEvent) {
          document.addEventListener(drawerEvent, function (event) {
            var id = event.detail && event.detail.id;
            if (!id || !memory.known(id)) return;
            if (memory.noteRead(id) || memory.notePlay(id)) paint();
          });
        }
        paint();
        return memory;
      })
      .catch(function () {
        return null;
      });
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
    else mount();
  }

  return { open: open, mount: mount, countLabel: countLabel, playInvite: playInvite, localDay: localDay };
});
