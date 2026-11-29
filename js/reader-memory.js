/**
 * Reader memory. One protocol for any page that ships the same catalog.
 *
 * Catalog JSON (version 1):
 *   { version, model, generated,
 *     items: [{ id, title, url, image, date, mustSee, embedding }] }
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
 *        data-reader-drawers="site-drawer:open"
 *        data-reader-storage="zz.reader.v1"
 *        data-reader-reveal="4"
 *        data-reader-recommend="3"
 *        data-reader-gap="30"></div>
 *   data-reader-ui paints the strip. data-reader-read records that id.
 *   data-reader-drawers is an event whose detail.id is a catalog id.
 *   data-reader-gap is the quiet period, in minutes, that still counts as one visit.
 *
 * localStorage record:
 *   { v, joinedAt, lastVisit, releasedAt, visitMissed, visitQueue,
 *     seen:{id:iso}, shown:{id:iso}, pending:[id] }
 *   seen  = opened (article page or drawer)
 *   shown = included in this reader's strip
 *   pending = new since they joined, not yet shown
 * A new visit (after the quiet period) counts pieces dated after the previous
 * visit, then reveals revealPerVisit of the unshown backlog plus every
 * mustSee item this browser has not been shown yet. The rest waits for a
 * later visit. Recommendations are the decay-weighted mean of the latest reads.
 *
 * Programmatic use:
 *   var memory = ReaderMemory.open(catalog, { storage: localStorage });
 *   memory.noteRead(id);
 *   var view = memory.beginVisit();
 *   // view.missed, view.queue, view.recommendations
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
    recentCount: 5,
    decay: 0.72,
    visitGapMs: 30 * 60 * 1000,
    minScore: 0.02
  };

  function day(value) {
    return String(value || "").slice(0, 10);
  }

  function isAfter(itemDay, visitIso) {
    var left = day(itemDay);
    var right = day(visitIso);
    return Boolean(left && right && left > right);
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
      pending: []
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

  function open(catalog, options) {
    var opts = options || {};
    var items = (catalog && catalog.items) || [];
    var sparse = Boolean(catalog && catalog.space === "sparse");
    var byId = {};
    items.forEach(function (item) {
      if (item && item.id) byId[item.id] = item;
    });
    var store = memoryStore(opts.storage, opts.storageKey || DEFAULTS.storageKey);
    var session = memoryStore(opts.session, opts.sessionKey || DEFAULTS.sessionKey);
    var now = opts.now || function () { return new Date().toISOString(); };
    var clock = opts.clock || function () { return Date.now(); };
    var revealPerVisit = opts.revealPerVisit || DEFAULTS.revealPerVisit;
    var recommendCount = opts.recommendCount == null ? DEFAULTS.recommendCount : opts.recommendCount;
    var recentCount = opts.recentCount || DEFAULTS.recentCount;
    var decay = opts.decay == null ? DEFAULTS.decay : opts.decay;
    var visitGapMs = opts.visitGapMs == null ? DEFAULTS.visitGapMs : opts.visitGapMs;
    var minScore = opts.minScore == null ? DEFAULTS.minScore : opts.minScore;

    function load() {
      var state = store.read() || blank();
      state.seen = state.seen || {};
      state.shown = state.shown || {};
      state.pending = Array.isArray(state.pending) ? state.pending : [];
      state.visitQueue = Array.isArray(state.visitQueue) ? state.visitQueue : [];
      state.visitMissed = state.visitMissed || 0;
      return state;
    }

    function save(state) {
      prune(state.seen, 400);
      prune(state.shown, 400);
      store.write(state);
    }

    function known(id) {
      return Boolean(byId[id]);
    }

    function noteRead(id) {
      if (!known(id)) return false;
      var state = load();
      var stamp = now();
      if (!state.seen[id]) state.seen[id] = stamp;
      if (!state.shown[id]) state.shown[id] = stamp;
      state.pending = state.pending.filter(function (pendingId) { return pendingId !== id; });
      save(state);
      return true;
    }

    function published(item) {
      var today = day(now());
      return !item.date || item.date <= today;
    }

    function arrivedSince(state, visitIso) {
      return items.filter(function (item) {
        return published(item) && isAfter(item.date, visitIso) && !state.seen[item.id];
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
        state.pending.filter(function (id) { return known(id) && !state.seen[id] && !state.shown[id]; })
      );
    }

    function pickQueue(state) {
      var must = items.filter(function (item) {
        return published(item) && item.mustSee && !state.shown[item.id] && !state.seen[item.id];
      });
      must.sort(function (a, b) {
        return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
      });
      var mustSet = {};
      must.forEach(function (item) { mustSet[item.id] = true; });
      var room = [];
      var later = [];
      state.pending.forEach(function (id) {
        if (!known(id) || state.seen[id] || state.shown[id] || mustSet[id]) return;
        if (room.length < revealPerVisit) room.push(id);
        else later.push(id);
      });
      state.pending = later;
      return must.map(function (item) { return item.id; }).concat(room);
    }

    function recommend(state, queueIds) {
      var skip = {};
      queueIds.forEach(function (id) { skip[id] = true; });
      var recent = Object.keys(state.seen).filter(function (id) {
        return byId[id] && byId[id].embedding;
      });
      recent.sort(function (a, b) {
        return state.seen[a] < state.seen[b] ? 1 : state.seen[a] > state.seen[b] ? -1 : 0;
      });
      recent = recent.slice(0, recentCount);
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
          if (!published(item) || !item.embedding || state.seen[item.id] || skip[item.id]) return;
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
          if (!published(item) || !item.embedding || state.seen[item.id] || skip[item.id]) return;
          var score = dot(dense, item.embedding);
          if (score >= minScore) scored.push({ item: item, score: score });
        });
      }
      scored.sort(function (a, b) { return b.score - a.score; });
      return scored.slice(0, recommendCount);
    }

    function pack(state, missed, queueIds) {
      var queue = [];
      queueIds.forEach(function (id) {
        var item = byId[id];
        if (item && !state.seen[item.id]) queue.push(item);
      });
      return {
        missed: missed,
        queue: queue,
        recommendations: recommend(state, queueIds)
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

  function card(item) {
    var link = document.createElement("a");
    link.className = "reader-memory__card";
    link.href = item.url;
    if (item.id) link.setAttribute("data-drawer", item.id);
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

  function row(label, items) {
    var block = document.createElement("div");
    var heading = document.createElement("p");
    heading.className = "reader-memory__label";
    heading.textContent = label;
    var scroller = document.createElement("div");
    scroller.className = "reader-memory__row";
    items.forEach(function (item) {
      scroller.appendChild(card(item.item || item));
    });
    block.appendChild(heading);
    block.appendChild(scroller);
    return block;
  }

  function render(host, view) {
    host.replaceChildren();
    var missed = view.missed || 0;
    var queue = view.queue || [];
    var recs = view.recommendations || [];
    if (!missed && !queue.length && !recs.length) {
      host.hidden = true;
      return;
    }
    host.hidden = false;
    if (missed > 0) {
      var line = document.createElement("p");
      line.className = "reader-memory__missed";
      line.textContent = "Od zadnjega obiska te čaka " + countLabel(missed) + ".";
      host.appendChild(line);
    }
    if (queue.length) host.appendChild(row("Novo zate", queue));
    if (recs.length) host.appendChild(row("Podobno prebranemu", recs));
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
            if (id && memory.noteRead(id)) paint();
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

  return { open: open, mount: mount, countLabel: countLabel };
});
