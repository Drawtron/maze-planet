import * as THREE from 'three';

export function initGraphics({ graphics, basics }) {
  // ---------- renderer & lights ----------
  try {
    graphics.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (e) {
    throw new Error('WebGL 2 is unavailable. Open the game in a full browser with graphics acceleration enabled. If you’re in a file preview, download the HTML first.', { cause: e });
  }
  // Cap the drawing buffer, not only the ratio: a 4K desktop at 150% scaling is 8.3 MP per frame.
  const maxPixels = basics.isMobile ? 1.6e6 : 3.7e6;
  graphics.fitPixelRatio = () => graphics.renderer.setPixelRatio(
    Math.min(devicePixelRatio, 2, Math.max(0.5, Math.sqrt(maxPixels / (innerWidth * innerHeight)))));
  graphics.fitPixelRatio();
  graphics.renderer.setSize(innerWidth, innerHeight);
  graphics.renderer.shadowMap.enabled = true;
  graphics.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  graphics.renderer.outputColorSpace = THREE.SRGBColorSpace;
  graphics.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  document.body.prepend(graphics.renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x1b152c, 0);
  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 360);

  const hemi = new THREE.HemisphereLight(0xc9b8ff, 0x22103a, 1.45);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xf2f0ff, 2.55);
  sun.castShadow = true;
  sun.shadow.mapSize.set(basics.isMobile ? 1024 : 2048, basics.isMobile ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 65 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  const rimLight = new THREE.DirectionalLight(0x52dcff, 0.82);
  scene.add(rimLight, rimLight.target);

  // Lightweight procedural PMREM space-nebula environment map
  {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const ctx = c.getContext('2d'), grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#504082'); grad.addColorStop(0.5, '#1e133b'); grad.addColorStop(1, '#090514');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 256, 128);
    const envTex = new THREE.CanvasTexture(c);
    envTex.mapping = THREE.EquirectangularReflectionMapping;
    envTex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(graphics.renderer);
    scene.environment = pmrem.fromEquirectangular(envTex).texture;
    scene.environmentIntensity = 0.48;
    envTex.dispose(); pmrem.dispose();
  }

  const lamp = new THREE.SpotLight(0xa0fff4, 0, 5.5, 0.44, 0.72, 2);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(512, 512);
  lamp.shadow.camera.near = 0.2;
  lamp.shadow.camera.far = 7.0;
  lamp.shadow.bias = -0.001;
  lamp.shadow.normalBias = 0.03;
  const staffBounce = new THREE.PointLight(0x58fff0, 0, 1.85, 2);
  scene.add(lamp, lamp.target, staffBounce);

  Object.assign(graphics, { scene, camera, hemi, sun, rimLight, lamp, staffBounce });
}
