/* Moves "Trenutno stanje" to a planned event on its day, without a rebuild.
   Only events with data-after (a confirmed "before | after" wording) move. */
(function () {
  function today() {
    // sv-SE writes dates as YYYY-MM-DD.
    return new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Ljubljana" });
  }

  function update(line) {
    var now = today();
    var moved = null;
    line.querySelectorAll(".followup__event[data-after]").forEach(function (event) {
      if (event.querySelector("time").getAttribute("datetime") > now) return;
      event.querySelector(".followup__text").textContent = event.getAttribute("data-after");
      event.removeAttribute("data-after");
      event.classList.remove("is-ahead");
      moved = event;
    });
    if (!moved || !line.hasAttribute("data-current")) return;
    var tag = line.querySelector(".followup__tag--now");
    line.querySelectorAll(".is-current").forEach(function (event) { event.classList.remove("is-current"); });
    moved.classList.add("is-current");
    if (tag) moved.querySelector(".followup__tags").appendChild(tag);
  }

  function scan(root) {
    if (root.nodeType !== 1) return;
    if (root.matches(".followup__line")) update(root);
    root.querySelectorAll(".followup__line").forEach(update);
  }

  scan(document.body);
  // Drawers are filled after the page has loaded.
  new MutationObserver(function (changes) {
    changes.forEach(function (c) { c.addedNodes.forEach(scan); });
  }).observe(document.body, { childList: true, subtree: true });
})();
