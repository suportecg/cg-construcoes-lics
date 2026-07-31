"use client";

import React from "react";
import { AlertCircle, BrainCircuit, Tag } from "lucide-react";
import { SoftwareProductField } from "@/types/licensing";

interface ColumnMapperProps {
  headers: string[];
  mapping: Record<string, string>;
  rows: Record<string, string>[];
  setMapping: (mapping: Record<string, string>) => void;
  onConfirm: () => void;
  onCancel: () => void;
  errorMsg: string;
  softwareName?: string;
  isM365?: boolean;
  customFields?: SoftwareProductField[];
}

const M365_CANONICAL_FIELDS = [
  { value: "ignorar", label: "Ignorar Coluna" },
  { value: "tipo", label: "Tipo (Family/365/ADM)" },
  { value: "licencas", label: "Licenças / Vagas" },
  { value: "conta", label: "Conta Office (E-mail)" },
  { value: "senha", label: "Senha da Conta" },
  { value: "usuario", label: "Usuário (Colaborador)" },
  { value: "empresa", label: "Empresa / Obra" },
  { value: "conta_adm", label: "Conta Pai (E-mail ADM)" },
  { value: "vencimento", label: "Vencimento (Data)" },
  { value: "ativacao", label: "Data de Ativação" },
  { value: "pacote", label: "Pacote / Plano" },
  { value: "observacao", label: "Observações" },
  { value: "email_corp", label: "E-mail Corporativo" },
];

const UNIVERSAL_NATIVE_FIELDS = [
  { value: "ignorar", label: "Ignorar Coluna" },
  { value: "name", label: "[Licença] Nome / Identificação" },
  { value: "account_email", label: "[Licença] Conta Login / E-mail" },
  { value: "account_password", label: "[Licença] Senha da Conta" },
  { value: "slots_total", label: "[Licença] Total de Vagas / Slots" },
  { value: "expiration_date", label: "[Licença] Data de Vencimento" },
  { value: "activation_date", label: "[Licença] Data de Ativação" },
  { value: "package_type", label: "[Licença] Pacote / Plano / Versão" },
  { value: "purchase_date", label: "[Licença] Data de Compra" },
  { value: "renewal_type", label: "[Licença] Tipo de Renovação" },
  { value: "billing_amount", label: "[Licença] Valor da Fatura (R$)" },
  { value: "billing_currency", label: "[Licença] Moeda" },
  { value: "card_last4", label: "[Licença] Final do Cartão (4 dígitos)" },
  { value: "card_exp_month", label: "[Licença] Mês de Expiração Cartão" },
  { value: "card_exp_year", label: "[Licença] Ano de Expiração Cartão" },
  { value: "serial_number", label: "[Licença] Serial Number / Chave" },
  { value: "organization_unit", label: "[Licença] Obra / Empresa / Unidade" },
  { value: "observations", label: "[Licença] Observações" },
  { value: "employee_name", label: "[Colaborador] Nome do Colaborador" },
  { value: "employee_email", label: "[Colaborador] E-mail / Login" },
  { value: "employee_corporate_email", label: "[Colaborador] E-mail Corporativo" },
  { value: "employee_department", label: "[Colaborador] Setor / Departamento" },
];

export function ColumnMapper({
  headers,
  mapping,
  rows,
  setMapping,
  onConfirm,
  onCancel,
  errorMsg,
  softwareName = "Software",
  isM365 = false,
  customFields = [],
}: ColumnMapperProps) {
  const previewRows = rows.slice(0, 3);

  const customFieldKeys = new Set(customFields.map((f) => f.field_key));

  const optionsList = isM365
    ? M365_CANONICAL_FIELDS
    : [
        ...UNIVERSAL_NATIVE_FIELDS,
        ...customFields.map((f) => ({
          value: f.field_key,
          label: `[Customizado] ${f.label} (${f.field_type})`,
        })),
      ];

  const handleSelectChange = (originalHeader: string, newCanonical: string) => {
    setMapping({ ...mapping, [originalHeader]: newCanonical });
  };

  const getCategoryBadge = (canonical: string) => {
    if (!canonical || canonical === "ignorar") {
      return (
        <span className="text-[10px] font-bold text-gray-500 bg-gray-500/10 px-2 py-0.5 rounded border border-gray-500/20">
          Ignorado
        </span>
      );
    }
    if (customFieldKeys.has(canonical)) {
      return (
        <span className="text-[10px] font-bold text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/20 flex items-center gap-1">
          <Tag className="h-3 w-3" /> Customizado (Metadata)
        </span>
      );
    }
    if (canonical.startsWith("employee_") || canonical === "usuario" || canonical === "email_corp") {
      return (
        <span className="text-[10px] font-bold text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20">
          Colaborador
        </span>
      );
    }
    return (
      <span className="text-[10px] font-bold text-brand-primary bg-brand-primary/10 px-2 py-0.5 rounded border border-brand-primary/20">
        Licença
      </span>
    );
  };

  return (
    <div className="glass-panel p-6 border border-brand-secondary/40 rounded-2xl animate-in fade-in slide-in-from-right-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <BrainCircuit className="h-6 w-6 text-brand-secondary" />
            Mapeamento IA (Revisão) — {softwareName}
          </h2>
          <p className="text-sm text-gray-400 mt-1">
            Revisão das equivalências sugeridas pela IA entre as colunas da planilha e os campos do sistema.
          </p>
        </div>
        <span className="text-xs font-bold text-brand-secondary bg-brand-secondary/10 px-3 py-1 rounded-full border border-brand-secondary/20">
          Powered by Groq LLM
        </span>
      </div>

      {errorMsg && (
        <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-sm font-bold flex items-center gap-2">
          <AlertCircle className="h-5 w-5 shrink-0" /> {errorMsg}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-card-border mb-8">
        <table className="w-full text-sm text-left">
          <thead className="text-xs uppercase bg-black/40 text-gray-400">
            <tr>
              <th className="px-4 py-3 min-w-[180px]">Coluna da Planilha</th>
              <th className="px-4 py-3 min-w-[260px]">Campo no Sistema</th>
              <th className="px-4 py-3 min-w-[150px]">Destino</th>
              <th className="px-4 py-3">Preview (Linha 1)</th>
              <th className="px-4 py-3">Preview (Linha 2)</th>
            </tr>
          </thead>
          <tbody>
            {headers.map((header, idx) => {
              const currentCanonical = mapping[header] || "ignorar";
              return (
                <tr
                  key={idx}
                  className="border-b border-card-border bg-black/20 hover:bg-[#161e2f]/40 transition-colors"
                >
                  <td className="px-4 py-3 font-bold text-white">{header}</td>
                  <td className="px-4 py-3">
                    <select
                      value={currentCanonical}
                      onChange={(e) => handleSelectChange(header, e.target.value)}
                      className="w-full bg-[#090d16] border border-card-border text-white text-sm rounded-lg focus:ring-brand-secondary focus:border-brand-secondary block p-2"
                    >
                      {optionsList.map((field) => (
                        <option key={field.value} value={field.value}>
                          {field.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">{getCategoryBadge(currentCanonical)}</td>
                  <td className="px-4 py-3 text-gray-400 truncate max-w-[150px]">
                    {previewRows[0]?.[header] || "-"}
                  </td>
                  <td className="px-4 py-3 text-gray-400 truncate max-w-[150px]">
                    {previewRows[1]?.[header] || "-"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex gap-4">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-white font-semibold transition-all border border-card-border"
        >
          Voltar
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="flex-[2] py-3 rounded-xl bg-brand-secondary hover:brightness-110 text-white font-bold transition-all shadow-lg shadow-brand-secondary/20"
        >
          Ver Prévia Normalizada e Validar
        </button>
      </div>
    </div>
  );
}
