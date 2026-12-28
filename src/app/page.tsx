import { Calibre } from "@/components/Calibre";
import { Header, LightLink } from "@/components/Header";
import { Mark, ViennaClock } from "@/components/Logo";
import { PickModel, Reserva } from "@/components/Reserva";
import { StageCanvas, WatchView } from "@/components/Stage";
import { MODELS } from "@/watch/catalog";

const FAQ = [
  ["Preciso pagar para reservar um número?", "Não. A reserva é gratuita e só segura o número no seu nome. O pagamento acontece depois de 20 de março, se você decidir ficar com o relógio."],
  ["Posso trocar de número ou desistir?", "Pode desistir quando quiser: basta não confirmar a compra nos 14 dias depois da abertura, e o número volta para o livro. Para ter outro número, reserve em um segundo modelo."],
  ["Quando o relógio chega?", "Cada peça leva onze semanas para ser montada, na ordem em que as compras são confirmadas. As primeiras saem de Viena em junho de 2027."],
  ["O brilho no escuro dura quanto?", "Dez minutos de luz bastam para cerca de oito horas de leitura. Ele vai perdendo força aos poucos, como uma vela."],
];

export default function Page() {
  return (
    <>
      <div className="breu" aria-hidden="true" />
      <StageCanvas />
      <Header />
      <main>
        <section id="inicio" className="inicio">
          <WatchView view="hero" label="Relógio Aurach Abend, caixa em ouro rosa e mostrador castanho, marcando a hora atual de Viena" />
          <div className="texto">
            <h1>Três relógios para a hora em que a luz vai embora.</h1>
            <p>Nachtwerk é a nova linha da Aurach, de Viena. São 144 peças de cada modelo, e você escolhe o número da sua antes do lançamento, em 20 de março de 2027.</p>
            <div className="acoes"><a href="#reserva" className="botao grande">Escolher meu número</a><LightLink /></div>
          </div>
          <p className="agora">Em Viena são <ViennaClock />, a hora que este relógio marca.</p>
        </section>

        <section className="casa">
          <div className="texto">
            <h2>A cor vem de uma avenida de castanheiros.</h2>
            <p>A Hauptallee corta o Prater, em Viena, por mais de quatro quilômetros em linha reta, com castanheiros dos dois lados. À noite ela fica quase sem luz. Foi andando por ali que desenhamos a linha Nachtwerk: castanho, preto e o pouco que ainda brilha.</p>
            <p>Os quadrados vêm da mesma cidade. Por volta de 1900, Josef Hoffmann desenhava cadeiras, cestos e talheres sobre uma grade de quadradinhos. A nossa tem doze.</p>
          </div>
          <figure>
            <Mark />
            <figcaption>Doze quadrados, doze horas. O aceso é a hora de agora em Viena.</figcaption>
          </figure>
        </section>

        <div id="modelos">
          {MODELS.map((m) => (
            <section key={m.id} className={`modelo ${m.id}`} data-claro={m.id === "morgen" ? "" : undefined}>
              <WatchView view={m.id} label={`Relógio ${m.nome}: ${m.specs.map((s) => s[1]).join(", ")}`} />
              <div className="texto">
                <h2>{m.nome}</h2>
                <p className="sentido">{m.sentido}</p>
                <p>{m.texto}</p>
                <dl>{m.specs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
                <div className="acoes"><PickModel id={m.id}>Reservar o {m.nome}</PickModel><span className="preco">{m.preco}</span></div>
              </div>
            </section>
          ))}
        </div>

        <Calibre />

        <section className="madrugada">
          <div className="texto">
            <h2>Três e sete da manhã, e ainda dá para ler.</h2>
            <p>A massa luminosa é âmbar, da cor de uma vela, para não acordar os olhos. Dez minutos de luz rendem cerca de oito horas de brilho.</p>
          </div>
          <WatchView view="madrugada" drag={false} label="Os três relógios no escuro, com índices e ponteiros acesos em âmbar, marcando três e sete" />
        </section>

        <section id="reserva" className="reserva">
          <div className="abre">
            <h2>Escolha o número. Ele fica gravado no fundo.</h2>
            <ol>
              <li><b>Hoje</b>Você escolhe modelo, número e gravação. Não paga nada.</li>
              <li><b>20 de março de 2027, 21h25</b>É o equinócio, quando a noite e o dia duram o mesmo. As vendas abrem primeiro para quem está no livro.</li>
              <li><b>Até 3 de abril</b>Você confirma a compra ou devolve o número.</li>
            </ol>
          </div>
          <Reserva />
        </section>

        <section id="perguntas" className="perguntas">
          <h2>Antes de reservar</h2>
          <div>{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
        </section>
      </main>
      <footer>
        <div className="fim"><Mark /><span>Aurach</span></div>
        <p>Aurach Wien e a linha Nachtwerk são fictícias, criadas para este projeto. Nenhum produto está à venda.</p>
      </footer>
    </>
  );
}
