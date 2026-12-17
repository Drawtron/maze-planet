export function initPlanet({ planet, basics, fields }) {
  // ---------- cube-sphere cells ----------
  const cells = [];
  for (let f = 0; f < 6; f++) {
    for (let j = 0; j < basics.N; j++) {
      for (let i = 0; i < basics.N; i++) {
        const F = basics.FACES[f];
        const a = Math.tan(-Math.PI / 4 + (i + 0.5) * basics.STEP);
        const b = Math.tan(-Math.PI / 4 + (j + 0.5) * basics.STEP);
        cells.push({ f, i, j, dir: F.n.clone().addScaledVector(F.u, a).addScaledVector(F.v, b).normalize(), nb: new Set(), open: new Set() });
      }
    }
  }
  const nearestCell = (d, skip) => {
    let best = -1, bd = -2;
    for (let k = 0; k < cells.length; k++) {
      if (k === skip) continue;
      const q = cells[k].dir.dot(d);
      if (q > bd) { bd = q; best = k; }
    }
    return best;
  };
  cells.forEach((c, k) => {
    const F = basics.FACES[c.f];
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = Math.tan(-Math.PI / 4 + (c.i + 0.5 + di) * basics.STEP);
      const b = Math.tan(-Math.PI / 4 + (c.j + 0.5 + dj) * basics.STEP);
      const d = F.n.clone().addScaledVector(F.u, a).addScaledVector(F.v, b).normalize();
      const n = nearestCell(d, k);
      c.nb.add(n); cells[n].nb.add(k);
    }
  });
  function cellOf(p) {
    let f = 0, m = -1;
    for (let k = 0; k < 6; k++) {
      const q = p.dot(basics.FACES[k].n);
      if (q > m) { m = q; f = k; }
    }
    const F = basics.FACES[f], a = p.dot(F.u) / m, b = p.dot(F.v) / m;
    const i = Math.min(basics.N - 1, Math.max(0, Math.floor((Math.atan(a) + Math.PI / 4) / basics.STEP)));
    const j = Math.min(basics.N - 1, Math.max(0, Math.floor((Math.atan(b) + Math.PI / 4) / basics.STEP)));
    return f * basics.N * basics.N + j * basics.N + i;
  }

  // ---------- maze, volcano, cryo-basin & impact craters ----------
  planet.edges = [];
  planet.near = [];
  planet.volc = 0;
  planet.blocked = new Set();
  planet.craters = [];
  const volcDir = basics.V(), volcU = basics.V(), volcV = basics.V(), poolDir = basics.V();
  const VB = 0.32, VC = 0.056, VH = 4.35;
  const PB = 0.25, PW = 0.145;

  function randDir(random = Math.random) {
    const u = random() * 2 - 1, a = random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
    return basics.V(r * Math.cos(a), u, r * Math.sin(a));
  }


  let strata=0;
  function genMaze(openLoops, stream) {
    strata=stream('strata')()*64;
    const random = stream('paths');
    cells.forEach(c => c.open.clear());
    planet.volc = Math.floor(random() * cells.length);
    volcDir.copy(cells[planet.volc].dir);
    const ref = Math.abs(volcDir.y) < 0.9 ? basics.V(0, 1, 0) : basics.V(1, 0, 0);
    volcU.crossVectors(ref, volcDir).normalize();
    volcV.crossVectors(volcDir, volcU).normalize();

    // Opposite-hemisphere cryo-mineral brine basin
    const opp = volcDir.clone().negate();
    const poolCell = nearestCell(opp, -1);
    poolDir.copy(cells[poolCell].dir);

    planet.blocked = new Set([planet.volc, ...cells[planet.volc].nb, poolCell, ...cells[poolCell].nb]);
    const seen = new Uint8Array(cells.length);
    planet.blocked.forEach(b => seen[b] = 1);
    let s0; do s0 = Math.floor(random() * cells.length); while (seen[s0]);
    const act = [s0]; seen[s0] = 1;
    while (act.length) {
      const idx = random() < 0.78 ? act.length - 1 : Math.floor(random() * act.length);
      const c = act[idx];
      const opts = [...cells[c].nb].filter(n => !seen[n]);
      if (!opts.length) { act.splice(idx, 1); continue; }
      const n = opts[Math.floor(random() * opts.length)];
      cells[c].open.add(n); cells[n].open.add(c);
      seen[n] = 1; act.push(n);
    }
    // Reserve all possible Bloom corridors before placing permanent landmarks.
    const tree = cells.map(cell => new Set(cell.open));
    {
      const random = stream('shortcuts');
      // Braid ~70% of dead ends + add cross-links for open-ended chase loops
      for (let k = 0; k < cells.length; k++) {
        if (planet.blocked.has(k) || cells[k].open.size !== 1 || random() > 0.72) continue;
        const opts = [...cells[k].nb].filter(n => !planet.blocked.has(n) && !cells[k].open.has(n));
        if (opts.length) {
          const n = opts[Math.floor(random() * opts.length)];
          cells[k].open.add(n); cells[n].open.add(k);
        }
      }
      for (let extra = 0; extra < 22; extra++) {
        const k = Math.floor(random() * cells.length);
        if (planet.blocked.has(k)) continue;
        const opts = [...cells[k].nb].filter(n => !planet.blocked.has(n) && !cells[k].open.has(n));
        if (opts.length) {
          const n = opts[Math.floor(random() * opts.length)];
          cells[k].open.add(n); cells[n].open.add(k);
        }
      }
    }
    const collectEdges = () => cells.flatMap((c, k) => [...c.open].filter(n => n > k).map(n => [k, n]));
    planet.bloomEdges = collectEdges();
    const bloom = cells.map(c => c.open);
    cells.forEach((cell, i) => { cell.open = tree[i]; });
    const treeEdges = collectEdges();
    const index = edges => cells.map((c, k) => {
      const set = new Set([k, ...c.nb]);
      return edges.filter(([a, b]) => set.has(a) || set.has(b));
    });
    const nearTree = index(treeEdges), nearBloom = index(planet.bloomEdges);
    planet.setBloom = active => {
      const graph = active ? bloom : tree;
      cells.forEach((cell, i) => { cell.open = graph[i]; });
      planet.edges = active ? planet.bloomEdges : treeEdges;
      planet.near = active ? nearBloom : nearTree;
    };
    planet.setBloom(openLoops);

    // 7 procedural impact craters away from volcano & cryo-basin
    placeCraters(stream('craters'));
  }

  function placeCraters(random) {
    planet.craters = [];
    let tries = 0;
    while (planet.craters.length < 7 && tries < 200) {
      tries++;
      const p = randDir(random);
      if (p.angleTo(volcDir) < VB + 0.16 || p.angleTo(poolDir) < PB + 0.16) continue;
      if (planet.craters.some(ct => p.angleTo(ct.dir) < 0.24)) continue;
      planet.craters.push({ dir: p, rad: 0.08 + random() * 0.085, depth: 0.24 + random() * 0.18 });
    }
  }

  const tmp = basics.V(), ab = basics.V();
  function pathDist(p, segments = planet.near[cellOf(p)]) {
    let best = 9;
    for (const [a, b] of segments) {
      const A = cells[a].dir, B = cells[b].dir;
      ab.subVectors(B, A);
      const t = Math.max(0, Math.min(1, tmp.subVectors(p, A).dot(ab) / ab.lengthSq()));
      const d = tmp.copy(A).addScaledVector(ab, t).distanceTo(p);
      if (d < best) best = d;
    }
    return best;
  }

  const wallT = d => fields.sm(Math.max(0, Math.min(1, (d - basics.W) / 0.022)));
  // Sample across the sphere, including cube seams. Leave a flat lane and
  // limit erosion so even a narrow divide retains a raised crest.
  const outcrop = p => fields.vnoise(p.x*8+strata,p.y*8,p.z*8-strata);
  function jag(p) {
    const bend=fields.vnoise(p.x*11,p.y*11+strata,p.z*11);
    const chips=fields.fbm(p,26);
    return Math.max(-0.013,Math.min(0.009,(bend-0.5)*0.054+(chips-0.5)*0.029-0.004));
  }

  function volcH(p) {
    const a = p.angleTo(volcDir);
    if (a >= VB) return 0;
    const u = 1 - a / VB;
    const ang = Math.atan2(p.dot(volcV), p.dot(volcU));
    const ribs = Math.sin(ang * 7 + fields.fbm(p, 5.5) * 2.6) * 0.12 + Math.sin(ang * 13 - fields.fbm(p, 9) * 2.0) * 0.05;
    const rimWarp = 1 + Math.sin(ang * 3.0 + 1.1) * 0.14 + Math.cos(ang * 5.0) * 0.08;
    const localVC = VC * rimWarp;
    let h = VH * Math.pow(u, 1.45) * (0.9 + fields.ridge(p, 20) * 0.16 + ribs * Math.sin(u * Math.PI));
    if (a < localVC) {
      const rimH = VH * Math.pow(Math.max(0, 1 - localVC / VB), 1.45) * (0.92 + ribs * 0.35);
      h = rimH - (1 - a / localVC) * 1.05;
    }
    return h;
  }

  function craterOffset(p, t) {
    let off = 0;
    for (let i = 0; i < planet.craters.length; i++) {
      const ct = planet.craters[i];
      const a = p.angleTo(ct.dir);
      if (a > ct.rad * 1.55) continue;
      const u = a / ct.rad;
      if (u < 1) {
        off -= (1 - u * u) * ct.depth;
      } else {
        const rimU = (u - 1) / 0.55;
        off += Math.sin(rimU * Math.PI) * ct.depth * 0.36;
      }
    }
    return off * Math.min(1, t * 1.25 + 0.08);
  }

  function heightAt(p, d, edge=jag(p)) {
    const dj = d + edge, t = wallT(dj);
    const rawWall = 0.32 + outcrop(p)*0.49 + fields.ridge(p, 12)*0.29 + fields.ridge(p, 30)*0.13;
    const steps = 4.5, st = rawWall * steps;
    const terraced = (Math.floor(st) + fields.sm(st - Math.floor(st))) / steps;
    const wall = t * (rawWall * 0.55 + terraced * 0.45);
    const normD = Math.min(1, d / basics.W);
    const trailDip = (1 - t) * (-0.052 * (1 - normD * normD) + fields.fbm(p, 11) * 0.032);
    const shoulder=fields.sm(Math.max(0,Math.min(1,(d-0.028)/0.016)));
    const berm = 0.044 * Math.exp(-Math.pow((d+edge*shoulder - basics.W) / 0.013, 2));
    const vh = volcH(p) * Math.min(1, t * 1.5 + 0.2);

    let h = basics.R + Math.max(wall + berm, vh) + trailDip + craterOffset(p, t);

    const pa = p.angleTo(poolDir);
    if (pa < PB) {
      const pu = pa / PB;
      if (pu < 0.62) {
        const bU = pu / 0.62;
        h -= (1 - bU * bU) * 0.68;
      } else {
        const rU = (pu - 0.62) / 0.38;
        h += Math.sin(rU * Math.PI) * 0.22 * t;
      }
    }
    return h;
  }

  function bfs(from) {
    const prev = new Int32Array(cells.length).fill(-2);
    const dist = new Int32Array(cells.length).fill(-1);
    const q = [from];
    prev[from] = -1; dist[from] = 0;
    for (let h = 0; h < q.length; h++) {
      const c = q[h];
      for (const n of cells[c].open) {
        if (prev[n] === -2) { prev[n] = c; dist[n] = dist[c] + 1; q.push(n); }
      }
    }
    return { prev, dist };
  }
  const farthest = from => {
    const { dist } = bfs(from);
    let b = from;
    dist.forEach((d, k) => { if (d > dist[b]) b = k; });
    return b;
  };
  function route(from, to) {
    const { prev } = bfs(from), out = [];
    for (let c = to; c !== from && c >= 0; c = prev[c]) out.unshift(c);
    return out;
  }

  Object.assign(planet, { cells, volcDir, volcU, volcV, poolDir, VB, VC, PB, PW, randDir, genMaze, pathDist, wallT, jag, outcrop, volcH, heightAt, bfs, farthest, route });
}
