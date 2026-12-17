import {groundSampler} from './prints.js';
import * as THREE from 'three';

export function initLandscape({ landscape, basics, fields, planet, graphics, textures, shaders }) {
  // ---------- terrain & cryo-mineral brine basin ----------
  const world = new THREE.Group();
  graphics.scene.add(world);
  const dirtA = new THREE.Color(0xd2c3ec), dirtB = new THREE.Color(0x907cb4), bank = new THREE.Color(0x3a285c);
  const g1 = new THREE.Color(0x33284d), g2 = new THREE.Color(0x1b152c), g3 = new THREE.Color(0x246b82);
  const rockHi = new THREE.Color(0x746294), basalt = new THREE.Color(0x362734), scorch = new THREE.Color(0x7a2e1c);
  const craterRust = new THREE.Color(0x6e3b30);
  const lava = new THREE.Color(0xff7a1a), lavaD = new THREE.Color(0xb82406);

  // The volcanic pole, its antipode and four equatorial outcrops form a
  // local compass. Sample the same field for terrain, props and navigation.
  function region(name, axis, sign, path, rock, ore, crystal) {
    return { name, axis, sign, path: new THREE.Color(path), rock: new THREE.Color(rock),
      ore: new THREE.Color(ore), crystal: new THREE.Color(crystal) };
  }
  const cinder = region('Cinder Crown', planet.volcDir, 1, 0xd89881, 0x372433, 0xff6024, 0xff9260);
  const ice = region('Frost Basin', planet.volcDir, -1, 0xbdddeb, 0x255578, 0x83eaff, 0xe1feff);
  const mesa = region('Copper Steps', planet.volcU, 1, 0xf2c68d, 0x893e33, 0xffb858, 0xffce76);
  const reef = region('Fossil Shelf', planet.volcU, -1, 0xe7d7bc, 0x5f5153, 0xfad9a1, 0xffebbd);
  const jade = region('Jade Fault', planet.volcV, 1, 0x9cd6c1, 0x125450, 0x3efbb2, 0x79ffd0);
  const amethyst = region('Amethyst Vale', planet.volcV, -1, 0xd5baf2, 0x482867, 0xc78aff, 0xf2a5ff);
  const regions = [cinder, ice, mesa, reef, jade, amethyst];
  const keys=['path','rock','ore','crystal'];
  const original=regions.map(r=>keys.map(k=>r[k].getHex()));
  const gold=[
    [0xf3be51,0x526c78,0xec5128,0xffdb69],
    [0xfff7d9,0x6899af,0xd8f0f2,0xfffdf1],
    [0xfad057,0xb57e39,0xffbe37,0xffe58b],
    [0xf9e3a3,0x597785,0xfff4dc,0xfffbea],
    [0xe7d278,0x477459,0x91bd74,0xe9f1ba],
    [0xffde84,0x486481,0x96cbd5,0xd4ebf5]
  ];
  landscape.palette=first=>{
    landscape.sunlit=first;
    regions.forEach((r,i)=>keys.forEach((k,j)=>r[k].setHex((first?gold:original)[i][j])));
    basalt.setHex(first?0x4d5b63:0x362734);
    graphics.sun.color.setHex(first?0xffedbf:0xf2f0ff);
    graphics.hemi.color.setHex(first?0xfff7df:0xc9b8ff);
    graphics.hemi.groundColor.setHex(first?0x8caac3:0x22103a);
    graphics.rimLight.color.setHex(first?0xffe3a4:0x52dcff);
  };
  const regionWeights = new Float32Array(regions.length);
  const regionPoint = basics.V();
  function sampleRegion(p) {
    regionPoint.copy(p);
    // Warp boundaries in planet space to avoid seams at cube-face edges.
    regionPoint.x += 0.16 * (fields.vnoise(p.x * 4, p.y * 4, p.z * 4) - 0.5);
    regionPoint.z += 0.16 * (fields.vnoise(p.z * 3, p.x * 3, p.y * 3) - 0.5);
    let primary = 0;
    for (let i = 0; i < regions.length; i++) {
      const zone = regions[i];
      regionWeights[i] = zone.sign * regionPoint.dot(zone.axis);
      if (regionWeights[i] > regionWeights[primary]) primary = i;
    }
    return regions[primary];
  }

  // Bake the blending into the planet once per board.
  const tintScratch = new THREE.Color(), regionalColor = new THREE.Color(), regionalOre = new THREE.Color();
  function tintSurface(p, wall, noise, color) {
    const primary = sampleRegion(p);
    const peak = primary.sign * regionPoint.dot(primary.axis);
    regionalColor.setRGB(0, 0, 0);
    regionalOre.setRGB(0, 0, 0);
    let sum = 0;
    for (let i = 0; i < regions.length; i++) {
      const weight = fields.sm(Math.max(0, Math.min(1, 1 - (peak - regionWeights[i]) / 0.25)));
      if (!weight) continue;
      const zone = regions[i];
      regionalColor.add(tintScratch.copy(zone.path).multiplyScalar(weight * (1 - wall)));
      regionalColor.add(tintScratch.copy(zone.rock).multiplyScalar(weight * wall));
      regionalOre.add(tintScratch.copy(zone.ore).multiplyScalar(weight));
      sum += weight;
    }
    regionalOre.multiplyScalar(1 / sum);
    regionalColor.multiplyScalar((0.62 + noise * 0.68) / sum);
    color.lerp(regionalColor, landscape.sunlit ? 0.94 : 0.66 + wall * 0.12);
  }

  landscape.lastRegion = null;
  function updateRegionLabel(p) {
    const zone = sampleRegion(p);
    if (landscape.lastRegion === zone) return;
    if (landscape.lastRegion && zone.sign * regionPoint.dot(zone.axis) -
        landscape.lastRegion.sign * regionPoint.dot(landscape.lastRegion.axis) < 0.045) return;
    landscape.lastRegion = zone;
    basics.$('regionName').textContent = zone.name;
    basics.$('regionName').style.color = '#' + zone.crystal.getHexString();
  }

  function buildTerrain() {
    const M = basics.isMobile ? 90 : 128;
    const map = new Map(), pos = [], idx = [];
    for (let f = 0; f < 6; f++) {
      const F = basics.FACES[f], ids = [];
      for (let j = 0; j <= M; j++) {
        for (let i = 0; i <= M; i++) {
          const a = Math.tan(-Math.PI / 4 + (i / M) * Math.PI / 2);
          const b = Math.tan(-Math.PI / 4 + (j / M) * Math.PI / 2);
          const p = F.n.clone().addScaledVector(F.u, a).addScaledVector(F.v, b).normalize();
          const key = p.x.toFixed(4) + ',' + p.y.toFixed(4) + ',' + p.z.toFixed(4);
          let id = map.get(key);
          if (id === undefined) { id = pos.length; map.set(key, id); pos.push(p); }
          ids.push(id);
        }
      }
      for (let j = 0; j < M; j++) {
        for (let i = 0; i < M; i++) {
          const a = ids[j * (M + 1) + i], b = ids[j * (M + 1) + i + 1];
          const c = ids[(j + 1) * (M + 1) + i + 1], d = ids[(j + 1) * (M + 1) + i];
          idx.push(a, b, c, a, c, d);
        }
      }
    }
    // Bake both corridor profiles on the same indexed surface. Only keep
    // vertices that differ, including normals on either lip of a shortcut.
    const g = new THREE.BufferGeometry();
    g.setIndex(idx);
    const distances = new Float64Array(pos.length);
    function bake(oldNormals) {
      const P = g.attributes.position?.array ?? new Float32Array(pos.length * 3);
      const C = g.attributes.color?.array ?? new Float32Array(pos.length * 3);
      const MK = g.attributes.aMask?.array ?? new Float32Array(pos.length * 3);
      const veins = g.attributes.aOre?.array ?? new Uint8Array(pos.length * 3);
      const changed = new Uint8Array(pos.length);
      pos.forEach((p, k) => {
        const d = planet.pathDist(p);
        if (oldNormals && d === distances[k]) return;
        changed[k] = 1;
        distances[k] = d;
        const edge=planet.jag(p);
        const h = planet.heightAt(p, d, edge);
        MK[3*k] = planet.wallT(d + edge);
        P.set([p.x * h, p.y * h, p.z * h], k * 3);
      });

      g.setAttribute('position', new THREE.BufferAttribute(P, 3));

      g.computeVertexNormals();

      const NAttr = g.attributes.normal, col = new THREE.Color();
      pos.forEach((p, k) => {
        const j = 3*k;
        if (!changed[k] && oldNormals[j] === NAttr.array[j] &&
            oldNormals[j+1] === NAttr.array[j+1] && oldNormals[j+2] === NAttr.array[j+2]) return;
        const t = MK[j], va = p.angleTo(planet.volcDir), n = fields.fbm(p, 6);
        const nx = NAttr.getX(k), ny = NAttr.getY(k), nz = NAttr.getZ(k);
        const slope = Math.max(0, Math.min(1, 1 - (nx * p.x + ny * p.y + nz * p.z)));

        if (t < 0.04) {
          col.copy(dirtA).lerp(dirtB, n * 0.85).lerp(bank, Math.min(1, slope * 1.6));
        } else if (t < 0.55) {
          col.copy(dirtB).lerp(bank, (t - 0.04) / 0.51).lerp(g1, Math.min(1, slope * 1.3));
        } else {
          col.copy(g1).lerp(g2, n).lerp(rockHi, fields.ridge(p, 12) * 0.42 + slope * 0.28).lerp(g3, Math.max(0, fields.fbm(p, 2.3) - 0.62) * 1.15);
        }

        // Sediment follows the uneven foot of the bank, fading into the path.
        const grit=fields.fbm(p,32);
        const apron=THREE.MathUtils.smoothstep(distances[k],0.016,0.059);
        const wash=(1-t)*apron*(0.1+0.48*grit);
        tintSurface(p, t+wash, n, col);
        col.multiplyScalar(1+(grit-0.5)*(0.28+0.32*apron));
        veins[k * 3] = Math.round(regionalOre.r * 255);
        veins[k * 3 + 1] = Math.round(regionalOre.g * 255);
        veins[k * 3 + 2] = Math.round(regionalOre.b * 255);
        const crease = Math.exp(-Math.pow((t - 0.22) / 0.25, 2));
        const ao = 1 - crease * 0.23 - (1 - Math.min(1, n * 1.35)) * 0.12 * t;
        col.multiplyScalar(ao);

        for (let ci = 0; ci < planet.craters.length; ci++) {
          const ct = planet.craters[ci], ca = p.angleTo(ct.dir);
          if (ca < ct.rad) {
            const cu = 1 - ca / ct.rad;
            col.lerp(craterRust, cu * 0.42 * (0.4 + t * 0.6));
          }
        }

        let lavaMask = 0;
        if (va < planet.VB + 0.03) {
          const u = Math.max(0, 1 - va / planet.VB);
          col.lerp(basalt, Math.min(landscape.sunlit ? t*0.54 : 1, u * 2.2));
          if (va < planet.VC * 1.25) {
            lavaMask = Math.max(0, Math.min(1, 1 - va / (planet.VC * 1.25)));
            col.lerp(lava.clone().lerp(lavaD, n), Math.min(1, lavaMask * 1.6));
          } else if (u > 0.45) {
            const ang = Math.atan2(p.dot(planet.volcV), p.dot(planet.volcU));
            const fis = Math.pow(Math.max(0, Math.sin(ang * 7 + fields.fbm(p, 5.5) * 2.6)), 8);
            if (fis > 0.42) {
              lavaMask = Math.max(lavaMask, (fis - 0.42) * 1.6 * ((u - 0.45) / 0.55));
              col.lerp(lava, Math.min(1, lavaMask));
            }
            if (u > 0.74) col.lerp(scorch, (u - 0.74) * 3.2);
          }
        }
        C.set([col.r, col.g, col.b], k * 3);
        MK.set([t, lavaMask, slope], k * 3);
      });
      g.setAttribute('color', new THREE.BufferAttribute(C, 3));
      g.setAttribute('aMask', new THREE.BufferAttribute(MK, 3));
      g.setAttribute('aOre', new THREE.BufferAttribute(veins, 3, true));
    }
    bake();
    const patches = ['position','normal','color','aMask'].map(key => ({
      key, closed:g.attributes[key].array.slice()
    }));
    planet.setBloom(true);
    bake(patches.find(p => p.key === "normal").closed);
    for (const patch of patches) {
      const attr = g.attributes[patch.key], values = attr.array;
      const indices = [], open = [], closed = [];
      for (let i=0; i<values.length; i++) {
        if (values[i] === patch.closed[i]) continue;
        indices.push(i);
        open.push(values[i]);
        closed.push(patch.closed[i]);
      }
      patch.indices = new Uint32Array(indices);
      patch.open = new Float32Array(open);
      patch.closed = new Float32Array(closed);
    }
    landscape.setBloom = active => {
      planet.setBloom(active);
      for (const patch of patches) {
        const attr = g.attributes[patch.key], values = active ? patch.open : patch.closed;
        for (let i=0; i<values.length; i++) attr.array[patch.indices[i]] = values[i];
        attr.needsUpdate = true;
      }
    };
    // Place permanent scenery with the widest corridor clearance.
    landscape.groundPoint=groundSampler(g,basics.FACES,M);
    const mesh = new THREE.Mesh(g, shaders.terrainMat);
    mesh.receiveShadow = true;
    return mesh;
  }

  // Shimmering cryo-mineral brine basin mesh
  const poolMesh = new THREE.Mesh(
    new THREE.CircleGeometry(basics.R * Math.sin(planet.PW * 0.96), 36).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: 0x1a9db8,
      emissive: 0x0a384c,
      emissiveIntensity: 0.65,
      roughness: 0.12,
      metalness: 0.45,
      normalMap: textures.pbr.dustNorm,
      normalScale: new THREE.Vector2(0.18, 0.18)
    })
  );
  graphics.scene.add(poolMesh);

  // Cryo-vapor mist sprites hovering over the brine basin
  const cryoMist = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.smokeTex, color: 0x8ef2ff, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending }));
    const ang = (i / 6) * Math.PI * 2, rad = 0.4 + (i % 3) * 0.45;
    sp.position.set(Math.cos(ang) * rad, 0.25 + (i % 2) * 0.16, Math.sin(ang) * rad);
    sp.scale.set(1.25, 0.72, 1);
    poolMesh.add(sp);
    cryoMist.push({ sp, ang, rad, ph: i * 1.1 });
  }

  // Fresnel atmospheric rim-glow halo
  const atmoMesh = new THREE.Mesh(
    new THREE.SphereGeometry(basics.R * 1.14, 48, 32),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(0x6d52c9) } },
      vertexShader: `varying vec3 vN, vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 uColor; varying vec3 vN, vV; void main(){ float f = pow(1.0 - max(0.0, dot(-vN, vV)), 3.2); gl_FragColor = vec4(uColor, f * 0.48); }`
    })
  );
  graphics.scene.add(atmoMesh);

  Object.assign(landscape, { world, cinder, ice, mesa, reef, jade, amethyst, regions, sampleRegion, updateRegionLabel, buildTerrain, poolMesh, cryoMist, atmoMesh });
}
