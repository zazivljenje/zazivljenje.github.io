(function () {
  "use strict";
  var KEY = "zz.consent.v1";
  var MAX_AGE = 183 * 24 * 60 * 60 * 1000;
  var script = document.currentScript || document.querySelector("script[data-tracker][data-endpoint]");
  var banner = document.getElementById("zz-consent");
  var choices = document.getElementById("zz-consent-choices");
  var measureBox = document.getElementById("zz-consent-measure");
  var memoryBox = document.getElementById("zz-consent-memory");
  var more = document.getElementById("zz-consent-more");
  var detail = document.getElementById("zz-consent-detail");
  if (!script || !banner || !measureBox || !memoryBox) return;

  var loaded = { measure: false, memory: false, desk: false };
  var lines = [
    "Vendar ne tisti za čaj 🍪",
    "Brez čokolade – brez kalorij 🍫",
    "Virtualni, ampak ne brez okusa 😋",
    "Za dobro vsebino ob dobri, topli kavi ☕"
  ];

  function pickLine() {
    var aside = banner.querySelector(".zz-consent__aside");
    if (!aside || !lines.length) return;
    aside.textContent = lines[Math.floor(Math.random() * lines.length)];
  }

  function read() {
    try {
      var data = JSON.parse(localStorage.getItem(KEY) || "");
      if (!data || data.v !== 1 || typeof data.at !== "number") return null;
      if (Date.now() - data.at > MAX_AGE) return null;
      return data;
    } catch (e) {
      return null;
    }
  }

  function addScript(src, attrs) {
    var el = document.createElement("script");
    el.src = src;
    el.async = true;
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        el.setAttribute(key, attrs[key]);
      });
    }
    document.body.appendChild(el);
    return el;
  }

  function startTracker() {
    addScript(script.getAttribute("data-tracker"), {
      "data-endpoint": script.getAttribute("data-endpoint") || "",
      "data-key": script.getAttribute("data-key") || ""
    });
    var ga = script.getAttribute("data-ga");
    if (!ga) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", ga);
    addScript("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(ga));
  }

  function loadMeasure() {
    if (loaded.measure) return;
    loaded.measure = true;
    var sections = script.getAttribute("data-sections");
    if (!sections) {
      startTracker();
      return;
    }
    var node = addScript(sections);
    var started = false;
    function go() {
      if (started) return;
      started = true;
      startTracker();
    }
    node.addEventListener("load", go);
    node.addEventListener("error", go);
  }

  function loadDesk() {
    if (loaded.desk) return;
    loaded.desk = true;
    var src = script.getAttribute("data-desk");
    if (!src) return;
    var node = document.getElementById("home-desk");
    var data = node && node.getAttribute("data-src");
    if (!data) {
      addScript(src);
      return;
    }
    fetch(data)
      .then(function (res) {
        if (!res.ok) throw new Error("desk " + res.status);
        return res.text();
      })
      .then(function (text) {
        node.textContent = text;
        addScript(src);
      })
      .catch(function () {});
  }

  function loadMemory() {
    if (loaded.memory) return;
    loaded.memory = true;
    var src = script.getAttribute("data-reader");
    if (src) addScript(src);
  }

  function apply(choice) {
    window.zzConsent = { measure: !!choice.measure, memory: !!choice.memory };
    if (choice.measure) loadMeasure();
    if (choice.memory) loadMemory();
    if (choice.measure || choice.memory) loadDesk();
  }

  function show(saved) {
    pickLine();
    measureBox.checked = !!(saved && saved.measure);
    memoryBox.checked = !!(saved && saved.memory);
    banner.classList.remove("zz-consent--open");
    if (detail) detail.hidden = true;
    if (choices) choices.hidden = true;
    if (more) more.hidden = false;
    banner.hidden = false;
  }

  function hide() {
    banner.hidden = true;
    banner.classList.remove("zz-consent--open");
    if (detail) detail.hidden = true;
    if (choices) choices.hidden = true;
    if (more) more.hidden = false;
  }

  function persist(measure, memory) {
    var next = { v: 1, at: Date.now(), measure: !!measure, memory: !!memory };
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch (e) {}
    var current = window.zzConsent;
    var scriptsRan = current && (current.measure || current.memory);
    var changed = current && (current.measure !== next.measure || current.memory !== next.memory);
    if (scriptsRan && changed) {
      location.reload();
      return;
    }
    hide();
    apply(next);
  }

  document.getElementById("zz-consent-accept").addEventListener("click", function () {
    persist(true, true);
  });
  document.getElementById("zz-consent-reject").addEventListener("click", function () {
    persist(false, false);
  });
  document.getElementById("zz-consent-save").addEventListener("click", function () {
    persist(measureBox.checked, memoryBox.checked);
  });
  if (more && choices) {
    more.addEventListener("click", function () {
      banner.classList.add("zz-consent--open");
      if (detail) detail.hidden = false;
      choices.hidden = false;
      more.hidden = true;
      measureBox.focus();
    });
  }
  var opener = document.getElementById("zz-consent-open");
  if (opener) {
    opener.addEventListener("click", function () {
      show(read());
    });
  }

  var saved = read();
  if (saved) apply(saved);
  else show(null);
})();
