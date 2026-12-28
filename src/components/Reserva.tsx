"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { MODELS, TOTAL } from "@/watch/catalog";
import type { ModelId } from "@/watch/models";
import { stageReady, WatchView } from "./Stage";

const EVT = "aurach:modelo";
export function PickModel({ id, children }: { id: ModelId; children: React.ReactNode }) {
  return <a href="#reserva" className="botao" onClick={() => window.dispatchEvent(new CustomEvent(EVT, { detail: id }))}>{children}</a>;
}

const ERROS: Record<string, string> = {
  numero_ocupado: "Alguém reservou esse número agora há pouco. Escolha outro e envie de novo.",
  email_repetido: "Este e-mail já tem um número neste modelo. Você pode reservar em outro modelo.",
  dados_invalidos: "Confira o nome e o e-mail e envie de novo.",
  falha: "A reserva não foi gravada. Verifique sua conexão e tente de novo em instantes.",
};

export function Reserva() {
  const [model, setModel] = useState<ModelId>("abend");
  const [num, setNum] = useState(27);
  const [text, setText] = useState("");
  const [taken, setTaken] = useState<Set<number>>(new Set());
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const grid = useRef<HTMLDivElement>(null);
  const done = useRef<HTMLHeadingElement>(null);
  const nome = MODELS.find((m) => m.id === model)!.nome;

  useEffect(() => {
    const f = (e: Event) => { setModel((e as CustomEvent<ModelId>).detail); setState("idle"); };
    window.addEventListener(EVT, f);
    return () => window.removeEventListener(EVT, f);
  }, []);

  const refresh = useCallback(async (m: ModelId) => {
    try {
      const r = await fetch(`/api/reservas?modelo=${m}`);
      if (!r.ok) return new Set<number>();
      return new Set<number>((await r.json()).ocupados);
    } catch { return new Set<number>(); }
  }, []);

  useEffect(() => {
    let live = true;
    refresh(model).then((s) => {
      if (!live) return;
      setTaken(s);
      setNum((n) => { if (!s.has(n)) return n; for (let i = 1; i <= TOTAL; i++) if (!s.has(i)) return i; return n; });
    });
    return () => { live = false; };
  }, [model, refresh]);

  useEffect(() => {
    const draw = () => stageReady.then((s) => s.engrave(model, num, text));
    draw();
    window.addEventListener("aurach:pronto", draw);
    return () => window.removeEventListener("aurach:pronto", draw);
  }, [model, num, text]);

  const keys = (e: KeyboardEvent) => {
    const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 12, ArrowUp: -12 }[e.key];
    if (!d) return;
    e.preventDefault();
    let n = num + d;
    while (n >= 1 && n <= TOTAL && taken.has(n)) n += d;
    if (n < 1 || n > TOTAL) return;
    setNum(n);
    grid.current?.querySelector<HTMLElement>(`[data-n="${n}"]`)?.focus();
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setState("sending"); setError("");
    let status = "falha";
    try {
      const r = await fetch("/api/reservas", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ modelo: model, numero: num, gravacao: text, nome: fd.get("nome"), email: fd.get("email"), site: fd.get("site") }),
      });
      status = (await r.json()).status ?? "falha";
    } catch { /* mantém "falha" */ }
    if (status === "ok") { setState("done"); setTimeout(() => done.current?.focus(), 0); return; }
    setState("idle"); setError(ERROS[status] ?? ERROS.falha);
    if (status === "numero_ocupado") setTaken(await refresh(model));
  };

  const again = async () => {
    const next = MODELS[(MODELS.findIndex((m) => m.id === model) + 1) % MODELS.length].id;
    setText(""); setModel(next); setState("idle");
  };

  return (
    <div className="mesa">
      <div className="peca">
        <WatchView label={`Fundo do ${nome} gravado com o número ${num} de ${TOTAL}${text ? ` e o texto ${text}` : ""}`}
          frame={({ w, h, mobile }) => ({ light: 1, lume: 0, env: 0.5 + num * 0.03, items: [{ watch: model, size: Math.min(w * 0.72, h * (mobile ? 0.8 : 0.62)), x: 0.5, y: 0.5, rx: 0.12, ry: Math.PI - 0.2, rz: 0, strap: "flat" }] })} />
        <p className="legenda">É assim que o fundo do seu {nome} sai da oficina. Arraste para girar.</p>
      </div>

      {state === "done" ? (
        <div className="feito">
          <h3 ref={done} tabIndex={-1}>O nº {num} do {nome} está no seu nome.</h3>
          <p>Ele fica guardado até as vendas abrirem, em 20 de março de 2027, às 21h25 de Viena. Se você não confirmar em 14 dias depois disso, o número volta para o livro.</p>
          <button type="button" className="botao" onClick={again}>Reservar em outro modelo</button>
        </div>
      ) : (
        <form onSubmit={submit}>
          <fieldset className="modelos-escolha">
            <legend>Modelo</legend>
            <div>
              {MODELS.map((m) => (
                <label key={m.id}><input type="radio" name="modelo" checked={model === m.id} onChange={() => setModel(m.id)} /><span>{m.nome}<small>{m.preco}</small></span></label>
              ))}
            </div>
          </fieldset>

          <div className="numero">
            <div className="linha"><span id="rot-num">Número da peça</span><output>{String(num).padStart(3, "0")}<small> de {TOTAL}</small></output></div>
            <div ref={grid} className="grade" role="radiogroup" aria-labelledby="rot-num" onKeyDown={keys}>
              {Array.from({ length: TOTAL }, (_, i) => i + 1).map((n) => (
                <button key={n} type="button" role="radio" data-n={n} aria-checked={n === num} tabIndex={n === num ? 0 : -1}
                  disabled={taken.has(n)} aria-label={taken.has(n) ? `${n}, reservado` : String(n)} onClick={() => setNum(n)}>{n}</button>
              ))}
            </div>
            {taken.size > 0 && <p className="nota">{taken.size === 1 ? "1 número já reservado" : `${taken.size} números já reservados`} no {nome}.</p>}
          </div>

          <label className="campo"><span>Gravação no fundo <small>opcional, até 14 letras</small></span>
            <input type="text" maxLength={14} value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" placeholder="Iniciais, data ou nome" /></label>
          <div className="dupla">
            <label className="campo"><span>Seu nome</span><input type="text" name="nome" required minLength={2} maxLength={80} autoComplete="name" /></label>
            <label className="campo"><span>E-mail</span><input type="email" name="email" required maxLength={160} autoComplete="email" /></label>
          </div>
          <label className="mel" aria-hidden="true">Site<input type="text" name="site" tabIndex={-1} autoComplete="off" /></label>

          {error && <p className="erro" role="alert">{error}</p>}
          <button className="botao grande" disabled={state === "sending"}>{state === "sending" ? "Reservando…" : `Reservar o nº ${num} do ${nome}`}</button>
          <p className="nota">Sem pagamento e sem compromisso. A Aurach é uma marca fictícia: seu cadastro só demonstra a lista de espera e nenhum relógio será vendido.</p>
        </form>
      )}
    </div>
  );
}
