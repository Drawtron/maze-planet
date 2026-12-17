import * as THREE from 'three';

export function initEruption({ eruption, basics, sound, planet, graphics, textures, session, scoring }) {
  // ---------- Volcano Smoke + Periodic Ballistic Lava-Bomb Eruptions ----------
  const volcano = new THREE.Group();
  {
    const glow = new THREE.PointLight(0xff6a1a, 30, 12, 1.5); glow.position.y = 0.85;
    const smoke = [];
    for (let k = 0; k < 12; k++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.smokeTex, color: 0x8a7e98, transparent: true, opacity: 0.45, depthWrite: false }));
      sp.userData = { o: k / 12, ph: k * 1.7 };
      smoke.push(sp); volcano.add(sp);
    }
    volcano.add(glow); volcano.userData = { smoke, glow };
  }
  graphics.scene.add(volcano);

  const BOMB_N = 12;
  const bombs = [];
  const bombGeo = new THREE.IcosahedronGeometry(0.11, 0);
  const bombMat = new THREE.MeshBasicMaterial({ color: 0xff8b24 });
  for (let i = 0; i < BOMB_N; i++) {
    const mesh = new THREE.Mesh(bombGeo, bombMat);
    mesh.visible = false; graphics.scene.add(mesh);
    const trail = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.emberTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    trail.scale.set(0.55, 0.55, 1); graphics.scene.add(trail);
    bombs.push({ mesh, trail, life: 0, max: 1, vel: basics.V() });
  }
  let rand = Math.random;
  const front = {
    active: false, age: 0, arcDist: 0,
    flashAt: 0, rumbleAt: 0, frontAt: 0,
    rumbleDone: false, staffDone: false,
    density: 0, flash: 0, log: []
  };

  function clearFront() {
    front.active = false;
    front.age = 0;
    front.density = 0;
    front.flash = 0;
    front.rumbleDone = front.staffDone = false;
  }

  function reset(random) {
    rand = random || Math.random;
    eruption.eruptionCountdown = 14 + rand() * 8;
    eruption.eruptBoost = 0;
    clearFront();
    front.log = [];
    for (const b of bombs) {
      b.life = 0;
      b.mesh.visible = false;
      b.trail.material.opacity = 0;
    }
  }

  function triggerEruption() {
    eruption.eruptBoost = 1.0;
    const arcDist = session.nrm.angleTo(planet.volcDir);
    front.active = true;
    front.age = 0;
    front.arcDist = arcDist;
    front.flashAt = 0;
    front.rumbleAt = arcDist * 1.35;
    front.frontAt = arcDist * 2.4;
    front.rumbleDone = false;
    front.staffDone = false;
    front.flash = 1.0;
    front.density = 0;
    front.log = [['flash', 0]];
    const origin = planet.volcDir.clone().multiplyScalar(basics.R + planet.volcH(planet.volcDir) + 0.35);
    const count = 8 + Math.floor(rand() * 5);
    for (let i = 0; i < count; i++) {
      const b = bombs[i];
      b.life = b.max = 1.7 + rand() * 1.0;
      b.mesh.visible = true;
      b.mesh.position.copy(origin);
      b.trail.position.copy(origin);
      const tang = planet.randDir(rand).projectOnPlane(planet.volcDir).normalize();
      b.vel.copy(planet.volcDir).multiplyScalar(3.6 + rand() * 2.4).addScaledVector(tang, 1.4 + rand() * 2.2);
    }
  }

  function updateEruption(dt, time) {
    // Periodic volcanic eruption cycle & ballistic lava bombs
    eruption.eruptionCountdown -= dt;
    if (eruption.eruptionCountdown <= 0) {
      eruption.eruptionCountdown = 19 + rand() * 8;
      triggerEruption();
    }
    eruption.eruptBoost *= Math.exp(-dt * 0.9);
    if (front.active) {
      front.age += dt;
      front.flash = Math.max(0, front.flash - dt * 1.35);
      if (!front.rumbleDone && front.age >= front.rumbleAt) {
        front.rumbleDone = true;
        front.log.push(['rumble', Number(front.age.toFixed(3))]);
        sound.AudioEngine.playEruptionRumble();
        if (!basics.reduce && session.gameMode === 'exploration') {
          scoring.hitShake = Math.max(scoring.hitShake, 0.20 * Math.max(0.25, 1 - front.arcDist / Math.PI));
        }
      }
      const fAge = front.age - front.frontAt;
      if (fAge >= 0) {
        if (!front.staffDone) {
          front.staffDone = true;
          front.log.push(['front', Number(front.age.toFixed(3))]);
          if (session.gameMode === 'exploration') sound.AudioEngine.playFrontResponse();
        }
        const dur = 6.2;
        if (fAge < dur) {
          // Smooth swell and recovery so visibility clears after the front passes
          const u = fAge / dur;
          front.density = Math.sin(u * Math.PI) * (basics.reduce ? 0.024 : 0.044);
        } else {
          front.density = 0;
          front.active = false;
          front.log.push(['clear', Number(front.age.toFixed(3))]);
        }
      }
    }
    volcano.userData.glow.intensity = 28 + Math.sin(time * 7.3) * 5 + eruption.eruptBoost * 45;
    volcano.userData.smoke.forEach(b => {
      const u = (time * 0.11 + b.userData.o) % 1;
      b.position.set(Math.sin(u * 7 + b.userData.ph) * 0.55 * u + u * 0.35, u * 5.2, Math.cos(u * 6 + b.userData.ph) * 0.45 * u);
      const sc = 0.45 + Math.pow(u, 0.75) * 2.2; b.scale.set(sc, sc * 0.85, 1);
      b.material.opacity = 0.42 * Math.sin(u * Math.PI);
    });
    for (const b of bombs) {
      if (b.life > 0) {
        b.life -= dt;
        const gravDir = b.mesh.position.clone().normalize();
        b.vel.addScaledVector(gravDir, -4.8 * dt);
        b.mesh.position.addScaledVector(b.vel, dt);
        b.mesh.rotation.x += dt * 4; b.mesh.rotation.y += dt * 3;
        b.trail.position.copy(b.mesh.position).addScaledVector(b.vel, -0.05);
        const u = Math.max(0, b.life / b.max);
        b.trail.material.opacity = u * 0.85;
        if (b.mesh.position.length() < basics.R + 0.1 || b.life <= 0) {
          b.life = 0; b.mesh.visible = false; b.trail.material.opacity = 0;
        }
      }
    }

  }

  Object.assign(eruption, { volcano, front, clearFront, reset, updateEruption });
}
