import * as THREE from "three";
import {
  arc, circleHole, crown, extrude, fuse, gear, hole, lugs, type P, rect, strap, sweep,
} from "./parts";
import { brushedNormal, canvasTexture, leatherNormal, normalTexture, perlageNormal, rng, stripesNormal } from "./textures";
import { moonPhase } from "./time";

export type ModelId = "abend" | "mitternacht" | "morgen";

export interface Watch {
  id: ModelId;
  root: THREE.Group;
  layers: Record<"crystal" | "bezel" | "hands" | "dial" | "movement" | "back", THREE.Group>;
  strapLoop: THREE.Group;
  strapFlat: THREE.Group;
  setTime(ms: number): void;
  setLume(v: number): void;
  engrave(num: number, text: string): void;
}

const GLOW = new THREE.Color("#ff7418");
let DISPLAY = "Federo, serif";
export const setDisplayFont = (f: string) => { DISPLAY = f; };

let shared: ReturnType<typeof makeShared> | null = null;
function makeShared() {
  return {
    leather: leatherNormal(),
    brushed: brushedNormal(),
    stripes: stripesNormal(9),
    perlage: perlageNormal(),
  };
}

const metal = (color: string, roughness: number, extra: THREE.MeshPhysicalMaterialParameters = {}) =>
  new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness, ...extra });

/** Vidro e laca refletem só o estúdio; sem isto a luz direta estoura num ponto branco. */
const noHotspot = <T extends THREE.Material>(m: T) => {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
      reflectedLight.directSpecular *= 0.0;
      #ifdef USE_CLEARCOAT
        clearcoatSpecularDirect *= 0.0;
      #endif`);
  };
  return m;
};

/** Soma luz sem tornar opaco o canvas, que é transparente sobre a página. */
const ADD = {
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
} as const;

const around = (n: number, f: (i: number, a: number) => void) => {
  for (let i = 0; i < n; i++) f(i, (i / n) * Math.PI * 2);
};

/** Halo aditivo: dá a impressão de luz vazando sem pós-processamento. */
function haloMaterial(map: THREE.Texture) {
  return new THREE.MeshBasicMaterial({
    map, color: GLOW, opacity: 0, toneMapped: false, ...ADD,
  });
}

const blob = (c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) => {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,255,255,${a})`);
  g.addColorStop(0.35, `rgba(255,255,255,${a * 0.32})`);
  g.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
};

function buildMovement(tone: string) {
  const s = shared!;
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  const plate = metal("#8a7768", 0.34, { normalMap: s.perlage, normalScale: new THREE.Vector2(0.35, 0.35) });
  const bridge = metal(tone, 0.3, { normalMap: s.stripes, normalScale: new THREE.Vector2(0.5, 0.5) });
  const gold = metal("#e0a964", 0.2);
  const steel = metal("#d9d2cb", 0.16);
  const ruby = new THREE.MeshPhysicalMaterial({ color: "#8c1420", roughness: 0.05, clearcoat: 1, emissive: "#40060c" });

  add(new THREE.CircleGeometry(1.5, 96), plate, 0, 0, -0.3);
  add(sweep([[1.46, -0.34], [1.52, -0.34], [1.52, -0.2], [1.5, -0.18], [1.44, -0.18], [1.44, -0.3]], 140), steel);

  const wheels: { m: THREE.Mesh; w: number }[] = [];
  const wheel = (r: number, teeth: number, sp: number, x: number, y: number, z: number, w: number, mat = gold) => {
    const m = add(gear(r, teeth, sp), mat, x, y, z);
    m.userData.dyn = true;
    wheels.push({ m, w });
    add(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 16).rotateX(Math.PI / 2), steel, x, y, z + 0.02);
  };
  wheel(0.56, 64, 5, 0.62, 0.62, -0.24, 0.02);
  wheel(0.44, 54, 5, -0.38, 0.62, -0.19, -0.05);
  wheel(0.36, 48, 4, -0.92, 0.12, -0.23, 0.14);
  wheel(0.3, 40, 4, 0.0, 0.02, -0.16, -0.3);
  wheel(0.24, 18, 3, 0.42, -0.34, -0.2, 0.9, steel);

  // pontes
  const b1 = new THREE.Shape();
  b1.absarc(0, 0, 1.4, 0.2, 1.25, false);
  b1.quadraticCurveTo(0.2, 0.9, 0.34, 0.62);
  b1.quadraticCurveTo(0.6, 0.3, 1.37, 0.28);
  circleHole(b1, 0.72, 0.72, 0.2);
  add(extrude(b1, 0.05, 0.016), bridge, 0, 0, -0.12);
  const b2 = new THREE.Shape();
  b2.absarc(0, 0, 1.4, 2.3, 3.35, false);
  b2.quadraticCurveTo(-0.9, -0.2, -0.62, 0.02);
  b2.quadraticCurveTo(-0.5, 0.5, -0.93, 1.04);
  circleHole(b2, -0.92, 0.12, 0.13);
  add(extrude(b2, 0.05, 0.016), bridge, 0, 0, -0.12);
  const b3 = new THREE.Shape();
  b3.absarc(0, 0, 1.4, 5.2, 6.05, false);
  b3.quadraticCurveTo(0.8, -0.3, 0.4, -0.24);
  b3.quadraticCurveTo(0.24, -0.5, 0.66, -1.23);
  circleHole(b3, 0.42, -0.36, 0.05);
  add(extrude(b3, 0.05, 0.016), bridge, 0, 0, -0.12);

  ([[0.62, 0.62], [-0.38, 0.62], [-0.92, 0.12], [0.42, -0.34], [1.1, 0.5], [-1.15, 0.42], [0.95, -0.7]] as const).forEach(([x, y]) => {
    add(new THREE.TorusGeometry(0.055, 0.014, 10, 28), gold, x, y, -0.04);
    add(new THREE.SphereGeometry(0.05, 20, 12).scale(1, 1, 0.45), ruby, x, y, -0.045);
  });

  // balanço
  const bal = new THREE.Group();
  bal.position.set(-0.42, -0.74, -0.1);
  const ring = new THREE.Mesh(sweep([[0.36, -0.03], [0.42, -0.03], [0.42, 0.03], [0.36, 0.03], [0.36, -0.03]], 90), gold);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.05, 0.03), gold);
  bal.add(ring, arm);
  around(8, (_, a) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 10), steel);
    w.position.set(Math.cos(a) * 0.44, Math.sin(a) * 0.44, 0);
    w.rotation.z = a + Math.PI / 2;
    bal.add(w);
  });
  const spiral = Array.from({ length: 260 }, (_, i) => {
    const a = (i / 260) * Math.PI * 11;
    return new THREE.Vector3(Math.cos(a) * (0.05 + a * 0.0062), Math.sin(a) * (0.05 + a * 0.0062), 0.04);
  });
  bal.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spiral), 420, 0.005, 5), steel));
  bal.add(new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), ruby));
  fuse(bal);
  g.add(bal);
  fuse(g);

  return {
    group: g,
    tick(ms: number) {
      const t = ms / 1000;
      wheels.forEach(({ m, w }) => (m.rotation.z = t * w));
      bal.rotation.z = Math.sin(t * Math.PI * 5) * 2.1;
    },
  };
}

interface Spec {
  case: string; accent: string; strapColor: string; stitch: string; outer: number; lugX: number;
}
const SPEC: Record<ModelId, Spec> = {
  abend: { case: "#e6a277", accent: "#f0b487", strapColor: "#5a2a15", stitch: "#d9a77c", outer: 2, lugX: 1.2 },
  mitternacht: { case: "#2b2521", accent: "#e8b06c", strapColor: "#17100d", stitch: "#b9834c", outer: 3.6, lugX: 1.22 },
  morgen: { case: "#e6e0d9", accent: "#e8b983", strapColor: "#74401f", stitch: "#f0d8b8", outer: 2, lugX: 1.2 },
};

export function buildWatch(id: ModelId, hi: boolean): Watch {
  shared ??= makeShared();
  const S = SPEC[id];
  const s = shared;
  const N = S.outer;
  const root = new THREE.Group();
  const layer = () => { const g = new THREE.Group(); root.add(g); return g; };
  const layers = { back: layer(), movement: layer(), dial: layer(), hands: layer(), bezel: layer(), crystal: layer() };
  const shadow = <T extends THREE.Mesh>(m: T, cast = true) => { m.castShadow = cast; m.receiveShadow = true; return m; };

  const polished = metal(S.case, id === "mitternacht" ? 0.2 : 0.09, id === "mitternacht" ? { clearcoat: 1, clearcoatRoughness: 0.08 } : {});
  const satin = metal(S.case, 0.36, { anisotropy: 0.6 });
  const accent = metal(S.accent, 0.1);
  const accentSatin = metal(S.accent, 0.3);
  const glow = new THREE.MeshStandardMaterial({ color: "#f3e3c8", roughness: 0.7, emissive: GLOW, emissiveIntensity: 0 });
  const halos: THREE.MeshBasicMaterial[] = [];

  /* Caixa e aro */
  const k = N === 2 ? 1 : 0.985;
  layers.bezel.add(shadow(new THREE.Mesh(sweep([[1.8 * k, -0.4, N], [1.92 * k, -0.3, N], [1.95 * k, -0.2, N, true], [1.95 * k, 0.08, N]], 240), satin)));
  const rim: P[] = [
    [1.95 * k, 0.08, N], [1.9 * k, 0.14, N], [1.86 * k, 0.15, N],
    ...arc(1.68 * k, 0.15, 0.165, 0.24, 0, Math.PI / 2, N === 2 ? 2 : 2.7, 10),
    [1.6, 0.39, 2], [1.56, 0.36, 2],
  ];
  layers.bezel.add(shadow(new THREE.Mesh(sweep(rim, 240), polished)));
  // rehaut com sessenta quadrados
  layers.bezel.add(shadow(new THREE.Mesh(sweep([[1.56, 0.36], [1.52, 0.1]], 180), id === "morgen" ? satin : metal("#1b100b", 0.4)), false));
  const pip = new THREE.InstancedMesh(new THREE.BoxGeometry(0.034, 0.012, 0.034), accent, 60);
  around(60, (i, a) => {
    const m = new THREE.Matrix4().makeRotationZ(a);
    m.multiply(new THREE.Matrix4().makeTranslation(0, 1.542, 0.24)).multiply(new THREE.Matrix4().makeRotationX(0.15));
    if (i % 5 === 0) m.scale(new THREE.Vector3(1.7, 1, 1.7));
    pip.setMatrixAt(i, m);
  });
  layers.bezel.add(pip);
  layers.bezel.add(shadow(new THREE.Mesh(lugs(2.3, S.lugX, 0.34), polished)));
  const cr = shadow(new THREE.Mesh(crown(), id === "mitternacht" ? accent : polished));
  cr.position.set(1.95 * k, 0, -0.12);
  layers.bezel.add(cr);
  const cap = new THREE.Group();
  cap.userData.flat = true;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    if (i % 3 && j % 3) continue;
    const q = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.055, 0.055), accentSatin);
    q.position.set(1.95 * k + 0.345, (i - 1.5) * 0.085, -0.12 + (j - 1.5) * 0.085);
    cap.add(q);
  }
  layers.bezel.add(cap);

  /* Fundo gravado */
  const engraveEl = document.createElement("canvas");
  engraveEl.width = engraveEl.height = 1024;
  const engraveTex = new THREE.CanvasTexture(engraveEl);
  engraveTex.colorSpace = THREE.SRGBColorSpace;
  engraveTex.anisotropy = 8;
  const bumpEl = document.createElement("canvas");
  bumpEl.width = bumpEl.height = 1024;
  const bumpTex = new THREE.CanvasTexture(bumpEl);
  const inkEl = document.createElement("canvas");
  inkEl.width = inkEl.height = 1024;
  const inkTex = new THREE.CanvasTexture(inkEl);
  const backMat = new THREE.MeshPhysicalMaterial({ map: engraveTex, emissive: GLOW, emissiveMap: inkTex, emissiveIntensity: 0, bumpMap: bumpTex, bumpScale: 3, metalness: 1, roughness: 0.3, normalMap: s.brushed, normalScale: new THREE.Vector2(0.35, 0.35) });
  const backDisc = new THREE.Mesh(new THREE.CircleGeometry(1.5, 120), backMat);
  backDisc.rotation.y = Math.PI;
  backDisc.position.z = -0.47;
  layers.back.add(backDisc);
  layers.back.add(new THREE.Mesh(sweep([[1.5, -0.47], [1.6, -0.47], [1.8 * k, -0.4, N]], 200), polished));
  layers.back.add(new THREE.Mesh(new THREE.CircleGeometry(1.7, 90).translate(0, 0, -0.4), satin));

  function engrave(num: number, text: string) {
    const paint = (c: CanvasRenderingContext2D, base: string, ink: string) => {
      c.fillStyle = base; c.fillRect(0, 0, 1024, 1024);
      c.save(); c.translate(512, 512);
      c.fillStyle = c.strokeStyle = ink; c.textAlign = "center"; c.textBaseline = "middle";
      c.lineWidth = 3;
      c.beginPath(); c.arc(0, 0, 486, 0, 7); c.stroke();
      c.beginPath(); c.arc(0, 0, 392, 0, 7); c.stroke();
      const ringText = "AURACH WIEN  ·  NACHTWERK  ·  CALIBRE A.12  ·  MMXXVII  ·  ";
      c.font = `46px ${DISPLAY}`;
      const total = [...ringText].reduce((w, ch) => w + c.measureText(ch).width, 0);
      let a = -Math.PI / 2;
      for (const ch of ringText) {
        const w = (c.measureText(ch).width / total) * Math.PI * 2;
        c.save(); c.rotate(a + w / 2 + Math.PI / 2); c.fillText(ch, 0, -438); c.restore();
        a += w;
      }
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (!(i % 3 && j % 3)) c.fillRect(-55 + i * 30, -322 + j * 30, 20, 20);
      c.font = `230px ${DISPLAY}`; c.fillText(String(num).padStart(3, "0"), 0, -30);
      c.font = `52px ${DISPLAY}`; c.fillText("de 144", 0, 118);
      if (text) {
        let size = 84;
        do { c.font = `${size}px ${DISPLAY}`; size -= 4; } while (c.measureText(text).width > 560 && size > 30);
        c.fillText(text, 0, 236);
      }
      c.restore();
    };
    paint(engraveEl.getContext("2d")!, S.case, id === "mitternacht" ? "#e8b06c" : "#3a1c0e");
    paint(bumpEl.getContext("2d")!, "#fff", "#000");
    paint(inkEl.getContext("2d")!, "#000", "#fff");
    engraveTex.needsUpdate = bumpTex.needsUpdate = inkTex.needsUpdate = true;
  }
  engrave(1, "");

  /* Mostrador */
  const D = 0.1;
  const size = hi ? 2048 : 1024;
  const print = (c: CanvasRenderingContext2D, q: number, color: string, dy: number) => {
    c.fillStyle = color; c.textAlign = "center"; c.textBaseline = "middle";
    const u = q / 3.2;
    const cx = q / 2, cy = q / 2 - dy * u;
    const w = 0.036 * u, p = 0.054 * u;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (!(i % 3 && j % 3)) c.fillRect(cx - p * 2 + i * p + (p - w) / 2, cy - 0.29 * u + j * p, w, w);
    c.font = `${0.17 * u}px ${DISPLAY}`;
    if ("letterSpacing" in c) c.letterSpacing = `${0.035 * u}px`;
    c.fillText("AURACH", cx + 0.0175 * u, cy + 0.05 * u);
    c.font = `${0.075 * u}px ${DISPLAY}`;
    c.fillText("WIEN", cx + 0.0175 * u, cy + 0.18 * u);
    if ("letterSpacing" in c) c.letterSpacing = "0px";
  };
  const dialGeo = new THREE.CircleGeometry(1.6, 160);
  const marks: [number, number, number][] = [];
  const index = (geo: THREE.BufferGeometry, lumeGeo: THREE.BufferGeometry, r: number, a: number, z = D) => {
    for (const [g, m, dz] of [[geo, accent, 0], [lumeGeo, glow, 0.0]] as const) {
      const mesh = shadow(new THREE.Mesh(g, m));
      mesh.rotation.z = -a;
      mesh.position.set(Math.sin(a) * r, Math.cos(a) * r, z + dz);
      layers.dial.add(mesh);
    }
    marks.push([Math.sin(a) * r, Math.cos(a) * r, 1]);
  };
  const baton = (w: number, h: number) => {
    const f = rect(w, h, -h / 2);
    const i = 0.022;
    hole(f, [[-w / 2 + i, -h / 2 + i], [-w / 2 + i, h / 2 - i], [w / 2 - i, h / 2 - i], [w / 2 - i, -h / 2 + i]]);
    return [extrude(f, 0.05, 0.01, 1), new THREE.BoxGeometry(w - 0.045, h - 0.045, 0.05).translate(0, 0, 0.026)] as const;
  };

  let moon: THREE.Mesh | null = null;
  if (id === "abend") {
    const map = canvasTexture(size, (c, q) => {
      const g = c.createRadialGradient(q / 2, q / 2, 0, q / 2, q / 2, q / 2);
      g.addColorStop(0, "#b0592c"); g.addColorStop(0.38, "#7c3517"); g.addColorStop(0.72, "#35140a"); g.addColorStop(0.95, "#0c0503");
      c.fillStyle = g; c.fillRect(0, 0, q, q);
      // pequeno segundeiro
      const u = q / 3.2, sy = q / 2 + 0.74 * u;
      c.save(); c.translate(q / 2, sy);
      const sg = c.createRadialGradient(0, 0, 0, 0, 0, 0.44 * u);
      sg.addColorStop(0, "#4a1e0e"); sg.addColorStop(1, "#180904");
      c.fillStyle = sg; c.beginPath(); c.arc(0, 0, 0.44 * u, 0, 7); c.fill();
      c.fillStyle = "#f0c8a0";
      around(60, (i, a) => {
        c.save(); c.rotate(a);
        const b = i % 15 === 0, m = i % 5 === 0;
        const w = (b ? 0.03 : m ? 0.018 : 0.007) * u, h = (b ? 0.03 : m ? 0.03 : 0.03) * u;
        c.fillRect(-w / 2, -0.4 * u, w, h); c.restore();
      });
      c.restore();
      print(c, q, "#f6cfa8", 0.64);
      c.fillStyle = "#e9b98e";
      around(60, (i, a) => { if (i % 5) { c.save(); c.translate(q / 2, q / 2); c.rotate(a); c.fillRect(-0.006 * u, -1.47 * u, 0.012 * u, 0.05 * u); c.restore(); } });
    });
    const nor = normalTexture(hi ? 1024 : 512, (x, y) => {
      const r = Math.hypot(x, y) * 1.6;
      if (Math.hypot(x * 1.6, y * 1.6 + 0.74) < 0.46) return 0.5 + 0.25 * Math.sin(Math.hypot(x * 1.6, y * 1.6 + 0.74) * 160);
      if (r > 1.4) return 0.5;
      // o relevo some aos poucos atrás do logotipo
      const q = Math.pow(Math.pow(Math.abs(x) / 0.34, 4) + Math.pow(Math.abs(y - 0.4) / 0.21, 4), 0.25);
      const clear = Math.min(1, Math.max(0, (q - 0.8) / 0.55));
      const a = Math.atan2(y, x);
      return 0.5 + 0.5 * Math.sin(a * 60 + 2.6 * Math.sin(r * 13)) * Math.min(1, r * 2.4) * clear;
    }, 1.5);
    const d = shadow(new THREE.Mesh(dialGeo, noHotspot(new THREE.MeshPhysicalMaterial({ map, normalMap: nor, normalScale: new THREE.Vector2(0.6, 0.6), metalness: 0.75, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.05 }))), false);
    d.position.z = D; layers.dial.add(d);
    const r = shadow(new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.012, 12, 90), accent)); r.position.set(0, -0.74, D + 0.005); layers.dial.add(r);
    const [g, l] = baton(0.095, 0.34), [g2, l2] = baton(0.095, 0.16);
    around(12, (i, a) => {
      if (i === 0) { index(g, l, 1.2, -0.055); index(g, l, 1.2, 0.055); }
      else if (i === 6) index(g2, l2, 1.36, a);
      else index(g, l, 1.2, a);
    });
  } else if (id === "mitternacht") {
    const map = canvasTexture(size, (c, q) => {
      c.fillStyle = "#070505"; c.fillRect(0, 0, q, q);
      const r = rng(144), u = q / 3.2;
      for (let i = 0; i < 5200; i++) {
        const b = Math.pow(r(), 5);
        c.fillStyle = `hsla(${22 + r() * 20},${60 + r() * 30}%,${45 + b * 45}%,${0.12 + b * 0.88})`;
        const d = (0.0016 + b * 0.006) * u;
        c.beginPath(); c.arc(r() * q, r() * q, d, 0, 7); c.fill();
      }
      print(c, q, "#f2c48c", 0.62);
    });
    const d = shadow(new THREE.Mesh(dialGeo, noHotspot(new THREE.MeshPhysicalMaterial({ map, metalness: 0.1, roughness: 0.4, specularIntensity: 0.35, clearcoat: 0.45, clearcoatRoughness: 0.02 }))), false);
    d.position.z = D; layers.dial.add(d);
    // quadrículas aplicadas: um quadrado por hora, dois nos quartos
    const [g, l] = baton(0.125, 0.125);
    around(12, (i, a) => {
      index(g, l, 1.36, a);
      if (i % 3 === 0 && i !== 6) index(g, l, 1.19, a);
    });
    const r = shadow(new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.026, 16, 90), accent)); r.position.set(0, -0.72, D); layers.dial.add(r);
    const well = new THREE.Mesh(new THREE.CircleGeometry(0.34, 64), metal("#0a0706", 0.5)); well.position.set(0, -0.72, D + 0.003); layers.dial.add(well);
    const moonTex = canvasTexture(512, (c, q) => {
      c.fillStyle = "#e9b676"; c.fillRect(0, 0, q, q);
      const rr = rng(9);
      for (let i = 0; i < 90; i++) {
        const x = (rr() * q) / 2, y = q * (0.15 + rr() * 0.7), z = 4 + rr() * 26;
        c.fillStyle = `rgba(120,62,24,${0.08 + rr() * 0.2})`; c.beginPath(); c.arc(x, y, z, 0, 7); c.fill();
      }
      c.fillStyle = "#0b0706"; c.fillRect(q / 2, 0, q / 2, q);
    });
    moon = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.31, 48, 32), new THREE.MeshPhysicalMaterial({ map: moonTex, metalness: 0.6, roughness: 0.32, clearcoat: 0.6, emissiveMap: moonTex, emissive: "#ffb068", emissiveIntensity: 0.0 })));
    moon.scale.z = 0.42; // calota rasa sob os ponteiros
    const holder = new THREE.Group(); holder.position.set(0, -0.72, D + 0.01); holder.scale.z = 0.42; moon.scale.z = 1; holder.add(moon); layers.dial.add(holder);
    marks.push([0, -0.72, 2.2]);
  } else {
    // mostrador vazado na quadrícula de Hoffmann
    const plate = new THREE.Shape(); plate.absarc(0, 0, 1.56, 0, Math.PI * 2, false);
    const pitch = 0.262, w = 0.208;
    for (let i = -5; i < 5; i++) for (let j = -5; j < 5; j++) {
      const x = (i + 0.5) * pitch, y = (j + 0.5) * pitch;
      if (Math.hypot(Math.abs(x) + w / 2, Math.abs(y) + w / 2) > 1.17) continue;
      if (Math.abs(x) < pitch && Math.abs(y) < pitch) continue;
      if (Math.abs(x) < pitch * 2 && y > pitch && y < pitch * 3) continue;
      hole(plate, [[x - w / 2, y - w / 2], [x - w / 2, y + w / 2], [x + w / 2, y + w / 2], [x + w / 2, y - w / 2]]);
    }
    const d = shadow(new THREE.Mesh(extrude(plate, 0.03, 0.01, 90, 2), noHotspot(new THREE.MeshPhysicalMaterial({ color: "#45190a", metalness: 0.5, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.08 }))));
    d.position.z = D - 0.05; layers.dial.add(d);
    const map = canvasTexture(1024, (c, q) => { c.clearRect(0, 0, q, q); print(c, q, "#f8d6b0", 0.5); });
    const t = new THREE.Mesh(dialGeo, new THREE.MeshStandardMaterial({ map, transparent: true, metalness: 0.6, roughness: 0.35 })); t.position.z = D + 0.002; layers.dial.add(t);
    const [g, l] = baton(0.1, 0.27), [g2, l2] = baton(0.12, 0.12);
    around(12, (i, a) => (i % 3 === 0 ? index(g, l, 1.31, a) : index(g2, l2, 1.36, a)));
  }

  const dialHalo = haloMaterial(canvasTexture(1024, (c, q) => {
    marks.forEach(([x, y, a]) => blob(c, (x / 3.2 + 0.5) * q, (0.5 - y / 3.2) * q, (a > 2 ? 0.8 : 0.34) * (q / 3.2), 0.34));
  }));
  halos.push(dialHalo);
  const dh = new THREE.Mesh(dialGeo, dialHalo); dh.position.z = D + 0.075; dh.renderOrder = 3; layers.dial.add(dh);

  /* Ponteiros */
  const handHalo = haloMaterial(canvasTexture(256, (c, q) => {
    for (let i = 0; i < 26; i++) blob(c, q / 2, q * (0.2 + (0.6 * i) / 25), q * 0.2, 0.085);
  }));
  halos.push(handHalo);
  const hand = (len: number, w: number, z: number) => {
    const g = new THREE.Group();
    const o = new THREE.Shape(), n = new THREE.Path();
    const lume = new THREE.Shape();
    if (id === "abend") {
      // folha
      const leaf = (p: THREE.Path, k: number, a: number, b: number) => {
        p.moveTo(0, a);
        p.bezierCurveTo(w * k * 1.5, a + (b - a) * 0.3, w * k * 1.1, a + (b - a) * 0.68, 0, b);
        p.bezierCurveTo(-w * k * 1.1, a + (b - a) * 0.68, -w * k * 1.5, a + (b - a) * 0.3, 0, a);
      };
      leaf(o, 1, -0.02, len); leaf(n, 0.52, len * 0.2, len * 0.84); leaf(lume, 0.52, len * 0.2, len * 0.84);
    } else {
      const tip = id === "mitternacht" ? 0 : w * 0.9;
      const hw = w / 2, i = 0.02;
      o.moveTo(-hw * 0.55, -0.24); o.lineTo(hw * 0.55, -0.24); o.lineTo(hw * 0.55, 0.16); o.lineTo(hw, 0.2); o.lineTo(hw, len - tip); o.lineTo(0, len); o.lineTo(-hw, len - tip); o.lineTo(-hw, 0.2); o.lineTo(-hw * 0.55, 0.16); o.closePath();
      const box = (p: THREE.Path) => { p.moveTo(-hw + i, 0.24); p.lineTo(hw - i, 0.24); p.lineTo(hw - i, len - tip - 0.03); p.lineTo(-hw + i, len - tip - 0.03); p.closePath(); };
      box(n); box(lume);
    }
    o.holes.push(n);
    g.add(shadow(new THREE.Mesh(extrude(o, 0.014, 0.01, 24, 2), accent)));
    const lm = new THREE.Mesh(extrude(lume, 0.027, 0, 24), glow); g.add(lm);
    const h = new THREE.Mesh(new THREE.PlaneGeometry(0.85, len * 1.55), handHalo); h.position.set(0, len * 0.54, 0.02); h.renderOrder = 4; g.add(h);
    g.position.z = z; layers.hands.add(g);
    return g;
  };
  const hour = hand(0.86, 0.11, 0.2), minute = hand(1.3, 0.09, 0.245);
  const second = new THREE.Group();
  const sub = id === "abend";
  const needle = new THREE.Shape();
  const sl = sub ? 0.37 : 1.42, tail = sub ? 0.1 : 0.36;
  needle.moveTo(-0.012, -tail); needle.lineTo(0.012, -tail); needle.lineTo(0.005, sl); needle.lineTo(-0.005, sl); needle.closePath();
  second.add(shadow(new THREE.Mesh(extrude(needle, 0.008, 0.004, 1, 1), accent)));
  if (!sub) {
    const q = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.018), accent); q.position.set(0, -0.32, 0.004); second.add(q);
  }
  second.add(new THREE.Mesh(new THREE.CylinderGeometry(sub ? 0.03 : 0.05, sub ? 0.03 : 0.05, 0.03, 24).rotateX(Math.PI / 2), accent));
  second.position.set(0, sub ? -0.74 : 0, sub ? 0.135 : 0.285);
  layers.hands.add(second);
  const hub = shadow(new THREE.Mesh(sweep([[0.085, 0.1], [0.085, 0.27], [0.07, 0.29], [0, 0.29]], 40), accent)); layers.hands.add(hub);

  /* Safira: só soma reflexo, não cobre o mostrador */
  const dome: P[] = Array.from({ length: 14 }, (_, i) => {
    const r = 1.585 * (1 - i / 13);
    return [r, 0.36 + 0.1 * (1 - (r / 1.585) ** 2), 2, true] as P;
  });
  const glass = new THREE.Mesh(sweep(dome, 120), noHotspot(new THREE.MeshPhysicalMaterial({ color: "#000", roughness: 0.02, metalness: 0, ior: 1.5, envMapIntensity: 0.2, ...ADD })));
  glass.renderOrder = 6;
  layers.crystal.add(glass);
  const edge = new THREE.Mesh(sweep([[1.585, 0.3], [1.585, 0.36]], 120), new THREE.MeshPhysicalMaterial({ color: "#c9a489", roughness: 0.05, transparent: true, opacity: 0.35, envMapIntensity: 2 }));
  layers.crystal.add(edge);

  /* Movimento (visível só no Morgen) */
  const mov = id === "morgen" ? buildMovement("#c9a184") : null;
  if (mov) layers.movement.add(mov.group);

  /* Pulseira */
  const leather = new THREE.MeshPhysicalMaterial({ color: S.strapColor, roughness: 0.52, normalMap: s.leather, normalScale: new THREE.Vector2(0.45, 0.45), sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color(S.strapColor), clearcoat: 0.25, clearcoatRoughness: 0.45 });
  const thread = new THREE.MeshStandardMaterial({ color: S.stitch, roughness: 0.8 });
  const makeStrap = (kind: "loop" | "flat") => {
    const g = new THREE.Group();
    const { body, stitch } = strap(kind);
    const skin = kind === "flat" ? Object.assign(leather.clone(), { transparent: true, vertexColors: true }) : leather;
    for (const flip of [0, Math.PI]) {
      const h = new THREE.Group(); h.rotation.z = flip;
      h.add(shadow(new THREE.Mesh(body, skin)));
      const im = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.014, 0.075, 3, 6), thread, stitch.length);
      stitch.forEach((m, i) => im.setMatrixAt(i, m));
      h.add(im); g.add(h);
    }
    root.add(g);
    return g;
  };
  const strapLoop = makeStrap("loop"), strapFlat = makeStrap("flat");

  [layers.back, layers.dial, layers.bezel, layers.hands, second].forEach(fuse);

  return {
    id, root, layers, strapLoop, strapFlat, engrave,
    setTime(ms) {
      const sec = Math.floor((ms / 1000) * 8) / 8; // 4 Hz: oito passos por segundo
      const m = ms / 60000;
      hour.rotation.z = -((m / 720) % 1) * Math.PI * 2;
      minute.rotation.z = -((m / 60) % 1) * Math.PI * 2;
      second.rotation.z = -((sec / 60) % 1) * Math.PI * 2;
      if (moon) moon.rotation.y = -(moonPhase() * Math.PI * 2 + Math.PI);
      mov?.tick(ms);
    },
    setLume(v) {
      glow.emissiveIntensity = v * 1.1;
      backMat.emissiveIntensity = v * 0.9;
      halos.forEach((h) => { h.opacity = v; h.visible = v > 0.01; });
      if (moon) (moon.material as THREE.MeshPhysicalMaterial).emissiveIntensity = v * 0.8;
    },
  };
}

