// Tidebound Vault: an escape room where every lock you open lets the tide
// in. Water rises, a bottle drifts in with a clue, the lamp swings wider
// and a tide-glow numeral appears on the wall, so the room you already
// searched must be read again. 12 vaults x 4 lock chains x 3 endings =
// 144 escapes, 24 feats, 9 clue sources, keyboard + mouse, offline.
import { VAULTS, LOCK_CHAINS, LOCK_LABELS, ENDINGS, FEATS, CLUE_SOURCES,
  DIAL_SYMBOLS, makePuzzle, endingFor, ESCAPE_COUNT } from "./data.js";

const W = 1280, H = 800, ROOM_W = 884;
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);

const S = {
  screen: "title", seed: Number(params.get("seed") || 7), puzzle: null,
  tide: 0, opened: [], inventory: [], clues: [], feats: new Set(),
  message: "", hover: null, keypadEntry: "", dialIndex: 0, dialSet: [],
  startedAt: 0, elapsed: 0, hints: 0, wrongCodes: 0, drained: false,
  found: {}, swing: 0, won: null, toast: "", toastUntil: 0, score: 0,
};
function vault() { return VAULTS[S.puzzle.vaultIndex]; }
function nextLock() { return S.puzzle.chain[S.opened.length] || null; }
function logClue(text) { if (!S.clues.includes(text)) S.clues.push(text); }
function award(featId) {
  if (S.feats.has(featId)) return;
  S.feats.add(featId);
  const f = FEATS.find((x) => x[0] === featId);
  S.toast = "FEAT: " + f[1]; S.toastUntil = performance.now() + 2600;
  S.score += 100;
}
function say(text) { S.message = text; }
function reset(seed) {
  S.seed = seed; S.puzzle = makePuzzle(seed);
  S.tide = 0; S.opened = []; S.inventory = []; S.clues = [];
  S.feats = new Set(); S.keypadEntry = ""; S.dialIndex = 0; S.dialSet = [];
  S.hints = 0; S.wrongCodes = 0; S.drained = false; S.found = {};
  S.elapsed = 0; S.startedAt = 0; S.won = null; S.score = 0; S.toast = "";
  say("Three locks. One tide. Every lock you open lets the sea in.");
}
function startGame() {
  S.screen = "play";
  if (!S.startedAt) S.startedAt = performance.now();
  beep(660, 0.08, "sine");
}
// ---------- sound: tiny synthesized clicks, splashes and chimes ----------
let audio = null;
function beep(freq, dur, type) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type || "triangle"; o.frequency.value = freq;
    g.gain.setValueAtTime(0.12, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
  } catch (e) { /* sound is decoration */ }
}
function splash() { beep(180, 0.35, "sawtooth"); setTimeout(() => beep(120, 0.4, "sine"), 90); }
function chime() { [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, 0.18, "sine"), i * 110)); }
// ---------- hotspots: everything clickable in the one room ----------
const HOTSPOTS = [
  { id: "painting", label: "Painting", x: 282, y: 104, w: 152, h: 152 },
  { id: "porthole", label: "Porthole", x: 78, y: 108, w: 164, h: 164 },
  { id: "clock", label: "Stopped clock", x: 462, y: 100, w: 92, h: 92 },
  { id: "books", label: "Bookshelf", x: 36, y: 306, w: 156, h: 254 },
  { id: "desk", label: "Desk drawer", x: 222, y: 428, w: 216, h: 134 },
  { id: "plant", label: "Plant", x: 452, y: 414, w: 84, h: 148 },
  { id: "door", label: "Vault door", x: 574, y: 138, w: 196, h: 424 },
  { id: "chest", label: "Sea chest", x: 52, y: 596, w: 168, h: 104 },
  { id: "rug", label: "Rug", x: 300, y: 612, w: 300, h: 96 },
  { id: "bottle", label: "Floating bottle", x: 640, y: 668, w: 120, h: 60 },
  { id: "valve", label: "Drain valve", x: 786, y: 470, w: 76, h: 92 },
  { id: "note", label: "Desk note", x: 258, y: 392, w: 96, h: 40 },
];
function examine(id) {
  if (S.screen !== "play") return;
  award("first_click");
  const p = S.puzzle;
  if (id === "painting") {
    award("painting"); logClue("Painting: " + p.stars + " gold stars");
    say("Hidden in plain sight: " + p.stars + " gold stars. A keypad digit?");
    beep(520, 0.07);
  } else if (id === "porthole") {
    logClue("Porthole: " + p.gulls + " gulls ride the tide outside");
    say(p.gulls + " gulls outside. The sea is patient. You should not be.");
    beep(440, 0.07);
  } else if (id === "clock") {
    award("clock"); logClue("Clock stopped at " + p.clockHour + ":00 sharp");
    say("The clock stopped at " + p.clockHour + ":00. Another digit, hiding in plain sight.");
    beep(392, 0.09);
  } else if (id === "books") {
    award("books"); logClue("Bookshelf: " + p.redBooks + " red books");
    say(p.redBooks + " red books. Counted twice. Still " + p.redBooks + ".");
    beep(470, 0.07);
  } else if (id === "plant") {
    award("plant"); logClue("Plant: " + p.leaves + " broad green leaves");
    if (!S.found.screwdriver) {
      S.found.screwdriver = true; takeItem("Screwdriver", "screwdriver");
      say(p.leaves + " leaves — and a screwdriver buried in the soil!");
    } else say(p.leaves + " broad leaves, dripping now.");
    beep(560, 0.07);
  } else if (id === "desk") {
    award("drawer");
    if (!S.found.key) {
      S.found.key = true; takeItem("Brass Key", "brass_key");
      say("Drawer sticks, then gives: a heavy BRASS KEY!");
    } else say("Empty drawer. Tide marks on the wood.");
    beep(330, 0.09);
  } else if (id === "note") {
    logClue("Note order: STARS, RED, CLOCK, LEAVES");
    say("Desk note: 'STARS, RED BOOKS, CLOCK, LEAVES. The tide keeps the rest.'");
    beep(500, 0.07);
  } else if (id === "rug") {
    award("rug");
    logClue("Rug carving: " + p.dialOrder.join(" > "));
    say("Under the rug, carved deep: " + p.dialOrder.join(" > ") + ". The harbour dial order!");
    beep(300, 0.1);
  } else if (id === "chest") {
    if (!S.inventory.includes("Screwdriver")) {
      say("Sea chest, screwed shut. You need a screwdriver.");
      beep(200, 0.1);
    } else if (!S.found.crank) {
      S.found.crank = true; takeItem("Drain Crank", "crank");
      say("Screws out. Inside: a DRAIN CRANK for the valve wheel.");
    } else say("Empty chest. Smells of tar and old maps.");
  } else if (id === "bottle") {
    if (S.tide < 1) { say("No bottle yet. The tide has not brought one in."); return; }
    award("bottle");
    logClue("Bottle: chain " + p.chain.join(" > "));
    say("Bottle note: 'Open them in order: " + p.chain.map((c) => LOCK_LABELS[c]).join(", then ") + ".'");
    beep(620, 0.09);
  } else if (id === "valve") {
    if (!S.inventory.includes("Drain Crank")) { say("Drain valve with no crank. The sea laughs."); return; }
    if (S.tide > 0 && !S.drained) {
      S.drained = true; S.tide = Math.max(0, S.tide - 1); award("drain");
      say("Crank turns, water gurgles out. One tide level drained!"); splash();
    } else say("The valve turns. Nothing left to drain.");
  } else if (id === "door") {
    const n = nextLock();
    if (!n) { winGame(); return; }
    say("Vault door. Next in the tide chain: " + LOCK_LABELS[n] + ". " +
      S.opened.length + " of 3 locks open, tide level " + S.tide + ".");
    beep(262, 0.1);
  }
}
function takeItem(name, featId) {
  if (!S.inventory.includes(name)) S.inventory.push(name);
  if (featId) award(featId);
  if (S.inventory.length >= 3) award("collector");
  S.score += 50;
}
// ---------- the three locks and the rising tide twist ----------
function refuseLock(kind) {
  const n = nextLock();
  say("The " + LOCK_LABELS[kind] + " is tide-sealed. Open the " + LOCK_LABELS[n] + " first.");
  beep(160, 0.14, "square");
}
function openLock(kind) {
  S.opened.push(kind);
  award(kind);
  S.tide += 1;
  award("tide" + Math.min(3, S.tide));
  S.score += 300;
  splash(); chime();
  if (S.opened.length === 1) {
    logClue("Tide rose: a bottle drifted in by the door");
    say(LOCK_LABELS[kind] + " OPEN! The tide rushes in — a bottle drifts by the door. Read the room again!");
  } else if (S.opened.length === 2) {
    award("glow");
    logClue("Tide-glow numeral " + S.puzzle.glowDigit + " burns on the wall");
    say(LOCK_LABELS[kind] + " OPEN! Water at your knees, lamp swinging — a glowing " +
      S.puzzle.glowDigit + " appears on the wall!");
  } else {
    say("LAST LOCK OPEN! The vault door swings wide. Click the door to escape!");
  }
}
function tryPadlock() {
  if (S.opened.includes("padlock")) { say("Padlock already open, hanging loose."); return; }
  if (nextLock() !== "padlock") return refuseLock("padlock");
  if (!S.inventory.includes("Brass Key")) { say("Brass padlock. It wants a brass key. Search the desk."); beep(200, 0.1); return; }
  openLock("padlock");
}
function pressDigit(d) {
  if (S.screen !== "play") return;
  if (d === "CLR") { S.keypadEntry = ""; beep(300, 0.05); return; }
  if (d === "ENT") return submitCode();
  if (S.keypadEntry.length < 4) { S.keypadEntry += d; beep(700 + Number(d) * 30, 0.05); }
}
function submitCode() {
  if (S.opened.includes("keypad")) { say("Keypad already green and open."); return; }
  if (nextLock() !== "keypad") return refuseLock("keypad");
  if (S.keypadEntry === S.puzzle.code.join("")) {
    S.keypadEntry = ""; openLock("keypad");
  } else {
    S.wrongCodes += 1; award("wrong_code"); S.keypadEntry = "";
    say("Wrong code. The keypad buzzes. Stars, red books, clock, leaves — recount!");
    beep(140, 0.22, "square");
  }
}
function rotateDial(dir) {
  S.dialIndex = (S.dialIndex + dir + DIAL_SYMBOLS.length) % DIAL_SYMBOLS.length;
  beep(480 + S.dialIndex * 40, 0.05);
}
function setDial() {
  if (S.opened.includes("dial")) { say("Harbour dial already open."); return; }
  if (nextLock() !== "dial") return refuseLock("dial");
  const sym = DIAL_SYMBOLS[S.dialIndex];
  if (sym === S.puzzle.dialOrder[S.dialSet.length]) {
    S.dialSet.push(sym); beep(880, 0.1, "sine");
    if (S.dialSet.length === 3) { S.dialSet = []; openLock("dial"); }
    else say("Dial clicks: " + sym + " set (" + S.dialSet.length + "/3). Next symbol?");
  } else {
    S.dialSet = []; say("Wrong symbol — the dial spins back to zero. Check under the rug.");
    beep(150, 0.2, "square");
  }
}
function hint() {
  S.hints += 1; S.score = Math.max(0, S.score - 75);
  const n = nextLock(), p = S.puzzle;
  if (!S.inventory.includes("Brass Key")) say("Hint: the desk drawer. It sticks for a reason.");
  else if (n === "padlock") say("Hint: use the brass key on the padlock (click its lock row).");
  else if (n === "keypad") say("Hint: count stars, red books, clock hour, leaves. In that order.");
  else if (n === "dial") say("Hint: lift the rug, then set " + p.dialOrder.join(", ") + " on the dial.");
  else say("Hint: the door is open. Walk out, hero.");
  beep(740, 0.08);
}
function winGame() {
  S.elapsed = S.startedAt ? (performance.now() - S.startedAt) / 1000 : 0;
  if (S.hints === 0) award("no_hint");
  if (S.elapsed < 180) award("fast");
  award("escape");
  S.won = endingFor(S.elapsed, S.feats.size);
  S.score += Math.max(0, 900 - Math.floor(S.elapsed) * 2) + S.feats.size * 25;
  S.screen = "win"; chime();
}
function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return m + ":" + String(s).padStart(2, "0");
}

// ---------- drawing helpers ----------
function rr(x, y, w, h, r) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
}
function box(x, y, w, h, fill, stroke) {
  rr(x, y, w, h, 8); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}
function text(str, x, y, size, color, align, bold) {
  ctx.fillStyle = color; ctx.textAlign = align || "left"; ctx.textBaseline = "middle";
  ctx.font = (bold ? "800 " : "600 ") + size + "px system-ui, sans-serif";
  ctx.fillText(str, x, y);
}
function star(cx, cy, r, color) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 ? r * 0.45 : r;
    const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath(); ctx.fillStyle = color; ctx.fill();
}
function drawRoom(now) {
  const v = vault(), p = S.puzzle;
  ctx.fillStyle = v.wall; ctx.fillRect(0, 0, ROOM_W, H);
  // back wall planks + wainscot
  ctx.strokeStyle = "rgba(120,80,30,.18)"; ctx.lineWidth = 2;
  for (let x = 40; x < ROOM_W; x += 56) { ctx.beginPath(); ctx.moveTo(x, 64); ctx.lineTo(x, 562); ctx.stroke(); }
  ctx.fillStyle = v.trim; ctx.fillRect(0, 0, ROOM_W, 64);
  text("TIDEBOUND VAULT", 24, 24, 26, "#ffffff", "left", true);
  text(v.name + "  ·  seed " + S.seed + "  ·  every lock lets the tide in", 24, 48, 14, "#d9f3ee");
  const t = S.screen === "play" && S.startedAt ? (now - S.startedAt) / 1000 : S.elapsed;
  text("TIME " + fmtTime(t), 700, 24, 20, "#ffffff", "left", true);
  text("SCORE " + S.score, 700, 48, 14, "#ffe9a8");
  // floor
  ctx.beginPath(); ctx.moveTo(0, 562); ctx.lineTo(ROOM_W, 562); ctx.lineTo(ROOM_W, H); ctx.lineTo(0, H);
  ctx.closePath(); ctx.fillStyle = "#b07a45"; ctx.fill();
  ctx.strokeStyle = "rgba(80,45,15,.35)";
  for (let i = 0; i < 6; i++) { const y = 590 + i * 38; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(ROOM_W, y); ctx.stroke(); }
  drawPorthole(now); drawPainting(); drawClock(); drawBookshelf();
  drawDesk(); drawPlant(); drawDoor(now); drawChest(); drawRug(); drawValve();
  drawLamp(now); drawWater(now);
  if (S.tide >= 2) { // tide-glow numeral, only readable once the room floods
    ctx.save(); ctx.shadowColor = "#22ffcc"; ctx.shadowBlur = 22;
    text(String(p.glowDigit), 452, 300, 64, "#0affc2", "center", true); ctx.restore();
    text("TIDE-GLOW", 452, 342, 11, "#067a5e", "center", true);
  }
  // hover label
  if (S.hover && S.screen === "play") {
    const hs = HOTSPOTS.find((h) => h.id === S.hover);
    if (hs) {
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; rr(hs.x, hs.y, hs.w, hs.h, 10); ctx.stroke();
      box(hs.x, hs.y - 30, hs.label.length * 9 + 22, 26, "rgba(10,40,45,.92)");
      text(hs.label, hs.x + 11, hs.y - 17, 14, "#ffffff", "left", true);
    }
  }
  // message bar
  box(16, 740, ROOM_W - 32, 48, "rgba(8,38,44,.94)", "#2dd4bf");
  wrapText(S.message, 32, 764, ROOM_W - 64, 17, "#eafffa");
  if (S.toast && now < S.toastUntil) {
    box(300, 76, 300, 40, "#f59e0b", "#92400e");
    text(S.toast, 450, 97, 18, "#451a03", "center", true);
  }
}
function wrapText(str, x, y, maxW, size, color) {
  ctx.font = "600 " + size + "px system-ui, sans-serif"; ctx.fillStyle = color;
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  const words = str.split(" "); let line = "", lines = [];
  for (const w of words) {
    if (ctx.measureText(line + " " + w).width > maxW && line) { lines.push(line); line = w; }
    else line = line ? line + " " + w : w;
  }
  lines.push(line);
  lines.slice(0, 2).forEach((l, i) => ctx.fillText(l, x, y + (i - (lines.length - 1) / 2) * 20));
}
function drawPorthole(now) {
  const v = vault(), p = S.puzzle;
  ctx.beginPath(); ctx.arc(160, 190, 82, 0, 7); ctx.fillStyle = v.sea; ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(160, 190, 74, 0, 7); ctx.clip();
  ctx.fillStyle = "#bfefff"; ctx.fillRect(86, 116, 148, 70);
  ctx.fillStyle = "#fff7cc"; ctx.beginPath(); ctx.arc(205, 145, 20, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    for (let x = 86; x <= 234; x += 8) ctx.lineTo(x, 205 + i * 22 + Math.sin(x / 18 + now / 500 + i) * 4);
    ctx.stroke();
  }
  ctx.strokeStyle = "#123"; ctx.lineWidth = 3;
  for (let i = 0; i < p.gulls; i++) {
    const gx = 112 + i * 26, gy = 138 + (i % 2) * 16;
    ctx.beginPath(); ctx.arc(gx - 7, gy, 7, 3.4, 6); ctx.arc(gx + 7, gy, 7, 3.4, 6); ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(160, 190, 82, 0, 7); ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 12; ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(160 + Math.cos(a) * 82, 190 + Math.sin(a) * 82, 5, 0, 7);
    ctx.fillStyle = "#5b3a17"; ctx.fill();
  }
  text(p.gulls + " gulls", 160, 288, 13, "#5b3a17", "center", true);
}
function drawPainting() {
  const p = S.puzzle;
  box(282, 104, 152, 152, "#123a5c", "#8a5a2b");
  ctx.fillStyle = "#0b2440"; ctx.fillRect(294, 116, 128, 92);
  ctx.fillStyle = "#1b9aaa"; ctx.fillRect(294, 208, 128, 36);
  ctx.fillStyle = "#f8fafc"; ctx.beginPath(); ctx.arc(398, 138, 13, 0, 7); ctx.fill();
  for (let i = 0; i < p.stars; i++) star(312 + (i % 5) * 24, 132 + Math.floor(i / 5) * 30, 9, "#ffd23f");
  // little boat
  ctx.fillStyle = "#e4572e"; ctx.beginPath();
  ctx.moveTo(330, 226); ctx.lineTo(386, 226); ctx.lineTo(374, 240); ctx.lineTo(342, 240); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.beginPath();
  ctx.moveTo(358, 224); ctx.lineTo(358, 196); ctx.lineTo(378, 224); ctx.closePath(); ctx.fill();
  text(p.stars + " gold stars", 358, 270, 13, "#5b3a17", "center", true);
}
function drawClock() {
  const p = S.puzzle;
  ctx.beginPath(); ctx.arc(508, 146, 44, 0, 7); ctx.fillStyle = "#fff8e6"; ctx.fill();
  ctx.strokeStyle = "#7c4a1e"; ctx.lineWidth = 7; ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(508 + Math.sin(a) * 34, 146 - Math.cos(a) * 34, 3, 0, 7);
    ctx.fillStyle = "#334155"; ctx.fill();
  }
  const ha = (p.clockHour / 12) * Math.PI * 2;
  ctx.strokeStyle = "#111827"; ctx.lineWidth = 6; ctx.beginPath();
  ctx.moveTo(508, 146); ctx.lineTo(508 + Math.sin(ha) * 24, 146 - Math.cos(ha) * 24); ctx.stroke();
  ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(508, 146); ctx.lineTo(508, 114); ctx.stroke();
  text("stopped " + p.clockHour + ":00", 508, 206, 13, "#5b3a17", "center", true);
}
function drawBookshelf() {
  const p = S.puzzle;
  box(36, 306, 156, 254, "#7c4a1e", "#5b3a17");
  const cols = ["#2563eb", "#0ea5b7", "#2563eb", "#38bdf8", "#1d4ed8", "#0ea5b7", "#2563eb", "#38bdf8"];
  for (let shelf = 0; shelf < 3; shelf++) {
    const y = 330 + shelf * 76;
    ctx.fillStyle = "#5b3a17"; ctx.fillRect(44, y + 52, 140, 8);
    for (let i = 0; i < 8; i++) {
      const red = shelf === 0 && i < p.redBooks;
      ctx.fillStyle = red ? "#dc2626" : cols[(i + shelf) % cols.length];
      ctx.fillRect(50 + i * 16, y + (i % 3) * 3, 13, 50 - (i % 3) * 3);
      ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.fillRect(50 + i * 16, y + 8, 13, 4);
    }
  }
  text(p.redBooks + " red books", 114, 580, 13, "#ffffff", "center", true);
}
function drawDesk() {
  box(222, 452, 216, 110, "#96622e", "#5b3a17");
  ctx.fillStyle = "#b07a45"; ctx.fillRect(212, 428, 236, 26);
  box(246, 478, 168, 56, S.found.key ? "#6b4423" : "#a9713a", "#5b3a17");
  ctx.beginPath(); ctx.arc(330, 506, 9, 0, 7); ctx.fillStyle = "#ffd23f"; ctx.fill();
  text(S.found.key ? "drawer: empty" : "desk drawer", 330, 548, 13, "#ffffff", "center", true);
  // note on desk
  ctx.save(); ctx.translate(306, 412); ctx.rotate(-0.06);
  box(-48, -18, 96, 36, "#fffbe8", "#c9a86a");
  text("STARS · RED", 0, -6, 11, "#7c2d12", "center", true);
  text("CLOCK · LEAVES", 0, 9, 11, "#7c2d12", "center", true);
  ctx.restore();
  // candle
  ctx.fillStyle = "#fef3c7"; ctx.fillRect(404, 396, 14, 32);
  ctx.fillStyle = "#f59e0b"; ctx.beginPath(); ctx.ellipse(411, 388, 6, 11, 0, 0, 7); ctx.fill();
}
function drawPlant() {
  const p = S.puzzle;
  ctx.fillStyle = "#c2410c"; ctx.beginPath();
  ctx.moveTo(466, 506); ctx.lineTo(522, 506); ctx.lineTo(512, 562); ctx.lineTo(476, 562); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#15803d"; ctx.lineWidth = 5;
  for (let i = 0; i < p.leaves; i++) {
    const a = -Math.PI / 2 + (i - (p.leaves - 1) / 2) * 0.42;
    const ex = 494 + Math.cos(a) * 62, ey = 506 + Math.sin(a) * 78;
    ctx.beginPath(); ctx.moveTo(494, 506); ctx.quadraticCurveTo(494 + Math.cos(a) * 30, 470, ex, ey); ctx.stroke();
    ctx.fillStyle = "#22c55e"; ctx.beginPath(); ctx.ellipse(ex, ey, 15, 8, a, 0, 7); ctx.fill();
  }
  text(p.leaves + " leaves", 494, 580, 13, "#14532d", "center", true);
}
function drawDoor(now) {
  const v = vault(), open = S.opened.length === 3;
  box(574, 138, 196, 424, "#4a2f18", "#2f1d0e");
  if (open) {
    const g = ctx.createLinearGradient(590, 150, 754, 562);
    g.addColorStop(0, "#fff7cc"); g.addColorStop(1, "#7dd3fc");
    ctx.fillStyle = g; ctx.fillRect(590, 154, 164, 408);
    text("ESCAPE!", 672, 330, 34, "#065f46", "center", true);
    text("click the door", 672, 368, 16, "#065f46", "center", true);
  } else {
    ctx.fillStyle = v.trim; ctx.fillRect(590, 154, 164, 408);
    ctx.strokeStyle = "rgba(0,0,0,.3)"; ctx.lineWidth = 3;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(590 + i * 41, 154); ctx.lineTo(590 + i * 41, 562); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(672, 250, 46, 0, 7); ctx.fillStyle = "#0f2e3d"; ctx.fill();
    ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 6; ctx.stroke();
    text("VAULT", 672, 242, 20, "#ffd23f", "center", true);
    text("DOOR", 672, 268, 20, "#ffd23f", "center", true);
  }
  // three lock badges on the door, chain order numbered
  S.puzzle.chain.forEach((kind, i) => {
    const x = 616 + i * 56, y = 420, isOpen = S.opened.includes(kind), isNext = nextLock() === kind;
    ctx.beginPath(); ctx.arc(x, y, 25, 0, 7);
    ctx.fillStyle = isOpen ? "#22c55e" : isNext ? "#f59e0b" : "#64748b"; ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.stroke();
    text(isOpen ? "OPEN" : String(i + 1), x, y - 4, 13, "#ffffff", "center", true);
    text(kind === "padlock" ? "KEY" : kind === "keypad" ? "CODE" : "DIAL", x, y + 12, 10, "#ffffff", "center", true);
  });
  text(S.puzzle.chain.map((c) => c.toUpperCase()).join(" > "), 678, 478, 12, "#ffffff", "center", true);
  text(S.opened.length + "/3 open · tide " + S.tide, 678, 502, 14, "#ffe9a8", "center", true);
}
function drawChest() {
  box(52, 610, 168, 90, "#6d4c2f", "#3f2a16");
  box(52, 596, 168, 26, "#8a6238", "#3f2a16");
  ctx.fillStyle = "#334155"; ctx.fillRect(52, 646, 168, 12); ctx.fillRect(124, 596, 24, 104);
  ctx.beginPath(); ctx.arc(136, 652, 14, 0, 7); ctx.fillStyle = "#ffd23f"; ctx.fill();
  text(S.found.crank ? "sea chest: empty" : "sea chest (screwed shut)", 136, 722, 13, "#ffffff", "center", true);
}
function drawRug() {
  ctx.beginPath();
  ctx.moveTo(330, 612); ctx.lineTo(570, 612); ctx.lineTo(610, 708); ctx.lineTo(290, 708); ctx.closePath();
  ctx.fillStyle = "#b91c1c"; ctx.fill();
  ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 4; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(360, 632); ctx.lineTo(540, 632); ctx.lineTo(566, 690); ctx.lineTo(334, 690); ctx.closePath();
  ctx.strokeStyle = "#fca5a5"; ctx.stroke();
  text("rug — lift it", 450, 662, 15, "#ffffff", "center", true);
}
function drawValve() {
  ctx.beginPath(); ctx.arc(824, 516, 34, 0, 7); ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 9; ctx.stroke();
  ctx.strokeStyle = "#991b1b"; ctx.lineWidth = 6;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    ctx.beginPath(); ctx.moveTo(824, 516); ctx.lineTo(824 + Math.cos(a) * 32, 516 + Math.sin(a) * 32); ctx.stroke();
  }
  text("drain valve", 824, 568, 12, "#7f1d1d", "center", true);
}
function drawLamp(now) {
  const swing = Math.sin(now / 700) * (0.06 + S.tide * 0.09);
  const x = 672 + Math.sin(swing) * 120, y = 64 + Math.cos(swing) * 66;
  ctx.strokeStyle = "#334155"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(672, 64); ctx.lineTo(x, y); ctx.stroke();
  const g = ctx.createRadialGradient(x, y + 16, 4, x, y + 16, 190);
  g.addColorStop(0, "rgba(255,220,120,.5)"); g.addColorStop(1, "rgba(255,220,120,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y + 16, 190, 0, 7); ctx.fill();
  ctx.fillStyle = "#f59e0b"; ctx.beginPath();
  ctx.moveTo(x - 26, y + 22); ctx.lineTo(x + 26, y + 22); ctx.lineTo(x + 12, y - 4); ctx.lineTo(x - 12, y - 4);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y + 26, 10, 0, 7); ctx.fillStyle = "#fff3b0"; ctx.fill();
}
function drawWater(now) {
  if (S.tide <= 0) return;
  const level = H - 26 - S.tide * 52;
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= ROOM_W; x += 10) ctx.lineTo(x, level + Math.sin(x / 34 + now / 420) * 6);
  ctx.lineTo(ROOM_W, H); ctx.closePath();
  ctx.fillStyle = "rgba(8,145,178,.62)"; ctx.fill();
  ctx.strokeStyle = "rgba(224,242,254,.9)"; ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= ROOM_W; x += 10) ctx.lineTo(x, level + Math.sin(x / 34 + now / 420) * 6);
  ctx.stroke();
  box(16, level - 34, 348, 28, "rgba(224,242,254,.92)"); text("TIDE LEVEL " + S.tide + " — read the room again", 28, level - 19, 14, "#075985", "left", true);
  // floating bottle with the chain-order clue
  const bx = 660 + Math.sin(now / 900) * 22, by = level - 8 + Math.sin(now / 500) * 4;
  ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.sin(now / 700) * 0.18);
  box(-42, -13, 84, 26, "rgba(20,120,80,.9)", "#064e3b");
  ctx.fillStyle = "#a7f3d0"; ctx.fillRect(42, -7, 22, 14);
  box(-30, -8, 44, 16, "#fffbe8");
  text("CLUE", -8, 1, 11, "#92400e", "center", true);
  ctx.restore();
  for (let i = 0; i < 14; i++) {
    const fx = (i * 67 + (now / 30) % 67) % ROOM_W;
    ctx.beginPath(); ctx.arc(fx, level + 18 + (i % 4) * 16, 4, 0, 7);
    ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.fill();
  }
}

// ---------- right panel: locks, inventory, clue log, keypad, dial ----------
const PANEL_X = ROOM_W;
const BUTTONS = [];
function button(id, x, y, w, h, label, fill, color, size) {
  BUTTONS.push({ id, x, y, w, h });
  box(x, y, w, h, fill, "rgba(0,0,0,.35)");
  text(label, x + w / 2, y + h / 2 + 1, size || 15, color || "#ffffff", "center", true);
}
function drawPanel(now) {
  BUTTONS.length = 0;
  ctx.fillStyle = "#0b2e3a"; ctx.fillRect(PANEL_X, 0, W - PANEL_X, H);
  const px = PANEL_X + 16, pw = W - PANEL_X - 32;
  text("LOCK STATUS", px, 22, 16, "#7dd3fc", "left", true);
  text("feats " + S.feats.size + "/24", PANEL_X + pw, 22, 14, "#ffe9a8", "right", true);
  S.puzzle.chain.forEach((kind, i) => {
    const y = 40 + i * 42, isOpen = S.opened.includes(kind), isNext = nextLock() === kind;
    button("lock:" + kind, px, y, pw, 36,
      (i + 1) + ". " + LOCK_LABELS[kind] + (isOpen ? " — OPEN" : isNext ? " — NEXT" : " — sealed"),
      isOpen ? "#15803d" : isNext ? "#b45309" : "#334155", "#ffffff", 15);
  });
  text("INVENTORY (" + S.inventory.length + " found)", px, 182, 16, "#7dd3fc", "left", true);
  const slots = ["Brass Key", "Screwdriver", "Drain Crank"];
  slots.forEach((name, i) => {
    const x = px + i * ((pw - 16) / 3 + 8), w = (pw - 16) / 3, has = S.inventory.includes(name);
    box(x, 196, w, 52, has ? "#fef3c7" : "#123c4a", has ? "#f59e0b" : "#1e5a6e");
    text(has ? "◆" : "·", x + w / 2, 214, 18, has ? "#b45309" : "#3d7a8c", "center", true);
    text(name, x + w / 2, 236, 12.5, has ? "#451a03" : "#6fa8b8", "center", true);
  });
  text("CLUE LOG (" + S.clues.length + "/" + CLUE_SOURCES.length + " sources)", px, 268, 16, "#7dd3fc", "left", true);
  box(px, 282, pw, 118, "#08222c", "#1e5a6e");
  const shown = S.clues.slice(-6);
  if (!shown.length) text("Click objects. Clues hide in plain sight.", px + 10, 304, 13.5, "#9fc9d6");
  shown.forEach((c, i) => text("• " + (c.length > 46 ? c.slice(0, 45) + "…" : c), px + 10, 300 + i * 17, 12.5, "#d9f3ee"));
  text("TIDE KEYPAD", px, 420, 16, "#7dd3fc", "left", true);
  box(px + 150, 404, pw - 150, 34, "#02141b", "#2dd4bf");
  text(S.keypadEntry.padEnd(4, "·").split("").join(" "), px + 150 + (pw - 150) / 2, 422, 20, "#5eead4", "center", true);
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "CLR", "0", "ENT"];
  keys.forEach((k, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    button("key:" + k, px + col * ((pw - 16) / 3 + 8), 446 + row * 44, (pw - 16) / 3, 38, k,
      k === "ENT" ? "#15803d" : k === "CLR" ? "#991b1b" : "#164e63", "#ffffff", 16);
  });
  text("HARBOUR DIAL", px, 640, 16, "#7dd3fc", "left", true);
  text("set: " + (S.dialSet.join(" > ") || "—") + "  (" + S.dialSet.length + "/3)",
    PANEL_X + pw, 640, 13, "#ffe9a8", "right", true);
  button("dial:left", px, 656, 62, 52, "◀", "#164e63", "#ffffff", 20);
  box(px + 70, 656, pw - 140, 52, "#fef3c7", "#f59e0b");
  text(DIAL_SYMBOLS[S.dialIndex], px + pw / 2, 683, 22, "#451a03", "center", true);
  button("dial:right", px + pw - 62, 656, 62, 52, "▶", "#164e63", "#ffffff", 20);
  button("dial:set", px, 716, pw, 34, "SET DIAL SYMBOL", "#b45309", "#ffffff", 15);
  button("hint", px, 758, (pw - 16) / 3, 34, "HINT (H)", "#334155", "#ffffff", 13);
  button("restart", px + (pw - 16) / 3 + 8, 758, (pw - 16) / 3, 34, "RESTART (R)", "#334155", "#ffffff", 13);
  button("next", px + 2 * ((pw - 16) / 3 + 8), 758, (pw - 16) / 3, 34, "NEXT VAULT", "#0e6e6e", "#ffffff", 13);
}
function drawTitle(now) {
  drawRoom(now); drawPanel(now);
  ctx.fillStyle = "rgba(4,32,42,.82)"; ctx.fillRect(0, 0, ROOM_W, H);
  text("TIDEBOUND", ROOM_W / 2, 150, 84, "#ffffff", "center", true);
  text("VAULT", ROOM_W / 2, 232, 84, "#ffd23f", "center", true);
  text("Every lock you open lets the tide in.", ROOM_W / 2, 300, 26, "#a5f3fc", "center", true);
  text("Water rises, a bottle drifts in, the lamp swings wider and a glow numeral", ROOM_W / 2, 340, 18, "#e0f2fe", "center");
  text("burns on the wall — read the room you already searched, again.", ROOM_W / 2, 368, 18, "#e0f2fe", "center");
  box(192, 404, 500, 118, "rgba(255,255,255,.1)", "#2dd4bf");
  text("12 vaults × 4 lock chains × 3 endings = " + ESCAPE_COUNT + " escapes", ROOM_W / 2, 436, 21, "#ffffff", "center", true);
  text("3 locks · keypad + dial + brass key · 24 feats · 9 clue sources", ROOM_W / 2, 468, 17, "#ffe9a8", "center", true);
  text("Click objects · type the code · turn the dial · H hint · R restart", ROOM_W / 2, 496, 15, "#bae6fd", "center");
  BUTTONS.push({ id: "start", x: 322, y: 552, w: 240, h: 64 });
  box(322, 552, 240, 64, "#f59e0b", "#92400e");
  text("▶  ENTER THE VAULT", 442, 585, 21, "#451a03", "center", true);
  text(vault().name + " · chain: " + S.puzzle.chain.map((c) => LOCK_LABELS[c]).join(" > "),
    ROOM_W / 2, 656, 16, "#a5f3fc", "center", true);
}
function drawWin(now) {
  drawRoom(now); drawPanel(now);
  ctx.fillStyle = "rgba(4,42,34,.86)"; ctx.fillRect(0, 0, ROOM_W, H);
  text("YOU ESCAPED!", ROOM_W / 2, 140, 64, "#ffffff", "center", true);
  text("Ending: " + S.won.name + " — " + S.won.rule, ROOM_W / 2, 196, 24, "#ffd23f", "center", true);
  text(vault().name + " · time " + fmtTime(S.elapsed) + " · score " + S.score +
    " · feats " + S.feats.size + "/24 · hints " + S.hints, ROOM_W / 2, 240, 19, "#d9f3ee", "center", true);
  const names = FEATS.filter((f) => S.feats.has(f[0])).map((f) => f[1]);
  box(142, 276, 600, 230, "rgba(255,255,255,.1)", "#2dd4bf");
  text("FEATS EARNED", ROOM_W / 2, 302, 17, "#7dd3fc", "center", true);
  for (let i = 0; i < names.length; i += 2) {
    text("★ " + names[i], 180, 334 + (i / 2) * 26, 15.5, "#ffffff");
    if (names[i + 1]) text("★ " + names[i + 1], 470, 334 + (i / 2) * 26, 15.5, "#ffffff");
  }
  BUTTONS.push({ id: "again", x: 192, y: 540, w: 240, h: 60 });
  box(192, 540, 240, 60, "#f59e0b", "#92400e");
  text("PLAY AGAIN", 312, 571, 20, "#451a03", "center", true);
  BUTTONS.push({ id: "next", x: 452, y: 540, w: 240, h: 60 });
  box(452, 540, 240, 60, "#0e6e6e", "#134e4a");
  text("NEXT VAULT ▶", 572, 571, 20, "#ffffff", "center", true);
  text("12 vaults × 4 lock chains × 3 endings = " + ESCAPE_COUNT + " escapes — try them all",
    ROOM_W / 2, 648, 16, "#a5f3fc", "center", true);
}
function frame(now) {
  if (S.screen === "title") drawTitle(now);
  else if (S.screen === "win") drawWin(now);
  else { drawRoom(now); drawPanel(now); }
  requestAnimationFrame(frame);
}
// ---------- input: mouse + keyboard ----------
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
}
canvas.addEventListener("mousemove", (e) => {
  const p = canvasPos(e);
  const hs = HOTSPOTS.find((h) => p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h);
  S.hover = hs && p.x < ROOM_W ? hs.id : null;
  canvas.style.cursor = hs || BUTTONS.some((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h)
    ? "pointer" : "default";
});
canvas.addEventListener("click", (e) => {
  const p = canvasPos(e);
  const b = [...BUTTONS].reverse().find((x) => p.x >= x.x && p.x <= x.x + x.w && p.y >= x.y && p.y <= x.y + x.h);
  if (b) return pressButton(b.id);
  if (S.screen !== "play" || p.x >= ROOM_W) return;
  const hs = HOTSPOTS.find((h) => p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h);
  if (hs) examine(hs.id);
});
function pressButton(id) {
  if (id === "start") return startGame();
  if (id === "again") { const s = S.seed; reset(s); return startGame(); }
  if (id === "next") { reset(S.seed + 1); return startGame(); }
  if (S.screen !== "play") return;
  if (id === "hint") return hint();
  if (id === "restart") { const s = S.seed; reset(s); return startGame(); }
  if (id.startsWith("key:")) return pressDigit(id.slice(4));
  if (id === "dial:left") return rotateDial(-1);
  if (id === "dial:right") return rotateDial(1);
  if (id === "dial:set") return setDial();
  if (id === "lock:padlock") return tryPadlock();
  if (id === "lock:keypad") { say("Type the 4-digit code on the keypad, then ENT. Stars, red books, clock, leaves."); return; }
  if (id === "lock:dial") { say("Turn the harbour dial with ◀ ▶ and SET each symbol. Order is under the rug."); return; }
}
window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (S.screen === "title" && (k === " " || k === "enter")) return startGame();
  if (S.screen === "win" && k === "enter") { reset(S.seed + 1); return startGame(); }
  if (S.screen !== "play") return;
  if (/^[0-9]$/.test(k)) return pressDigit(k);
  if (k === "enter") return pressDigit("ENT");
  if (k === "backspace") { S.keypadEntry = S.keypadEntry.slice(0, -1); return; }
  if (k === "arrowleft") return rotateDial(-1);
  if (k === "arrowright") return rotateDial(1);
  if (k === "h") return hint();
  if (k === "r") { const s = S.seed; reset(s); return startGame(); }
  if (k === "n") { reset(S.seed + 1); return startGame(); }
  const idx = "123456789".indexOf(k);
  if (idx >= 0 && HOTSPOTS[idx]) examine(HOTSPOTS[idx].id);
});
// ---------- scripted solve: proves every chain is escapable ----------
function solveCurrent() {
  startGame();
  examine("desk"); examine("plant"); examine("painting"); examine("books");
  examine("clock"); examine("note"); examine("rug"); examine("chest");
  for (const kind of [...S.puzzle.chain]) {
    if (kind === "padlock") tryPadlock();
    if (kind === "keypad") { S.puzzle.code.forEach((d) => pressDigit(String(d))); pressDigit("ENT"); }
    if (kind === "dial") {
      for (const sym of S.puzzle.dialOrder) {
        while (DIAL_SYMBOLS[S.dialIndex] !== sym) rotateDial(1);
        setDial();
      }
    }
    if (S.tide === 1) examine("bottle");
  }
  examine("door");
  return S.screen === "win" && S.opened.length === 3;
}
function runSelfTest() {
  const results = [];
  for (let seed = 1; seed <= 24; seed++) {
    reset(seed);
    results.push("seed" + seed + ":" + (solveCurrent() ? "ESCAPED" : "STUCK") +
      "(" + S.puzzle.chain.join(">") + ",feats" + S.feats.size + ")");
  }
  reset(7); startGame();
  const wrongFirst = nextLock() === "keypad" ? "padlock" : "keypad";
  if (wrongFirst === "padlock") tryPadlock(); else { pressDigit("0"); pressDigit("ENT"); }
  results.push("sealed-refused:" + (S.opened.length === 0 ? "yes" : "NO"));
  results.push("escapes=" + ESCAPE_COUNT + " feats=" + FEATS.length +
    " vaults=" + VAULTS.length + " chains=" + LOCK_CHAINS.length + " endings=" + ENDINGS.length);
  const el = document.getElementById("test-result");
  el.textContent = "SELFTEST " + results.join(" ");
  document.title = "SELFTEST DONE";
}
// ---------- screenshot staging: real states, reached by playing ----------
function stageShot(name) {
  reset(S.seed);
  if (name === "title") { S.screen = "title"; return; }
  startGame();
  examine("desk"); examine("plant"); examine("painting"); examine("books");
  examine("clock"); examine("note"); examine("rug"); examine("chest");
  if (name === "cover" || name === "flood" || name === "win") {
    // open the first two locks of the chain so the tide is visibly in
    for (const kind of S.puzzle.chain.slice(0, name === "cover" ? 2 : 3)) {
      if (kind === "padlock") tryPadlock();
      if (kind === "keypad") { S.puzzle.code.forEach((d) => pressDigit(String(d))); pressDigit("ENT"); }
      if (kind === "dial") for (const sym of S.puzzle.dialOrder) {
        while (DIAL_SYMBOLS[S.dialIndex] !== sym) rotateDial(1);
        setDial();
      }
      if (S.tide === 1) examine("bottle");
    }
    S.keypadEntry = S.puzzle.code.slice(0, 2).join("");
    S.dialIndex = DIAL_SYMBOLS.indexOf(S.puzzle.dialOrder[0]);
    S.hover = "door";
    if (name === "win") { examine("door"); }
  }
  S.toast = ""; S.startedAt = performance.now() - 75400;
  if (S.screen === "win") S.elapsed = 75.4;
}
reset(S.seed);
if (params.get("test")) runSelfTest();
else if (params.get("shot")) stageShot(params.get("shot"));
requestAnimationFrame(frame);
window.TideboundVault = { S, reset, startGame, examine, tryPadlock, pressDigit, setDial, solveCurrent };
