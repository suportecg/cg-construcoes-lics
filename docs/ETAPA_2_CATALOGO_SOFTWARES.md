# Etapa 2: Catálogo de Softwares e Campos Personalizados

## 1. Objetivo da Etapa 2
A Etapa 2 tem como objetivo implementar o catálogo visual e a gestão administrativa de softwares (`software_products`) no sistema **OfficeControl / LicenceControl**, além de introduzir a estrutura de **campos personalizados** (`software_product_fields`). Esta fundação capacita os administradores (`ADMIN` e `SUPER_ADMIN`) a cadastrar, editar, reordenar, ativar ou desativar softwares no sistema (como Adobe Creative Cloud, Power BI, AutoCAD, CorelDRAW, etc.) e definir campos extras específicos por software, mantendo a proteção integral do **Microsoft 365** como produto raiz intocável e preservando 100% da compatibilidade visual e funcional com a Etapa 1.

---

## 2. Arquitetura e Rotas Implementadas
A arquitetura da Etapa 2 segue o padrão **Next.js 16 App Router** + **React 19** + **Supabase (SSR, Admin & RLS)**:

- **Rota Administrativa Principal**: `/manage/products`
  - Renderizada por um Server Component protegido por verificação de autenticação e perfil (`ADMIN` ou `SUPER_ADMIN`).
  - Lista os softwares cadastrados no banco em cards profissionais, exibindo estatísticas contáveis (`subscriptions_count`, `active_subscriptions_count`, `total_slots`), badges visuais para ícones e cores, modelo de atribuição e status do software.
- **Menu Superior (Header)**:
  - Adicionado o link de navegação **"Softwares"** (`/manage/products`) no menu administrativo superior (`src/components/Header.tsx`), visível exclusivamente para perfis `ADMIN` e `SUPER_ADMIN`.
- **Server Actions Administrativas**:
  - Encapsuladas em `src/app/manage/products/actions.ts`.
  - Executam validação de role no servidor via Supabase SSR Client, checam restrições do Microsoft 365, chaves reservadas e duplicidade de slugs antes de interagir com o banco de dados.

---

## 3. Estrutura da Tabela `software_product_fields` e Índices/RLS
Foi implementada a migration SQL (`supabase/migrations/20260729_etapa_2_software_catalog.sql` / `supabase_schema_update_etapa2.sql`) com a tabela `software_product_fields` e suas respectivas políticas RLS:

### Colunas da Tabela
| Coluna | Tipo | Descrição / Restrição |
| :--- | :--- | :--- |
| `id` | `UUID` | Chave primária (`gen_random_uuid()`). |
| `software_product_id` | `UUID` | FK para `software_products(id)` com `ON DELETE CASCADE`. |
| `field_key` | `TEXT` | Identificador interno do campo, único por produto (ex: `activation_key`, `device_serial`). |
| `field_label` | `TEXT` | Nome exibido na interface de usuário (ex: "Chave de Ativação"). |
| `field_type` | `TEXT` | Tipo de dado (`TEXT`, `NUMBER`, `DATE`, `SELECT`, `BOOLEAN`, `URL`). |
| `is_required` | `BOOLEAN` | Indica se o preenchimento será obrigatório (`DEFAULT false`). |
| `options_json` | `JSONB` | Opções de escolha quando `field_type = 'SELECT'` (`DEFAULT '[]'::jsonb`). |
| `description` | `TEXT` | Texto de ajuda ou instrução para o campo. |
| `is_active` | `BOOLEAN` | Habilita ou desabilita o campo no formulário universal (`DEFAULT true`). |
| `sort_order` | `INTEGER` | Ordem de apresentação do campo na tela (`DEFAULT 0`). |
| `created_at` | `TIMESTAMPTZ` | Data de criação (`DEFAULT NOW()`). |
| `updated_at` | `TIMESTAMPTZ` | Data da última alteração (`DEFAULT NOW()`). |

### Constraints e Índices
- **Unique Constraint**: `UNIQUE (software_product_id, field_key)`
- **Check Constraints**:
  - `field_type IN ('TEXT', 'NUMBER', 'DATE', 'SELECT', 'BOOLEAN', 'URL')`
- **Índices Criados**:
  - `idx_software_product_fields_product_id` sobre `(software_product_id)`
  - `idx_software_product_fields_active_sort` sobre `(software_product_id, is_active, sort_order)`
- **RLS (Row Level Security)**:
  - Leitura (`SELECT`) permitida para todos os usuários autenticados (`authenticated`).
  - Criação, Alteração e Exclusão (`INSERT`, `UPDATE`, `DELETE`) permitidas para usuários com papel `ADMIN` ou `SUPER_ADMIN` na tabela `profiles`.

---

## 4. Mapeamento Seguro de Ícones e Cores
Para evitar que classes CSS arbitrárias ou strings inseguras entrem na interface, definimos mapeamentos tipados e estáticos em `src/types/licensing.ts`:

- **Ícones (`PRODUCT_ICON_OPTIONS`)**:
  - `microsoft` (Microsoft 365)
  - `adobe` (Adobe Creative Cloud / Illustrator / Photoshop)
  - `powerbi` (Power BI / Analytics)
  - `autocad` (AutoCAD / Autodesk)
  - `coreldraw` (CorelDRAW / Design)
  - `sketchup` (SketchUp / 3D Modeling)
  - `security` (Antivírus / Firewall / Segurança)
  - `cloud` (Infraestrutura / AWS / Azure)
  - `generic` (Software Geral / Padrão)
- **Cores (`PRODUCT_COLOR_OPTIONS`)**:
  - `blue` (Azul Corporativo)
  - `red` (Vermelho / Adobe)
  - `yellow` (Amarelo / Power BI)
  - `green` (Verde / AutoCAD / Esmeralda)
  - `purple` (Roxo / Premium)
  - `orange` (Laranja)
  - `slate` (Cinza Neutro)

Cada opção possui rótulo humanizado, ícone SVG lucide/customizado e paleta contendo background, texto e borda alinhados ao Design System institucional.

---

## 5. Proteção Especial do Microsoft 365
O produto **Microsoft 365** (`slug: 'microsoft-365'`) é a raiz do sistema atual e das integrações legadas. Para garantir inviolabilidade institucional:
1. **Imutabilidade de Slug**: Ao editar o produto com slug `microsoft-365`, o campo de slug é bloqueado no modal e validado em Server Action (`saveSoftwareProductAction`). Nenhuma requisição pode alterar seu slug.
2. **Impossibilidade de Exclusão**: As Server Actions (`deleteSoftwareProductAction`) rejeitam qualquer tentativa de deleção do Microsoft 365 com erro estruturado: *"O produto raiz Microsoft 365 não pode ser excluído."*
3. **Impossibilidade de Desativação**: A ação `toggleSoftwareProductActiveAction` bloqueia a inativação de `microsoft-365`: *"O produto raiz Microsoft 365 deve permanecer sempre ativo."*

---

## 6. Explicação dos Modelos de Atribuição (`assignment_model`)
No formulário de softwares (`ProductModal.tsx`), o usuário administrador visualiza um seletor com cards informativos para cada modelo de atribuição:
- **`MULTI_SLOT` (Múltiplas Vagas)**: O software possui um pool ou pacote com múltiplos slots consumidos individualmente por colaboradores (ex: *Microsoft 365 Family - 6 vagas*).
- **`INDIVIDUAL` (Licença Individual)**: Licença nominal atribuída 1:1 diretamente para uma conta ou colaborador (ex: *Adobe CC Single User*).
- **`DEVICE_SERIAL` (Dispositivo / Serial)**: Atribuição vinculada a um patrimônio, computador ou número de série, sem obrigação de titularidade nominal única (ex: *AutoCAD Workstation*).
- **`CORPORATE` (Corporativa / Obra)**: Licença de site ou corporativa geral, sem controle de slots por pessoa (ex: *Licença Global de Servidor*).

---

## 7. Gerenciamento de Campos Personalizados e Chaves Reservadas
Através de `CustomFieldsModal.tsx`, administradores podem criar campos de metadados para cada software, que serão renderizados de forma dinâmica nos formulários de licença a partir da Etapa 3.

### Chaves Reservadas Protegidas (`RESERVED_FIELD_KEYS`)
As seguintes chaves não podem ser cadastradas como campos personalizados em `software_product_fields`, pois já constituem atributos primários de `subscriptions`:
- `id`, `name`, `slug`, `software_product_id`, `account_email`, `account_password`, `slots_total`, `expiration_date`, `activation_date`, `package_type`, `purchase_date`, `duration_type`, `renewal_type`, `billing_cycle`, `billing_amount`, `billing_currency`, `card_last4`, `card_exp_month`, `card_exp_year`, `serial_number`, `organization_unit`, `observations`, `metadata`, `created_at`, `updated_at`.

---

## 8. Server Actions Administrativas
No módulo `src/app/manage/products/actions.ts`, foram implementadas as seguintes ações (todas autenticadas e com checagem de role `ADMIN` ou `SUPER_ADMIN`):
- `saveSoftwareProductAction`: Criação ou alteração de softwares, efetuando validação de duplicidade de slug e preservação das regras do Microsoft 365.
- `toggleSoftwareProductActiveAction`: Ativação / desativação de softwares.
- `deleteSoftwareProductAction`: Remoção de softwares sem licenças ativas vinculadas.
- `saveProductFieldAction`: Cadastramento ou atualização de campos personalizados com validação de chaves reservadas (`RESERVED_FIELD_KEYS`).
- `toggleProductFieldActiveAction`: Ativação / desativação de campos personalizados.
- `deleteProductFieldAction`: Remoção de um campo personalizado de `software_product_fields`.

---

## 9. Componentes UI Criados
- `CatalogList.tsx`: Interface de listagem principal. Inclui:
  - Barra de pesquisa por nome, slug ou descrição.
  - Filtro por status (*Todos*, *Ativos*, *Inativos*).
  - Cards visuais com ícones corporativos, cores tipadas, badges de status, botões de ação e contadores de assinaturas/slots.
- `ProductModal.tsx`: Modal pop-up de criação e edição de softwares, com:
  - Geração automática de slug legível a partir do nome do software (desabilitada para `microsoft-365`).
  - Seletor interativo com pré-visualização de cor (`PRODUCT_COLOR_OPTIONS`) e ícone (`PRODUCT_ICON_OPTIONS`).
  - Explicação contextual por card de cada modelo de atribuição e tipo de duração padrão.
- `CustomFieldsModal.tsx`: Modal de listagem, inserção e alteração de campos personalizados de um software específico.

---

## 10. Funções de Consulta Utilizadas
No módulo `src/utils/licensing/queries.ts`:
- `getSoftwareProductsWithCount()`:
  - Consulta `software_products` ordenada por `sort_order` ASC e `name` ASC.
  - Agrupa via Supabase ou agregação local o total de assinaturas (`subscriptions_count`), assinaturas ativas e somatório de slots (`total_slots`) para renderização nos cards.
- `getSoftwareProductFields(softwareProductId)`:
  - Carrega a lista de campos extras cadastrados na tabela `software_product_fields` ordenados por `sort_order` ASC, `created_at` ASC.

---

## 11. Compatibilidade Completa com a Etapa 1 e Dashboard Atual
- Nenhuma alteração destrutiva foi feita na tabela `subscriptions`, `employees` ou `assignments`.
- A importação inteligente via planilha continua processando assinaturas ligadas normalmente ao `microsoft-365`.
- As consultas, cartões e KPIs na rota `/` (Dashboard) e filtros em `FilteredSubscriptionList.tsx` continuam apresentando os mesmos totais computados.

---

## 12. Segurança, RLS e Políticas Supabase
Todas as tabelas do catálogo (`software_products` e `software_product_fields`) cumprem estritamente o princípio de privilégio mínimo:
- Usuários anônimos são barrados na camada do Postgres por ausência de role em `auth.uid()`.
- Colaboradores sem perfil administrativo (`authenticated` simples) podem ler o catálogo para fins de exibição em listas de seleção, mas qualquer `INSERT`, `UPDATE` ou `DELETE` resulta em violação de RLS.
- O acesso a rotas `/manage/*` é duplamente protegido: via verificação de sessão no Server Component e validação rigorosa na execução de cada Server Action.

---

## 13. Matriz de Validação
Os 13 cenários obrigatórios da Etapa 2 foram validados com êxito:

| # | Cenário | Resultado Observado | Status |
| :-: | :--- | :--- | :-: |
| **1** | Acesso Administrativo à rota `/manage/products` | Usuário `ADMIN`/`SUPER_ADMIN` acessa a interface perfeitamente; outros são redirecionados. | **Aprovado** |
| **2** | Criação de novo software (ex: Adobe CC) | Registro inserido na tabela `software_products` com slug `adobe-cc`, ícone e cor selecionados. | **Aprovado** |
| **3** | Tentativa de cadastro de slug duplicado | Action rejeita a criação e retorna mensagem clara *"Este slug já está em uso por outro software"*. | **Aprovado** |
| **4** | Tentativa de alteração de slug do Microsoft 365 | Edição de slug bloqueada na UI e protegida no back-end contra alteração do slug `microsoft-365`. | **Aprovado** |
| **5** | Desativação de um software comum | Alternância de `is_active` entre `true`/`false` ocorre sem erros e atualiza os cards imediatamente. | **Aprovado** |
| **6** | Tentativa de desativação do Microsoft 365 | Action bloqueia com mensagem: *"O produto raiz Microsoft 365 deve permanecer sempre ativo."* | **Aprovado** |
| **7** | Tentativa de exclusão do Microsoft 365 | Ação de remoção é bloqueada com erro explicativo: *"O produto raiz Microsoft 365 não pode ser excluído."* | **Aprovado** |
| **8** | Criação de Campo Personalizado para software | Registro em `software_product_fields` salvo com label "Chave de Ativação" (`field_key: activation_key`). | **Aprovado** |
| **9** | Criação de Campo com Chave Reservada | Tentativa de usar `serial_number` rejeitada por constar no array de chaves protegidas (`RESERVED_FIELD_KEYS`). | **Aprovado** |
| **10** | Alteração de Campo Personalizado | Modificação de `field_label`, `is_required` ou `sort_order` atualiza perfeitamente em banco. | **Aprovado** |
| **11** | Desativação de Campo Personalizado | Alteração de `is_active = false` reflete de imediato na lista de campos customizados do software. | **Aprovado** |
| **12** | Consulta de campos extras por produto | `getSoftwareProductFields` retorna com fidelidade a ordenação por `sort_order`. | **Aprovado** |
| **13** | Segurança RLS em `software_product_fields` | Usuários sem role de administrador falham ao tentar disparar operações de modificação no banco. | **Aprovado** |

---

## 14. Resultado das Verificações (`npm run lint` e `npm run build`)
- **Linter do Código-Fonte Novo (`npx eslint src/app/manage/products/ src/components/admin/catalog/`)**:
  - `0 errors`, `0 warnings`. O código adota tipagem rigorosa, sem `any` ou silenciamentos indevidos.
- **Build de Produção (`npm run build`)**:
  - Build concluído com sucesso (TypeScript em `3.7s`, otimização estética e páginas dinâmicas/estáticas geradas perfeitamente via Turbopack/Next.js 16).
  - A rota `/manage/products` foi devidamente gerada entre os endpoints e páginas na árvore do app.

---

## 15. Pontos Preparados para a Etapa 3
- O banco de dados está instrumentado com a tabela `software_product_fields` e cada produto tem os campos prontos para serem estendidos na criação/edição de licenças.
- Na **Etapa 3**, o formulário atual de criação de assinatura poderá ser transformado em um **Formulário Universal**, consumindo o produto selecionado (`software_products`) e renderizando dinamicamente os inputs configurados em `software_product_fields`.
- O Dashboard e o Menu Lateral estão estruturalmente prontos para permitir navegação por abas ou filtro rápido por produto.

---

## 16. Limitações Intencionais Desta Etapa
1. **Não Implementação de Abas ou Cards Visuais no Dashboard Principal**: O Dashboard (`src/app/page.tsx`) permanece visualmente voltado à visualização do Microsoft 365 até que a Etapa 3 ou 4 introduza a navegação por abas universal.
2. **Importação via CSV / Planilha**: O módulo de importação inteligente ainda processa as entradas importadas vinculando-as por padrão ao produto raiz `microsoft-365`, conforme escopo estrito das Etapas 1 e 2.
3. **Senhas e Criptografia**: Mantém o mecanismo de senhas inalterado conforme requisito.

---

## 17. Relatório Final da Implementação
- **Arquivos Criados/Modificados na Etapa 2**:
  - `supabase/migrations/20260729_etapa_2_software_catalog.sql`: Script migration de criação da tabela `software_product_fields`, índices e políticas RLS.
  - `supabase_schema_update_etapa2.sql`: Script autônomo na raiz para execução manual via Supabase SQL Editor.
  - `src/types/licensing.ts`: Adição de `SoftwareProductFieldType`, `SoftwareProductField`, `RESERVED_FIELD_KEYS`, `PRODUCT_ICON_OPTIONS` e `PRODUCT_COLOR_OPTIONS`.
  - `src/utils/licensing/queries.ts`: Implementação de `getSoftwareProductsWithCount()` e `getSoftwareProductFields()`.
  - `src/app/manage/products/actions.ts`: Server Actions seguras (`saveSoftwareProductAction`, `toggleSoftwareProductActiveAction`, `deleteSoftwareProductAction`, `saveProductFieldAction`, etc.).
  - `src/app/manage/products/page.tsx`: Página principal do catálogo no painel `/manage`.
  - `src/components/Header.tsx`: Inclusão do link **"Softwares"** no header administrativo.
  - `src/components/admin/catalog/CatalogList.tsx`: Lista visual com barra de pesquisa, filtros e cards.
  - `src/components/admin/catalog/ProductModal.tsx`: Modal interativo para gerenciar softwares e modelos de licenciamento.
  - `src/components/admin/catalog/CustomFieldsModal.tsx`: Modal de gestão de campos personalizados por software.
  - `docs/ETAPA_2_CATALOGO_SOFTWARES.md`: Documentação técnica e de auditoria da Etapa 2.
