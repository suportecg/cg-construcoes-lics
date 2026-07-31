export type AssignmentModel =
  | "MULTI_SLOT"
  | "INDIVIDUAL"
  | "DEVICE_SERIAL"
  | "CORPORATE";

export type DurationType =
  | "SUBSCRIPTION"
  | "PERPETUAL"
  | "NO_EXPIRATION";

export type RenewalType =
  | "MANUAL"
  | "AUTOMATIC_CARD"
  | "NOT_APPLICABLE";

export type BillingCycle =
  | "MONTHLY"
  | "ANNUAL"
  | "ONE_TIME"
  | "OTHER"
  | "NOT_APPLICABLE";

export const ASSIGNMENT_MODELS: Record<AssignmentModel, string> = {
  MULTI_SLOT: "Multi-slot (Família / Compartilhado)",
  INDIVIDUAL: "Individual por Colaborador",
  DEVICE_SERIAL: "Dispositivo / Serial",
  CORPORATE: "Corporativo / Obra",
};

export const DURATION_TYPES: Record<DurationType, string> = {
  SUBSCRIPTION: "Assinatura Recorrente",
  PERPETUAL: "Licença Vitalícia / Perpétua",
  NO_EXPIRATION: "Sem Vencimento Aplicável",
};

export const RENEWAL_TYPES: Record<RenewalType, string> = {
  MANUAL: "Manual (Data / Boleto)",
  AUTOMATIC_CARD: "Automática (Cartão / Auto)",
  NOT_APPLICABLE: "Não Aplicável",
};

export const BILLING_CYCLES: Record<BillingCycle, string> = {
  MONTHLY: "Mensal",
  ANNUAL: "Anual",
  ONE_TIME: "Pagamento Único",
  OTHER: "Outro",
  NOT_APPLICABLE: "Não Aplicável",
};

export interface SoftwareProduct {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  icon_key?: string | null;
  color_key?: string | null;
  assignment_model: AssignmentModel;
  default_duration_type: DurationType;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Subscription {
  id: string;
  name: string;
  account_email: string;
  account_password?: string | null;
  slots_total?: number;
  expiration_date?: string | null;
  activation_date?: string | null;
  package_type?: string | null;
  purchase_date?: string | null;

  // Novos campos para suporte multisoftware (Etapa 1)
  software_product_id?: string;
  software_product?: SoftwareProduct;
  duration_type?: DurationType;
  renewal_type?: RenewalType;
  billing_cycle?: BillingCycle | null;
  billing_amount?: number | null;
  billing_currency?: string;
  card_last4?: string | null;
  card_exp_month?: number | null;
  card_exp_year?: number | null;
  serial_number?: string | null;
  organization_unit?: string | null;
  observations?: string | null;
  metadata?: Record<string, unknown>;
  updated_at?: string;
}

export type SoftwareProductFieldType =
  | "TEXT"
  | "NUMBER"
  | "DATE"
  | "BOOLEAN"
  | "EMAIL"
  | "URL";

export interface SoftwareProductField {
  id: string;
  software_product_id: string;
  field_key: string;
  label: string;
  description?: string | null;
  field_type: SoftwareProductFieldType;
  is_required: boolean;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SoftwareProductWithCount extends SoftwareProduct {
  subscription_count?: number;
}

export const FIELD_TYPES: Record<SoftwareProductFieldType, string> = {
  TEXT: "Texto",
  NUMBER: "Número",
  DATE: "Data",
  BOOLEAN: "Sim / Não (Booleano)",
  EMAIL: "E-mail",
  URL: "URL / Link",
};

export const RESERVED_FIELD_KEYS: string[] = [
  "id",
  "name",
  "account_email",
  "account_password",
  "software_product_id",
  "software_product",
  "expiration_date",
  "duration_type",
  "renewal_type",
  "billing_cycle",
  "billing_amount",
  "billing_currency",
  "serial_number",
  "organization_unit",
  "observations",
  "metadata",
  "created_at",
  "updated_at",
  "slots_total",
  "activation_date",
  "package_type",
  "purchase_date",
  "slug",
  "is_active",
  "sort_order",
];

export interface ProductIconOption {
  key: string;
  label: string;
}

export const PRODUCT_ICON_OPTIONS: ProductIconOption[] = [
  { key: "microsoft", label: "Microsoft 365 / Apps" },
  { key: "palette", label: "Design / Adobe / Corel" },
  { key: "barchart3", label: "Analytics / Power BI" },
  { key: "pentool", label: "CAD / AutoCAD / Vetores" },
  { key: "box", label: "3D / SketchUp" },
  { key: "cpu", label: "Engenharia / Computação" },
  { key: "database", label: "Banco de Dados" },
  { key: "layers", label: "Arquitetura / Camadas" },
  { key: "monitor", label: "Sistema Desktop / OS" },
  { key: "shield", label: "Segurança / Antivírus" },
  { key: "briefcase", label: "Corporativo / ERP" },
  { key: "globe", label: "Web / Nuvem / Geral" },
];

export interface ProductColorOption {
  key: string;
  label: string;
  bg: string;
  border: string;
  text: string;
  glow: string;
}

export const PRODUCT_COLOR_OPTIONS: ProductColorOption[] = [
  { key: "blue", label: "Azul", bg: "bg-blue-500/20", border: "border-blue-500/30", text: "text-blue-400", glow: "shadow-blue-500/20" },
  { key: "purple", label: "Roxo", bg: "bg-purple-500/20", border: "border-purple-500/30", text: "text-purple-400", glow: "shadow-purple-500/20" },
  { key: "red", label: "Vermelho", bg: "bg-red-500/20", border: "border-red-500/30", text: "text-red-400", glow: "shadow-red-500/20" },
  { key: "orange", label: "Laranja", bg: "bg-orange-500/20", border: "border-orange-500/30", text: "text-orange-400", glow: "shadow-orange-500/20" },
  { key: "yellow", label: "Amarelo", bg: "bg-yellow-500/20", border: "border-yellow-500/30", text: "text-yellow-400", glow: "shadow-yellow-500/20" },
  { key: "green", label: "Verde", bg: "bg-emerald-500/20", border: "border-emerald-500/30", text: "text-emerald-400", glow: "shadow-emerald-500/20" },
  { key: "cyan", label: "Ciano", bg: "bg-cyan-500/20", border: "border-cyan-500/30", text: "text-cyan-400", glow: "shadow-cyan-500/20" },
  { key: "pink", label: "Rosa", bg: "bg-pink-500/20", border: "border-pink-500/30", text: "text-pink-400", glow: "shadow-pink-500/20" },
];

