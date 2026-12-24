(function () {
  var bar = document.getElementById("recruit-marathon");
  if (!bar) return;
  var until = Date.parse(bar.getAttribute("data-until") || "");
  if (isFinite(until) && Date.now() >= until) bar.hidden = true;
})();
