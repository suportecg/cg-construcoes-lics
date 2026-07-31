"use client";

import React, { useState } from "react";
import {
  X,
  Shield,
  Eye,
  EyeOff,
  Users,
  FileText,
  Edit2,
} from "lucide-react";
import {
  SoftwareProduct,
  SoftwareProductField,
  PRODUCT_COLOR_OPTIONS,
} from "@/types/licensing";

export interface DetailEmployee {
  name?: string;
  email?: string;
  department?: string;
}

export interface DetailAssignment {
  id: string;
  subscription_id?: string;
  employee_id?: string;
  employees?: DetailEmployee | null;
  subscriptions?: { name?: string } | null;
  [key: string]: unknown;
}

export interface DetailSubscription {
  id: string;
  name: string;
  software_product_id: string;
  package_type?: string;
  account_email?: string;
  account_password?: string;
  duration_type?: string;
  renewal_type?: string;
  expiration_date?: string;
  organization_unit?: string;
  serial_number?: string;
  slots_total?: number;
  metadata?: Record<string, unknown>;
  observations?: string;
  auto_renew?: boolean;
  billing_cycle?: string;
  billing_amount?: number | null;
  billing_currency?: string;
  card_last4?: string;
  card_exp_month?: number | null;
  card_exp_year?: number | null;
  [key: string]: unknown;
}

interface LicenseDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  subscription: DetailSubscription | null;
  softwareProduct?: SoftwareProduct | null;
  product?: SoftwareProduct | null;
  customFields?: SoftwareProductField[];
  fields?: SoftwareProductField[];
  assignments?: DetailAssignment[];
  employees?: unknown[];
  onEdit?: (subscription: DetailSubscription) => void;
  onUpdate?: () => void;
}

export function LicenseDetailModal({
  isOpen,
  onClose,
  subscription,
  softwareProduct,
  product,
  customFields,
  fields,
  assignments = [],
  onEdit,
}: LicenseDetailModalProps) {
  const [showPassword, setShowPassword] = useState(false);

  const formatPtBrDate = (dateStr?: string | null) => {
    if (!dateStr) return "Não definido";
    if (dateStr.startsWith("2099")) return "Automático (Cartão)";
    if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
      const [year, month, day] = dateStr.split("T")[0].split("-");
      return `${day}/${month}/${year}`;
    }
    return dateStr;
  };

  if (!isOpen || !subscription) return null;

  const activeProduct = softwareProduct || product || null;
  const activeFields = customFields || fields || [];

  const colorKey = activeProduct?.color_key || "blue";
  const colorOption =
    PRODUCT_COLOR_OPTIONS.find((c) => c.key === colorKey) || PRODUCT_COLOR_OPTIONS[0];

  const meta = (subscription.metadata as Record<string, unknown>) || {};

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-[#090d16] border border-card-border rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-card-border bg-[#101726]">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl ${colorOption.bg} ${colorOption.text} border ${colorOption.border}`}>
              <Shield className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${colorOption.bg} ${colorOption.text}`}>
                  {activeProduct?.name || "Software"}
                </span>
                <span className="text-xs text-gray-400 font-mono">
                  {subscription.package_type || "Licença Padrão"}
                </span>
              </div>
              <h2 className="text-xl font-extrabold text-white mt-0.5">
                {subscription.name}
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {onEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(subscription);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs transition-colors"
              >
                <Edit2 className="h-3.5 w-3.5" />
                <span>Editar</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Corpo */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
          
          {/* Dados Principais */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[#161e2f] border border-card-border">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                Credencial / Login
              </span>
              <p className="text-sm font-bold text-white truncate">
                {subscription.account_email || "Não informado"}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#161e2f] border border-card-border flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                  Senha do Acesso
                </span>
                <p className="text-sm font-mono text-white">
                  {showPassword ? subscription.account_password || "Sem senha cadastrada" : "••••••••••••"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white transition-colors"
                title={showPassword ? "Ocultar senha" : "Exibir senha"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Duração e Vencimento */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-black/20 border border-card-border">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                Duração
              </span>
              <p className="text-xs font-bold text-white">
                {subscription.duration_type === "PERPETUAL"
                  ? "Vitalícia (Sem Expiração)"
                  : subscription.duration_type === "NO_EXPIRATION"
                  ? "Sem Vencimento"
                  : "Assinatura / Renovável"}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-black/20 border border-card-border">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                Vencimento
              </span>
              <p className="text-xs font-bold text-white">
                {subscription.duration_type === "PERPETUAL" ||
                subscription.duration_type === "NO_EXPIRATION"
                  ? "—"
                  : subscription.expiration_date?.startsWith("2099")
                  ? "Automático (Cartão)"
                  : formatPtBrDate(subscription.expiration_date)}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-black/20 border border-card-border">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                Unidade / Obra
              </span>
              <p className="text-xs font-bold text-white">
                {subscription.organization_unit || "Geral / Matriz"}
              </p>
            </div>
          </div>

          {/* Serial Number (se houver) */}
          {subscription.serial_number && (
            <div className="p-4 rounded-xl bg-orange-500/10 border border-orange-500/20">
              <span className="text-[11px] font-bold text-orange-300 uppercase tracking-wider block mb-1">
                Número de Série / Chave do Dispositivo
              </span>
              <p className="text-sm font-mono font-bold text-white">
                {subscription.serial_number}
              </p>
            </div>
          )}

          {/* Atribuições em Uso */}
          <div className="p-5 rounded-xl bg-black/20 border border-card-border space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Users className="h-4 w-4 text-blue-400" />
                Atribuições e Vagas ({assignments.length} / {subscription.slots_total || 1})
              </h3>
            </div>

            {assignments.length === 0 ? (
              <p className="text-xs text-gray-500 py-2">
                Nenhum colaborador atribuído no momento.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {assignments.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-[#161e2f] border border-card-border"
                  >
                    <div>
                      <p className="text-xs font-bold text-white truncate">
                        {a.employees?.name || "Colaborador"}
                      </p>
                      {a.employees?.email && (
                        <p className="text-[10px] text-gray-400 truncate">
                          {a.employees.email}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Campos Personalizados (Metadados) */}
          {activeFields.length > 0 && (
            <div className="p-5 rounded-xl bg-[#161e2f]/50 border border-card-border space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <FileText className="h-4 w-4 text-brand-primary" />
                Campos Personalizados ({activeProduct?.name || "Software"})
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {activeFields.map((f) => {
                  const val = meta[f.field_key];
                  return (
                    <div
                      key={f.id}
                      className="p-3 rounded-lg bg-black/30 border border-card-border flex flex-col"
                    >
                      <span className="text-[11px] font-bold text-gray-400">
                        {f.label}
                      </span>
                      <span className="text-xs font-semibold text-white mt-0.5">
                        {val !== undefined && val !== null && val !== ""
                          ? (/^\d{4}-\d{2}-\d{2}/.test(String(val)) ? formatPtBrDate(String(val)) : String(val))
                          : "Não preenchido"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Observações */}
          {subscription.observations && (
            <div className="p-4 rounded-xl bg-black/20 border border-card-border">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                Observações Adicionais
              </span>
              <p className="text-xs text-gray-300 leading-relaxed whitespace-pre-wrap">
                {subscription.observations}
              </p>
            </div>
          )}
        </div>

        {/* Rodapé */}
        <div className="flex items-center justify-end px-6 py-4 border-t border-card-border bg-[#101726]">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
