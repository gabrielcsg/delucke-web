"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import post from "../post.webp";
import { Badge, Button, ButtonLink, InputField, Navigation, ProductCard } from "./components/ui";

const colors = [
  { name: "Verde profundo", value: "#0B3D40", color: "var(--color-ink)" },
  { name: "Verde de ação", value: "#204C4F", color: "var(--color-brand)" },
  { name: "Verde folha", value: "#808C6C", color: "var(--color-leaf)" },
  { name: "Oliva suave", value: "#A1A682", color: "var(--color-olive)" },
  { name: "Sálvia clara", value: "#D3D4C4", color: "var(--color-sage)" },
  { name: "Fundo quente", value: "#F7F3EE", color: "var(--color-cream)" },
];

const navigationItems = [
  { href: "#identidade", label: "Identidade" },
  { href: "#componentes", label: "Componentes" },
  { href: "#produtos", label: "Produtos" },
];

export default function App() {
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
  }

  return (
    <>
      <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
      <header className="site-header">
        <div className="site-header__inner container">
          <a className="brand-name" href="#inicio" aria-label="Luckê, início">Luckê<span>.</span></a>
          <Navigation label="Navegação principal" items={navigationItems} />
          <span className="header-note">Design system <span>•</span> 01</span>
        </div>
      </header>

      <main id="conteudo">
        <section className="hero container" id="inicio">
          <div className="hero__copy">
            <span className="eyebrow"><span className="eyebrow__line" /> Identidade visual Luckê</span>
            <h1>Pequenos detalhes,<br /><em>grandes afetos.</em></h1>
            <p>Uma identidade acolhedora para celebrar o cuidado que existe em cada presente.</p>
            <div className="hero__actions">
              <ButtonLink href="#componentes">Explorar componentes <span aria-hidden="true">↗</span></ButtonLink>
              <a className="text-link" href="#identidade">Conhecer a identidade <span aria-hidden="true">↓</span></a>
            </div>
            <div className="hero__footnote"><span aria-hidden="true">✳</span> Feito para momentos especiais</div>
          </div>
          <div className="hero__visual">
            <div className="hero__image-frame"><img src={post.src} alt="Post de apresentação da Luckê, com logo, folhagens e mensagem de boas-vindas." /></div>
            <div className="hero__caption"><span>01 / A essência da marca</span><span>AFETO EM CADA DETALHE</span></div>
          </div>
        </section>

        <section className="intro-band" aria-label="Essência da marca">
          <div className="container intro-band__inner">
            <span className="intro-band__icon" aria-hidden="true">✳</span>
            <p>Uma marca que transforma rotinas simples em <em>momentos especiais.</em></p>
            <span className="intro-band__side">A ESSÊNCIA LUCKÊ</span>
          </div>
        </section>

        <section className="section container" id="identidade">
          <div className="section-heading">
            <div><span className="eyebrow">01 / Identidade</span><h2>As cores do <em>cuidado.</em></h2></div>
            <p>Uma paleta inspirada na identidade existente: verdes naturais, tons suaves e um fundo que acolhe.</p>
          </div>
          <div className="color-grid">
            {colors.map((color) => (
              <div className="color-card" key={color.value}>
                <div className="color-card__swatch" style={{ backgroundColor: color.color }} />
                <strong>{color.name}</strong><span>{color.value}</span>
              </div>
            ))}
          </div>
          <p className="section-note">Cores amostradas do post de referência; os valores podem variar devido à compressão da imagem.</p>
        </section>

        <section className="components-section" id="componentes">
          <div className="container section">
            <div className="section-heading">
              <div><span className="eyebrow">02 / Componentes</span><h2>Detalhes que fazem <em>sentido.</em></h2></div>
              <p>Elementos simples e consistentes para uma experiência intuitiva, do primeiro clique ao presente.</p>
            </div>
            <div className="component-grid">
              <div className="showcase-card">
                <div className="showcase-card__heading"><span className="eyebrow">Interação</span><span>01</span></div>
                <h3>Botões e estados</h3>
                <p>Ações claras, com formas suaves e foco visível.</p>
                <div className="button-examples">
                  <Button>Botão principal <span aria-hidden="true">↗</span></Button>
                  <Button variant="secondary">Botão secundário</Button>
                  <Button variant="ghost">Botão discreto</Button>
                  <Button disabled>Indisponível</Button>
                </div>
              </div>
              <div className="showcase-card">
                <div className="showcase-card__heading"><span className="eyebrow">Formulário</span><span>02</span></div>
                <h3>Um toque pessoal</h3>
                <p>Campos legíveis, com orientações próximas à ação.</p>
                <form className="example-form" onSubmit={handleSubmit} onChange={() => setSubmitted(false)}>
                  <InputField id="nome" label="Seu nome (obrigatório)" placeholder="Como podemos chamar você?" autoComplete="name" required />
                  <InputField id="mensagem" label="Mensagem para o presente" placeholder="Escreva algo especial" hint="Este formulário é apenas uma demonstração." />
                  <Button type="submit" variant="secondary">Experimentar formulário <span aria-hidden="true">↗</span></Button>
                  {submitted && <p className="form-feedback" role="status">Exemplo concluído. Nenhuma informação foi enviada.</p>}
                </form>
              </div>
              <div className="showcase-card showcase-card--wide">
                <div><div className="showcase-card__heading"><span className="eyebrow">Sinalização</span><span>03</span></div><h3>Informação com clareza</h3><p>Cor e texto trabalham juntos para comunicar cada estado.</p></div>
                <div className="badge-examples">
                  <Badge>Personalizável</Badge><Badge tone="success">Disponível</Badge><Badge tone="warning">Atenção</Badge><Badge tone="error">Erro</Badge><Badge tone="info">Informação</Badge>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section container" id="produtos">
          <div className="section-heading">
            <div><span className="eyebrow">03 / Aplicação</span><h2>Presentear é uma forma de <em>cuidar.</em></h2></div>
            <p>Exemplos de cartões para a loja. Os espaços reservados devem receber fotografias reais dos produtos.</p>
          </div>
          <div className="product-grid">
            <ProductCard category="Para todos os dias" name="Caneca personalizada" description="Um detalhe único para acompanhar momentos especiais." href="#sobre" />
            <ProductCard category="Para celebrar" name="Kit festivo" description="Uma composição cheia de carinho para surpreender." href="#sobre" />
            <aside className="product-message"><span className="eyebrow">Feito com afeto</span><span className="product-message__icon" aria-hidden="true">✳</span><p>O especial mora nos <em>pequenos detalhes.</em></p><a className="text-link" href="#sobre">Sobre esta vitrine <span aria-hidden="true">↗</span></a></aside>
          </div>
        </section>
      </main>
      <footer className="footer" id="sobre">
        <div className="container footer__inner">
          <div><span className="footer__brand">Luckê<span>.</span></span><p>Pequenos detalhes, grandes afetos.</p></div>
          <p>Vitrine demonstrativa do design system.<br />Não é uma loja em funcionamento.</p>
          <a href="#inicio">Voltar ao início ↑</a>
        </div>
      </footer>
    </>
  );
}
