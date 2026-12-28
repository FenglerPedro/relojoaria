import type { Frame, ViewCtx } from "./stage";
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/* No desktop a área 3D passa 22% do fim da seção (ver .vista no CSS), para a pulseira não ser cortada. */
const EXT = 1.22;

export const VIEWS = {
  hero({ w, h, t, mobile, p }: ViewCtx): Frame {
    // abre no escuro, só com o brilho dos índices; depois a luz varre a caixa
    const on = smooth(1.1, 3.6, t);
    const drift = p * 0.5;
    return {
      light: on, lume: 1 - smooth(1.6, 3.4, t), env: -1.9 * (1 - on) + drift,
      items: [mobile
        ? { watch: "abend", size: Math.min(w * 0.68, h * 0.31), x: 0.54, y: 0.265, rx: -0.2, ry: -0.36, rz: 0.1 }
        : { watch: "abend", size: Math.min((h / EXT) * 0.74, w * 0.44), x: 0.71, y: 0.51 / EXT, rx: -0.3 + p * 0.1, ry: -0.42 + p * 0.2, rz: 0.12 }],
    };
  },
  abend({ w, h, p, mobile }: ViewCtx): Frame {
    return { light: 1, lume: 0, env: (p - 0.5) * 2.2, items: [mobile
      ? { watch: "abend", size: w * 0.7, x: 0.5, y: 0.43, rx: -0.2, ry: 0.5 - p * 0.5, rz: -0.08 }
      : { watch: "abend", size: Math.min((h / EXT) * 0.68, w * 0.4), x: 0.29, y: 0.5 / EXT, rx: -0.22, ry: 0.85 - p * 0.75, rz: -0.1 }] };
  },
  mitternacht({ w, h, p, mobile }: ViewCtx): Frame {
    return { light: 0.95, lume: 0.12, env: (p - 0.5) * 2.2 + 0.4, items: [mobile
      ? { watch: "mitternacht", size: w * 0.74, x: 0.5, y: 0.43, rx: -0.3, ry: -0.4 + p * 0.5, rz: 0.06 }
      : { watch: "mitternacht", size: Math.min((h / EXT) * 0.98, w * 0.54), x: 0.74, y: 0.5 / EXT, rx: -0.35 + p * 0.25, ry: -0.6 + p * 0.55, rz: 0.1 }] };
  },
  morgen({ w, h, p, mobile }: ViewCtx): Frame {
    return { light: 0.95, day: true, lume: 0, env: (p - 0.5) * 1.6, items: [mobile
      ? { watch: "morgen", size: w * 0.7, x: 0.5, y: 0.43, rx: -0.34, ry: 0.35 - p * 0.5, rz: 0.2 }
      : { watch: "morgen", size: Math.min((h / EXT) * 0.72, w * 0.42), x: 0.3, y: 0.52 / EXT, rx: -0.55 + p * 0.4, ry: 0.5 - p * 0.5, rz: 0.32 - p * 0.3 }] };
  },
  calibre({ w, h, p, mobile }: ViewCtx): Frame {
    const e = smooth(0.06, 0.62, p);
    return { light: 1.5, lume: 0, env: p * 1.6 - 0.5, items: [mobile
      ? { watch: "morgen", size: w * (0.6 - 0.09 * e), x: 0.33, y: 0.64, rx: -0.35 - 0.73 * e, ry: 0, rz: 0, strap: "none", explode: e * 0.9 }
      : { watch: "morgen", size: Math.min(h * (0.62 - 0.17 * e), w * 0.38), x: 0.58, y: 0.53 + 0.07 * e, rx: -0.3 - 0.78 * e, ry: 0, rz: 0, strap: "none", explode: e }] };
  },
  madrugada({ w, h, p, mobile }: ViewCtx): Frame {
    const time = (3 * 3600 + 7 * 60) * 1000 + (performance.now() % 60000);
    const pos = mobile ? [[0.3, 0.2], [0.7, 0.5], [0.3, 0.8]] : [[0.18, 0.5], [0.5, 0.5], [0.82, 0.5]];
    const size = mobile ? Math.min(w * 0.52, h * 0.3) : Math.min(h * 0.62, w * 0.24);
    return { light: 0.045, lume: 1, env: p, items: (["abend", "mitternacht", "morgen"] as const).map((watch, i) => ({
      watch, size, x: pos[i][0], y: pos[i][1], rx: -0.12, ry: (i - 1) * -0.14, strap: "loop" as const, time,
    })) };
  },
};
export type ViewName = keyof typeof VIEWS;
