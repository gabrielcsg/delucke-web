"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui";

export default function StoreError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error("Erro na loja:", error); }, [error]);
  return <main id="conteudo" className="container section"><h1 className="font-display text-4xl">Não foi possível carregar esta página.</h1><p className="text-muted my-5">Tente novamente em instantes.</p><Button onClick={reset}>Tentar novamente</Button></main>;
}
