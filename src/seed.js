// MP1 identifies the generator contract. Keep stream names and draw order stable.
export function planetCode(seed) {
  return 'MP1-' + seed.toString(16).padStart(8, '0').toUpperCase();
}

export function parseCode(text) {
  const match = /^MP1-([0-9a-f]{8})$/i.exec(text.trim());
  return match ? parseInt(match[1], 16) : null;
}

export function freshSeed() {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

// Each purpose gets an independent Mulberry32 sequence keyed with FNV-1a.
// Never replace Math.random. Three.js and audio can consume it independently.
export function streams(seed) {
  return name => {
    let state = (2166136261 ^ seed) >>> 0;
    for (const c of 'MP1/' + name) state = Math.imul(state ^ c.charCodeAt(0), 16777619);
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let x = Math.imul(state ^ (state >>> 15), state | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  };
}

export function nextSeed(seed) {
  return Math.floor(streams(seed)('successor')() * 4294967296);
}
