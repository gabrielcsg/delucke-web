"use client";

import { useCart } from "@/components/cart-provider";
import { Button, ButtonLink } from "@/components/ui";
import { formatMoney } from "@/domain/checkout";
import { cartItemKey } from "@/domain/catalog";
import { ConfigurationSummary, ProductPrice } from "@/components/product-summary";

export default function CartPage() {
  const { items, ready, error, updateQuantity, remove } = useCart();
  const subtotal = items.reduce((total, item) => total + item.priceCents * item.quantity, 0);
  return (
    <main id="conteudo" className="container section">
      <span className="eyebrow">Seus escolhidos</span>
      <h1 className="font-display text-5xl mt-3 mb-8">Seu <em>carrinho.</em></h1>
      {error && <p className="text-error mb-5" role="alert">{error}</p>}
      {!ready ? <p role="status">Carregando carrinho…</p> : items.length === 0 ?
        <div className="showcase-card"><p>Seu carrinho está vazio por enquanto.</p><ButtonLink className="mt-4" href="/produtos">Explorar produtos</ButtonLink></div> :
        <div className="checkout-layout">
          <div className="grid gap-4">
            {items.map((item, index) => (
              <article className="showcase-card" key={cartItemKey(item)}>
                <div className="cart-item">
                  <div className="cart-item__image">{item.imageUrl ? <img src={item.imageUrl} alt="" /> : <span>Sem foto</span>}</div>
                  <div>
                    <a className="font-display text-2xl underline" href={`/produtos/${item.slug}`}>{item.name}</a>
                    {item.personalization && <p>Personalização: {item.personalization}</p>}
                    <ConfigurationSummary configuration={item.configuration} />
                    {!item.configuration && <p>Item salvo antes do catálogo de artes. <a className="underline" href={`/produtos/${item.slug}`}>Confira as escolhas disponíveis</a>. Se precisar alterá-lo, remova este item e adicione novamente.</p>}
                    <ProductPrice basePriceCents={item.basePriceCents ?? item.priceCents} priceCents={item.priceCents} compareAtPriceCents={item.compareAtPriceCents} />
                    <p>Preço por unidade; valores serão conferidos no servidor.</p>
                    <div className="flex items-center flex-wrap gap-3 mt-4">
                      <label className="text-sm font-semibold" htmlFor={`quantidade-${index}`}>Quantidade</label>
                      <input className="cart-quantity" id={`quantidade-${index}`} type="number" min="1" max="99" value={item.quantity} onChange={(event) => updateQuantity(index, Number(event.target.value))} />
                      <Button variant="ghost" onClick={() => remove(index)}>Remover <span className="sr-only">{item.name}</span></Button>
                    </div>
                  </div>
                  <strong>{formatMoney(item.priceCents * item.quantity)}</strong>
                </div>
              </article>
            ))}
          </div>
          <aside className="showcase-card h-fit">
            <h2 className="font-display text-2xl">Resumo</h2>
            <div className="flex justify-between gap-4 mt-5 font-semibold"><span>Subtotal</span><span>{formatMoney(subtotal)}</span></div>
            <p className="mt-4">Entrega e pagamento a combinar. Os preços serão confirmados ao registrar o pedido.</p>
            <ButtonLink className="mt-5 w-full" href="/checkout">Continuar pedido</ButtonLink>
            <a className="text-link mt-2" href="/produtos">Continuar escolhendo</a>
          </aside>
        </div>}
    </main>
  );
}
