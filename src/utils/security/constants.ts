// ETAPA 6: WORKSPACES POR SOFTWARE E SISTEMA DE PERMISSÕES GRANULARES
// Definições centralizadas de permissões e atalhos

export const SOFTWARE_PERMISSIONS = {
  VIEW_WORKSPACE: {
    key: "VIEW_WORKSPACE",
    name: "Ver Workspace",
    description: "Permite visualizar o software na barra lateral e acessar seu workspace.",
    category: "leitura"
  },
  VIEW_LICENSES: {
    key: "VIEW_LICENSES",
    name: "Ver Licenças",
    description: "Permite visualizar e buscar assinaturas e licenças do software.",
    category: "leitura"
  },
  CREATE_LICENSE: {
    key: "CREATE_LICENSE",
    name: "Criar Licenças",
    description: "Permite cadastrar novas assinaturas e licenças neste software.",
    category: "operacoes"
  },
  EDIT_LICENSE: {
    key: "EDIT_LICENSE",
    name: "Editar Licenças",
    description: "Permite atualizar dados e metadados de assinaturas e licenças.",
    category: "operacoes"
  },
  DELETE_LICENSE: {
    key: "DELETE_LICENSE",
    name: "Excluir Licenças",
    description: "Permite remover assinaturas do software em definitivo.",
    category: "operacoes"
  },
  ASSIGN_LICENSE: {
    key: "ASSIGN_LICENSE",
    name: "Atribuir Licenças",
    description: "Permite alocar ou desvincular colaboradores nas vagas e licenças.",
    category: "operacoes"
  },
  MANAGE_EMPLOYEES: {
    key: "MANAGE_EMPLOYEES",
    name: "Gerenciar Colaboradores",
    description: "Permite visualizar e gerenciar colaboradores vinculados ao software.",
    category: "operacoes"
  },
  IMPORT_LICENSES: {
    key: "IMPORT_LICENSES",
    name: "Importar Licenças",
    description: "Permite executar importações via planilha (escopo SOFTWARE).",
    category: "operacoes"
  },
  EXPORT_LICENSES: {
    key: "EXPORT_LICENSES",
    name: "Exportar Licenças",
    description: "Permite exportar dados de licenças e atribuições em formato CSV/Excel.",
    category: "leitura"
  },
  VIEW_CREDENTIALS: {
    key: "VIEW_CREDENTIALS",
    name: "Ver Credenciais",
    description: "Permite revelar senhas e chaves sensíveis de licenças.",
    category: "seguranca"
  },
  MANAGE_SOFTWARE_SETTINGS: {
    key: "MANAGE_SOFTWARE_SETTINGS",
    name: "Gerenciar Configurações",
    description: "Permite editar nome, slug, modelo e campos customizados do software.",
    category: "administracao"
  }
} as const;

export const GLOBAL_PERMISSIONS = {
  VIEW_GLOBAL_DASHBOARD: {
    key: "VIEW_GLOBAL_DASHBOARD",
    name: "Dashboard Geral",
    description: "Permite acessar a visão executiva global com todos os softwares consolidados.",
    category: "geral"
  },
  MANAGE_SOFTWARE_CATALOG: {
    key: "MANAGE_SOFTWARE_CATALOG",
    name: "Catálogo de Softwares",
    description: "Permite criar, editar ou desativar softwares no catálogo da plataforma.",
    category: "geral"
  },
  MANAGE_ADMIN_USERS: {
    key: "MANAGE_ADMIN_USERS",
    name: "Gerenciar Administradores",
    description: "Exclusiva para SUPER_ADMIN. Permite cadastrar ou remover administradores.",
    category: "admin"
  },
  MANAGE_GLOBAL_SETTINGS: {
    key: "MANAGE_GLOBAL_SETTINGS",
    name: "Configurações Globais",
    description: "Permite alterar parâmetros globais da plataforma.",
    category: "admin"
  },
  IMPORT_GLOBAL: {
    key: "IMPORT_GLOBAL",
    name: "Importação Global (Limpar Banco)",
    description: "Acesso de alto risco. Permite executar importação no modo replace_all GLOBAL.",
    category: "admin"
  }
} as const;

export type SoftwarePermissionKey = keyof typeof SOFTWARE_PERMISSIONS;
export type GlobalPermissionKey = keyof typeof GLOBAL_PERMISSIONS;
export type PermissionKey = SoftwarePermissionKey | GlobalPermissionKey;

export const PERMISSION_PRESETS = {
  FULL_ACCESS: {
    name: "Conceder acesso completo",
    permissions: Object.keys(SOFTWARE_PERMISSIONS) as SoftwarePermissionKey[]
  },
  READ_ONLY: {
    name: "Somente leitura",
    permissions: ["VIEW_WORKSPACE", "VIEW_LICENSES", "EXPORT_LICENSES"] as SoftwarePermissionKey[]
  },
  OPERATIONS: {
    name: "Operações de licença",
    permissions: [
      "VIEW_WORKSPACE",
      "VIEW_LICENSES",
      "CREATE_LICENSE",
      "EDIT_LICENSE",
      "ASSIGN_LICENSE",
      "MANAGE_EMPLOYEES"
    ] as SoftwarePermissionKey[]
  },
  NO_ACCESS: {
    name: "Sem acesso",
    permissions: [] as SoftwarePermissionKey[]
  }
} as const;
