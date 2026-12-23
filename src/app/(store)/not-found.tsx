import { ButtonLink } from "@/components/ui";
export default function NotFound() {
  return <main id="conteudo" className="container section"><h1 className="font-display text-4xl">Página não encontrada.</h1><p className="text-muted my-5">Este produto ou página não está disponível.</p><ButtonLink href="/produtos">Ver produtos</ButtonLink></main>;
}
