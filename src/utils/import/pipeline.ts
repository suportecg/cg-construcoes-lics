import { SoftwareProduct, SoftwareProductField } from "@/types/licensing";

export interface NormalizedImportRow {
  lineIndex: number;
  originalRow: Record<string, string>;
  subscription: {
    name?: string;
    account_email?: string;
    account_password?: string;
    slots_total?: number;
    expiration_date?: string | null;
    activation_date?: string | null;
    package_type?: string;
    purchase_date?: string | null;
    duration_type?: string;
    renewal_type?: string;
    billing_cycle?: string;
    billing_amount?: number | null;
    billing_currency?: string;
    card_last4?: string;
    card_exp_month?: number | null;
    card_exp_year?: number | null;
    serial_number?: string;
    organization_unit?: string;
    observations?: string;
    // Campos específicos M365 legado
    tipo?: string;
    conta_adm?: string;
    licencas?: string;
    [key: string]: unknown;
  };
  employee: {
    name?: string;
    email?: string;
    corporate_email?: string;
    department?: string;
  };
  customFields: Record<string, unknown>;
  errors: string[];
  warnings: string[];
  status: "NEW" | "EXISTING" | "DUPLICATE" | "ERROR";
  destinationSummary: {
    hasSubscription: boolean;
    hasEmployee: boolean;
    hasAssignment: boolean;
    customFieldsCount: number;
  };
}

export function normalizeEmail(emailStr?: string): string {
  if (!emailStr || typeof emailStr !== "string") return "";
  const trimmed = emailStr.trim().toLowerCase();
  const match = trimmed.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  return match ? match[0] : trimmed;
}

export function isValidEmail(emailStr?: string): boolean {
  if (!emailStr || typeof emailStr !== "string") return false;
  const clean = normalizeEmail(emailStr);
  return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(clean);
}

export function extractSharedEmail(sharedStr?: string): string {
  if (!sharedStr) return "";
  const match = sharedStr.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  return match ? match[0].toLowerCase().trim() : sharedStr.trim().toLowerCase();
}

export function normalizeDate(dateStr?: string): string | null {
  if (!dateStr || typeof dateStr !== "string") return null;
  const cleaned = dateStr.trim();
  if (!cleaned || cleaned.toLowerCase().includes("vencid") || cleaned.toLowerCase().includes("não consta") || cleaned === "-") {
    return null;
  }

  // Se já começa com ano (YYYY-MM-DD ou YYYY/MM/DD)
  if (/^\d{4}[/-]\d{2}[/-]\d{2}/.test(cleaned)) {
    const parts = cleaned.split(/[/-]/);
    const year = parts[0];
    const month = parts[1].padStart(2, "0");
    const day = parts[2].substring(0, 2).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  // Formato DD/MM/YYYY ou DD-MM-YYYY
  const parts = cleaned.split(/[/-]/);
  if (parts.length === 3) {
    if (parts[0].length === 4) {
      const year = parts[0];
      const month = parts[1].padStart(2, "0");
      const day = parts[2].padStart(2, "0");
      return `${year}-${month}-${day}`;
    } else {
      const day = parts[0].padStart(2, "0");
      const month = parts[1].padStart(2, "0");
      const year = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
      // Validação de intervalo razoável de dia e mês
      const numDay = Number(day);
      const numMonth = Number(month);
      if (numDay >= 1 && numDay <= 31 && numMonth >= 1 && numMonth <= 12) {
        return `${year}-${month}-${day}`;
      }
    }
  }

  // Formato MM/YY, MM/YYYY, MM-YY ou MM-YYYY (Ex: "10/31", "02/34" para vencimento de cartão de crédito / assinatura)
  if (parts.length === 2) {
    const numMonth = Number(parts[0].trim());
    const numYearPart = Number(parts[1].trim());
    if (!isNaN(numMonth) && !isNaN(numYearPart) && numMonth >= 1 && numMonth <= 12) {
      const month = String(numMonth).padStart(2, "0");
      let yearStr = String(parts[1]).trim();
      if (yearStr.length === 2) {
        yearStr = `20${yearStr}`;
      }
      if (yearStr.length === 4) {
        const numYear = Number(yearStr);
        if (numYear >= 2020 && numYear <= 2100) {
          const lastDay = new Date(numYear, numMonth, 0).getDate();
          const day = String(lastDay).padStart(2, "0");
          return `${yearStr}-${month}-${day}`;
        }
      }
    }
  }

  // Verificar número serial Excel (ex: "46231")
  const asNumber = Number(cleaned);
  if (!isNaN(asNumber) && asNumber > 20000 && asNumber < 80000) {
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const dateObj = new Date(excelEpoch.getTime() + asNumber * 86400000);
    return dateObj.toISOString().split("T")[0];
  }

  const isoTry = new Date(cleaned);
  if (!isNaN(isoTry.getTime())) {
    return isoTry.toISOString().split("T")[0];
  }

  return null;
}

export function normalizeCurrency(valStr?: string | number): number | null {
  if (valStr === undefined || valStr === null || valStr === "") return null;
  if (typeof valStr === "number") {
    return isNaN(valStr) ? null : valStr;
  }
  const cleaned = valStr.trim().replace(/R\$\s*/i, "").trim();
  // Trata traço, asterisco e outros indicadores de ausência de valor como null
  if (!cleaned || cleaned === "-" || cleaned === "--" || cleaned === "*" || cleaned === "N/A" || cleaned === "n/a") return null;

  // Formato BR: 1.855,00 -> remover ponto e trocar vírgula por ponto
  if (cleaned.includes(",") && cleaned.includes(".")) {
    const lastComma = cleaned.lastIndexOf(",");
    const lastDot = cleaned.lastIndexOf(".");
    if (lastComma > lastDot) {
      // Formato PT-BR: 1.234,56
      const normalized = cleaned.replace(/\./g, "").replace(",", ".");
      const num = parseFloat(normalized);
      return isNaN(num) ? null : num;
    } else {
      // Formato EN: 1,234.56
      const normalized = cleaned.replace(/,/g, "");
      const num = parseFloat(normalized);
      return isNaN(num) ? null : num;
    }
  } else if (cleaned.includes(",")) {
    // 269,00 -> 269.00
    const normalized = cleaned.replace(",", ".");
    const num = parseFloat(normalized);
    return isNaN(num) ? null : num;
  } else {
    // 269.00 ou apenas número
    const num = parseFloat(cleaned);
    return isNaN(num) ? null : num;
  }
}

export function validatePreviewRows(
  rows: Record<string, string>[],
  mapping: Record<string, string>,
  software: SoftwareProduct | null,
  customFields: SoftwareProductField[],
  existingEmailsSet: Set<string> = new Set()
): NormalizedImportRow[] {
  const customFieldKeys = new Set(customFields.map((f) => f.field_key));
  const isM365 = software?.slug === "microsoft-365";

  return rows
    .map((originalRow, index) => {
    // Verificar se a linha tem algum dado relevante (ignorar linhas completamente vazias/fantasma)
    const hasAnyData = Object.values(originalRow).some(v => {
      const s = String(v || "").trim();
      return s && s !== "-" && s !== "--";
    });
    if (!hasAnyData) return null;

    const errors: string[] = [];
    const warnings: string[] = [];
    const subData: NormalizedImportRow["subscription"] = {};
    const empData: NormalizedImportRow["employee"] = {};
    const customData: Record<string, unknown> = {};

    // 1. Preencher com base no mapeamento
    for (const [originalHeader, canonicalField] of Object.entries(mapping)) {
      if (!canonicalField || canonicalField === "ignorar") continue;
      const val = (originalRow[originalHeader] || "").trim();
      // Trata traço como valor ausente
      if (!val || val === "-" || val === "--") continue;

      if (customFieldKeys.has(canonicalField)) {
        // Campo customizado
        const fieldDef = customFields.find((f) => f.field_key === canonicalField);
        if (fieldDef?.field_type === "NUMBER") {
          const numVal = Number(val);
          if (isNaN(numVal)) {
            errors.push(`Campo personalizado '${fieldDef.label}' requer número (recebido: "${val}").`);
          } else {
            customData[canonicalField] = numVal;
          }
        } else if (fieldDef?.field_type === "DATE") {
          const parsedDate = normalizeDate(val);
          if (!parsedDate) {
            errors.push(`Data inválida no campo '${fieldDef.label}' ("${val}").`);
          } else {
            customData[canonicalField] = parsedDate;
          }
        } else if (fieldDef?.field_type === "BOOLEAN") {
          const lower = val.toLowerCase();
          customData[canonicalField] = lower === "sim" || lower === "true" || lower === "s" || lower === "1";
        } else if (fieldDef?.field_type === "EMAIL") {
          if (!isValidEmail(val)) {
            errors.push(`E-mail inválido no campo '${fieldDef.label}' ("${val}").`);
          } else {
            customData[canonicalField] = normalizeEmail(val);
          }
        } else {
          customData[canonicalField] = val;
        }
      } else if (canonicalField.startsWith("employee_") || canonicalField === "usuario" || canonicalField === "email_corp") {
        // Campos de colaborador
        if (canonicalField === "employee_name" || canonicalField === "usuario") {
          empData.name = val;
        } else if (canonicalField === "employee_email") {
          empData.email = normalizeEmail(val);
          if (val && !isValidEmail(val)) {
            errors.push(`E-mail de colaborador inválido ("${val}").`);
          }
        } else if (canonicalField === "employee_corporate_email" || canonicalField === "email_corp") {
          empData.corporate_email = normalizeEmail(val);
          if (val && !isValidEmail(val)) {
            errors.push(`E-mail corporativo inválido ("${val}").`);
          }
        } else if (canonicalField === "employee_department") {
          empData.department = val;
        }
      } else {
        // Campos canônicos de assinatura ou legado M365
        if (canonicalField === "account_email" || canonicalField === "conta") {
          const cleanEmail = normalizeEmail(val);
          subData.account_email = cleanEmail;
          if (!isValidEmail(cleanEmail)) {
            errors.push(`E-mail de conta inválido ("${val}").`);
          }
        } else if (canonicalField === "account_password" || canonicalField === "senha") {
          subData.account_password = val;
        } else if (canonicalField === "name") {
          subData.name = val;
        } else if (canonicalField === "expiration_date" || canonicalField === "vencimento") {
          const parsedDate = normalizeDate(val);
          if (!parsedDate) {
            errors.push(`Data de vencimento inválida ("${val}").`);
          } else {
            subData.expiration_date = parsedDate;
            if (parsedDate.startsWith("2099")) {
              subData.renewal_type = "AUTOMATIC_CARD";
            }
          }
        } else if (canonicalField === "activation_date" || canonicalField === "ativacao") {
          const actDate = normalizeDate(val);
          if (!actDate) {
            errors.push(`Data de ativação inválida ("${val}").`);
          } else {
            subData.activation_date = actDate;
          }
        } else if (canonicalField === "billing_amount") {
          const curVal = normalizeCurrency(val);
          if (curVal === null && val !== "") {
            errors.push(`Valor financeiro inválido ("${val}").`);
          } else {
            subData.billing_amount = curVal;
          }
        } else if (canonicalField === "slots_total") {
          const numSlots = parseInt(val, 10);
          if (!isNaN(numSlots) && numSlots > 0) {
            subData.slots_total = numSlots;
          }
        } else if (canonicalField === "organization_unit" || canonicalField === "empresa") {
          subData.organization_unit = val;
        } else if (canonicalField === "serial_number") {
          subData.serial_number = val;
        } else if (canonicalField === "package_type" || canonicalField === "pacote") {
          subData.package_type = val;
        } else if (canonicalField === "observations" || canonicalField === "observacao") {
          subData.observations = val;
        } else if (canonicalField === "tipo" || canonicalField === "conta_adm" || canonicalField === "licencas") {
          subData[canonicalField] = val;
        } else {
          subData[canonicalField] = val;
        }
      }
    }

    // 2. Validações de Obrigatórios por modelo ou regras
    if (isM365) {
      if (!subData.account_email && !subData.conta_adm) {
        errors.push("Falta campo obrigatório: Conta Office (E-mail) ou referência ADM.");
      }
    } else {
      // Regras Universais
      if (!subData.account_email && !subData.name && !subData.serial_number && !empData.email && !empData.name) {
        errors.push("Nenhum identificador de licença ou colaborador encontrado nesta linha.");
      }

      // DEVICE_SERIAL: aceita serial_number, name, account_email ou organization_unit como identificador
      if (
        software?.assignment_model === "DEVICE_SERIAL" &&
        !subData.serial_number &&
        !subData.name &&
        !subData.account_email &&
        !subData.organization_unit
      ) {
        errors.push("Licença por Dispositivo/Serial requer 'Serial Number', 'Nome da Licença' ou 'Login/Conta'.");
      }

      if (software?.default_duration_type === "SUBSCRIPTION" && !subData.expiration_date && !subData.renewal_type) {
        warnings.push("Data de vencimento não informada para assinatura recorrente.");
      }
    }

    // 3. Validação de campos customizados obrigatórios
    for (const fieldDef of customFields) {
      if (fieldDef.is_required && !customData[fieldDef.field_key]) {
        errors.push(`Campo personalizado obrigatório ausente: '${fieldDef.label}'.`);
      }
    }

    // 4. Status de Duplicidade / Novo / Existente
    let status: NormalizedImportRow["status"] = "NEW";
    if (errors.length > 0) {
      status = "ERROR";
    } else if (subData.account_email && existingEmailsSet.has(normalizeEmail(subData.account_email))) {
      status = "EXISTING";
    }

    const hasSub = Boolean(subData.account_email || subData.name || subData.serial_number || subData.tipo);
    const hasEmp = Boolean(empData.name || empData.email);
    const hasAssign = Boolean(hasSub && hasEmp);

    return {
      lineIndex: index + 1,
      originalRow,
      subscription: subData,
      employee: empData,
      customFields: customData,
      errors,
      warnings,
      status,
      destinationSummary: {
        hasSubscription: hasSub,
        hasEmployee: hasEmp,
        hasAssignment: hasAssign,
        customFieldsCount: Object.keys(customData).length,
      },
    };
  }).filter(Boolean) as NormalizedImportRow[];
}
