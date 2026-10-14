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
  UserPlus,
  UserX,
  Check,
  AlertCircle,
} from "lucide-react";
import {
  SoftwareProduct,
  SoftwareProductField,
  PRODUCT_COLOR_OPTIONS,
} from "@/types/licensing";
import { createClient } from "@/utils/supabase/client";

export interface DetailEmployee {
  id?: string;
  name?: string;
  email?: string;
  corporate_email?: string;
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
  employees?: { id: string; name: string; email?: string; department?: string }[];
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
  employees = [],
  onEdit,
  onUpdate,
}: LicenseDetailModalProps) {
  const [supabase] = useState(() => createClient());
  const [showPassword, setShowPassword] = useState(false);

  // Estado para atribuir diretamente dentro do modal
  const [showAddAssign, setShowAddAssign] = useState(false);
  const [assignMode, setAssignMode] = useState<"existing" | "new">("existing");
  const [selectedEmpId, setSelectedEmpId] = useState("");
  const [newEmpName, setNewEmpName] = useState("");
  const [newEmpDept, setNewEmpDept] = useState("");
  const [newEmpEmail, setNewEmpEmail] = useState("");
  const [loadingAction, setLoadingAction] = useState(false);
  const [actionError, setActionError] = useState("");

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

  const maxSlots =
    activeProduct && activeProduct.assignment_model !== "MULTI_SLOT"
      ? 1
      : subscription.slots_total || 6;

  const realAssigns = assignments.filter((a) => a.employees?.name !== "Sem usuário");
  const reservedAssigns = assignments.filter((a) => a.employees?.name === "Sem usuário");
  const hasFreeCapacity = realAssigns.length < maxSlots;

  const realEmployeesList = employees.filter((e) => e.name !== "Sem usuário");

  const handleQuickAddAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError("");
    setLoadingAction(true);

    try {
      let targetEmpId = selectedEmpId;

      if (assignMode === "new") {
        const cleanName = newEmpName.trim();
        if (!cleanName) {
          setActionError("Informe o nome do colaborador.");
          setLoadingAction(false);
          return;
        }
        const { data: createdEmp, error: empErr } = await supabase
          .from("employees")
          .insert([
            {
              name: cleanName,
              department: newEmpDept.trim() || null,
              email: newEmpEmail.trim() || null,
            },
          ])
          .select("id")
          .single();

        if (empErr || !createdEmp) throw empErr || new Error("Erro ao criar colaborador");
        targetEmpId = createdEmp.id;
      } else {
        if (!targetEmpId) {
          setActionError("Selecione um colaborador.");
          setLoadingAction(false);
          return;
        }
      }

      // Se existir uma vaga "Sem usuário", reaproveita o slot
      if (reservedAssigns.length > 0) {
        const slotToReuse = reservedAssigns[0];
        const oldPlaceholderEmpId = slotToReuse.employee_id;

        const { error: updErr } = await supabase
          .from("assignments")
          .update({ employee_id: targetEmpId })
          .eq("id", slotToReuse.id);
        if (updErr) throw updErr;

        if (oldPlaceholderEmpId && oldPlaceholderEmpId !== targetEmpId) {
          await supabase.from("employees").delete().eq("id", oldPlaceholderEmpId);
        }
      } else {
        const { error: insErr } = await supabase.from("assignments").insert([
          {
            subscription_id: subscription.id,
            employee_id: targetEmpId,
          },
        ]);
        if (insErr) throw insErr;
      }

      setShowAddAssign(false);
      setSelectedEmpId("");
      setNewEmpName("");
      setNewEmpDept("");
      setNewEmpEmail("");
      onUpdate?.();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro ao atribuir colaborador.";
      setActionError(msg);
    } finally {
      setLoadingAction(false);
    }
  };

  const handleRevokeAssignment = async (assign: DetailAssignment) => {
    setLoadingAction(true);
    setActionError("");
    try {
      const isPlaceholder = assign.employees?.name === "Sem usuário";
      const { error } = await supabase.from("assignments").delete().eq("id", assign.id);
      if (error) throw error;

      if (isPlaceholder && assign.employee_id) {
        await supabase.from("employees").delete().eq("id", assign.employee_id);
      }

      onUpdate?.();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro ao remover atribuição.";
      setActionError(msg);
    } finally {
      setLoadingAction(false);
    }
  };

  const displayEmail =
    subscription.account_email && !subscription.account_email.endsWith("@licencecontrol.local")
      ? subscription.account_email
      : "Não informado";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-[var(--card-bg)] border border-card-border rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-card-border bg-[var(--surface-subtle)]">
          <div className="flex items-center gap-3">
            <div
              className={`p-2.5 rounded-xl ${colorOption.bg} ${colorOption.text} border ${colorOption.border}`}
            >
              <Shield className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${colorOption.bg} ${colorOption.text}`}
                >
                  {activeProduct?.name || "Software"}
                </span>
                <span className="text-xs text-gray-400 font-mono">
                  {subscription.package_type || "Licença Padrão"}
                </span>
              </div>
              <h2 className="text-xl font-bold text-white mt-0.5">{subscription.name}</h2>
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
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs transition-colors cursor-pointer"
              >
                <Edit2 className="h-3.5 w-3.5" />
                <span>Editar</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Corpo */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
          {actionError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          {/* Dados Principais */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[var(--surface-subtle)] border border-card-border">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                Credencial / Login
              </span>
              <p className="text-sm font-bold text-white truncate">{displayEmail}</p>
            </div>

            <div className="p-4 rounded-xl bg-[var(--surface-subtle)] border border-card-border flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                  Senha do Acesso
                </span>
                <p className="text-sm font-mono text-white">
                  {showPassword
                    ? subscription.account_password || "Sem senha cadastrada"
                    : "••••••••••••"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white transition-colors cursor-pointer"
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
                  ? "Vitalícia"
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
              <span className="text-[11px] font-bold text-orange-400 uppercase tracking-wider block mb-1">
                Número de Série / Chave do Dispositivo
              </span>
              <p className="text-sm font-mono font-bold text-white">
                {subscription.serial_number}
              </p>
            </div>
          )}

          {/* Atribuições em Uso + Alocação Rápida */}
          <div className="p-5 rounded-xl bg-black/20 border border-card-border space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Users className="h-4 w-4 text-brand-primary" />
                Colaboradores Alocados ({realAssigns.length} / {maxSlots})
              </h3>
              {hasFreeCapacity && !showAddAssign && (
                <button
                  type="button"
                  onClick={() => setShowAddAssign(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-white text-xs font-semibold transition-all cursor-pointer"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Alocar Colaborador</span>
                </button>
              )}
            </div>

            {/* Formulário inline para alocar colaborador */}
            {showAddAssign && (
              <form
                onSubmit={handleQuickAddAssignment}
                className="p-4 rounded-xl bg-[var(--surface-subtle)] border border-brand-primary/30 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setAssignMode("existing")}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        assignMode === "existing"
                          ? "bg-brand-primary text-white"
                          : "bg-white/5 text-gray-400 hover:text-white"
                      }`}
                    >
                      Selecionar Cadastrado
                    </button>
                    <button
                      type="button"
                      onClick={() => setAssignMode("new")}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        assignMode === "new"
                          ? "bg-brand-primary text-white"
                          : "bg-white/5 text-gray-400 hover:text-white"
                      }`}
                    >
                      Digitar Novo Nome
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddAssign(false)}
                    className="text-xs text-gray-400 hover:text-white"
                  >
                    Cancelar
                  </button>
                </div>

                {assignMode === "existing" ? (
                  <div>
                    <select
                      required
                      value={selectedEmpId}
                      onChange={(e) => setSelectedEmpId(e.target.value)}
                      className="w-full rounded-xl border border-card-border bg-[var(--card-bg)] px-3.5 py-2 text-xs text-white focus:outline-none focus:border-brand-primary"
                    >
                      <option value="">Selecione um colaborador...</option>
                      {realEmployeesList.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name} {emp.department ? `(${emp.department})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      required
                      type="text"
                      value={newEmpName}
                      onChange={(e) => setNewEmpName(e.target.value)}
                      placeholder="Nome do colaborador *"
                      className="rounded-xl border border-card-border bg-[var(--card-bg)] px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-primary"
                    />
                    <input
                      type="text"
                      value={newEmpDept}
                      onChange={(e) => setNewEmpDept(e.target.value)}
                      placeholder="Setor / Obra (opcional)"
                      className="rounded-xl border border-card-border bg-[var(--card-bg)] px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-primary"
                    />
                    <input
                      type="email"
                      value={newEmpEmail}
                      onChange={(e) => setNewEmpEmail(e.target.value)}
                      placeholder="E-mail (opcional)"
                      className="rounded-xl border border-card-border bg-[var(--card-bg)] px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-primary"
                    />
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={loadingAction}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>{loadingAction ? "Salvando..." : "Confirmar Alocação"}</span>
                  </button>
                </div>
              </form>
            )}

            {assignments.length === 0 ? (
              <p className="text-xs text-gray-500 py-2">
                Nenhum colaborador atribuído no momento.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {assignments.map((a) => {
                  const isReserved = a.employees?.name === "Sem usuário";
                  return (
                    <div
                      key={a.id}
                      className={`flex items-center justify-between p-3 rounded-xl border ${
                        isReserved
                          ? "bg-amber-500/5 border-amber-500/30"
                          : "bg-[var(--surface-subtle)] border-card-border"
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        {isReserved ? (
                          <>
                            <span className="text-[10px] font-bold uppercase text-amber-400 block">
                              Vaga Reservada (Conta Pronta)
                            </span>
                            <p className="text-xs text-gray-300 truncate">
                              {a.employees?.email || "Disponível para alocação"}
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="text-xs font-bold text-white truncate">
                              {a.employees?.name || "Colaborador"}
                            </p>
                            <p className="text-[11px] text-gray-400 truncate">
                              {a.employees?.department ||
                                a.employees?.corporate_email ||
                                a.employees?.email ||
                                "Ativo"}
                            </p>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={loadingAction}
                        onClick={() => handleRevokeAssignment(a)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors shrink-0 cursor-pointer"
                        title="Remover da vaga"
                      >
                        <UserX className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Campos Personalizados (Metadados) */}
          {activeFields.length > 0 && (
            <div className="p-5 rounded-xl bg-[var(--surface-subtle)] border border-card-border space-y-3">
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
                      className="p-3 rounded-lg bg-black/20 border border-card-border flex flex-col"
                    >
                      <span className="text-[11px] font-bold text-gray-400">{f.label}</span>
                      <span className="text-xs font-semibold text-white mt-0.5">
                        {val !== undefined && val !== null && val !== ""
                          ? /^\d{4}-\d{2}-\d{2}/.test(String(val))
                            ? formatPtBrDate(String(val))
                            : String(val)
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
        <div className="flex items-center justify-end px-6 py-4 border-t border-card-border bg-[var(--surface-subtle)]">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
