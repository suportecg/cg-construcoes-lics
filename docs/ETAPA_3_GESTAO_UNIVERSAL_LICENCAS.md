# ETAPA 3 — Gestão Universal de Licenças e Formulário Universal

## 1. Visão Geral
A **Etapa 3** da evolução para plataforma corporativa multisoftware conclui a transformação do **LicenceControl** em um ecossistema agnóstico a fabricantes de software.
Esta etapa substitui a gestão legada (estritamente orientada ao Microsoft 365) por uma **Gestão Universal de Licenças**, capaz de acomodar assinaturas, licenças vitalícias e chaves avulsas de múltiplos softwares (e.g., Microsoft 365, Adobe Creative Cloud, Power BI, AutoCAD, CorelDRAW, SketchUp, entre outros cadastrados no catálogo).

---

## 2. Componentes Implementados

### 2.1 Formulário Universal (`UniversalLicenseModal.tsx`)
- **Seletor de Catálogo Dinâmico**: Permite escolher qualquer software ativo da tabela `software_products` (via modal independente ou pré-seleção a partir do card do software na rota `/manage`).
- **Campos Nativos e Customizados (JSONB)**:
  - Campos nativos padrão da entidade `subscriptions` (Nome, E-mail, Senha, Duração, Renovação, Vagas, Ciclo Financeiro, Dados de Cartão, Setor, Observações).
  - Campos dinâmicos provenientes de `software_product_fields`, renderizados automaticamente conforme o produto selecionado (`TEXT`, `NUMBER`, `DATE`, `BOOLEAN`, `SELECT`, etc.) com validação de obrigatoriedade nativa.
- **Adaptação ao Modelo de Atribuição (`assignment_model`)**:
  - Para `MULTI_SLOT`: Inicializa ou permite editar número de vagas (`slots_total`), respeitando a regra de não permitir redução abaixo da quantidade de colaboradores já atribuídos.
  - Para `INDIVIDUAL`: Trava automaticamente em 1 vaga (`slots_total = 1`).
- **Lógica de Datas e Renovação Automática**:
  - Distingue `SUBSCRIPTION`, `PERPETUAL` e `NO_EXPIRATION`.
  - Para renovação via cartão (`AUTOMATIC_CARD`), mantém compatibilidade com a data mágica `2099-12-31`.

### 2.2 Visualizador de Detalhes (`LicenseDetailModal.tsx`)
- Exibe de forma limpa e estruturada as informações gerais, financeiras, credenciais e os campos dinâmicos personalizados da licença.
- Lista os colaboradores atribuídos à licença em tempo real.
- Suporta transição direta para o modo de edição com o botão "Editar Licença".
- Refatorado com tipagem TypeScript forte (`DetailSubscription`, `DetailAssignment`), eliminando usos de `any`.

---

## 3. Integração na Rota `/manage`

### 3.1 Filtros Dinâmicos de Catálogo
- **Filtro por Software**: Pílulas interativas (`All`, `Microsoft 365`, `Adobe`, etc.) com contadores dinâmicos de licenças associadas.
- **Filtro de Status**: Pílulas adicionais para filtragem por situação de vencimento (`Ativas`, `Vencidas`, `A Vencer em 30 dias`, `Renovação Automática`, `Vitalícias / Sem Vencimento`).
- **Barra de Busca Multifuncional**: Filtra simultaneamente por Nome da conta, E-mail, Unidade Organizacional e Nome do software.

### 3.2 Atualização Visual da Listagem
- Exibição de **badges temáticos de cores** (`PRODUCT_COLOR_OPTIONS`) com o nome em uppercase do software em cada card da lista.
- Distinção visual clara entre licenças de Assinatura, Vitalícias, Sem Vencimento e Automáticas.
- Ações contextuais em cada linha:
  - Ver Detalhes (`LicenseDetailModal`).
  - Editar Licença Universal (`UniversalLicenseModal`).
  - Renovação rápida (+1 ano).
  - Exclusão com verificação de segurança.

---

## 4. Conformidade Arquitetural e Segurança (RLS)

- **Ações de Backend (`src/app/manage/licenses/actions.ts`)**:
  - Execução segura no servidor via Server Actions (`"use server"`).
  - Verificação obrigatória do perfil (`ADMIN` ou `SUPER_ADMIN`) usando `checkAdminAuth()`.
  - Compatibilidade com Row Level Security (RLS) no Supabase.
  - Transações de inserção, atualização e transição de atribuições (`assignments`) que preservam o histórico de slots ("Sem usuário").

---

## 5. Validação e Testes de Conformidade
- **Verificação Linter**: A suíte do `@typescript-eslint` e do `eslint-config-next` passa com **0 erros** em todos os componentes reescritos e refatorados.
- **Build de Produção**: `npm run build` executado com sucesso (compilação de rotas em Next.js 16 com Turbopack sem falhas ou regressões de tipagem).
- **Compatibilidade Legada**: 100% de compatibilidade preservada com as licenças existentes de Microsoft 365 importadas ou recriadas no banco.
