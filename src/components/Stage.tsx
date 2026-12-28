"use client";
import { useEffect, useRef } from "react";
import { Stage } from "@/watch/stage";
import { setDisplayFont } from "@/watch/models";
import { VIEWS, type ViewName } from "@/watch/views";
import type { Frame, ViewCtx } from "@/watch/stage";

let resolve: (s: Stage) => void;
export const stageReady: Promise<Stage> = new Promise((r) => (resolve = r));

export function StageCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let stage: Stage | null = null, dead = false;
    (async () => {
      const font = getComputedStyle(document.documentElement).getPropertyValue("--display").trim() || "serif";
      await document.fonts.load(`40px ${font}`).catch(() => {});
      if (dead) return;
      setDisplayFont(font);
      try { stage = new Stage(ref.current!); } catch { document.documentElement.dataset.no3d = ""; return; }
      await stage.load(["abend"]);
      if (dead) return;
      if (process.env.NODE_ENV === "development") Object.assign(window, { palco: stage });
      resolve(stage);
      stage.start();
      // os outros dois esperam a abertura terminar, ou o primeiro scroll
      if (scrollY < 40) await new Promise<void>((ok) => {
        setTimeout(ok, 4500);
        addEventListener("scroll", () => ok(), { once: true, passive: true });
      });
      if (dead) return;
      await stage.load(["mitternacht", "morgen"]);
      window.dispatchEvent(new Event("aurach:pronto"));
    })();
    return () => { dead = true; stage?.dispose(); };
  }, []);
  return <canvas ref={ref} className="palco" aria-hidden="true" />;
}

export function WatchView({ view, frame, className = "", label, track, drag = true }: {
  view?: ViewName; frame?: (c: ViewCtx) => Frame; className?: string; label: string; track?: boolean; drag?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const fn = useRef(frame);
  fn.current = frame;
  useEffect(() => {
    let off: (() => void) | undefined, dead = false;
    stageReady.then((s) => { if (!dead) off = s.add(ref.current!, (c) => (fn.current ? fn.current(c) : VIEWS[view!](c)), drag); });
    return () => { dead = true; off?.(); };
  }, [view, drag]);
  return <div ref={ref} className={`vista ${drag ? "gira" : ""} ${className}`} role="img" aria-label={label} data-track={track ? "1" : undefined} />;
}
