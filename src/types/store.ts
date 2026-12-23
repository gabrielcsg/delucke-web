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
};

export type CartItem = {
  productId: string;
  name: string;
  slug: string;
  priceCents: number;
  imageUrl: string | null;
  quantity: number;
  personalization: string;
};

export type OrderInput = {
  idempotencyKey: string;
  name: string;
  phone: string;
  notes: string;
  items: Array<{ productId: string; quantity: number; personalization: string; expectedUnitPriceCents: number }>;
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
  }>;
};
