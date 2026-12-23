import { CartProvider } from "@/components/cart-provider";
import { StoreHeader } from "@/components/store-header";

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
      <StoreHeader />
      {children}
      <footer className="footer">
        <div className="container footer__inner">
          <div><span className="footer__brand">Luckê<span>.</span></span><p>Pequenos detalhes, grandes afetos.</p></div>
          <a href="/produtos">Conheça os produtos ↑</a>
        </div>
      </footer>
    </CartProvider>
  );
}
