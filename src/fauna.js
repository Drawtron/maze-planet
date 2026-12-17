import * as THREE from 'three';

export function initFauna({ fauna, basics, planet, landscape, scoring, pursuit, session, controls, steering, daylight }) {

  // Corridor wildlife. Local X follows the trail, Y points out of the planet
  // and Z faces the passing player. All creatures share two draw batches.
  const wildlife = [];
  const coloniesPerRegion = 22;
  const animalGeometry = new THREE.SphereGeometry(1, 8, 5);
  function wildlifeBatch(material, partsPerSite) {
    const batch = new THREE.InstancedMesh(animalGeometry, material,
      landscape.regions.length * coloniesPerRegion * partsPerSite);
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    batch.setColorAt(0, new THREE.Color());
    batch.instanceColor.setUsage(THREE.DynamicDrawUsage);
    batch.frustumCulled = false;
    batch.count = 0;
    landscape.world.add(batch);
    return batch;
  }
  const bodies = wildlifeBatch(new THREE.MeshStandardMaterial({ roughness: 0.58 }), 16);
  const markings = wildlifeBatch(new THREE.MeshBasicMaterial(), 8);
  const ink = new THREE.Color(0x16112c), shell = new THREE.Color(0xff985a);
  const stalk = new THREE.Color(0xdccfff), leaf = new THREE.Color(0x3aa989);
  const ivory = new THREE.Color(0xffefca), alarmColor = new THREE.Color(0xff613c);
  const limbMatrix = new THREE.Matrix4(), limbRotation = new THREE.Quaternion();
  const limbAngles = new THREE.Euler(), limbOffset = basics.V(), limbSize = basics.V(), signal = new THREE.Color();

  function seedWildlife(random) {
    wildlife.length = 0;
    const remaining = new Map(landscape.regions.map(zone => [zone, coloniesPerRegion]));
    const paths = planet.edges.slice();
    for (let i = paths.length - 1; i >= 0 && wildlife.length < landscape.regions.length * coloniesPerRegion; i--) {
      const index = Math.floor(random() * (i + 1));
      const [a, b] = paths[index];
      paths[index] = paths[i];
      const center = planet.cells[a].dir.clone().add(planet.cells[b].dir).normalize();
      const zone = landscape.sampleRegion(center);
      if (!remaining.get(zone) || center.angleTo(planet.volcDir) < planet.VB || center.angleTo(planet.poolDir) < planet.PB) continue;
      const along = steering.exitDirection(a, b).projectOnPlane(center).normalize();
      if (random() < 0.5) along.negate();
      const inward = basics.V().crossVectors(along, center).normalize();
      const normal = center.clone().addScaledVector(inward, -0.035).normalize();
      const distance = planet.pathDist(normal, planet.edges);
      if (distance < 0.031 || distance > basics.W || planet.wallT(distance + planet.jag(normal)) > 0.12) continue;
      inward.crossVectors(along, normal).normalize();
      const root = normal.clone().multiplyScalar(planet.heightAt(normal, distance) + 0.012);
      const basis = new THREE.Matrix4().makeBasis(along, normal, inward).setPosition(root);
      wildlife.push({ a, b, zone, basis, root, normal, along, phase: random() * 6.28,
        retreat: 0, alert: 0, gaze: 0, flee: 1 });
      remaining.set(zone, remaining.get(zone) - 1);
    }
  }

  // Only an occupant of this edge or a corridor touching one of its ends
  // can disturb the colony. Parallel lanes can be very close in world space.
  function sharesPassage(site, from, end) {
    return site.a === from || site.b === from || site.a === end || site.b === end;
  }

  const relativePosition = basics.V();
  function senseWildlife(site, dt) {
    const playerNear = sharesPassage(site, session.cur, session.to) && site.root.distanceToSquared(session.pos) < 3.24;
    let danger = null, closest = 12.25;
    if (controls.running && scoring.geodePowerTimer <= 0) {
      for (const enemy of pursuit.enemies) {
        if (enemy.state !== 'active' || !sharesPassage(site, enemy.cur, enemy.to)) continue;
        const distance = site.root.distanceToSquared(enemy.pos);
        if (distance < closest) { closest = distance; danger = enemy; }
      }
    }
    const startled = danger || playerNear;
    const gaze = relativePosition.subVectors(session.pos, site.root).dot(site.along);
    site.gaze += (Math.max(-1, Math.min(1, gaze)) - site.gaze) * (1 - Math.exp(-dt * 6));
    if (startled && site.retreat < 0.1) {
      site.flee = relativePosition.subVectors(danger ? danger.pos : session.pos, site.root).dot(site.along) > 0 ? -1 : 1;
    }
    site.alert += ((danger ? 1 : 0) - site.alert) * (1 - Math.exp(-dt * (danger ? 16 : 3)));
    site.retreat += ((startled ? 1 : 0) - site.retreat) * (1 - Math.exp(-dt * (startled ? 10 : 2.4)));
  }

  function limb(site, batch, color, x, y, z, width, height, depth, roll = 0, pitch = 0) {
    limbRotation.setFromEuler(limbAngles.set(pitch, 0, roll));
    limbMatrix.compose(limbOffset.set(x, y, z), limbRotation, limbSize.set(width, height, depth));
    limbMatrix.premultiply(site.basis);
    batch.setMatrixAt(batch.count, limbMatrix);
    batch.setColorAt(batch.count, color);
    batch.count++;
  }

  function drawCrawler(site, clockTime, detail) {
    const crab = site.zone === landscape.cinder;
    const x = site.flee * site.retreat * 0.32 + Math.sin(clockTime) * 0.07;
    const y = 0.115 + 0.012 * Math.sin(clockTime * 4);
    const gait = clockTime * 5 + site.retreat * 17;
    limb(site, bodies, crab ? shell : ink, x, y, 0, 0.17, 0.10, 0.12);
    limb(site, markings, signal, x, y + 0.06, 0, 0.125, 0.055, 0.08);
    if (!crab) {
      // A tiny ore hauler balancing its cargo.
      limb(site, bodies, site.zone.ore, x, y + 0.17, -0.015, 0.07, 0.10, 0.06, 0.48);
    }
    if (!detail) return;
    for (const side of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        const step = Math.sin(gait + i * 2 + side) * 0.32;
        limb(site, bodies, ink, x + side * 0.16, y - 0.058, i * 0.062,
          0.022, 0.089, 0.022, side * 0.8 + step);
      }
      limb(site, markings, ivory, x + side * 0.066, y + 0.056, 0.105, 0.037, 0.044, 0.03);
      limb(site, bodies, ink, x + side * 0.066 + site.gaze * 0.013, y + 0.06, 0.13, 0.016, 0.021, 0.013);
      if (crab) limb(site, bodies, shell, x + side * 0.188, y + 0.045, 0.12, 0.057, 0.09, 0.044, -side * 0.5);
    }
  }

  function drawColony(site, clockTime, detail) {
    const open = 1 - site.retreat * 0.86;
    const sway = Math.sin(clockTime * 1.5);
    if (site.zone === landscape.amethyst) {
      for (let i = -1; i <= 1; i++) {
        const h = (i ? 0.21 : 0.37) * open;
        const x = i * 0.2;
        limb(site, bodies, stalk, x, h / 2, 0, 0.031, h / 2, 0.03);
        limb(site, bodies, site.zone.ore, x, h, 0, 0.13, 0.086, 0.12, i * 0.2);
        limb(site, markings, signal, x, h - 0.022, 0, 0.144, 0.027, 0.13, i * 0.2);
        if (detail) limb(site, markings, ivory, x + 0.038, h + 0.067, 0.03, 0.022, 0.014, 0.022);
      }
    } else if (site.zone === landscape.jade) {
      const lean = site.gaze * 0.37;
      const x = lean * 0.31, y = 0.32 - Math.abs(lean) * 0.05;
      limb(site, bodies, leaf, x / 2, y / 2, 0, 0.032, 0.175, 0.032, -lean);
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 + sway * 0.08;
        limb(site, bodies, i % 2 ? leaf : site.zone.crystal, x + Math.sin(a) * 0.135 * open,
          y + Math.cos(a) * 0.135 * open, 0, 0.051, 0.11, 0.04, -a, site.retreat * 1.3);
      }
      limb(site, markings, signal, x, y, 0.071, 0.079, 0.079, 0.067);
      if (detail) limb(site, bodies, ink, x + site.gaze * 0.037, y, 0.13, 0.032, 0.047, 0.02);
    } else if (site.zone === landscape.reef) {
      // Periscope worms blink and sink back into their burrows.
      const blink = Math.sin(clockTime * 1.75) > 0.986 ? 0.12 : 1;
      for (const side of [-1, 1]) {
        const x = side * 0.135, h = (0.32 + side * 0.073 + sway * 0.025) * open;
        limb(site, bodies, ink, x, 0.014, 0, 0.123, 0.03, 0.09);
        limb(site, bodies, shell, x, h / 2, 0, 0.045, h / 2, 0.045);
        limb(site, markings, signal, x, h, 0, 0.086, 0.089 * blink, 0.078);
        if (detail) limb(site, bodies, ink, x + site.gaze * 0.03, h, 0.068, 0.039, 0.05 * blink, 0.029);
      }
    } else {
      // Ice bells rise above the bank, trailing luminous filaments.
      const y = 0.38 + 0.08 * sway + 0.36 * site.retreat;
      limb(site, bodies, site.zone.crystal, 0, y, 0, 0.18, 0.13, 0.16);
      limb(site, markings, signal, 0, y - 0.04, 0, 0.19, 0.037, 0.17);
      if (detail) for (let i = -2; i <= 2; i++) {
        limb(site, markings, signal, i * 0.051, y - 0.16, 0, 0.012, 0.14, 0.012,
          Math.sin(clockTime * 3 + i) * 0.22);
      }
    }
  }

  function updateWildlife(dt, time) {
    bodies.count = markings.count = 0;
    for (const site of wildlife) {
      const proximity = site.normal.dot(session.nrm);
      if (proximity < (basics.isMobile ? 0.66 : 0.48)) continue;
      senseWildlife(site, dt);
      const clockTime = site.phase + (basics.reduce ? 0 : time);
      const detail = proximity > (basics.isMobile ? 0.93 : 0.86);
      signal.copy(site.zone.crystal).lerp(alarmColor, site.alert)
        .multiplyScalar(0.65 + daylight.nightMix * 0.45 + site.alert * 0.55);
      if (site.zone === landscape.cinder || site.zone === landscape.mesa) drawCrawler(site, clockTime, detail);
      else drawColony(site, clockTime, detail);
    }
    for (const batch of [bodies, markings]) {
      if (!batch.count) continue;
      for (const attribute of [batch.instanceMatrix, batch.instanceColor]) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0, batch.count * attribute.itemSize);
        attribute.needsUpdate = true;
      }
    }
  }

  Object.assign(fauna, { wildlife, seedWildlife, updateWildlife });
}
