import { ButtonLink } from "@/components/ui";
import post from "../../../post.webp";

export default function Home() {
  return (
    <main id="conteudo">
      <section className="hero container">
        <div className="hero__copy">
          <span className="eyebrow"><span className="eyebrow__line" /> Feito para presentear</span>
          <h1>Pequenos detalhes,<br /><em>grandes afetos.</em></h1>
          <p>Canecas personalizadas e kits cheios de significado para transformar momentos simples em lembranças especiais.</p>
          <div className="hero__actions"><ButtonLink href="/produtos">Conhecer os produtos <span aria-hidden="true">↗</span></ButtonLink></div>
          <div className="hero__footnote"><span aria-hidden="true">✳</span> Um presente com a sua história</div>
        </div>
        <div className="hero__visual">
          <div className="hero__image-frame"><img src={post.src} alt="Apresentação da Luckê com logo e folhagens." /></div>
          <div className="hero__caption"><span>Feito com carinho</span><span>AFETO EM CADA DETALHE</span></div>
        </div>
      </section>
      <section className="intro-band" aria-label="Nossa essência">
        <div className="container intro-band__inner">
          <span className="intro-band__icon" aria-hidden="true">✳</span>
          <p>Presentear é uma forma de <em>cuidar.</em></p>
          <span className="intro-band__side">A ESSÊNCIA LUCKÊ</span>
        </div>
      </section>
      <section className="section container">
        <div className="section-heading">
          <div><span className="eyebrow">Para momentos especiais</span><h2>Um toque de carinho em cada <em>detalhe.</em></h2></div>
          <p>Escolha um presente e conte para nós como deixá-lo ainda mais especial.</p>
        </div>
        <ButtonLink variant="secondary" href="/produtos">Explorar o catálogo <span aria-hidden="true">↗</span></ButtonLink>
      </section>
    </main>
  );
}
