import type { Metadata } from "next";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/playfair-display/400.css";
import "@fontsource/playfair-display/400-italic.css";
import "@fontsource/playfair-display/600.css";
import "../styles.css";

export const metadata: Metadata = {
  title: { default: "Luckê | Pequenos detalhes, grandes afetos", template: "%s | Luckê" },
  description: "Presentes personalizados para transformar momentos simples em lembranças especiais.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
