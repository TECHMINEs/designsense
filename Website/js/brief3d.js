/* Brief Builder, 3D mock-up. Builds a massing model of the plan the visitor has laid out:
   floor slabs, walls with door gaps and windows on the outer edges, floors tinted by zone,
   simple furniture, the stair and lift core, the plinth, the plot, its boundary and the road.
   Everything is modelled in feet on the same north-up grid as the plan (x east, z south,
   y up) and exported to glTF binary in metres. Loaded only when the 3D view is opened. */
import * as THREE from "three";
import { OrbitControls } from "../vendor/OrbitControls.js";
import { RoomEnvironment } from "three/addons/RoomEnvironment.js";

const H = 10;          // clear height of a floor
const SLAB = 0.6;      // slab thickness
const FH = H + SLAB;   // floor to floor
const T = 0.45;        // wall thickness (each room carries its own skin)
const CUT = 4.2;       // wall height in the cut-away view
const PLINTH = 1.5;    // ground floor above the plot

const MATS = {
  slab:   { color: "#d9d3ca", roughness: 0.92 },
  wall:   { color: "#f6f3ee", roughness: 0.88 },
  poche:  { color: "#3a3335", roughness: 0.8 },
  glass:  { color: "#9cc0cf", roughness: 0.05, metalness: 0.1, opacity: 0.36 },
  frame:  { color: "#3a3536", roughness: 0.55 },
  wood:   { color: "#8b5d3f", roughness: 0.6 },
  fabric: { color: "#d3cbc1", roughness: 0.95 },
  rug:    { color: "#b9aa9a", roughness: 1 },
  accent: { color: "#7a2e5c", roughness: 0.7 },
  stone:  { color: "#dcd6cd", roughness: 0.7 },
  white:  { color: "#fbfaf8", roughness: 0.35 },
  steel:  { color: "#8d8a86", roughness: 0.4, metalness: 0.6 },
  dark:   { color: "#2b2728", roughness: 0.5 },
  grass:  { color: "#a7bb92", roughness: 1 },
  plant:  { color: "#6c8c5a", roughness: 1 },
  road:   { color: "#4b4647", roughness: 0.95 },
  paving: { color: "#cdc6bc", roughness: 0.9 },
  ground: { color: "#a7bb92", roughness: 1 },
  surround: { color: "#4a4543", roughness: 1 },
  stair:  { color: "#d8d1c7", roughness: 0.8 },
  lift:   { color: "#5e5954", roughness: 0.5, metalness: 0.3 },
  car:    { color: "#33414b", roughness: 0.35, metalness: 0.5 }
};

/* ------------------------------------------------------------------ geometry buckets */
/* Boxes are written straight into flat arrays, one bucket per material and floor, so a
   whole floor draws in a handful of calls. */
class Bucket {
  constructor() { this.pos = []; this.nor = []; this.idx = []; }
  box(x0, y0, z0, x1, y1, z1) {
    if (x1 < x0) [x0, x1] = [x1, x0];
    if (y1 < y0) [y0, y1] = [y1, y0];
    if (z1 < z0) [z0, z1] = [z1, z0];
    if (x1 - x0 < 1e-3 || y1 - y0 < 1e-3 || z1 - z0 < 1e-3) return;
    const faces = [
      [[1, 0, 0], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]]],
      [[-1, 0, 0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]],
      [[0, 1, 0], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]],
      [[0, -1, 0], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]],
      [[0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]],
      [[0, 0, -1], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]]
    ];
    for (const [n, quad] of faces) {
      const base = this.pos.length / 3;
      for (const v of quad) { this.pos.push(v[0], v[1], v[2]); this.nor.push(n[0], n[1], n[2]); }
      this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  geometry() {
    if (!this.idx.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

class Kit {
  constructor() { this.buckets = new Map(); }
  get(name) { if (!this.buckets.has(name)) this.buckets.set(name, new Bucket()); return this.buckets.get(name); }
  box(name, ...c) { this.get(name).box(...c); }
}

/* ------------------------------------------------------------------ helpers */
const SIDES = ["N", "S", "W", "E"];
const OPP = { N: "S", S: "N", E: "W", W: "E" };

function sideLine(r, side) {
  // returns the plane coordinate of a side and its span along the wall
  if (side === "N") return { fixed: r.y, a0: r.x, a1: r.x + r.w, axis: "x" };
  if (side === "S") return { fixed: r.y + r.d, a0: r.x, a1: r.x + r.w, axis: "x" };
  if (side === "W") return { fixed: r.x, a0: r.y, a1: r.y + r.d, axis: "z" };
  return { fixed: r.x + r.w, a0: r.y, a1: r.y + r.d, axis: "z" };
}

function onPlateEdge(r, side, p) {
  const e = 0.75;
  if (side === "N") return Math.abs(r.y - p.y) < e;
  if (side === "S") return Math.abs(r.y + r.d - (p.y + p.d)) < e;
  if (side === "W") return Math.abs(r.x - p.x) < e;
  return Math.abs(r.x + r.w - (p.x + p.w)) < e;
}

function touching(a, b) {
  // which side of a touches b, with the overlap length
  const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const oz = Math.min(a.y + a.d, b.y + b.d) - Math.max(a.y, b.y);
  const e = 0.3;
  if (Math.abs(a.y - (b.y + b.d)) < e && ox > 0) return ["N", ox];
  if (Math.abs(a.y + a.d - b.y) < e && ox > 0) return ["S", ox];
  if (Math.abs(a.x - (b.x + b.w)) < e && oz > 0) return ["W", oz];
  if (Math.abs(a.x + a.w - b.x) < e && oz > 0) return ["E", oz];
  return [null, 0];
}

function towardCentre(r, p, exclude) {
  const cx = r.x + r.w / 2, cz = r.y + r.d / 2, px = p.x + p.w / 2, pz = p.y + p.d / 2;
  const dx = px - cx, dz = pz - cz;
  const score = { E: dx, W: -dx, S: dz, N: -dz };
  const order = SIDES.filter((s) => !exclude.includes(s)).sort((a, b) => score[b] - score[a]);
  return order[0] || (Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? "E" : "W") : (dz > 0 ? "S" : "N"));
}

/* A frame for placing furniture against the back wall of a room: a runs along the wall,
   b steps into the room. */
function frame(r, back) {
  const L = back === "N" || back === "S" ? r.w : r.d;
  const D = back === "N" || back === "S" ? r.d : r.w;
  const map = (a, b) => {
    if (back === "N") return [r.x + a, r.y + b];
    if (back === "S") return [r.x + r.w - a, r.y + r.d - b];
    if (back === "W") return [r.x + b, r.y + r.d - a];
    return [r.x + r.w - b, r.y + a];
  };
  return { L, D, put(kit, mat, a0, a1, b0, b1, y0, y1) { const [x0, z0] = map(a0, b0), [x1, z1] = map(a1, b1); kit.box(mat, x0, y0, z0, x1, y1, z1); } };
}

/* ------------------------------------------------------------------ walls */
function wallRun(kit, r, side, height, openings, cut) {
  const L = sideLine(r, side);
  let a0 = L.a0, a1 = L.a1;
  if (side === "W" || side === "E") { a0 += T; a1 -= T; }
  const t0 = side === "N" || side === "W" ? L.fixed : L.fixed - T;
  const t1 = t0 + T;
  const put = (mat, s0, s1, y0, y1, inset = 0) => {
    const u0 = Math.max(a0, s0), u1 = Math.min(a1, s1);
    if (u1 - u0 < 0.02 || y1 - y0 < 0.02) return;
    const c0 = t0 + inset, c1 = t1 - inset;
    if (L.axis === "x") kit.box(mat, u0, y0, c0, u1, y1, c1);
    else kit.box(mat, c0, y0, u0, c1, y1, u1);
  };
  const ops = openings.filter((o) => o.a1 > a0 && o.a0 < a1).sort((p, q) => p.a0 - q.a0);
  let cursor = a0;
  for (const o of ops) {
    put("wall", cursor, o.a0, 0, height);
    const top = Math.min(o.y1, height);
    put("wall", o.a0, o.a1, 0, o.y0);
    if (o.y1 < height) put("wall", o.a0, o.a1, o.y1, height);
    if (o.kind === "window" && top > o.y0) {
      put("glass", o.a0, o.a1, o.y0, top, T * 0.42);
      put("frame", o.a0, o.a0 + 0.12, o.y0, top, T * 0.3);
      put("frame", o.a1 - 0.12, o.a1, o.y0, top, T * 0.3);
      put("frame", o.a0, o.a1, o.y0 - 0.08, o.y0, T * 0.2);
    }
    cursor = o.a1;
  }
  put("wall", cursor, a1, 0, height);
  if (cut) {
    // dark cap where the section cuts the wall, as on a drawing
    const capH = 0.05;
    let c = a0;
    for (const o of ops) if (o.y1 >= height) { put("poche", c, o.a0, height, height + capH); c = o.a1; }
    put("poche", c, a1, height, height + capH);
  }
}

function windowsFor(type, zone, span, a0) {
  // returns window openings on an outer wall of a given span
  const out = [];
  const tall = zone === "public";
  const wet = zone === "wet" || type === "utility";
  const n = span > 17 ? 2 : 1;
  const width = wet ? Math.min(2.5, span - 1.5) : Math.min(tall ? span * 0.62 / n : 5.5, span / n - 1.6);
  if (width < 1.5) return out;
  const y0 = wet ? 5.6 : tall ? 1 : type === "kitchen" ? 3.6 : 2.6;
  const y1 = wet ? 7.2 : 7.6;
  for (let k = 0; k < n; k++) {
    const c = a0 + span * (k + 0.5) / n;
    out.push({ a0: c - width / 2, a1: c + width / 2, y0, y1, kind: "window" });
  }
  return out;
}

/* ------------------------------------------------------------------ furniture */
function furnish(kit, r, type, back) {
  const f = frame(r, back);
  const { L, D } = f;
  const t = T + 0.15;
  const bed = (bw, bl) => {
    const c = L / 2;
    f.put(kit, "wood", c - bw / 2 - 0.3, c + bw / 2 + 0.3, t, t + 0.35, 0, 3.7);
    f.put(kit, "wood", c - bw / 2, c + bw / 2, t + 0.35, t + 0.35 + bl, 0, 1.1);
    f.put(kit, "fabric", c - bw / 2 + 0.1, c + bw / 2 - 0.1, t + 0.4, t + 0.3 + bl, 1.1, 1.9);
    f.put(kit, "white", c - bw / 2 + 0.4, c + bw / 2 - 0.4, t + 0.5, t + 1.7, 1.9, 2.3);
    if (L > bw + 5) {
      f.put(kit, "wood", c - bw / 2 - 2.1, c - bw / 2 - 0.5, t, t + 1.5, 0, 1.8);
      f.put(kit, "wood", c + bw / 2 + 0.5, c + bw / 2 + 2.1, t, t + 1.5, 0, 1.8);
    }
    if (D > bl + 5) f.put(kit, "wood", t, t + 2, t + bl + 1.6, Math.min(D - t - 3.6, t + bl + 1.6 + Math.max(3, L * 0.45)), 0, 7);
  };
  switch (type) {
    case "master": bed(6, 6.6); break;
    case "bedroom": case "guest": bed(5, 6.5); break;
    case "staff": bed(3, 6.3); break;
    case "living": case "drawing": case "lounge": {
      const w = Math.min(L - 3, 9), c = L / 2;
      f.put(kit, "rug", c - w / 2 - 0.5, c + w / 2 + 0.5, t + 2.4, Math.min(D - 2, t + 10), 0.02, 0.06);
      f.put(kit, "fabric", c - w / 2, c + w / 2, t + 0.3, t + 3, 0, 1.4);
      f.put(kit, "fabric", c - w / 2, c + w / 2, t + 0.3, t + 0.9, 1.4, 2.7);
      if (D > 11) {
        f.put(kit, "fabric", c - w / 2, c - w / 2 + 2.8, t + 3, t + 7.5, 0, 1.4);
        f.put(kit, "fabric", c - w / 2, c - w / 2 + 0.6, t + 3, t + 7.5, 1.4, 2.7);
      }
      f.put(kit, "stone", c - 1.7, c + 1.7, t + 4.4, t + 6.4, 0, 1.35);
      if (D > 13) { f.put(kit, "fabric", c + 0.6, c + 3.2, t + 8, t + 10.4, 0, 2.6); }
      if (type === "lounge") f.put(kit, "dark", c - 3, c + 3, D - t - 0.5, D - t, 3.2, 6.4);
      break;
    }
    case "dining": {
      const along = r.w >= r.d, cx = r.x + r.w / 2, cz = r.y + r.d / 2;
      const tl = Math.min(7, (along ? r.w : r.d) - 4.5), tw = 3.4;
      const [hx, hz] = along ? [tl / 2, tw / 2] : [tw / 2, tl / 2];
      kit.box("wood", cx - 0.6, 0, cz - 0.6, cx + 0.6, 2.35, cz + 0.6);
      kit.box("stone", cx - hx, 2.35, cz - hz, cx + hx, 2.5, cz + hz);
      const seats = Math.max(2, Math.floor(tl / 2.2));
      for (let k = 0; k < seats; k++) {
        const s = -tl / 2 + (k + 0.5) * (tl / seats);
        for (const side of [-1, 1]) {
          const [x, z] = along ? [cx + s, cz + side * (hz + 0.9)] : [cx + side * (hx + 0.9), cz + s];
          kit.box("fabric", x - 0.7, 0, z - 0.7, x + 0.7, 1.5, z + 0.7);
          const [bx, bz] = along ? [x, z + side * 0.55] : [x + side * 0.55, z];
          kit.box("fabric", bx - (along ? 0.7 : 0.15), 1.5, bz - (along ? 0.15 : 0.7), bx + (along ? 0.7 : 0.15), 3.1, bz + (along ? 0.15 : 0.7));
        }
      }
      break;
    }
    case "kitchen": {
      f.put(kit, "wood", t, L - t, t, t + 2, 0, 2.8);
      f.put(kit, "white", t, L - t, t, t + 2.1, 2.8, 2.95);
      f.put(kit, "wood", t, L - t, t, t + 1.2, 5, 7.2);
      if (D > 8) { f.put(kit, "wood", t, t + 2, t + 2, Math.min(D - t - 3.5, t + D * 0.55), 0, 2.8); f.put(kit, "white", t, t + 2.1, t + 2, Math.min(D - t - 3.5, t + D * 0.55), 2.8, 2.95); }
      if (L > 9) f.put(kit, "wood", L - t - 2.2, L - t, t + 2.1, t + 4.3, 0, 7);
      if (D > 13 && L > 11) { f.put(kit, "wood", L / 2 - 2.5, L / 2 + 2.5, D / 2, D / 2 + 2.6, 0, 2.8); f.put(kit, "stone", L / 2 - 2.6, L / 2 + 2.6, D / 2 - 0.1, D / 2 + 2.7, 2.8, 2.95); }
      break;
    }
    case "utility": f.put(kit, "stone", t, L - t, t, t + 1.8, 0, 2.8); f.put(kit, "white", L - t - 2.1, L - t - 0.1, t + 2, t + 4, 0, 2.8); break;
    case "store": f.put(kit, "wood", t, t + 1.5, t, D - t - 3, 0, 7); f.put(kit, "wood", L - t - 1.5, L - t, t, D - t - 3, 0, 7); break;
    case "study": f.put(kit, "wood", L / 2 - 2.6, L / 2 + 2.6, t, t + 2.2, 0, 2.5); f.put(kit, "fabric", L / 2 - 0.8, L / 2 + 0.8, t + 2.6, t + 4.2, 0, 1.6); f.put(kit, "wood", t, t + 1.2, t + 1, D - t - 3, 0, 7); break;
    case "walkin": f.put(kit, "wood", t, t + 2, t, D - t - 3, 0, 7.2); if (L > 6) f.put(kit, "wood", L - t - 2, L - t, t, D - t - 3, 0, 7.2); f.put(kit, "fabric", L / 2 - 0.9, L / 2 + 0.9, D / 2 - 0.9, D / 2 + 0.9, 0, 1.4); break;
    case "puja": {
      const c = L / 2;
      f.put(kit, "stone", c - 1.8, c + 1.8, t, t + 1.8, 0, 1.2);
      f.put(kit, "wood", c - 1.5, c + 1.5, t, t + 1.5, 1.2, 5);
      f.put(kit, "accent", c - 1.6, c + 1.6, t, t + 1.6, 5, 5.4);
      f.put(kit, "accent", c - 0.6, c + 0.6, t + 0.2, t + 1.2, 5.4, 6.4);
      f.put(kit, "rug", c - 1.5, c + 1.5, t + 2.4, t + 4.6, 0.02, 0.06);
      break;
    }
    case "washroom": case "ensuite": case "powder": {
      f.put(kit, "white", L - t - 2.2, L - t - 0.8, t, t + 2.3, 0, 1.4);
      f.put(kit, "white", L - t - 2.2, L - t - 0.8, t, t + 0.6, 1.4, 2.8);
      f.put(kit, "stone", t + 0.3, Math.min(L - t - 2.6, t + 3.6), t, t + 1.7, 0, 2.8);
      f.put(kit, "glass", t + 0.3, Math.min(L - t - 2.6, t + 3.6), t, t + 0.12, 3.6, 6.4);
      if (type !== "powder" && D > 7.5) { f.put(kit, "white", t, L - t, D - t - 3.4, D - t, 0, 0.18); f.put(kit, "glass", t, L - t, D - t - 3.5, D - t - 3.42, 0.18, 6.8); }
      break;
    }
    case "foyer": f.put(kit, "wood", L / 2 - 2, L / 2 + 2, t, t + 1.2, 0, 2.8); f.put(kit, "accent", L / 2 - 1.2, L / 2 + 1.2, t, t + 0.12, 3.6, 6.2); break;
    case "theatre": {
      f.put(kit, "dark", 1.5, L - 1.5, t, t + 0.2, 1.4, 7.6);
      const seats = Math.max(2, Math.floor((L - 2) / 2.8));
      for (const b of [D * 0.48, D * 0.74]) for (let k = 0; k < seats; k++) {
        const a = (L - seats * 2.8) / 2 + k * 2.8;
        f.put(kit, "accent", a + 0.15, a + 2.65, b, b + 2.6, 0, 1.5);
        f.put(kit, "accent", a + 0.15, a + 2.65, b + 2.1, b + 2.6, 1.5, 3.1);
      }
      break;
    }
    case "gym": f.put(kit, "rug", t + 1, L - t - 1, t + 1, D - t - 1, 0.02, 0.07); f.put(kit, "steel", t + 1.5, t + 3.3, t + 1.5, t + 7, 0, 4.2); f.put(kit, "steel", L - t - 4, L - t - 1.5, t + 1.5, t + 4.5, 0, 6.5); break;
    case "parking": {
      const along = r.d >= r.w, cx = r.x + r.w / 2, cz = r.y + r.d / 2;
      const [hx, hz] = along ? [3, 7.2] : [7.2, 3];
      kit.box("car", cx - hx, 0.7, cz - hz, cx + hx, 2.9, cz + hz);
      const [kx, kz] = along ? [2.6, 3.6] : [3.6, 2.6];
      kit.box("dark", cx - kx, 2.9, cz - kz, cx + kx, 4.5, cz + kz);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const wx = cx + sx * (hx - (along ? 0.1 : 2.2)), wz = cz + sz * (hz - (along ? 2.2 : 0.1));
        kit.box("dark", wx - (along ? 0.35 : 1.1), 0, wz - (along ? 1.1 : 0.35), wx + (along ? 0.35 : 1.1), 1.5, wz + (along ? 1.1 : 0.35));
      }
      break;
    }
    case "terrace": {
      f.put(kit, "stone", t, L - t, t, t + 1.8, 0, 1.6); f.put(kit, "plant", t + 0.2, L - t - 0.2, t + 0.2, t + 1.6, 1.6, 3);
      f.put(kit, "stone", t, t + 1.8, t + 1.8, D - t, 0, 1.6); f.put(kit, "plant", t + 0.2, t + 1.6, t + 2, D - t - 0.2, 1.6, 2.8);
      const pa0 = L * 0.35, pa1 = L - t - 1.5, pb0 = D * 0.3, pb1 = D - t - 1.5;
      if (pa1 - pa0 > 5 && pb1 - pb0 > 5) {
        for (const a of [pa0, pa1 - 0.5]) for (const b of [pb0, pb1 - 0.5]) f.put(kit, "wood", a, a + 0.5, b, b + 0.5, 0, 8.4);
        for (let a = pa0; a <= pa1; a += 1.4) f.put(kit, "wood", a, a + 0.3, pb0 - 0.4, pb1 + 0.4, 8.4, 8.8);
        f.put(kit, "fabric", pa0 + 1, pa0 + 3.4, pb0 + 1.2, pb1 - 1.2, 0, 1.3);
      }
      break;
    }
    case "balcony": f.put(kit, "fabric", 1, 2.6, D / 2 - 0.8, D / 2 + 0.8, 0, 1.5); f.put(kit, "fabric", L - 2.6, L - 1, D / 2 - 0.8, D / 2 + 0.8, 0, 1.5); f.put(kit, "wood", L / 2 - 0.8, L / 2 + 0.8, D / 2 - 0.8, D / 2 + 0.8, 0, 1.6); break;
    default: break;
  }
}

/* ------------------------------------------------------------------ the model */
function buildModel(s, api, opts) {
  const st = api.site(s);
  const p = st.plate;
  const c = api.core(s, st);
  const floors = s.floors;
  const above = floors.filter((f) => f.name !== "Basement");
  const hasBasement = floors.some((f) => f.name === "Basement");
  const activeIdx = floors.findIndex((f) => f.id === opts.active);
  // the basement can only be seen with the house lifted off it, so choosing it shows it on its own, cut open
  const basementView = activeIdx >= 0 && floors[activeIdx].name === "Basement";
  const levelOf = (f) => (f.name === "Basement" ? -1 : above.indexOf(f));
  const topLevel = above.length - 1;
  const group = new THREE.Group();
  const labels = [];
  const kits = [];

  floors.forEach((f, fi) => {
    const level = levelOf(f);
    if ((opts.peel || basementView) && activeIdx >= 0 && fi > activeIdx) return;
    const kit = new Kit();
    const cut = opts.cut || ((opts.peel || basementView) && fi === activeIdx);
    const wallH = cut ? CUT : H;
    const hasBelow = level > 0 || (level === 0 && hasBasement);

    // slab, with a hole over the stair when there is a floor below
    const slab = (x0, z0, x1, z1) => kit.box("slab", x0, -SLAB, z0, x1, 0, z1);
    if (hasBelow) {
      slab(p.x, p.y, p.x + p.w, c.y); slab(p.x, c.y + c.d, p.x + p.w, p.y + p.d);
      slab(p.x, c.y, c.x, c.y + c.d); slab(c.x + c.w, c.y, p.x + p.w, c.y + c.d);
    } else slab(p.x, p.y, p.x + p.w, p.y + p.d);
    if (level === 0) kit.box("stone", p.x, -PLINTH, p.y, p.x + p.w, -SLAB, p.y + p.d);   // plinth travels with the ground floor

    const rooms = f.rooms.filter((r) => r.x !== null && r.x !== undefined && api.ROOMS[r.type]);
    for (const r of rooms) {
      const def = api.ROOMS[r.type], zone = def.zone;
      const open = zone === "open", parking = zone === "vehicle";
      kit.box(`zone-${zone}`, r.x + 0.02, 0, r.y + 0.02, r.x + r.w - 0.02, 0.05, r.y + r.d - 0.02);

      const outer = SIDES.filter((sd) => onPlateEdge(r, sd, p));
      let doorSide;
      const parent = r.parent && rooms.find((q) => q.id === r.parent);
      if (parent) doorSide = touching(r, parent)[0];
      if (!doorSide) doorSide = towardCentre(r, p, outer);
      const back = OPP[doorSide];

      if (parking) {
        for (const [x, z] of [[r.x, r.y], [r.x + r.w - 1, r.y], [r.x, r.y + r.d - 1], [r.x + r.w - 1, r.y + r.d - 1]]) kit.box("wall", x, 0, z, x + 1, wallH, z + 1);
      } else if (open) {
        for (const sd of SIDES) {
          if (sd === doorSide && !outer.includes(sd)) continue;
          const L = sideLine(r, sd);
          const rail = r.type === "balcony" ? "glass" : "wall";
          const hgt = r.type === "balcony" ? 3.4 : 3.2;
          if (L.axis === "x") {
            const z0 = sd === "N" ? L.fixed : L.fixed - 0.3;
            kit.box(rail, L.a0, 0, z0, L.a1, hgt, z0 + 0.3);
            if (rail === "glass") kit.box("steel", L.a0, hgt, z0 - 0.05, L.a1, hgt + 0.15, z0 + 0.35);
          } else {
            const x0 = sd === "W" ? L.fixed : L.fixed - 0.3;
            kit.box(rail, x0, 0, L.a0, x0 + 0.3, hgt, L.a1);
            if (rail === "glass") kit.box("steel", x0 - 0.05, hgt, L.a0, x0 + 0.35, hgt + 0.15, L.a1);
          }
        }
      } else {
        for (const sd of SIDES) {
          const L = sideLine(r, sd);
          const span = L.a1 - L.a0;
          const ops = [];
          if (sd === doorSide && span > 4) {
            const w = r.type === "foyer" || r.type === "drawing" ? 4 : 3;
            const mid = L.a0 + span / 2;
            ops.push({ a0: mid - w / 2, a1: mid + w / 2, y0: 0, y1: 7.2, kind: "door" });
          }
          if (outer.includes(sd)) {
            const win = windowsFor(r.type, zone, span, L.a0);
            for (const o of win) if (!ops.some((d) => o.a0 < d.a1 + 0.6 && d.a0 - 0.6 < o.a1)) ops.push(o);
          }
          wallRun(kit, r, sd, wallH, ops, cut);
        }
      }
      furnish(kit, r, r.type, back);
      if (opts.labels && (fi === activeIdx || (cut && opts.explode >= 6))) labels.push({ text: def.label, x: r.x + r.w / 2, z: r.y + r.d / 2, level, floor: fi, cut });
    }

    // stair core: walls, a dog-leg flight up to the next floor, and the lift
    const parts = api.coreParts(c);
    const coreRect = { x: c.x, y: c.y, w: c.w, d: c.d };
    const coreDoor = towardCentre(coreRect, p, []);
    kit.box("zone-core", c.x, 0, c.y, c.x + c.w, 0.05, c.y + c.d);
    for (const sd of SIDES) {
      const L = sideLine(coreRect, sd), span = L.a1 - L.a0, mid = L.a0 + span / 2;
      const ops = sd === coreDoor ? [{ a0: mid - 2.5, a1: mid + 2.5, y0: 0, y1: 7.6, kind: "door" }] : [];
      wallRun(kit, coreRect, sd, wallH, ops, cut);
    }
    const floorAbove = level >= 0 ? level < topLevel : true;
    if (floorAbove) {
      const rise = FH / 16, tread = 1;
      const v0 = T + 0.1, half = (c.vertical ? c.w : c.d) / 2;
      const runOrigin = c.vertical ? c.y + T : c.x + T;
      const across0 = c.vertical ? c.x : c.y;
      const stepBox = (u0, u1, w0, w1, y1) => {
        if (c.vertical) kit.box("stair", across0 + w0, 0, u0, across0 + w1, y1, u1);
        else kit.box("stair", u0, 0, across0 + w0, u1, y1, across0 + w1);
      };
      for (let k = 0; k < 8; k++) stepBox(runOrigin + k * tread, runOrigin + (k + 1) * tread, v0, half - 0.15, (k + 1) * rise);
      const coreRun = (c.vertical ? c.d : c.w) - 2 * T - 0.05;
      stepBox(runOrigin + 8, runOrigin + Math.min(9.4, coreRun), v0, 2 * half - v0, 8 * rise);
      for (let k = 0; k < 8; k++) stepBox(runOrigin + 8 - (k + 1) * tread, runOrigin + 8 - k * tread, half + 0.15, 2 * half - v0, 8 * rise + (k + 1) * rise);
      if (c.vertical) kit.box("steel", across0 + half - 0.15, 0, runOrigin, across0 + half + 0.15, FH, runOrigin + 8);
      else kit.box("steel", runOrigin, 0, across0 + half - 0.15, runOrigin + 8, FH, across0 + half + 0.15);
    }
    if (parts.lift) kit.box("lift", parts.lift.x, 0, parts.lift.y, parts.lift.x + parts.lift.width, wallH, parts.lift.y + parts.lift.height);

    // roof over the enclosed rooms of the top floor, with a parapet
    if (level === topLevel && !cut) {
      const covered = [...rooms.filter((r) => api.ROOMS[r.type].zone !== "open"), coreRect];
      for (const r of covered) kit.box("slab", r.x, H, r.y, r.x + r.w, H + SLAB, r.y + r.d);
      for (const r of covered) for (const sd of SIDES) if (onPlateEdge(r, sd, p)) {
        const L = sideLine(r, sd);
        if (L.axis === "x") { const z0 = sd === "N" ? L.fixed : L.fixed - 0.4; kit.box("wall", L.a0, H + SLAB, z0, L.a1, H + SLAB + 2.6, z0 + 0.4); }
        else { const x0 = sd === "W" ? L.fixed : L.fixed - 0.4; kit.box("wall", x0, H + SLAB, L.a0, x0 + 0.4, H + SLAB + 2.6, L.a1); }
      }
    }
    kits.push({ kit, level, fi });
  });

  // site: plinth, ground with a cut for the basement, boundary wall, gate, drive and road
  const site = new Kit();
  const W = st.W, D = st.D;
  if (!hasBasement) site.box("ground", 0, -0.15, 0, W, 0, D);
  else {
    site.box("grass", 0, -0.15, 0, W, 0, p.y); site.box("grass", 0, -0.15, p.y + p.d, W, 0, D);
    site.box("grass", 0, -0.15, p.y, p.x, 0, p.y + p.d); site.box("grass", p.x + p.w, -0.15, p.y, W, 0, p.y + p.d);
  }
  if (!hasBasement) {
    site.box("grass", 0, 0, 0, W, 0.04, p.y - 0.01); site.box("grass", 0, 0, p.y + p.d + 0.01, W, 0.04, D);
    site.box("grass", 0, 0, p.y, p.x - 0.01, 0.04, p.y + p.d); site.box("grass", p.x + p.w + 0.01, 0, p.y, W, 0.04, p.y + p.d);
  }
  const ground = floors.find((f) => f.name === "Ground");
  const park = ground && ground.rooms.find((r) => r.type === "parking" && r.x !== null && r.x !== undefined);
  const facing = s.facing;
  const roadAlongX = facing === "N" || facing === "S";
  const gateMid = park ? (roadAlongX ? park.x + park.w / 2 : park.y + park.d / 2) : (roadAlongX ? W / 2 : D / 2);
  const gateHalf = 6;
  const bw = 0.6, bh = 4.5;
  const wallSeg = (x0, z0, x1, z1) => site.box("stone", x0, 0, z0, x1, bh, z1);
  const edge = { N: [0, 0, W, bw], S: [0, D - bw, W, D], W: [0, 0, bw, D], E: [W - bw, 0, W, D] };
  for (const sd of SIDES) {
    const [x0, z0, x1, z1] = edge[sd];
    if (sd !== facing) { wallSeg(x0, z0, x1, z1); continue; }
    if (roadAlongX) { wallSeg(x0, z0, gateMid - gateHalf, z1); wallSeg(gateMid + gateHalf, z0, x1, z1); for (let g = gateMid - gateHalf; g < gateMid + gateHalf - 0.2; g += 0.7) site.box("frame", g, 0.2, z0 + 0.15, g + 0.25, bh + 0.3, z1 - 0.15); }
    else { wallSeg(x0, z0, x1, gateMid - gateHalf); wallSeg(x0, gateMid + gateHalf, x1, z1); for (let g = gateMid - gateHalf; g < gateMid + gateHalf - 0.2; g += 0.7) site.box("frame", x0 + 0.15, 0.2, g, x1 - 0.15, bh + 0.3, g + 0.25); }
  }
  if (roadAlongX) {
    const z0 = facing === "S" ? p.y + p.d : 0, z1 = facing === "S" ? D : p.y;
    site.box("paving", gateMid - gateHalf + 0.5, 0, z0, gateMid + gateHalf - 0.5, 0.08, z1);
    const rz0 = facing === "S" ? D : -30, rz1 = facing === "S" ? D + 30 : 0;
    site.box("road", -20, -0.12, rz0, W + 20, -0.02, rz1);
    for (let x = -18; x < W + 18; x += 8) site.box("white", x, -0.02, (rz0 + rz1) / 2 - 0.2, x + 4, 0, (rz0 + rz1) / 2 + 0.2);
  } else {
    const x0 = facing === "E" ? p.x + p.w : 0, x1 = facing === "E" ? W : p.x;
    site.box("paving", x0, 0, gateMid - gateHalf + 0.5, x1, 0.08, gateMid + gateHalf - 0.5);
    const rx0 = facing === "E" ? W : -30, rx1 = facing === "E" ? W + 30 : 0;
    site.box("road", rx0, -0.12, -20, rx1, -0.02, D + 20);
    for (let z = -18; z < D + 18; z += 8) site.box("white", (rx0 + rx1) / 2 - 0.2, -0.02, z, (rx0 + rx1) / 2 + 0.2, 0, z + 4);
  }
  // the land around the plot: four pieces, so it never closes over a basement dig inside the plot
  site.box("surround", -60, -0.3, -60, W + 60, -0.16, 0);
  site.box("surround", -60, -0.3, D, W + 60, -0.16, D + 60);
  site.box("surround", -60, -0.3, 0, 0, -0.16, D);
  site.box("surround", W, -0.3, 0, W + 60, -0.16, D);

  return { st, kits, site, labels, group, levelOf, hasBasement, basementActive: basementView, W, D, topLevel };
}

/* ------------------------------------------------------------------ labels */
function labelSprite(text) {
  const pad = 18, size = 44;
  const cvs = document.createElement("canvas");
  const ctx = cvs.getContext("2d");
  ctx.font = `500 ${size}px Jost, "Helvetica Neue", Arial, sans-serif`;
  const w = Math.ceil(ctx.measureText(text).width) + pad * 2, h = size + pad * 1.4;
  cvs.width = w; cvs.height = h;
  ctx.font = `500 ${size}px Jost, "Helvetica Neue", Arial, sans-serif`;
  ctx.fillStyle = "rgba(28,26,27,.86)";
  const r = h / 2;
  ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(w - r, 0); ctx.arc(w - r, r, r, -Math.PI / 2, Math.PI / 2); ctx.lineTo(r, h); ctx.arc(r, r, r, Math.PI / 2, -Math.PI / 2); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.textBaseline = "middle"; ctx.fillText(text, pad, h / 2 + 2);
  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
  const sp = new THREE.Sprite(mat);
  const scale = 0.038;
  sp.scale.set(w * scale, h * scale, 1);
  sp.renderOrder = 10;
  sp.userData.label = true;
  return sp;
}

/* ------------------------------------------------------------------ viewer */
export function mount(container, api) {
  // phones and modest machines get a lighter setup
  const lowEnd = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4 || (matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 600);
  const renderer = new THREE.WebGLRenderer({ antialias: !(lowEnd && (devicePixelRatio || 1) >= 2), alpha: true, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lowEnd ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);
  container.appendChild(renderer.domElement);
  renderer.domElement.setAttribute("aria-hidden", "true");

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const hemi = new THREE.HemisphereLight(0xfffaf4, 0xb9ad9f, 0.9);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1e0, 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(lowEnd ? 1024 : 2048, lowEnd ? 1024 : 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  const camera = new THREE.PerspectiveCamera(32, 1, 1, 4000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 20;
  controls.maxDistance = 600;

  const materials = {};
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x2f2a2c, transparent: true, opacity: 0.26 });
  const EDGED = new Set(["wall", "slab", "stone", "stair", "wood", "fabric", "white", "poche", "lift", "car", "accent", "dark", "steel", "frame"]);
  const mat = (name, zones) => {
    if (materials[name]) return materials[name];
    let spec = MATS[name];
    if (!spec && name.startsWith("zone-")) {
      const z = zones[name.slice(5)];
      const tint = z ? new THREE.Color(z.fill).lerp(new THREE.Color(z.edge), 0.32) : new THREE.Color("#e6e1da");
      spec = { color: "#" + tint.getHexString(), roughness: 0.85 };
    }
    spec = spec || MATS.wall;
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(spec.color), roughness: spec.roughness ?? 0.8, metalness: spec.metalness ?? 0 });
    if (spec.opacity !== undefined) { m.transparent = true; m.opacity = spec.opacity; m.depthWrite = false; }
    m.name = name;
    return (materials[name] = m);
  };

  let state = null, opts = { cut: false, peel: false, explode: 0, labels: true, active: null };
  let model = null, root = null, frameQueued = false, home = null, autoSpin = false;

  const render = () => { renderer.render(scene, camera); };
  const loop = () => {
    frameQueued = false;
    const moved = controls.update();
    render();
    if (moved || autoSpin) queue();
  };
  const queue = () => { if (!frameQueued) { frameQueued = true; requestAnimationFrame(loop); } };
  controls.addEventListener("change", queue);

  function disposeRoot() {
    if (!root) return;
    root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material && o.userData.label) { o.material.map.dispose(); o.material.dispose(); }
      else if (o.material && o.userData.ownMat) o.material.dispose();
    });
    scene.remove(root);
    root = null;
  }

  function rebuild() {
    if (!state) return;
    disposeRoot();
    model = buildModel(state, api, opts);
    root = new THREE.Group();
    root.name = "DS brief model";
    const zones = api.ZONES;
    const addKit = (kit, parent, name) => {
      for (const [mname, bucket] of kit.buckets) {
        const g = bucket.geometry();
        if (!g) continue;
        const mesh = new THREE.Mesh(g, mat(mname, zones));
        mesh.name = `${name} ${mname}`;
        mesh.castShadow = mname !== "glass";
        mesh.receiveShadow = true;
        parent.add(mesh);
        if (EDGED.has(mname)) {
          const lines = new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), edgeMat);
          lines.name = `${name} ${mname} edges`;
          parent.add(lines);
        }
      }
    };
    for (const { kit, level, fi } of model.kits) {
      const g = new THREE.Group();
      const lift = level >= 0 ? level * (FH + opts.explode) : -(FH + opts.explode);
      g.position.y = PLINTH + lift;
      g.name = state.floors[fi].name + " floor";
      addKit(kit, g, g.name);
      root.add(g);
      for (const l of model.labels.filter((q) => q.floor === fi)) {
        const sp = labelSprite(l.text);
        // over a cut-away the label hangs just above the cut; on the closed model it sits just above that floor's roof line
        sp.position.set(l.x, l.cut ? CUT + 2.2 : FH + 1.6, l.z);
        g.add(sp);
      }
    }
    const siteGroup = new THREE.Group();
    siteGroup.name = "Site";
    addKit(model.site, siteGroup, "Site");
    // a few trees in the setbacks
    const trunkGeo = new THREE.CylinderGeometry(0.35, 0.45, 6, 7);
    const crownGeo = new THREE.IcosahedronGeometry(4.2, 1);
    const st = model.st, pl = st.plate;
    const spots = [[2.8, 2.8], [st.W - 2.8, 2.8], [2.8, st.D - 2.8], [st.W - 2.8, st.D - 2.8]].filter(([x, z]) => x < pl.x - 1.5 || x > pl.x + pl.w + 1.5 || z < pl.y - 1.5 || z > pl.y + pl.d + 1.5);
    for (const [x, z] of spots.slice(0, 3)) {
      const trunk = new THREE.Mesh(trunkGeo, mat("wood", zones)); trunk.position.set(x, 3, z); trunk.castShadow = true; trunk.name = "Tree trunk";
      const crown = new THREE.Mesh(crownGeo, mat("plant", zones)); crown.position.set(x, 8.6, z); crown.castShadow = true; crown.receiveShadow = true; crown.name = "Tree crown";
      crown.scale.set(1, 0.9, 1);
      siteGroup.add(trunk, crown);
    }
    // looking at the basement: the ground turns see-through, so the floor below the house reads clearly
    if (model.basementActive) {
      const SEE = new Set(["grass", "ground", "surround", "road", "paving", "white"]);
      siteGroup.traverse((o) => {
        const nm = (o.name || "").replace(/^Site /, "");
        if (!o.isMesh || !SEE.has(nm)) return;
        o.material = o.material.clone();
        o.material.transparent = true; o.material.opacity = 0.22; o.material.depthWrite = false;
        o.castShadow = false;
        o.userData.ownMat = true;
      });
    }
    root.add(siteGroup);
    scene.add(root);

    // sun and shadow box fitted to the plot
    const span = Math.max(st.W, st.D) + 40;
    const height = (model.topLevel + 1) * (FH + opts.explode) + 20;
    sun.position.set(st.W / 2 + span * 0.55, height + span * 0.6, st.D / 2 + span * 0.35);
    sun.target.position.set(st.W / 2, 0, st.D / 2);
    const sc = sun.shadow.camera;
    sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.near = 1; sc.far = span * 4;
    sc.updateProjectionMatrix();

    if (!home) frameView();
    queue();
  }

  function frameView() {
    const st = model.st, f = state.facing;
    const height = (model.topLevel + 1) * FH + PLINTH;
    const centre = new THREE.Vector3(st.W / 2, height * 0.38, st.D / 2);
    const size = Math.max(st.W, st.D, height * 1.4);
    const dist = size * 2.05;
    const dir = { S: [0.55, 0.55, 1], N: [-0.55, 0.55, -1], E: [1, 0.55, 0.55], W: [-1, 0.55, -0.55] }[f] || [1, 0.6, 1];
    const v = new THREE.Vector3(...dir).normalize().multiplyScalar(dist);
    camera.position.copy(centre).add(v);
    controls.target.copy(centre);
    controls.update();
    home = { pos: camera.position.clone(), target: centre.clone() };
    queue();
  }

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    queue();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  return {
    update(s, o = {}) {
      state = s;
      opts = { ...opts, ...o };
      rebuild();
    },
    setOptions(o) { opts = { ...opts, ...o }; rebuild(); },
    reset() { home = null; if (model) frameView(); },
    spin(on) { autoSpin = on; controls.autoRotate = on; controls.autoRotateSpeed = 0.9; queue(); },
    snapshot(filename) {
      const prev = renderer.getClearAlpha();
      const prevColor = new THREE.Color(); renderer.getClearColor(prevColor);
      renderer.setClearColor(0xf2efea, 1);
      render();
      renderer.domElement.toBlob((blob) => {
        if (blob) download(blob, filename);
        renderer.setClearColor(prevColor, prev);
        render();
      }, "image/png");
    },
    exportGLB(filename) {
      if (!state) return;
      // the file always holds the whole building, assembled, whatever the view shows
      const view = opts;
      opts = { ...opts, cut: false, peel: false, explode: 0, labels: false };
      rebuild();
      root.updateMatrixWorld(true);
      const blob = new Blob([writeGLB(root)], { type: "model/gltf-binary" });
      opts = view;
      rebuild();
      download(blob, filename);
    },
    dispose() {
      ro.disconnect();
      disposeRoot();
      Object.values(materials).forEach((m) => m.dispose());
      edgeMat.dispose();
      controls.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ------------------------------------------------------------------ glTF binary */
/* A small writer for what this model uses: triangle meshes with positions, normals and
   indices, and PBR materials with a base colour (and opacity for glass). Geometry is baked
   into world space and scaled from feet to metres. */
function writeGLB(rootObj) {
  const FT = 0.3048;
  const json = { asset: { version: "2.0", generator: "D.S. Design Sense Brief Builder" }, scene: 0, scenes: [{ name: "Brief model", nodes: [] }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [] };
  const chunks = [];
  let byteLength = 0;
  const pushView = (typed, target) => {
    const pad = (4 - (byteLength % 4)) % 4;
    if (pad) { chunks.push(new Uint8Array(pad)); byteLength += pad; }
    const bytes = new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength);
    chunks.push(bytes);
    json.bufferViews.push({ buffer: 0, byteOffset: byteLength, byteLength: bytes.byteLength, target });
    byteLength += bytes.byteLength;
    return json.bufferViews.length - 1;
  };
  const matIndex = new Map();
  const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
  rootObj.traverse((o) => {
    if (!o.isMesh || !o.visible || o.userData.label) return;
    const g = o.geometry, pos = g.getAttribute("position"), nor = g.getAttribute("normal");
    if (!pos) return;
    nm.getNormalMatrix(o.matrixWorld);
    const P = new Float32Array(pos.count * 3), N = new Float32Array(pos.count * 3);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).multiplyScalar(FT);
      P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z;
      min[0] = Math.min(min[0], v.x); min[1] = Math.min(min[1], v.y); min[2] = Math.min(min[2], v.z);
      max[0] = Math.max(max[0], v.x); max[1] = Math.max(max[1], v.y); max[2] = Math.max(max[2], v.z);
      if (nor) { n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); N[i * 3] = n.x; N[i * 3 + 1] = n.y; N[i * 3 + 2] = n.z; }
    }
    const posAcc = json.accessors.push({ bufferView: pushView(P, 34962), componentType: 5126, count: pos.count, type: "VEC3", min, max }) - 1;
    const attrs = { POSITION: posAcc };
    if (nor) attrs.NORMAL = json.accessors.push({ bufferView: pushView(N, 34962), componentType: 5126, count: pos.count, type: "VEC3" }) - 1;
    const prim = { attributes: attrs, mode: 4 };
    if (g.index) {
      const big = pos.count > 65535;
      const I = big ? new Uint32Array(g.index.array) : new Uint16Array(g.index.array);
      prim.indices = json.accessors.push({ bufferView: pushView(I, 34963), componentType: big ? 5125 : 5123, count: I.length, type: "SCALAR" }) - 1;
    }
    const m = o.material;
    if (!matIndex.has(m)) {
      const c = m.color;
      const entry = { name: m.name || "material", pbrMetallicRoughness: { baseColorFactor: [c.r, c.g, c.b, m.transparent ? m.opacity : 1], metallicFactor: m.metalness, roughnessFactor: m.roughness } };
      if (m.transparent) { entry.alphaMode = "BLEND"; entry.doubleSided = true; }
      matIndex.set(m, json.materials.push(entry) - 1);
    }
    prim.material = matIndex.get(m);
    const mesh = json.meshes.push({ name: o.name, primitives: [prim] }) - 1;
    json.scenes[0].nodes.push(json.nodes.push({ name: o.name, mesh }) - 1);
  });
  json.buffers.push({ byteLength });
  const enc = new TextEncoder();
  let jsonBytes = enc.encode(JSON.stringify(json));
  const jsonPad = (4 - (jsonBytes.length % 4)) % 4;
  if (jsonPad) { const padded = new Uint8Array(jsonBytes.length + jsonPad); padded.set(jsonBytes); padded.fill(0x20, jsonBytes.length); jsonBytes = padded; }
  const binPad = (4 - (byteLength % 4)) % 4;
  const binLength = byteLength + binPad;
  const total = 12 + 8 + jsonBytes.length + 8 + binLength;
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  dv.setUint32(12, jsonBytes.length, true); dv.setUint32(16, 0x4e4f534a, true);
  out.set(jsonBytes, 20);
  let off = 20 + jsonBytes.length;
  dv.setUint32(off, binLength, true); dv.setUint32(off + 4, 0x004e4942, true);
  off += 8;
  for (const ch of chunks) { out.set(ch, off); off += ch.byteLength; }
  return out.buffer;
}
