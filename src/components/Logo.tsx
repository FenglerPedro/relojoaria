"use client";
import { useEffect, useState } from "react";
import { viennaMs } from "@/watch/time";

/* Doze quadrados no perímetro de uma grade 4×4. Cada um cobre exatamente 30° do mostrador: uma hora. */
const CELLS = [[2, 0], [3, 0], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [0, 3], [0, 2], [0, 1], [0, 0], [1, 0]];

export function useVienna() {
  const [ms, set] = useState<number | null>(null);
  useEffect(() => {
    const f = () => set(viennaMs());
    f();
    const id = setInterval(f, 1000);
    return () => clearInterval(id);
  }, []);
  return ms;
}

export function Mark({ className }: { className?: string }) {
  const ms = useVienna();
  const h = ms === null ? -1 : Math.floor(ms / 3600000) % 12;
  return (
    <svg viewBox="0 0 38 38" className={`marca ${className ?? ""}`} aria-hidden="true">
      {CELLS.map(([x, y], i) => <rect key={i} x={x * 10} y={y * 10} width="8" height="8" className={i === h ? "acesa" : ""} />)}
    </svg>
  );
}

export function ViennaClock() {
  const ms = useVienna();
  if (ms === null) return <span className="hora">--:--</span>;
  const p = (n: number) => String(Math.floor(n)).padStart(2, "0");
  return <span className="hora">{p(ms / 3600000)}:{p((ms / 60000) % 60)}</span>;
}
