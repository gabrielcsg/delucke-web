# Loja Luckê

Loja em Next.js App Router, TypeScript e Tailwind CSS v4, baseada no [Design System](./DESIGN_SYSTEM.md). A vitrine original permanece em `/design-system`.

## Executar

Requer Node.js 22.18 ou superior.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Configure `.env.local` com os valores do seu projeto Supabase, o número da loja no WhatsApp em formato internacional e as credenciais REST do Upstash Redis. `SUPABASE_SERVICE_ROLE_KEY` e `UPSTASH_REDIS_REST_TOKEN` são segredos e devem existir **apenas no servidor**; não use prefixo `NEXT_PUBLIC_` nem publique o arquivo. Sem configuração, o catálogo apresenta erro e o checkout falha fechado sem registrar pedidos.

## Configurar Supabase

1. Em um projeto Supabase sob seu controle, revise e aplique [`supabase/migrations/202612220001_store.sql`](./supabase/migrations/202612220001_store.sql) pelo fluxo de migrações ou editor SQL.
2. No painel do Supabase, cadastre categorias em `categories` e produtos em `products`. Não há produtos de exemplo nem painel administrativo nesta aplicação.
3. Use `price_cents` em centavos, um `slug` único em letras minúsculas, números e hífens, e `active = true` para publicar. Cada produto deve apontar para uma categoria existente.
4. `image_url` deve ser uma URL HTTPS acessível publicamente e `image_alt` sua descrição; ambos podem ser nulos enquanto a foto não estiver disponível. Hospede apenas imagens autorizadas.
5. Para permitir texto personalizado, preencha `personalization_label`; defina `personalization_required` quando o texto for obrigatório. O limite é 200 caracteres.

As tabelas de pedidos não têm acesso direto público. A função transacional é executável apenas pelo papel `service_role`, usado exclusivamente no servidor. A API valida os dados e a função verifica produtos ativos, personalizações e preços atuais, calcula os totais no banco e rejeita preços alterados. Tentativas com a mesma chave e os mesmos dados reutilizam o pedido; uma chave reutilizada com dados diferentes é rejeitada.

## Funcionamento e limites

- Carrinho e confirmação são armazenados, respectivamente, no armazenamento local e na sessão do navegador. O resumo contém nome, telefone e personalização: o usuário deve usar apenas dispositivos confiáveis.
- O pedido é registrado **antes** de abrir o WhatsApp. O cliente precisa tocar em **Abrir WhatsApp** e enviar a mensagem; a aplicação não confirma que ela foi enviada nem que o pagamento foi realizado.
- Não há pagamento, frete, cálculo de entrega, reserva de estoque, autenticação ou gestão de pedidos na interface. Entrega e pagamento são combinados com a loja; os valores exibidos são subtotais.
- Uma falha de rede pode deixar o resultado incerto. A tentativa deve ser repetida **na mesma aba e sem alterar os dados**, para reutilizar a chave. Não há garantia de deduplicação se a aba for encerrada ou os dados forem alterados.
- Antes da publicação, revise políticas de privacidade, retenção e acesso aos pedidos, configure proteção adicional contra abuso na infraestrutura e teste backups e recuperação no Supabase.
- A API usa Upstash Redis REST para limitar a criação de pedidos a cinco tentativas por IP a cada 15 minutos. Configure `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`; o contador é atômico e o IP é guardado como HMAC derivado do token. Em produção, o proxy confiável deve sobrescrever `x-real-ip`; sem endereço ou configuração do Redis, a rota falha fechada com erro de disponibilidade.
- Insira a logo oficial isolada e fotos reais antes da publicação. O post existente é usado como referência de marca; o texto no cabeçalho não substitui a logo oficial.

## Validação

```bash
npm run typecheck
npm test
npm run build
```

[`tests/store.sql`](./tests/store.sql) exercita a migração em um banco PostgreSQL **de teste** onde ela já tenha sido aplicada. Ele insere dados dentro de uma transação e termina com `rollback`. Não execute testes em produção.
