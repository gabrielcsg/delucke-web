"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { CartItem } from "@/types/store";

type CartContextValue = {
  items: CartItem[];
  ready: boolean;
  error: string;
  add: (item: CartItem) => boolean;
  updateQuantity: (index: number, quantity: number) => void;
  remove: (index: number) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "lucke-cart-v1";

function isCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.productId === "string" && typeof item.name === "string" &&
    typeof item.slug === "string" && typeof item.priceCents === "number" &&
    Number.isSafeInteger(item.priceCents) && item.priceCents >= 0 &&
    (item.imageUrl === null || typeof item.imageUrl === "string") &&
    typeof item.personalization === "string" && item.personalization.length <= 200 &&
    typeof item.quantity === "number" && Number.isInteger(item.quantity) && item.quantity >= 1 && item.quantity <= 99;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (!Array.isArray(parsed) || parsed.length > 50 || !parsed.every(isCartItem)) throw new Error("Carrinho inválido");
        setItems(parsed);
      }
    } catch (cause) {
      console.error("Erro ao recuperar carrinho:", cause);
      setError("Não foi possível recuperar o carrinho salvo neste navegador.");
    }
    setReady(true);
  }, []);

  const persist = useCallback((next: CartItem[]) => {
    setItems(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setError("");
    } catch (cause) {
      console.error("Erro ao salvar carrinho:", cause);
      setError("Não foi possível salvar o carrinho neste navegador. Seus itens podem ser perdidos ao sair.");
    }
  }, []);

  const value = useMemo<CartContextValue>(() => ({
    items, ready, error,
    add(item) {
      const index = items.findIndex((entry) => entry.productId === item.productId && entry.personalization === item.personalization);
      if (index >= 0) {
        const next = [...items];
        const existing = next[index]!;
        if (existing.quantity + item.quantity > 99) {
          setError("A quantidade máxima por item é 99.");
          return false;
        }
        next[index] = { ...existing, quantity: existing.quantity + item.quantity };
        persist(next);
      } else if (items.length >= 50) {
        setError("O carrinho comporta até 50 itens diferentes.");
        return false;
      } else persist([...items, item]);
      return true;
    },
    updateQuantity(index, quantity) {
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
        setError("A quantidade deve ser de 1 a 99.");
        return;
      }
      persist(items.map((item, i) => i === index ? { ...item, quantity } : item));
    },
    remove(index) { persist(items.filter((_, i) => i !== index)); },
    clear() { persist([]); },
  }), [items, ready, error, persist]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart deve ser usado dentro de CartProvider.");
  return value;
}
