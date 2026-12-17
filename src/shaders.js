import * as THREE from 'three';

export function initShaders({ shaders, basics, textures }) {
  // ---------- mobile-safe triplanar PBR terrain material ----------
  const ringNormal = basics.V(0, 0, 1).applyEuler(new THREE.Euler(1.15, 0.3, 0)).normalize();
  const terrainUniforms = {
    uDustNorm: { value: textures.pbr.dustNorm },
    uRockNorm: { value: textures.pbr.rockNorm },
    uDetailRough: { value: textures.pbr.detailRough },
    uTime: { value: 0 },
    uSunDir: { value: basics.V(0, 1, 0) },
    uRingNorm: { value: ringNormal.clone() },
    uPoolDir: { value: basics.V(0, -1, 0) },
    uVolcDir: { value: basics.V(0, 1, 0) },
    uEruptBoost: { value: 0 },
    uNightMix: { value: 0 }
  };

  function makeTerrainMaterial() {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.04, flatShading: false });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, terrainUniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec3 aMask;
          attribute vec3 aOre;
          varying vec3 vOre;
          varying vec3 vObjPos;
          varying vec3 vObjNormal;
          varying vec3 vMask;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vObjPos = position;
          vObjNormal = normalize(normal);
          vOre = aOre;
          vMask = aMask;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform sampler2D uDustNorm;
          uniform sampler2D uRockNorm;
          uniform sampler2D uDetailRough;
          uniform float uTime;
          uniform vec3 uSunDir;
          uniform vec3 uRingNorm;
          uniform vec3 uPoolDir;
          uniform vec3 uVolcDir;
          uniform float uEruptBoost;
          uniform float uNightMix;
          varying vec3 vObjPos;
          varying vec3 vObjNormal;
          varying vec3 vMask;
          varying vec3 vOre;
          vec3 triWeights(vec3 n) {
            vec3 a = abs(n);
            vec3 w = a * a;
            w = w * w;
            return w / (w.x + w.y + w.z + 0.0001);
          }
          vec4 triSample(sampler2D tex, vec3 p, vec3 n, float sc) {
            vec3 w = triWeights(n);
            return texture2D(tex, p.yz * sc) * w.x + texture2D(tex, p.xz * sc) * w.y + texture2D(tex, p.xy * sc) * w.z;
          }
          vec3 triNormalOffset(sampler2D tex, vec3 p, vec3 n, float sc, float str) {
            vec3 w = triWeights(n);
            vec2 tX = (texture2D(tex, p.yz * sc).xy * 2.0 - 1.0) * str;
            vec2 tY = (texture2D(tex, p.xz * sc).xy * 2.0 - 1.0) * str;
            vec2 tZ = (texture2D(tex, p.xy * sc).xy * 2.0 - 1.0) * str;
            return vec3(0.0, tX.y, tX.x) * w.x + vec3(tY.x, 0.0, tY.y) * w.y + vec3(tZ.x, tZ.y, 0.0) * w.z;
          }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 onrm = normalize(vObjNormal);
          float rockMix = clamp(max(vMask.x, vMask.z * 1.35), 0.0, 1.0);
          vec4 det = triSample(uDetailRough, vObjPos, onrm, mix(1.35, 0.62, rockMix));
          diffuseColor.rgb *= mix(0.84, 1.14, det.g);
          diffuseColor.rgb *= mix(1.0, 0.87 + 0.25 * det.b, rockMix);
          float rLen = length(vObjPos);
          // Tilted beds and discontinuous ore seams, confined to cliff faces.
          float exposure = smoothstep(0.09, 0.42, vMask.z) * smoothstep(0.10, 0.5, vMask.x);
          float bedding = rLen * 4.7 + dot(vObjPos, vec3(0.18, -0.34, 0.23)) + det.b * 0.37;
          float band = fract(bedding);
          float beddingAA = clamp(fwidth(bedding), 0.012, 0.45);
          float seamWidth = abs(band - 0.5);
          float oreMask = (1.0 - smoothstep(0.025, 0.06 + beddingAA, seamWidth))
                        * smoothstep(0.44, 0.73, det.g) * exposure * (1.0 - 2.0 * beddingAA);
          diffuseColor.rgb *= 1.0 + exposure * 0.19 * sin(bedding * 6.283185);
          diffuseColor.rgb = mix(diffuseColor.rgb, vOre, oreMask * 0.72);
          vec3 pDir = vObjPos / max(rLen, 0.001);
          float poolProx = smoothstep(0.92, 0.985, dot(pDir, uPoolDir));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.86, 0.96), poolProx * 0.34);
          float denom = dot(uSunDir, uRingNorm);
          if (abs(denom) > 0.04) {
            float tHit = -dot(vObjPos, uRingNorm) / denom;
            if (tHit > 0.0) {
              vec3 hitPt = vObjPos + uSunDir * tHit;
              float hr = length(hitPt);
              float inBand = smoothstep(18.6, 19.3, hr) * (1.0 - smoothstep(27.5, 28.2, hr));
              float cassini = 1.0 - smoothstep(24.2, 24.6, hr) * (1.0 - smoothstep(25.3, 25.7, hr));
              diffuseColor.rgb *= 1.0 - inBand * cassini * 0.26;
            }
          }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          vec3 rnrm = normalize(vObjNormal);
          float rDet = triSample(uDetailRough, vObjPos, rnrm, mix(1.2, 0.6, vMask.x)).r;
          float mica = smoothstep(0.76, 0.92, triSample(uDetailRough, vObjPos, rnrm, 2.4).g) * clamp(vMask.z * 1.8, 0.0, 1.0);
          vec3 rDir = vObjPos / max(length(vObjPos), 0.001);
          float frostRim = smoothstep(0.92, 0.985, dot(rDir, uPoolDir));
          roughnessFactor = clamp(mix(0.82, 0.94, vMask.x) + (rDet - 0.5) * 0.30 - vMask.y * 0.35 - mica * 0.45 - frostRim * 0.28 - oreMask * 0.48, 0.24, 0.99);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          vec3 baseN = normalize(vObjNormal);
          float rWeight = clamp(max(vMask.x, vMask.z * 1.25), 0.0, 1.0);
          vec3 offDust = triNormalOffset(uDustNorm, vObjPos, baseN, 1.35, 0.42);
          vec3 offRock = triNormalOffset(uRockNorm, vObjPos, baseN, 0.58, 0.68);
          vec3 pertObjN = normalize(baseN + mix(offDust, offRock, rWeight));
          normal = normalize((viewMatrix * vec4(pertObjN, 0.0)).xyz);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += vOre * oreMask * (0.09 + 0.46 * uNightMix);
          vec3 eNrm = normalize(vObjNormal);
          vec3 eDir = vObjPos / max(length(vObjPos), 0.001);
          if (vMask.y > 0.01) {
            float pulse = 0.82 + 0.18 * sin(uTime * 2.6 + vObjPos.x * 2.4 + vObjPos.z * 2.4) + uEruptBoost * 0.85;
            float crust = triSample(uDetailRough, vObjPos + vec3(0.0, uTime * 0.03, 0.0), eNrm, 1.15).r;
            float vein = smoothstep(0.26, 0.72, crust);
            totalEmissiveRadiance += mix(vec3(0.78, 0.12, 0.02), vec3(2.0, 0.65, 0.08), vein) * vMask.y * pulse * 1.4;
          }
          float volcZone = smoothstep(0.86, 0.96, dot(eDir, uVolcDir));
          if (volcZone > 0.01) {
            float fNoise = triSample(uDetailRough, vObjPos, eNrm, 1.85).b;
            float fissure = smoothstep(0.74, 0.91, fNoise) * volcZone * (1.0 - smoothstep(0.05, 0.3, vMask.y));
            float fPulse = 0.65 + 0.35 * sin(uTime * 2.1 + vObjPos.y * 3.0) + uEruptBoost * 0.9;
            totalEmissiveRadiance += vec3(0.95, 0.24, 0.04) * fissure * fPulse * 0.65;
          }
          if (uNightMix > 0.01) {
            float ion = smoothstep(0.68, 0.90, triSample(uDetailRough, vObjPos + vec3(uTime * 0.012, 0.0, 0.0), eNrm, 1.45).g);
            float ridgeGlow = clamp(vMask.z * 1.6, 0.0, 1.0) * ion * uNightMix;
            totalEmissiveRadiance += vec3(0.08, 0.24, 0.36) * ridgeGlow * 0.42;
          }`);
    };
    return m;
  }
  const terrainMat = makeTerrainMaterial();
  // Screen-door fade keeps the solid planet depth-tested outside the sightline.
  const riderView = { value: basics.V() };
  const fadeObstacles = { value: false };
  function enableSightline(material) {
    const compile = material.onBeforeCompile;
    const cacheKey = material.customProgramCacheKey();
    material.customProgramCacheKey = () => cacheKey + '-sightline';
    material.onBeforeCompile = (shader, renderer) => {
      compile.call(material, shader, renderer);
      Object.assign(shader.uniforms, { riderView, fadeObstacles });
      shader.fragmentShader = `
        uniform vec3 riderView;
        uniform bool fadeObstacles;
      ` + shader.fragmentShader.replace('#include <clipping_planes_fragment>', `
        #include <clipping_planes_fragment>
        if (fadeObstacles && riderView.z > 0.25 && vViewPosition.z > 0.05 && vViewPosition.z < riderView.z) {
          float depth = max(0.05, vViewPosition.z / max(0.25, riderView.z));
          float radius = length(vViewPosition.xy / depth - riderView.xy);
          float fade = (1.0 - smoothstep(0.55, 1.25, radius))
                     * smoothstep(0.08, 0.55, riderView.z - vViewPosition.z);
          float noise = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))));
          if (noise < 0.9 * fade) discard;
        }
      `);
    };
  }
  // Never discard pixels from the hollow FrontSide planet mesh (causes black wedges);
  // keep sightline stipple-fade on foreground rock props only.

  Object.assign(shaders, { terrainUniforms, terrainMat, riderView, fadeObstacles, enableSightline });
}
