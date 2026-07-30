# Etapa 1: Fundação Banco de Dados e Camada de Acesso — Plataforma Multisoftware

> [!IMPORTANT]
> Este documento descreve exclusivamente a **Etapa 1** da evolução arquitetural da aplicação corporativa **LicenceControl**. Nesta etapa, o sistema transiciona do modelo acoplado estaticamente ao Microsoft 365 para uma base de dados e camada de acesso prontas para gerenciar múltiplos softwares (Adobe, AutoCAD, Power BI, etc.), mantendo 100% de retrocompatibilidade visual, lógica e operacional.

---

## 1. Resumo Executivo da Etapa 1

A Etapa 1 estabelece os alicerces de dados e código para suportar o catálogo multisoftware no LicenceControl. O principal objetivo foi criar a entidade de catálogo (`software_products`), estender a tabela operacional `subscriptions` com campos genéricos de licenciamento e realizar a migração transacional dos dados existentes sem qualquer quebra de visualização ou de lógica no Dashboard atual.

---

## 2. Arquitetura de Transição

O sistema foi modularizado de forma gradual para evitar regressões:
- **Catálogo Desacoplado**: As informações que antes eram implícitas no código do frontend (como nome do produto, ícone, cor e modelo de atribuição) agora são armazenadas na tabela `software_products`.
- **Camada de Acesso (Data Access Layer)**: Em `src/utils/licensing/queries.ts`, foram criadas funções de consulta que buscam o produto através de seu `slug` estável (`'microsoft-365'`) em vez de UUIDs hardcoded, garantindo portabilidade entre ambientes.
- **Frontend Intacto**: Os Server e Client Components continuam operando de forma transparente com as novas colunas e relacionamentos.

---

## 3. Descrição Detalhada da Tabela `software_products`

A tabela `public.software_products` atua como o catálogo oficial de softwares licenciáveis da corporação:

| Coluna | Tipo | Descrição | Restrição / Padrão |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | Identificador exclusivo do produto | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `name` | `TEXT` | Nome de exibição do software | `NOT NULL` |
| `slug` | `TEXT` | Identificador human-readable exclusivo | `NOT NULL UNIQUE` |
| `description` | `TEXT` | Descrição do propósito da licença | Opcional (`NULL`) |
| `icon_key` | `TEXT` | Identificador do ícone na interface | Opcional (`NULL`) |
| `color_key` | `TEXT` | Identificador da paleta de cores | Opcional (`NULL`) |
| `assignment_model` | `TEXT` | Modelo de alocação de licenças | `NOT NULL CHECK (IN ('MULTI_SLOT', 'INDIVIDUAL', 'DEVICE_SERIAL', 'CORPORATE'))` |
| `default_duration_type` | `TEXT` | Duração padrão da licença | `NOT NULL CHECK (IN ('SUBSCRIPTION', 'PERPETUAL', 'NO_EXPIRATION'))` |
| `is_active` | `BOOLEAN` | Status de ativação no catálogo | `NOT NULL DEFAULT true` |
| `sort_order` | `INTEGER` | Ordem de exibição nas interfaces | `NOT NULL DEFAULT 0` |
| `created_at` | `TIMESTAMPTZ`| Data de criação do registro | `NOT NULL DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ`| Data de atualização do registro | `NOT NULL DEFAULT now()` |

---

## 4. Novas Colunas da Tabela `subscriptions`

Para suportar licenças de softwares além do Microsoft 365 sem quebrar compatibilidade, as colunas originais (`name`, `account_email`, `account_password`, `slots_total`, `expiration_date`, `activation_date`, `package_type`, `purchase_date`) foram mantidas intactas, enquanto novas colunas genéricas foram adicionadas:

- `software_product_id UUID REFERENCES public.software_products(id)` — Chave estrangeira ligando a assinatura ao produto.
- `duration_type TEXT CHECK (...)` — Define se é `'SUBSCRIPTION'`, `'PERPETUAL'` ou `'NO_EXPIRATION'`.
- `renewal_type TEXT CHECK (...)` — Define se é `'MANUAL'`, `'AUTOMATIC_CARD'` ou `'NOT_APPLICABLE'`.
- `billing_cycle TEXT CHECK (...)` — Ciclo financeiro (`'MONTHLY'`, `'ANNUAL'`, `'ONE_TIME'`, etc.).
- `billing_amount NUMERIC CHECK (billing_amount >= 0)` — Valor da assinatura/licença.
- `billing_currency TEXT DEFAULT 'BRL'` — Moeda de cobrança.
- `card_last4 TEXT`, `card_exp_month SMALLINT`, `card_exp_year SMALLINT` — Dados do cartão para renovação automática.
- `serial_number TEXT`, `organization_unit TEXT`, `observations TEXT` — Identificadores de licença perpétua, setor e observações.
- `metadata JSONB DEFAULT '{}'::jsonb` — Dados adicionais estensíveis em JSON.

---

## 5. Estratégia de Backfill e Preservação de Dados

A migração foi projetada para ser transacional (`BEGIN` ... `COMMIT`):
1. **Permissividade Inicial**: As novas colunas são adicionadas sem restrição `NOT NULL` de imediato.
2. **Vínculo ao Produto Padrão**: Toda assinatura existente onde `software_product_id IS NULL` é associada automaticamente ao ID do registro `'Microsoft 365'` (`slug = 'microsoft-365'`).
3. **Mapeamento Lógico**: Preenchimento automático de `duration_type = 'SUBSCRIPTION'` e de `renewal_type` com base nas datas existentes.
4. **Aplicação de Restrições**: Só após o preenchimento bem-sucedido é que os comandos `ALTER COLUMN ... SET NOT NULL` são executados.

---

## 6. Por Que a Tabela `subscriptions` Não Foi Renomeada?

Renomear a tabela `subscriptions` (por exemplo, para `licenses` ou `software_subscriptions`) introduziria breaking changes em dezenas de consultas no App Router, Server Actions, rotas de importação e lógicas de Row Level Security. A preservação do nome `subscriptions` estendido com `software_product_id` garante compatibilidade perfeita e risco zero de regressão operacional na Etapa 1.

---

## 7. Preservação de Compatibilidade Visual do Dashboard

O Dashboard em `src/app/page.tsx` continua exibindo exatamente os mesmos números visuais:
- O total de vagas (`slots_total`) é calculado normalmente.
- As vagas ocupadas por funcionários reais e vagas `"Sem usuário"` são discriminadas exatamente da mesma maneira.
- O badge de status `"Cartão (Auto)"` com cor roxa permanece idêntico, respondendo tanto a datas que começam em `2099` quanto à nova prop `renewal_type = 'AUTOMATIC_CARD'`.

---

## 8. Matriz de Cenários de Teste da Migração

| # | Cenário | Condição Anterior | Comportamento Pós-Migration (Etapa 1) | Validação |
| :---: | :--- | :--- | :--- | :---: |
| 1 | Assinatura com expiração real | `2027-05-10` | `renewal_type = 'MANUAL'`, `duration_type = 'SUBSCRIPTION'` | OK |
| 2 | Assinatura com expiração mágica | `2099-12-31` | `renewal_type = 'AUTOMATIC_CARD'`, badge visual `"Cartão (Auto)"` | OK |
| 3 | Assinatura Family com 6 vagas | `slots_total = 6`, 6 assignments | Vagas e contagem permanecem 6/6 sem regressão | OK |
| 4 | Vagas com `"Sem usuário"` | Funcionário de nome `"Sem usuário"` | Vagas livres contabilizadas adequadamente | OK |
| 5 | Colaborador sem assinatura | Sem registro em `assignments` | Listado nos alertas críticos de colaboradores sem licença | OK |
| 6 | Importação em massa (`add_new`) | Nova linha CSV validada | Associa corretamente ao produto `microsoft-365` | OK |
| 7 | Importação em massa (`replace_all`) | Substituição global do BD | Preserva `software_products` e `profiles`, recria assinaturas | OK |
| 8 | Limpeza de base (`clear-all-data`) | Ação via zona de perigo | Preserva catálogo, perfis administrativos e apaga operacionais | OK |
| 9 | Permissão `ADMIN` | Perfil em `profiles.role = 'ADMIN'` | Acesso total de leitura e escrita em `software_products` | OK |
| 10 | Usuário não autenticado | `anon` / deslogado | RLS bloqueia acesso às tabelas operacionais e ao catálogo | OK |

---

## 9. Mapeamento de Regras Antigas para Novos Campos

- **Regra 2099 (`2099-12-31`)** $\rightarrow$ É preservada nas datas de expiração para não quebrar compatibilidade histórica e é espelhada formalmente em `renewal_type = 'AUTOMATIC_CARD'`.
- **Cobranças BRL** $\rightarrow$ O valor default de `billing_currency` foi definido como `'BRL'`, padronizando os registros do sistema para a realidade corporativa.

---

## 10. Tratamento de Slots e Registros `"Sem usuário"`

A mecânica de alocação múltipla (6 vagas do Microsoft 365 Family) continua inalterada:
- Registros em `assignments` associados a colaboradores fictícios intitulados `"Sem usuário"` continuam sendo interpretados como slots disponíveis pelo cálculo de vagas.
- As ações de remoção de usuário (`Remover Usuário`) e limpeza de slot operam da mesma forma em `FilteredSubscriptionList.tsx`.

---

## 11. Estratégia de Permissões (RLS) para ADMIN e SUPER_ADMIN

Todas as tabelas contam com Row Level Security ativo (`ENABLE ROW LEVEL SECURITY`):
- A tabela `software_products` possui policies que conferem se existe linha correspondente em `public.profiles` onde `role IN ('ADMIN', 'SUPER_ADMIN')` e o usuário está `authenticated`.
- Ambas as funções administrativas têm permissão para consultar, inserir, atualizar e desativar softwares no catálogo.

---

## 12. Comportamento perante Usuários Não Autenticados

Usuários anônimos (`role: anon` ou sem sessão ativa no Supabase Auth) são sumariamente rejeitados pelas políticas RLS em 100% dos cenários de leitura ou modificação no banco de dados.

---

## 13. Guia Rápido para Rollback em Desenvolvimento

Caso seja necessário reverter o banco de dados em ambiente de desenvolvimento local para o estado imediatamente anterior à Etapa 1:

```sql
BEGIN;

-- 1. Remove colunas adicionadas à tabela subscriptions
ALTER TABLE public.subscriptions
  DROP COLUMN IF EXISTS software_product_id,
  DROP COLUMN IF EXISTS duration_type,
  DROP COLUMN IF EXISTS renewal_type,
  DROP COLUMN IF EXISTS billing_cycle,
  DROP COLUMN IF EXISTS billing_amount,
  DROP COLUMN IF EXISTS billing_currency,
  DROP COLUMN IF EXISTS card_last4,
  DROP COLUMN IF EXISTS card_exp_month,
  DROP COLUMN IF EXISTS card_exp_year,
  DROP COLUMN IF EXISTS serial_number,
  DROP COLUMN IF EXISTS organization_unit,
  DROP COLUMN IF EXISTS observations,
  DROP COLUMN IF EXISTS metadata,
  DROP COLUMN IF EXISTS updated_at;

-- 2. Remove tabela do catálogo multisoftware
DROP TABLE IF EXISTS public.software_products CASCADE;

COMMIT;
```

---

## 14. Próximos Passos (Planejados para a Etapa 2)

Na futura Etapa 2 (fora do escopo atual), a base criada nesta etapa será aproveitada para:
1. Construir a tela administrativa CRUD para criação e edição de produtos de software no catálogo (`/manage/products`).
2. Adicionar filtros visuais por software no topo do Dashboard (`All | Microsoft 365 | Adobe | AutoCAD ...`).
3. Expandir a interface do modal de criação de licenças para permitir selecionar o produto de software correspondente.

---

## 15. Consultas SQL para Auditoria e Consistência

Use os scripts abaixo no SQL Editor do Supabase para verificar a saúde dos dados após a execução da migration:

### 15.1 Validar se todas as assinaturas estão devidamente associadas a um produto existente
```sql
SELECT 
  s.id,
  s.name AS subscription_name,
  s.account_email,
  s.software_product_id,
  sp.name AS product_name,
  sp.slug AS product_slug
FROM public.subscriptions s
LEFT JOIN public.software_products sp ON s.software_product_id = sp.id
WHERE s.software_product_id IS NULL OR sp.id IS NULL;
-- Resultado esperado: 0 linhas (todas válidas)
```

### 15.2 Validar conformidade entre a regra 2099 e a coluna `renewal_type`
```sql
SELECT 
  id,
  name,
  account_email,
  expiration_date,
  renewal_type
FROM public.subscriptions
WHERE (expiration_date::text LIKE '2099%' AND renewal_type <> 'AUTOMATIC_CARD')
   OR (expiration_date::text NOT LIKE '2099%' AND renewal_type = 'AUTOMATIC_CARD');
-- Resultado esperado: 0 linhas (totalmente sincronizado)
```

### 15.3 Resumo quantitativo por produto licenciado no catálogo
```sql
SELECT 
  sp.name AS product_name,
  sp.slug,
  COUNT(s.id) AS total_subscriptions,
  SUM(COALESCE(s.slots_total, 1)) AS total_slots_configured
FROM public.software_products sp
LEFT JOIN public.subscriptions s ON s.software_product_id = sp.id
GROUP BY sp.id, sp.name, sp.slug
ORDER BY sp.sort_order ASC;
```
