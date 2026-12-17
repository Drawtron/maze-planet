import * as THREE from 'three';

export function initMinerals({ minerals, basics, fields, planet, textures, shaders, landscape }) {
  // ---------- mineral props ----------
  const sculptRock = (g, mode) => {
    const P = g.attributes.position;
    for (let k = 0; k < P.count; k++) {
      let x = P.getX(k), y = P.getY(k), z = P.getZ(k);
      const n = fields.vnoise(x * 2.4 + mode * 7, y * 2.4 + mode * 3, z * 2.4 + mode * 5);
      const r = 1 - Math.abs(2 * fields.vnoise(x * 4.2 + 11, y * 4.2, z * 4.2) - 1);
      let f = 0.76 + n * 0.36 + r * 0.14;
      if (mode === 1) { y *= 1.55; if (y > 0) f *= 1 - y * 0.18; }
      else if (mode === 2) { y *= 0.52; y = Math.round(y * 3.5) / 3.5 * 0.45 + y * 0.55; }
      P.setXYZ(k, x * f, y * f, z * f);
    }
    g.computeVertexNormals();
    return g;
  };
  const rockMat = () => new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.05, flatShading: false, normalMap: textures.pbr.rockNorm, normalScale: new THREE.Vector2(0.75, 0.75) });
  const spireGeo = sculptRock(new THREE.IcosahedronGeometry(1, 2), 1).translate(0, 0.28, 0);
  const slabGeo = sculptRock(new THREE.IcosahedronGeometry(1, 2), 2).translate(0, 0.16, 0);
  const boulderGeo = sculptRock(new THREE.IcosahedronGeometry(1, 2), 0).translate(0, 0.24, 0);
  const rubbleGeo = sculptRock(new THREE.IcosahedronGeometry(1, 1), 0).translate(0, 0.22, 0);
  const crystalGeo = new THREE.CylinderGeometry(0.012, 0.068, 0.42, 6).translate(0, 0.21, 0);
  const crystalMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x1c4a66, emissiveIntensity: 0.4, roughness: 0.14, metalness: 0.28, flatShading: true });
  const basaltColGeo = new THREE.CylinderGeometry(0.135, 0.142, 1.0, 6).translate(0, 0.5, 0);
  const basaltColMat = new THREE.MeshStandardMaterial({ color: 0x2c253d, roughness: 0.58, metalness: 0.26, flatShading: true, normalMap: textures.pbr.rockNorm, normalScale: new THREE.Vector2(0.55, 0.55) });
  const ventGeo = new THREE.CylinderGeometry(0.09, 0.24, 0.28, 7).translate(0, 0.12, 0);
  const ventMat = new THREE.MeshStandardMaterial({ color: 0x2a2030, roughness: 0.92, metalness: 0.08, normalMap: textures.pbr.rockNorm });
  const noduleGeo = new THREE.OctahedronGeometry(0.052, 0).translate(0, 0.038, 0);
  const noduleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x163c52, emissiveIntensity: 0.45, roughness: 0.22, metalness: 0.24, flatShading: true });
  // One batch of cut stone and one of faceted crystal for the entire planet.
  const ledgeGeo = new THREE.CylinderGeometry(0.92, 1, 1, 8);
  const bladeGeo = new THREE.CylinderGeometry(0.04, 1, 1, 5);
  const ledgeMat = new THREE.MeshStandardMaterial({ roughness: 0.7, flatShading: true });
  const bladeMat = new THREE.MeshStandardMaterial({ roughness: 0.19, metalness: 0.34, flatShading: true });
  shaders.enableSightline(ledgeMat);
  shaders.enableSightline(bladeMat);

  function buildLandmarks(group, random) {
    const perZone = 3;
    const stone = new THREE.InstancedMesh(ledgeGeo, ledgeMat, 6 * perZone * 40);
    const mineral = new THREE.InstancedMesh(bladeGeo, bladeMat, 6 * perZone * 16);
    stone.count = mineral.count = 0;
    const sites = [];
    const basis = new THREE.Matrix4(), local = new THREE.Matrix4();
    const rotation = new THREE.Quaternion(), angles = new THREE.Euler();
    const offset = basics.V(), size = basics.V();
    function piece(batch, color, x, y, z, radius, height, depth, tilt = 0, yaw = 0) {
      rotation.setFromEuler(angles.set(0, yaw, tilt, 'YXZ'));
      local.compose(offset.set(x, y, z), rotation, size.set(radius, height, depth));
      local.premultiply(basis);
      batch.setMatrixAt(batch.count, local);
      batch.setColorAt(batch.count, color);
      batch.count++;
    }

    // Cube-grid corners are the ridges between neighbouring corridor centres.
    // Rank them by clearance and scale each outcrop to its own footprint.
    const ridges = new Map(landscape.regions.map(zone => [zone, []]));
    for (const face of basics.FACES) {
      for (let j = 0; j <= basics.N; j++) {
        for (let i = 0; i <= basics.N; i++) {
          const p = face.n.clone()
            .addScaledVector(face.u, Math.tan(i * basics.STEP - Math.PI / 4))
            .addScaledVector(face.v, Math.tan(j * basics.STEP - Math.PI / 4)).normalize();
          if (p.angleTo(planet.volcDir) < planet.VB + 0.06 || p.angleTo(planet.poolDir) < planet.PB + 0.05) continue;
          const d = planet.pathDist(p, planet.bloomEdges);
          if (d > basics.W + 0.029) ridges.get(landscape.sampleRegion(p)).push({ p, d });
        }
      }
    }
    for (const [zone, candidates] of ridges) {
      let made = 0;
      candidates.sort((a, b) => b.d - a.d);
      for (const { p, d: surfaceDistance } of candidates) {
        if (made >= perZone) break;
        if (sites.some(other => other.dot(p) > 0.94)) continue;
        const clearance = surfaceDistance - basics.W;
        if (clearance < 0.029) continue;
        const scale = Math.min(made === 0 ? 1 : 0.78, (clearance * basics.R - 0.04) / 0.84);
        sites.push(p);
        basics.q.setFromUnitVectors(basics.up, p);
        basics.q.multiply(rotation.setFromAxisAngle(basics.up, random() * Math.PI * 2));
        basis.compose(p.clone().multiplyScalar(planet.heightAt(p, surfaceDistance) - 0.13 * scale), basics.q, size.setScalar(scale));
        const bed = zone.rock, seam = zone.ore, light = zone.crystal;
        if (zone === landscape.mesa) {
          // Wind-carved hoodoo with a broad cap and thin ochre beds.
          for (let i = 0; i < 10; i++) {
            const radius = 0.28 + 0.22 * Math.pow((i - 5) / 5, 2);
            piece(stone, i === 3 || i === 7 ? seam : bed, 0.035 * Math.sin(i), 0.08 + i * 0.145, 0,
              radius, 0.16, radius * 0.86, 0, i * 0.12);
          }
          piece(stone, seam, 0.02, 1.49, 0, 0.54, 0.09, 0.43, -0.05);
          piece(stone, bed, 0.06, 1.65, 0, 0.68, 0.25, 0.52, -0.05);
        } else if (zone === landscape.reef) {
          // A coiled fossil standing half exposed in a limestone pedestal.
          piece(stone, bed, 0, 0.26, 0, 0.63, 0.55, 0.37);
          for (let i = 0; i < 36; i++) {
            const angle = i * 0.32, radius = 0.065 + 0.014 * i;
            const width = 0.036 + i * 0.004;
            piece(stone, i % 4 ? light : seam, Math.cos(angle) * radius,
              0.84 + Math.sin(angle) * radius, 0, width, radius * 0.35, width, angle);
          }
        } else if (zone === landscape.cinder) {
          for (let i = -2; i <= 2; i++) {
            const h = 1.85 - Math.abs(i) * 0.46 + random() * 0.18;
            piece(stone, bed, i * 0.26, h / 2, 0, 0.16, h, 0.2);
            piece(stone, seam, i * 0.26, h - 0.16, 0, 0.17, 0.055, 0.21);
          }
        } else if (zone === landscape.jade) {
          for (const side of [-1, 1]) {
            const h = side < 0 ? 1.6 : 2.05;
            piece(stone, bed, side * 0.32, h / 2, 0, 0.22, h, 0.24, -side * 0.14);
            piece(mineral, seam, side * 0.14, h * 0.48, 0.13, 0.08, h, 0.11, -side * 0.14);
          }
        } else if (zone === landscape.ice) {
          for (let i = -3; i <= 3; i++) {
            const h = 1.84 - Math.abs(i) * 0.29;
            piece(mineral, i % 2 ? seam : light, i * 0.12, h * 0.45, 0, 0.15, h, 0.1, -i * 0.21);
          }
        } else {
          piece(mineral, seam, 0, 1.04, 0, 0.29, 2.15, 0.29);
          for (let i = 0; i < 8; i++) {
            const a = i * Math.PI / 4;
            piece(mineral, i % 2 ? light : seam, Math.cos(a) * 0.35, 0.46,
              -Math.sin(a) * 0.35, 0.16, 1 + 0.22 * (i % 2), 0.16, -0.4, a);
          }
        }
        made++;
      }
    }
    for (const batch of [stone, mineral]) {
      batch.receiveShadow = true;
      group.add(batch);
    }
    return sites;
  }

  minerals.fumaroles = [];

  function buildCairn(rM) {
    const cg = new THREE.Group();
    const sizes = [0.22, 0.16, 0.11];
    let yy = 0.05;
    sizes.forEach((sz, idx) => {
      const st = new THREE.Mesh(slabGeo, rM);
      st.position.y = yy;
      st.scale.set(sz * 1.25, sz * 0.72, sz * 1.15);
      st.rotation.y = idx * 1.3;
      st.castShadow = st.receiveShadow = true;
      cg.add(st);
      yy += sz * 0.75;
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), new THREE.MeshStandardMaterial({ color: 0x62f5ff, emissive: 0x1ec8e0, emissiveIntensity: 1.1, roughness: 0.2 }));
    gem.userData.cairnGem = true;
    gem.position.y = yy + 0.04;
    cg.add(gem);
    return cg;
  }

  function buildProps(stream) {
    let random = stream('rocks');
    const g = new THREE.Group();
    minerals.fumaroles = [];
    const sites = buildLandmarks(g, stream('landmarks'));
    minerals.sites = sites;
    const keep = p => p.angleTo(planet.volcDir) > planet.VB * 0.82 && p.angleTo(planet.poolDir) > planet.PW * 1.08 &&
      sites.every(site => site.dot(p) < 0.995);
    const rockCols = ['#5a4c78', '#43375e', '#6c5880', '#372e4f', '#785d6e'];
    const anchors = [];
    const tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpPos = basics.V();

    function placeInstance(mesh, index, dir, h, spin, tiltEuler) {
      basics.q.setFromUnitVectors(basics.up, dir);
      if (tiltEuler) basics.q.multiply(tmpQ.setFromEuler(tiltEuler));
      else basics.q.multiply(tmpQ.setFromAxisAngle(basics.up, spin));
      tmpPos.copy(dir).multiplyScalar(h);
      basics.m4.compose(tmpPos, basics.q, basics.s3);
      mesh.setMatrixAt(index, basics.m4);
      mesh.setColorAt(index, basics.cl);
    }

    function finishInstanced(mesh, count) {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh);
      return mesh;
    }

    const placeTracked = (mesh, count, minD, scaleFn, colors, sink, ok) => {
      let n = 0, tries = 0;
      while (n < count && tries < count * 40) {
        tries++;
        const p = planet.randDir(random), d = planet.pathDist(p);
        if (d < minD || !ok(p)) continue;
        const h = planet.heightAt(p, d) - sink;
        const spin = random() * 6.3;
        // Concentrate large rocks on high outcrops, keeping the same random
        // draws and reserving the playable lane in both corridor profiles.
        const s = scaleFn();
        const cluster=THREE.MathUtils.smoothstep(planet.outcrop(p),0.25,0.78);
        const width=Math.min(0.48+0.76*cluster,(d-0.032)*basics.R/(1.26*Math.max(s[0],s[2])));
        basics.s3.set(s[0]*width,s[1]*(0.64+0.86*cluster),s[2]*width);
        basics.cl.set(colors[Math.floor(random() * colors.length)]).lerp(landscape.sampleRegion(p).rock, 0.62).offsetHSL(0, 0, (random() - 0.5) * 0.07);
        placeInstance(mesh, n, p, h, spin);
        if (anchors.length < 260 && random() < 0.55) anchors.push(p.clone());
        n++;
      }
      return finishInstanced(mesh, n);
    };

    const rM = rockMat();
    shaders.enableSightline(rM);
    g.userData.rockMaterial = rM;
    placeTracked(new THREE.InstancedMesh(boulderGeo, rM, 340), 340, basics.W + 0.028, () => { const s = 0.18 + random() * 0.28; return [s * (1 + random() * 0.45), s * (0.48 + random() * 0.35), s * (1 + random() * 0.45)]; }, rockCols, 0.09, keep);
    placeTracked(new THREE.InstancedMesh(slabGeo, rM, 220), 220, basics.W + 0.024, () => { const s = 0.24 + random() * 0.32; return [s * (1.1 + random() * 0.5), s * (0.45 + random() * 0.25), s * (0.9 + random() * 0.4)]; }, rockCols, 0.07, keep);
    placeTracked(new THREE.InstancedMesh(spireGeo, rM, 170), 170, basics.W + 0.042, () => { const s = 0.15 + random() * 0.24; return [s * (0.8 + random() * 0.35), s * (0.9 + random() * 0.65), s * (0.8 + random() * 0.35)]; }, ['#4c3d69', '#382d52', '#645180'], 0.11, keep);

    // Clustered scree/rubble around boulder bases & trail seams
    const rubMesh = new THREE.InstancedMesh(rubbleGeo, rM, 850);
    const rubCols = ['#6e5a7e', '#8a7a9e', '#4a3d60', '#9a8494'];
    let rn = 0;
    for (const ap of anchors) {
      const sub = 2 + Math.floor(random() * 2);
      for (let k = 0; k < sub && rn < 850; k++) {
        const p = ap.clone().addScaledVector(planet.randDir(random), 0.018 + random() * 0.028).normalize();
        const d = planet.pathDist(p); if (d < basics.W * 0.82 || !keep(p)) continue;
        const h = planet.heightAt(p, d) - 0.025;
        const spin = random() * 6.3;
        const s = 0.045 + random() * 0.085; basics.s3.set(s, s * (0.5 + random() * 0.35), s * (0.9 + random() * 0.4));
        basics.cl.set(rubCols[rn % rubCols.length]).offsetHSL(0, 0, (random() - 0.5) * 0.08);
        placeInstance(rubMesh, rn, p, h, spin);
        rn++;
      }
    }
    let rtries = 0;
    while (rn < 850 && rtries < 5000) {
      rtries++;
      const p = planet.randDir(random), d = planet.pathDist(p);
      if (d < basics.W * 0.85 || d > basics.W + 0.028 || !keep(p)) continue;
      const h = planet.heightAt(p, d) - 0.025;
      const spin = random() * 6.3;
      const s = 0.04 + random() * 0.075; basics.s3.set(s, s * 0.55, s * 1.15);
      basics.cl.set(rubCols[rn % rubCols.length]).offsetHSL(0, 0, (random() - 0.5) * 0.08);
      placeInstance(rubMesh, rn, p, h, spin);
      rn++;
    }
    finishInstanced(rubMesh, rn);

    // Hexagonal faceted mineral crystal clusters along wall rims (+ soft ground glow decals)
    const crystals = new THREE.InstancedMesh(crystalGeo, crystalMat, 300);
    const cryCols = ['#a872ff', '#4ce8ff', '#7a6f8c', '#c290ff', '#62d9eb'];
    let cn = 0, ctries = 0, glowCount = 0;
    while (cn < 300 && ctries < 8000) {
      ctries++;
      const p = planet.randDir(random), d = planet.pathDist(p);
      if (d < basics.W + 0.018 || d > basics.W + 0.068 || !keep(p)) continue;
      const h = planet.heightAt(p, d) - 0.04;
      const cluster = 2 + Math.floor(random() * 3);
      if (glowCount < 18 && random() < 0.25) {
        const gSp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: glowCount % 2 === 0 ? textures.sparkCyanTex : textures.sparkMagTex,
          transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        gSp.position.copy(p).multiplyScalar(h + 0.22);
        gSp.scale.set(1.15, 1.15, 1);
        g.add(gSp);
        glowCount++;
      }
      for (let c = 0; c < cluster && cn < 300; c++) {
        const pp = c === 0 ? p : p.clone().addScaledVector(planet.randDir(random), 0.008).normalize();
        const hh = c === 0 ? h : planet.heightAt(pp, planet.pathDist(pp)) - 0.04;
        tmpE.set((random() - 0.5) * 0.65, random() * 6.3, (random() - 0.5) * 0.65);
        const s = 0.65 + random() * 1.15; basics.s3.set(s, s * (0.85 + random() * 1.0), s);
        basics.cl.set(cryCols[Math.floor(random() * cryCols.length)]).lerp(landscape.sampleRegion(p).crystal, 0.85).offsetHSL(0, 0, (random() - 0.5) * 0.08);
        placeInstance(crystals, cn, pp, hh, 0, tmpE);
        cn++;
      }
    }
    finishInstanced(crystals, cn);

    // Crater rim ejecta fragments around the 7 impact craters
    const ejecta = new THREE.InstancedMesh(rubbleGeo, rM, 70);
    let ejN = 0;
    for (const ct of planet.craters) {
      const cRef = Math.abs(ct.dir.y) < 0.9 ? basics.V(0, 1, 0) : basics.V(1, 0, 0);
      const cU = basics.V().crossVectors(cRef, ct.dir).normalize();
      const cV = basics.V().crossVectors(ct.dir, cU).normalize();
      for (let k = 0; k < 10 && ejN < 70; k++) {
        const ang = (k / 10) * Math.PI * 2 + random() * 0.4;
        const rad = ct.rad * (0.95 + random() * 0.35);
        const ep = ct.dir.clone().addScaledVector(cU, Math.cos(ang) * rad).addScaledVector(cV, Math.sin(ang) * rad).normalize();
        const ed = planet.pathDist(ep);
        if (ed < basics.W * 0.85 || !keep(ep)) continue;
        const eh = planet.heightAt(ep, ed) - 0.03;
        const spin = random() * 6.3;
        const es = 0.07 + random() * 0.09; basics.s3.set(es * 1.2, es * 0.65, es);
        basics.cl.set('#6e3b30').offsetHSL(0, 0, (random() - 0.5) * 0.1);
        placeInstance(ejecta, ejN, ep, eh, spin);
        ejN++;
      }
    }
    finishInstanced(ejecta, ejN);

    // Carved mineral cairns around the cryo-mineral basin rim
    const pRef = Math.abs(planet.poolDir.y) < 0.9 ? basics.V(0, 1, 0) : basics.V(1, 0, 0);
    const pU = basics.V().crossVectors(pRef, planet.poolDir).normalize();
    const pV = basics.V().crossVectors(planet.poolDir, pU).normalize();
    for (let i = 0; i < 4; i++) {
      const ang = i * (Math.PI / 2) + 0.4;
      const cp = planet.poolDir.clone().addScaledVector(pU, Math.cos(ang) * (planet.PW + 0.045)).addScaledVector(pV, Math.sin(ang) * (planet.PW + 0.045)).normalize();
      const ch = planet.heightAt(cp, planet.pathDist(cp)) - 0.04;
      const cairn = buildCairn(rM);
      cairn.position.copy(cp).multiplyScalar(ch);
      cairn.quaternion.setFromUnitVectors(basics.up, cp);
      g.add(cairn);
    }

    // Natural basalt stone arches spanning 3–4 non-adjacent maze corridors (~2.2 headroom)
    const archCandidates = planet.edges.filter(([a, b]) => {
      const mid = planet.cells[a].dir.clone().add(planet.cells[b].dir).normalize();
      return mid.angleTo(planet.volcDir) > planet.VB + 0.14 && mid.angleTo(planet.poolDir) > planet.PB + 0.12;
    });
    const usedArchCells = new Set();
    let archCount = 0;
    for (let tries = 0; tries < 80 && archCount < 4 && archCandidates.length > 0; tries++) {
      const idx = Math.floor(random() * archCandidates.length);
      const [a, b] = archCandidates.splice(idx, 1)[0];
      if (usedArchCells.has(a) || usedArchCells.has(b)) continue;
      let adj = false;
      for (const n of planet.cells[a].nb) if (usedArchCells.has(n)) adj = true;
      for (const n of planet.cells[b].nb) if (usedArchCells.has(n)) adj = true;
      if (adj) continue;
      usedArchCells.add(a); usedArchCells.add(b); archCount++;

      const mid = planet.cells[a].dir.clone().add(planet.cells[b].dir).normalize();
      const pathTan = planet.cells[b].dir.clone().sub(planet.cells[a].dir).projectOnPlane(mid).normalize();
      const across = basics.V().crossVectors(mid, pathTan).normalize();
      const archGrp = new THREE.Group();
      const baseH = planet.heightAt(mid, 0);
      basics.m4.makeBasis(across, mid, pathTan);
      archGrp.position.copy(mid).multiplyScalar(baseH);
      archGrp.quaternion.setFromRotationMatrix(basics.m4);

      const span = 0.90 + random() * 0.14;
      const archH = 2.15 + random() * 0.28;
      const segs = 11;
      for (let s = 0; s <= segs; s++) {
        const ang = (s / segs) * Math.PI;
        const seg = new THREE.Mesh(s % 2 === 0 ? boulderGeo : slabGeo, rM);
        const thick = 0.24 + (1 - Math.sin(ang)) * 0.14;
        seg.position.set(-Math.cos(ang) * span, Math.sin(ang) * archH - 0.1, (random() - 0.5) * 0.08);
        seg.rotation.set((random() - 0.5) * 0.25, (random() - 0.5) * 0.4, ang - Math.PI / 2);
        seg.scale.set(thick * 1.15, thick * 1.35, thick * 1.05);
        seg.castShadow = seg.receiveShadow = true;
        archGrp.add(seg);
      }
      [-span, span].forEach(px => {
        for (let bIdx = 0; bIdx < 2; bIdx++) {
          const anchor = new THREE.Mesh(boulderGeo, rM);
          anchor.position.set(px + (bIdx ? (px < 0 ? -0.16 : 0.16) : 0), -0.08, bIdx ? 0.22 : -0.18);
          anchor.scale.set(0.38, 0.34, 0.36); anchor.rotation.y = random() * 6.3;
          anchor.castShadow = anchor.receiveShadow = true;
          archGrp.add(anchor);
        }
      });
      g.add(archGrp);
    }

    // Giant's Causeway hexagonal basalt columns around volcano flanks & cryo-basin rim
    random = stream('columns');
    const COL_N = basics.isMobile ? 140 : 190;
    const colMesh = new THREE.InstancedMesh(basaltColGeo, basaltColMat, COL_N);
    const colColors = ['#2b243b', '#362e4a', '#231d30', '#3d3352'];
    let colIdx = 0;
    const colCenters = [];
    for (let tries = 0; tries < 500 && colCenters.length < 18; tries++) {
      const nearVolc = colCenters.length < 11;
      const p = planet.randDir(random), d = planet.pathDist(p);
      if (d < basics.W + 0.022) continue;
      if (nearVolc) { const va = p.angleTo(planet.volcDir); if (va < planet.VB * 0.62 || va > planet.VB * 1.12) continue; }
      else { const pa = p.angleTo(planet.poolDir); if (pa < planet.PW * 1.04 || pa > planet.PB * 1.16) continue; }
      colCenters.push(p);
    }
    for (const center of colCenters) {
      const cRef = Math.abs(center.y) < 0.9 ? basics.V(0, 1, 0) : basics.V(1, 0, 0);
      const cU = basics.V().crossVectors(cRef, center).normalize();
      const cV = basics.V().crossVectors(center, cU).normalize();
      const clusterSize = 8 + Math.floor(random() * 6);
      for (let k = 0; k < clusterSize && colIdx < COL_N; k++) {
        const ring = k === 0 ? 0 : (k <= 6 ? 1 : 2);
        const ang = k * 1.0472 + (ring === 2 ? 0.52 : 0);
        const rad = ring * 0.017;
        const p = center.clone().addScaledVector(cU, Math.cos(ang) * rad).addScaledVector(cV, Math.sin(ang) * rad).normalize();
        const d = planet.pathDist(p); if (d < basics.W + 0.014) continue;
        const h = planet.heightAt(p, d) - 0.12;
        basics.q.setFromUnitVectors(basics.up, p);
        const colH = 0.28 + (2 - ring) * 0.22 + random() * 0.28;
        const colR = 0.85 + random() * 0.35;
        basics.s3.set(colR, colH, colR);
        basics.m4.compose(p.multiplyScalar(h), basics.q, basics.s3); colMesh.setMatrixAt(colIdx, basics.m4);
        colMesh.setColorAt(colIdx, basics.cl.set(colColors[colIdx % colColors.length]).offsetHSL(0, 0, (random() - 0.5) * 0.06));
        colIdx++;
      }
    }
    colMesh.count = colIdx; colMesh.instanceMatrix.needsUpdate = true;
    if (colMesh.instanceColor) colMesh.instanceColor.needsUpdate = true;
    colMesh.castShadow = colMesh.receiveShadow = true;
    g.add(colMesh);

    // 4 Steaming volcanic fumarole vents
    random = stream('vents');
    let fTries = 0;
    while (minerals.fumaroles.length < 4 && fTries < 300) {
      fTries++;
      const p = planet.randDir(random), va = p.angleTo(planet.volcDir), d = planet.pathDist(p);
      if (va < planet.VB * 0.70 || va > planet.VB * 1.06 || d < basics.W + 0.025) continue;
      if (minerals.fumaroles.some(fm => p.angleTo(fm.dir) < 0.14)) continue;
      const h = planet.heightAt(p, d) - 0.05;
      const vent = new THREE.Mesh(ventGeo, ventMat);
      vent.position.copy(p).multiplyScalar(h);
      vent.quaternion.setFromUnitVectors(basics.up, p);
      vent.castShadow = vent.receiveShadow = true;
      g.add(vent);
      const puffs = [];
      for (let pk = 0; pk < 3; pk++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.smokeTex, color: 0xc2d8ee, transparent: true, opacity: 0, depthWrite: false }));
        g.add(sp); puffs.push({ sp, offset: pk / 3 });
      }
      minerals.fumaroles.push({ dir: p.clone(), origin: p.clone().multiplyScalar(h + 0.24), phase: random() * 10, puffs });
    }

    // Faceted mineral salt & quartz nodules tucked along corridor edges
    random = stream('nodules');
    const NOD_N = basics.isMobile ? 140 : 190;
    const nodMesh = new THREE.InstancedMesh(noduleGeo, noduleMat, NOD_N);
    const nodCols = ['#7ee8fa', '#b794f4', '#d8d2ea', '#56cfe1'];
    let nodIdx = 0, nodTries = 0;
    while (nodIdx < NOD_N && nodTries < 4500) {
      nodTries++;
      const p = planet.randDir(random), d = planet.pathDist(p);
      if (d < basics.W * 0.72 || d > basics.W * 1.08 || !keep(p)) continue;
      const h = planet.heightAt(p, d) - 0.012;
      const spin = random() * 6.3;
      const ns = 0.7 + random() * 0.85;
      basics.s3.set(ns, ns * (0.75 + random() * 0.65), ns);
      basics.cl.set(nodCols[nodIdx % nodCols.length]).offsetHSL(0, 0, (random() - 0.5) * 0.08);
      placeInstance(nodMesh, nodIdx, p, h, spin);
      nodIdx++;
    }
    finishInstanced(nodMesh, nodIdx);

    return g;
  }

  // The terrain slab shapes, normal maps and mineral materials outlive a board.
  function releaseProps(group) {
    group.removeFromParent();
    group.userData.rockMaterial.dispose();
    group.traverse(node => {
      if (node.isInstancedMesh) node.dispose();
      if (node.isSprite) node.material.dispose();
      if (node.userData.cairnGem) {
        node.geometry.dispose();
        node.material.dispose();
      }
    });
  }

  Object.assign(minerals, { releaseProps, rockMat, crystalMat, noduleMat, buildCairn, buildProps });
}
