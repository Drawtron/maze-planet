export function initFields({ fields }) {
  // ---------- noise ----------
  const hash = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
  const sm = t => t * t * (3 - 2 * t);
  function vnoise(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = sm(x - xi), yf = sm(y - yi), zf = sm(z - zi);
    const L = (a, b, t) => a + (b - a) * t;
    return L(
      L(L(hash(xi, yi, zi), hash(xi + 1, yi, zi), xf), L(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), xf), yf),
      L(L(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), xf), L(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), xf), yf),
      zf
    );
  }
  const fbm = (p, s) => vnoise(p.x * s, p.y * s, p.z * s) * 0.6 + vnoise(p.x * s * 2.1 + 5, p.y * s * 2.1, p.z * s * 2.1) * 0.28 + vnoise(p.x * s * 4.3, p.y * s * 4.3 + 9, p.z * s * 4.3) * 0.12;
  const ridge = (p, s) => 1 - Math.abs(2 * vnoise(p.x * s, p.y * s, p.z * s) - 1);

  Object.assign(fields, { sm, vnoise, fbm, ridge });
}
