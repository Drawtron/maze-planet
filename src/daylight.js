import {acousticProbe} from './acoustics.js';
import * as THREE from 'three';

export function initDaylight({ planet, daylight, scoring, pursuit, basics, sound, graphics, shaders, landscape, minerals, gems, alien, eruption, session, beacon }) {
  // ---------- smooth day/night state ----------
  daylight.nightSet = null;
  daylight.nightMix = 0;
  const dark = () => { if (daylight.nightSet !== null) return daylight.nightSet; if(session.sunlit) return false; const h = new Date().getHours(); return h < 7 || h >= 19; };
  function syncTime() {
    const n = dark();
    basics.$('bTime').setAttribute('aria-pressed', n);
    basics.$('bTime').textContent = n ? 'Night' : 'Day';
  }
  basics.$('bTime').onclick = () => { sound.AudioEngine.init(); daylight.nightSet = !dark(); syncTime(); };
  syncTime(); daylight.nightMix = dark() ? 1 : 0;
  setInterval(syncTime, 60000);

  const probe=acousticProbe(planet,basics);
  let sampleIn=0, lastSeed, lastMode, lastCanyon=0;
  const groove={chain:0,power:false,danger:0};
  const rayDir = basics.V();
  daylight.wallClearance = 3.5;
  function corridorClearance(originNrm, aimFwd, maxDist) {
    // Ray-march along the planet tangent to find the nearest solid corridor wall
    const steps = 10;
    for (let i = 1; i <= steps; i++) {
      const dist = (i / steps) * maxDist;
      rayDir.copy(originNrm).addScaledVector(aimFwd, dist / basics.R).normalize();
      if (planet.pathDist(rayDir) > basics.W + 0.015) return dist;
    }
    return maxDist;
  }
  function updateLighting(dt, time, volcProx) {

    // Smooth Day/Night lighting & crystal light
    daylight.nightMix += ((dark() ? 1 : 0) - daylight.nightMix) * (1 - Math.exp(-dt * 3.5));
    document.body.style.setProperty('--sky1', daylight.nightMix > 0.5 ? '#010206' : '#03040b');
    document.body.style.setProperty('--sky2', daylight.nightMix > 0.5 ? '#090418' : '#160b2e');

    graphics.sun.position.copy(session.pos).addScaledVector(session.nrm, 14).addScaledVector(session.camUp, 6).add(basics.V().crossVectors(session.camUp, session.nrm).multiplyScalar(-5));
    graphics.sun.target.position.copy(session.pos);
    graphics.sun.intensity = THREE.MathUtils.lerp(session.hasStaff ? 2.5 : 1.45, 0.28, daylight.nightMix);
    graphics.rimLight.position.copy(graphics.sun.position).negate().addScaledVector(session.nrm, 6);
    graphics.rimLight.target.position.copy(session.pos);
    const vFlash = eruption.front?.flash || 0;
    graphics.rimLight.color.setHex(0x52dcff).lerp(basics.cl.setHex(0xff8a3d), vFlash * 0.85);
    graphics.rimLight.intensity = THREE.MathUtils.lerp(0.75, 1.05, daylight.nightMix) + vFlash * 0.9;
    // Hybrid exploration mist + passing volcanic weather front (single permanent FogExp2 — zero shader recompiles)
    const frontDensity = eruption.front?.density || 0;
    if (session.hasStaff && session.gameMode === 'exploration' && session.chase) {
      const clearMul = 1 - (beacon?.mistClear || 0) * 0.78;
      const targetDensity = ((basics.reduce ? 0.005 : 0.011) + frontDensity) * clearMul;
      graphics.scene.fog.color.setHex(daylight.nightMix > 0.5 ? 0x100c1e : (session.sunlit ? 0x6b5c4d : 0x261d3a))
        .lerp(basics.cl.setHex(0x4c2822), Math.min(1, frontDensity * 18 + vFlash * 0.4));
      graphics.scene.fog.density = targetDensity;
    } else if (session.hasStaff) {
      graphics.scene.fog.density = 0;
    }
    landscape.atmoMesh.material.uniforms.uColor.value.setHex(session.sunlit?0xffd458:0x7655cc).lerp(basics.cl.setHex(session.sunlit?0x6594bd:0x28b8e6), daylight.nightMix);
    graphics.hemi.intensity = THREE.MathUtils.lerp(1.35, session.hasStaff ? 0.42 : 1.22, daylight.nightMix);
    const gCue = sound.AudioEngine.glow();
    const cast=beacon.echo.energy;
    const staffGlow = Math.max(cast,gCue ? Math.max(0, Math.min(1, gCue.attack * (1 - gCue.phase))) : 0);
    const staffPitch = cast>0 ? (beacon.echo.home?1:0) : gCue ? THREE.MathUtils.clamp((gCue.degree - 5) / 5, 0, 1) : 0;
    const wallTight = 1 - lastCanyon * 0.34;
    const maxLamp = 4.6 + gems.geodesCollected * 0.45;
    const clearDist = session.hasStaff ? corridorClearance(session.nrm, session.fwd, maxLamp) : 0;
    daylight.wallClearance = clearDist;
    graphics.lamp.intensity = session.hasStaff ? (daylight.nightMix * (10 + gems.geodesCollected * 2.5) + staffGlow * 12) : 0;
    // A dark lamp still costs a full shadow pass; skip it without changing the light count (no shader recompile).
    graphics.lamp.shadow.autoUpdate = graphics.lamp.intensity > 0.01;
    graphics.lamp.angle = 0.40 + gems.geodesCollected * 0.04;
    graphics.lamp.distance = Math.min(clearDist + 0.55, maxLamp);
    graphics.lamp.color.setHex(0xd8f8ff).lerp(basics.cl.setHex(cast>0 && beacon.echo.home?0xffce68:0x62f5ff), staffGlow);
    graphics.lamp.target.position.copy(session.pos).addScaledVector(session.fwd, Math.max(0.8, Math.min(clearDist, 2.8)));
    if (graphics.staffBounce) {
      graphics.staffBounce.intensity = session.hasStaff
        ? (0.75 + daylight.nightMix * (2.2 + gems.geodesCollected * 0.5) + staffGlow * 5.8)
        : 0;
      // Keep bounce light strictly narrower than one corridor so it never bleeds through walls onto other paths
      graphics.staffBounce.distance = 1.85 * Math.max(0.72, wallTight);
      graphics.staffBounce.color.setHex(0x58fff0).lerp(basics.cl.setHex(0xffcf68), staffPitch * staffGlow);
    }
    session.trail?.setNight?.(daylight.nightMix);
    minerals.crystalMat.emissiveIntensity = THREE.MathUtils.lerp(0.35, 1.35, daylight.nightMix);
    if (session.hasStaff) minerals.noduleMat.emissiveIntensity = THREE.MathUtils.lerp(0.35, 1.25, daylight.nightMix);

    for (const cm of landscape.cryoMist) {
      const a = cm.ang + time * 0.16;
      cm.sp.position.set(Math.cos(a) * cm.rad, 0.24 + Math.sin(time * 1.1 + cm.ph) * 0.08, Math.sin(a) * cm.rad);
      cm.sp.material.opacity = (0.14 + 0.07 * Math.sin(time * 0.9 + cm.ph)) * (1 + daylight.nightMix * 0.35);
    }

    shaders.terrainUniforms.uTime.value = time;
    shaders.terrainUniforms.uSunDir.value.copy(graphics.sun.position).normalize();
    shaders.terrainUniforms.uEruptBoost.value = eruption.eruptBoost;
    shaders.terrainUniforms.uNightMix.value = daylight.nightMix;

    const playing=session.gameMode==='bloom';
    if(playing) {
      groove.chain=scoring.dustChain;
      groove.power=scoring.geodePowerTimer>0;
      groove.danger=0;
      if(!groove.power && scoring.invulnTimer<=0) {
        for(const enemy of pursuit.enemies) {
          if(enemy.state!=='active') continue;
          const distance=session.pos.distanceTo(enemy.pos);
          groove.danger=Math.max(groove.danger,1-THREE.MathUtils.smoothstep(distance,1.6,7));
        }
      }
    }
    sampleIn-=dt;
    if(session.hasStaff && (sampleIn<=0 || lastSeed!==session.seed || lastMode!==playing)){
      lastSeed=session.seed;lastMode=playing;sampleIn=0.10;
      const loc=probe(session.nrm,eruption.eruptBoost);
      lastCanyon=loc.canyon;
      sound.AudioEngine.terrain(loc);
    }
    sound.AudioEngine.updateAmbience(volcProx*volcProx+eruption.eruptBoost*0.4,time,playing?groove:null,!session.chase && !playing);

  }

  Object.assign(daylight, { dark, syncTime, updateLighting });
}
