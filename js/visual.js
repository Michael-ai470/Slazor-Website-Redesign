// Live stage: a hall of hexagonal pillars drawn in lines, and one cloud of
// points that morphs into a form per project. The cloud reacts to the cursor:
// points drift away, brighten, and spread wider the more you stir them.
import * as THREE from "three";

const TAU = Math.PI * 2;
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

/* ---------- sampling helpers ---------- */

function onSegments(segs, n, jitter = 0.012) {
  const lens = segs.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  const total = lens.reduce((s, l) => s + l, 0);
  const out = [];
  for (let i = 0; i < n; i++) {
    let r = Math.random() * total, k = 0;
    while (r > lens[k] && k < lens.length - 1) r -= lens[k++];
    const [a, b] = segs[k], t = Math.random();
    out.push([
      a[0] + (b[0] - a[0]) * t + gauss() * jitter,
      a[1] + (b[1] - a[1]) * t + gauss() * jitter,
      a[2] + (b[2] - a[2]) * t + gauss() * jitter,
    ]);
  }
  return out;
}

const boxEdges = (cx, cy, cz, w, h, d) => {
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2;
  const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  return [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].map(([a, b]) => [v[a], v[b]]);
};

function onBoxSurface(cx, cy, cz, w, h, d, n) {
  const out = [];
  const areas = [w * h, w * h, w * d, w * d, h * d, h * d], total = areas.reduce((a, b) => a + b);
  for (let i = 0; i < n; i++) {
    let r = Math.random() * total, f = 0;
    while (r > areas[f]) r -= areas[f++];
    const u = rand(-0.5, 0.5), v = rand(-0.5, 0.5);
    const p = [
      [u * w, v * h, -d / 2], [u * w, v * h, d / 2],
      [u * w, -h / 2, v * d], [u * w, h / 2, v * d],
      [-w / 2, u * h, v * d], [w / 2, u * h, v * d],
    ][f];
    out.push([cx + p[0], cy + p[1], cz + p[2]]);
  }
  return out;
}

const ring = (cx, cy, cz, r, segs = 48, axis = "y") => {
  const s = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * TAU, b = ((i + 1) / segs) * TAU;
    const P = (t) => axis === "y" ? [cx + Math.cos(t) * r, cy, cz + Math.sin(t) * r] : [cx + Math.cos(t) * r, cy + Math.sin(t) * r, cz];
    s.push([P(a), P(b)]);
  }
  return s;
};

const ball = (c, r, n) => Array.from({ length: n }, () => {
  const u = rand(0, TAU), v = Math.acos(rand(-1, 1)), q = r * Math.cbrt(Math.random());
  return [c[0] + Math.sin(v) * Math.cos(u) * q, c[1] + Math.cos(v) * q, c[2] + Math.sin(v) * Math.sin(u) * q];
});

const haze = (n, r = 1.8) => Array.from({ length: n }, () => {
  const u = rand(0, TAU), v = Math.acos(rand(-1, 1)), rr = r * Math.cbrt(Math.random());
  return [Math.sin(v) * Math.cos(u) * rr, Math.cos(v) * rr * 0.8, Math.sin(v) * Math.sin(u) * rr];
});

// Rounded rectangle outline in the XY plane.
function roundRect(w, h, r, z = 0, seg = 8) {
  const pts = [], cs = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 1], [-w / 2 + r, -h / 2 + r, 2], [w / 2 - r, -h / 2 + r, 3]];
  cs.forEach(([cx, cy, q]) => {
    for (let i = 0; i <= seg; i++) { const a = (q + i / seg) * (Math.PI / 2); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, z]); }
  });
  return pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
}

/* ---------- forms ---------- */

const forms = {
  // Prestmit: two linked rings, value passing between them.
  exchange(n) {
    const pts = [];
    const torus = (cx, rotX, rotY, m) => {
      for (let i = 0; i < m; i++) {
        const u = rand(0, TAU), v = rand(0, TAU), R = 0.78, r = Math.random() < 0.6 ? rand(0.03, 0.07) : rand(0.08, 0.16);
        let x = (R + r * Math.cos(v)) * Math.cos(u), y = (R + r * Math.cos(v)) * Math.sin(u), z = r * Math.sin(v);
        const y1 = y * Math.cos(rotX) - z * Math.sin(rotX), z1 = y * Math.sin(rotX) + z * Math.cos(rotX);
        const x2 = x * Math.cos(rotY) + z1 * Math.sin(rotY), z2 = -x * Math.sin(rotY) + z1 * Math.cos(rotY);
        pts.push([x2 + cx, y1, z2]);
      }
    };
    torus(-0.42, 0, 0, Math.floor(n * 0.26));
    torus(0.42, Math.PI / 2, 0, Math.floor(n * 0.26));
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU, onA = k % 2 === 0;
      const c = onA ? [-0.42 + Math.cos(a) * 0.78, Math.sin(a) * 0.78, 0] : [0.42 + Math.cos(a) * 0.78, 0, Math.sin(a) * 0.78];
      pts.push(...ball(c, 0.07, Math.floor(n * 0.02)));
    }
    return pts.concat(haze(n - pts.length));
  },

  // Pouchers: stacks of coins.
  coins(n) {
    const pts = [], stacks = [[-0.75, 4, 0.1], [-0.2, 7, -0.25], [0.35, 10, 0.15], [0.9, 6, -0.1]];
    const totalCoins = stacks.reduce((s, x) => s + x[1], 0), per = Math.floor((n * 0.85) / totalCoins);
    stacks.forEach(([x, count, z]) => {
      for (let c = 0; c < count; c++) {
        const y = -0.9 + c * 0.13, r = 0.24;
        for (let k = 0; k < per; k++) {
          const a = rand(0, TAU), f = Math.random();
          if (f < 0.5) pts.push([x + Math.cos(a) * r, y + rand(0, 0.09), z + Math.sin(a) * r]);
          else if (f < 0.85) { const q = r * Math.sqrt(Math.random()); pts.push([x + Math.cos(a) * q, y + 0.09, z + Math.sin(a) * q]); }
          else pts.push([x + Math.cos(a) * r * 0.75, y + 0.09, z + Math.sin(a) * r * 0.75]);
        }
      }
    });
    return pts.concat(haze(n - pts.length));
  },

  // Homevy: a house with lit windows.
  house(n) {
    const w = 1.5, h = 0.95, d = 1.1, y0 = -0.85, yTop = y0 + h, ridge = yTop + 0.65;
    const segs = boxEdges(0, y0 + h / 2, 0, w, h, d);
    const r1 = [-w / 2, ridge, 0], r2 = [w / 2, ridge, 0];
    segs.push([r1, r2], [[-w / 2, yTop, -d / 2], r1], [[-w / 2, yTop, d / 2], r1], [[w / 2, yTop, -d / 2], r2], [[w / 2, yTop, d / 2], r2]);
    let pts = onSegments(segs, Math.floor(n * 0.42));
    for (let i = 0; i < n * 0.18; i++) {
      const s = Math.random() < 0.5 ? -1 : 1, t = Math.random();
      pts.push([rand(-w / 2, w / 2), yTop + (ridge - yTop) * t, s * (d / 2) * (1 - t)]);
    }
    const win = [...boxEdges(-0.4, y0 + 0.6, d / 2, 0.3, 0.26, 0), ...boxEdges(0.4, y0 + 0.6, d / 2, 0.3, 0.26, 0), ...boxEdges(0, y0 + 0.22, d / 2, 0.24, 0.44, 0)];
    pts = pts.concat(onSegments(win, Math.floor(n * 0.12), 0.005));
    for (let i = 0; i < n * 0.1; i++) {
      const c = [[-0.4, y0 + 0.6], [0.4, y0 + 0.6]][i % 2];
      pts.push([c[0] + rand(-0.13, 0.13), c[1] + rand(-0.11, 0.11), d / 2 - rand(0, 0.25)]);
    }
    return pts.concat(haze(n - pts.length));
  },

  // Pouchers Business: floating dashboard panels with a chart.
  grid(n) {
    const panels = [[-0.62, 0.55, 0.1, 1.0, 0.6], [0.58, 0.55, -0.2, 1.0, 0.6], [-0.62, -0.2, -0.15, 1.0, 0.7], [0.58, -0.2, 0.15, 1.0, 0.7], [0, -0.92, 0, 2.2, 0.38]];
    let segs = [];
    panels.forEach(([x, y, z, w, h]) => { roundRect(w, h, 0.06, z).forEach(([a, b]) => segs.push([[a[0] + x, a[1] + y, a[2]], [b[0] + x, b[1] + y, b[2]]])); });
    let pts = onSegments(segs, Math.floor(n * 0.42), 0.006);
    const line = [];
    const ys = [0.1, 0.28, 0.18, 0.4, 0.34, 0.5];
    for (let i = 0; i < ys.length - 1; i++) line.push([[-1.05 + i * 0.18, -0.4 + ys[i] * 0.6, -0.15], [-1.05 + (i + 1) * 0.18, -0.4 + ys[i + 1] * 0.6, -0.15]]);
    pts = pts.concat(onSegments(line, Math.floor(n * 0.1), 0.006));
    [0.2, 0.45, 0.3, 0.6, 0.38].forEach((h, i) => pts.push(...onBoxSurface(0.24 + i * 0.17, -0.5 + h * 0.3, 0.15, 0.08, h * 0.6, 0.02, Math.floor(n * 0.025))));
    for (let i = 0; i < n * 0.12; i++) {
      const p = panels[(Math.random() * panels.length) | 0];
      pts.push([p[0] + rand(-p[3] / 2, p[3] / 2) * 0.9, p[1] + rand(-p[4] / 2, p[4] / 2) * 0.9, p[2]]);
    }
    return pts.concat(haze(n - pts.length));
  },

  // Blumefy: a network of nodes and links.
  network(n) {
    const nodes = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < 16; i++) {
      const y = 1 - (i / 15) * 2, r = Math.sqrt(1 - y * y), t = golden * i;
      nodes.push([Math.cos(t) * r * 1.15, y * 1.05, Math.sin(t) * r * 1.15]);
    }
    nodes.push([0, 0, 0]);
    const links = [];
    nodes.forEach((a, i) => {
      const near = nodes.map((b, j) => [j, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])]).filter(([j]) => j !== i).sort((x, y) => x[1] - y[1]).slice(0, 3);
      near.forEach(([j]) => { if (j > i) links.push([a, nodes[j]]); });
      if (i % 3 === 0 && i < 16) links.push([a, [0, 0, 0]]);
    });
    const pts = onSegments(links, Math.floor(n * 0.45), 0.006);
    nodes.forEach((c, i) => pts.push(...ball(c, i === 16 ? 0.16 : 0.07, Math.floor((n * 0.4) / nodes.length) * (i === 16 ? 2 : 1))));
    return pts.concat(haze(n - pts.length));
  },

  // Prandie: a ledger of rising bars on a grid.
  ledger(n) {
    const pts = [], cols = 6, rows = 3, gap = 0.36;
    const heights = [0.35, 0.6, 0.5, 0.9, 1.15, 1.6, 0.25, 0.45, 0.7, 0.65, 1.0, 1.3, 0.2, 0.3, 0.55, 0.5, 0.8, 1.05];
    const per = Math.floor((n * 0.72) / (cols * rows));
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const h = heights[r * cols + c], x = (c - (cols - 1) / 2) * gap, z = (r - (rows - 1) / 2) * gap;
      pts.push(...onSegments(boxEdges(x, -0.8 + h / 2, z, 0.2, h, 0.2), Math.floor(per * 0.55)));
      pts.push(...onBoxSurface(x, -0.8 + h / 2, z, 0.2, h, 0.2, Math.floor(per * 0.45)));
    }
    const grid = [];
    for (let i = -6; i <= 6; i++) grid.push([[i * 0.18, -0.8, -1.1], [i * 0.18, -0.8, 1.1]], [[-1.1, -0.8, i * 0.18], [1.1, -0.8, i * 0.18]]);
    pts.push(...onSegments(grid, Math.floor(n * 0.16), 0.004));
    return pts.concat(haze(n - pts.length));
  },

  // Orra: a card with a chip and a contactless mark.
  card(n) {
    const w = 2.0, h = 1.26, t = 0.05, tilt = -0.35;
    let segs = [...roundRect(w, h, 0.12, t), ...roundRect(w, h, 0.12, -t)];
    segs = segs.concat(roundRect(0.34, 0.26, 0.04, t + 0.001).map(([a, b]) => [[a[0] - 0.55, a[1] + 0.12, a[2]], [b[0] - 0.55, b[1] + 0.12, b[2]]]));
    for (let k = 1; k <= 3; k++) {
      for (let i = 0; i < 12; i++) {
        const a1 = -0.6 + (i / 12) * 1.2, a2 = -0.6 + ((i + 1) / 12) * 1.2, r = 0.07 + k * 0.06;
        segs.push([[0.62 + Math.cos(a1) * r, 0.2 + Math.sin(a1) * r, t], [0.62 + Math.cos(a2) * r, 0.2 + Math.sin(a2) * r, t]]);
      }
    }
    let pts = onSegments(segs, Math.floor(n * 0.5), 0.006);
    for (let i = 0; i < n * 0.32; i++) {
      const x = rand(-w / 2 + 0.05, w / 2 - 0.05), y = rand(-h / 2 + 0.05, h / 2 - 0.05);
      const sheen = Math.abs(x * 0.6 + y - 0.2) < 0.18 || Math.random() < 0.35;
      if (sheen) pts.push([x, y, (Math.random() < 0.5 ? t : -t)]);
    }
    pts = pts.map(([x, y, z]) => [x, y * Math.cos(tilt) - z * Math.sin(tilt), y * Math.sin(tilt) + z * Math.cos(tilt)]);
    return pts.concat(haze(n - pts.length));
  },

  // YL Collectives: a shopping bag with handles.
  bag(n) {
    const w = 1.2, h = 1.35, d = 0.5, y = -0.2;
    let pts = onSegments(boxEdges(0, y, 0, w, h, d), Math.floor(n * 0.3));
    pts = pts.concat(onBoxSurface(0, y, 0, w, h, d, Math.floor(n * 0.45)).filter((p) => p[1] < y + h / 2 - 0.001));
    const handle = [];
    [-0.2, 0.2].forEach((z) => {
      for (let i = 0; i < 24; i++) {
        const a = Math.PI * (i / 24), b = Math.PI * ((i + 1) / 24);
        handle.push([[Math.cos(a) * 0.32, y + h / 2 + Math.sin(a) * 0.42, z * 0.6], [Math.cos(b) * 0.32, y + h / 2 + Math.sin(b) * 0.42, z * 0.6]]);
      }
    });
    pts = pts.concat(onSegments(handle, Math.floor(n * 0.12), 0.01));
    return pts.concat(haze(n - pts.length));
  },

  // Find Your Tech: a 3x3 pattern puzzle with one cell missing.
  pattern(n) {
    const pts = [], s = 0.58;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const x = (c - 1) * s, y = (1 - r) * s;
      if (r === 2 && c === 2) {
        pts.push(...onSegments(roundRect(0.42, 0.42, 0.06, 0).map(([a, b]) => [[a[0] + x, a[1] + y, 0], [b[0] + x, b[1] + y, 0]]), Math.floor(n * 0.05), 0.004));
        continue;
      }
      const count = r * 3 + c + 1, m = Math.floor((n * 0.75) / 36);
      for (let k = 0; k < Math.min(count, 4); k++) {
        const ox = (k % 2 - 0.5) * (count > 1 ? 0.18 : 0), oy = (Math.floor(k / 2) - 0.5) * (count > 2 ? 0.18 : 0);
        pts.push(...ball([x + ox, y + oy, 0], 0.07, m * 2));
      }
      pts.push(...onSegments(roundRect(0.46, 0.46, 0.08, -0.05).map(([a, b]) => [[a[0] + x, a[1] + y, a[2]], [b[0] + x, b[1] + y, b[2]]]), Math.floor(n * 0.012), 0.003));
    }
    return pts.concat(haze(n - pts.length));
  },

  // eAttend: an amphitheatre of tiered seats.
  tiers(n) {
    const pts = [], tiers = 7;
    for (let t = 0; t < tiers; t++) {
      const r = 0.45 + t * 0.2, y = -0.8 + t * 0.16, m = Math.floor((n * 0.8) * (r / 6.3));
      for (let i = 0; i < m; i++) {
        const a = rand(-Math.PI * 0.95, -Math.PI * 0.05);
        const seat = Math.round((a / Math.PI) * (10 + t * 3)) / (10 + t * 3) * Math.PI;
        const aa = Math.random() < 0.55 ? seat + gauss() * 0.012 : a;
        pts.push([Math.cos(aa) * r, y + (Math.random() < 0.5 ? 0 : rand(0, 0.08)), Math.sin(aa) * r * -1 + 0.3]);
      }
    }
    pts.push(...onSegments([[[-0.35, -0.85, 0.75], [0.35, -0.85, 0.75]], [[-0.35, -0.85, 0.75], [-0.35, -0.45, 0.75]], [[0.35, -0.85, 0.75], [0.35, -0.45, 0.75]], [[-0.35, -0.45, 0.75], [0.35, -0.45, 0.75]]], Math.floor(n * 0.06)));
    return pts.concat(haze(n - pts.length));
  },

  // Brand Remix: a drinks can, tab and all.
  can(n) {
    const r = 0.5, h = 1.45, y0 = -h / 2 - 0.05;
    let segs = [...ring(0, y0, 0, r * 0.88, 48), ...ring(0, y0 + 0.08, 0, r, 48), ...ring(0, y0 + h - 0.08, 0, r, 48), ...ring(0, y0 + h, 0, r * 0.86, 48), ...ring(0, y0 + h, 0, r * 0.74, 40)];
    let pts = onSegments(segs, Math.floor(n * 0.3), 0.006);
    for (let i = 0; i < n * 0.42; i++) {
      const a = rand(0, TAU), y = rand(y0 + 0.08, y0 + h - 0.08);
      const band = Math.sin(a * 2 + y * 3) > 0.55;
      if (band || Math.random() < 0.45) pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    }
    pts.push(...onSegments(roundRect(0.22, 0.12, 0.05, 0).map(([a, b]) => [[a[0] + 0.12, y0 + h + 0.005, a[1]], [b[0] + 0.12, y0 + h + 0.005, b[1]]]), Math.floor(n * 0.04), 0.004));
    return pts.concat(haze(n - pts.length));
  },

  // Crystal Shine: a faceted crystal.
  crystal(n) {
    const top = [0, 1.25, 0], bot = [0, -1.15, 0], girdle = [], k = 6;
    for (let i = 0; i < k; i++) { const a = (i / k) * TAU; girdle.push([Math.cos(a) * 0.78, 0.25, Math.sin(a) * 0.78]); }
    const crown = [];
    for (let i = 0; i < k; i++) { const a = ((i + 0.5) / k) * TAU; crown.push([Math.cos(a) * 0.45, 0.75, Math.sin(a) * 0.45]); }
    const segs = [];
    for (let i = 0; i < k; i++) {
      const j = (i + 1) % k;
      segs.push([girdle[i], girdle[j]], [girdle[i], bot], [crown[i], crown[j]], [crown[i], girdle[i]], [crown[i], girdle[j]], [crown[i], top]);
    }
    const pts = onSegments(segs, Math.floor(n * 0.5), 0.006);
    for (let i = 0; i < n * 0.32; i++) {
      const f = Math.floor(rand(0, k)), j = (f + 1) % k;
      let u = Math.random(), v = Math.random();
      if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const A = girdle[f], B = girdle[j], C = bot;
      pts.push([A[0] + (B[0] - A[0]) * u + (C[0] - A[0]) * v, A[1] + (B[1] - A[1]) * u + (C[1] - A[1]) * v, A[2] + (B[2] - A[2]) * u + (C[2] - A[2]) * v]);
    }
    return pts.concat(haze(n - pts.length, 1.9));
  },

  // Slazor: the hex-S monogram, extruded.
  monogram(n) {
    // The official mark: two strokes, extruded.
    const MK = [[[45.08, 24.19], [38.58, 15.69], [22.78, 15.69], [14.32, 26.69], [22.78, 37.69], [34.38, 37.69]],
      [[16.28, 40.99], [22.78, 49.49], [38.58, 49.49], [47.04, 38.49], [38.58, 27.49], [26.98, 27.49]]]
      .map((line) => line.map(([x, y]) => [(x - 30.68) / 16, -(y - 32.59) / 16]));
    const segs = [];
    MK.forEach((line) => { for (let i = 0; i < line.length - 1; i++) segs.push([line[i], line[i + 1]]); });
    const lens = segs.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1])), total = lens.reduce((a, b) => a + b);
    const pts = [], w = 0.14;
    for (let i = 0; i < n * 0.85; i++) {
      let r = Math.random() * total, k = 0;
      while (r > lens[k] && k < lens.length - 1) r -= lens[k++];
      const [a, b] = segs[k], t = Math.random();
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
      const edge = Math.random() < 0.6;
      const o = edge ? (Math.random() < 0.5 ? -w : w) : rand(-w, w);
      const z = edge ? rand(-0.18, 0.18) : (Math.random() < 0.5 ? -0.18 : 0.18);
      pts.push([a[0] + dx * t + nx * o, a[1] + dy * t + ny * o, z]);
    }
    return pts.concat(haze(n - pts.length));
  },

  // Lab: a planet inside a knotted orbit.
  orbit(n) {
    const pts = [];
    for (let i = 0; i < n * 0.5; i++) {
      const t = rand(0, TAU), p = 2, q = 3, R = 0.85 + 0.32 * Math.cos(q * t);
      pts.push([R * Math.cos(p * t) + gauss() * 0.025, 0.32 * Math.sin(q * t) * 1.6 + gauss() * 0.025, R * Math.sin(p * t) + gauss() * 0.025]);
    }
    for (let i = 0; i < n * 0.25; i++) {
      const u = rand(0, TAU), v = Math.acos(rand(-1, 1)), r = 0.42;
      pts.push([Math.sin(v) * Math.cos(u) * r, Math.cos(v) * r, Math.sin(v) * Math.sin(u) * r]);
    }
    return pts.concat(haze(n - pts.length));
  },

  // About: a globe of meridians and parallels.
  globe(n) {
    const segs = [];
    for (let m = 0; m < 12; m++) {
      const a = (m / 12) * Math.PI;
      for (let i = 0; i < 40; i++) {
        const t1 = (i / 40) * TAU, t2 = ((i + 1) / 40) * TAU;
        const P = (t) => [Math.cos(a) * Math.cos(t) * 1.15, Math.sin(t) * 1.15, Math.sin(a) * Math.cos(t) * 1.15];
        segs.push([P(t1), P(t2)]);
      }
    }
    for (let p = -3; p <= 3; p++) {
      const y = (p / 4) * 1.15, r = Math.sqrt(1.15 * 1.15 - y * y);
      segs.push(...ring(0, y, 0, r, 48));
    }
    const pts = onSegments(segs, Math.floor(n * 0.75), 0.006);
    return pts.concat(haze(n - pts.length, 2.2));
  },
};

/* ---------- the hall: hex pillars, floor, steps, canopy ---------- */

function hallSegments() {
  const S = [], Y0 = -1.3, Y1 = 5.5;
  const hex = (cx, cz, r, y) => Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * TAU + Math.PI / 6;
    return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
  });
  // pillars
  [-5.4, -3.4, 3.4, 5.4].forEach((x) => [-2.5, -6, -9.5, -13].forEach((z) => {
    const r = 0.5, lo = hex(x, z, r, Y0), hi = hex(x, z, r, Y1), mid = hex(x, z, r * 1.12, Y0 + 0.35);
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      S.push([lo[i], hi[i]], [lo[i], lo[j]], [hi[i], hi[j]], [mid[i], mid[j]]);
    }
  }));
  // floor grid
  for (let x = -8; x <= 8; x += 1.2) S.push([[x, Y0, -15], [x, Y0, 3]]);
  for (let z = -15; z <= 3; z += 1.2) S.push([[-8, Y0, z], [8, Y0, z]]);
  // steps toward the viewer
  for (let k = 0; k < 4; k++) {
    const y = Y0 - k * 0.16, z = 1.2 + k * 0.4;
    S.push([[-7, y, z], [7, y, z]], [[-7, y - 0.16, z], [7, y - 0.16, z]], [[-7, y, z], [-7, y - 0.16, z]], [[7, y, z], [7, y - 0.16, z]]);
  }
  // hex lattice canopy above the stage
  const cy = 3.1, R = 0.42;
  for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) {
    if (Math.abs(q + r) > 3) continue;
    const cx = R * 1.732 * (q + r / 2), cz = -1.2 + R * 1.5 * r;
    const h = hex(cx, cz, R * 0.98, cy);
    for (let i = 0; i < 6; i++) S.push([h[i], h[(i + 1) % 6]]);
  }
  [[-2.6, -3.5], [2.6, -3.5], [-2.6, 1.1], [2.6, 1.1]].forEach(([x, z]) => S.push([[x * 0.55, cy, z * 0.55 - 0.5], [x * 0.55, Y1 + 1, z * 0.55 - 0.5]]));
  // back wall slats
  for (let x = -7; x <= 7; x += 0.7) S.push([[x, Y0, -15], [x, Y1, -15]]);
  S.push([[-8, Y1, -15], [8, Y1, -15]]);
  // Draw from the centre outward so the hall unfolds around the stage.
  return S.sort((a, b) => {
    const da = Math.hypot((a[0][0] + a[1][0]) / 2, ((a[0][2] + a[1][2]) / 2 + 3) * 0.7, ((a[0][1] + a[1][1]) / 2) * 0.5);
    const db = Math.hypot((b[0][0] + b[1][0]) / 2, ((b[0][2] + b[1][2]) / 2 + 3) * 0.7, ((b[0][1] + b[1][1]) / 2) * 0.5);
    return da - db;
  });
}

/* ---------- shaders ---------- */

const vertex = /* glsl */ `
  attribute float aRand;
  attribute float aSize;
  uniform float uTime;
  uniform float uTurb;
  uniform float uPixel;
  uniform float uSize;
  uniform vec3 uMouse;
  uniform vec3 uView;
  uniform float uReach;
  varying float vAlpha;
  varying float vMix;
  varying float vGlow;
  void main() {
    vec3 p = position;
    float t = uTime * 0.6 + aRand * 6.2831;
    p += vec3(sin(t * 1.3 + p.y * 2.0), cos(t * 1.1 + p.x * 2.0), sin(t * 0.9 + p.z * 2.0)) * (0.006 + uTurb * 0.14);
    vec3 d = p - uMouse;
    d -= dot(d, uView) * uView;
    vGlow = smoothstep(uReach * 1.8, 0.0, length(d));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * aSize * uPixel * (1.0 + vGlow * 0.6) / -mv.z;
    vAlpha = (0.35 + 0.65 * fract(aRand * 7.13)) * (0.78 + 0.22 * sin(uTime * 2.0 + aRand * 40.0));
    vMix = fract(aRand * 3.7);
  }
`;

const fragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;
  varying float vMix;
  varying float vGlow;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.0, d);
    vec3 col = mix(uColor, vec3(1.0), clamp(vMix * vMix * 0.7 + vGlow * 0.45, 0.0, 1.0));
    gl_FragColor = vec4(col, a * vAlpha * uOpacity * 0.85 * (1.0 + vGlow * 0.7));
  }
`;

/* ---------- scene ---------- */

export function createVisual(canvas) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch (e) {
    return null;
  }

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const small = Math.min(innerWidth, innerHeight) < 700;
  const N = small ? 9000 : 15000;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x07090b, 0.075);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 0.25, 6.2);

  /* hall */
  const segs = hallSegments();
  const hpos = new Float32Array(segs.length * 6);
  segs.forEach(([a, b], i) => hpos.set([...a, ...b], i * 6));
  const hgeo = new THREE.BufferGeometry();
  hgeo.setAttribute("position", new THREE.BufferAttribute(hpos, 3));
  hgeo.setDrawRange(0, 0);
  const hmat = new THREE.LineBasicMaterial({ color: 0x9fb6c9, transparent: true, opacity: 0.9, fog: true, depthWrite: false });
  const hall = new THREE.LineSegments(hgeo, hmat);
  scene.add(hall);

  // Warm light pooling at the pillar bases.
  const glowPts = [];
  [-5.4, -3.4, 3.4, 5.4].forEach((x) => [-2.5, -6, -9.5, -13].forEach((z) => { for (let k = 0; k < 14; k++) glowPts.push(x + gauss() * 0.35, -1.25 + Math.random() * 0.5, z + gauss() * 0.35); }));
  const ggeo = new THREE.BufferGeometry();
  ggeo.setAttribute("position", new THREE.Float32BufferAttribute(glowPts, 3));
  const dot = document.createElement("canvas"); dot.width = dot.height = 64;
  const dctx = dot.getContext("2d"), grd = dctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(0.35, "rgba(255,255,255,.35)"); grd.addColorStop(1, "rgba(255,255,255,0)");
  dctx.fillStyle = grd; dctx.fillRect(0, 0, 64, 64);
  const gmat = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), color: 0xffb27a, size: 0.5, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
  scene.add(new THREE.Points(ggeo, gmat));

  /* morphing cloud */
  const group = new THREE.Group();
  scene.add(group);
  const pos = new Float32Array(N * 3), target = new Float32Array(N * 3), speed = new Float32Array(N);
  const off = new Float32Array(N * 3), vel = new Float32Array(N * 3), draw = new Float32Array(N * 3);
  const aRand = new Float32Array(N), aSize = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    aRand[i] = Math.random();
    aSize[i] = Math.random() < 0.04 ? rand(2.2, 3.4) : rand(0.7, 1.5);
    speed[i] = rand(0.025, 0.075);
    pos[i * 3] = gauss() * 5; pos[i * 3 + 1] = gauss() * 3 + 2; pos[i * 3 + 2] = gauss() * 5;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(draw, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute("aRand", new THREE.BufferAttribute(aRand, 1));
  geo.setAttribute("aSize", new THREE.BufferAttribute(aSize, 1));

  const uniforms = {
    uTime: { value: 0 }, uTurb: { value: 1 }, uPixel: { value: 1 }, uSize: { value: 22 },
    uColor: { value: new THREE.Color("#1fb5a8") }, uOpacity: { value: 0 },
    uMouse: { value: new THREE.Vector3(99, 99, 99) }, uView: { value: new THREE.Vector3(0, 0, 1) }, uReach: { value: 0.35 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, vertexShader: vertex, fragmentShader: fragment,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const cloud = new THREE.Points(geo, mat);
  cloud.frustumCulled = false;
  group.add(cloud);

  /* drifting dust */
  const D = small ? 700 : 1400, dpos = new Float32Array(D * 3), dr = new Float32Array(D), ds = new Float32Array(D);
  for (let i = 0; i < D; i++) {
    dpos[i * 3] = rand(-9, 9); dpos[i * 3 + 1] = rand(-1.3, 5); dpos[i * 3 + 2] = rand(-12, 2);
    dr[i] = Math.random(); ds[i] = rand(0.5, 1.2);
  }
  const dgeo = new THREE.BufferGeometry();
  dgeo.setAttribute("position", new THREE.BufferAttribute(dpos, 3));
  dgeo.setAttribute("aRand", new THREE.BufferAttribute(dr, 1));
  dgeo.setAttribute("aSize", new THREE.BufferAttribute(ds, 1));
  const dustUniforms = { ...uniforms, uColor: { value: new THREE.Color("#9fb3c8") }, uOpacity: { value: 0 }, uTurb: { value: 0.4 }, uMouse: { value: new THREE.Vector3(99, 99, 99) } };
  const dust = new THREE.Points(dgeo, new THREE.ShaderMaterial({
    uniforms: dustUniforms, vertexShader: vertex, fragmentShader: fragment,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  scene.add(dust);

  const cache = {};
  function setForm(name) {
    if (!forms[name]) return;
    if (!cache[name]) {
      const pts = forms[name](N);
      for (let i = pts.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [pts[i], pts[j]] = [pts[j], pts[i]]; }
      const arr = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) { const p = pts[i % pts.length]; arr[i * 3] = p[0]; arr[i * 3 + 1] = p[1]; arr[i * 3 + 2] = p[2]; }
      cache[name] = arr;
    }
    target.set(cache[name]);
    uniforms.uTurb.value = reduce ? 0.2 : 1;
    spin.kick = reduce ? 0 : 0.06;
  }

  const color = new THREE.Color("#1fb5a8"), colorTarget = new THREE.Color("#1fb5a8");
  const setColor = (hex) => colorTarget.set(hex);

  /* layout per view */
  const layout = { x: 0, xT: 0, y: 0, yT: 0, s: 1, sT: 1, o: 0, oT: 0 };
  let mode = "work", entered = false;
  function place() {
    const wide = innerWidth > 900, phone = innerWidth < 640;
    const fit = Math.min(1, (innerWidth / innerHeight) / 0.78);
    if (mode === "about") Object.assign(layout, { xT: wide ? -1.3 : 0, yT: phone ? 0.75 : -0.1, sT: (wide ? 0.82 : 0.95) * fit, oT: phone ? 0.5 : 0.85 });
    else if (mode === "case") Object.assign(layout, { xT: wide ? -1.2 : 0, yT: 0, sT: 1.1 * fit, oT: 0.5 });
    else Object.assign(layout, { xT: wide ? -0.15 : 0, yT: phone ? 0.5 : 0.05, sT: fit, oT: 1 });
    if (!entered) layout.oT = 0;
  }
  const setMode = (m) => { mode = m; place(); };

  let hover = 0, hoverT = 0;
  const setHover = (on) => { hoverT = on ? 1 : 0; };

  /* pointer → stir energy */
  const pointer = { x: 0, y: 0, sx: 0, sy: 0, px: 0, py: 0, inside: false };
  let energy = 0;
  addEventListener("pointermove", (e) => {
    const nx = (e.clientX / innerWidth) * 2 - 1, ny = (e.clientY / innerHeight) * 2 - 1;
    const speedPx = Math.hypot(nx - pointer.x, ny - pointer.y);
    pointer.x = nx; pointer.y = ny; pointer.inside = true;
    if (mouseNearForm) energy = Math.min(1, energy + speedPx * 0.9);
  }, { passive: true });
  document.addEventListener("pointerleave", () => { pointer.inside = false; });
  let mouseNearForm = false;

  const ray = new THREE.Raycaster(), plane = new THREE.Plane(), hit = new THREE.Vector3(), ndc = new THREE.Vector2();
  const local = new THREE.Vector3(), viewLocal = new THREE.Vector3(), inv = new THREE.Matrix4();

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    uniforms.uPixel.value = dpr * (Math.min(innerHeight, innerWidth * 1.25) / 900) * 2.2;
    dustUniforms.uPixel.value = uniforms.uPixel.value;
    place();
  }
  addEventListener("resize", resize);
  resize();

  /* intro: draw the hall, then gather the cloud */
  const intro = { t: -1, dur: reduce ? 0.6 : 2.8 };
  let introDone = null;
  function enter() {
    entered = true;
    intro.t = 0;
    place();
    return new Promise((res) => { introDone = res; });
  }
  // Before entering, a faint hint of the hall sits behind the gate.
  hgeo.setDrawRange(0, Math.floor(segs.length * 0.06) * 2);
  hmat.opacity = 0.12;

  const spin = { a: 0, kick: 0 };
  let running = true, last = performance.now();
  document.addEventListener("visibilitychange", () => {
    running = !document.hidden;
    if (running) { last = performance.now(); requestAnimationFrame(frame); }
  });

  function frame(now) {
    if (!running) return;
    const dt = Math.max(0, Math.min((now - last) / 16.67, 3)), sec = dt / 60;
    last = now;
    uniforms.uTime.value = now / 1000;

    // Intro timeline
    if (intro.t >= 0 && intro.t < 1.6) {
      intro.t += sec / intro.dur;
      const k = Math.min(1, intro.t), ease = 1 - Math.pow(1 - k, 3);
      hgeo.setDrawRange(0, Math.floor(segs.length * ease) * 2);
      hmat.opacity = k < 1 ? 0.1 + 0.42 * ease : Math.max(0.14, 0.52 - (intro.t - 1) * 0.8);
      gmat.opacity = Math.max(0, Math.min(0.32, (intro.t - 0.7) * 0.6));
      dustUniforms.uOpacity.value = Math.min(0.35, intro.t * 0.4);
      if (intro.t >= 1.6 && introDone) { introDone(); introDone = null; }
    }

    // Morph toward target
    const k = reduce ? 4 : 1;
    for (let i = 0; i < N; i++) {
      const f = Math.min(1, speed[i] * dt * k), j = i * 3;
      pos[j] += (target[j] - pos[j]) * f;
      pos[j + 1] += (target[j + 1] - pos[j + 1]) * f;
      pos[j + 2] += (target[j + 2] - pos[j + 2]) * f;
    }

    // Cursor in the cloud's local space, measured across the view direction.
    group.updateMatrixWorld();
    ndc.set(pointer.x, -pointer.y);
    ray.setFromCamera(ndc, camera);
    plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(hit).negate(), group.getWorldPosition(local));
    const got = pointer.inside && ray.ray.intersectPlane(plane, hit);
    inv.copy(group.matrixWorld).invert();
    viewLocal.copy(camera.position).applyMatrix4(inv).normalize();
    const reach = 0.26 + energy * 0.38;
    if (got && mode !== "case") {
      local.copy(hit).applyMatrix4(inv);
      mouseNearForm = local.length() < 1.9;
      uniforms.uMouse.value.copy(local);
    } else { mouseNearForm = false; uniforms.uMouse.value.set(99, 99, 99); }
    uniforms.uView.value.copy(viewLocal);
    uniforms.uReach.value = reach;
    energy *= Math.pow(0.985, dt);

    // Light, floaty push away from the cursor; springs back slowly.
    const mx = uniforms.uMouse.value.x, my = uniforms.uMouse.value.y, mz = uniforms.uMouse.value.z;
    const vx = viewLocal.x, vy = viewLocal.y, vz = viewLocal.z;
    const push = (0.0032 + energy * 0.011) * dt, r2 = reach * reach;
    for (let i = 0; i < N; i++) {
      const j = i * 3;
      let px = pos[j] + off[j], py = pos[j + 1] + off[j + 1], pz = pos[j + 2] + off[j + 2];
      let dx = px - mx, dy = py - my, dz = pz - mz;
      const along = dx * vx + dy * vy + dz * vz;
      dx -= along * vx; dy -= along * vy; dz -= along * vz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < r2 && d2 > 1e-6) {
        const d = Math.sqrt(d2), f = (1 - d / reach) * push / d;
        vel[j] += dx * f + gauss() * push * 0.15; vel[j + 1] += dy * f + gauss() * push * 0.15; vel[j + 2] += dz * f;
      }
      vel[j] = (vel[j] - off[j] * 0.012 * dt) * Math.pow(0.94, dt);
      vel[j + 1] = (vel[j + 1] - off[j + 1] * 0.012 * dt) * Math.pow(0.94, dt);
      vel[j + 2] = (vel[j + 2] - off[j + 2] * 0.012 * dt) * Math.pow(0.94, dt);
      off[j] += vel[j] * dt; off[j + 1] += vel[j + 1] * dt; off[j + 2] += vel[j + 2] * dt;
      draw[j] = pos[j] + off[j]; draw[j + 1] = pos[j + 1] + off[j + 1]; draw[j + 2] = pos[j + 2] + off[j + 2];
    }
    geo.attributes.position.needsUpdate = true;

    uniforms.uTurb.value += (0 - uniforms.uTurb.value) * 0.035 * dt;
    color.lerp(colorTarget, 0.05 * dt);
    uniforms.uColor.value.copy(color);

    const cloudReady = intro.t > 0.55 || !entered ? 1 : 0;
    for (const key of ["x", "y", "s", "o"]) layout[key] += (layout[key + "T"] * (key === "o" ? cloudReady : 1) - layout[key]) * 0.06 * dt;
    hover += (hoverT - hover) * 0.08 * dt;
    uniforms.uOpacity.value = layout.o;

    pointer.sx += (pointer.x - pointer.sx) * 0.04 * dt;
    pointer.sy += (pointer.y - pointer.sy) * 0.04 * dt;
    spin.kick *= Math.pow(0.95, dt);
    if (!reduce) spin.a += (0.0016 + spin.kick) * dt;

    group.position.set(layout.x, layout.y, 0);
    group.scale.setScalar(layout.s * (1 + hover * 0.07));
    group.rotation.y = spin.a + pointer.sx * 0.35;
    group.rotation.x = -0.12 + pointer.sy * 0.18;

    // The camera leans with the cursor so the hall has depth.
    camera.position.x = pointer.sx * 0.35;
    camera.position.y = 0.25 - pointer.sy * 0.15;
    camera.lookAt(0, 0.1, 0);
    dust.rotation.y = now * 0.000012;

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return { setForm, setColor, setMode, setHover, enter };
}
