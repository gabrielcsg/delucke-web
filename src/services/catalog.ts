import "server-only";
import { unstable_noStore as noStore } from "next/cache";
import { supabase } from "@/integrations/supabase";
import type { Category, Product } from "@/types/store";

export async function getCatalog(): Promise<{ products: Product[]; categories: Category[] }> {
  noStore();
  const client = supabase("public");
  const [products, categories] = await Promise.all([
    client.from("products").select("id, slug, name, description, price_cents, image_url, image_alt, category_id, personalization_label, personalization_required").eq("active", true).order("name"),
    client.from("categories").select("id, name, slug").order("name"),
  ]);
  if (products.error || categories.error) {
    console.error("Erro ao consultar catálogo:", products.error?.message, categories.error?.message);
    throw new Error("Não foi possível carregar o catálogo.");
  }
  return { products: products.data, categories: categories.data };
}

export async function getProduct(slug: string): Promise<Product | null> {
  noStore();
  const { data, error } = await supabase("public").from("products").select("id, slug, name, description, price_cents, image_url, image_alt, category_id, personalization_label, personalization_required").eq("slug", slug).eq("active", true).maybeSingle();
  if (error) {
    console.error("Erro ao consultar produto:", error.message);
    throw new Error("Não foi possível carregar o produto.");
  }
  return data;
}
