/* Content-section, search, and filter events for the existing collector.
   It accepts only type "pageview" or "click", stores the click label
   (80 characters), and drops unknown fields. Section is therefore sent
   as its own field and also prefixed onto label. Search and filter use
   the same click shape, with query / filter / value alongside. */
(function () {
  "use strict";

  var STORAGE = "flock_site_session";
  var IDLE = 30 * 60 * 1000;
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var RELATED = { story: "ista-zgodba", similar: "priporoceni", mentions: "povezana", cross: "druga-vsebina" };
  var BAND = {
    "home-aktualno": "izpostavljeno",
    "home-missed": "missed",
    "home-missed-title": "missed",
    "home-priporocila-band": "priporocila",
    "home-priporocila": "priporocila",
    "home-novice": "novice",
    "home-filmi": "filmi",
    "home-kratki-strip": "kratki",
    "home-kratki-pause": "kratki",
    "home-podkasti-strip": "podkasti",
    "home-pogovori": "pogovori",
    "home-pricevanja-strip": "pricevanja",
    "home-dogodki": "dogodki",
    "home-knjige": "knjige",
    "home-igre": "igre",
    "home-miniloop": "izdelki",
    "home-recepti": "recepti",
    "home-recepti-title": "recepti"
  };
  var CONTENT = [
    "a[href][data-drawer]",
    ".home-card a[href]",
    "a.home-poster[href]",
    "a.home-media__item[href]",
    "a.home-people__item[href]",
    ".home-rank a[href]",
    ".home-news__list a[href]",
    ".news-section-list a[href]",
    ".section-listing__grid a[href]",
    ".section-listing__mosaic a[href]",
    ".news-section-hero a[href]",
    ".related-news a[href]",
    "a.home-play__item[href]",
    "a.home-books__item[href]",
    "a.ml-card[href]",
    "[data-catalog] a[href]"
  ].join(", ");

  var host = document.querySelector("script[data-tracker][data-endpoint]");
  var endpoint = host ? host.getAttribute("data-endpoint") || "" : "";
  var writeKey = host ? host.getAttribute("data-key") || "" : "";
  var pendingOpen = null;
  var origFetch = window.fetch;

  function allowed() {
    return !!(window.zzConsent && window.zzConsent.measure);
  }

  function clip(text) {
    return String(text || "").slice(0, 80);
  }

  function unpack(raw) {
    var text = String(raw || "");
    var dot = text.lastIndexOf(".");
    if (dot <= 0) return UUID.test(text) ? { id: text, seen: Date.now() } : null;
    var id = text.slice(0, dot);
    var seen = parseInt(text.slice(dot + 1), 10);
    if (!UUID.test(id) || !seen) return null;
    return { id: id, seen: seen };
  }

  function readCookie() {
    var parts = ("; " + document.cookie).split("; " + STORAGE + "=");
    if (parts.length < 2) return "";
    return decodeURIComponent(parts.pop().split(";").shift() || "");
  }

  function sessionId() {
    var candidates = [];
    try { candidates.push(localStorage.getItem(STORAGE) || ""); } catch (err) {}
    candidates.push(readCookie());
    try { candidates.push(sessionStorage.getItem(STORAGE) || ""); } catch (err) {}
    var now = Date.now();
    var best = null;
    var i;
    for (i = 0; i < candidates.length; i++) {
      var parsed = unpack(candidates[i]);
      if (!parsed || now - parsed.seen > IDLE) continue;
      if (!best || parsed.seen > best.seen) best = parsed;
    }
    return best ? best.id : "";
  }

  function device() {
    var width = window.innerWidth || 0;
    if (width <= 0) return "unknown";
    if (width < 768) return "mobile";
    if (width < 1024) return "tablet";
    return "desktop";
  }

  function language() {
    var primary = String(navigator.language || "").split("-")[0].toLowerCase();
    return /^[a-z]{2,8}$/.test(primary) ? primary : "";
  }

  function pathOf(raw) {
    var text = String(raw || "").trim();
    if (!text || /^(javascript:|mailto:|tel:)/i.test(text)) return "";
    try {
      var url = new URL(text, location.origin);
      var path = url.pathname || "/";
      if (url.origin === location.origin) return path;
      return url.origin.toLowerCase() + path;
    } catch (err) {
      return "";
    }
  }

  function pageSection() {
    var path = location.pathname || "/";
    if (path.indexOf("/novice/slovenija/") === 0) return "novice-slovenija";
    if (path.indexOf("/novice/svet/") === 0) return "novice-svet";
    if (path.indexOf("/novice/") === 0) return "novice";
    if (path.indexOf("/rubrike/kratki-filmi/") === 0) return "kratki";
    if (path.indexOf("/rubrike/pogovor-ob-filmu/") === 0) return "filmi";
    if (path.indexOf("/rubrike/podkasti/") === 0) return "podkasti";
    if (path.indexOf("/rubrike/pogovori-za-zivljenje/") === 0) return "pogovori";
    if (path.indexOf("/rubrike/pricevanja-za-zivljenje/") === 0) return "pricevanja";
    if (path.indexOf("/rubrike/dogodki/") === 0) return "dogodki";
    if (path.indexOf("/knjige/") === 0) return "knjige";
    if (path.indexOf("/izdelki/") === 0) return "izdelki";
    if (path.indexOf("/druge-vsebine/") === 0) return "druge-vsebine";
    if (path.indexOf("/igre/") === 0) return "igre";
    if (path.indexOf("/zemljevid/") === 0) return "zemljevid";
    return "";
  }

  function relatedSection(el) {
    var panel = el.closest("[data-related-panel], [id^='related-panel-']");
    if (!panel) return "";
    var key = panel.getAttribute("data-related-panel") || "";
    var id = panel.id || "";
    if (!key) {
      if (id.indexOf("related-panel-similar") === 0) key = "similar";
      else if (id.indexOf("related-panel-mentions") === 0) key = "mentions";
      else if (id.indexOf("related-panel-cross") === 0) key = "cross";
    }
    return RELATED[key] || "";
  }

  function tabPanelSection(el) {
    var panel = el.closest("[role='tabpanel'][data-tab]");
    if (!panel || panel.closest("[data-film-deck], .ml-filters, .ml-filters-panel")) return "";
    return panel.getAttribute("data-tab") || "";
  }

  function rankSection(el) {
    var col = el.closest(".home-rank__col");
    if (!col) return "";
    if (col.querySelector("#home-popular")) return "najbolj-obiskano";
    var heading = col.querySelector("h3");
    var text = heading ? heading.textContent.replace(/\s+/g, " ").trim().toLowerCase() : "";
    if (text.indexOf("zadnje") === 0) return "zadnje";
    if (text.indexOf("najbolj") === 0) return "najbolj-obiskano";
    return "";
  }

  function stripSection(el) {
    var strip = el.closest(".home-news__strip");
    if (!strip) return "";
    var link = strip.querySelector(".home-news__label a");
    var href = link ? link.getAttribute("href") || "" : "";
    if (href.indexOf("/novice/slovenija/") !== -1) return "novice-slovenija";
    if (href.indexOf("/novice/svet/") !== -1) return "novice-svet";
    return "novice";
  }

  function bandSection(el) {
    var band = el.closest("section[aria-labelledby], section[id]");
    if (!band) return "";
    var key = band.getAttribute("aria-labelledby") || "";
    if (BAND[key]) return BAND[key];
    if (BAND[band.id]) return BAND[band.id];
    return "";
  }

  function sectionOf(el) {
    if (!el || !el.closest) return "";
    if (el.closest("#home-missed")) return "missed";
    return relatedSection(el) || tabPanelSection(el) || rankSection(el) || stripSection(el) || bandSection(el) || pageSection();
  }

  function ignored(el) {
    return !!el.closest("#zz-consent, footer, #menu, .top-link, .home-band__header, .section-listing__header, .home-news__label, .article-share, .legal-map-controls, .ml-search, .ml-filters, .home-poster--cta");
  }

  function contentHref(link) {
    if (link.hasAttribute("data-drawer")) return true;
    if (link.matches("a.ml-card, a.home-books__item, a.home-poster")) return true;
    var href = link.getAttribute("href") || "";
    if (!href || href.charAt(0) === "#" || /^(mailto:|tel:|javascript:)/i.test(href)) return false;
    var path = pathOf(href);
    if (!path || path.indexOf("http") === 0) return false;
    return /^\/(novice|rubrike|knjige|izdelki|druge-vsebine|igre|zemljevid)\//.test(path);
  }

  function openerLabel(link) {
    var text = (link.getAttribute("aria-label") || link.textContent || "").replace(/\s+/g, " ").trim();
    if (text) return text;
    var card = link.closest("article, .home-card, .home-poster, .home-media__item, .home-people__item, li");
    var heading = card && card.querySelector("h2, h3, .home-poster__title, .home-media__caption, .home-people__title");
    return heading ? heading.textContent.replace(/\s+/g, " ").trim() : "";
  }

  function contentOpener(node) {
    if (!node || !node.closest) return null;
    var link = node.closest(CONTENT);
    if (!link || ignored(link) || !contentHref(link)) return null;
    return link;
  }

  function requestUrl(input) {
    if (typeof input === "string") return input;
    if (input && input.url) return String(input.url);
    return "";
  }

  function enrich(input, init) {
    if (!pendingOpen || !allowed()) return null;
    if (requestUrl(input).indexOf("/v1/collect") === -1) return null;
    var method = init && init.method ? String(init.method).toUpperCase() : "GET";
    if (method !== "POST" || !init || typeof init.body !== "string") return null;
    var body = JSON.parse(init.body);
    if (!body || body.type !== "click" || body.section || body.kind) return null;
    if (Date.now() - pendingOpen.at > 1000) return null;
    if (pathOf(body.target_path || "") !== pendingOpen.path) return null;
    var prefix = pendingOpen.section + " · ";
    var label = String(body.label || "").replace(/\s+/g, " ").trim();
    if (!label) label = pendingOpen.label || "";
    body.section = pendingOpen.section;
    body.kind = "open";
    if (label.indexOf(prefix) !== 0) body.label = clip(prefix + label);
    pendingOpen = null;
    var copy = {};
    var key;
    for (key in init) copy[key] = init[key];
    copy.body = JSON.stringify(body);
    return { input: input, init: copy };
  }

  if (typeof origFetch === "function" && !origFetch.__zzSection) {
    var patched = function (input, init) {
      try {
        var next = enrich(input, init);
        if (next) return origFetch.call(this, next.input, next.init);
      } catch (err) {}
      return origFetch.call(this, input, init);
    };
    patched.__zzSection = true;
    window.fetch = patched;
  }

  function send(extra, attempt) {
    if (!allowed() || !endpoint || !writeKey) return;
    var sid = sessionId();
    if (!sid) {
      if (!attempt) window.setTimeout(function () { send(extra, 1); }, 300);
      return;
    }
    var body = {
      session_id: sid,
      path: location.pathname || "/",
      referrer: document.referrer || "",
      language: language(),
      device: device()
    };
    var name;
    for (name in extra) {
      if (extra[name] === undefined || extra[name] === null) continue;
      body[name] = extra[name];
    }
    window.fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Write-Key": writeKey },
      body: JSON.stringify(body),
      keepalive: true,
      credentials: "omit",
      mode: "cors"
    }).catch(function () {});
  }

  function countLinks(root) {
    if (!root) return null;
    var links = root.querySelectorAll("a[href]");
    var n = 0;
    var i;
    for (i = 0; i < links.length; i++) {
      if (links[i].closest("[hidden], .ml-empty")) continue;
      n += 1;
    }
    return n;
  }

  function visibleChildren(grid) {
    if (!grid) return null;
    var n = 0;
    var i;
    for (i = 0; i < grid.children.length; i++) {
      var el = grid.children[i];
      if (el.hasAttribute && el.hasAttribute("hidden")) continue;
      if (el.classList && el.classList.contains("ml-empty")) continue;
      n += 1;
    }
    return n;
  }

  function resultCount(node) {
    if (!node || !node.closest) return null;
    if (node.matches && node.matches("[data-related-panel], [data-entity-panel], [role='tabpanel'][data-tab]")) {
      return countLinks(node);
    }
    if (node.id === "legal-map-search" || node.closest(".legal-map-search")) {
      var list = document.getElementById("legal-map-search-results");
      return list ? list.children.length : null;
    }
    var films = node.closest("[data-film-browse]");
    if (films) return visibleChildren(films.querySelector("[data-film-shuffle]"));
    var books = node.closest("[data-book-browse]");
    if (books) return countLinks(books.querySelector("[data-book-grid]"));
    var shop = node.closest("[data-ml-browse]");
    if (shop) return countLinks(shop.querySelector("[data-ml-grid]"));
    return null;
  }

  function slug(text) {
    return String(text || "")
      .trim()
      .toLowerCase()
      .replace(/[čć]/g, "c")
      .replace(/š/g, "s")
      .replace(/ž/g, "z")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40);
  }

  function sensitive(el) {
    if (!el || !el.getAttribute) return true;
    var type = (el.getAttribute("type") || "").toLowerCase();
    if (type === "password" || type === "email" || type === "hidden") return true;
    var name = ((el.getAttribute("name") || "") + " " + (el.id || "")).toLowerCase();
    return /pass|token|secret|email|geslo|dohodek/.test(name);
  }

  function controlSection(input) {
    if (input.closest("[data-film-browse]")) return "filmi";
    if (input.closest("[data-book-browse]")) return "knjige";
    if (input.closest("[data-ml-browse]")) return "izdelki";
    if (input.closest("#legal-map-app")) return "zemljevid";
    return pageSection() || "filter";
  }

  function filterId(input) {
    if (input.matches("[data-book-sort], [data-ml-sort]")) return "razvrsti";
    if ((input.getAttribute("name") || "") === "legal-map-layer") return "prikaz";
    var field = input.closest("fieldset");
    var legend = field && field.querySelector("legend");
    if (legend && legend.textContent.trim()) return slug(legend.textContent);
    return slug(input.getAttribute("data-browse-filter") || input.getAttribute("data-ml-filter") || "filter");
  }

  function searchField(node) {
    if (!node || !node.matches || !node.matches("input[type='search']")) return null;
    if (sensitive(node)) return null;
    if (node.matches("[data-film-q], [data-book-q], [data-ml-q], #legal-map-search")) return node;
    return null;
  }

  function searchSection(input) {
    if (input.hasAttribute("data-film-q")) return "filmi";
    if (input.hasAttribute("data-book-q")) return "knjige";
    if (input.hasAttribute("data-ml-q")) return "izdelki";
    if (input.id === "legal-map-search") return "zemljevid";
    return pageSection() || "iskanje";
  }

  function flushSearch(input) {
    if (!allowed() || !searchField(input)) return;
    var query = String(input.value || "");
    if (query.length > 200) query = query.slice(0, 200);
    if (input.__zzQuery === query) return;
    input.__zzQuery = query;
    var section = searchSection(input);
    var results = resultCount(input);
    send({
      type: "click",
      tag: "input",
      label: clip("search " + section + " · " + query),
      target_path: "",
      section: section,
      kind: "search",
      query: query,
      results: results
    });
  }

  function sendFilter(info) {
    if (!info || !info.filter || !info.value) return;
    var results = typeof info.results === "number" ? info.results : resultCount(info.node);
    var mark = info.active === false ? "-" : "";
    var extra = {
      type: "click",
      tag: info.tag || "input",
      label: clip("filter " + info.section + " " + info.filter + " · " + mark + info.value),
      target_path: "",
      section: info.section,
      kind: "filter",
      filter: info.filter,
      value: String(info.value)
    };
    if (info.active === false) extra.active = false;
    if (typeof results === "number") extra.results = results;
    send(extra);
  }

  function controlledPanel(button) {
    var id = button.getAttribute("aria-controls") || "";
    return (id && document.getElementById(id)) || button;
  }

  function tabInfo(node) {
    if (!node || !node.closest) return null;
    var rel = node.closest("[data-related-tab]");
    if (rel) {
      var key = rel.getAttribute("data-related-tab") || "";
      return {
        section: pageSection() || "sorodne",
        filter: "tab",
        value: RELATED[key] || key,
        tag: "button",
        node: controlledPanel(rel)
      };
    }
    var other = node.closest("[data-other-tabs] [role='tab']");
    if (other) {
      return {
        section: "druge-vsebine",
        filter: "tab",
        value: other.getAttribute("data-tab") || "",
        tag: "button",
        node: controlledPanel(other)
      };
    }
    var chip = node.closest("[data-entity-chip]");
    if (chip) {
      var root = chip.closest(".related-news");
      var panel = root && root.querySelector("[data-related-panel='mentions']");
      return {
        section: "povezana",
        filter: "entiteta",
        value: chip.getAttribute("data-entity-chip") || "",
        tag: "button",
        node: panel || chip
      };
    }
    return null;
  }

  document.addEventListener("click", function (event) {
    if (!allowed()) return;
    var opener = contentOpener(event.target);
    if (opener) {
      var section = sectionOf(opener);
      var path = pathOf(opener.getAttribute("href") || "");
      pendingOpen = section && path ? { section: section, path: path, label: openerLabel(opener), at: Date.now() } : null;
    } else {
      pendingOpen = null;
    }
    var tab = tabInfo(event.target);
    if (!tab) return;
    window.setTimeout(function () { sendFilter(tab); }, 0);
  }, true);

  document.addEventListener("change", function (event) {
    if (!allowed()) return;
    var input = event.target;
    if (!input || !input.matches || sensitive(input)) return;
    if (!input.matches("[data-browse-filter], [data-ml-filter], [data-book-sort], [data-ml-sort], input[name='legal-map-layer']")) return;
    var active = input.type === "checkbox" || input.type === "radio" ? !!input.checked : true;
    sendFilter({
      section: controlSection(input),
      filter: filterId(input),
      value: input.value || "",
      active: input.type === "checkbox" ? active : true,
      tag: "input",
      node: input,
      results: resultCount(input)
    });
  });

  document.addEventListener("input", function (event) {
    var input = searchField(event.target);
    if (!input || !allowed()) return;
    window.clearTimeout(input.__zzTimer);
    input.__zzTimer = window.setTimeout(function () { flushSearch(input); }, 400);
  });

  document.addEventListener("search", function (event) {
    var input = searchField(event.target);
    if (!input || !allowed()) return;
    window.clearTimeout(input.__zzTimer);
    flushSearch(input);
  });
})();
