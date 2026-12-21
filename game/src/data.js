// Tidebound Vault data: 12 vaults x 4 lock chains x 3 endings = 144 escapes,
// 24 feats, 9 clue sources. Every count named in the submission title is
// computed from these tables at runtime and shown on the title screen.
export const VAULTS = [
  { name: "Harbourmaster's Vault", wall: "#f2d8a7", trim: "#0e6e6e", accent: "#e4572e", sea: "#1b9aaa" },
  { name: "Lighthouse Keeper's Vault", wall: "#f6e3c5", trim: "#14532d", accent: "#d97706", sea: "#0ea5b7" },
  { name: "Cartographer's Vault", wall: "#e8dcc3", trim: "#7c2d12", accent: "#0e7490", sea: "#2a9d8f" },
  { name: "Pearl Diver's Vault", wall: "#d9f0e8", trim: "#155e75", accent: "#e11d63", sea: "#0891b2" },
  { name: "Storm Watch Vault", wall: "#e2e8f0", trim: "#1e3a5f", accent: "#f59e0b", sea: "#0369a1" },
  { name: "Coral Smuggler's Vault", wall: "#fde8d7", trim: "#9a3412", accent: "#0f766e", sea: "#14b8a6" },
  { name: "Tide Clock Vault", wall: "#efe6cf", trim: "#713f12", accent: "#b91c1c", sea: "#0e7490" },
  { name: "Salt Merchant's Vault", wall: "#f5f0e1", trim: "#365314", accent: "#c2410c", sea: "#2dd4bf" },
  { name: "Fog Bell Vault", wall: "#e7e5e4", trim: "#44403c", accent: "#dc2626", sea: "#38bdf8" },
  { name: "Shipwright's Vault", wall: "#f3e2c7", trim: "#7f1d1d", accent: "#15803d", sea: "#06b6d4" },
  { name: "Moon Tide Vault", wall: "#e0e7ff", trim: "#3730a3", accent: "#db2777", sea: "#818cf8" },
  { name: "Captain's Last Vault", wall: "#fde68a", trim: "#78350f", accent: "#065f46", sea: "#0d9488" },
];
// A lock chain is the order the three door locks must be opened in; opening
// one out of order only rattles it, so each chain is a different escape.
export const LOCK_CHAINS = [
  ["padlock", "keypad", "dial"],
  ["keypad", "dial", "padlock"],
  ["dial", "padlock", "keypad"],
  ["padlock", "dial", "keypad"],
];
export const LOCK_LABELS = { padlock: "Brass Padlock", keypad: "Tide Keypad", dial: "Harbour Dial" };
export const ENDINGS = [
  { id: "dry", name: "Dry Boots", rule: "Escape in under 3 minutes" },
  { id: "rising", name: "Rising Tide", rule: "Escape with 8 or more feats" },
  { id: "last", name: "Last Breath", rule: "Escape any other way" },
];
export const FEATS = [
  ["first_click", "First Touch", "Examine your first object"],
  ["drawer", "Drawer Diver", "Open the desk drawer"],
  ["brass_key", "Brass in Hand", "Take the brass key"],
  ["screwdriver", "Tool Time", "Take the screwdriver"],
  ["crank", "Crank Caller", "Take the drain crank"],
  ["painting", "Art Critic", "Count the painting's stars"],
  ["books", "Book Counter", "Count the red books"],
  ["clock", "Time Reader", "Read the stopped clock"],
  ["plant", "Leaf Counter", "Count the plant's leaves"],
  ["rug", "Rug Lifter", "Look under the rug"],
  ["bottle", "Message in a Bottle", "Read the floating bottle"],
  ["glow", "Glow Reader", "Read the tide-glow numeral"],
  ["padlock", "Padlock Pop", "Open the brass padlock"],
  ["keypad", "Code Breaker", "Open the tide keypad"],
  ["dial", "Dial Turner", "Open the harbour dial"],
  ["tide1", "Wet Ankles", "Raise the tide once"],
  ["tide2", "Wet Knees", "Raise the tide twice"],
  ["tide3", "Full Flood", "Raise the tide three times"],
  ["drain", "Drain Master", "Drain the room with the crank"],
  ["no_hint", "No Help Needed", "Escape without a hint"],
  ["fast", "Under Three", "Escape in under 3 minutes"],
  ["collector", "Collector", "Hold 3 items at once"],
  ["wrong_code", "Wrong Once", "Survive a wrong keypad code"],
  ["escape", "Tidebound No More", "Escape the vault"],
];
export const CLUE_SOURCES = ["painting stars", "red books", "stopped clock", "plant leaves",
  "rug pattern", "floating bottle", "tide-glow numeral", "desk note", "porthole gulls"];
export const DIAL_SYMBOLS = ["ANCHOR", "WAVE", "SHELL", "BELL", "STAR", "KEY", "MOON", "FISH"];
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function makePuzzle(seed) {
  const rnd = mulberry32(seed * 2654435761 + 97);
  const pick = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  const vaultIndex = ((seed % 12) + 12) % 12;
  const chainIndex = Math.floor(rnd() * 4);
  const stars = pick(2, 9), redBooks = pick(2, 9), clockHour = pick(1, 9), leaves = pick(2, 9);
  const code = [stars, redBooks, clockHour, leaves];
  const dialOrder = [0, 1, 2].map(() => DIAL_SYMBOLS[Math.floor(rnd() * DIAL_SYMBOLS.length)]);
  const glowDigit = pick(1, 9);
  return { seed, vaultIndex, chainIndex, chain: LOCK_CHAINS[chainIndex], stars, redBooks,
    clockHour, leaves, code, dialOrder, glowDigit, gulls: pick(2, 5) };
}
export function endingFor(seconds, featCount) {
  if (seconds < 180) return ENDINGS[0];
  if (featCount >= 8) return ENDINGS[1];
  return ENDINGS[2];
}
export const ESCAPE_COUNT = VAULTS.length * LOCK_CHAINS.length * ENDINGS.length;
