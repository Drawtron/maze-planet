import * as THREE from 'three';

export function initCosmos({ cosmos, basics, fields, planet, graphics, session, daylight }) {
  // ---------- Space Diorama: Milky Way Sky Dome, Stars, Banded Rings + Asteroids, Moon, Satellite, Micrometeors ----------
  const sunrise={value:0}, dusk={value:0};
  const clouds = new THREE.Group();
  {
    const n = 2600, P = new Float32Array(n * 3), C = new Float32Array(n * 3), c = new THREE.Color();
    for (let k = 0; k < n; k++) {
      const d = planet.randDir().multiplyScalar(140 + Math.random() * 45);
      P.set([d.x, d.y, d.z], k * 3);
      c.set(['#ffffff', '#cfe0ff', '#ffe9c7', '#d9c8ff'][k % 4]).multiplyScalar(0.5 + Math.random() * 0.5);
      C.set([c.r, c.g, c.b], k * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    clouds.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.3, vertexColors: true, sizeAttenuation: true, depthWrite: false, fog: false })));

    const skyCanvas = document.createElement('canvas'); skyCanvas.width = 512; skyCanvas.height = 256;
    const sctx = skyCanvas.getContext('2d');
    const bgGrad = sctx.createLinearGradient(0, 0, 0, 256);
    bgGrad.addColorStop(0, '#04030c'); bgGrad.addColorStop(0.5, '#0c0820'); bgGrad.addColorStop(1, '#04030c');
    sctx.fillStyle = bgGrad; sctx.fillRect(0, 0, 512, 256);
    sctx.save(); sctx.translate(256, 128); sctx.rotate(-0.32);
    for (let i = 0; i < 48; i++) {
      const rx = (Math.random() - 0.5) * 620, ry = (Math.random() - 0.5) * 64, rad = 28 + Math.random() * 68;
      const gr = sctx.createRadialGradient(rx, ry, 2, rx, ry, rad);
      const isCyan = i % 5 === 0;
      gr.addColorStop(0, isCyan ? 'rgba(72,188,235,0.12)' : 'rgba(138,76,205,0.16)');
      gr.addColorStop(0.5, isCyan ? 'rgba(42,96,155,0.05)' : 'rgba(62,28,118,0.07)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      sctx.fillStyle = gr; sctx.beginPath(); sctx.arc(rx, ry, rad, 0, Math.PI * 2); sctx.fill();
    }
    for (let i = 0; i < 24; i++) {
      const rx = (Math.random() - 0.5) * 580, ry = (Math.random() - 0.5) * 18, rad = 14 + Math.random() * 28;
      const gr = sctx.createRadialGradient(rx, ry, 2, rx, ry, rad);
      gr.addColorStop(0, 'rgba(4,3,12,0.52)'); gr.addColorStop(1, 'rgba(4,3,12,0)');
      sctx.fillStyle = gr; sctx.beginPath(); sctx.arc(rx, ry, rad, 0, Math.PI * 2); sctx.fill();
    }
    sctx.restore();
    const skyTex = new THREE.CanvasTexture(skyCanvas); skyTex.colorSpace = THREE.SRGBColorSpace;
    const sky=new THREE.MeshBasicMaterial({map:skyTex,side:THREE.BackSide,depthWrite:false,fog:false});
    sky.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,{sunrise,dusk});
      sh.fragmentShader='uniform float sunrise, dusk;\n'+sh.fragmentShader.replace('#include <colorspace_fragment>',`#include <colorspace_fragment>
        if(sunrise>0.5){
          float y=smoothstep(0.0,1.0,vMapUv.y);
          vec3 noon=mix(vec3(1.,.904,.50),vec3(.995,.765,.095),y);
          vec3 evening=mix(vec3(.19,.31,.43),vec3(.045,.105,.19),y);
          float rim=1.0-smoothstep(0.03,0.45,abs(y-0.52));
          gl_FragColor.rgb+=mix(noon,evening,dusk)*(.035+.24*rim*rim);
        }`);
    };
    clouds.add(new THREE.Mesh(new THREE.SphereGeometry(165,36,20),sky));

    const rc = document.createElement('canvas'); rc.width = 256; rc.height = 16;
    const rctx = rc.getContext('2d');
    for (let x = 0; x < 256; x++) {
      const u = x / 255;
      const gap = (u > 0.60 && u < 0.68) ? 0.06 : 1.0;
      const band = (0.35 + 0.65 * Math.sin(u * 42) * Math.sin(u * 42)) * Math.sin(u * Math.PI) * gap;
      rctx.fillStyle = u > 0.7 ? `rgba(127,233,255,${(band * 0.24).toFixed(3)})` : `rgba(183,156,255,${(band * 0.22).toFixed(3)})`;
      rctx.fillRect(x, 0, 1, 16);
    }
    const ringTex = new THREE.CanvasTexture(rc); ringTex.colorSpace = THREE.SRGBColorSpace;
    const ringGeo = new THREE.RingGeometry(19, 28, 96);
    const uv = ringGeo.attributes.uv, rp = ringGeo.attributes.position;
    for (let i = 0; i < uv.count; i++) {
      const rad = Math.hypot(rp.getX(i), rp.getY(i));
      uv.setXY(i, (rad - 19) / 9, 0.5);
    }
    const ringGroup = new THREE.Group();
    ringGroup.rotation.set(1.15, 0.3, 0);
    ringGroup.add(new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false })));

    const AST_N = 140;
    const astMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.24, 0), new THREE.MeshStandardMaterial({ color: 0x8e7fa8, roughness: 0.85, flatShading: true, fog: false }), AST_N);
    for (let i = 0; i < AST_N; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 19.4 + Math.random() * 8.2;
      const z = (Math.random() - 0.5) * 0.7;
      basics.q.setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6));
      const sc = 0.45 + Math.random() * 1.15; basics.s3.set(sc, sc * 0.7, sc * 1.2);
      basics.m4.compose(basics.V(Math.cos(a) * r, Math.sin(a) * r, z), basics.q, basics.s3);
      astMesh.setMatrixAt(i, basics.m4);
    }
    astMesh.instanceMatrix.needsUpdate = true;
    ringGroup.add(astMesh);
    clouds.add(ringGroup);

    const moonGeo = new THREE.IcosahedronGeometry(2.3, 4);
    const mP = moonGeo.attributes.position;
    const mCraters = Array.from({ length: 8 }, () => ({ d: planet.randDir(), r: 0.35 + Math.random() * 0.3 }));
    for (let i = 0; i < mP.count; i++) {
      const p = basics.V(mP.getX(i), mP.getY(i), mP.getZ(i)), dir = p.clone().normalize();
      let off = (fields.fbm(dir, 3.5) - 0.5) * 0.14;
      for (const mc of mCraters) {
        const a = dir.angleTo(mc.d);
        if (a < mc.r) off -= (1 - (a / mc.r) ** 2) * 0.16;
      }
      p.copy(dir).multiplyScalar(2.3 + off);
      mP.setXYZ(i, p.x, p.y, p.z);
    }
    moonGeo.computeVertexNormals();
    const moon = new THREE.Mesh(moonGeo, new THREE.MeshStandardMaterial({ color: 0xd97d52, roughness: 0.94, flatShading: false, fog: false }));
    moon.position.set(-46, 26, -36);
    clouds.add(moon);

    // Distant crescent gas giant for deep-space scale
    const giant = new THREE.Mesh(
      new THREE.SphereGeometry(9.5, 24, 16),
      new THREE.MeshStandardMaterial({ color: 0x45699e, emissive: 0x0b1730, roughness: 0.88, metalness: 0.05, fog: false })
    );
    giant.position.set(-68, 38, -96);
    clouds.add(giant);
  }
  graphics.scene.add(clouds);

  const satOrbit = new THREE.Group(), sat = new THREE.Group();
  {
    const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, metalness: 0.6, fog: false, ...o });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 1), M(0xd9d4c7));
    const foil = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.25, 12).rotateX(Math.PI / 2).translate(0, 0, -0.6), M(0xc9a13b, { metalness: 0.9, roughness: 0.3 }));
    const panelG = new THREE.BoxGeometry(1.8, 0.04, 0.7), pm = M(0x2a3f9e, { emissive: 0x0a1440, roughness: 0.25 });
    const panels = [-1.35, 1.35].map(x => { const pn = new THREE.Mesh(panelG, pm); pn.position.x = x; return pn; });
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.4, 6).rotateZ(Math.PI / 2), M(0x999999));
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.35), M(0xf0f0f0, { side: THREE.DoubleSide }));
    dish.rotation.x = Math.PI / 2; dish.position.z = 0.75;
    const blink = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3b3b, fog: false }));
    blink.position.y = 0.42;
    sat.add(body, foil, ...panels, arm, dish, blink);
    sat.userData.blink = blink; sat.position.set(17.5, 0, 0);
    sat.traverse(o => { if (o.isMesh) o.castShadow = true; });
    satOrbit.add(sat); satOrbit.rotation.set(0.5, 0, 0.35);
  }
  graphics.scene.add(satOrbit);

  const meteor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.09, 5.5, 6).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x9ef4ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  graphics.scene.add(meteor);
  let meteorTimer = 5.0, meteorLife = 0;
  const meteorVel = basics.V();

  function updateSpace(dt, time) {
    sunrise.value=session.sunlit?1:0;
    dusk.value=daylight.nightMix;

    if (!basics.reduce) { clouds.rotation.y += dt * 0.004; satOrbit.rotation.y += dt * 0.12; sat.rotation.y += dt * 0.3; }
    sat.userData.blink.visible = Math.sin(time * 5) > 0;

    meteorTimer -= dt;
    if (meteorTimer <= 0 && !basics.reduce) {
      meteorTimer = 6 + Math.random() * 9; meteorLife = 1.1;
      const start = planet.randDir().multiplyScalar(85);
      meteor.position.copy(start);
      meteorVel.copy(planet.randDir().projectOnPlane(start).normalize()).multiplyScalar(75);
      meteor.lookAt(start.clone().add(meteorVel));
    }
    if (meteorLife > 0) {
      meteorLife -= dt;
      meteor.position.addScaledVector(meteorVel, dt);
      meteor.material.opacity = Math.sin((meteorLife / 1.1) * Math.PI) * 0.75;
    } else { meteor.material.opacity = 0; }
  }

  Object.assign(cosmos, { updateSpace });
}
