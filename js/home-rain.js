(function () {
  var note = document.getElementById("home-note");
  var text = document.getElementById("home-note-text");
  var close = document.getElementById("home-note-close");
  if (!note || !text) return;

  var STORE = "zz.rain.dismissed";
  var FILMS = "/rubrike/pogovor-ob-filmu/";
  var RAIN = { 51: 1, 53: 1, 55: 1, 56: 1, 57: 1, 61: 1, 63: 1, 65: 1, 66: 1, 67: 1, 80: 1, 81: 1, 82: 1, 95: 1, 96: 1, 99: 1 };

  var slot = { movie: "pending", missed: 0, kind: "" };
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
      return localStorage.getItem(STORE) === today();
    } catch (e) {
      return false;
    }
  }

  function weekend(now) {
    var day = now.getDay();
    return day === 0 || day === 6;
  }

  function raining(code) {
    return !!RAIN[Number(code)];
  }

  function rainToday(data, now) {
    if (raining(data && data.current && data.current.weather_code)) return "now";
    var hourly = data && data.hourly;
    if (!hourly || !hourly.time) return "";
    var codes = hourly.weather_code || [];
    var probs = hourly.precipitation_probability || [];
    for (var i = 0; i < hourly.time.length; i++) {
      var at = new Date(hourly.time[i]);
      if (at.getFullYear() !== now.getFullYear() || at.getMonth() !== now.getMonth() || at.getDate() !== now.getDate()) continue;
      if (raining(codes[i]) || Number(probs[i]) >= 50) return "later";
    }
    return "";
  }

  function night(data, now) {
    var daily = data && data.daily;
    if (!daily || !daily.sunset || !daily.sunset[0]) return false;
    var sunset = new Date(daily.sunset[0]);
    var sunrise = daily.sunrise && daily.sunrise[0] ? new Date(daily.sunrise[0]) : null;
    if (isNaN(sunset.getTime())) return false;
    if (now >= sunset) return true;
    if (sunrise && !isNaN(sunrise.getTime()) && now < sunrise) return true;
    return false;
  }

  function link(href, label) {
    var a = document.createElement("a");
    a.href = href;
    a.textContent = label;
    return a;
  }

  function write(before, href, label, after) {
    text.textContent = "";
    text.appendChild(document.createTextNode(before));
    text.appendChild(link(href, label));
    if (after) text.appendChild(document.createTextNode(after));
  }

  function paint() {
    if (slot.movie === "pending") {
      note.hidden = true;
      return;
    }
    if (slot.movie === "yes") {
      if (slot.kind === "evening") {
        write("Večer ob koncu tedna je! Iščete dober film? ", FILMS, "Tukaj je nekaj naših predlogov", ".");
      } else if (slot.kind === "now") {
        write("Konec tedna je in zunaj dežuje. Pravi čas za film – ", FILMS, "poglejte naše predloge", ".");
      } else {
        write("Konec tedna je, danes pa bo morda še deževalo. ", FILMS, "Pripravili smo nekaj filmskih predlogov", ".");
      }
      if (close) close.hidden = false;
      note.hidden = false;
      return;
    }
    if (slot.missed > 0) {
      write("Od zadnjega obiska ste zamudili nekaj prispevkov. Najnovejše smo zbrali ", "#home-missed", "tukaj", ".");
      if (close) close.hidden = true;
      note.hidden = false;
      return;
    }
    note.hidden = true;
  }

  window.zzPaintHomeNote = paint;

  function finish(show, kind) {
    slot.movie = show ? "yes" : "no";
    slot.kind = kind || "";
    paint();
  }

  if (close) {
    close.addEventListener("click", function () {
      slot.movie = "no";
      try {
        localStorage.setItem(STORE, today());
      } catch (e) {}
      paint();
    });
  }

  var now = new Date();
  if (dismissed() || !weekend(now)) {
    finish(false);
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
        finish(false);
        return;
      }
      if (night(weather, at)) {
        finish(true, "evening");
        return;
      }
      var rain = rainToday(weather, at);
      finish(!!rain, rain);
    })
    .catch(function () {
      finish(false);
    });
})();
