import * as THREE from "three";
import { buildWatch, ModelId, Watch } from "./models";
import { viennaMs } from "./time";

export interface Item {
  watch: ModelId;
  /** diâmetro da caixa em px */
  size: number;
  /** centro, em fração da área */
  x: number; y: number;
  rx: number; ry: number; rz?: number;
  strap?: "loop" | "flat" | "none";
  explode?: number;
  time?: number;
}
export interface Frame { items: Item[]; light: number; lume: number; env?: number; day?: boolean; anchors?: (pts: { x: number; y: number }[]) => void }
export interface ViewCtx { w: number; h: number; p: number; t: number; mobile: boolean }
interface View { el: HTMLElement; frame: (c: ViewCtx) => Frame; yaw: number; pitch: number; ty: number; tp: number; born: number }

const D = 15, FOV = 20;
const VISIBLE = 2 * D * Math.tan((FOV * Math.PI) / 360);

/** Estúdio em volta do relógio: é o que os metais refletem. De dia, a sala inteira fica clara. */
function studio(renderer: THREE.WebGLRenderer, day: boolean) {
  const sc = new THREE.Scene();
  const card = (color: string, power: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m);
  };
  const room = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ color: day ? "#b9aea4" : "#3a2115", side: THREE.BackSide }));
  sc.add(room);
  card("#fff1de", day ? 3.6 : 9, 9, 5, -3, 11, 7);
  card("#ffe2c0", 13, 1.6, 12, -12, 2, 5);
  card("#ffd2a2", 8, 1.2, 12, 12, 1, 4);
  card("#ff9a55", 2.4, 14, 3, 0, -11, 5);
  card("#fff6ea", 5, 3.4, 1.4, 5, 5, 13);
  card("#ffb27a", 3, 8, 4, 2, 4, -13);
  card(day ? "#2a1208" : "#ffd9b0", day ? 1 : 0.5, 9, 7, 7, -4, 12);
  card("#ffe9d2", 5, 7, 2, 1, -9, -9);
  if (day) { card("#1c0b05", 1, 1.6, 14, -9, 0, 9); card("#1c0b05", 1, 1.4, 14, 14, 0, 0); }
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(sc, 0.015, 0.1, 60);
  pm.dispose();
  return rt.texture;
}

export class Stage {
  night = 0;
  nightTarget = 0;
  private r: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(FOV, 1, 1, 60);
  private key = new THREE.DirectionalLight("#fff0dd", 2.6);
  private watches = new Map<ModelId, Watch>();
  private views = new Set<View>();
  private nightEnv: THREE.Texture;
  private dayEnv: THREE.Texture;
  private raf = 0;
  private last = 0;
  private px = 0; private py = 0; private sx = 0; private sy = 0;
  private quality = 1;
  private slow = 0;
  private drawn = 0;
  private sig = "";
  private dirty = true;
  private W = 0; private H = 0;
  readonly still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  readonly hi: boolean;

  constructor(private canvas: HTMLCanvasElement) {
    this.hi = innerWidth > 760;
    this.r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    this.r.toneMapping = THREE.ACESFilmicToneMapping;
    this.r.toneMappingExposure = 1.05;
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = THREE.PCFShadowMap;
    this.r.setScissorTest(true);
    this.r.setClearColor(0, 0);
    this.nightEnv = this.scene.environment = studio(this.r, false);
    this.dayEnv = studio(this.r, true);
    this.key.position.set(-3.5, 6, 9);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(this.hi ? 2048 : 1024, this.hi ? 2048 : 1024);
    this.key.shadow.radius = 4;
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.012;
    Object.assign(this.key.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 1, far: 26 });
    this.scene.add(this.key, this.key.target);
    this.cam.position.z = D;
    this.resize();
    addEventListener("resize", this.resize);
    addEventListener("pointermove", this.move, { passive: true });
  }

  private resize = () => {
    this.W = this.canvas.clientWidth; this.H = this.canvas.clientHeight;
    this.dirty = true;
    this.r.setPixelRatio(Math.min(devicePixelRatio, this.hi ? 1.5 : 2) * this.quality);
    this.r.setSize(this.W, this.H, false);
  };
  private move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    this.px = (e.clientX / innerWidth) * 2 - 1; this.py = (e.clientY / innerHeight) * 2 - 1;
  };

  /** Monta um relógio por quadro para não travar a página. */
  async load(ids: ModelId[], onReady?: (id: ModelId) => void) {
    for (const id of ids) {
      await new Promise((f) => requestAnimationFrame(() => setTimeout(f, 0)));
      if (this.watches.has(id)) continue;
      const w = buildWatch(id, this.hi);
      w.root.visible = false;
      this.scene.add(w.root);
      this.watches.set(id, w);
      this.dirty = true;
      onReady?.(id);
    }
  }

  engrave(id: ModelId, n: number, text: string) { this.watches.get(id)?.engrave(n, text); this.dirty = true; }

  add(el: HTMLElement, frame: View["frame"], drag: boolean) {
    const v: View = { el, frame, yaw: 0, pitch: 0, ty: 0, tp: 0, born: 0 };
    this.views.add(v);
    let from: [number, number, number, number] | null = null;
    const down = (e: PointerEvent) => { from = [e.clientX, e.clientY, v.ty, v.tp]; el.setPointerCapture(e.pointerId); };
    const mv = (e: PointerEvent) => {
      if (!from) return;
      v.ty = from[2] + (e.clientX - from[0]) * 0.009;
      v.tp = Math.max(-0.9, Math.min(0.9, from[3] + (e.clientY - from[1]) * 0.006));
    };
    const up = () => { from = null; v.ty = Math.round(v.ty / (Math.PI * 2)) * Math.PI * 2 * 0; v.tp = 0; };
    if (drag) {
      el.addEventListener("pointerdown", down); el.addEventListener("pointermove", mv);
      el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    }
    return () => {
      this.views.delete(v);
      el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", mv);
      el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up);
    };
  }

  start() {
    const loop = (now: number) => { this.raf = requestAnimationFrame(loop); this.render(now); };
    this.raf = requestAnimationFrame(loop);
  }

  /** Parado, só acompanha o segundeiro (8 vezes por segundo); em movimento, desenha todo quadro. */
  private shouldDraw(now: number) {
    let sig = `${this.night.toFixed(3)}|${this.sx.toFixed(3)}|${this.sy.toFixed(3)}`;
    let fresh = false, moving = false;
    for (const v of this.views) {
      const b = v.el.getBoundingClientRect();
      if (b.bottom < -40 || b.top > this.H + 40) continue;
      sig += `|${b.top.toFixed(1)},${b.height | 0},${v.yaw.toFixed(3)},${v.pitch.toFixed(3)}`;
      if (Math.abs(v.ty - v.yaw) > 0.002 || Math.abs(v.tp - v.pitch) > 0.002) moving = true;
      if (!v.born || now - v.born < 4000) fresh = true;
      const pin = v.el.dataset.track && v.el.closest("[data-pin]");
      if (pin) sig += pin.getBoundingClientRect().top.toFixed(1);
    }
    const active = this.dirty || fresh || moving || sig !== this.sig;
    this.sig = sig; this.dirty = false;
    if (!active && now - this.drawn < 120) return false;
    // placa fraca: baixa a resolução aos poucos até o movimento ficar fluido
    const gap = now - this.drawn;
    if (active && gap < 250) {
      this.slow = this.slow * 0.9 + gap * 0.1;
      if (this.slow > 27 && this.quality > 0.55) { this.quality *= 0.86; this.slow = 16; this.resize(); }
    }
    this.drawn = now;
    return true;
  }

  private render(now: number) {
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0.016);
    this.last = now;
    const ease = (r: number) => 1 - Math.exp(-dt * r);
    this.night += (this.nightTarget - this.night) * (this.still ? 1 : ease(4.5));
    this.sx += (this.px - this.sx) * ease(3); this.sy += (this.py - this.sy) * ease(3);

    if (!this.shouldDraw(now)) return;
    this.r.setScissor(0, 0, this.W, this.H);
    this.r.setViewport(0, 0, this.W, this.H);
    this.r.clear();
    this.r.autoClear = false;
    const ms = viennaMs();

    for (const v of this.views) {
      const b = v.el.getBoundingClientRect();
      if (b.bottom < -40 || b.top > this.H + 40 || b.width < 2 || b.height < 2) continue;
      if (!v.born) v.born = now;
      const sticky = v.el.dataset.track ? v.el.closest<HTMLElement>("[data-pin]")!.getBoundingClientRect() : null;
      const p = sticky ? Math.min(1, Math.max(0, -sticky.top / (sticky.height - this.H))) : (this.H - b.top) / (this.H + b.height);
      const f = v.frame({ w: b.width, h: b.height, p, t: (now - v.born) / 1000, mobile: b.width < 760 });
      v.yaw += (v.ty - v.yaw) * ease(7); v.pitch += (v.tp - v.pitch) * ease(7);

      const light = f.light * (1 - this.night);
      const lume = Math.max(f.lume, this.night);
      this.scene.environment = f.day ? this.dayEnv : this.nightEnv;
      this.scene.environmentIntensity = 0.012 + light * 1.0;
      this.key.intensity = (f.day ? 1.6 : 2.6) * light;
      const e = (f.env ?? 0) + (this.still ? 0 : this.sx * 0.35);
      this.scene.environmentRotation.set(this.still ? 0 : this.sy * 0.16, e, 0);

      this.r.setViewport(b.left, this.H - b.bottom, b.width, b.height);
      const x0 = Math.max(0, b.left), y0 = Math.max(0, this.H - b.bottom);
      this.r.setScissor(x0, y0, Math.min(this.W, b.right) - x0, Math.min(this.H, this.H - b.top) - y0);
      this.cam.aspect = b.width / b.height;
      this.cam.updateProjectionMatrix();
      const unit = VISIBLE / b.height;
      this.r.clearDepth();

      for (const it of f.items) {
        const w = this.watches.get(it.watch);
        if (!w) continue;
        for (const o of this.watches.values()) o.root.visible = o === w;
        const s = (it.size * unit) / 3.9;
        w.root.scale.setScalar(s);
        w.root.position.set((it.x - 0.5) * b.width * unit, (0.5 - it.y) * b.height * unit, 0);
        w.root.rotation.set(it.rx + v.pitch + (this.still ? 0 : this.sy * 0.07), it.ry + v.yaw + (this.still ? 0 : this.sx * 0.1), it.rz ?? 0);
        w.strapLoop.visible = (it.strap ?? "loop") === "loop";
        w.strapFlat.visible = it.strap === "flat";
        const ex = it.explode ?? 0;
        w.layers.crystal.position.z = ex * 3.45; w.layers.bezel.position.z = ex * 2.55; w.layers.hands.position.z = ex * 1.02;
        w.layers.dial.position.z = ex * 0.12; w.layers.movement.position.z = -ex * 0.85; w.layers.back.position.z = -ex * 1.75;
        w.setTime(it.time ?? ms);
        w.setLume(lume);
        // sombra acompanha o tamanho e a posição do relógio
        const c = this.key.shadow.camera, q = 3.4 * s;
        c.left = c.bottom = -q; c.right = c.top = q; c.updateProjectionMatrix();
        this.key.target.position.copy(w.root.position);
        this.key.position.copy(w.root.position).add(new THREE.Vector3(-3.5, 6, 9));
        this.r.render(this.scene, this.cam);
        if (f.anchors) {
          w.root.updateMatrixWorld();
          f.anchors((["crystal", "bezel", "hands", "dial", "movement", "back"] as const).map((k) => {
            const z = { crystal: 0.4, bezel: 0.1, hands: 0.24, dial: 0.1, movement: -0.2, back: -0.44 }[k];
            const r = { crystal: 1.5, bezel: 2.32, hands: 0.3, dial: 1.5, movement: 1.48, back: 1.7 }[k];
            const pt = w.layers[k].localToWorld(new THREE.Vector3(r, 0, z)).project(this.cam);
            return { x: (pt.x * 0.5 + 0.5) * b.width, y: (0.5 - pt.y * 0.5) * b.height };
          }));
        }
      }
    }
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    removeEventListener("resize", this.resize); removeEventListener("pointermove", this.move);
    this.r.dispose();
  }
}
