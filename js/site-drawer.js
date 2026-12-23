(function () {
  var drawer = document.getElementById("site-drawer");
  if (!drawer) return;
  var backdrop = document.getElementById("site-drawer-backdrop");
  var mount = drawer.querySelector(".site-drawer__mount");
  var closeTimer;
  var pending = {};

  function fillMount(tpl) {
    if (tpl.content) {
      mount.replaceChildren(tpl.content.cloneNode(true));
    } else {
      mount.innerHTML = tpl.innerHTML;
    }
  }

  function drawerSelector(id) {
    var safe = window.CSS && CSS.escape ? CSS.escape(id) : String(id).replace(/"/g, "");
    return '[data-drawer="' + safe + '"]';
  }

  function fragmentUrl(id, trigger) {
    var href = trigger && trigger.getAttribute && trigger.getAttribute("href");
    if (!href) {
      var node = document.querySelector(drawerSelector(id) + "[href]");
      href = node && node.getAttribute("href");
    }
    if (!href || href.charAt(0) === "#") return "";
    try {
      var url = new URL(href, location.href);
      if (url.origin !== location.origin) return "";
      var path = url.pathname;
      if (path.slice(-1) !== "/") path += "/";
      return path + "drawer.html";
    } catch (e) {
      return "";
    }
  }

  function ensureTemplate(id, trigger) {
    var existing = document.getElementById("drawer-" + id);
    if (existing) return Promise.resolve(existing);
    if (pending[id]) return pending[id];
    var src = fragmentUrl(id, trigger);
    if (!src) return Promise.reject(new Error("no drawer"));
    pending[id] = fetch(src, { credentials: "same-origin" })
      .then(function (res) {
        if (!res.ok) throw new Error("drawer " + res.status);
        return res.text();
      })
      .then(function (html) {
        var doc = new DOMParser().parseFromString(html, "text/html");
        var tpl = doc.getElementById("drawer-" + id) || doc.querySelector("template");
        if (!tpl) throw new Error("missing template");
        var imported = document.importNode(tpl, true);
        imported.id = "drawer-" + id;
        document.body.appendChild(imported);
        return imported;
      });
    pending[id].catch(function () {
      delete pending[id];
    });
    return pending[id];
  }

  function openDrawer(id, trigger) {
    var tpl = document.getElementById("drawer-" + id);
    if (!tpl || !mount) return;
    window.clearTimeout(closeTimer);
    fillMount(tpl);
    drawer.scrollTop = 0;
    var size = tpl.getAttribute("data-drawer-size");
    drawer.classList.toggle("site-drawer--compact", size === "compact");
    drawer.classList.toggle("site-drawer--play", size === "play");
    drawer.classList.toggle("site-drawer--news", size === "news");
    drawer.classList.toggle("site-drawer--form", size === "form");
    drawer.classList.toggle("site-drawer--app", size === "app");
    drawer.hidden = false;
    backdrop.hidden = false;
    drawer.setAttribute("aria-hidden", "false");
    document.body.classList.add("drawer-open");
    window.requestAnimationFrame(function () {
      drawer.classList.add("is-open");
      backdrop.classList.add("is-open");
    });
    var closeBtn = drawer.querySelector("[data-drawer-close]");
    if (closeBtn) closeBtn.focus();
    if (history.replaceState) {
      history.replaceState(null, "", "#" + id);
    } else {
      location.hash = id;
    }
    document.dispatchEvent(new CustomEvent("site-drawer:open", { detail: { id: id, mount: mount, trigger: trigger || null } }));
  }

  function closeDrawer() {
    if (drawer.hidden) return;
    drawer.classList.remove("is-open");
    backdrop.classList.remove("is-open");
    document.body.classList.remove("drawer-open");
    drawer.setAttribute("aria-hidden", "true");
    document.dispatchEvent(new CustomEvent("site-drawer:close"));
    closeTimer = window.setTimeout(function () {
      if (mount) {
        mount.querySelectorAll("iframe").forEach(function (frame) {
          frame.src = "about:blank";
        });
        mount.innerHTML = "";
      }
      drawer.classList.remove("site-drawer--compact", "site-drawer--play", "site-drawer--news", "site-drawer--form", "site-drawer--app");
      drawer.hidden = true;
      backdrop.hidden = true;
    }, 280);
    if (location.hash && history.replaceState) {
      history.replaceState(null, "", location.pathname + location.search);
    }
  }

  function openWhenReady(id, trigger) {
    return ensureTemplate(id, trigger).then(function () {
      openDrawer(id, trigger);
    });
  }

  document.addEventListener("click", function (event) {
    var copyBtn = event.target.closest("[data-copy]");
    if (copyBtn) {
      event.preventDefault();
      var text = copyBtn.getAttribute("data-copy") || "";
      var finish = function () {
        copyBtn.classList.add("is-copied");
        var prev = copyBtn.getAttribute("aria-label");
        copyBtn.setAttribute("aria-label", "Kopirano");
        window.setTimeout(function () {
          copyBtn.classList.remove("is-copied");
          if (prev) copyBtn.setAttribute("aria-label", prev);
        }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(finish).catch(function () {});
      }
      return;
    }
    var langBtn = event.target.closest("[data-drawer-lang]");
    if (langBtn && drawer.contains(langBtn)) {
      event.preventDefault();
      var lang = langBtn.getAttribute("data-drawer-lang");
      var root = langBtn.closest(".drawer-panel") || mount;
      root.querySelectorAll("[data-lang-panel]").forEach(function (panel) {
        panel.hidden = panel.getAttribute("data-lang-panel") !== lang;
      });
      root.querySelectorAll("[data-lang-title]").forEach(function (title) {
        var on = title.getAttribute("data-lang-title") === lang;
        title.hidden = !on;
        if (on) title.id = "site-drawer-title";
        else title.removeAttribute("id");
      });
      root.querySelectorAll("[data-drawer-lang]").forEach(function (btn) {
        var on = btn.getAttribute("data-drawer-lang") === lang;
        btn.setAttribute("aria-pressed", on ? "true" : "false");
        if (on) btn.setAttribute("aria-current", "page");
        else btn.removeAttribute("aria-current");
      });
      return;
    }
    var close = event.target.closest("[data-drawer-close]");
    if (close) {
      event.preventDefault();
      closeDrawer();
      return;
    }
    if (event.target.closest("[data-tecaj-open]")) return;
    var trigger = event.target.closest("[data-drawer]");
    if (!trigger) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button === 1) return;
    var id = trigger.getAttribute("data-drawer");
    if (!id) return;
    event.preventDefault();
    openWhenReady(id, trigger).catch(function () {
      if (trigger.href) location.href = trigger.href;
    });
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeDrawer();
  });

  function openFromHash() {
    var hash = location.hash.replace(/^#/, "");
    if (hash) {
      var trigger = document.querySelector(drawerSelector(hash));
      openWhenReady(hash, trigger).catch(function () {});
      return;
    }
    var fallback = document.querySelector("template[data-drawer-default]");
    if (fallback && fallback.id.indexOf("drawer-") === 0) {
      openDrawer(fallback.id.slice("drawer-".length));
    }
  }

  window.addEventListener("hashchange", openFromHash);
  openFromHash();
})();
