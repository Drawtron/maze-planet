import * as THREE from 'three';

export function initBasics({ basics }) {
const $ = id => document.getElementById(id);
const showErr = msg => {
  const el = $('err');
  if (el) { el.style.display = 'grid'; el.textContent = msg; }
};

  // ---------- constants & helpers ----------
  const N = 8, R = 12.5, W = 0.043, STEP = (Math.PI / 2) / N;
  // iPadOS reports a Mac user agent, so also treat a touch Mac as mobile.
  const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

  const FACES = [
    { n: V(1, 0, 0), u: V(0, 0, -1), v: V(0, 1, 0) },
    { n: V(-1, 0, 0), u: V(0, 0, 1), v: V(0, 1, 0) },
    { n: V(0, 1, 0), u: V(1, 0, 0), v: V(0, 0, -1) },
    { n: V(0, -1, 0), u: V(1, 0, 0), v: V(0, 0, 1) },
    { n: V(0, 0, 1), u: V(1, 0, 0), v: V(0, 1, 0) },
    { n: V(0, 0, -1), u: V(-1, 0, 0), v: V(0, 1, 0) }
  ];

  const up = V(0, 1, 0), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), s3 = V(1, 1, 1), cl = new THREE.Color();

  Object.assign(basics, { $, showErr, N, R, W, STEP, isMobile, reduce, V, FACES, up, q, m4, s3, cl });
}
