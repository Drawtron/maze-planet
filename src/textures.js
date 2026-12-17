import * as THREE from 'three';

export function initTextures({ textures, fields }) {
  // ---------- procedural seamless 256x256 PBR maps (terrain + alien organic skin) ----------
  function makeProceduralMaps() {
    const S = 256;
    const h2 = (x, y, p, seed) => {
      const xi = ((x % p) + p) % p, yi = ((y % p) + p) % p;
      const v = Math.sin(xi * 127.1 + yi * 311.7 + seed * 74.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const pnoise = (u, v, p, seed) => {
      const x = u * p, y = v * p, xi = Math.floor(x), yi = Math.floor(y);
      const xf = fields.sm(x - xi), yf = fields.sm(y - yi);
      const a = h2(xi, yi, p, seed), b = h2(xi + 1, yi, p, seed);
      const c = h2(xi, yi + 1, p, seed), d = h2(xi + 1, yi + 1, p, seed);
      return (a + (b - a) * xf) + ((c + (d - c) * xf) - (a + (b - a) * xf)) * yf;
    };
    const buildNormal = (hf, strength) => {
      const c = document.createElement('canvas'); c.width = c.height = S;
      const ctx = c.getContext('2d'), img = ctx.createImageData(S, S), D = img.data;
      const at = (x, y) => hf[((y + S) % S) * S + ((x + S) % S)];
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
        const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
        const inv = 1 / Math.hypot(dx, dy, 1);
        const o = (y * S + x) * 4;
        D[o] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
        D[o + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
        D[o + 2] = Math.round((inv * 0.5 + 0.5) * 255);
        D[o + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 4;
      return tex;
    };

    const dustH = new Float32Array(S * S), rockH = new Float32Array(S * S), skinH = new Float32Array(S * S);
    const rc = document.createElement('canvas'); rc.width = rc.height = S;
    const rctx = rc.getContext('2d'), rimg = rctx.createImageData(S, S), RD = rimg.data;

    // Alien organic mottled amphibian dermis diffuse map
    const sc = document.createElement('canvas'); sc.width = sc.height = S;
    const sctx = sc.getContext('2d'), simg = sctx.createImageData(S, S), SD = simg.data;

    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S, i = y * S + x, o = i * 4;

      // Terrain dust & rock
      const d1 = pnoise(u, v, 12, 1) * 0.45 + pnoise(u, v, 28, 2) * 0.35 + pnoise(u, v, 64, 3) * 0.2;
      const ripple = Math.sin((u * 4 + pnoise(u, v, 6, 4) * 0.4) * Math.PI * 2) * 0.12;
      dustH[i] = d1 + ripple;

      const r1 = 1 - Math.abs(2 * pnoise(u, v, 8, 5) - 1);
      const r2 = 1 - Math.abs(2 * pnoise(u, v, 18, 6) - 1);
      const strata = Math.sin((v * 6 + pnoise(u, v, 8, 7) * 0.55) * Math.PI * 2) * 0.22;
      rockH[i] = r1 * 0.48 + r2 * 0.3 + pnoise(u, v, 40, 8) * 0.22 + strata;

      const rough = Math.max(0, Math.min(1, 0.5 + (rockH[i] - 0.5) * 0.85 + (d1 - 0.5) * 0.35));
      const grain = Math.max(0, Math.min(1, 0.5 + (d1 - 0.5) * 0.9));
      RD[o] = Math.round(rough * 255);
      RD[o + 1] = Math.round(grain * 255);
      RD[o + 2] = Math.round(r1 * 255);
      RD[o + 3] = 255;

      // Organic alien dermis: mottled cerulean/cobalt/teal + dorsal speckles + lavender-blue pores
      const mottle = pnoise(u, v, 6, 11) * 0.55 + pnoise(u, v, 14, 12) * 0.45;
      const pores = pnoise(u, v, 48, 13);
      const speck = pnoise(u, v, 22, 14);
      const isSpot = speck > 0.72 ? (speck - 0.72) / 0.28 : 0;
      const isLight = mottle < 0.36 ? (0.36 - mottle) / 0.36 : 0;

      // Base cerulean-teal
      let sr = 58 + mottle * 34 + isLight * 52 - isSpot * 32;
      let sg = 136 + mottle * 38 + isLight * 36 - isSpot * 58;
      let sb = 212 + mottle * 26 + isLight * 24 - isSpot * 42;
      // Subtle pebbled pore darkening
      const pShade = 0.92 + pores * 0.14;
      SD[o] = Math.max(0, Math.min(255, Math.round(sr * pShade)));
      SD[o + 1] = Math.max(0, Math.min(255, Math.round(sg * pShade)));
      SD[o + 2] = Math.max(0, Math.min(255, Math.round(sb * pShade)));
      SD[o + 3] = 255;

      skinH[i] = pores * 0.55 + mottle * 0.3 + isSpot * 0.25;
    }
    rctx.putImageData(rimg, 0, 0);
    sctx.putImageData(simg, 0, 0);

    const detailRough = new THREE.CanvasTexture(rc);
    detailRough.wrapS = detailRough.wrapT = THREE.RepeatWrapping; detailRough.anisotropy = 4;

    const skinDiff = new THREE.CanvasTexture(sc);
    skinDiff.wrapS = skinDiff.wrapT = THREE.RepeatWrapping; skinDiff.colorSpace = THREE.SRGBColorSpace; skinDiff.anisotropy = 4;

    return {
      dustNorm: buildNormal(dustH, 2.4),
      rockNorm: buildNormal(rockH, 3.8),
      detailRough,
      skinDiff,
      skinNorm: buildNormal(skinH, 1.9)
    };
  }
  const pbr = makeProceduralMaps();

  function makeSoftPuffTex(r, g, b) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const gr = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, `rgba(${r},${g},${b},1)`);
    gr.addColorStop(0.45, `rgba(${r},${g},${b},0.55)`);
    gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  const dustTex = makeSoftPuffTex(218, 198, 245);
  const smokeTex = makeSoftPuffTex(145, 134, 162);
  const emberTex = makeSoftPuffTex(255, 148, 52);
  const sparkCyanTex = makeSoftPuffTex(120, 248, 255);
  const sparkMagTex = makeSoftPuffTex(255, 105, 225);

  Object.assign(textures, { pbr, dustTex, smokeTex, emberTex, sparkCyanTex, sparkMagTex });
}
