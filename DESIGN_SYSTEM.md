# Design System Luckê

Uma base para uma experiência de compra acolhedora, elegante e intuitiva, inspirada na identidade existente da Luckê.

## 1. Referência e princípios

A análise parte exclusivamente de [`post.webp`](./post.webp). Nele, a marca apresenta um fundo claro e quente, verde profundo, folhagens em verdes suaves, linhas finas, composição centralizada e uma combinação de serifas expressivas com texto sem serifa. A logo reúne o nome LUCKÊ, a ilustração de um cachorro e ramos.

- **Afetivo, não infantil:** linguagem próxima e detalhes delicados, sem excesso de ornamentos.
- **Natural, não rústico:** verdes botânicos e superfícies claras com bastante respiro.
- **Comercial e legível:** produtos e ações devem ser fáceis de encontrar.
- **Consistente e acessível:** componentes reutilizáveis, bom contraste e estados identificáveis.

O arquivo não permite identificar com segurança as fontes originais nem fornece uma logo isolada. A marca deve ser usada a partir do arquivo original aprovado, sem redesenhar, distorcer, alterar cores ou separar a ilustração. A palavra “Luckê” no cabeçalho desta vitrine é apenas texto de navegação, não uma substituição da logo. Solicite uma versão vetorial ou PNG transparente antes da aplicação definitiva.

## 2. Cores

As seis cores abaixo foram amostradas do post. São aproximações de pixels, não especificações oficiais; compressão, iluminação e variações da arte afetam os valores.

| Token | Valor | Papel |
| --- | --- | --- |
| `ink` | `#0B3D40` | Títulos, texto principal e fundos escuros |
| `brand` | `#204C4F` | Ações principais e links |
| `leaf` | `#808C6C` | Detalhes botânicos decorativos |
| `olive` | `#A1A682` | Apoio decorativo |
| `sage` | `#D3D4C4` | Superfícies suaves e detalhes |
| `cream` | `#F7F3EE` | Fundo principal |

### Cores de apoio e semânticas

Estas cores são adições funcionais propostas, não amostras da identidade. Sempre acompanhe cor semântica de texto ou outro indicador.

| Token | Texto | Fundo | Uso |
| --- | --- | --- | --- |
| `success` / `success-bg` | `#2F6146` | `#E4F0E5` | Sucesso e disponibilidade |
| `warning` / `warning-bg` | `#754D00` | `#FFF0D7` | Atenção |
| `error` / `error-bg` | `#8F2925` | `#FAE9E6` | Erros e validação |
| `info` / `info-bg` | `#245B78` | `#E5F0F5` | Informação |
| `surface` | — | `#FFFDFA` | Cartões e superfícies |
| `muted` | `#526461` | — | Texto secundário em fundos claros |
| `border` | `#BFC9BE` | — | Bordas decorativas; não usar como única indicação de controles |
| `brand-hover` | `#123B3E` | — | Fundo do botão principal ao passar o ponteiro |

Combinações verificadas: `ink` sobre `cream` **10,83:1**; branco sobre `brand` **9,51:1**; `muted` sobre `surface` **6,17:1**; e pares semânticos de **6,13:1 a 7,11:1**. Folha, oliva e sálvia são prioritariamente decorativos: não os use como texto pequeno sobre fundo claro sem verificar o contraste.

## 3. Tipografia

As fontes são aproximações propostas, não identificações das fontes do post. São distribuídas localmente com o projeto, sem chamada a serviços externos de fontes.

| Papel | Família | Peso | Tamanho / entrelinha |
| --- | --- | --- | --- |
| Título principal | Playfair Display, Georgia, serif | 400; itálico para ênfase | fluido, cerca de 44–86 px / 1,1 |
| Título de seção | Playfair Display, Georgia, serif | 400 | 38–60 px / 1,15 |
| Título de cartão | Playfair Display, Georgia, serif | 400 | 26 px / 1,25 |
| Corpo | Inter, system-ui, sans-serif | 400 | 14–17 px / 1,7–1,8 |
| Rótulos e ações | Inter, system-ui, sans-serif | 600–700 | 12–13 px / 1,3–1,5 |
| Sobretítulo | Inter, system-ui, sans-serif | 700 | 11 px / 1,5, caixa alta e espaçamento |

Use itálico em trechos curtos e expressivos. Evite caixa alta ou espaçamento ampliado em textos longos. Mantenha uma hierarquia semântica de títulos, independentemente do tamanho visual.

## 4. Espaçamento, forma e dimensão

- **Unidade base:** 4 px (`--spacing: 0.25rem`). Escala recomendada: 4, 8, 12, 16, 24, 32, 48, 64 e 96 px.
- **Container:** até 1200 px, com margens laterais de 24 px; 16 px em telas de até 600 px.
- **Seções:** 96 px de espaço vertical; 64 px em telas de até 600 px.
- **Raios:** `control` 12 px; `card` 20 px; `pill` 9999 px.
- **Bordas:** 1 px, discretas em superfícies; campos usam `#74877B` sobre branco para assegurar contraste de contorno.
- **Sombra `card`:** `0 8px 28px rgb(11 61 64 / 0.06)`; usar com moderação.
- **Controles:** altura mínima de 48 px em botões e campos; áreas de toque devem ter ao menos 44 × 44 px sempre que possível.
- **Foco:** contorno de 3 px com afastamento de 3 px; no rodapé escuro, a cor do contorno é clara.

## 5. Componentes

Implementação em [`src/components/ui.tsx`](./src/components/ui.tsx); exemplos em [`src/App.tsx`](./src/App.tsx).

### Botões e links de ação

- `Button`: `primary`, `secondary` ou `ghost`; `primary` é o padrão. O tipo padrão é `button`, para não enviar formulários acidentalmente.
- `ButtonLink`: mesmas variantes, para navegação com `href`. Use `<button>` para ações e `<a>` para navegação.
- Há estados de hover, foco e desabilitado. Utilize `disabled` apenas em `Button`; links não têm estado desabilitado nativo.
- Prefira uma ação principal por contexto, com verbo claro. Nunca dependa apenas da mudança de cor para indicar foco.

### Campos

`InputField` recebe `id`, `label` e atributos nativos do input; aceita `hint` ou `error`. A mensagem de erro tem prioridade sobre a dica e é associada ao campo por `aria-describedby`; erros também definem `aria-invalid`. Identifique campos obrigatórios no rótulo e use `required`. Placeholder não substitui label.

### Badges

`Badge` aceita `neutral`, `success`, `warning`, `error` e `info`. São rótulos informativos, não controles interativos. Identifique o estado com texto, não apenas com cor.

### Card de produto

`ProductCard` recebe categoria, nome, descrição e destino. `image` é opcional e recebe `{ src, alt }`; sem imagem, mostra um espaço reservado. Use fotos reais e textos alternativos que descrevam o produto e suas características relevantes. Em uma loja real, acrescente preço, disponibilidade e ações conectadas aos dados do produto.

Na loja, `priceContent` permite compor o card com `ProductPrice`, mantendo o preço atual em destaque, a referência riscada e `Badge` semântico de desconto somente quando válido. `price` continua disponível para os exemplos existentes.

### Artes e adicionais

A seleção de arte utiliza radios nativos em cartões; adicionais utilizam checkboxes com grupo, mínimo e máximo descritos por `fieldset` e `legend`. Controles mantêm foco visível e rótulo clicável, sem depender somente de cor. As classes `selection-card` e `art-grid` usam a paleta e os raios existentes e se reorganizam conforme o espaço disponível.

`ConfigurationSummary` apresenta arte, adicionais e composição com o mesmo padrão no carrinho, checkout e confirmação. Os valores do carrinho são estimativas; o pedido confirmado utiliza os snapshots retornados pelo servidor.

### Navegação

`Navigation` recebe um `label` para identificar a região `<nav>` e uma lista `items` com `href` e `label`. Use links descritivos e ordem de foco coerente. No exemplo, os links se reorganizam em uma linha rolável no celular. Evite menus complexos quando os destinos principais couberem em navegação simples.

### Exemplo React

```tsx
import { Badge, Button, ButtonLink, InputField, ProductCard } from "./components/ui";

<>
<Badge tone="success">Disponível</Badge>
<Button onClick={() => console.log("ação")}>Personalizar</Button>
<ButtonLink variant="secondary" href="/produtos">Ver produtos</ButtonLink>
<InputField id="nome-presente" label="Nome no presente" hint="Confira a grafia antes de continuar." />
<ProductCard
  category="Para presentear"
  name="Caneca personalizada"
  description="Feita para um momento especial."
  href="/produtos/caneca"
  image={{ src: "/imagens/caneca.jpg", alt: "Caneca branca personalizada com nome" }}
/>
</>
```

O caminho da imagem e o destino acima são exemplos; substitua-os por recursos reais.

## 6. Imagens e banners

- Priorize fotografias reais de canecas e kits, com luz suave, cores fiéis e fundo neutro ou quente.
- Mostre o produto inteiro e ofereça outras imagens para detalhes da personalização, escala e composição do kit.
- Nos cards desta vitrine, a área de imagem tem proporção aproximada de 1,16:1 e usa `object-fit: cover`; confira o recorte em cada foto.
- Em banners, preserve espaço livre para texto e CTA, assegure contraste e evite posicionar texto importante sobre detalhes da foto.
- Folhagens, linhas finas e espaços em branco podem complementar a composição; não devem obscurecer a logo, o produto ou a informação de compra.
- Não use imagens decorativas como substitutas das informações essenciais; forneça `alt` útil para imagens informativas e `alt=""` para as puramente decorativas.

## 7. Responsividade e acessibilidade

- O layout da vitrine muda em **800 px** e **600 px**: paleta passa de seis para três colunas, cards de três para duas e depois uma coluna, e o destaque principal empilha no celular.
- Suporte redimensionamento de texto e evite largura fixa que provoque rolagem horizontal. Teste o conteúdo real em diferentes tamanhos.
- Busque ao menos **4,5:1** para texto normal, **3:1** para texto grande e para contornos e indicadores de foco necessários à identificação dos controles, em relação às cores adjacentes.
- Preserve navegação por teclado, foco visível, rótulos explícitos, mensagens associadas aos campos e ordem lógica de leitura.
- Respeite `prefers-reduced-motion`; não transmita significado apenas por cor. Anuncie feedback dinâmico quando necessário, como no exemplo com `role="status"`.
- Estes cuidados não substituem uma auditoria com tecnologia assistiva, conteúdo real e todos os estados de uma loja em produção.

## 8. Tokens e Tailwind CSS

[`src/styles.css`](./src/styles.css) é a fonte de verdade dos tokens: o bloco `@theme static` configura **Tailwind CSS v4** e também disponibiliza variáveis CSS como `--color-brand`, `--font-display`, `--radius-card` e `--shadow-card`. [`postcss.config.mjs`](./postcss.config.mjs) integra o Tailwind ao Next.js; não é necessário um `tailwind.config.js` para esta configuração.

Exemplo de utilitários gerados:

```html
<div class="rounded-card bg-surface p-6 text-ink shadow-card">
  <h2 class="font-display">Um presente especial</h2>
  <p class="font-sans text-muted">Pensado com carinho.</p>
  <a class="rounded-pill bg-brand px-6 py-3 text-white" href="/produtos">Conhecer</a>
</div>
```

Antes de reutilizar combinações em novos contextos, valide contraste, espaçamento, interação e foco. As classes acima ilustram tokens; use `ButtonLink` para obter todos os estados do botão.

## 9. Executar a vitrine

Requer Node.js 22.18 ou superior.

```bash
npm install
npm run dev
```

Abra `/design-system` no endereço local exibido no terminal. Para verificar tipos e gerar a versão de produção, execute `npm run build`; `npm run start` serve o build.

A vitrine em `/design-system` é demonstrativa: seus produtos, links e formulário não estão ligados a uma loja ou serviço de envio. A loja utiliza os mesmos tokens e componentes; sua configuração está descrita no [`README.md`](./README.md). Antes de publicar, incorpore a logo oficial e revise os textos, imagens e acessibilidade.
