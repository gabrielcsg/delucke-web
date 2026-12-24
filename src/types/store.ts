export type Category = {
  id: string;
  name: string;
  slug: string;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  description: string;
  price_cents: number;
  image_url: string | null;
  image_alt: string | null;
  category_id: string;
  personalization_label: string | null;
  personalization_required: boolean;
  product_kind: "personalized_mug" | "gift_kit" | "corporate_kit" | null;
  compare_at_price_cents: number | null;
  art_required: boolean;
};

export type Art = {
  id: string;
  slug: string;
  name: string;
  description: string;
  image_url: string | null;
  image_alt: string | null;
};

export type ProductOption = {
  id: string;
  option_id: string;
  name: string;
  description: string;
  price_cents: number;
};

export type ProductOptionGroup = {
  id: string;
  name: string;
  min_selections: number;
  max_selections: number;
  options: ProductOption[];
};

export type KitComponent = { name: string; quantity: number; receivesArt: boolean };

export type ProductDetail = Product & {
  arts: Art[];
  optionGroups: ProductOptionGroup[];
  kitComponents: KitComponent[];
};

export type OptionSnapshot = {
  productOptionId: string;
  optionId: string;
  groupId: string;
  groupName: string;
  name: string;
  unitPriceCents: number;
};

export type ConfigurationSnapshot = {
  version: 2;
  productKind: Product["product_kind"];
  art: { id: string; name: string; imageUrl: string | null } | null;
  options: OptionSnapshot[];
  kitComponents: KitComponent[];
};

export type CartItem = {
  productId: string;
  name: string;
  slug: string;
  priceCents: number;
  imageUrl: string | null;
  quantity: number;
  personalization: string;
  basePriceCents?: number;
  compareAtPriceCents?: number | null;
  configuration?: ConfigurationSnapshot;
};

export type OrderLineInput = {
  productId: string;
  quantity: number;
  personalization: string;
  expectedUnitPriceCents: number;
  artId?: string | null;
  selectedOptions?: Array<{ productOptionId: string }>;
};

export type OrderInput = {
  schemaVersion?: 1 | 2;
  idempotencyKey: string;
  name: string;
  phone: string;
  notes: string;
  items: OrderLineInput[];
};

export type OrderResult = {
  id: string;
  name: string;
  phone: string;
  notes: string;
  total_cents: number;
  items: Array<{
    name: string;
    quantity: number;
    unit_price_cents: number;
    personalization: string;
    base_unit_price_cents?: number;
    compare_at_price_cents?: number | null;
    configuration_snapshot?: ConfigurationSnapshot | null;
  }>;
};
