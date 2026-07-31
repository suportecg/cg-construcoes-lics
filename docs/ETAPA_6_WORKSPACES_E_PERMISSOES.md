# ETAPA 6 — WORKSPACES POR SOFTWARE E SISTEMA DE PERMISSÕES GRANULARES

Esta documentação detalha a arquitetura, o modelo de segurança e a experiência de uso implementadas na **Etapa 6** da evolução multisoftware do **LicenceControl**.

---

## 1. Visão Geral

Até a Etapa 5, a plataforma gerenciava diversos softwares (Microsoft 365, Adobe, AutoCAD, Power BI, etc.) em uma estrutura centralizada com controle binário de acesso (`SUPER_ADMIN` e `ADMIN`). 

A **Etapa 6** introduz dois conceitos estruturais fundamentais:
1. **Workspaces Individuais por Software (`/software/[slug]`)**: Ambientes isolados e dedicados à gestão técnica de um único software, com barra lateral exclusiva, métricas focadas, listagem de licenças, atribuições de colaboradores, importação segmentada e configurações próprias.
2. **Sistema de Permissões Granulares (RBAC Scoped)**: Controle de autorização minucioso por software e ação, permitindo, por exemplo, que um usuário seja administrador com plenos direitos para **Adobe** e tenha apenas leitura (ou nenhum acesso) para **Microsoft 365**.

---

## 2. Arquitetura do Banco de Dados (Supabase)

### 2.1. Tabela `profile_permissions`

Foi criada a tabela `profile_permissions` para armazenar as permissões atribuídas a cada perfil de administrador:

```sql
CREATE TABLE IF NOT EXISTS public.profile_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    software_product_id UUID REFERENCES public.software_products(id) ON DELETE CASCADE,
    permission_key TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_profile_software_permission UNIQUE (profile_id, software_product_id, permission_key)
);
```

- **`profile_id`**: Chave estrangeira para a conta do usuário (`profiles`).
- **`software_product_id`**: ID do software no catálogo (`software_products`). Quando **`NULL`**, representa uma **permissão global** ou acesso curinga a todo o sistema para aquela permissão.
- **`permission_key`**: Identificador canônico da permissão (ex: `VIEW_WORKSPACE`, `CREATE_LICENSE`, `IMPORT_LICENSES`, etc.).

### 2.2. Políticas de Segurança (Row Level Security - RLS)

Todas as tabelas críticas (`subscriptions`, `assignments`, `software_products`, `software_product_fields`, `profile_permissions`) possuem RLS ativadas com as seguintes diretrizes:
- **SUPER_ADMIN**: Acesso irrestrito (leitura, escrita e exclusão) a qualquer registro.
- **ADMIN**:
  - Para leitura de licenças ou atribuições: O usuário precisa possuir a permissão canônica para aquele `software_product_id` ou possuir permissão global (`software_product_id IS NULL`).
  - Para escrita/exclusão: Validação estrita por software via funções seguras em Postgres ou via validação no servidor (Server Actions / API endpoints).

---

## 3. Matriz de Permissões

As permissões estão divididas em dois catálogos centralizados em `src/utils/security/constants.ts`:

### 3.1. Permissões de Software (`SOFTWARE_PERMISSIONS`)

| Chave (`permission_key`) | Nome Amigável | Categoria | Descrição |
| :--- | :--- | :--- | :--- |
| `VIEW_WORKSPACE` | Ver Workspace | Leitura | Permite visualizar o software na navegação e acessar o painel `/software/[slug]`. |
| `VIEW_LICENSES` | Ver Licenças | Leitura | Permite visualizar assinaturas, licenças e suas atribuições neste software. |
| `CREATE_LICENSE` | Criar Licenças | Operações | Permite cadastrar novas assinaturas e licenças no software. |
| `EDIT_LICENSE` | Editar Licenças | Operações | Permite modificar metadados, valores de vencimento e campos nativos/customizados. |
| `DELETE_LICENSE` | Excluir Licenças | Operações | Permite remover assinaturas em definitivo do software. |
| `ASSIGN_LICENSE` | Atribuir Licenças | Operações | Permite vincular ou desvincular colaboradores a vagas/slots de licenças. |
| `MANAGE_EMPLOYEES` | Gerenciar Colaboradores | Operações | Permite consultar e gerenciar colaboradores vinculados a este software. |
| `IMPORT_LICENSES` | Importar Licenças | Operações | Permite executar importações via planilha e CSV com escopo `SOFTWARE`. |
| `EXPORT_LICENSES` | Exportar Licenças | Leitura | Permite exportar relatórios CSV/Excel dos dados deste software. |
| `VIEW_CREDENTIALS` | Ver Credenciais | Segurança | Permite revelar senhas de conta, seriais ou chaves sensíveis de licença. |
| `MANAGE_SOFTWARE_SETTINGS` | Gerenciar Configurações | Administração | Permite modificar nome, ícone, modelo de alocação e campos personalizados. |

### 3.2. Permissões Globais (`GLOBAL_PERMISSIONS`)

| Chave (`permission_key`) | Nome Amigável | Categoria | Descrição |
| :--- | :--- | :--- | :--- |
| `VIEW_GLOBAL_DASHBOARD` | Dashboard Geral | Geral | Acesso à visão executiva consolidada em `/manage` (KPIs multisoftware). |
| `MANAGE_SOFTWARE_CATALOG` | Catálogo de Softwares | Geral | Criação, alteração ou desativação de softwares na plataforma (`/manage/products`). |
| `MANAGE_ADMIN_USERS` | Gerenciar Administradores | Admin | **Exclusiva para SUPER_ADMIN**. Permite cadastrar/editar administradores e permissões. |
| `MANAGE_GLOBAL_SETTINGS` | Configurações Globais | Admin | Modificação de parâmetros gerais do sistema e renovação. |
| `IMPORT_GLOBAL` | Importação Global | Admin | Execução de importação global com substituição total de banco (`replace_all` GLOBAL). |

### 3.3. Presets de Atribuição Rápida

Para facilitar o trabalho da gestão no modal de permissões, foram criados 4 predefinições automáticas:
1. **Acesso Completo (`FULL_ACCESS`)**: Marca todas as 11 permissões de software.
2. **Operações de Licença (`OPERATIONS`)**: Libera visualização, criação, edição, atribuição de licenças e gestão de colaboradores.
3. **Somente Leitura (`READ_ONLY`)**: Libera apenas `VIEW_WORKSPACE`, `VIEW_LICENSES` e `EXPORT_LICENSES`.
4. **Sem Acesso (`NO_ACCESS`)**: Revoga todas as permissões no software selecionado.

---

## 4. Workspaces Individuais (`/software/[slug]`)

Cada software cadastrado no catálogo possui seu próprio Workspace acessível através de rotas dedicadas no App Router:

```
src/app/software/[slug]/
├── layout.tsx         -> Layout com barra lateral do Workspace e verificação de VIEW_WORKSPACE
├── page.tsx           -> Visão geral (Dashboard do Software: KPIs, vencimentos próximos, ocupação)
├── licenses/          -> Gestão de Assinaturas e Licenças do software com filtros locais
├── assignments/       -> Central de Atribuição por Vaga / Slot ou Colaborador
├── employees/         -> Colaboradores atendidos por licenças deste produto
├── import/            -> Assistente de Importação em Escopo de Software
└── settings/          -> Parámetros, modelo de atribuição e gestão de campos personalizados
```

### 4.1. Navegação Baseada em Autorização
- O seletor de Workspaces na lateral esquerda exibe exclusivamente os softwares onde o administrador possui a permissão `VIEW_WORKSPACE` (ou onde for `SUPER_ADMIN`).
- Tentativas de acesso direto à URL de um software sem autorização resultam em redirecionamento ou exibição de mensagem de acesso negado.

---

## 5. Proteção no Backend (Server-Side Enforcement)

A segurança não depende de ocultação visual no frontend. Todas as **Server Actions** (`src/app/manage/licenses/actions.ts`, `src/app/manage/products/actions.ts`, etc.) e **rotas de API** executam validações explícitas de autorização através das utilidades de servidor:

### 5.1. `requirePermission`
```typescript
import { requirePermission } from "@/utils/security/permissions";

const check = await requirePermission({
  permission: "CREATE_LICENSE",
  softwareProductId: sub.software_product_id
});

if (!check.authorized) {
  return { success: false, error: check.error };
}
```

### 5.2. `requireGlobalPermission`
Utilizado para ações em nível de sistema ou catálogo:
```typescript
import { requireGlobalPermission } from "@/utils/security/permissions";

const check = await requireGlobalPermission({
  permission: "MANAGE_SOFTWARE_CATALOG"
});

if (!check.authorized) {
  return { success: false, error: check.error };
}
```

### 5.3. Proteção no Endpoint de Importação (`/api/import/execute`)
- Importações em modo **SOFTWARE** exigem autorização canônica `IMPORT_LICENSES` para o software alvo.
- Importações com escopo **GLOBAL** e modo destrutivo **replace_all** permanecem estritamente protegidas por trava `SUPER_ADMIN`.

---

## 6. Interface de Gestão de Usuários (`/manage/users`)

No painel administrativo:
- Foi integrado o componente `PermissionModal`, um modal de controle de permissões que permite gerenciar matrizes de forma interativa por software.
- Permite filtrar softwares do catálogo, usar presets ou alternar permissões granulares com um clique.
- A exclusão de administradores ou bloqueio permanente de contas é restrita à função `SUPER_ADMIN`, garantindo que sempre exista pelo menos uma conta primária ativa.
- Conta primária configurada via variáveis de ambiente (`ADMIN_EMAIL`, `ADMIN_PASSWORD`) no `.env` é protegida e recriada pelo sistema de bootstrap em caso de reinicialização de base.
