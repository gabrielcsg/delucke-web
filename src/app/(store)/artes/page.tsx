import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui";
import { getArts } from "@/services/catalog";

export const metadata: Metadata = {
  title: "Artes",
  description: "Conheça as artes da Luckê para canecas personalizadas e kits de presente.",
};

export default async function ArtsPage() {
  const arts = await getArts();
  return (
    <main id="conteudo" className="container section">
      <div className="section-heading">
        <div><span className="eyebrow">Sua inspiração</span><h1 className="font-display text-5xl mt-3">Catálogo de <em>artes.</em></h1></div>
        <p>Conheça nossas artes. A escolha é feita no produto, onde você encontra as opções disponíveis para aquela caneca ou kit.</p>
      </div>
      {arts.length === 0 ? <div className="showcase-card"><p>O catálogo ainda não possui artes disponíveis.</p></div> :
        <div className="product-grid">{arts.map((art) => <article className="product-card" key={art.id}>
          <div className="product-card__image">{art.image_url ? <img src={art.image_url} alt={art.image_alt ?? art.name} /> : <span>Prévia indisponível</span>}</div>
          <div className="product-card__body"><h2 className="font-display text-2xl">{art.name}</h2><p>{art.description}</p></div>
        </article>)}</div>}
      <ButtonLink className="mt-6" href="/produtos">Escolher um produto</ButtonLink>
    </main>
  );
}
