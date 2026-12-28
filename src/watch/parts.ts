import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** r: raio, z: altura, n: expoente da superelipse (2 = redondo, 4 = almofada). */
export type P = [r: number, z: number, n?: number, smooth?: boolean];

const sup = (t: number, n: number) =>
  n === 2 ? 1 : Math.pow(Math.pow(Math.abs(Math.cos(t)), n) + Math.pow(Math.abs(Math.sin(t)), n), -1 / n);

/** Varre um perfil em torno do eixo Z. Cada trecho tem normais próprias, então as arestas ficam vivas. */
export function sweep(profile: P[], segs = 180) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const at = (p: P, t: number) => {
    const r = p[0] * sup(t, p[2] ?? 2);
    return new THREE.Vector3(r * Math.cos(t), r * Math.sin(t), p[1]);
  };
  const segNormal = (i: number, t: number) => {
    const a = profile[i], b = profile[i + 1];
    const ref = a[0] > b[0] ? a : b;
    const dt = at(ref, t + 0.004).sub(at(ref, t - 0.004));
    return dt.cross(at(b, t).sub(at(a, t))).normalize();
  };
  for (let i = 0; i < profile.length - 1; i++) {
    const base = pos.length / 3;
    for (let j = 0; j <= segs; j++) {
      const t = (j / segs) * Math.PI * 2;
      const n = segNormal(i, t);
      const n0 = profile[i][3] && i > 0 ? segNormal(i - 1, t).add(n).normalize() : n;
      const n1 = profile[i + 1][3] && i < profile.length - 2 ? segNormal(i + 1, t).add(n).normalize() : n;
      const a = at(profile[i], t), b = at(profile[i + 1], t);
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
      nor.push(n0.x, n0.y, n0.z, n1.x, n1.y, n1.z);
      uv.push(j / segs, 0, j / segs, 1);
      if (j < segs) {
        const k = base + j * 2;
        idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Trecho de perfil arredondado entre dois pontos. */
export function arc(cx: number, cz: number, rx: number, rz: number, a0: number, a1: number, n = 2, steps = 9): P[] {
  return Array.from({ length: steps }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / (steps - 1);
    return [cx + rx * Math.cos(a), cz + rz * Math.sin(a), n, i > 0 && i < steps - 1] as P;
  });
}

export function extrude(shape: THREE.Shape, depth: number, bevel = 0.012, curveSegments = 24, bevelSegments = 2) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments, curveSegments,
  });
  return g;
}

export function rect(w: number, h: number, y = 0) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, y); s.lineTo(w / 2, y); s.lineTo(w / 2, y + h); s.lineTo(-w / 2, y + h); s.closePath();
  return s;
}

export function hole(shape: THREE.Shape, pts: [number, number][]) {
  const p = new THREE.Path();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  shape.holes.push(p);
}

export function circleHole(shape: THREE.Shape, x: number, y: number, r: number) {
  const p = new THREE.Path();
  p.absarc(x, y, r, 0, Math.PI * 2, true);
  shape.holes.push(p);
}

export function lugs(reach = 2.42, x = 1.2, w = 0.3) {
  const s = new THREE.Shape();
  s.moveTo(1.28, 0.06);
  s.bezierCurveTo(1.75, 0.12, 2.1, 0.0, reach, -0.46);
  s.quadraticCurveTo(reach + 0.02, -0.58, reach - 0.1, -0.6);
  s.bezierCurveTo(reach - 0.4, -0.5, 1.8, -0.38, 1.28, -0.38);
  s.closePath();
  const one = extrude(s, w, 0.035, 20, 3);
  // (y,z,x) -> plano YZ extrudado em X
  one.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
  one.translate(x - w / 2, 0, 0);
  // afina para a ponta, encostando na pulseira
  const at = one.attributes.position, inner = x - w / 2;
  for (let i = 0; i < at.count; i++) {
    const t = Math.min(1, Math.max(0, (at.getY(i) - 1.1) / (reach - 1.1)));
    at.setX(i, inner + (at.getX(i) - inner) * (1 - 0.5 * t * t));
  }
  one.computeVertexNormals();
  // o lado esquerdo é o espelho do direito: inverte X, normais e a ordem dos triângulos
  const other = one.clone().applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1));
  for (const a of Object.values(other.attributes) as THREE.BufferAttribute[]) {
    const n = a.itemSize, d = a.array;
    for (let i = 0; i < a.count; i += 3)
      for (let c = 0; c < n; c++) { const q = d[(i + 1) * n + c]; d[(i + 1) * n + c] = d[(i + 2) * n + c]; d[(i + 2) * n + c] = q; }
  }
  other.computeVertexNormals();
  const flip = new THREE.Matrix4().makeRotationZ(Math.PI);
  const parts = [one, other, one.clone().applyMatrix4(flip), other.clone().applyMatrix4(flip)];
  return mergeGeometries(parts)!;
}

const LOOP: [number, number][] = [[1.88, -0.2], [2.42, -0.46], [2.74, -1.1], [2.74, -2.1], [2.3, -3.1], [1.35, -3.85], [0, -4.1]];
const FLAT: [number, number][] = [[1.88, -0.2], [2.42, -0.42], [3.2, -0.66], [4.4, -0.86], [5.8, -0.94], [7.4, -0.96]];

export function strap(kind: "loop" | "flat", half = 1.01) {
  const pts = (kind === "loop" ? LOOP : FLAT).map(([y, z]) => new THREE.Vector3(0, y, z));
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const N = 90, M = 28;
  const len = curve.getLength();
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], col: number[] = [];
  const stitch: THREE.Matrix4[] = [];
  const frame = (u: number) => {
    const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    return { p, t, n: new THREE.Vector3(0, -t.z, t.y).multiplyScalar(1) };
  };
  const width = (u: number) => half - 0.2 * Math.min(1, (u * len) / 4.2);
  const thick = (u: number) => 0.19 - 0.08 * Math.min(1, (u * len) / 1.4);
  for (let i = 0; i <= N; i++) {
    const u = i / N, { p, n } = frame(u), w = width(u), h = thick(u);
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      const x = w * Math.sign(c) * Math.pow(Math.abs(c), 0.32);
      // topo levemente abaulado, com sulco junto à costura
      const e = Math.abs(x) / w;
      const groove = s > 0 ? 0.02 * Math.exp(-Math.pow((e - 0.87) / 0.035, 2)) : 0;
      const y = h * Math.sign(s) * Math.pow(Math.abs(s), 0.5) * (s > 0 ? 1 - 0.28 * e * e : 0.6) - groove;
      pos.push(x, p.y + n.y * y, p.z + n.z * y);
      uv.push(x * 0.9, u * len * 0.9);
      col.push(1, 1, 1, Math.min(1, Math.max(0, (3.15 - p.y) / 0.75))); // a versão aberta some antes da borda
      if (i < N && j < M) {
        const k = i * (M + 1) + j;
        idx.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  if (kind === "flat") g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();

  const count = Math.floor(len / 0.135);
  for (let i = 2; i < count; i++) {
    const u = i / count, { p, t, n } = frame(u), w = width(u), h = thick(u);
    if (kind === "flat" && p.y > 2.5) break;
    for (const side of [-1, 1]) {
      const up = n.clone().multiplyScalar(h * 0.8);
      const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), t, n);
      m.setPosition(side * w * 0.87, p.y + up.y, p.z + up.z);
      stitch.push(m);
    }
  }
  return { body: g, stitch };
}

export function gear(r: number, teeth: number, spokes: number, depth = 0.05) {
  const s = new THREE.Shape();
  const step = (Math.PI * 2) / teeth, d = Math.min(0.045, r * 0.13);
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    ([[r - d, 0], [r - d, 0.42], [r, 0.56], [r, 0.84], [r - d, 0.98]] as const).forEach(([q, f], k) => {
      const x = Math.cos(a + f * step) * q, y = Math.sin(a + f * step) * q;
      if (i + k === 0) s.moveTo(x, y); else s.lineTo(x, y);
    });
  }
  s.closePath();
  const ro = r - d - r * 0.13, ri = r * 0.24;
  for (let i = 0; i < spokes; i++) {
    const a0 = (i / spokes) * Math.PI * 2 + 0.14, a1 = ((i + 1) / spokes) * Math.PI * 2 - 0.14;
    const h = new THREE.Path();
    h.absarc(0, 0, ro, a0, a1, false);
    h.absarc(0, 0, ri, a1 - 0.12, a0 + 0.12, true);
    h.closePath();
    s.holes.push(h);
  }
  return extrude(s, depth, 0.006, 10, 1);
}

export function crown(r = 0.3, depth = 0.3) {
  const s = new THREE.Shape();
  const n = 30;
  for (let i = 0; i <= n * 4; i++) {
    const a = (i / (n * 4)) * Math.PI * 2;
    const q = r - 0.022 * (0.5 + 0.5 * Math.cos(a * n));
    if (i) s.lineTo(Math.cos(a) * q, Math.sin(a) * q); else s.moveTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  const g = extrude(s, depth, 0.04, 6, 3);
  g.rotateY(Math.PI / 2);
  return g;
}

/** Funde as peças paradas de um grupo por material: centenas de chamadas de desenho viram poucas dezenas. */
export function fuse(group: THREE.Group) {
  const buckets = new Map<string, { mat: THREE.Material; cast: boolean; receive: boolean; geos: THREE.BufferGeometry[] }>();
  const visit = (o: THREE.Object3D, parent: THREE.Matrix4) => {
    o.updateMatrix();
    const m = parent.clone().multiply(o.matrix);
    if (o.userData.flat) { [...o.children].forEach((c) => visit(c, m)); o.removeFromParent(); return; }
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || o.userData.dyn || o.renderOrder || o.children.length) return;
    const mat = o.material as THREE.Material;
    if (mat.transparent) return;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()) as THREE.BufferGeometry;
    g.clearGroups();
    g.applyMatrix4(m);
    const key = `${mat.uuid}${o.castShadow}${o.receiveShadow}`;
    const b = buckets.get(key) ?? { mat, cast: o.castShadow, receive: o.receiveShadow, geos: [] };
    b.geos.push(g);
    buckets.set(key, b);
    o.removeFromParent();
  };
  [...group.children].forEach((c) => visit(c, new THREE.Matrix4()));
  for (const { mat, cast, receive, geos } of buckets.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(geos)!, mat);
    mesh.castShadow = cast; mesh.receiveShadow = receive;
    group.add(mesh);
    geos.forEach((g) => g.dispose());
  }
}
