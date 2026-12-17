import * as THREE from 'three';

// 8.2 / 9.0B Durable per-world route memory, separate from temporary footprints and geode seepage.
// Draws a quiet warm sand-gold trail along explored edges so players can tell at a glance where
// they have already walked without confusing it with bright crystalline geode seepage clues.
export function createMemory({ basics, planet, graphics, textures }) {
  const MAX_SEGMENTS = 480;
  const geo = new THREE.PlaneGeometry(0.13, 1.0).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: textures.dustTex,
    color: 0xe6c387,
    transparent: true,
    opacity: 0.22,
    depthWrite: false
  });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX_SEGMENTS);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.visible = false;
  graphics.scene.add(mesh);

  const visited = new Set();
  const drawnEdges = new Set();
  const tmpMid = basics.V(), tmpTan = basics.V(), tmpSide = basics.V();
  const tmpBasis = new THREE.Matrix4();

  const edgeKey = (a, b) => (a < b ? (a << 10) | b : (b << 10) | a);

  function addEdge(a, b) {
    const key = edgeKey(a, b);
    if (drawnEdges.has(key) || mesh.count >= MAX_SEGMENTS) return;
    drawnEdges.add(key);
    const dirA = planet.cells[a].dir, dirB = planet.cells[b].dir;
    const len = dirA.angleTo(dirB) * basics.R;
    tmpMid.copy(dirA).add(dirB).normalize();
    const h = planet.heightAt(tmpMid, 0) + 0.018;
    tmpTan.copy(dirB).sub(dirA).projectOnPlane(tmpMid).normalize();
    tmpSide.crossVectors(tmpMid, tmpTan).normalize();
    tmpBasis.makeBasis(tmpSide, tmpMid, tmpTan);
    basics.q.setFromRotationMatrix(tmpBasis);
    basics.s3.set(1.0, 1, len * 0.94);
    tmpMid.multiplyScalar(h);
    basics.m4.compose(tmpMid, basics.q, basics.s3);
    mesh.setMatrixAt(mesh.count++, basics.m4);
    mesh.instanceMatrix.needsUpdate = true;
  }

  function mark(cell) {
    if (cell < 0 || cell >= planet.cells.length) return false;
    const fresh = !visited.has(cell);
    visited.add(cell);
    if (fresh) {
      for (const nb of planet.cells[cell].open) {
        if (visited.has(nb)) addEdge(cell, nb);
      }
    }
    return fresh;
  }

  function reset(initialCells = []) {
    visited.clear();
    drawnEdges.clear();
    mesh.count = 0;
    for (const c of initialCells) mark(c);
    mesh.instanceMatrix.needsUpdate = true;
  }

  function isNearVisited(cell) {
    if (visited.has(cell)) return true;
    const c = planet.cells[cell];
    if (!c) return false;
    for (const nb of c.open) {
      if (visited.has(nb)) return true;
      for (const nb2 of planet.cells[nb].open) {
        if (visited.has(nb2)) return true;
      }
    }
    return false;
  }

  function update(visible, orbital, bloom = false) {
    mesh.visible = visible && mesh.count > 0;
    if (!mesh.visible) return;
    mat.opacity = bloom ? 0.13 : (orbital ? 0.34 : 0.19);
  }

  return {
    mesh,
    mark,
    reset,
    has: c => visited.has(c),
    isNearVisited,
    count: () => visited.size,
    exportList: () => [...visited],
    update
  };
}
