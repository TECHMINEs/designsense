import { PDF, textWidth } from "./pdf.js";

const ZONES = {
  public:  { label: "Living & entertaining", fill: "#dfe5e6", edge: "#7f969c" },
  private: { label: "Bedrooms & study",      fill: "#efe1d3", edge: "#a98a6f" },
  service: { label: "Kitchen & service",     fill: "#f0d9cb", edge: "#ae7c65" },
  wet:     { label: "Washrooms",             fill: "#d9e6ec", edge: "#5f8ea2" },
  sacred:  { label: "Puja",                  fill: "#f3e4b8", edge: "#b08c2a" },
  leisure: { label: "Leisure",               fill: "#e3d8e1", edge: "#8a6584" },
  open:    { label: "Open to the sky",       fill: "#dfe9d6", edge: "#76935f" },
  vehicle: { label: "Parking",               fill: "#e5e3df", edge: "#8a8680" },
  core:    { label: "Stair & lift",          fill: "#e8e4de", edge: "#6f6a64" }
};

const ROOMS = {
  foyer:    { label: "Foyer",          w: 8,  d: 10, zone: "public",  floors: "ground" },
  drawing:  { label: "Drawing room",   w: 15, d: 16, zone: "public" },
  living:   { label: "Living room",    w: 16, d: 18, zone: "public" },
  dining:   { label: "Dining",         w: 14, d: 14, zone: "public" },
  lounge:   { label: "Family lounge",  w: 16, d: 16, zone: "public" },
  master:   { label: "Master bedroom", w: 15, d: 16, zone: "private", bath: [7, 10] },
  bedroom:  { label: "Bedroom",        w: 14, d: 15, zone: "private", bath: [7, 9] },
  guest:    { label: "Guest bedroom",  w: 13, d: 14, zone: "private", bath: [7, 8] },
  study:    { label: "Study",          w: 11, d: 12, zone: "private" },
  walkin:   { label: "Walk-in wardrobe", w: 7, d: 10, zone: "private" },
  kitchen:  { label: "Kitchen",        w: 12, d: 14, zone: "service" },
  utility:  { label: "Utility & wash", w: 6,  d: 8,  zone: "service", wet: true },
  store:    { label: "Store",          w: 6,  d: 8,  zone: "service" },
  staff:    { label: "Staff room",     w: 9,  d: 10, zone: "service", bath: [5, 7] },
  powder:   { label: "Powder room",    w: 5,  d: 7,  zone: "wet", wet: true },
  washroom: { label: "Washroom",       w: 7,  d: 9,  zone: "wet", wet: true },
  ensuite:  { label: "Attached bath",  w: 7,  d: 9,  zone: "wet", wet: true, hidden: true },
  puja:     { label: "Puja room",      w: 6,  d: 7,  zone: "sacred", once: true },
  theatre:  { label: "Home theatre",   w: 16, d: 22, zone: "leisure" },
  gym:      { label: "Gym",            w: 14, d: 16, zone: "leisure" },
  balcony:  { label: "Balcony",        w: 14, d: 5,  zone: "open" },
  terrace:  { label: "Terrace garden", w: 20, d: 16, zone: "open", floors: "top" },
  parking:  { label: "Parking",        w: 11, d: 18, zone: "vehicle", floors: "grade" }
};
const PALETTE = [
  ["public", ["foyer", "drawing", "living", "dining", "lounge"]],
  ["private", ["master", "bedroom", "guest", "study", "walkin"]],
  ["service", ["kitchen", "utility", "store", "staff"]],
  ["wet", ["washroom", "powder"]],
  ["sacred", ["puja"]],
  ["leisure", ["theatre", "gym"]],
  ["open", ["balcony", "terrace"]],
  ["vehicle", ["parking"]]
];
const BASEMENT_OK = new Set(["parking", "store", "theatre", "gym", "utility", "powder", "washroom", "staff"]);
const FLOOR_NAMES = ["Ground", "First", "Second", "Third"];
const FLOOR_CODE = { Basement: "B", Ground: "G", First: "1", Second: "2", Third: "3" };

const PRESETS = {
  family: { floors: 3, basement: false, plot: [45, 75], rooms: {
    Ground: ["foyer", "drawing", "dining", "kitchen", "puja", "powder", "guest", "parking"],
    First: ["master", "bedroom", "bedroom", "lounge", "balcony"],
    Second: ["bedroom", "study", "terrace"] } },
  joint: { floors: 4, basement: false, plot: [50, 80], rooms: {
    Ground: ["foyer", "drawing", "living", "dining", "kitchen", "puja", "powder", "guest", "utility", "parking"],
    First: ["master", "bedroom", "bedroom", "lounge", "balcony"],
    Second: ["master", "bedroom", "lounge", "balcony"],
    Third: ["gym", "store", "terrace"] } },
  villa: { floors: 3, basement: true, plot: [60, 90], rooms: {
    Basement: ["parking", "theatre", "gym", "store"],
    Ground: ["foyer", "living", "drawing", "dining", "kitchen", "puja", "powder", "guest", "utility"],
    First: ["master", "walkin", "bedroom", "bedroom", "lounge", "balcony"],
    Second: ["bedroom", "study", "terrace"] } }
};

const PLAN_FEATURES = new Set(["Lift", "Double-height lobby", "Vaastu planning", "Solar panels", "Swimming pool", "Modular kitchen", "Home automation"]);
const facingOptions = ["N", "S", "E", "W"];
const within = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
const safeId = (id) => typeof id === "string" && /^[a-zA-Z0-9_-]{1,42}$/.test(id);

function validPlan(plan) {
  if (!plan || !Array.isArray(plan.plot) || plan.plot.length !== 2 ||
      !within(plan.plot[0], 20, 120) || !within(plan.plot[1], 30, 150) ||
      !facingOptions.includes(plan.facing) || !Array.isArray(plan.features) ||
      plan.features.length > PLAN_FEATURES.size || !plan.features.every((feature) => PLAN_FEATURES.has(feature)) ||
      !Array.isArray(plan.floors) || !plan.floors.length || plan.floors.length > 5) return false;
  const hasBasement = plan.floors[0]?.name === "Basement";
  if (hasBasement && plan.floors.length === 1) return false;
  const ids = new Set();
  return plan.floors.every((floor, i) => {
    if (!floor || !safeId(floor.id) || ids.has(floor.id) ||
        floor.name !== (hasBasement && i === 0 ? "Basement" : FLOOR_NAMES[i - Number(hasBasement)]) ||
        !Array.isArray(floor.rooms) || floor.rooms.length > 120) return false;
    ids.add(floor.id);
    return floor.rooms.every((room) => {
      if (!room || !safeId(room.id) || ids.has(room.id) || !Object.hasOwn(ROOMS, room.type) ||
          !within(room.w, 1, 150) || !within(room.d, 1, 150) ||
          !((room.x === null && room.y === null) ||
            (within(room.x, 0, 150) && within(room.y, 0, 150)))) return false;
      ids.add(room.id);
      return room.parent == null || (safeId(room.parent) &&
        floor.rooms.some((parent) => parent?.id === room.parent && !parent.parent && parent !== room));
    });
  });
}

function createStore(initial) {
  let state = initial;
  const subs = new Set(), past = [], future = [];
  return {
    get: () => state,
    set(next, { record = true } = {}) {
      const value = typeof next === "function" ? next(state) : next;
      if (value === state) return;
      if (record) { past.push(state); if (past.length > 60) past.shift(); future.length = 0; }
      state = value;
      subs.forEach((fn) => fn(state));
    },
    undo() { if (!past.length) return; future.push(state); state = past.pop(); subs.forEach((fn) => fn(state)); },
    redo() { if (!future.length) return; past.push(state); state = future.pop(); subs.forEach((fn) => fn(state)); },
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); }
  };
}

let uid = 0;
const newId = () => `r${Date.now().toString(36)}${(uid++).toString(36)}`;

const area = (r) => r.w * r.d;
const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.d && b.y < a.y + a.d;
function sharedWall(a, b) {
  const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const oy = Math.min(a.y + a.d, b.y + b.d) - Math.max(a.y, b.y);
  if ((a.x + a.w === b.x || b.x + b.w === a.x) && oy > 0) return oy;
  if ((a.y + a.d === b.y || b.y + b.d === a.y) && ox > 0) return ox;
  return 0;
}
const isWet = (r) => !!(ROOMS[r.type] && (ROOMS[r.type].wet || ROOMS[r.type].zone === "wet"));
const placed = (r) => r.x !== null && r.x !== undefined;

function site(s) {
  const [fw, fd] = s.plot;
  const front = fd >= 60 ? 10 : 6, rear = 5, side = fw >= 40 ? 4 : 0;
  const along = s.facing === "N" || s.facing === "S";
  const W = along ? fw : fd, D = along ? fd : fw;
  let px, py, pw, pd;
  if (s.facing === "S") { px = side; py = rear; pw = fw - 2 * side; pd = fd - front - rear; }
  if (s.facing === "N") { px = side; py = front; pw = fw - 2 * side; pd = fd - front - rear; }
  if (s.facing === "E") { px = rear; py = side; pw = fd - front - rear; pd = fw - 2 * side; }
  if (s.facing === "W") { px = front; py = side; pw = fd - front - rear; pd = fw - 2 * side; }
  return { W, D, plate: { x: px, y: py, w: pw, d: pd }, setbacks: { front, rear, side } };
}

function anchors(st, facing) {
  const p = st.plate, x0 = p.x, y0 = p.y, x1 = p.x + p.w, y1 = p.y + p.d;
  const pts = { NE: [x1, y0], NW: [x0, y0], SE: [x1, y1], SW: [x0, y1], C: [(x0 + x1) / 2, (y0 + y1) / 2] };
  const edge = { N: [(x0 + x1) / 2, y0], S: [(x0 + x1) / 2, y1], E: [x1, (y0 + y1) / 2], W: [x0, (y0 + y1) / 2] };
  const opposite = { N: "S", S: "N", E: "W", W: "E" };
  pts.ROAD = edge[facing];
  pts.REAR = edge[opposite[facing]];
  return pts;
}

function core(s, st) {
  const p = st.plate, lift = s.features.includes("Lift");
  const run = lift ? 16 : 10, width = 14;
  if (s.facing === "N" || s.facing === "S") return { id: "core", type: "core", x: p.x, y: Math.round(p.y + p.d / 2 - run / 2), w: width, d: run, lift, vertical: true };
  return { id: "core", type: "core", x: Math.round(p.x + p.w / 2 - run / 2), y: p.y, w: run, d: width, lift, vertical: false };
}

function coreParts(c) {
  const treads = [];
  if (c.vertical) {
    for (let k = 1; k < 8; k++) { const y = c.y + (10 / 8) * k; treads.push({ x1: c.x, x2: c.x + c.w, y1: y, y2: y }); }
    return { treads, lift: c.lift ? { x: c.x + c.w / 2 - 2.6, y: c.y + 10.6, width: 5.2, height: 4.8 } : null, label: [c.x + c.w / 2, c.y + 5] };
  }
  for (let k = 1; k < 8; k++) { const x = c.x + (10 / 8) * k; treads.push({ x1: x, x2: x, y1: c.y, y2: c.y + c.d }); }
  return { treads, lift: c.lift ? { x: c.x + 10.6, y: c.y + c.d / 2 - 2.6, width: 4.8, height: 5.2 } : null, label: [c.x + 5, c.y + c.d / 2] };
}

function floorIndex(s, floorId) { return s.floors.findIndex((f) => f.id === floorId); }
function aboveGround(s) { return s.floors.filter((f) => f.name !== "Basement"); }

function blockReason(s, type, floor) {
  const def = ROOMS[type];
  const ag = aboveGround(s), top = ag[ag.length - 1];
  if (floor.name === "Basement" && !BASEMENT_OK.has(type)) return "Basements suit parking, storage, a theatre or a gym, not habitable rooms.";
  if (def.floors === "grade" && !(floor.name === "Ground" || floor.name === "Basement")) return "Parking belongs at ground level or in the basement.";
  if (def.floors === "ground" && floor.name !== "Ground") return "The foyer is the arrival, so it stays on the ground floor.";
  if (def.floors === "top" && (floor !== top || ag.length < 2)) return "A terrace garden sits on the uppermost floor, open to the sky.";
  if (def.once) {
    const other = s.floors.find((f) => f.rooms.some((r) => r.type === type));
    if (other) return `One ${def.label.toLowerCase()} is customary, and it is already on the ${other.name.toLowerCase()} floor.`;
  }
  return null;
}

function conflicts(s, floor, rect, room, others) {
  const sacred = room.type === "puja", wet = isWet(room);
  if (!sacred && !wet) return null;
  for (const o of others) {
    if (!placed(o)) continue;
    if ((sacred && isWet(o)) || (wet && o.type === "puja")) {
      if (sharedWall(rect, o) >= 2) return "A puja room should never share a wall with a washroom.";
    }
  }
  const i = floorIndex(s, floor.id);
  for (const j of [i - 1, i + 1]) {
    const f = s.floors[j];
    if (!f) continue;
    for (const o of f.rooms) {
      if (!placed(o)) continue;
      if ((sacred && isWet(o)) || (wet && o.type === "puja")) {
        if (overlaps(rect, o)) return `This would sit ${j < i ? "above" : "below"} the ${sacred ? ROOMS[o.type].label.toLowerCase() : "puja room"} on the ${f.name.toLowerCase()} floor.`;
      }
    }
  }
  return null;
}

function fits(st, rect, coreRect, others) {
  const p = st.plate;
  if (rect.x < p.x || rect.y < p.y || rect.x + rect.w > p.x + p.w || rect.y + rect.d > p.y + p.d) return false;
  if (overlaps(rect, coreRect)) return false;
  return !others.some((o) => placed(o) && overlaps(rect, o));
}

function anchorFor(s, floor, room, st, A) {
  const vaastu = s.features.includes("Vaastu planning");
  const t = room.type;
  if (t === "ensuite") return null;
  if (t === "puja") return A.NE;
  if (isWet(room)) {
    const below = s.floors[floorIndex(s, floor.id) - 1];
    const wetBelow = below && below.rooms.find((o) => placed(o) && isWet(o));
    return wetBelow ? [wetBelow.x + wetBelow.w / 2, wetBelow.y + wetBelow.d / 2] : A.NW;
  }
  if (t === "kitchen") return vaastu ? A.SE : A.C;
  if (t === "dining") {
    const k = floor.rooms.find((o) => o.type === "kitchen" && placed(o));
    return k ? [k.x + k.w / 2, k.y + k.d / 2] : A.C;
  }
  if (t === "master") return vaastu ? A.SW : A.REAR;
  if (["drawing", "living", "foyer", "balcony", "parking"].includes(t)) return A.ROAD;
  if (["bedroom", "guest", "study", "walkin", "theatre", "gym", "terrace", "lounge"].includes(t)) return A.REAR;
  return A.C;
}

function contact(r, st, coreRect, others) {
  const p = st.plate;
  let c = 0;
  if (r.x === p.x || r.x + r.w === p.x + p.w) c += r.d;
  if (r.y === p.y || r.y + r.d === p.y + p.d) c += r.w;
  c += sharedWall(r, coreRect);
  for (const o of others) if (placed(o)) c += sharedWall(r, o);
  return c;
}

let pack = 0.22;

function findSpot(s, floor, room, st, coreRect, A, near, child) {
  const p = st.plate;
  const others = floor.rooms.filter((o) => o.id !== room.id);
  const target = near || anchorFor(s, floor, room, st, A) || A.C;
  const parent = room.parent && floor.rooms.find((o) => o.id === room.parent);
  const orients = room.w === room.d ? [[room.w, room.d]] : [[room.w, room.d], [room.d, room.w]];
  const span = Math.hypot(p.w, p.d);
  const below = isWet(room) ? (s.floors[floorIndex(s, floor.id) - 1]?.rooms || []).filter((o) => placed(o) && (isWet(o) || ROOMS[o.type].zone === "service")) : [];
  const cands = [];
  for (const [w, d] of orients) {
    for (let y = p.y; y + d <= p.y + p.d; y++) {
      for (let x = p.x; x + w <= p.x + p.w; x++) {
        const r = { x, y, w, d };
        if (!fits(st, r, coreRect, others)) continue;
        const touch = contact(r, st, coreRect, others);
        let score;
        if (parent) {
          const wall = sharedWall(r, parent);
          if (wall < Math.min(4, w, d)) continue;
          score = Math.hypot(x + w / 2 - target[0], y + d / 2 - target[1]) / span - touch * 0.02;
        } else {
          score = Math.hypot(x + w / 2 - target[0], y + d / 2 - target[1]) / span - touch / (2 * (w + d)) * pack;
        }
        if (w !== room.w) score += 0.01;
        if (below.length && below.some((o) => overlaps(o, r))) score -= parent ? 0.6 : 0.15;
        cands.push([score, r]);
      }
    }
  }
  cands.sort((a, b) => a[0] - b[0]);
  for (const [, r] of cands) {
    if (conflicts(s, floor, r, room, others)) continue;
    if (child && !childFits(st, coreRect, others, r, child)) continue;
    return r;
  }
  return null;
}

function childFits(st, coreRect, others, r, child) {
  const p = st.plate;
  for (const [w, d] of [[child.w, child.d], [child.d, child.w]]) {
    const spots = [];
    for (let x = r.x - w + 4; x <= r.x + r.w - 4; x++) { spots.push({ x, y: r.y - d, w, d }, { x, y: r.y + r.d, w, d }); }
    for (let y = r.y - d + 4; y <= r.y + r.d - 4; y++) { spots.push({ x: r.x - w, y, w, d }, { x: r.x + r.w, y, w, d }); }
    for (const c of spots) {
      if (c.x < p.x || c.y < p.y || c.x + c.w > p.x + p.w || c.y + c.d > p.y + p.d) continue;
      if (overlaps(c, coreRect) || others.some((o) => placed(o) && overlaps(c, o))) continue;
      return true;
    }
  }
  return false;
}

const ARRANGE_ORDER = ["puja", "washroom", "powder", "utility", "kitchen", "dining", "parking", "foyer", "drawing", "living", "lounge",
  "master", "bedroom", "guest", "staff", "study", "walkin", "theatre", "gym", "store", "balcony", "terrace"];

function arrangeFloor(s, floor) {
  let best = null;
  for (const [weight, bySize] of [[0.22, false], [0.55, false], [1.1, false], [1.1, true]]) {
    pack = weight;
    const out = arrangeFloorOnce(s, floor, bySize);
    const loose = out.rooms.filter((r) => !placed(r)).length;
    if (!best || loose < best.loose) best = { out, loose };
    if (!loose) break;
  }
  pack = 0.22;
  return best.out;
}

function arrangeFloorOnce(s, floor, bySize = false) {
  const st = site(s), A = anchors(st, s.facing), coreRect = core(s, st);
  const withKids = (r) => area(r) + floor.rooms.filter((o) => o.parent === r.id).reduce((t, o) => t + area(o), 0);
  const rank = (r) => (r.type === "puja" ? -1 : 0);
  const parents = floor.rooms.filter((r) => !r.parent).sort((a, b) => bySize
    ? rank(a) - rank(b) || withKids(b) - withKids(a)
    : ARRANGE_ORDER.indexOf(a.type) - ARRANGE_ORDER.indexOf(b.type));
  const work = { ...floor, rooms: [] };
  const ctx = { ...s, floors: s.floors.map((f) => (f.id === floor.id ? work : f)) };
  for (const r of parents) {
    const room = { ...r, x: null, y: null };
    work.rooms.push(room);
    const kids = floor.rooms.filter((o) => o.parent === r.id);
    const spot = findSpot(ctx, work, room, st, coreRect, A, null, kids[0]) || (kids.length ? findSpot(ctx, work, room, st, coreRect, A) : null);
    if (spot) Object.assign(room, spot);
    for (const c of kids) {
      const child = { ...c, x: null, y: null };
      work.rooms.push(child);
      if (placed(room)) {
        const cs = findSpot(ctx, work, child, st, coreRect, A, A.NW);
        if (cs) Object.assign(child, cs);
      }
    }
  }
  return work;
}

function analyse(s) {
  const st = site(s), coreRect = core(s, st), plateArea = st.plate.w * st.plate.d;
  const vaastu = s.features.includes("Vaastu planning");
  const issues = [];
  const add = (level, floor, text) => issues.push({ level, floor: floor ? floor.name : null, text });
  const quad = (r) => {
    const cx = r.x + r.w / 2, cy = r.y + r.d / 2, mx = st.plate.x + st.plate.w / 2, my = st.plate.y + st.plate.d / 2;
    return (cy < my ? "N" : "S") + (cx < mx ? "W" : "E");
  };
  const floors = s.floors.map((f, i) => {
    const rooms = f.rooms.filter(placed);
    const used = rooms.reduce((a, r) => a + area(r), 0) + area(coreRect);
    for (const r of f.rooms.filter((o) => !placed(o))) add("error", f, `${ROOMS[r.type].label} doesn't fit on the ${f.name.toLowerCase()} floor. Make it smaller, or move it to another floor.`);
    for (const a of rooms) for (const b of rooms) {
      if (a.id < b.id && ((a.type === "puja" && isWet(b)) || (b.type === "puja" && isWet(a))) && sharedWall(a, b) >= 2) add("error", f, "The puja room shares a wall with a washroom. Move one of them.");
      if (a.id < b.id && ((a.type === "kitchen" && isWet(b) && b.type !== "utility") || (b.type === "kitchen" && isWet(a) && a.type !== "utility")) && sharedWall(a, b) >= 2) add("advice", f, "The kitchen shares a wall with a washroom. Most families prefer them apart.");
    }
    const up = s.floors[i + 1];
    if (up) {
      for (const w of up.rooms.filter((r) => placed(r) && r.type === "puja")) {
        if (rooms.some((r) => isWet(r) && overlaps(r, w))) add("error", up, `The puja room sits directly above a washroom on the ${f.name.toLowerCase()} floor.`);
      }
      for (const pj of rooms.filter((r) => r.type === "puja")) {
        const wet = up.rooms.find((r) => placed(r) && isWet(r) && overlaps(r, pj));
        if (wet) add("error", up, `The ${ROOMS[wet.type].label.toLowerCase()} sits directly above the puja room on the ${f.name.toLowerCase()} floor.`);
      }
    }
    if (i > 0) {
      const below = s.floors[i - 1].rooms.filter(placed);
      const lonely = rooms.filter((r) => isWet(r) && !below.some((b) => (isWet(b) || ROOMS[b.type].zone === "service") && overlaps(b, r)));
      if (lonely.length && below.length && s.floors[i - 1].name !== "Basement") add("advice", f, `${lonely.length === 1 ? ROOMS[lonely[0].type].label : `${lonely.length} wet rooms`} on the ${f.name.toLowerCase()} floor ${lonely.length === 1 ? "isn't" : "aren't"} above another wet room. Stacking them keeps the plumbing short.`);
    }
    const k = rooms.find((r) => r.type === "kitchen"), d = rooms.find((r) => r.type === "dining");
    if (k && d && !sharedWall(k, d)) add("advice", f, "Dining reads best right beside the kitchen.");
    const beds = rooms.filter((r) => ROOMS[r.type].zone === "private" && ROOMS[r.type].bath);
    const park = rooms.find((r) => r.type === "parking");
    if (park && beds.some((b) => sharedWall(b, park))) add("advice", f, "A bedroom backs onto the parking. A store or service room makes a quieter buffer.");
    if (f.name === "Ground" && rooms.some((r) => ["drawing", "living"].includes(r.type)) && !rooms.some((r) => r.type === "powder" || r.type === "washroom")) add("advice", f, "Guests will need a powder room on the ground floor.");
    if (vaastu) {
      for (const r of rooms) {
        const q = quad(r);
        if (r.type === "puja" && q !== "NE") add("advice", f, "Vaastu places the puja room in the north-east.");
        if (r.type === "kitchen" && q !== "SE") add("advice", f, "Vaastu prefers the kitchen in the south-east.");
        if (r.type === "master" && q !== "SW") add("advice", f, "Vaastu prefers the master bedroom in the south-west.");
      }
    }
    return { floor: f, used, plateArea, pct: used / plateArea, rooms };
  });
  const built = floors.reduce((a, f) => a + f.rooms.filter((r) => ROOMS[r.type].zone !== "open").reduce((x, r) => x + area(r), 0) + area(coreRect), 0);
  return { st, coreRect, floors, issues, built };
}

const ft = (n) => `${Math.round(n)}'`;
const dims = (r) => `${ft(r.w)} × ${ft(r.d)}`;
const fmt = (n) => Math.round(n).toLocaleString("en-IN");
const sqyd = (s) => Math.round((s.plot[0] * s.plot[1]) / 9);
const floorsLabel = (s) => {
  const n = aboveGround(s).length;
  return (n === 1 ? "Ground only" : `G + ${n - 1}`) + (s.floors.some((f) => f.name === "Basement") ? " + basement" : "");
};
const reduceMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const tween = (target, vars) => { if (window.gsap && !reduceMotion) return window.gsap.to(target, vars); };
const from = (target, vars) => { if (window.gsap && !reduceMotion) return window.gsap.from(target, vars); };
const SVGNS = "http://www.w3.org/2000/svg";
const el = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
};
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function makeRoom(type, floor) {
  const def = ROOMS[type];
  const room = { id: newId(), type, w: def.w, d: def.d, x: null, y: null };
  const list = [room];
  if (def.bath) list.push({ id: newId(), type: "ensuite", parent: room.id, w: def.bath[0], d: def.bath[1], x: null, y: null });
  return list;
}

function buildPreset(key, base) {
  const p = PRESETS[key];
  const floors = [];
  if (p.basement) floors.push({ id: "fB", name: "Basement", rooms: [] });
  for (let i = 0; i < p.floors; i++) floors.push({ id: `f${i}`, name: FLOOR_NAMES[i], rooms: [] });
  let s = { ...base, plot: p.plot, floors, active: floors.find((f) => f.name === "Ground").id, selected: null };
  for (const f of s.floors) {
    for (const type of p.rooms[f.name] || []) {
      const rooms = makeRoom(type, f);
      s = { ...s, floors: s.floors.map((x) => (x.id === f.id ? { ...x, rooms: [...x.rooms, ...rooms] } : x)) };
    }
  }
  return arrangeAll(s);
}

function arrangeAll(s) {
  let out = s;
  const order = [...s.floors].sort((a, b) => (a.name === "Basement") - (b.name === "Basement") || floorIndex(s, a.id) - floorIndex(s, b.id));
  for (const f of order) {
    const cur = out.floors.find((x) => x.id === f.id);
    const next = arrangeFloor(out, cur);
    out = { ...out, floors: out.floors.map((x) => (x.id === f.id ? next : x)) };
  }
  return out;
}

function exportPDF(s, form) {
  const a = analyse(s), doc = new PDF();
  const PLUM = "#7a2e5c", INK = "#1c1a1b", MUTED = "#6a6563", LINE = "#cfcac4";
  const d = new FormData(form);
  const name = (d.get("name") || "").toString().trim();
  const type = (d.get("type") || "New home").toString();
  const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const message = (d.get("message") || "").toString().trim().slice(0, 600);
  const firstRows = 13, continuationRows = 36;
  let total = 1 + Number(Boolean(message)) + s.floors.reduce((count, floor) =>
    count + 1 + Math.ceil(Math.max(0, floor.rooms.length - firstRows) / continuationRows), 0);
  let page = 1;
  const footer = (n) => {
    doc.line(16, 279, 194, 279, { stroke: LINE, lw: 0.3 });
    doc.text("D.S. Design Sense LLP  ·  D.S. Towers, 11/7 Mile Stone, Delhi–Mathura Road, Faridabad 121003", 16, 284, { size: 6.5, color: MUTED });
    doc.text("+91 129 419 9722  ·  info@designsense.co.in  ·  An indicative brief: sizes are approximate, subject to survey, bylaws and design.", 16, 288.5, { size: 6.5, color: MUTED });
    doc.text(`Sheet ${n} of ${total}`, 194, 284, { size: 7, bold: true, color: INK, align: "right" });
  };
  const band = (title, sheet) => {
    doc.rect(0, 0, 210, 26, { fill: PLUM });
    doc.text("D.S. DESIGN SENSE LLP", 16, 12, { size: 12, bold: true, color: "#ffffff", spacing: 0.6 });
    doc.text("Architects  |  Interior Designers  |  Project Managers", 16, 18.5, { size: 7.5, color: "#efe2ea" });
    doc.text(title.toUpperCase(), 194, 12, { size: 8.5, bold: true, color: "#ffffff", align: "right", spacing: 0.8 });
    doc.text(sheet, 194, 18.5, { size: 7.5, color: "#efe2ea", align: "right" });
  };

  doc.page();
  band("Project brief", today);
  const introY = doc.para(name ? `A brief for ${name}` : "A project brief", 16, 44, 178, { size: 18, bold: true, color: INK });
  doc.text(`${type}  ·  ${s.plot[0]}' × ${s.plot[1]}' plot  ·  ${floorsLabel(s)}`, 16, introY + 1, { size: 10, color: MUTED });
  const feats = s.features;
  const rows = [
    ["Project", type],
    ["Plot", `${s.plot[0]}' frontage × ${s.plot[1]}' depth, about ${sqyd(s)} sq yd, road to the ${({ N: "north", S: "south", E: "east", W: "west" })[s.facing]}`],
    ["Setbacks assumed", `Front ${a.st.setbacks.front}', rear ${a.st.setbacks.rear}', sides ${a.st.setbacks.side}'`],
    ["Floors", floorsLabel(s)],
    ["Built-up area", `About ${fmt(a.built)} sq ft, excluding open terraces and balconies`],
    ["Wish list", feats.length ? feats.join(", ") : "To discuss"],
    ["Stage", (d.get("stage") || "To discuss").toString()],
    ["Site", (d.get("location") || "").toString().trim() || "To confirm"],
    ["Contact", [name, (d.get("phone") || "").toString().trim(), (d.get("email") || "").toString().trim()].filter(Boolean).join("  ·  ") || "To add"]
  ];
  let y = introY + 12;
  doc.text("THE BRIEF", 16, y, { size: 7.5, bold: true, color: PLUM, spacing: 1 }); y += 5;
  for (const [k, v] of rows) {
    doc.line(16, y - 3.6, 194, y - 3.6, { stroke: LINE, lw: 0.2 });
    doc.text(k, 16, y + 0.6, { size: 8.5, bold: true, color: INK });
    y = doc.para(v, 62, y + 0.6, 132, { size: 8.5, color: INK }) + 2.2;
  }
  y += 6;
  doc.text("FLOOR BY FLOOR", 16, y, { size: 7.5, bold: true, color: PLUM, spacing: 1 }); y += 5;
  doc.rect(16, y - 3.8, 178, 6, { fill: "#f1eef0" });
  [["Floor", 18, "left"], ["Rooms", 46, "left"], ["Used / plate (sq ft)", 168, "right"], ["Coverage", 192, "right"]].forEach(([t, x, al]) => doc.text(t, x, y, { size: 7.5, bold: true, color: INK, align: al }));
  y += 6;
  for (const f of a.floors) {
    const names = f.rooms.filter((r) => r.type !== "ensuite").map((r) => ROOMS[r.type].label);
    const counts = names.reduce((m, n) => ((m[n] = (m[n] || 0) + 1), m), {});
    const list = Object.entries(counts).map(([n, c]) => (c > 1 ? `${c} × ${n}` : n)).join(", ") || "Nothing planned yet";
    doc.text(`${f.floor.name}`, 18, y, { size: 8.5, bold: true, color: INK });
    const yy = doc.para(list, 46, y, 86, { size: 8, color: INK });
    doc.text(`${fmt(f.used)} / ${fmt(f.plateArea)}`, 168, y, { size: 8.5, color: INK, align: "right" });
    doc.text(`${Math.round(f.pct * 100)}%`, 192, y, { size: 8.5, bold: true, color: f.pct > 0.95 ? PLUM : INK, align: "right" });
    y = Math.max(yy, y + 4.6) + 1.4;
    doc.line(16, y - 3.4, 194, y - 3.4, { stroke: LINE, lw: 0.2 });
    if (y > 228) break;
  }
  if (a.issues.length && y < 250) {
    y += 5;
    doc.text("NOTES FOR THE FIRST MEETING", 16, y, { size: 7.5, bold: true, color: PLUM, spacing: 1 }); y += 5;
    for (const is of a.issues.slice(0, 8)) {
      if (y > 272) break;
      doc.rect(16, y - 2.6, 1.6, 1.6, { fill: is.level === "error" ? PLUM : "#b8b1a8" });
      y = doc.para(`${is.floor ? `${is.floor}: ` : ""}${is.text}`, 20, y, 172, { size: 8, color: INK }) + 1.2;
    }
  }
  const tall = message.split("\n").reduce((n, line) => n + Math.max(1, Math.ceil(line.length / 88)), 0) * 5;
  const together = message && y + 14 + tall < 272;
  if (together) {
    total -= 1; y += 6;
    doc.text("IN YOUR WORDS", 16, y, { size: 7.5, bold: true, color: PLUM, spacing: 1 });
    doc.para(message, 16, y + 6, 178, { size: 9.5, color: INK });
  }
  footer(page++);
  if (message && !together) {
    doc.page();
    band("Project notes", today);
    doc.text("In your words", 16, 44, { size: 19, bold: true, color: INK });
    doc.para(message, 16, 56, 178, { size: 10, color: INK });
    footer(page++);
  }

  s.floors.forEach((f, fi) => {
    doc.page();
    const code = FLOOR_CODE[f.name];
    band(`${f.name} floor plan`, `Sheet ${code}-01  ·  N.T.S.`);
    const fa = a.floors[fi];
    doc.text(`${f.name} floor`, 16, 40, { size: 18, bold: true, color: INK });
    doc.text(`${fmt(fa.used)} of ${fmt(fa.plateArea)} sq ft floor plate in use (${Math.round(fa.pct * 100)}%)`, 16, 46.5, { size: 8.5, color: MUTED });

    const st = a.st, boxX = 16, boxY = 52, boxW = 178, boxH = 118;
    const sc = Math.min(boxW / (st.W + 14), boxH / (st.D + 14));
    const ox = boxX + (boxW - st.W * sc) / 2, oy = boxY + (boxH - st.D * sc) / 2;
    const X = (v) => ox + v * sc, Y = (v) => oy + v * sc;
    const road = { N: [0, -6, st.W, 4], S: [0, st.D + 2, st.W, 4], E: [st.W + 2, 0, 4, st.D], W: [-6, 0, 4, st.D] }[s.facing];
    doc.rect(X(road[0]), Y(road[1]), road[2] * sc, road[3] * sc, { fill: "#e9e6e2" });
    const rl = { N: [st.W / 2, -3.4], S: [st.W / 2, st.D + 4.6], E: [st.W + 4, st.D / 2], W: [-4, st.D / 2] }[s.facing];
    doc.text("ROAD", X(rl[0]), Y(rl[1]) + 1, { size: 6.5, bold: true, color: MUTED, align: "center", spacing: 1 });
    doc.rect(X(0), Y(0), st.W * sc, st.D * sc, { stroke: "#8f8a85", lw: 0.25, dash: [1.4, 1] });
    const p = st.plate;
    doc.rect(X(p.x), Y(p.y), p.w * sc, p.d * sc, { fill: "#fbfaf8", stroke: INK, lw: 0.45 });
    const c = a.coreRect;
    doc.rect(X(c.x), Y(c.y), c.w * sc, c.d * sc, { fill: ZONES.core.fill, stroke: ZONES.core.edge, lw: 0.3 });
    const cp = coreParts(c);
    for (const t of cp.treads) doc.line(X(t.x1), Y(t.y1), X(t.x2), Y(t.y2), { stroke: "#a39d96", lw: 0.15 });
    if (cp.lift) doc.rect(X(cp.lift.x), Y(cp.lift.y), cp.lift.width * sc, cp.lift.height * sc, { fill: "#d8d2ca" });
    doc.text("STAIR", X(cp.label[0]), Y(cp.label[1]) + 1, { size: 5.5, bold: true, color: MUTED, align: "center" });
    const listed = f.rooms.filter(placed);
    listed.forEach((r, k) => {
      const z = ZONES[ROOMS[r.type].zone];
      doc.rect(X(r.x), Y(r.y), r.w * sc, r.d * sc, { fill: z.fill, stroke: z.edge, lw: 0.35 });
      const cx = X(r.x + r.w / 2), cy = Y(r.y + r.d / 2), wmm = r.w * sc;
      const label = `${code}${k + 1}`;
      if (wmm > 12 && r.d * sc > 9) {
        const nm = ROOMS[r.type].label;
        const size = Math.min(7, Math.max(4.6, wmm / 4.2));
        const fitName = textWidth(nm, size, true) < wmm - 2 ? nm : label;
        doc.text(fitName, cx, cy - 0.6, { size, bold: true, color: INK, align: "center" });
        doc.text(dims(r), cx, cy + size * 0.42, { size: size * 0.82, color: MUTED, align: "center" });
      } else {
        doc.text(label, cx, cy + 1, { size: 4.6, bold: true, color: INK, align: "center" });
      }
    });
    const nx = boxX + boxW - 6, ny = boxY + 6;
    doc.poly([[nx, ny - 4], [nx + 2.4, ny + 3], [nx, ny + 1.6], [nx - 2.4, ny + 3]], { fill: INK });
    doc.text("N", nx, ny - 5.4, { size: 6.5, bold: true, color: INK, align: "center" });
    const sbY = boxY + boxH - 2;
    doc.rect(boxX, sbY - 1.6, 10 * sc, 1.6, { fill: INK }); doc.rect(boxX + 10 * sc, sbY - 1.6, 10 * sc, 1.6, { stroke: INK, lw: 0.25 });
    doc.text("0", boxX, sbY + 2.6, { size: 5.5, color: MUTED }); doc.text("10'", boxX + 10 * sc, sbY + 2.6, { size: 5.5, color: MUTED, align: "center" }); doc.text("20'", boxX + 20 * sc, sbY + 2.6, { size: 5.5, color: MUTED, align: "center" });

    const all = [...listed, ...f.rooms.filter((room) => !placed(room))];
    const drawSchedule = (start, end, y) => {
      doc.text("ROOM SCHEDULE", 16, y, { size: 7.5, bold: true, color: PLUM, spacing: 1 });
      y += 5;
      doc.rect(16, y - 3.8, 178, 6, { fill: "#f1eef0" });
      [["No.", 18, "left"], ["Room", 32, "left"], ["Zone", 96, "left"], ["Size", 152, "right"], ["Area (sq ft)", 192, "right"]].forEach(([t, x, align]) =>
        doc.text(t, x, y, { size: 7.5, bold: true, color: INK, align }));
      y += 6;
      if (!all.length) { doc.text("No rooms planned on this floor yet.", 18, y, { size: 8.5, color: MUTED }); y += 6; }
      for (let i = start; i < end; i++) {
        const room = all[i];
        if (i % 2) doc.rect(16, y - 3.8, 178, 5.6, { fill: "#faf9f7" });
        const parent = room.parent && f.rooms.find((other) => other.id === room.parent);
        const label = ROOMS[room.type].label + (parent ? ` (to ${ROOMS[parent.type].label.toLowerCase()})` : "") +
          (placed(room) ? "" : " · to place");
        doc.text(placed(room) ? `${code}${i + 1}` : "–", 18, y, { size: 8, bold: true, color: INK });
        doc.text(label, 32, y, { size: 8, color: INK });
        doc.text(ZONES[ROOMS[room.type].zone].label, 96, y, { size: 8, color: MUTED });
        doc.text(dims(room), 152, y, { size: 8, color: INK, align: "right" });
        doc.text(fmt(area(room)), 192, y, { size: 8, color: INK, align: "right" });
        y += 5.6;
      }

      if (end < all.length) {
        doc.text("Room schedule continues on the next sheet.", 18, y + 1, { size: 8, color: MUTED });
        return;
      }
      doc.line(16, y - 3.4, 194, y - 3.4, { stroke: INK, lw: 0.3 });
      doc.text("Stair core", 32, y + 0.6, { size: 8, color: MUTED });
      doc.text(dims(a.coreRect), 152, y + 0.6, { size: 8, color: MUTED, align: "right" });
      doc.text(fmt(area(a.coreRect)), 192, y + 0.6, { size: 8, color: MUTED, align: "right" });
      doc.text("Total in use", 32, y + 6.2, { size: 8.5, bold: true, color: INK });
      doc.text(fmt(fa.used), 192, y + 6.2, { size: 8.5, bold: true, color: INK, align: "right" });

      y += 13;
      for (const issue of a.issues.filter((item) => item.floor === f.name).slice(0, 4)) {
        if (y > 266) break;
        doc.rect(16, y - 2.6, 1.6, 1.6, { fill: issue.level === "error" ? PLUM : "#b8b1a8" });
        y = doc.para(issue.text, 20, y, 172, { size: 7.5, color: INK }) + 0.8;
      }
    };

    drawSchedule(0, Math.min(firstRows, all.length), 180);
    footer(page++);
    for (let start = firstRows; start < all.length; start += continuationRows) {
      doc.page();
      band(`${f.name} room schedule`, "Continued");
      drawSchedule(start, Math.min(start + continuationRows, all.length), 43);
      footer(page++);
    }
  });
  const slug = (name || "project").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  doc.save(`design-sense-brief-${slug}.pdf`);
}

function init() {
  const root = document.querySelector("[data-bb]");
  if (!root) return;
  const form = document.getElementById("briefForm");
  const $ = (sel) => root.querySelector(sel);
  const touch = matchMedia("(hover: none)").matches;
  const ui = {
    tabs: $(".bb-tabs"), palette: $(".bb-palette"), plan: $(".bb-plan"), iso: $(".bb-iso"), stage: $(".bb-stage"),
    issues: $(".bb-issues"), inspector: $(".bb-inspector"), stats: $(".bb-stats"), toast: $(".bb-toast"),
    floorName: root.querySelectorAll("[data-bb-floor]"), legend: $(".bb-legend"), tray: $(".bb-tray"), hint: $(".bb-hint"), studio: $(".bb-studio")
  };

  const blank = {
    plot: [40, 70], facing: "E", features: ["Vaastu planning"], view: "plan",
    floors: [{ id: "f0", name: "Ground", rooms: [] }, { id: "f1", name: "First", rooms: [] }, { id: "f2", name: "Second", rooms: [] }],
    active: "f0", selected: null
  };
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem("ds-brief-v2") || "null"); } catch (e) { saved = null; }
  const store = createStore(validPlan(saved) ? {
    ...blank, ...saved,
    active: saved.floors.some((floor) => floor.id === saved.active) ? saved.active : saved.floors[0].id,
    view: ["plan", "iso", "model"].includes(saved.view) ? saved.view : "plan",
    selected: null
  } : buildPreset("family", blank));

  const syncForm = (s) => {
    form.elements.frontage.value = s.plot[0]; form.elements.depth.value = s.plot[1];
    const f = form.querySelector(`input[name=facing][value="${s.facing}"]`); if (f) f.checked = true;
    form.querySelectorAll("input[name=feature]").forEach((i) => { i.checked = s.features.includes(i.value); });
    form.elements.basement.checked = s.floors.some((x) => x.name === "Basement");
    const bl = form.querySelector('label[for="bsmt"]');
    if (bl) bl.textContent = form.elements.basement.checked ? "Remove the basement" : "Add a basement";
  };
  syncForm(store.get());

  const toast = (text) => {
    ui.toast.textContent = text; ui.toast.classList.add("on");
    clearTimeout(toast.t); toast.t = setTimeout(() => ui.toast.classList.remove("on"), 3600);
  };
  const activeFloor = (s) => s.floors.find((f) => f.id === s.active) || s.floors[0];
  const updateFloor = (s, id, fn) => ({ ...s, floors: s.floors.map((f) => (f.id === id ? fn(f) : f)) });

  const actions = {
    addRoom(type) {
      const s = store.get(), f = activeFloor(s);
      const why = blockReason(s, type, f);
      if (why) { toast(why); return; }
      const st = site(s), A = anchors(st, s.facing), coreRect = core(s, st);
      const rooms = makeRoom(type, f);
      const work = { ...f, rooms: [...f.rooms] };
      const ctx = { ...s, floors: s.floors.map((x) => (x.id === f.id ? work : x)) };
      for (const r of rooms) {
        work.rooms.push(r);
        const kid = rooms.find((o) => o.parent === r.id);
        let spot = null;
        for (const weight of [0.22, 0.55, 1.1]) { pack = weight; spot = findSpot(ctx, work, r, st, coreRect, A, r.parent ? A.NW : null, kid); if (spot) break; }
        pack = 0.22;
        if (!spot) {
          toast(`There's no space left for a ${ROOMS[r.type].label.toLowerCase()} on the ${f.name.toLowerCase()} floor. Try another floor, or make a room smaller.`);
          return;
        }
        Object.assign(r, spot);
      }
      fresh = new Set(rooms.map((r) => r.id));
      store.set((cur) => ({ ...updateFloor(cur, f.id, () => work), selected: rooms[0].id }));
    },
    remove(id) {
      store.set((s) => ({ ...updateFloor(s, s.active, (f) => ({ ...f, rooms: f.rooms.filter((r) => r.id !== id && r.parent !== id) })), selected: null }));
    },
    resize(id, w, d) {
      const s = store.get(), f = activeFloor(s), st = site(s), coreRect = core(s, st), A = anchors(st, s.facing);
      const room = f.rooms.find((r) => r.id === id);
      const next = { ...room, w, d };
      const others = f.rooms.filter((r) => r.id !== id);
      let spot = placed(room) && fits(st, next, coreRect, others) && !conflicts(s, f, next, next, others) ? { x: room.x, y: room.y, w, d } : null;
      if (!spot) spot = findSpot(s, { ...f, rooms: others.concat(next) }, next, st, coreRect, A, placed(room) ? [room.x + room.w / 2, room.y + room.d / 2] : null);
      if (!spot) { toast(`At ${w}' × ${d}' it no longer fits on this floor.`); render(store.get()); return; }
      store.set((cur) => updateFloor(cur, f.id, (fl) => ({ ...fl, rooms: fl.rooms.map((r) => (r.id === id ? { ...r, ...spot } : r)) })));
    },
    rotate(id) { const r = activeFloor(store.get()).rooms.find((x) => x.id === id); if (r) actions.resize(id, r.d, r.w); },
    moveToFloor(id, floorId) {
      const s = store.get(), from = activeFloor(s), to = s.floors.find((f) => f.id === floorId);
      const group = from.rooms.filter((r) => r.id === id || r.parent === id);
      const head = group.find((r) => !r.parent);
      const why = blockReason({ ...s, floors: s.floors.map((f) => (f.id === from.id ? { ...f, rooms: f.rooms.filter((r) => !group.includes(r)) } : f)) }, head.type, to);
      if (why) { toast(why); return; }
      const st = site(s), A = anchors(st, s.facing), coreRect = core(s, st);
      const work = { ...to, rooms: [...to.rooms] };
      const ctx = { ...s, floors: s.floors.map((f) => (f.id === to.id ? work : f.id === from.id ? { ...f, rooms: f.rooms.filter((r) => !group.includes(r)) } : f)) };
      for (const r of group) {
        const moved = { ...r, x: null, y: null };
        work.rooms.push(moved);
        const kid = group.find((o) => o.parent === r.id);
        const spot = findSpot(ctx, work, moved, st, coreRect, A, moved.parent ? A.NW : null, kid);
        if (!spot) { toast(`It doesn't fit on the ${to.name.toLowerCase()} floor.`); return; }
        Object.assign(moved, spot);
      }
      store.set((cur) => ({ ...cur, floors: ctx.floors, active: to.id, selected: id }));
    },
    arrange() { const s = store.get(); store.set(updateFloor(s, s.active, () => arrangeFloor(s, activeFloor(s)))); toast("Rooms re-arranged by zone."); },
    clearFloor() { store.set((s) => ({ ...updateFloor(s, s.active, (f) => ({ ...f, rooms: [] })), selected: null })); },
    preset(key) { const s = store.get(); store.set(buildPreset(key, s)); syncForm(store.get()); toast("A starting programme is laid out. Adjust it room by room."); },
    setFloors(n) {
      const s = store.get(), ag = aboveGround(s);
      n = Math.max(1, Math.min(4, n));
      if (n === ag.length) return;
      let floors = s.floors.slice();
      if (n > ag.length) for (let i = ag.length; i < n; i++) floors.push({ id: `f${i}${Date.now() % 1000}`, name: FLOOR_NAMES[i], rooms: [] });
      else {
        const drop = ag.slice(n);
        if (drop.some((f) => f.rooms.length)) toast(`The ${drop.map((f) => f.name.toLowerCase()).join(" and ")} floor${drop.length > 1 ? "s" : ""} and their rooms were removed. Undo brings them back.`);
        floors = floors.filter((f) => !drop.includes(f));
      }
      const top = floors.filter((f) => f.name !== "Basement").at(-1);
      floors = floors.map((f) => (f === top ? f : { ...f, rooms: f.rooms.filter((r) => r.type !== "terrace") }));
      const active = floors.some((f) => f.id === s.active) ? s.active : top.id;
      store.set({ ...s, floors, active, selected: null });
    },
    setBasement(on) {
      const s = store.get(), has = s.floors.some((f) => f.name === "Basement");
      if (on === has) return;
      const floors = on ? [{ id: "fB", name: "Basement", rooms: [] }, ...s.floors] : s.floors.filter((f) => f.name !== "Basement");
      store.set({ ...s, floors, active: on ? "fB" : (s.active === "fB" ? floors[0].id : s.active), selected: null });
    },
    setPlot(fw, fd) { const s = store.get(); if (fw !== s.plot[0] || fd !== s.plot[1]) store.set(arrangeAll({ ...s, plot: [fw, fd] })); },
    setFacing(f) { const s = store.get(); store.set(arrangeAll({ ...s, facing: f })); toast("The plan is re-oriented to the road."); },
    setFeatures(list) {
      const s = store.get(), liftChange = list.includes("Lift") !== s.features.includes("Lift");
      const next = { ...s, features: list };
      store.set(liftChange ? arrangeAll(next) : next);
    }
  };
  let fresh = new Set();

  const jump = document.querySelector("[data-plan-jump]");
  if (jump && "IntersectionObserver" in window) {
    const label = jump.querySelector("span");
    let planSeen = false, formSeen = false;
    const refresh = () => {
      jump.classList.toggle("is-on", planSeen || formSeen);
      jump.classList.toggle("to-form", planSeen);
      label.textContent = planSeen ? "Plot and rooms" : "See the plan";
    };
    new IntersectionObserver(([en]) => { planSeen = en.isIntersecting; refresh(); }, { threshold: 0.35 }).observe(ui.stage);
    new IntersectionObserver(([en]) => { formSeen = en.isIntersecting; refresh(); }, { rootMargin: "-30% 0px -30% 0px" }).observe(form);
    let lastY = null;
    jump.addEventListener("click", () => {
      let to;
      if (planSeen) to = lastY ?? form.getBoundingClientRect().top + scrollY - 84;
      else { lastY = scrollY; to = ui.stage.closest(".bb-studio").getBoundingClientRect().top + scrollY - 74; }
      scrollTo({ top: to, behavior: reduceMotion ? "auto" : "smooth" });
    });
  }

  ui.palette.innerHTML = PALETTE.map(([zone, types]) => `<div class="bb-group"><span class="bb-gname"><i style="background:${ZONES[zone].fill};border-color:${ZONES[zone].edge}"></i>${ZONES[zone].label}</span><div class="bb-gbtns">${types.map((t) => `<span class="bb-chip"><button type="button" class="bb-add" data-add="${t}"><span>${ROOMS[t].label}</span><small>${ROOMS[t].w}' × ${ROOMS[t].d}'</small><b aria-hidden="true">+</b></button><button type="button" class="bb-rm" data-rm="${t}" hidden aria-label="Remove a ${ROOMS[t].label.toLowerCase()}"><b aria-hidden="true">−</b><em></em></button></span>`).join("")}</div></div>`).join("");
  ui.palette.addEventListener("click", (e) => {
    const b = e.target.closest("[data-add]"); if (b) { actions.addRoom(b.dataset.add); return; }
    const m = e.target.closest("[data-rm]"); if (!m) return;
    const f = activeFloor(store.get());
    const mine = f.rooms.filter((r) => r.type === m.dataset.rm && !r.parent);
    if (mine.length) actions.remove(mine[mine.length - 1].id);
  });
  ui.legend.innerHTML = Object.entries(ZONES).map(([, z]) => `<span><i style="background:${z.fill};border-color:${z.edge}"></i>${z.label}</span>`).join("");

  const plotOut = form.querySelector("[data-out=plot]");
  const onPlot = () => {
    const fw = Number(form.elements.frontage.value), fd = Number(form.elements.depth.value);
    plotOut.textContent = `${fw}' × ${fd}' · ${Math.round((fw * fd) / 9)} sq yd`;
    [form.elements.frontage, form.elements.depth].forEach((r) => r.style.setProperty("--fill", ((r.value - r.min) / (r.max - r.min) * 100) + "%"));
  };
  let plotTimer;
  const commitPlot = () => {
    clearTimeout(plotTimer);
    actions.setPlot(Number(form.elements.frontage.value), Number(form.elements.depth.value));
  };
  for (const input of [form.elements.frontage, form.elements.depth]) {
    input.addEventListener("input", () => {
      onPlot();
      clearTimeout(plotTimer);
      plotTimer = setTimeout(commitPlot, 140);
    });
    input.addEventListener("change", commitPlot);
  }
  form.querySelectorAll("input[name=facing]").forEach((i) => i.addEventListener("change", () => actions.setFacing(i.value)));
  form.querySelectorAll("input[name=feature]").forEach((i) => i.addEventListener("change", () => actions.setFeatures([...form.querySelectorAll("input[name=feature]:checked")].map((x) => x.value))));
  form.elements.basement.addEventListener("change", (e) => actions.setBasement(e.target.checked));
  root.querySelectorAll("[data-floors]").forEach((b) => b.addEventListener("click", () => actions.setFloors(aboveGround(store.get()).length + Number(b.dataset.floors))));
  root.querySelectorAll("[data-preset]").forEach((b) => b.addEventListener("click", () => actions.preset(b.dataset.preset)));
  root.querySelector("[data-bb=arrange]").addEventListener("click", actions.arrange);
  root.querySelector("[data-bb=clear]").addEventListener("click", actions.clearFloor);
  root.querySelector("[data-bb=undo]").addEventListener("click", () => store.undo());
  const fullBtn = root.querySelector("[data-bb=full]");
  if (fullBtn && ui.studio) {
    const native = () => document.fullscreenElement || document.webkitFullscreenElement;
    const isFull = () => native() === ui.studio || ui.studio.classList.contains("is-max");
    const sync = () => {
      const on = isFull();
      fullBtn.setAttribute("aria-pressed", String(on));
      fullBtn.setAttribute("aria-label", on ? "Leave full screen" : "Full screen");
      fullBtn.title = on ? "Leave full screen" : "Full screen";
      ui.studio.classList.toggle("is-full", on);
      document.documentElement.classList.toggle("bb-maxed", ui.studio.classList.contains("is-max"));
      window.dispatchEvent(new Event("resize"));
    };
    const exit = () => {
      if (native()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      ui.studio.classList.remove("is-max"); sync();
    };
    fullBtn.addEventListener("click", () => {
      if (isFull()) { exit(); return; }
      const req = ui.studio.requestFullscreen || ui.studio.webkitRequestFullscreen;
      const fallback = () => { ui.studio.classList.add("is-max"); sync(); };
      if (!req) { fallback(); return; }
      try { const r = req.call(ui.studio); if (r && typeof r.catch === "function") r.catch(fallback); } catch (err) { fallback(); }
    });
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && ui.studio.classList.contains("is-max")) exit(); });
  }
  root.querySelector("[data-bb=redo]").addEventListener("click", () => store.redo());
  root.querySelectorAll("button[data-view]").forEach((b) => b.addEventListener("click", () => store.set((s) => ({ ...s, view: b.dataset.view }), { record: false })));
  root.querySelector("[data-bb=pdf]").addEventListener("click", () => { commitPlot(); exportPDF(store.get(), form); });

  const model = { box: root.querySelector(".bb-model"), view: null, loading: null, opts: { cut: false, peel: false, explode: 0, labels: true }, queued: false };
  const modelOpen = () => {
    if (model.view) return Promise.resolve(model.view);
    if (!model.loading) {
      model.box.classList.add("is-loading");
      model.loading = import("./brief3d.js").then((m) => {
        model.view = m.mount(model.box.querySelector(".bb-mcanvas"), { site, core, coreParts, ROOMS, ZONES });
        model.box.classList.remove("is-loading");
        return model.view;
      }).catch(() => {
        model.box.classList.remove("is-loading");
        model.box.classList.add("is-failed");
        model.loading = null;
        return null;
      });
    }
    return model.loading;
  };
  const modelSync = () => {
    if (model.queued) return;
    model.queued = true;
    requestAnimationFrame(() => {
      model.queued = false;
      const s = store.get();
      if (s.view !== "model") return;
      modelOpen().then((v) => { if (v) v.update(store.get(), { ...model.opts, active: store.get().active }); });
    });
  };
  const fileStem = () => {
    const s = store.get();
    return `DS-brief-${s.plot[0]}x${s.plot[1]}-${s.facing}`;
  };
  model.box.querySelectorAll("[data-m]").forEach((b) => {
    const key = b.dataset.m;
    const ev = b.type === "range" ? "input" : "click";
    b.addEventListener(ev, () => {
      if (key === "explode") { model.opts.explode = Number(b.value); modelSync(); return; }
      if (["cut", "peel", "labels", "spin"].includes(key)) {
        const on = b.getAttribute("aria-pressed") !== "true";
        b.setAttribute("aria-pressed", String(on));
        if (key === "spin") { model.view?.spin(on); return; }
        model.opts[key] = on;
        if (key === "cut" && on && model.opts.explode === 0) {
          const range = model.box.querySelector("[data-m=explode]");
          model.opts.explode = 10; range.value = 10;
        }
        modelSync(); return;
      }
      if (key === "reset") { model.view?.reset(); return; }
      if (key === "png") { modelOpen().then((v) => v?.snapshot(`${fileStem()}-3D.png`)); return; }
      if (key === "glb") { modelOpen().then((v) => { if (v) { v.update(store.get(), { ...model.opts, active: store.get().active }); v.exportGLB(`${fileStem()}-3D-model.glb`); toast("3D model saved. Open it in Windows 3D Viewer, Blender, SketchUp (with a glTF importer) or any online glTF viewer."); } }); }
    });
  });
  root.querySelector("[data-bb=glb]").addEventListener("click", () => {
    commitPlot();
    if (store.get().view !== "model") store.set((s) => ({ ...s, view: "model" }), { record: false });
    modelOpen().then((v) => {
      if (!v) { toast("The 3D model needs WebGL, which this browser has turned off."); return; }
      v.update(store.get(), { ...model.opts, active: store.get().active });
      v.exportGLB(`${fileStem()}-3D-model.glb`);
      toast("3D model saved as a .glb file, at real scale in metres.");
    });
  });

  ui.tabs.addEventListener("click", (e) => {
    const b = e.target.closest("[data-floor]"); if (!b) return;
    store.set((s) => ({ ...s, active: b.dataset.floor, selected: null }), { record: false });
  });
  ui.tabs.addEventListener("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    const s = store.get(), i = floorIndex(s, s.active), j = Math.max(0, Math.min(s.floors.length - 1, i + (e.key === "ArrowRight" ? 1 : -1)));
    store.set({ ...s, active: s.floors[j].id, selected: null }, { record: false });
    ui.tabs.querySelector(`[data-floor="${s.floors[j].id}"]`)?.focus();
  });

  document.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || !root.contains(document.activeElement)) return;
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? store.redo() : store.undo(); return; }
    const s = store.get();
    if (!s.selected || !root.contains(document.activeElement)) return;
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); actions.remove(s.selected); }
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (step && s.view === "plan") { e.preventDefault(); nudge(s.selected, step[0], step[1]); }
  });

  function nudge(id, dx, dy) {
    const s = store.get(), f = activeFloor(s), st = site(s), coreRect = core(s, st);
    const group = f.rooms.filter((r) => r.id === id || r.parent === id);
    const others = f.rooms.filter((r) => !group.includes(r));
    const moved = group.map((r) => ({ ...r, x: r.x + dx, y: r.y + dy }));
    const ok = moved.every((r) => placed(r) && fits(st, r, coreRect, others) && !conflicts(s, f, r, r, others));
    if (!ok) return;
    store.set((cur) => updateFloor(cur, f.id, (fl) => ({ ...fl, rooms: fl.rooms.map((r) => moved.find((m) => m.id === r.id) || r) })));
  }

  let drag = null, tap = false;
  ui.plan.addEventListener("pointerdown", (e) => {
    const g = e.target.closest("[data-room]");
    tap = e.pointerType === "touch" && (!g || g.dataset.room !== store.get().selected);
    if (tap) return;
    if (!g) { if (store.get().selected) store.set((s) => ({ ...s, selected: null }), { record: false }); return; }
    const s = store.get(), f = activeFloor(s), room = f.rooms.find((r) => r.id === g.dataset.room);
    const head = room.parent ? f.rooms.find((r) => r.id === room.parent) || room : room;
    const group = f.rooms.filter((r) => r.id === head.id || r.parent === head.id);
    if (s.selected !== room.id) store.set((cur) => ({ ...cur, selected: room.id }), { record: false });
    const pt = toFt(e);
    drag = { floor: f.id, group, start: pt, dx: 0, dy: 0, nodes: group.map((r) => ui.plan.querySelector(`[data-room="${r.id}"]`)), moved: false, pointer: e.pointerId };
    ui.plan.setPointerCapture(e.pointerId);
  });
  ui.plan.addEventListener("click", (e) => {
    if (!tap) return;
    tap = false;
    const id = e.target.closest("[data-room]")?.dataset.room ?? null;
    if (id !== store.get().selected) store.set((s) => ({ ...s, selected: id }), { record: false });
  });
  ui.plan.addEventListener("touchmove", (e) => { if (drag) e.preventDefault(); }, { passive: false });
  ui.plan.addEventListener("pointermove", (e) => {
    if (!drag || drag.pointer !== e.pointerId) return;
    const pt = toFt(e);
    const dx = Math.round(pt[0] - drag.start[0]), dy = Math.round(pt[1] - drag.start[1]);
    if (dx === drag.dx && dy === drag.dy) return;
    drag.dx = dx; drag.dy = dy; drag.moved = true;
    const s = store.get(), f = activeFloor(s), st = site(s), coreRect = core(s, st);
    const others = f.rooms.filter((r) => !drag.group.includes(r));
    const moved = drag.group.map((r) => ({ ...r, x: r.x + dx, y: r.y + dy }));
    let reason = null;
    const ok = moved.every((r) => {
      if (!fits(st, r, coreRect, others)) { reason = reason || "Rooms can't overlap, and must stay inside the floor plate."; return false; }
      const c = conflicts(s, f, r, r, others); if (c) { reason = c; return false; }
      return true;
    });
    drag.ok = ok; drag.reason = reason;
    drag.nodes.forEach((n) => { if (!n) return; n.setAttribute("transform", `translate(${dx} ${dy})`); n.classList.toggle("bad", !ok); });
    ui.stage.dataset.hint = ok ? "" : reason;
  });
  const endDrag = (e) => {
    if (!drag || drag.pointer !== e.pointerId) return;
    const d = drag; drag = null;
    ui.stage.dataset.hint = "";
    if (!d.moved) return;
    if (d.ok && e.type === "pointerup" && store.get().active === d.floor) {
      store.set((s) => updateFloor(s, d.floor, (f) => ({ ...f, rooms: f.rooms.map((r) => (d.group.some((room) => room.id === r.id) ? { ...r, x: r.x + d.dx, y: r.y + d.dy } : r)) })));
    } else {
      if (d.reason) toast(d.reason);
      d.nodes.forEach((n) => { if (!n) return; n.classList.remove("bad"); if (window.gsap && !reduceMotion) window.gsap.to(n, { attr: { transform: "translate(0 0)" }, duration: 0.55, ease: "elastic.out(1, 0.6)" }); else n.setAttribute("transform", ""); });
    }
  };
  ui.plan.addEventListener("pointerup", endDrag);
  ui.plan.addEventListener("pointercancel", endDrag);
  ui.plan.addEventListener("keydown", (event) => {
    const room = event.target.closest("[data-room]");
    if (!room || !["Enter", " "].includes(event.key)) return;
    event.preventDefault();
    store.set((state) => ({ ...state, selected: room.dataset.room }), { record: false });
  });
  function toFt(e) {
    const p = ui.plan.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    const m = ui.plan.getScreenCTM(); if (!m) return [0, 0];
    const q = p.matrixTransform(m.inverse());
    return [q.x, q.y];
  }
  ui.iso.addEventListener("click", (e) => {
    const g = e.target.closest("[data-room]");
    store.set((s) => ({ ...s, selected: g ? g.dataset.room : null }), { record: false });
  });

  let lastFloor = null, lastView = null;
  function render(s) {
    try { const { selected, ...keep } = s; localStorage.setItem("ds-brief-v2", JSON.stringify(keep)); } catch { }
    const focusedRoom = ui.plan.contains(document.activeElement) ? document.activeElement.dataset.room : null;
    const focusedFloor = ui.tabs.contains(document.activeElement) ? document.activeElement.dataset.floor : null;
    const a = analyse(s), f = activeFloor(s), fa = a.floors.find((x) => x.floor.id === f.id);
    const switched = lastFloor !== f.id, viewChanged = lastView !== s.view;

    ui.tabs.innerHTML = s.floors.map((x) => {
      const n = x.rooms.filter((r) => r.type !== "ensuite").length;
      const errs = a.issues.some((i) => i.level === "error" && i.floor === x.name);
      return `<button type="button" role="tab" class="bb-tab" data-floor="${x.id}" aria-selected="${x.id === f.id}" tabindex="${x.id === f.id ? 0 : -1}"><span>${x.name}</span><small>${n} room${n === 1 ? "" : "s"}</small>${errs ? '<i class="bb-dot" aria-label="Needs attention"></i>' : ""}</button>`;
    }).join("");
    ui.tabs.querySelector(`[data-floor="${focusedFloor}"]`)?.focus({preventScroll: true});
    ui.floorName.forEach((n) => { n.textContent = f.name.toLowerCase(); });
    root.querySelector("[data-floors-out]").textContent = floorsLabel(s);

    ui.palette.querySelectorAll("[data-add]").forEach((b) => {
      const why = blockReason(s, b.dataset.add, f);
      b.classList.toggle("blocked", !!why);
      b.setAttribute("aria-disabled", String(!!why));
      b.title = why || `Add a ${ROOMS[b.dataset.add].label.toLowerCase()} to the ${f.name.toLowerCase()} floor`;
    });
    ui.palette.querySelectorAll("[data-rm]").forEach((b) => {
      const n = f.rooms.filter((r) => r.type === b.dataset.rm && !r.parent).length;
      b.hidden = !n;
      b.querySelector("em").textContent = n > 1 ? n : "";
      b.closest(".bb-chip").classList.toggle("has", !!n);
      b.title = `Remove a ${ROOMS[b.dataset.rm].label.toLowerCase()} from the ${f.name.toLowerCase()} floor`;
    });

    drawPlan(s, a, f);
    if (focusedRoom) ui.plan.querySelector(`[data-room="${focusedRoom}"]`)?.focus({preventScroll: true});
    drawIso(s, a, f);
    ui.stage.dataset.view = s.view;
    if (s.view === "model") modelSync();
    root.querySelectorAll("button[data-view]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === s.view)));
    root.querySelector("[data-bb=undo]").disabled = !store.canUndo();
    root.querySelector("[data-bb=redo]").disabled = !store.canRedo();

    if (switched && lastFloor !== null) from(ui.stage.querySelectorAll(`.bb-${s.view} [data-room]`), { opacity: 0, y: 6, duration: 0.45, stagger: 0.025, ease: "power3.out" });
    if (viewChanged && lastView !== null && s.view !== "model") from(s.view === "iso" ? ui.iso : ui.plan, { opacity: 0, scale: 0.96, transformOrigin: "50% 50%", duration: 0.5, ease: "power3.out" });
    if (fresh.size) {
      fresh.forEach((id) => { const n = ui.stage.querySelector(`.bb-${s.view} [data-room="${id}"]`); if (n) from(n, { opacity: 0, scale: 0.7, transformOrigin: "50% 50%", duration: 0.5, ease: "back.out(1.6)" }); });
      fresh = new Set();
    }
    lastFloor = f.id; lastView = s.view;

    ui.stats.innerHTML = `<div><span>Floor plate</span><strong>${fmt(fa.plateArea)} sq ft</strong></div><div><span>In use</span><strong>${fmt(fa.used)} sq ft</strong></div><div class="${fa.pct > 0.95 ? "warn" : ""}"><span>Coverage</span><strong>${Math.round(fa.pct * 100)}%</strong></div><div><span>Built-up, all floors</span><strong>${fmt(a.built)} sq ft</strong></div>`;

    const loose = f.rooms.filter((r) => !placed(r));
    ui.tray.hidden = !loose.length;
    ui.tray.innerHTML = loose.length ? `<span class="mono">Waiting for space</span>${loose.map((r) => `<button type="button" data-pick="${r.id}">${ROOMS[r.type].label} · ${dims(r)}</button>`).join("")}` : "";
    ui.tray.querySelectorAll("[data-pick]").forEach((b) => b.addEventListener("click", () => store.set((cur) => ({ ...cur, selected: b.dataset.pick }), { record: false })));

    const sel = f.rooms.find((r) => r.id === s.selected);
    if (sel) {
      const def = ROOMS[sel.type], z = ZONES[def.zone];
      const parent = sel.parent && f.rooms.find((r) => r.id === sel.parent);
      const targets = s.floors.filter((x) => x.id !== f.id && !sel.parent);
      ui.inspector.innerHTML = `<div class="bb-ihead"><i style="background:${z.fill};border-color:${z.edge}"></i><div><strong>${esc(def.label)}</strong><span>${z.label}${parent ? ` · serves the ${ROOMS[parent.type].label.toLowerCase()}` : ""}</span></div></div>
        <div class="bb-dims"><label>Width<input type="number" min="4" max="40" step="1" value="${sel.w}" data-dim="w"><em>ft</em></label><span>×</span><label>Depth<input type="number" min="4" max="40" step="1" value="${sel.d}" data-dim="d"><em>ft</em></label><output>${fmt(area(sel))} sq ft</output></div>
        <div class="bb-iacts"><button type="button" class="chip" data-act="rotate">Rotate</button>${targets.length ? `<label class="bb-move">Move to<select data-act="move"><option value="">floor…</option>${targets.map((t) => `<option value="${t.id}">${t.name}</option>`).join("")}</select></label>` : ""}<button type="button" class="chip bb-del" data-act="remove">Remove</button></div>
        <button type="button" class="bb-iclose" data-act="close" aria-label="Close the room editor">×</button>`;
      ui.inspector.classList.add("on");
      ui.inspector.hidden = false;
      if (ui.hint) ui.hint.textContent = touch ? "Drag the room on the plan. Change its size, or move it to another floor, in the card." : "Drag the room on the plan, or nudge it with the arrow keys. Change its size in the card.";
      ui.inspector.querySelector("[data-act=close]").addEventListener("click", () => store.set((cur) => ({ ...cur, selected: null }), { record: false }));
      ui.inspector.querySelectorAll("[data-dim]").forEach((inp) => inp.addEventListener("change", () => {
        const w = Math.max(4, Math.min(40, Math.round(Number(ui.inspector.querySelector("[data-dim=w]").value) || sel.w)));
        const d = Math.max(4, Math.min(40, Math.round(Number(ui.inspector.querySelector("[data-dim=d]").value) || sel.d)));
        actions.resize(sel.id, w, d);
      }));
      ui.inspector.querySelector("[data-act=rotate]").addEventListener("click", () => actions.rotate(sel.id));
      ui.inspector.querySelector("[data-act=remove]").addEventListener("click", () => actions.remove(sel.id));
      ui.inspector.querySelector("[data-act=move]")?.addEventListener("change", (e) => { if (e.target.value) actions.moveToFloor(sel.id, e.target.value); });
    } else {
      ui.inspector.classList.remove("on");
      ui.inspector.hidden = true;
      ui.inspector.innerHTML = "";
      if (ui.hint) ui.hint.textContent = `${touch ? "Tap" : "Click"} a room to size it, rotate it or move it to another floor. Add rooms from the list; each one finds its zone on the ${f.name.toLowerCase()} floor.`;
    }

    const mine = a.issues.filter((i) => i.floor === f.name || !i.floor);
    const elsewhere = a.issues.filter((i) => i.floor && i.floor !== f.name && i.level === "error");
    ui.issues.innerHTML = (mine.length || elsewhere.length)
      ? `<ul>${mine.map((i) => `<li class="${i.level}">${esc(i.text)}</li>`).join("")}${elsewhere.map((i) => `<li class="error other"><button type="button" data-goto="${esc(i.floor)}">${esc(i.floor)}</button> ${esc(i.text)}</li>`).join("")}</ul>`
      : `<p class="bb-ok">This floor reads well: zones are clear and nothing conflicts.</p>`;
    ui.issues.querySelectorAll("[data-goto]").forEach((b) => b.addEventListener("click", () => { const t = store.get().floors.find((x) => x.name === b.dataset.goto); if (t) store.set((cur) => ({ ...cur, active: t.id, selected: null }), { record: false }); }));
  }

  function drawPlan(s, a, f) {
    const st = a.st, M = 7;
    const svg = ui.plan;
    svg.setAttribute("viewBox", `${-M} ${-M} ${st.W + M * 2} ${st.D + M * 2}`);
    svg.innerHTML = "";
    const defs = el("defs", {}, svg);
    const hatch = el("pattern", { id: "bbHatch", width: 2, height: 2, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    el("line", { x1: 0, y1: 0, x2: 0, y2: 2, stroke: "rgba(28,26,27,.16)", "stroke-width": 0.5 }, hatch);
    const grid = el("pattern", { id: "bbGrid", width: 5, height: 5, patternUnits: "userSpaceOnUse" }, defs);
    el("path", { d: "M5 0H0V5", fill: "none", stroke: "rgba(28,26,27,.07)", "stroke-width": 0.12 }, grid);
    const road = { N: [0, -M + 0.6, st.W, 4.4], S: [0, st.D + 2, st.W, 4.4], E: [st.W + 2, 0, 4.4, st.D], W: [-M + 0.6, 0, 4.4, st.D] }[s.facing];
    el("rect", { x: road[0], y: road[1], width: road[2], height: road[3], class: "bb-road" }, svg);
    const rl = { N: [st.W / 2, -M + 3.4, 0], S: [st.W / 2, st.D + 4.8, 0], E: [st.W + 4.2, st.D / 2, 90], W: [-M + 2.8, st.D / 2, -90] }[s.facing];
    el("text", { x: rl[0], y: rl[1], class: "bb-roadtxt", transform: `rotate(${rl[2]} ${rl[0]} ${rl[1]})` }, svg).textContent = "ROAD";
    el("rect", { x: 0, y: 0, width: st.W, height: st.D, fill: "url(#bbHatch)", class: "bb-plot" }, svg);
    const p = st.plate;
    el("rect", { x: p.x, y: p.y, width: p.w, height: p.d, class: "bb-plate" }, svg);
    el("rect", { x: p.x, y: p.y, width: p.w, height: p.d, fill: "url(#bbGrid)" }, svg);
    const cx = st.W + M - 2.4, cy = -M + 3.2;
    const comp = el("g", { class: "bb-compass", transform: `translate(${cx} ${cy})` }, svg);
    el("path", { d: "M0 -2.4 1.3 1.6 0 0.9 -1.3 1.6Z" }, comp);
    el("text", { x: 0, y: -3, "text-anchor": "middle" }, comp).textContent = "N";
    const c = a.coreRect;
    const cg = el("g", { class: "bb-core" }, svg);
    el("rect", { x: c.x, y: c.y, width: c.w, height: c.d }, cg);
    const g = coreParts(c);
    for (const t of g.treads) el("line", t, cg);
    if (g.lift) { el("rect", { ...g.lift, class: "bb-lift" }, cg); el("text", { x: g.lift.x + g.lift.width / 2, y: g.lift.y + g.lift.height / 2 + 0.4, "text-anchor": "middle", class: "bb-coretxt" }, cg).textContent = "LIFT"; }
    el("text", { x: g.label[0], y: g.label[1] + 0.4, "text-anchor": "middle", class: "bb-coretxt" }, cg).textContent = "STAIR";
    const code = FLOOR_CODE[f.name];
    f.rooms.filter(placed).forEach((r, k) => {
      const z = ZONES[ROOMS[r.type].zone];
      const g = el("g", { class: `bb-room${r.id === s.selected ? " sel" : ""}`, "data-room": r.id, tabindex: 0, role: "button" }, svg);
      el("rect", { x: r.x + 0.15, y: r.y + 0.15, width: r.w - 0.3, height: r.d - 0.3, fill: z.fill, stroke: z.edge }, g);
      const big = r.w >= 9 && r.d >= 7, mid = r.w >= 5 && r.d >= 4.5;
      if (big) {
        el("text", { x: r.x + r.w / 2, y: r.y + r.d / 2 - 0.2, class: "bb-rname" }, g).textContent = `${ROOMS[r.type].label} `;
        el("text", { x: r.x + r.w / 2, y: r.y + r.d / 2 + 1.7, class: "bb-rdim" }, g).textContent = dims(r);
      } else if (mid) {
        el("text", { x: r.x + r.w / 2, y: r.y + r.d / 2 + 0.5, class: "bb-rtag" }, g).textContent = r.type === "ensuite" ? "Bath" : `${code}${k + 1}`;
      }
      const shown = [...g.querySelectorAll("text")].map((t) => t.textContent).join("");
      g.setAttribute("aria-label", `${shown}${shown ? ", " : ""}${ROOMS[r.type].label}, ${r.w} by ${r.d} feet`);
      el("title", {}, g).textContent = `${ROOMS[r.type].label} · ${dims(r)} · ${fmt(area(r))} sq ft`;
    });
    const sb = el("g", { class: "bb-scale", transform: `translate(0 ${st.D + (s.facing === "S" ? 8 : 3.2)})` }, svg);
    if (s.facing !== "S") {
      el("rect", { x: 0, y: 0, width: 10, height: 0.7 }, sb); el("rect", { x: 10, y: 0, width: 10, height: 0.7, class: "o" }, sb);
      el("text", { x: 0, y: 2.6 }, sb).textContent = "0"; el("text", { x: 10, y: 2.6, "text-anchor": "middle" }, sb).textContent = "10'"; el("text", { x: 20, y: 2.6, "text-anchor": "middle" }, sb).textContent = "20'";
    }
  }

  function drawIso(s, a, f) {
    const st = a.st, svg = ui.iso;
    const C = Math.cos(Math.PI / 6), S = Math.sin(Math.PI / 6);
    const P = (x, y, z = 0) => [(x - y) * C, (x + y) * S - z];
    const corners = [P(0, 0), P(st.W, 0), P(0, st.D), P(st.W, st.D)];
    const xs = corners.map((c) => c[0]), ys = corners.map((c) => c[1]);
    const pad = 6, top = 16;
    svg.setAttribute("viewBox", `${Math.min(...xs) - pad} ${Math.min(...ys) - top} ${Math.max(...xs) - Math.min(...xs) + pad * 2} ${Math.max(...ys) - Math.min(...ys) + top + pad}`);
    svg.innerHTML = "";
    const poly = (pts, attrs, parent) => el("polygon", { points: pts.map((p) => p.join(",")).join(" "), ...attrs }, parent || svg);
    const p = st.plate;
    poly([P(0, 0), P(st.W, 0), P(st.W, st.D), P(0, st.D)], { class: "bb-iplot" });
    const T = 1.2;
    poly([P(p.x, p.y + p.d), P(p.x + p.w, p.y + p.d), P(p.x + p.w, p.y + p.d, T), P(p.x, p.y + p.d, T)], { class: "bb-islab-s" });
    poly([P(p.x + p.w, p.y), P(p.x + p.w, p.y + p.d), P(p.x + p.w, p.y + p.d, T), P(p.x + p.w, p.y, T)], { class: "bb-islab-e" });
    poly([P(p.x, p.y, T), P(p.x + p.w, p.y, T), P(p.x + p.w, p.y + p.d, T), P(p.x, p.y + p.d, T)], { class: "bb-islab" });
    const items = f.rooms.filter(placed).map((r) => ({ ...r, h: ROOMS[r.type].zone === "open" ? 1 : ROOMS[r.type].zone === "vehicle" ? 0.6 : 9 }));
    items.push({ ...a.coreRect, h: 11, core: true });
    items.sort((m, n) => (m.x + m.y + m.w / 2 + m.d / 2) - (n.x + n.y + n.w / 2 + n.d / 2));
    for (const r of items) {
      const z = r.core ? ZONES.core : ZONES[ROOMS[r.type].zone];
      const g = el("g", { class: `bb-iroom${r.id === s.selected ? " sel" : ""}`, ...(r.core ? {} : { "data-room": r.id }) }, svg);
      const b = T, h = b + r.h;
      poly([P(r.x, r.y + r.d, b), P(r.x + r.w, r.y + r.d, b), P(r.x + r.w, r.y + r.d, h), P(r.x, r.y + r.d, h)], { fill: z.edge, opacity: 0.55, class: "f" }, g);
      poly([P(r.x + r.w, r.y, b), P(r.x + r.w, r.y + r.d, b), P(r.x + r.w, r.y + r.d, h), P(r.x + r.w, r.y, h)], { fill: z.edge, opacity: 0.8, class: "f" }, g);
      poly([P(r.x, r.y, h), P(r.x + r.w, r.y, h), P(r.x + r.w, r.y + r.d, h), P(r.x, r.y + r.d, h)], { fill: z.fill, stroke: z.edge, class: "t" }, g);
      if (!r.core && r.w >= 8 && r.d >= 8) {
        const [tx, ty] = P(r.x + r.w / 2, r.y + r.d / 2, h);
        el("text", { x: tx, y: ty + 0.6, class: "bb-iname" }, g).textContent = ROOMS[r.type].label;
      }
      if (!r.core) el("title", {}, g).textContent = `${ROOMS[r.type].label} · ${dims(r)}`;
    }
    const [lx, ly] = P(p.x, p.y + p.d, 0);
    el("text", { x: lx - 2, y: ly + 5, class: "bb-ifloor" }, svg).textContent = `${f.name} floor`;
  }

  store.subscribe(render);
  onPlot();
  render(store.get());
  const rules = {
    name: (v) => v.trim().length >= 2 || "Please tell us your name.",
    phone: (v) => /^\+?[\d\s().-]+$/.test(v.trim()) && /^\d{8,15}$/.test(v.replace(/\D/g, "")) || "Please enter a full phone number, with the country code if it is outside India.",
    email: (v) => v.trim() === "" || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || "That email address doesn't look complete.",
    message: (v) => v.trim().length >= 10 || "A sentence or two about the project, please."
  };
  const check = (input) => {
    const res = rules[input.name](input.value), field = input.closest(".field");
    field.classList.toggle("invalid", res !== true);
    field.querySelector(".err").textContent = res === true ? "" : res;
    input.setAttribute("aria-invalid", String(res !== true));
    return res === true;
  };
  Object.keys(rules).forEach((n) => {
    const input = form.elements[n];
    input.addEventListener("blur", () => check(input));
    input.addEventListener("input", () => { if (input.closest(".field").classList.contains("invalid")) check(input); });
  });
  const msg = form.elements.message, count = form.querySelector(".field .count");
  msg.addEventListener("input", () => { count.textContent = `${msg.value.length} / ${msg.maxLength}`; });
  const status = form.querySelector(".status");
  const show = (text, err) => { status.textContent = text; status.className = "status on" + (err ? " error" : ""); status.setAttribute("role", err ? "alert" : "status"); };

  const makeBrief = () => {
    commitPlot();
    const s = store.get(), a = analyse(s), d = new FormData(form);
    const lines = [
      "Hello Design Sense,", "", "Here is the brief I put together on your website.", "",
      `Project: ${d.get("type") || "New home"}`,
      `Plot: ${s.plot[0]}' x ${s.plot[1]}' (about ${sqyd(s)} sq yd), road to the ${({ N: "north", S: "south", E: "east", W: "west" })[s.facing]}`,
      `Floors: ${floorsLabel(s)}`,
      `Approximate built-up area: ${fmt(a.built)} sq ft`, "",
      ...s.floors.flatMap((f) => {
        const rooms = f.rooms.map((room) =>
          `  - ${ROOMS[room.type].label}, ${room.w}' x ${room.d}'${placed(room) ? "" : " (to place)"}`);
        return [`${f.name.toUpperCase()} FLOOR`, ...(rooms.length ? rooms : ["  - to discuss"]), ""];
      }),
      s.features.length ? `Wish list: ${s.features.join(", ")}` : null,
      d.get("stage") ? `Stage: ${d.get("stage")}` : null,
      String(d.get("location") || "").trim() ? `Site: ${String(d.get("location")).trim()}` : null, "",
      String(d.get("message")).trim(), "",
      `${String(d.get("name") || "").trim()}`, `${String(d.get("phone") || "").trim()}`, String(d.get("email") || "").trim() || null,
      "", "(I can attach the PDF of this brief if it helps.)"
    ].filter((l) => l !== null);
    const subject = `Project brief: ${d.get("type") || "New home"}, ${s.plot[0]}' x ${s.plot[1]}', ${floorsLabel(s)}`;
    return { subject, body: lines.join("\n") };
  };
  const shortBrief = () => {
    const s = store.get(), d = new FormData(form), get = (k) => String(d.get(k) || "").trim();
    const clip = (v, n) => (v.length > n ? `${v.slice(0, n).trimEnd()}…` : v);
    return ["Hello Design Sense,", "", `I planned a ${s.plot[0]}' x ${s.plot[1]}' plot, ${floorsLabel(s)}, on your website.`, "",
      ...s.floors.map((f) => `${f.name}: ${f.rooms.filter((r) => !r.parent).length} rooms`), "",
      clip(get("message"), 320), "", get("name"), get("phone"), get("email")].filter((v, k, all) => v || all[k - 1]).join("\n");
  };
  root.querySelector("[data-bb=brief]").addEventListener("click", () => {
    const { subject, body } = makeBrief();
    const url = URL.createObjectURL(new Blob([`${subject}\n\n${body}\n`], {type: "text/plain;charset=utf-8"}));
    const link = Object.assign(document.createElement("a"), {href: url, download: "Design-Sense-project-brief.txt"});
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    show("The brief is saved as a text file, ready to attach to an email.");
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const ok = Object.keys(rules).map((name) => check(form.elements[name])).every(Boolean);
    if (!ok) { form.querySelector(".invalid input, .invalid textarea").focus(); return; }
    const send = form.querySelector('[type="submit"]'), email = form.dataset.email;
    if (send) send.disabled = true;
    try {
      const { subject, body } = makeBrief();
      const draft = (text) => `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
      const long = draft(body).length > 1900;
      location.href = draft(long ? shortBrief() : body);
      show(long
        ? `Your email app should now open with a short version of the brief, addressed to ${email}. Download the drawings or the brief as text to attach the full plan.`
        : `Your email app should now open with the brief written out floor by floor, addressed to ${email}. Download the drawings to attach them.`);
    } catch (err) { show(`Your email app could not be opened. Download the brief as text and email it to ${email}.`); }
    if (send) setTimeout(() => { send.disabled = false; }, 1500);
  });
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
}

export { analyse, arrangeAll, buildPreset, blockReason, site, ROOMS, exportPDF, makeRoom, findSpot, core, anchors };
