"use client";

import { useCart } from "./cart-provider";

export function StoreHeader() {
  const { items, ready } = useCart();
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <header className="site-header">
      <div className="container flex min-h-20 flex-wrap items-center justify-between gap-x-4">
        <a className="brand-name py-4" href="/" aria-label="Luckê, início">Luckê<span>.</span></a>
        <nav className="flex flex-wrap items-center gap-x-5" aria-label="Navegação principal">
          <a className="text-link" href="/produtos">Produtos</a>
          <a className="text-link" href="/artes">Artes</a>
          <a className="text-link" href="/carrinho" aria-label={`Carrinho${ready ? `, ${count} ${count === 1 ? "item" : "itens"}` : ""}`}>
            Carrinho {ready && <span aria-hidden="true">({count})</span>}
          </a>
        </nav>
      </div>
    </header>
  );
}
