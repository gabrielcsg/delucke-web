"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useCart } from "./cart-provider";
import { Button, InputField } from "./ui";
import type { Product } from "@/types/store";

export function AddToCart({ product }: { product: Product }) {
  const { add, ready, error } = useCart();
  const [personalization, setPersonalization] = useState("");
  const [personalizationError, setPersonalizationError] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (product.personalization_required && !personalization.trim()) {
      setAdded(false);
      setPersonalizationError("Informe a personalização solicitada.");
      return;
    }
    setPersonalizationError("");
    setAdded(add({ productId: product.id, name: product.name, slug: product.slug, priceCents: product.price_cents, imageUrl: product.image_url, quantity, personalization: personalization.trim() }));
  }
  return (
    <form onSubmit={submit} className="mt-8" onChange={() => setAdded(false)}>
      <fieldset disabled={!ready} className="grid gap-5">
        {product.personalization_label && <InputField id="personalizacao" label={`${product.personalization_label}${product.personalization_required ? " (obrigatório)" : " (opcional)"}`} value={personalization} onChange={(event) => { setPersonalization(event.target.value); setPersonalizationError(""); }} maxLength={200} required={product.personalization_required} hint="Até 200 caracteres." {...(personalizationError ? { error: personalizationError } : {})} />}
        <InputField id="quantidade" label="Quantidade" type="number" min={1} max={99} required value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} />
        <Button type="submit">Adicionar ao carrinho</Button>
      </fieldset>
      {error ? <p role="alert" className="text-error text-sm">{error}</p> : added && <p role="status" className="text-success text-sm">Produto adicionado. <a className="underline" href="/carrinho">Ver carrinho</a></p>}
    </form>
  );
}
