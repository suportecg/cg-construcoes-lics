# ETAPA 7.5 — ARQUITETURA DEFINITIVA DE NAVEGAÇÃO, SIDEBAR E WORKSPACES

## 1. Visão Geral e Objetivo Arquitetural
A Etapa 7.5 consolidou o **LicenceControl** como uma plataforma multisoftware verdadeiramente modular e escalável, corrigindo a arquitetura de navegação para separar de forma limpa a **Visão Executiva Geral** da **Operação Diária em Workspaces Específicos**.

---

## 2. Padrão de Navegação: AppSidebar Inteligente e Comutação de Contexto
A navegação principal do sistema passou a ser controlada por uma barra lateral vertical fixa e colapsável (`AppSidebar.tsx`), operando em dois modos automáticos:

1. **Modo Visão Executiva (`/`, `/manage`)**:
   - Apresenta o link principal de `Dashboard Geral` / `Visão Executiva`.
   - Lista os **Workspaces / Softwares Autorizados** para o usuário logado (ex: *Microsoft 365*, *Adobe*, *AutoCAD*, etc.) com seus respectivos ícones e cores dinâmicas de tema.
   - Apresenta os links de Administração Global (`Configurações`, `Catálogo de Softwares` e `Administradores` - restrito ao nível `SUPER_ADMIN`).

2. **Modo Workspace Contextual (`/software/[slug]/*`)**:
   - É ativado automaticamente quando o usuário navega para qualquer rota dentro do escopo de um software (`/software/[slug]`).
   - Apresenta o botão **"← Visão Geral"** para retornar ao painel executivo.
   - Apresenta um **Badge Visual do Software Ativo** no topo da sidebar.
   - Lista os **Módulos Contextuais** exclusivos do software atual:
     - **Dashboard**: ` /software/[slug]`
     - **Licenças**: ` /software/[slug]/licenses`
     - **Colaboradores**: ` /software/[slug]/employees`
     - **Atribuições** (rotulado dinamicamente conforme modelo: *"Vagas & Slots"*, *"Seriais & Dispositivos"* ou *"Alocação Organizacional"*): ` /software/[slug]/assignments`
     - **Importação**: ` /software/[slug]/import`
     - **Configurações**: ` /software/[slug]/settings`
   - Permite **comutação rápida de workspace** através do menu inferior "Outros Workspaces".

---

## 3. Comportamento Visual e Mobile
- **Desktop Colapsável e Fixa**: A sidebar inicia por padrão com largura compacta (`w-16`) para maximizar a área de dados. Ao passar o cursor ou clicar no botão de fixar (`Pin`), ela expande suavemente (`w-64`) utilizando `transition-all duration-300`, apresentando rótulos completos e informações detalhadas.
- **Gaveta Mobile (Drawer)**: Em dispositivos móveis, um botão superior esquerdo de menu abre a sidebar expandida em formato overlay sobrepondo a tela com backdrop blur.

---

## 4. Segurança e RLS (VIEW_WORKSPACE)
- A listagem de softwares no menu lateral consulta dinamicamente a tabela `software_products` (onde `is_active = true`).
- A aplicação respeita rigorosamente as políticas do banco de dados (RLS) e a verificação de permissões granulares no backend (`requirePermission({ permission: "VIEW_WORKSPACE", softwareProductId: ... })`).
- Usuários com perfil `SUPER_ADMIN` ou permissão global acessam todos os softwares ativos; administradores granulares visualizam apenas os softwares explicitamente liberados na tabela `profile_permissions`.

---

## 5. Separação de Responsabilidade: Visão Executiva vs Operação
- **Dashboard Geral (`/`)**: Removida a tabela operacional colapsável misturada de assinaturas (`CollapsibleSubscriptionList`). A página inicial concentra-se em **indicadores executivos globais** (`DashboardSummaryCards`, `DashboardAlerts`), **visão consolidada de cards por produto** (`SoftwareOverviewGrid`) com botão *"Acessar Workspace"*, **vencimentos próximos** e **distribuição multisoftware**.
- **Operação no Workspace (`/software/[slug]/*`)**: A criação de licenças e a visualização de assinaturas estão encapsuladas dentro de cada workspace, utilizando `UniversalLicenseModal` bloqueado e pré-selecionado no software correspondente (`defaultProductId`).
