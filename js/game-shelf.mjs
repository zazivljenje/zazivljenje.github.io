const localDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "Europe/Ljubljana", month: "numeric", day: "numeric"
});

export function christmasSeason(now) {
  const parts = localDate.formatToParts(now);
  return parts.find(p => p.type === "month").value === "12" &&
    Number(parts.find(p => p.type === "day").value) <= 25;
}

function shuffle(items, random) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function makeShelfOrder(cards, random = Math.random) {
  const puzzles = shuffle(cards.filter(c => c.dataset.gameKind === "puzzle"), random);
  const arcade = shuffle(cards.filter(c => c.dataset.gameKind === "arcade"), random);
  return inSeason => {
    const available = arcade.filter(c => inSeason || !c.hasAttribute("data-christmas"));
    const [more, fewer] = puzzles.length >= available.length ? [puzzles, available] : [available, puzzles];
    const order = more.slice();
    const total = more.length + fewer.length;
    fewer.forEach((card, i) => order.splice(Math.floor((i + .5) * total / fewer.length), 0, card));
    return order;
  };
}

function mount(row) {
  const cards = [...row.children];
  const order = makeShelfOrder(cards);
  let season, timer;
  function refresh() {
    const now = Date.now(), active = christmasSeason(now);
    if (season !== active) {
      for (const card of cards) {
        if (card.hasAttribute("data-christmas")) card.hidden = !active;
      }
      row.append(...order(active));
      season = active;
    }
    // Both Slovenian December midnights fall on a UTC hour boundary.
    clearTimeout(timer);
    if (!document.hidden) timer = setTimeout(refresh, 3600000 - now % 3600000);
  }
  refresh();
  window.addEventListener("pageshow", refresh);
  document.addEventListener("visibilitychange", refresh);
}

if (typeof document !== "undefined") {
  const row = document.getElementById("home-igre-row");
  if (row) mount(row);
}
