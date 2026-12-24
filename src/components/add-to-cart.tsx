"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useCart } from "./cart-provider";
import { Button, InputField } from "./ui";
import type { ProductDetail } from "@/types/store";
import { configureProduct, MAX_SELECTED_OPTIONS } from "@/domain/catalog";
import { formatMoney } from "@/domain/checkout";
import { ProductPrice } from "./product-summary";

export function AddToCart({ product }: { product: ProductDetail }) {
  const { add, ready, error } = useCart();
  const [personalization, setPersonalization] = useState("");
  const [personalizationError, setPersonalizationError] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [artId, setArtId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [configurationError, setConfigurationError] = useState("");
  const priceCents = product.price_cents + product.optionGroups.flatMap((group) => group.options)
    .filter((option) => selectedIds.includes(option.id)).reduce((sum, option) => sum + option.price_cents, 0);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (product.personalization_required && !personalization.trim()) {
      setAdded(false);
      setPersonalizationError("Informe a personalização solicitada.");
      return;
    }
    setPersonalizationError("");
    try {
      const configured = configureProduct(product, artId, selectedIds);
      setConfigurationError("");
      setAdded(add({ productId: product.id, name: product.name, slug: product.slug,
        priceCents: configured.priceCents, basePriceCents: product.price_cents,
        compareAtPriceCents: product.compare_at_price_cents, configuration: configured.configuration,
        imageUrl: product.image_url, quantity, personalization: personalization.trim() }));
    } catch (cause) {
      setAdded(false);
      setConfigurationError(cause instanceof Error ? cause.message : "Revise a configuração do produto.");
    }
  }
  return (
    <form onSubmit={submit} className="mt-8" onChange={() => { setAdded(false); setConfigurationError(""); }}>
      <fieldset disabled={!ready} className="grid gap-5">
        {(product.arts.length > 0 || product.art_required) && <fieldset aria-describedby="artes-hint">
          <legend className="font-semibold">Escolha a arte {product.art_required ? "(obrigatório)" : "(opcional)"}</legend>
          <p id="artes-hint" className="text-sm text-muted my-2">Nos kits, esta arte será aplicada à caneca e aos componentes personalizados.</p>
          {product.arts.length === 0 ? <p role="alert" className="text-error">Nenhuma arte disponível. Não é possível configurar este produto agora.</p> :
            <div className="art-grid">
              {!product.art_required && <label className="selection-card"><input type="radio" name="arte" checked={artId === null} onChange={() => setArtId(null)} /> Sem arte</label>}
              {product.arts.map((art) => <label className="selection-card" key={art.id}>
                <input type="radio" name="arte" value={art.id} required={product.art_required} checked={artId === art.id} onChange={() => setArtId(art.id)} />
                {art.image_url && <img src={art.image_url} alt={art.image_alt ?? art.name} />}
                <span className="font-semibold">{art.name}</span>
                {art.description && <span className="text-sm text-muted">{art.description}</span>}
              </label>)}
            </div>}
        </fieldset>}
        {product.optionGroups.map((group) => <fieldset key={group.id} aria-describedby={`grupo-${group.id}-hint`}>
          <legend className="font-semibold">{group.name} {group.min_selections > 0 ? "(obrigatório)" : "(opcional)"}</legend>
          <p id={`grupo-${group.id}-hint`} className="text-sm text-muted my-2">Escolha de {group.min_selections} a {group.max_selections} opções. Valores por unidade do produto.</p>
          <div className="grid gap-2">{group.options.map((option) => {
            const checked = selectedIds.includes(option.id);
            const groupCount = group.options.filter((entry) => selectedIds.includes(entry.id)).length;
            return <label className="selection-card selection-card--option" key={option.id}>
              <input type="checkbox" checked={checked} disabled={!checked && (groupCount >= group.max_selections || selectedIds.length >= MAX_SELECTED_OPTIONS)}
                onChange={() => setSelectedIds((previous) => checked ? previous.filter((id) => id !== option.id) : [...previous, option.id])} />
              <span><strong>{option.name}</strong>{option.description && <span className="block text-sm text-muted">{option.description}</span>}</span>
              <span>{option.price_cents === 0 ? "Sem acréscimo" : `+${formatMoney(option.price_cents)}`}</span>
            </label>;
          })}</div>
        </fieldset>)}
        {product.personalization_label && <InputField id="personalizacao" label={`${product.personalization_label}${product.personalization_required ? " (obrigatório)" : " (opcional)"}`} value={personalization} onChange={(event) => { setPersonalization(event.target.value); setPersonalizationError(""); }} maxLength={200} required={product.personalization_required} hint="Até 200 caracteres." {...(personalizationError ? { error: personalizationError } : {})} />}
        <InputField id="quantidade" label="Quantidade" type="number" min={1} max={99} required value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} />
        <div aria-live="polite"><p className="text-sm text-muted">Preço por unidade com suas escolhas</p><ProductPrice basePriceCents={product.price_cents} priceCents={priceCents} compareAtPriceCents={product.compare_at_price_cents} /></div>
        {configurationError && <p role="alert" className="text-error text-sm">{configurationError}</p>}
        <Button type="submit" disabled={product.art_required && product.arts.length === 0}>Adicionar ao carrinho</Button>
      </fieldset>
      {error ? <p role="alert" className="text-error text-sm">{error}</p> : added && <p role="status" className="text-success text-sm">Produto adicionado. <a className="underline" href="/carrinho">Ver carrinho</a></p>}
    </form>
  );
}
