"use client";
import { useEffect, useState } from "react";
import { Mark } from "./Logo";
import { stageReady } from "./Stage";

const EVT = "aurach:luz";
export function toggleLight() {
  const night = document.documentElement.toggleAttribute("data-noite");
  stageReady.then((s) => { s.nightTarget = night ? 1 : 0; });
  window.dispatchEvent(new Event(EVT));
}
export function useNight() {
  const [n, set] = useState(false);
  useEffect(() => {
    const f = () => set(document.documentElement.hasAttribute("data-noite"));
    window.addEventListener(EVT, f);
    return () => window.removeEventListener(EVT, f);
  }, []);
  return n;
}

export function LightSwitch() {
  const night = useNight();
  return (
    <button type="button" role="switch" aria-checked={!night} aria-label="Luz" className="chave" onClick={toggleLight}>
      <span aria-hidden="true">Luz</span><i aria-hidden="true" />
    </button>
  );
}
export function LightLink() {
  const night = useNight();
  return <button type="button" className="textual" onClick={toggleLight}>{night ? "Acender a luz" : "Apagar a luz"}</button>;
}

export function Header() {
  useEffect(() => {
    const els = [...document.querySelectorAll<HTMLElement>("[data-claro]")];
    const f = () => {
      const on = els.some((e) => { const b = e.getBoundingClientRect(); return b.top + b.height * 0.24 < 36 && b.bottom > 36; });
      document.documentElement.toggleAttribute("data-topo-claro", on);
      document.documentElement.toggleAttribute("data-rolou", scrollY > 40);
    };
    f();
    addEventListener("scroll", f, { passive: true });
    return () => removeEventListener("scroll", f);
  }, []);
  return (
    <header className="topo">
      <a href="#inicio" className="assinatura" aria-label="Aurach Wien, início"><Mark /><b>Aurach</b></a>
      <nav aria-label="Principal">
        <a href="#modelos">Modelos</a><a href="#calibre">Calibre</a><a href="#perguntas">Perguntas</a>
      </nav>
      <LightSwitch />
      <a href="#reserva" className="botao pequeno">Reservar</a>
    </header>
  );
}
