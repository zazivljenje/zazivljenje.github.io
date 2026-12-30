(function () {
  var holder = document.getElementById("countdown-data");
  if (!holder || !document.createTreeWalker) return;

  function daysTo(iso) {
    var p = iso.split("-");
    var now = new Date();
    return Math.round(
      (Date.UTC(+p[0], p[1] - 1, +p[2]) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000
    );
  }

  function label(item) {
    var n = daysTo(item.to);
    if (!(n >= 0)) return "";
    if (n === 0) return item.today || "";
    var unit = n % 100 === 1 ? "dan" : "dni";
    return "Še " + n + " " + unit + " do " + item.event;
  }

  var swaps = {};
  JSON.parse(holder.textContent).forEach(function (item) {
    var text = label(item);
    if (text) swaps[item.title] = text;
  });
  if (!Object.keys(swaps).length) return;

  function apply(root) {
    if (root.nodeType !== 1) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) {
      var key = node.nodeValue.trim();
      if (Object.prototype.hasOwnProperty.call(swaps, key) && node.parentNode.nodeName !== "SCRIPT") {
        node.nodeValue = node.nodeValue.replace(key, swaps[key]);
      }
    }
  }

  apply(document.body);
  Object.keys(swaps).forEach(function (key) {
    if (document.title.indexOf(key) === 0) document.title = document.title.replace(key, swaps[key]);
  });
  // Drawers are filled after the page has loaded.
  new MutationObserver(function (changes) {
    changes.forEach(function (c) { c.addedNodes.forEach(apply); });
  }).observe(document.body, { childList: true, subtree: true });
})();
