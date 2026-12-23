"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useCart } from "@/components/cart-provider";
import { Button, ButtonLink, InputField } from "@/components/ui";
import { formatMoney } from "@/domain/checkout";
import type { OrderResult } from "@/types/store";

const SESSION_KEY = "lucke-checkout-v1";
type Confirmation = { order: OrderResult; whatsappUrl: string };
type CheckoutSession = { fingerprint: string; key: string; confirmation?: Confirmation };

export default function CheckoutPage() {
  const { items, ready, error: cartError, clear } = useCart();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const pending = useRef(false);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_KEY);
      if (saved) {
        const session = JSON.parse(saved) as CheckoutSession;
        if (session.confirmation) setConfirmation(session.confirmation);
      }
    } catch (cause) {
      console.error("Erro ao recuperar confirmação:", cause);
      setError("Não foi possível recuperar a confirmação do pedido nesta aba.");
    }
    setSessionReady(true);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    setError("");
    const payload = {
      name, phone, notes,
      items: items.map((item) => ({ productId: item.productId, quantity: item.quantity, personalization: item.personalization, expectedUnitPriceCents: item.priceCents })),
    };
    const fingerprint = JSON.stringify(payload);
    let session: CheckoutSession;
    try {
      const saved = sessionStorage.getItem(SESSION_KEY);
      const previous = saved ? JSON.parse(saved) as CheckoutSession : null;
      session = previous?.fingerprint === fingerprint ? previous : { fingerprint, key: crypto.randomUUID() };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch (cause) {
      console.error("Erro ao preparar pedido:", cause);
      setError("Não foi possível preparar o pedido nesta aba. Permita o armazenamento do navegador e tente novamente.");
      return;
    }
    pending.current = true;
    setBusy(true);
    try {
      const response = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, idempotencyKey: session.key }),
      });
      const data: unknown = await response.json();
      if (!data || typeof data !== "object") throw new Error("Resposta inválida do servidor. Tente novamente sem alterar os dados.");
      const result = data as Record<string, unknown>;
      if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "Não foi possível registrar o pedido.");
      if (!result.order || typeof result.order !== "object" || typeof result.whatsappUrl !== "string" || !result.whatsappUrl.startsWith("https://wa.me/")) throw new Error("Resposta inválida do servidor. Tente novamente sem alterar os dados.");
      const completed = { order: result.order as OrderResult, whatsappUrl: result.whatsappUrl };
      try {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify({ ...session, confirmation: completed }));
      } catch (cause) {
        console.error("Erro ao guardar confirmação:", cause);
        setError("Pedido registrado, mas a confirmação não pôde ser salva nesta aba. Não feche esta página antes de abrir o WhatsApp.");
      }
      setConfirmation(completed);
      clear();
    } catch (cause) {
      console.error("Erro ao enviar pedido:", cause);
      setError(cause instanceof TypeError ? "Não foi possível confirmar a resposta. Tente novamente sem alterar os dados para evitar pedidos duplicados." : cause instanceof Error ? cause.message : "Não foi possível registrar o pedido.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function finish() {
    try {
      sessionStorage.removeItem(SESSION_KEY);
      setConfirmation(null);
    } catch (cause) {
      console.error("Erro ao limpar confirmação:", cause);
      setError("Não foi possível limpar a confirmação nesta aba.");
    }
  }

  if (!ready || !sessionReady) return <main id="conteudo" className="container section"><p role="status">Carregando checkout…</p></main>;
  if (confirmation) return (
    <main id="conteudo" className="container section">
      <span className="eyebrow">Pedido registrado</span>
      <h1 className="font-display text-5xl mt-3">Falta só um <em>detalhe.</em></h1>
      <p className="text-muted mt-5">Seu pedido foi registrado. Abra o WhatsApp e envie a mensagem para conversar com a loja sobre entrega e pagamento.</p>
      <div className="showcase-card mt-6">
        <p>Pedido: <strong>{confirmation.order.id}</strong></p>
        <p>Subtotal confirmado: <strong>{formatMoney(confirmation.order.total_cents)}</strong></p>
        {error && <p role="alert" className="text-error">{error}</p>}
        <div className="flex flex-wrap gap-3 mt-5">
          <ButtonLink href={confirmation.whatsappUrl} target="_blank" rel="noopener noreferrer">Abrir WhatsApp ↗</ButtonLink>
          <Button variant="secondary" onClick={finish}>Começar outro pedido</Button>
        </div>
      </div>
    </main>
  );
  if (!items.length) return <main id="conteudo" className="container section"><h1 className="font-display text-4xl">Seu carrinho está vazio.</h1><ButtonLink className="mt-5" href="/produtos">Ver produtos</ButtonLink></main>;

  return (
    <main id="conteudo" className="container section">
      <span className="eyebrow">Quase lá</span>
      <h1 className="font-display text-5xl mt-3 mb-8">Finalizar <em>pedido.</em></h1>
      <div className="checkout-layout">
        <form className="showcase-card grid gap-5" onSubmit={submit}>
          <p>Conte para nós como entrar em contato. Após registrar o pedido, você poderá enviar o resumo pelo WhatsApp.</p>
          <InputField id="nome" label="Nome (obrigatório)" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={100} autoComplete="name" required />
          <InputField id="telefone" label="Telefone com DDD (obrigatório)" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={25} autoComplete="tel" required />
          <div className="field"><label htmlFor="observacoes">Observações (opcional)</label><textarea id="observacoes" rows={4} maxLength={1000} value={notes} onChange={(event) => setNotes(event.target.value)} /></div>
          {(error || cartError) && <p role="alert" className="text-error">{error || cartError}</p>}
          <p>Entrega e pagamento serão combinados com a loja. Os dados serão usados para atender seu pedido.</p>
          <Button type="submit" disabled={busy}>{busy ? "Registrando pedido…" : "Registrar pedido"}</Button>
        </form>
        <aside className="showcase-card h-fit">
          <h2 className="font-display text-2xl">Seu pedido</h2>
          <ul className="grid gap-4 mt-5">{items.map((item, index) => <li key={`${item.productId}-${index}`}><strong>{item.quantity} × {item.name}</strong>{item.personalization && <p>Personalização: {item.personalization}</p>}<p>{formatMoney(item.quantity * item.priceCents)}</p></li>)}</ul>
          <p className="mt-5"><strong>Subtotal: {formatMoney(items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0))}</strong></p>
          <a className="text-link mt-3" href="/carrinho">Editar carrinho</a>
        </aside>
      </div>
    </main>
  );
}
