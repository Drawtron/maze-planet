import * as THREE from 'three';

// 8.1 / 9.0B Mineral drainage seepage trails working backward from each Exploration geode
// strictly along open corridors so clues never cross an impassable wall.
export function traceDrainage(planet, startCell, maxSteps = 3) {
  const chain = [startCell];
  let cur = startCell, prev = -1;
  for (let s = 0; s < maxSteps; s++) {
    const exits = [...planet.cells[cur].open].filter(n => n !== prev && !planet.blocked.has(n));
    if (!exits.length) break;
    // Prefer an exit that reaches a fork (degree >= 3), otherwise the first open neighbor.
    const next = exits.find(n => planet.cells[n].open.size >= 3) ?? exits[0];
    chain.push(next);
    prev = cur;
    cur = next;
    if (planet.cells[cur].open.size >= 3) break;
  }
  return chain;
}

export function createSeepage({ basics, planet, graphics, textures }) {
  const MAX_PATCHES = 180;
  const geo = new THREE.CircleGeometry(0.26, 12).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    map: textures.dustTex,
    color: 0xffffff,
    emissive: 0x164458,
    emissiveIntensity: 0.36,
    roughness: 0.32,
    metalness: 0.22,
    transparent: true,
    opacity: 0.62,
    depthWrite: false
  });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX_PATCHES);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.receiveShadow = true;
  mesh.visible = false;
  graphics.scene.add(mesh);

  const tmpPos = basics.V(), tmpDir = basics.V(), tmpTan = basics.V(), tmpSide = basics.V();
  const tmpBasis = new THREE.Matrix4(), tmpCol = new THREE.Color();
  const baseEmissive = new THREE.Color(0x164458);
  const vapourEmissive = new THREE.Color(0x3ad8ff);
  let trails = [];
  let ruleMode = 'seepage';
  let condensation = 0;

  const HUES = [0x44f2ff, 0xc66cff, 0x38f5b8];

  function rebuild(geodes, active, mode = 'seepage') {
    ruleMode = mode;
    condensation = 0;
    trails = [];
    if (!active || !geodes.length) {
      mesh.count = 0;
      mesh.visible = false;
      return;
    }
    let idx = 0;
    geodes.forEach((gd, gIdx) => {
      const chain = traceDrainage(planet, gd.cell, 3);
      const hue = HUES[gIdx % HUES.length];
      const patchIndices = [];
      const totalSegs = Math.max(1, chain.length - 1);
      for (let s = 0; s < chain.length - 1; s++) {
        const aDir = planet.cells[chain[s]].dir;
        const bDir = planet.cells[chain[s + 1]].dir;
        const samples = 11;
        for (let k = 0; k < samples && idx < MAX_PATCHES; k++) {
          const segT = (k + 0.5) / samples;
          // progress 0 at deposit -> 1 at fork; stain tapers as it drains away from deposit
          const prog = (s + segT) / totalSegs;
          tmpDir.copy(aDir).lerp(bDir, segT).normalize();
          tmpTan.copy(bDir).sub(aDir).projectOnPlane(tmpDir).normalize();
          tmpSide.crossVectors(tmpDir, tmpTan).normalize();
          // Hug the lower bank edge with organic seepage meander
          const bankSign = gIdx % 2 === 0 ? 1 : -1;
          const meander = Math.sin(prog * 11.0 + gIdx * 2.1) * 0.0045;
          const lateral = (0.025 + (1 - prog) * 0.008) * bankSign + meander;
          tmpPos.copy(tmpDir).addScaledVector(tmpSide, lateral).normalize();
          const d = planet.pathDist(tmpPos);
          const h = planet.heightAt(tmpPos, d) + 0.022;
          // Align patch length along the corridor drainage tangent so overlapping patches form a continuous mineral stain
          tmpTan.copy(bDir).sub(aDir).projectOnPlane(tmpPos).normalize();
          tmpSide.crossVectors(tmpPos, tmpTan).normalize();
          tmpBasis.makeBasis(tmpSide, tmpPos, tmpTan);
          basics.q.setFromRotationMatrix(tmpBasis);
          const sc = (1.15 - prog * 0.55) * (0.88 + 0.22 * Math.sin(k * 1.9 + gIdx));
          basics.s3.set(sc * 0.72, 1, sc * 1.85);
          tmpPos.multiplyScalar(h);
          basics.m4.compose(tmpPos, basics.q, basics.s3);
          mesh.setMatrixAt(idx, basics.m4);
          tmpCol.setHex(hue).multiplyScalar(gd.collected ? 0.18 : (1.05 - prog * 0.42));
          mesh.setColorAt(idx, tmpCol);
          patchIndices.push({ idx, prog, hue });
          idx++;
        }
      }
      trails.push({ geodeIndex: gIdx, cell: gd.cell, chain, patches: patchIndices });
    });
    mesh.count = idx;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.visible = idx > 0;
  }

  function markCollected(gIdx) {
    const tr = trails.find(t => t.geodeIndex === gIdx);
    if (!tr || !mesh.instanceColor) return;
    for (const p of tr.patches) {
      tmpCol.setHex(p.hue).multiplyScalar(0.18);
      mesh.setColorAt(p.idx, tmpCol);
    }
    mesh.instanceColor.needsUpdate = true;
  }

  function update(nightMix, dt = 0, frontDensity = 0, time = 0) {
    if (!mesh.visible) return;
    const shimmer = basics.reduce ? 0 : Math.sin(time * 2.4) * 0.12;
    if (ruleMode === 'vapour') {
      // 9.0B World 2 rule: persistent faint trace that condenses brightly when volcanic fronts pass.
      if (frontDensity > 0.002) {
        condensation = Math.min(1, condensation + dt * 1.4);
      } else if (condensation > 0) {
        condensation = Math.max(0, condensation - dt / 14);
      }
      mat.opacity = 0.28 + 0.64 * condensation;
      mat.emissive.copy(baseEmissive).lerp(vapourEmissive, condensation);
      mat.emissiveIntensity = THREE.MathUtils.lerp(0.24, 0.48, nightMix) + condensation * 1.18 + shimmer * condensation;
    } else {
      mat.opacity = 0.72;
      mat.emissive.copy(baseEmissive);
      mat.emissiveIntensity = THREE.MathUtils.lerp(0.48, 1.08, nightMix) + shimmer;
    }
  }

  return {
    mesh,
    rebuild,
    markCollected,
    update,
    getTrails: () => trails,
    getState: () => ({ rule: ruleMode, condensation: Number(condensation.toFixed(3)) })
  };
}
