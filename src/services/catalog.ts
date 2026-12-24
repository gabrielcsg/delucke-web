import "server-only";
import { connection } from "next/server";
import { supabase } from "@/integrations/supabase";
import { isArt, isPrice, isProduct, isRecord } from "@/domain/catalog";
import type { Art, Category, Product, ProductDetail, ProductOptionGroup } from "@/types/store";

const PRODUCT_FIELDS = "id, slug, name, description, price_cents, compare_at_price_cents, product_kind, art_required, image_url, image_alt, category_id, personalization_label, personalization_required";

export async function getArts(): Promise<Art[]> {
  await connection();
  const { data, error } = await supabase("public").from("arts")
    .select("id, slug, name, description, image_url, image_alt").eq("active", true).order("name").order("id");
  if (error || !data?.every(isArt)) {
    console.error("Unable to load artwork catalog.", { code: error?.code });
    throw new Error("Não foi possível carregar o catálogo de artes.");
  }
  return data;
}

export async function getCatalog(): Promise<{ products: Product[]; categories: Category[] }> {
  await connection();
  const client = supabase("public");
  const [products, categories] = await Promise.all([
    client.from("products").select(PRODUCT_FIELDS).eq("active", true).order("name"),
    client.from("categories").select("id, name, slug").order("name"),
  ]);
  if (products.error || categories.error) {
    console.error("Erro ao consultar catálogo:", products.error?.message, categories.error?.message);
    throw new Error("Não foi possível carregar o catálogo.");
  }
  if (!products.data?.every(isProduct)) {
    console.error("Invalid product data returned by Supabase.");
    throw new Error("Não foi possível carregar o catálogo.");
  }
  return { products: products.data, categories: categories.data };
}

export async function getProduct(slug: string): Promise<ProductDetail | null> {
  await connection();
  const client = supabase("public");
  const { data, error } = await client.from("products").select(PRODUCT_FIELDS).eq("slug", slug).eq("active", true).maybeSingle();
  if (error) {
    console.error("Erro ao consultar produto:", error.message);
    throw new Error("Não foi possível carregar o produto.");
  }
  if (data === null) return null;
  if (!isProduct(data)) {
    console.error("Invalid product data returned by Supabase.");
    throw new Error("Não foi possível carregar o produto.");
  }
  const [artRows, groupRows, componentRows] = await Promise.all([
    client.from("product_arts").select("art:arts!inner(id, slug, name, description, image_url, image_alt)")
      .eq("product_id", data.id).eq("active", true).order("position").order("art_id"),
    client.from("product_option_groups").select(
      "group_id, min_selections, max_selections, group:option_groups!inner(id, name), options:product_options(id, option_id, price_cents, position, option:options!inner(name, description))"
    ).eq("product_id", data.id).eq("active", true).order("position").order("group_id"),
    client.from("product_kit_components").select("name, quantity, receives_art")
      .eq("product_id", data.id).order("position"),
  ]);
  if (artRows.error || groupRows.error || componentRows.error) {
    console.error("Unable to load product configuration.", {
      artCode: artRows.error?.code, groupCode: groupRows.error?.code, componentCode: componentRows.error?.code,
    });
    throw new Error("Não foi possível carregar as opções do produto.");
  }
  const invalidConfiguration = () => {
    console.error("Invalid product configuration returned by Supabase.");
    return new Error("Não foi possível carregar as opções do produto.");
  };
  const arts: Art[] = artRows.data.map((row) => {
    const art: unknown = row.art;
    if (!isArt(art)) throw invalidConfiguration();
    return art;
  });
  const optionGroups: ProductOptionGroup[] = groupRows.data.map((row) => {
    const group: unknown = row.group;
    if (!isRecord(group) || typeof group.id !== "string" || typeof group.name !== "string" ||
      !Number.isInteger(row.min_selections) || !Number.isInteger(row.max_selections)) throw invalidConfiguration();
    return { id: group.id, name: group.name, min_selections: row.min_selections, max_selections: row.max_selections,
      options: [...row.options].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id)).map((choice) => {
        const option: unknown = choice.option;
        if (!isRecord(option) || typeof option.name !== "string" || typeof option.description !== "string" ||
          !isPrice(choice.price_cents)) throw invalidConfiguration();
        return { id: choice.id, option_id: choice.option_id, price_cents: choice.price_cents,
          name: option.name, description: option.description };
      }),
    };
  });
  return { ...data, arts, optionGroups, kitComponents: componentRows.data.map((component) => ({
    name: component.name, quantity: component.quantity, receivesArt: component.receives_art,
  })) };
}
