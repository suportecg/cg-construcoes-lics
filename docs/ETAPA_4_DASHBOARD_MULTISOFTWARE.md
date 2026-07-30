# ETAPA 4: REDESIGN DA DASHBOARD E DA EXPERIÊNCIA VISUAL MULTISOFTWARE

## 1. Visão Geral da Etapa 4
A **Etapa 4** representa a consolidação visual da evolução multisoftware da plataforma **LicenceControl**. Anteriormente estruturada em torno de uma visualização engessada voltada exclusivamente para o **Microsoft 365**, a Dashboard principal (`src/app/page.tsx`) foi completamente reconfigurada para atuar como uma **Visão Executiva Multisoftware**, permitindo o acompanhamento centralizado, dinâmico e em tempo real de todos os softwares catalogados na empresa (Microsoft 365, Adobe, Power BI, AutoCAD, CorelDRAW, SketchUp, entre outros).

---

## 2. Problema Resolvido
- **Eliminação do Acoplamento ao Microsoft 365**: A interface anterior focava seus cards, contagens e links apenas em assinaturas "família/6 vagas" e pacotes Microsoft 365.
- **Visibilidade Executiva Consolidada**: O usuário não precisa mais procurar licenças espalhadas em listas extensas; agora possui um painel executivo com cards individuais por software ativo no catálogo (`software_products`).
- **Navegação Modular**: Substituiu-se links engessados no cabeçalho por módulos funcionais (`Dashboard`, `Licenças`, `Softwares`, `Administradores`).
- **Alerta e Prevenção Inteligentes**: Sistema visual que destaca colaboradores sem licença e assinaturas próximas do vencimento, sem gerar poluição visual com alertas vazios.

---

## 3. Arquitetura da Nova Dashboard
A arquitetura baseia-se na separação de responsabilidades entre **Server Components** para cálculo analítico e **Client Components** modulares em `src/components/dashboard/`:
- **Página Principal (`src/app/page.tsx`)**: Atua como Server Component de agregação. Executa uma única consulta combinada ao banco de dados Supabase via `Promise.all`, calcula estatísticas em memória e passa propriedades limpas aos componentes visuais.
- **Hierarquia Visual**:
  1. **Cabeçalho Executivo**: Título, descrição e ação rápida `+ Nova Licença`.
  2. **KPIs Superiores (`DashboardSummaryCards`)**: 6 cards consolidados para a empresa.
  3. **Alertas Condicionais (`DashboardAlerts`)**: Banners de alta prioridade exibidos apenas em caso de ocorrências reais.
  4. **Catálogo de Softwares (`SoftwareOverviewGrid`)**: Cards individuais por produto de software ativo.
  5. **Próximos Vencimentos & Distribuição**: Grid inferior de 2 colunas com `UpcomingExpirations` e `SoftwareDistributionCard`.
  6. **Tabela Detalhada Colapsável (`CollapsibleSubscriptionList`)**: Tabela interativa opcional para exploração rápida sem comprometer a limpeza do topo executivo.

---

## 4. Reorganização do Cabeçalho e Navegação (`Header.tsx`)
O componente `src/components/Header.tsx` foi atualizado com foco na experiência corporativa:
- **Subtítulo do Logo**: Alterado de `"Microsoft 365"` para `"Gestão de Licenças"`.
- **Links Modulares**:
  - `Dashboard` (`/`)
  - `Licenças` (`/manage`)
  - `Softwares` (`/manage/products`)
  - `Administradores` (`/manage/users`)
- **Segurança de Perfis**: Mantém integralmente a autenticação via Supabase Auth, exibição de nome do usuário logado e restrições de visibilidade conforme os papéis `ADMIN` e `SUPER_ADMIN`.

---

## 5. Agregação no Servidor (`src/app/page.tsx`)
A agregação de todas as métricas acontece no servidor, durante a renderização do App Router do Next.js 16:
- Agrupa assinaturas por `software_product_id` (com fallback automático para o slug `microsoft-365` em assinaturas legadas que tenham o ID nulo).
- Calcula capacidade, vagas livres e ocupadas aplicando regras específicas do `assignment_model` do produto.
- Calcula status de expiração e ordena assinaturas com vencimentos reais de forma decrescente por urgência.

---

## 6. Sem N+1 Consultas (Performance de Queries)
Para garantir alta performance e escalabilidade, o Server Component elimina o anti-pattern de **N+1 consultas**. A página carrega todos os dados necessários em uma única execução em paralelo:
```ts
const [
  { data: subscriptionsData },
  { data: assignmentsData },
  { data: employeesData },
  activeProducts,
] = await Promise.all([
  supabase.from("subscriptions").select("*, software_product:software_products(*)").order("expiration_date", { ascending: true }),
  supabase.from("assignments").select("*, employees(*)"),
  supabase.from("employees").select("*"),
  getActiveSoftwareProducts(supabase),
]);
```
Nenhuma consulta adicional ao Supabase é realizada dentro de loops ou na renderização dos cartões visuais.

---

## 7. Estrutura de Diretórios e Novos Componentes (`src/components/dashboard/`)
Foram criados 6 componentes modulares em `src/components/dashboard/`:
1. `DashboardSummaryCards.tsx` — Cards de KPI superior.
2. `SoftwareOverviewGrid.tsx` — Grade organizadora dos produtos do catálogo.
3. `SoftwareOverviewCard.tsx` — Card visual individual de cada produto.
4. `DashboardAlerts.tsx` — Banners condicionais de alerta.
5. `UpcomingExpirations.tsx` — Lista real ordenada dos próximos vencimentos.
6. `SoftwareDistributionCard.tsx` — Resumo visual de ocupação/capacidade por software.
7. `CollapsibleSubscriptionList.tsx` — Wrapper colapsável da lista detalhada de assinaturas.

---

## 8. Funcionamento de `DashboardSummaryCards.tsx`
Renderiza 6 cards com estilização `glass-panel` e bordas dinâmicas em gradiente de cor:
- **Softwares Cadastrados**: Contagem de produtos ativos (`is_active: true`).
- **Licenças Totais**: Soma das vagas/capacidade de todas as assinaturas.
- **Licenças em Uso**: Vagas/licenças atualmente atribuídas a colaboradores reais.
- **Licenças Livres**: Vagas/licenças disponíveis para atribuição imediata.
- **Vencem em 30 dias**: Assinaturas regulares expiram no intervalo 0 a 30 dias.
- **Vencidas**: Assinaturas regulares cuja data de vencimento já é anterior à data de hoje.

---

## 9. Funcionamento de `SoftwareOverviewGrid.tsx` e `SoftwareOverviewCard.tsx`
- Exibe o **catálogo visual ativo da empresa**.
- Se nenhum produto estiver ativo, renderiza um **Empty State corporativo** convidando o usuário a cadastrar softwares no Catálogo.
- Cada `SoftwareOverviewCard` mostra o ícone e cor personalizados do produto (`icon_key` / `color_key`), badge com o modelo de atribuição, total de assinaturas, grade estatística (Totais | Atribuídas | Livres), indicador de status de vencimento e botão **"Gerenciar ->"** apontando para `/manage?software=<slug>`.

---

## 10. Funcionamento de `DashboardAlerts.tsx`
- Componente 100% dinâmico que retorna `null` caso todas as assinaturas e colaboradores estejam em situação regular.
- **Cores semânticas**:
  - Vermelho (`Crítico`): Colaboradores sem nenhuma licença atribuída ou Assinaturas Vencidas.
  - Amarelo (`Atenção`): Assinaturas que vencem em até 30 dias.
- Cada card de alerta contém link clicável para a rota de Gestão já filtrada com o critério correspondente (`/manage?status=unassigned`, `/manage?status=vencidas`, `/manage?status=vencimento`).

---

## 11. Funcionamento de `UpcomingExpirations.tsx`
- Apresenta a lista das 6 assinaturas com vencimento manual mais próximo.
- **Filtragem inteligente de regras de negócio**:
  - Exclui assinaturas com data iniciando em `2099` ou `renewal_type === "AUTOMATIC_CARD"` (Renovação no Cartão / Automática).
  - Exclui assinaturas com `duration_type === "PERPETUAL"` ou `"NO_EXPIRATION"` (Licença Vitalícia / Sem Vencimento).
- Exibe badges coloridos para indicar *"Vencida"*, *"Vence hoje"* ou *"{N} dias"*.
- Se não houver itens a vencer, apresenta o estado de UI: *"Nenhum vencimento próximo"*.

---

## 12. Funcionamento de `SoftwareDistributionCard.tsx`
- Resumo de ocupação comparativo entre softwares cadastrados.
- Em atendimento à diretriz de não fabricar dados de auditoria se não existirem, apresenta barras de progresso percentuais calculadas com base nos totais reais de vagas em uso sobre a capacidade cadastrada (`assignedCount / totalCapacity`).
- Exibe de forma simples o progresso em gradiente, mudando para amarelo (>= 70%) ou vermelho (>= 90%) conforme a taxa de ocupação.

---

## 13. Funcionamento do Wrapper `CollapsibleSubscriptionList.tsx`
- Envolve o componente existente `FilteredSubscriptionList`.
- Garante a diretriz de **visão executiva limpa por padrão**: a tabela completa é ocultada sob um botão retrátil `"Exibir Tabela Completa de Assinaturas ({N})"`.
- Caso a URL possua parâmetro `?filter=<critério>`, a tabela abre automaticamente expandida para facilitar inspeções profundas.

---

## 14. Integração com a Gestão de Licenças via Parâmetros URL (`/manage`)
A rota `/manage/page.tsx` foi atualizada com o componente `ManageURLParamsHandler` envolvido em `<Suspense>`:
- Captura os query parameters `?software=<slug-ou-id>`, `?status=<status>` e `?search=<term>`.
- O filtro por software em `filteredSubscriptions` foi aprimorado para checar simultaneamente o UUID do produto e o **slug** do produto (`prod?.slug === selectedSoftwareFilter`).
- Permite navegação direta a partir de qualquer card da Dashboard para o painel de gestão já pré-filtrado.

---

## 15. Respeito aos Modelos de Atribuição e "Sem Usuário"
A agregação multisoftware obedece estritamente às definições da **Etapa 3**:
- **`MULTI_SLOT`**: O total de licenças é a soma de `slots_total` de cada assinatura.
- **`INDIVIDUAL` / `DEVICE_SERIAL` / `CORPORATE`**: O total de licenças considera 1 licença/vaga por assinatura.
- **Placeholder "Sem usuário"**: Vagas ou atribuições associadas ao empregado `"Sem usuário"` são automaticamente contabilizadas como **Livres / Disponíveis**, garantindo consistência no saldo da empresa.

---

## 16. Compatibilidade Retroativa
- **Microsoft 365**: As 6 vagas padrão, renovação em `2099` e gestão de contas mãe/filha continuam intactas.
- **Catálogo de Softwares (Etapa 2)**: Os campos dinâmicos `software_product_fields` permanecem suportados no modal de edição universal em `/manage`.
- **Formulário Universal (Etapa 3)**: A página `/manage` mantida sem regressões.

---

## 17. Identidade Visual Executiva e Design System
- Estilo coeso utilizando tokens de cor (`brand-primary`, `brand-secondary`, `card-border`), classes utilitárias de vidro (`glass-panel`, `glass-card`) e tipografia moderna em escala hierárquica.
- Paleta de ícones padronizada com Lucide React.
- Zero uso de frameworks CSS conflitantes (sem dependência de Tailwind incompatível ou bibliotecas legadas).

---

## 18. Resumo da Verificação Técnica
- **Linter (`npx eslint`)**: 100% de conformidade com as regras de hooks e regras React 19.
- **Type Checking (`tsc`)**: Zero erros ou avisos de tipagem nos tipos e interfaces estendidas em `src/types/licensing.ts` e componentes de dashboard.
- **Build de Produção (`npm run build`)**: Compilação executada com sucesso via Next.js 16 (Turbopack) em ambiente estático e dinâmico, gerando todas as rotas sem falhas ou regressões.
