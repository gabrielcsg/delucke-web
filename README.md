# Loja Luckê

Loja em Next.js App Router, TypeScript e Tailwind CSS v4, baseada no [Design System](./DESIGN_SYSTEM.md). A vitrine original permanece em `/design-system`.

## Executar

Requer Node.js 22.18 ou superior.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Configure `.env.local` com os valores do seu projeto Supabase, o número da loja no WhatsApp em formato internacional, as credenciais REST do Upstash Redis e a configuração de rate limiting descrita abaixo. `SUPABASE_SERVICE_ROLE_KEY`, `UPSTASH_REDIS_REST_TOKEN` e `ORDER_RATE_LIMIT_HMAC_SECRET` são segredos e devem existir **apenas no servidor**; não use prefixo `NEXT_PUBLIC_` nem publique o arquivo. Sem configuração, o catálogo apresenta erro e o checkout falha fechado sem registrar pedidos.

## Configurar Supabase

1. Em um projeto Supabase sob seu controle, revise e aplique as migrations, nesta ordem: [`202612220001_store.sql`](./supabase/migrations/202612220001_store.sql), [`202612230001_catalog.sql`](./supabase/migrations/202612230001_catalog.sql) e [`202612230002_configured_orders.sql`](./supabase/migrations/202612230002_configured_orders.sql). Se a primeira já foi aplicada, execute somente as incrementais. Faça backup e valide primeiro em uma cópia de teste. A aplicação atual requer o schema expandido.
2. No painel do Supabase, cadastre categorias em `categories` e produtos em `products`. Não há produtos de exemplo nem painel administrativo nesta aplicação.
3. Use `price_cents` em centavos, um `slug` único em letras minúsculas, números e hífens, e `active = true` para publicar. Cada produto deve apontar para uma categoria existente.
4. `image_url` deve ser uma URL HTTPS acessível publicamente e `image_alt` sua descrição; ambos podem ser nulos enquanto a foto não estiver disponível. Hospede apenas imagens autorizadas.
5. Para permitir texto personalizado, preencha `personalization_label`; defina `personalization_required` quando o texto for obrigatório. O limite é 200 caracteres.

As tabelas de pedidos não têm acesso direto público. A função transacional é executável apenas pelo papel `service_role`, usado exclusivamente no servidor. A API valida os dados e a função verifica produtos ativos, personalizações e preços atuais, calcula os totais no banco e rejeita preços alterados. Tentativas com a mesma chave e os mesmos dados reutilizam o pedido; uma chave reutilizada com dados diferentes é rejeitada.

## Artes, kits e adicionais

- `/artes` apresenta o catálogo geral; a escolha ocorre no detalhe do produto, respeitando `product_arts`.
- Os tipos são `personalized_mug`, `gift_kit` e `corporate_kit`. A migration despublica os produtos existentes, preservando seus dados e pedidos, pois eles começam sem classificação ou artes. Cadastre o tipo e a configuração antes de republicá-los.
- Para publicar, defina `product_kind`, `art_required = true` e uma arte ativa associada. Cada kit deve ter exatamente um componente `receives_art = true`, com `quantity = 1`. Há uma arte por linha do pedido, aplicada à caneca. O preço da composição já está em `products.price_cents`.
- `option_groups` e `options` definem os grupos e adicionais reutilizáveis. `product_option_groups` estabelece mínimos, máximos e disponibilidade; `product_options` habilita cada oferta com seu preço específico naquele produto. A associação não copia ou herda preços automaticamente.
- Mínimo e máximo contam escolhas distintas por unidade, não quantidade repetida do adicional. Mínimo zero significa opcional. Há no máximo 50 escolhas no total por linha; a quantidade da linha multiplica produto e adicionais.
- `compare_at_price_cents` é opcional e não muda o valor cobrado; quando informado, deve ser estritamente maior que `price_cents`, inclusive ao atualizar o preço de venda. Na configuração, os mesmos adicionais são somados aos dois valores para calcular o percentual.
- O banco calcula `(preço base + adicionais atuais) × quantidade`. O preço esperado do navegador serve apenas para detectar divergência (HTTP 409), nunca para cobrar. Arte não possui acréscimo nesta etapa.
- Nomes, arte, composição e adicionais são guardados em `order_items.configuration_snapshot`, com os preços base e final. URLs de artes devem apontar para arquivos versionados, sem sobrescrever a imagem histórica.
- RLS permite apenas leitura pública do catálogo ativo; não há escrita pública nem leitura pública dos pedidos.

### Publicação e implantação

Configure produto, artes, composição e adicionais **em uma transação**, mantendo o produto inativo durante a preparação. Os triggers diferidos validam o estado final e rejeitam publicação sem arte, kits sem exatamente uma caneca personalizada ou grupos obrigatórios impossíveis. Um `CHECK` não substitui essa validação entre tabelas.

As escritas nas tabelas dependentes bloqueiam os produtos associados. No futuro painel, bloqueie primeiro todos os produtos afetados em ordem de UUID, antes de alterar uma arte ou definição compartilhada, e mantenha a transação curta. Isso mantém o protocolo de concorrência do checkout e reduz deadlocks.

Implantação: backup → migrations incrementais (os produtos publicados ficam inativos) → aplicação compatível → cadastro/revisão do catálogo → republicação. Durante a transição o catálogo pode ficar vazio. Não remova tabelas como rollback: desative a nova oferta ou reverta a aplicação, preservando pedidos e snapshots. Não há dados fictícios de catálogo nem painel administrativo.

### Compatibilidade do checkout

A API aceita `schemaVersion: 2` com `artId` (UUID ou `null`) e `selectedOptions: [{ productOptionId }]` em cada linha; campos de configuração são obrigatórios nessa versão. A versão omitida ou `1` aceita somente o contrato antigo. O RPC mantém seus cinco argumentos; o serviço envia `configuration_version: 2` dentro de cada item.

O carrinho continua lendo a chave `lucke-cart-v1`, preservando itens antigos sem inventar escolhas. Itens sem configuração mostram orientação para revisão. Um produto que passou a exigir arte ou adicional deve ser configurado novamente, não recebe uma escolha automática.

A sessão continua em `lucke-checkout-v1`. Um retry pendente de versão 1 preserva o contrato e a chave se os dados não mudaram; retries de versão 2 incluem arte e adicionais normalizados. Mudanças de configuração ou preço esperado geram nova chave. Pedidos já registrados retornam os snapshots originais mesmo após alterações do catálogo. Novos pedidos legados não podem ignorar escolhas obrigatórias.

## Funcionamento e limites

- Carrinho e confirmação são armazenados, respectivamente, no armazenamento local e na sessão do navegador. O resumo contém nome, telefone e personalização: o usuário deve usar apenas dispositivos confiáveis.
- O pedido é registrado **antes** de abrir o WhatsApp. O cliente precisa tocar em **Abrir WhatsApp** e enviar a mensagem; a aplicação não confirma que ela foi enviada nem que o pagamento foi realizado.
- Não há pagamento, frete, cálculo de entrega, reserva de estoque, autenticação ou gestão de pedidos na interface. Entrega e pagamento são combinados com a loja; os valores exibidos são subtotais.
- Uma falha de rede pode deixar o resultado incerto. A tentativa deve ser repetida **na mesma aba e sem alterar os dados**, para reutilizar a chave. Não há garantia de deduplicação se a aba for encerrada ou os dados forem alterados.
- Antes da publicação, revise políticas de privacidade, retenção e acesso aos pedidos, configure proteção adicional contra abuso na infraestrutura e teste backups e recuperação no Supabase.
- A API usa Upstash Redis REST para limitar a criação de pedidos a cinco tentativas por IP em cada janela fixa de 15 minutos. O contador é atômico; na virada entre janelas, até dez tentativas podem ocorrer em curto intervalo. Sem IP confiável, segredo ou acesso ao Redis, a rota falha fechada com HTTP 503.
- Insira a logo oficial isolada e fotos reais antes da publicação. O post existente é usado como referência de marca; o texto no cabeçalho não substitui a logo oficial.

### IP confiável e rate limiting

Para deploy **direto na Vercel**:

1. Configure `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`.
2. Gere um segredo independente com `openssl rand -hex 32` e configure o resultado em `ORDER_RATE_LIMIT_HMAC_SECRET`. São exigidos 64 caracteres hexadecimais; não reutilize credenciais do Upstash. Alterar o segredo reinicia os contadores efetivos da janela atual.
3. Configure `ORDER_CLIENT_IP_STRATEGY=vercel` e habilite as [variáveis de sistema da Vercel](https://vercel.com/docs/environment-variables/system-environment-variables), incluindo `VERCEL=1` em runtime. A estratégia aceita somente `x-real-ip`, que a [Vercel documenta](https://vercel.com/docs/headers/request-headers#x-real-ip) como equivalente ao IP encaminhado pela plataforma. Não use esta estratégia fora da Vercel nem com um proxy anterior ou Trusted Proxy personalizado sem reavaliar a origem do IP.

Nenhuma estratégia está selecionada por padrão. Para testar com `npm run dev`, configure `ORDER_CLIENT_IP_STRATEGY=local` no arquivo de ambiente e reinicie o servidor. Esta opção funciona somente com `NODE_ENV=development` e sem a variável `VERCEL`; em produção, falha fechado com HTTP 503. Não defina `VERCEL=1` manualmente.

A estratégia local ignora todos os cabeçalhos de IP e usa uma identidade fixa de desenvolvimento, separada dos IPs reais. Todos os testes locais com o mesmo segredo compartilham o limite de cinco tentativas por janela de 15 minutos no Redis; não é um limite por IP nesse modo. Upstash e HMAC continuam obrigatórios, e falhas do Redis continuam retornando HTTP 503. Use credenciais próprias de teste e mantenha o servidor de desenvolvimento restrito à máquina local. Para validar a identificação real de IP, use um deploy de teste na Vercel.

Para Cloudflare ou infraestrutura própria, implemente uma nova opção explícita em [`src/integrations/client-ip.ts`](./src/integrations/client-ip.ts), com testes e documentação da garantia de origem do IP no provedor escolhido. Em infraestrutura própria, restrinja o acesso direto à aplicação e garanta que o proxy confiável remova e substitua qualquer cabeçalho fornecido pelo cliente. Não habilite a estratégia Vercel nem confie genericamente em `X-Forwarded-For` em outro ambiente.

## Validação

```bash
npm run typecheck
npm test
npm run build
```

[`tests/store.sql`](./tests/store.sql) cobre a migration inicial isoladamente; execute-o após aplicar apenas a primeira migration. [`tests/catalog.sql`](./tests/catalog.sql) cobre o schema expandido, preços compostos, snapshots, publicação e idempotência; execute-o após aplicar todas as migrations. Use uma base PostgreSQL **isolada de teste**; ambos terminam com `rollback`. Não execute em produção.

Antes da publicação, valide também duas conexões concorrentes com a mesma chave, uma cópia com pedidos anteriores às migrations, as leituras RLS sob `anon`/`authenticated` e a interface com dados reais em celular e desktop. `npm test` executa apenas os testes TypeScript; não aplica migrations nem executa SQL.
