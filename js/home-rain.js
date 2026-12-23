(function () {
  var note = document.getElementById("home-note");
  var icon = document.getElementById("home-note-icon");
  var lead = document.getElementById("home-note-lead");
  var text = document.getElementById("home-note-text");
  var sub = document.getElementById("home-note-sub");
  var subLabel = document.getElementById("home-note-sub-label");
  var pick = document.getElementById("home-note-pick");
  var pickMeta = document.getElementById("home-note-pick-meta");
  var posterLink = document.getElementById("home-note-poster-link");
  var poster = document.getElementById("home-note-poster");
  var action = document.getElementById("home-note-action");
  var close = document.getElementById("home-note-close");
  if (!note || !lead || !text || !action) return;

  var STORE = "zz.rain.dismissed";
  var FILMS = "/rubrike/pogovor-ob-filmu/";
  var RAIN = { 51: 1, 53: 1, 55: 1, 56: 1, 57: 1, 61: 1, 63: 1, 65: 1, 66: 1, 67: 1, 80: 1, 81: 1, 82: 1, 95: 1, 96: 1, 99: 1 };
  /* Films after 21:00 must end by 23:00; from 22:00 to 05:00 the note says good night instead. */
  var FILM_END = 23 * 60;
  var SLEEP_FROM = 22;
  var SLEEP_UNTIL = 5;
  var MORNING_UNTIL = 9;
  var SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">';
  var ICONS = {
    rain: SVG + '<path d="M7 15a4 4 0 0 1-.6-7.95A5.5 5.5 0 0 1 17 6.5a4 4 0 0 1 .5 8"/><path d="M8 18l-1 2.5M12 17l-1 2.5M16 18l-1 2.5"/></svg>',
    evening: SVG + '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
    sleep: SVG + '<path d="M17 15.5A7 7 0 1 1 8.5 5a5.5 5.5 0 0 0 8.5 10.5z"/><path d="M18 3v3M16.5 4.5h3M21 9v2M20 10h2"/></svg>',
    morning: SVG + '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/></svg>',
    missed: SVG + '<rect x="4" y="7" width="13" height="13" rx="2"/><path d="M8 4h10a2 2 0 0 1 2 2v10"/><circle cx="18.5" cy="5.5" r="2.5" fill="currentColor" stroke="none"/></svg>',
    pick: SVG + '<path d="M12 3v3M12 18v3M4.9 6.5l2.1 2.1M17 15.4l2.1 2.1M3 12h3M18 12h3M4.9 17.5l2.1-2.1M17 8.6l2.1-2.1"/><circle cx="12" cy="12" r="3.2"/></svg>'
  };

  var films = [];
  try {
    var raw = document.getElementById("home-note-films");
    films = JSON.parse((raw && raw.textContent) || "[]") || [];
  } catch (e) {}

  var slot = { movie: "pending", missed: 0, missedTop: null, kind: "", hour: -1, film: null, pick: null };
  window.zzHomeNote = slot;

  function today() {
    var d = new Date();
    var m = String(d.getMonth() + 1);
    var day = String(d.getDate());
    if (m.length < 2) m = "0" + m;
    if (day.length < 2) day = "0" + day;
    return d.getFullYear() + "-" + m + "-" + day;
  }

  function dismissed() {
    try {
      var value = localStorage.getItem(STORE);
      if (!value) return false;
      var until = Number(value);
      if (isFinite(until) && until > 0) return Date.now() < until;
      return value === today();
    } catch (e) {
      return false;
    }
  }

  /* A night note stays closed until 05:00; anything else until midnight. */
  function dismissUntil(kind) {
    var d = new Date();
    if (kind === "sleep") {
      if (d.getHours() >= SLEEP_UNTIL) d.setDate(d.getDate() + 1);
      d.setHours(SLEEP_UNTIL, 0, 0, 0);
    } else {
      d.setDate(d.getDate() + 1);
      d.setHours(0, 0, 0, 0);
    }
    return d.getTime();
  }

  function weekend(now) {
    var day = now.getDay();
    return day === 0 || day === 6;
  }

  function raining(code) {
    return !!RAIN[Number(code)];
  }

  function rainToday(data, now) {
    if (raining(data && data.current && data.current.weather_code)) return { kind: "now", hour: -1 };
    var hourly = data && data.hourly;
    if (!hourly || !hourly.time) return null;
    var codes = hourly.weather_code || [];
    var probs = hourly.precipitation_probability || [];
    for (var i = 0; i < hourly.time.length; i++) {
      var at = new Date(hourly.time[i]);
      if (at.getFullYear() !== now.getFullYear() || at.getMonth() !== now.getMonth() || at.getDate() !== now.getDate()) continue;
      if (at.getTime() + 3600000 <= now.getTime()) continue;
      if (raining(codes[i]) || Number(probs[i]) >= 50) return { kind: "later", hour: at.getHours() };
    }
    return null;
  }

  function afterSunset(data, now) {
    var daily = data && data.daily;
    if (!daily || !daily.sunset || !daily.sunset[0]) return false;
    var sunset = new Date(daily.sunset[0]);
    return !isNaN(sunset.getTime()) && now >= sunset;
  }

  function filmFor(now) {
    var left = FILM_END - (now.getHours() * 60 + now.getMinutes());
    var late = now.getHours() >= 21;
    var pool = films.filter(function (film) {
      return !late || Number(film.mins) <= left;
    });
    if (!pool.length) return null;
    var n = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
    return pool[n % pool.length];
  }

  /* Order: good night, evening film, rain, good morning. */
  function decide(weather, now) {
    var h = now.getHours();
    if (h >= SLEEP_FROM || h < SLEEP_UNTIL) return { kind: "sleep" };
    if (afterSunset(weather, now)) {
      var film = filmFor(now);
      if (film) return { kind: "evening", film: film };
      if (h >= 21) return { kind: "sleep" };
      return { kind: "evening" };
    }
    var rain = rainToday(weather, now);
    if (rain) return { kind: rain.kind, hour: rain.hour, film: filmFor(now) };
    if (h < MORNING_UNTIL) return { kind: "morning" };
    return null;
  }

  function newCount(n) {
    if (n === 1) return "Nov prispevek";
    if (n === 2) return "2 nova prispevka";
    if (n < 5) return n + " novi prispevki";
    return n + " novih prispevkov";
  }

  function setDrawer(node, id) {
    if (!node) return;
    if (id) node.setAttribute("data-drawer", id);
    else node.removeAttribute("data-drawer");
  }

  function showPick(label, href, title, meta, img, drawer) {
    if (posterLink) {
      posterLink.hidden = true;
      setDrawer(posterLink, "");
    }
    if (!sub || !pick) return;
    if (!href || !title) {
      setDrawer(pick, "");
      sub.hidden = true;
      return;
    }
    subLabel.textContent = label;
    pick.href = href;
    pick.textContent = title;
    setDrawer(pick, drawer);
    pickMeta.textContent = meta ? " · " + meta : "";
    if (posterLink && poster && img) {
      poster.src = img;
      posterLink.href = href;
      setDrawer(posterLink, drawer);
      posterLink.hidden = false;
    }
    sub.hidden = false;
  }

  function paintLead(leadText, parts) {
    lead.replaceChildren();
    if (parts && parts.length) {
      var painted = false;
      parts.forEach(function (part) {
        var value = part && part.text != null ? String(part.text) : "";
        if (!value) return;
        painted = true;
        if (part.italic) {
          var em = document.createElement("em");
          em.textContent = value;
          lead.appendChild(em);
        } else {
          lead.appendChild(document.createTextNode(value));
        }
      });
      if (painted) return;
    }
    lead.textContent = leadText || "";
  }

  function show(kind, iconName, leadText, body, href, label, dismissible, drawer, leadParts) {
    note.setAttribute("data-kind", kind);
    if (icon) icon.innerHTML = ICONS[iconName];
    paintLead(leadText, leadParts);
    text.textContent = body;
    if (href) {
      action.href = href;
      action.textContent = label;
      setDrawer(action, drawer);
      action.hidden = false;
    } else {
      setDrawer(action, "");
      action.hidden = true;
    }
    if (close) close.hidden = !dismissible;
    note.hidden = false;
  }

  function paintMovie() {
    var now = new Date();
    var sat = now.getDay() === 6;
    var film = slot.film;
    var body;
    if (slot.kind === "sleep") {
      if (now.getHours() < SLEEP_UNTIL) body = "Dober spanec je najboljši začetek dneva.";
      else body = sat ? "Spočiti boste nedeljo lepše začeli." : "Spočiti boste lažje začeli nov teden.";
      show("sleep", "sleep", "Lahko noč.", body, "", "", true);
      showPick();
      return;
    }
    if (slot.kind === "morning") {
      show("morning", "morning", "Dobro jutro.", sat ? "Lepo soboto vam želimo." : "Lepo nedeljo vam želimo.", "", "", true);
      showPick();
      return;
    }
    var label;
    if (slot.kind === "evening") {
      label = "Predlog za nocoj:";
      show("evening", "evening", sat ? "Sobotni večer." : "Nedeljski večer.", "Čas za dober film.", FILMS, "Vsi predlogi", true);
    } else {
      if (slot.kind === "now") {
        body = "Pri vas zunaj dežuje.";
      } else if (slot.hour >= 0 && slot.hour > now.getHours()) {
        body = "Dež pri vas pričakujemo okoli " + slot.hour + ". ure.";
      } else {
        body = "Pri vas bo kmalu deževalo.";
      }
      label = "Predlog za danes:";
      show("rain", "rain", sat ? "Deževna sobota." : "Deževna nedelja.", body, FILMS, "Vsi predlogi", true);
      note.setAttribute("data-rain", slot.kind === "now" ? "now" : "later");
    }
    if (film) {
      showPick(label, film.href, film.title, film.year + " · " + film.mins + " min", film.poster);
    } else {
      showPick();
    }
  }

  function fold(value) {
    return String(value || "").toLocaleLowerCase("sl");
  }

  function titleWords(text) {
    return fold(text).split(/[^a-zčćđšž0-9]+/).filter(Boolean);
  }

  function stem(word) {
    var value = fold(word).replace(/[^a-zčćđšž0-9]/g, "");
    if (value.length >= 4) return value.slice(0, -1);
    return value;
  }

  function sameTitle(hay, name) {
    var wanted = titleWords(name);
    var found = titleWords(hay);
    if (!wanted.length) return false;
    return wanted.every(function (word) {
      var root = stem(word);
      return found.some(function (bit) {
        return bit === word || stem(bit) === root;
      });
    });
  }

  /* Exact title, italic lead parts, or an inflected form such as Juho črk. */
  function leadHasTitle(lead, title, parts) {
    var name = fold(title);
    if (!name) return false;
    var hay = fold(lead);
    if (hay.indexOf(name) !== -1) return true;
    if (parts && parts.length) {
      for (var i = 0; i < parts.length; i++) {
        var part = parts[i];
        if (!part || !part.italic || part.text == null) continue;
        var bit = fold(part.text);
        if (!bit) continue;
        if (bit === name || hay.indexOf(bit) !== -1 || sameTitle(bit, name)) return true;
      }
    }
    return sameTitle(hay, name);
  }

  function paint() {
    note.removeAttribute("data-rain");
    if (slot.movie === "pending") {
      note.hidden = true;
      return;
    }
    if (slot.movie === "yes") {
      paintMovie();
      return;
    }
    if (slot.missed > 0) {
      var top = slot.missedTop;
      show("missed", "missed", newCount(slot.missed), "od vašega zadnjega obiska.", "#home-missed", "Preberi novo", false);
      if (top) showPick(slot.missed === 1 ? "" : "Med njimi:", top.href, top.title);
      else showPick();
      return;
    }
    if (slot.pick && slot.pick.href && slot.pick.title) {
      var pickItem = slot.pick;
      var pickLead = pickItem.label || pickItem.title;
      var pickDrawer = pickItem.drawer || "";
      show("pick", "pick", pickLead, "", pickItem.href, "Odpri", false, pickDrawer, pickItem.leadParts);
      if (leadHasTitle(pickLead, pickItem.title, pickItem.leadParts)) {
        showPick();
      } else {
        showPick("", pickItem.href, pickItem.title, "", "", pickDrawer);
      }
      return;
    }
    note.hidden = true;
  }

  window.zzPaintHomeNote = paint;

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) note.removeAttribute("data-offscreen");
        else note.setAttribute("data-offscreen", "");
      });
    }).observe(note);
  }

  function finish(result) {
    slot.movie = result ? "yes" : "no";
    slot.kind = (result && result.kind) || "";
    slot.hour = result && typeof result.hour === "number" ? result.hour : -1;
    slot.film = (result && result.film) || null;
    paint();
  }

  if (close) {
    close.addEventListener("click", function () {
      var kind = slot.kind;
      slot.movie = "no";
      try {
        localStorage.setItem(STORE, String(dismissUntil(kind)));
      } catch (e) {}
      paint();
    });
  }

  var now = new Date();
  if (dismissed() || !weekend(now)) {
    finish(null);
    return;
  }

  fetch("https://get.geojs.io/v1/ip/geo.json")
    .then(function (res) {
      if (!res.ok) throw new Error("geo");
      return res.json();
    })
    .then(function (ip) {
      var lat = Number(ip.latitude);
      var lon = Number(ip.longitude);
      if (!isFinite(lat) || !isFinite(lon)) throw new Error("coords");
      var url = "https://api.open-meteo.com/v1/forecast?latitude=" + lat +
        "&longitude=" + lon +
        "&current=weather_code&hourly=weather_code,precipitation_probability&daily=sunrise,sunset&forecast_days=1&timezone=auto";
      return fetch(url).then(function (res) {
        if (!res.ok) throw new Error("weather");
        return res.json();
      });
    })
    .then(function (weather) {
      var at = new Date();
      if (!weekend(at)) {
        finish(null);
        return;
      }
      finish(decide(weather, at));
    })
    .catch(function () {
      finish(null);
    });
})();
