import { discountPrice } from "@/domain/catalog";
import { formatMoney } from "@/domain/checkout";
import type { ConfigurationSnapshot } from "@/types/store";
import { Badge } from "./ui";

export function ProductPrice({ basePriceCents, priceCents, compareAtPriceCents }: {
  basePriceCents: number; priceCents: number; compareAtPriceCents?: number | null;
}) {
  const discount = discountPrice(basePriceCents, compareAtPriceCents, priceCents - basePriceCents);
  return (
    <div className="grid gap-2">
      {discount && <span className="text-sm text-muted"><span className="sr-only">Preço de referência: </span><s>{formatMoney(discount.referenceCents)}</s></span>}
      <strong>{formatMoney(priceCents)}</strong>
      {discount && <div><Badge tone="success">{discount.percent > 0 ? `${discount.percent}% de desconto` : `Economize ${formatMoney(discount.savingsCents)}`}</Badge></div>}
    </div>
  );
}

export function ConfigurationSummary({ configuration }: { configuration?: ConfigurationSnapshot | null }) {
  if (!configuration) return null;
  return (
    <div className="text-sm grid gap-1">
      {configuration.art && <p>Arte: {configuration.art.name}</p>}
      {configuration.options.map((option) => <p key={option.productOptionId}>{option.groupName}: {option.name} (+{formatMoney(option.unitPriceCents)} por unidade)</p>)}
      {configuration.kitComponents.length > 0 && <p>Composição: {configuration.kitComponents.map((component) => `${component.quantity} × ${component.name}`).join(", ")}</p>}
    </div>
  );
}
