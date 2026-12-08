// Copy for the Lok življenja game.
// Edit names, messages, colours and the related link here.
// Do not add medical detail in the game itself.
//
// TODO: editorial review — short notes for each stage can be added later.
// Use only copy that has been checked. Do not invent developmental facts.

export const stages = [
  { name: "Celica", message: "Vse se začne z eno samo celico.", fill: "#dcf2ec", ink: "#0f5a48" },
  { name: "Zarodek", message: "Celice se delijo in oblikuje se telo.", fill: "#c6eadf", ink: "#0f5a48" },
  { name: "Plod", message: "Srce že bije, rastejo prstki.", fill: "#aedfd1", ink: "#0b4c3d" },
  { name: "Dojenček", message: "Rojstvo! Prvi jok in prvi objem.", fill: "#fff0d2", ink: "#7a4a00" },
  { name: "Otrok", message: "Prvi koraki, prve besede, šola.", fill: "#ffe0a8", ink: "#6b3d00" },
  { name: "Najstnik", message: "Iskanje sebe in prijateljstva.", fill: "#fdcf98", ink: "#663100" },
  { name: "Odrasel", message: "Poklic, sanje, odgovornost.", fill: "#fbdbd1", ink: "#8a2e1a" },
  { name: "Oče / mamica", message: "Življenje se podaja naprej.", fill: "#f6c0b1", ink: "#7a2414" },
  { name: "Dedek / babica", message: "Modrost in ljubezen treh generacij.", fill: "#e5ddf8", ink: "#4a3a86" },
];

/** After a move, chance the new tile is Celica. The rest are Zarodek. */
export const cellSpawn = 0.9;

/** Shown on the end screen. Swap the href when a better article is ready. */
export const related = {
  href: "/novice/slovenija/2026-12-07-slovenija-papez-leon-xiv-obisk-maj-2027-kultura-zivljenja/",
  label: "Kultura življenja, od spočetja do naravne smrti",
};

export function pointsFor(stage) {
  return 2 ** (stage + 1);
}

export function formatScore(n) {
  return String(Math.max(0, n | 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function shareSentence(gameTitle, stageName, score) {
  return `V igri ${gameTitle} sem prišel do: ${stageName} (${formatScore(score)} točk). Poskusi še ti!`;
}
