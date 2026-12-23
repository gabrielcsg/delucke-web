import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AddToCart } from "@/components/add-to-cart";
import { formatMoney } from "@/domain/checkout";
import { getProduct } from "@/services/catalog";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  return product ? { title: product.name, description: product.description.slice(0, 160) } : { title: "Produto não encontrado" };
}

export default async function ProductPage({ params }: Props) {
  const product = await getProduct((await params).slug);
  if (!product) notFound();
  return (
    <main id="conteudo" className="container section">
      <a className="text-link mb-6" href="/produtos">← Voltar aos produtos</a>
      <div className="product-detail">
        <div className="product-card__image rounded-card overflow-hidden">
          {product.image_url && product.image_alt ? <img src={product.image_url} alt={product.image_alt} /> : <span>Foto do produto indisponível</span>}
        </div>
        <div>
          <span className="eyebrow">Feito com carinho</span>
          <h1 className="font-display text-5xl mt-4">{product.name}</h1>
          <p className="text-muted leading-7 mt-5 whitespace-pre-line">{product.description}</p>
          <p className="font-semibold text-xl mt-6">{formatMoney(product.price_cents)}</p>
          <p className="text-muted text-sm mt-2">Entrega e pagamento a combinar.</p>
          <AddToCart product={product} />
        </div>
      </div>
    </main>
  );
}
