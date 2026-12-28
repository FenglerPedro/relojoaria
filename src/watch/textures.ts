import * as THREE from "three";

/** Gerador pseudoaleatório com semente: os mostradores saem sempre iguais. */
export function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function canvasTexture(size: number, draw: (c: CanvasRenderingContext2D, s: number) => void, color = true) {
  const el = document.createElement("canvas");
  el.width = el.height = size;
  draw(el.getContext("2d")!, size);
  const t = new THREE.CanvasTexture(el);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Converte uma função de altura (x,y em -1..1) em mapa de normais. */
export function normalTexture(size: number, height: (x: number, y: number) => number, strength: number, wrap = false) {
  const h = new Float32Array(size * size);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) h[j * size + i] = height((i / size) * 2 - 1, (j / size) * 2 - 1);
  const out = new Uint8Array(size * size * 4);
  const at = (i: number, j: number) => {
    if (wrap) return h[((j + size) % size) * size + ((i + size) % size)];
    return h[Math.min(size - 1, Math.max(0, j)) * size + Math.min(size - 1, Math.max(0, i))];
  };
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const dx = (at(i - 1, j) - at(i + 1, j)) * strength;
      const dy = (at(i, j - 1) - at(i, j + 1)) * strength;
      const l = 1 / Math.hypot(dx, dy, 1);
      const k = (j * size + i) * 4;
      out[k] = (dx * l * 0.5 + 0.5) * 255;
      out[k + 1] = (dy * l * 0.5 + 0.5) * 255;
      out[k + 2] = (l * 0.5 + 0.5) * 255;
      out[k + 3] = 255;
    }
  const t = new THREE.DataTexture(out, size, size, THREE.RGBAFormat);
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 8;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

/** Grão de couro: células irregulares, repetível nas bordas. */
export function leatherNormal() {
  const n = 18;
  const r = rng(77);
  const pts = Array.from({ length: n * n }, () => [r(), r()]);
  return normalTexture(
    256,
    (x, y) => {
      const u = ((x + 1) / 2) * n, v = ((y + 1) / 2) * n;
      const cu = Math.floor(u), cv = Math.floor(v);
      let a = 9, b = 9;
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          const p = pts[((cv + dj + n) % n) * n + ((cu + di + n) % n)];
          const d = Math.hypot(cu + di + p[0] - u, cv + dj + p[1] - v);
          if (d < a) { b = a; a = d; } else if (d < b) b = d;
        }
      return Math.min(0.35, b - a);
    },
    3.2,
    true,
  );
}

export const stripesNormal = (count: number) =>
  normalTexture(512, (x, y) => Math.abs((((x + y * 0.35) * count) % 1 + 1) % 1 - 0.5), 5);

/** Perlage: círculos sobrepostos da platina. */
export const perlageNormal = () =>
  normalTexture(
    512,
    (x, y) => {
      const n = 13;
      const u = x * n, v = y * n;
      const du = u - Math.round(u), dv = v - Math.round(v);
      return Math.sin(Math.hypot(du, dv) * 34) * 0.12;
    },
    2.4,
  );

/** Escovado circular para fundo e aros. */
export const brushedNormal = () => {
  const r = rng(5);
  const lines = Float32Array.from({ length: 900 }, () => r());
  return normalTexture(1024, (x, y) => lines[Math.floor(Math.hypot(x, y) * 520) % 900] * 0.5, 0.35);
};
