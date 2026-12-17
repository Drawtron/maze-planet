import * as THREE from 'three';

export function initAtmosphere({ atmosphere, basics, planet, graphics, landscape, pursuit, session, controls }) {
  // Local weather follows the curvature of the planet. Each mote keeps its
  // birthplace and wind so crossings between regions mingle naturally.
  const climates = new Map([
    // tint, rise, drift, flutter, width, length
    [landscape.cinder, [0xff8237, 0.89, 0.38, 0.38, 0.027, 0.070]], // embers
    [landscape.ice, [0xe1faff, -0.69, 0.54, 0.30, 0.042, 0.045]], // snow
    [landscape.mesa, [0xffbc66, 0.05, 2.25, 0.09, 0.017, 0.129]], // sand
    [landscape.reef, [0xffebcb, -0.24, 0.82, 0.50, 0.033, 0.049]], // shell flakes
    [landscape.jade, [0x86ffbc, 0.34, 0.24, 0.60, 0.037, 0.042]], // spores
    [landscape.amethyst, [0xe8aaff, -1.24, 0.21, 0.08, 0.022, 0.109]] // crystal rain
  ]);
  const motes = Array.from({ length: basics.isMobile ? 84 : 192 }, () => ({
    base: basics.V(), wind: basics.V(), age: Infinity, life: 0
  }));
  const weather = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.78, depthWrite: false,
      toneMapped: false }), motes.length);
  weather.frustumCulled = false;
  weather.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  weather.visible = !basics.reduce;
  graphics.scene.add(weather);
  const mote = new THREE.Object3D(), tint = new THREE.Color(), vertical = basics.V(0, 1, 0);
  const breeze = basics.V(), across = basics.V(), flow = basics.V();
  const sight = basics.V(), offset = basics.V();
  // Keep the whole segment between the lens and each character clear.
  function sightClearance(point, target) {
    sight.subVectors(target, graphics.camera.position);
    offset.subVectors(point, graphics.camera.position);
    const t = THREE.MathUtils.clamp(offset.dot(sight) / Math.max(0.001, sight.lengthSq()), 0, 1);
    return THREE.MathUtils.smoothstep(offset.addScaledVector(sight, -t).lengthSq(), 0.36, 1.44);
  }
  atmosphere.climateTime = 0;
  let skyRand = Math.random, weatherRand = Math.random;

  function updateWeather(dt) {
    if (basics.reduce || !landscape.lastRegion) return;
    atmosphere.climateTime += dt;
    const gust = 0.78 + 0.32 * Math.sin(atmosphere.climateTime * 0.69) + 0.17 * Math.sin(atmosphere.climateTime * 1.73);
    breeze.crossVectors(session.nrm, Math.abs(session.nrm.y) > 0.92 ? planet.volcU : vertical);
    if (breeze.lengthSq() < 0.01) breeze.crossVectors(session.nrm, basics.V(1, 0, 0));
    breeze.normalize();
    across.crossVectors(session.nrm, breeze);
    weather.count = 0;
    for (const m of motes) {
      m.age += dt;
      if (m.age >= m.life || m.base.dot(session.nrm) < 0.64) {
        const first = m.life === 0;
        const angle = weatherRand() * 2 * Math.PI, radius = 7.5 * Math.sqrt(weatherRand());
        m.base.copy(session.nrm).multiplyScalar(basics.R).addScaledVector(breeze, radius * Math.cos(angle))
          .addScaledVector(across, radius * Math.sin(angle)).normalize();
        m.wind.copy(breeze).projectOnPlane(m.base).normalize();
        m.zone = landscape.sampleRegion(m.base);
        m.style = climates.get(m.zone);
        m.life = (1.8 + weatherRand() * 1.55) / Math.max(1, Math.abs(m.style[1]));
        m.age = first ? weatherRand() * m.life : 0;
        m.phase = weatherRand() * Math.PI * 2;
        m.height = m.zone === landscape.mesa ? 0.25 + weatherRand() * 1.05 : 0.18 + weatherRand() * 0.55;
      }
      const [color, rise, drift, flutter, width, length] = m.style;
      const progress = m.age / m.life, wave = Math.sin(m.phase + m.age * 3);
      const altitude = m.height + rise * (rise < 0 ? m.age - m.life : m.age);
      mote.position.copy(m.base).multiplyScalar(basics.R)
        .addScaledVector(m.wind, (m.age - m.life * 0.5) * drift + flutter * wave)
        .setLength(basics.R + altitude);
      // Fade around the player and the lens, especially in chase view.
      let clear = sightClearance(mote.position, session.pos)
        * THREE.MathUtils.smoothstep(mote.position.distanceToSquared(session.pos), 1, 5)
        * THREE.MathUtils.smoothstep(mote.position.distanceToSquared(graphics.camera.position), 2, 15);
      if (session.gameMode === 'bloom' && clear > 0) {
        for (const enemy of pursuit.enemies) {
          if (enemy.state === 'active') clear = Math.min(clear, sightClearance(mote.position, enemy.pos));
        }
      }
      const size = clear * Math.sin(Math.PI * progress) * (0.8 + 0.2 * wave) * gust;
      if (size < 0.045) continue;
      flow.copy(m.base).multiplyScalar(rise).addScaledVector(m.wind, drift).normalize();
      mote.quaternion.setFromUnitVectors(vertical, flow);
      mote.scale.set(width * size, length * size, width * size);
      mote.updateMatrix();
      weather.setMatrixAt(weather.count, mote.matrix);
      weather.setColorAt(weather.count++, tint.setHex(color));
    }
    weather.instanceMatrix.needsUpdate = true;
    if (weather.instanceColor) weather.instanceColor.needsUpdate = true;
  }

  // A translucent upper-sky layer keeps rare events visible in top-down view.
  // Coordinates use viewport height so the comet stays round on portrait screens.
  const skyEvent = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    uniforms: { phase: { value: 0 }, aspect: { value: 1 }, aurora: { value: false }, strength: { value: 1 } },
    vertexShader: `
      varying vec2 st;
      void main(){
        st = uv;
        gl_Position = vec4(position.x, 0.72 + position.y * 0.28, 0., 1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      uniform float phase, aspect, strength;
      uniform bool aurora;
      void main(){
        float x = st.x * aspect, y = st.y * 0.28;
        vec3 light = vec3(0.);
        if (aurora) {
          for (int i = 0; i < 2; i++) {
            float k = float(i), u = x*6. + phase*5. + k*2.;
            float edge = 0.09 + k*0.05 + 0.037*sin(u) + 0.016*sin(2.7*u+phase*4.);
            float h = y-edge;
            float rays = 0.75 + 0.15*sin(19.*u) + 0.1*sin(43.*u);
            light += mix(vec3(0.08,0.93,0.72), vec3(0.54,0.23,1.), k)
              * rays * smoothstep(-0.016,0.006,h) * exp(-max(h,0.)*17.) * 0.52;
          }
        } else {
          float dx = mix(-0.12,aspect+0.6,phase)-x;
          float dy = y - (0.09 + 0.12*st.x - 0.06*st.x*st.x);
          float d = length(vec2(dx,dy));
          float tail = max(dx,0.);
          float flare = smoothstep(-0.006,0.008,dx)*exp(-tail*6.);
          light = vec3(0.26,0.68,1.) * flare * exp(-abs(dy)/(0.004+tail*0.07));
          light += vec3(1.,0.6,0.23)*flare*exp(-abs(dy+tail*0.075)/(0.002+tail*0.025));
          light += vec3(0.62,0.88,1.)*(exp(-d*58.) + 1.4*exp(-d*210.));
        }
        gl_FragColor = vec4(light, strength*sin(phase*3.14159265)*smoothstep(0.,0.04,y));
      }`
  }));
  skyEvent.frustumCulled = skyEvent.visible = false;
  skyEvent.renderOrder = 100;
  graphics.scene.add(skyEvent);
  atmosphere.skyDelay = 0;
  atmosphere.skyAge = 0;
  atmosphere.nextAurora = false;
  function updateSkyEvent(dt) {
    if (basics.reduce) return;
    const u = skyEvent.material.uniforms;
    if (!skyEvent.visible) {
      atmosphere.skyDelay -= dt;
      if (atmosphere.skyDelay > 0) return;
      u.aurora.value = atmosphere.nextAurora;
      atmosphere.nextAurora = !atmosphere.nextAurora;
      atmosphere.skyAge = 0;
      skyEvent.visible = true;
    }
    atmosphere.skyAge += dt;
    u.aspect.value = graphics.camera.aspect;
    u.strength.value = session.chase || controls.arcade ? 0.48 : 1;
    u.phase.value = Math.min(1, atmosphere.skyAge / (u.aurora.value ? 12 : 5));
    if (u.phase.value >= 1) {
      skyEvent.visible = false;
      atmosphere.skyDelay = 45 + skyRand() * 35;
    }
  }

  function reset(night, random, weatherRandom = random) {
    skyRand = random || Math.random;
    weatherRand = weatherRandom || skyRand;
    for (const m of motes) m.life = 0;
    weather.count = 0;
    atmosphere.climateTime = atmosphere.skyAge = 0;
    skyEvent.visible = false;
    atmosphere.nextAurora = night;
    atmosphere.skyDelay = 20 + skyRand() * 15;
  }

  Object.assign(atmosphere, { reset, weather, updateWeather, skyEvent, updateSkyEvent });
}
