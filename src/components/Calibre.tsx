"use client";
import { useRef } from "react";
import { VIEWS } from "@/watch/views";
import { WatchView } from "./Stage";

const PARTS = [
  ["Safira abaulada", "Antirreflexo nas duas faces"],
  ["Caixa e aro", "Sessenta quadrados por volta"],
  ["Ponteiros", "Massa luminosa âmbar"],
  ["Mostrador", "Cortado a fio"],
  ["Calibre A.12", "72 horas de reserva, 23 rubis"],
  ["Fundo", "Número e gravação"],
];

export function Calibre() {
  const refs = useRef<(HTMLLIElement | null)[]>([]);
  return (
    <section id="calibre" className="calibre" data-pin>
      <div className="preso">
        <WatchView track drag={false} label="Relógio Morgen desmontado em seis camadas"
          frame={(c) => {
            const f = VIEWS.calibre(c);
            const show = Math.min(1, Math.max(0, (c.p - 0.34) / 0.2));
            f.anchors = (pts) => {
              const lx = c.mobile ? c.w * 0.68 : Math.max(c.w * 0.8, Math.max(...pts.map((q) => q.x)) + 40);
              pts.forEach((q, i) => {
                const el = refs.current[i];
                if (!el) return;
                el.style.transform = `translate(${lx}px, ${q.y}px)`;
                el.style.opacity = String(show);
                el.style.setProperty("--fio", `${Math.max(0, lx - q.x - 10)}px`);
              });
            };
            return f;
          }} />
        <div className="texto">
          <h2>Seis camadas e um pouco de luz entre elas.</h2>
          <p>O Calibre A.12 é montado duas vezes: uma para regular, outra depois de polir cada peça. São onze semanas por relógio, com o mesmo relojoeiro do começo ao fim.</p>
        </div>
        <ul className="camadas">
          {PARTS.map(([t, d], i) => <li key={t} ref={(e) => { refs.current[i] = e; }}><b>{t}</b><span>{d}</span></li>)}
        </ul>
      </div>
    </section>
  );
}
