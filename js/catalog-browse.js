(function catalogBrowse() {
  "use strict";

  var ISSUE_LABELS = {
    "družina": "Družina",
    evtanazija: "Evtanazija",
    invalidnost: "Invalidnost",
    "vrednost-zivljenja": "Vrednost življenja",
    ljubezen: "Ljubezen",
    "smisel-zivljenja": "Smisel življenja",
    zakon: "Zakon",
    zvestoba: "Zvestoba",
    vera: "Vera",
    zaveza: "Zaveza",
    "očetovstvo": "Očetovstvo",
    smrt: "Smrt",
    poklicanost: "Poklicanost",
    trpljenje: "Trpljenje",
    "odpuščanje": "Odpuščanje",
    "ločitev": "Ločitev",
    "moralni-kompas": "Moralni kompas",
    upanje: "Upanje",
    vest: "Vest",
    resnica: "Resnica",
    "pravičnost": "Pravičnost",
    tehnologija: "Tehnologija",
    spomin: "Spomin",
    "maščevanje": "Maščevanje",
    "starševstvo": "Starševstvo",
    milost: "Milost",
    zasvojenost: "Zasvojenost",
    splav: "Splav",
    neplodnost: "Neplodnost",
    molitev: "Molitva",
    spolnost: "Spolnost",
    "spolna-identiteta": "Spolna identiteta",
    staranje: "Staranje",
  };

  var GENRE_LABELS = {
    action: "Akcija",
    adventure: "Pustolovščina",
    animation: "Animacija",
    biography: "Biografija",
    comedy: "Komedija",
    crime: "Kriminalka",
    documentary: "Dokumentarec",
    drama: "Drama",
    family: "Družinski",
    fantasy: "Fantazija",
    history: "Zgodovina",
    horror: "Grozljivka",
    musical: "Muzikal",
    mystery: "Skrivnost",
    romance: "Romantika",
    "sci-fi": "Znanstvena fantastika",
    sport: "Šport",
    thriller: "Triler",
    war: "Vojni",
  };

  var AUDIENCES = [
    { value: "otroci", label: "Otroci", ratings: ["G", "PG", "TV-Y", "TV-Y7", "TV-G", "TV-PG"] },
    { value: "mladostniki", label: "Mladostniki", ratings: ["PG-13", "TV-14"] },
    { value: "odrasli", label: "Odrasli", ratings: ["R", "NC-17", "TV-MA"] },
  ];

  function fold(value) {
    return String(value == null ? "" : value)
      .toLowerCase()
      .replace(/č/g, "c")
      .replace(/š/g, "s")
      .replace(/ž/g, "z")
      .replace(/ć/g, "c")
      .replace(/đ/g, "d");
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function issueLabel(slug) {
    return ISSUE_LABELS[slug] || slug;
  }

  function genreLabel(slug) {
    return GENRE_LABELS[slug] || slug;
  }

  function audienceOf(mpaa) {
    for (var i = 0; i < AUDIENCES.length; i++) {
      if (AUDIENCES[i].ratings.indexOf(mpaa) !== -1) return AUDIENCES[i].value;
    }
    return "";
  }

  function checkedValues(container) {
    if (!container) return [];
    return Array.prototype.map
      .call(container.querySelectorAll("input:checked"), function (input) {
        return input.value;
      })
      .filter(Boolean);
  }

  function matchesAny(have, selected) {
    if (!selected.length) return true;
    for (var i = 0; i < selected.length; i++) {
      if (have.indexOf(selected[i]) !== -1) return true;
    }
    return false;
  }

  function fillChecks(container, values, attr) {
    container.innerHTML = values
      .map(function (value) {
        var label = value.label || value.value;
        return (
          '<label class="ml-check">' +
          '<input type="checkbox" data-browse-filter="' +
          attr +
          '" value="' +
          escapeHtml(value.value) +
          '">' +
          "<span>" +
          escapeHtml(label) +
          "</span>" +
          "</label>"
        );
      })
      .join("");
  }

  function setFilterCount(el, count) {
    if (!el) return;
    var btn = el.closest("[data-filters-toggle]");
    if (!count) {
      el.hidden = true;
      el.textContent = "";
      if (btn) btn.setAttribute("aria-label", "Filtri");
      return;
    }
    el.hidden = false;
    el.textContent = count === 1 ? "1 aktiven" : count + " aktivnih";
    if (btn) btn.setAttribute("aria-label", "Filtri, " + el.textContent);
  }

  function wireSearchChrome(root, input) {
    if (!root || !input) return;
    var panel = root.querySelector("details.ml-filters-panel");
    var toggle = root.querySelector("[data-filters-toggle]");
    if (panel && toggle) {
      function syncToggle() {
        toggle.setAttribute("aria-expanded", panel.open ? "true" : "false");
      }
      syncToggle();
      toggle.addEventListener("click", function () {
        panel.open = !panel.open;
      });
      panel.addEventListener("toggle", syncToggle);
      document.addEventListener("keydown", function (ev) {
        if (ev.key !== "Escape" || !panel.open) return;
        if (ev.target !== toggle && !panel.contains(ev.target)) return;
        ev.preventDefault();
        panel.open = false;
        toggle.focus();
      });
    }

    var mic = root.querySelector("[data-voice-search]");
    if (!mic) return;
    var SpeechCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechCtor) {
      mic.hidden = true;
      return;
    }
    mic.hidden = false;

    var rec = null;
    var listening = false;

    function setListening(on) {
      listening = on;
      mic.setAttribute("aria-pressed", on ? "true" : "false");
      mic.classList.toggle("is-listening", on);
      mic.setAttribute("aria-label", on ? "Ustavi glasovno iskanje" : "Glasovno iskanje");
    }

    function engine() {
      if (rec) return rec;
      rec = new SpeechCtor();
      rec.lang = "sl-SI";
      rec.interimResults = false;
      rec.continuous = false;
      rec.maxAlternatives = 1;
      rec.addEventListener("start", function () {
        setListening(true);
      });
      rec.addEventListener("end", function () {
        setListening(false);
      });
      rec.addEventListener("error", function () {
        setListening(false);
      });
      rec.addEventListener("result", function (ev) {
        var said = "";
        var results = ev.results;
        if (results && results.length) {
          var chunk = results[results.length - 1];
          if (chunk && chunk[0] && chunk[0].transcript) said = chunk[0].transcript;
        }
        said = String(said).replace(/\s+/g, " ").trim();
        if (!said) return;
        input.value = said;
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      return rec;
    }

    mic.addEventListener("click", function () {
      var current = engine();
      if (listening) {
        try {
          current.stop();
        } catch (err) {
          setListening(false);
        }
        return;
      }
      setListening(true);
      try {
        current.start();
      } catch (err) {
        setListening(false);
      }
    });
  }

  function countLabel(n, one, two, few, many) {
    if (n === 1) return "1 " + one;
    if (n === 2) return "2 " + two;
    if (n === 3 || n === 4) return n + " " + few;
    return n + " " + many;
  }

  initFilms();
  initBooks();

  function initFilmDeck(root) {
    var track = root.querySelector("[data-film-deck-track]");
    var slides = track ? Array.prototype.slice.call(track.querySelectorAll("[data-film-slide]")) : [];
    var tabs = Array.prototype.slice.call(root.querySelectorAll("[data-film-deck-go]"));
    if (!track || slides.length < 2 || !tabs.length) return;

    var active = 0;

    function setActive(index) {
      active = index;
      tabs.forEach(function (tab, i) {
        tab.setAttribute("aria-selected", i === index ? "true" : "false");
      });
      var slide = slides[index];
      if (slide) track.style.height = slide.offsetHeight + "px";
    }

    function go(index) {
      if (index < 0 || index >= slides.length) return;
      var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      setActive(index);
      track.scrollTo({
        left: index * track.clientWidth,
        behavior: reduce ? "auto" : "smooth",
      });
    }

    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        go(Number(tab.getAttribute("data-film-deck-go")) || 0);
      });
    });

    var frame = 0;
    track.addEventListener("scroll", function () {
      if (frame) return;
      frame = window.requestAnimationFrame(function () {
        frame = 0;
        var width = track.clientWidth || 1;
        var index = Math.round(track.scrollLeft / width);
        if (index !== active && index >= 0 && index < slides.length) setActive(index);
      });
    });

    track.addEventListener("keydown", function (ev) {
      if (ev.target !== track) return;
      if (ev.key === "ArrowRight") {
        ev.preventDefault();
        go(Math.min(active + 1, slides.length - 1));
      } else if (ev.key === "ArrowLeft") {
        ev.preventDefault();
        go(Math.max(active - 1, 0));
      }
    });

    var panel = root.querySelector("[data-film-filters-panel]");
    if (panel) {
      panel.addEventListener("toggle", function () {
        if (!panel.open) return;
        window.requestAnimationFrame(function () {
          setActive(active);
        });
      });
    }

    window.addEventListener("resize", function () {
      setActive(active);
    });

    setActive(0);
  }

  function initFilms() {
    var root = document.querySelector("[data-film-browse]");
    if (!root) return;
    var grid = root.querySelector("[data-film-shuffle]");
    var issuesEl = root.querySelector("[data-film-issues]");
    var genresEl = root.querySelector("[data-film-genres]");
    var audienceEl = root.querySelector("[data-film-audience]");
    var qEl = root.querySelector("[data-film-q]");
    var countEl = root.querySelector("[data-film-count]");
    var filterCountEl = root.querySelector("[data-film-filter-count]");
    var emptyEl = root.querySelector("[data-film-empty]");
    if (!grid || !issuesEl || !qEl) return;

    function optionsFrom(attr, labelFor) {
      var seen = {};
      Array.prototype.forEach.call(grid.querySelectorAll("[" + attr + "]"), function (el) {
        (el.getAttribute(attr) || "").split("|").forEach(function (slug) {
          if (slug) seen[slug] = true;
        });
      });
      return Object.keys(seen)
        .map(function (slug) {
          return { value: slug, label: labelFor(slug) };
        })
        .sort(function (a, b) {
          return a.label.localeCompare(b.label, "sl");
        });
    }

    fillChecks(issuesEl, optionsFrom("data-film-issues", issueLabel), "issues");
    if (genresEl) fillChecks(genresEl, optionsFrom("data-film-genres", genreLabel), "genres");
    if (audienceEl) {
      var audienceSeen = {};
      Array.prototype.forEach.call(grid.querySelectorAll("[data-film-mpaa]"), function (el) {
        var audience = audienceOf(el.getAttribute("data-film-mpaa") || "");
        if (audience) audienceSeen[audience] = true;
      });
      fillChecks(
        audienceEl,
        AUDIENCES.filter(function (item) {
          return audienceSeen[item.value];
        }).map(function (item) {
          return { value: item.value, label: item.label };
        }),
        "audience"
      );
    }

    var qTimer;
    function apply() {
      var q = fold(qEl.value.trim());
      var selectedIssues = checkedValues(issuesEl);
      var selectedGenres = checkedValues(genresEl);
      var selectedAudience = checkedValues(audienceEl);
      var visible = 0;
      Array.prototype.forEach.call(grid.children, function (el) {
        if (!el.getAttribute) return;
        var issues = (el.getAttribute("data-film-issues") || "").split("|").filter(Boolean);
        var genres = (el.getAttribute("data-film-genres") || "").split("|").filter(Boolean);
        var audience = audienceOf(el.getAttribute("data-film-mpaa") || "");
        var hay = fold(el.getAttribute("data-film-search") || "");
        var ok =
          matchesAny(issues, selectedIssues) &&
          matchesAny(genres, selectedGenres) &&
          (!selectedAudience.length || selectedAudience.indexOf(audience) !== -1) &&
          (!q || hay.indexOf(q) !== -1);
        el.hidden = !ok;
        if (ok) visible++;
      });
      if (countEl) countEl.textContent = countLabel(visible, "film", "filma", "filmi", "filmov");
      setFilterCount(
        filterCountEl,
        selectedIssues.length + selectedGenres.length + selectedAudience.length
      );
      if (emptyEl) emptyEl.hidden = visible !== 0;
    }

    initFilmDeck(root);

    qEl.addEventListener("input", function () {
      window.clearTimeout(qTimer);
      qTimer = window.setTimeout(apply, 160);
    });
    root.addEventListener("change", function (ev) {
      if (!ev.target.closest("[data-browse-filter]")) return;
      apply();
    });
    wireSearchChrome(root, qEl);
    apply();
  }

  function initBooks() {
    var root = document.querySelector("[data-book-browse]");
    if (!root) return;
    var dataNode = document.getElementById("book-data");
    var grid = root.querySelector("[data-book-grid]");
    var issuesEl = root.querySelector("[data-book-issues]");
    var shopEl = root.querySelector("[data-book-shop]");
    var qEl = root.querySelector("[data-book-q]");
    var sortEl = root.querySelector("[data-book-sort]");
    var countEl = root.querySelector("[data-book-count]");
    var filterCountEl = root.querySelector("[data-book-filter-count]");
    if (!dataNode || !grid || !issuesEl || !shopEl || !qEl) return;

    var items;
    try {
      items = JSON.parse(dataNode.textContent || "[]");
      if (typeof items === "string") items = JSON.parse(items);
    } catch (err) {
      return;
    }
    if (!Array.isArray(items) || !items.length) return;

    items = shuffle(items.slice());
    items.forEach(function (item, index) {
      item._order = index;
    });

    var issueSeen = {};
    var shopSeen = {};
    items.forEach(function (item) {
      (item.issues || []).forEach(function (slug) {
        if (slug) issueSeen[slug] = true;
      });
      if (item.shop) shopSeen[item.shop] = true;
    });
    fillChecks(
      issuesEl,
      Object.keys(issueSeen)
        .map(function (slug) {
          return { value: slug, label: issueLabel(slug) };
        })
        .sort(function (a, b) {
          return a.label.localeCompare(b.label, "sl");
        }),
      "issues"
    );
    fillChecks(
      shopEl,
      Object.keys(shopSeen)
        .sort(function (a, b) {
          return a.localeCompare(b, "sl");
        })
        .map(function (shop) {
          return { value: shop, label: shop };
        }),
      "shop"
    );

    var qTimer;
    function priceValue(item) {
      var match = String(item.price || "")
        .replace(",", ".")
        .match(/([0-9]+(?:\.[0-9]+)?)/);
      return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
    }

    function haystack(item) {
      var labels = (item.issues || []).map(issueLabel);
      return fold(
        [item.title, item.authors, item.shop].concat(labels).join(" ")
      );
    }

    function apply() {
      var q = fold(qEl.value.trim());
      var selectedIssues = checkedValues(issuesEl);
      var selectedShops = checkedValues(shopEl);
      var filtered = items.filter(function (item) {
        if (!matchesAny(item.issues || [], selectedIssues)) return false;
        if (selectedShops.length && selectedShops.indexOf(item.shop || "") === -1) return false;
        if (q && haystack(item).indexOf(q) === -1) return false;
        return true;
      });
      var mode = sortEl ? sortEl.value : "mixed";
      filtered.sort(function (a, b) {
        if (mode === "title") return fold(a.title).localeCompare(fold(b.title), "sl");
        if (mode === "price-asc") return priceValue(a) - priceValue(b);
        if (mode === "price-desc") return priceValue(b) - priceValue(a);
        return a._order - b._order;
      });

      grid.innerHTML = "";
      if (!filtered.length) {
        grid.innerHTML =
          '<p class="ml-empty">Ni zadetkov. Poskusi drug iskalni niz ali odstrani filtre.</p>';
      } else {
        filtered.forEach(function (item) {
          grid.appendChild(bookCard(item));
        });
      }
      if (countEl) countEl.textContent = countLabel(filtered.length, "knjiga", "knjigi", "knjige", "knjig");
      setFilterCount(filterCountEl, selectedIssues.length + selectedShops.length);
    }

    qEl.addEventListener("input", function () {
      window.clearTimeout(qTimer);
      qTimer = window.setTimeout(apply, 160);
    });
    root.addEventListener("change", function (ev) {
      if (ev.target === sortEl || ev.target.closest("[data-browse-filter]")) apply();
    });
    wireSearchChrome(root, qEl);
    apply();
  }

  function bookCard(item) {
    var a = document.createElement("a");
    a.className = "home-poster ml-card";
    a.href = item.url || "#";
    if (/^https?:\/\//i.test(a.href)) {
      a.target = "_blank";
      a.rel = "noopener";
    }
    var media = document.createElement("span");
    media.className = "home-poster__media";
    if (item.image) {
      var img = document.createElement("img");
      img.src = item.image;
      img.alt = item.title || "";
      img.loading = "lazy";
      media.appendChild(img);
    }
    if (item.price) {
      var chip = document.createElement("span");
      chip.className = "ml-price-chip";
      chip.textContent = item.price;
      media.appendChild(chip);
    }
    a.appendChild(media);
    var title = document.createElement("span");
    title.className = "home-poster__title";
    title.textContent = item.title || "";
    title.title = item.title || "";
    a.appendChild(title);
    return a;
  }

  function shuffle(list) {
    var arr = list.slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }
})();
