import type { Metadata } from "next";
import { ProductCard } from "@/components/ui";
import { ProductPrice } from "@/components/product-summary";
import { getCatalog } from "@/services/catalog";

export const metadata: Metadata = { title: "Produtos", description: "Explore os presentes personalizados da Luckê." };

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ categoria?: string; busca?: string }> }) {
  const { categoria = "", busca = "" } = await searchParams;
  const { products, categories } = await getCatalog();
  const search = busca.trim().toLocaleLowerCase("pt-BR");
  const category = categories.find((entry) => entry.slug === categoria);
  const filtered = products.filter((product) =>
    (!categoria || product.category_id === category?.id) &&
    (!search || `${product.name} ${product.description}`.toLocaleLowerCase("pt-BR").includes(search)),
  );
  return (
    <main id="conteudo" className="container section">
      <div className="section-heading">
        <div><span className="eyebrow">Feito com carinho</span><h1 className="font-display mt-3 text-5xl">Encontre um presente <em>especial.</em></h1></div>
        <p>Escolha um detalhe cheio de significado para alguém especial.</p>
      </div>
      <form className="catalog-filters" action="/produtos">
        <div className="field"><label htmlFor="busca">Buscar produto</label><input id="busca" name="busca" type="search" defaultValue={busca} placeholder="O que você procura?" /></div>
        <div className="field"><label htmlFor="categoria">Categoria</label><select id="categoria" name="categoria" defaultValue={categoria}><option value="">Todas as categorias</option>{categories.map((entry) => <option value={entry.slug} key={entry.id}>{entry.name}</option>)}</select></div>
        <button className="button button--primary" type="submit">Filtrar</button>
        {(categoria || busca) && <a className="text-link" href="/produtos">Limpar filtros</a>}
      </form>
      <p className="my-6 text-sm text-muted" role="status">{filtered.length} {filtered.length === 1 ? "produto encontrado" : "produtos encontrados"}</p>
      {filtered.length === 0 ? <div className="showcase-card"><p>{products.length ? "Nenhum produto encontrado. Tente alterar os filtros." : "O catálogo ainda não possui produtos disponíveis."}</p></div> :
        <div className="product-grid">{filtered.map((product) => {
          const itemCategory = categories.find((entry) => entry.id === product.category_id);
          return <ProductCard key={product.id} category={itemCategory?.name ?? "Presentes"} name={product.name} description={product.description} href={`/produtos/${product.slug}`}
            priceContent={<ProductPrice basePriceCents={product.price_cents} priceCents={product.price_cents} compareAtPriceCents={product.compare_at_price_cents} />}
            {...(product.image_url && product.image_alt ? { image: { src: product.image_url, alt: product.image_alt } } : {})} />;
        })}</div>}
    </main>
  );
}
