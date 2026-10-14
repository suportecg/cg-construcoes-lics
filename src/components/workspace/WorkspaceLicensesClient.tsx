"use client";

import React, { useState, useEffect, useCallback } from "react";
import { createClient } from "@/utils/supabase/client";
import {
  PlusCircle,
  Search,
  KeyRound,
  Eye,
  EyeOff,
  Edit2,
  Trash2,
  GripHorizontal
} from "lucide-react";
import { UniversalLicenseModal } from "@/components/admin/licenses/UniversalLicenseModal";
import { LicenseDetailModal, DetailSubscription, DetailAssignment } from "@/components/admin/licenses/LicenseDetailModal";
import { SoftwareProduct, SoftwareProductField } from "@/types/licensing";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { ConfirmationModal } from "@/components/ui/ConfirmationModal";

export interface WorkspacePermissions {
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canAssign: boolean;
  canViewCredentials: boolean;
}

export function WorkspaceLicensesClient({
  product,
  fields,
  permissions
}: {
  product: SoftwareProduct;
  fields: SoftwareProductField[];
  permissions: WorkspacePermissions;
}) {
  const [supabase] = useState(() => createClient());
  const [subscriptions, setSubscriptions] = useState<DetailSubscription[]>([]);
  const [assignments, setAssignments] = useState<DetailAssignment[]>([]);
  const [employees, setEmployees] = useState<{ id: string; name: string; email: string; department?: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Drag-and-drop state para ordenação de licenças
  const [orderedIds, setOrderedIds] = useState<string[]>([]);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const savedOrder = localStorage.getItem(`licencecontrol_licenses_order_${product.id}`);
        if (savedOrder) {
          const parsed = JSON.parse(savedOrder);
          if (Array.isArray(parsed)) {
            setOrderedIds(parsed);
          }
        }
      } catch (e) {
        console.error("Erro ao carregar ordem das licenças:", e);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [product.id]);

  // Estados de Modais
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<DetailSubscription | null>(null);
  const [selectedDetailSub, setSelectedDetailSub] = useState<DetailSubscription | null>(null);
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});
  const [revealedCosts, setRevealedCosts] = useState<Record<string, boolean>>({});
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteModal, setConfirmDeleteModal] = useState<{ isOpen: boolean; subId: string; name: string } | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [subsRes, assignsRes, empsRes] = await Promise.all([
        supabase
          .from("subscriptions")
          .select("*")
          .eq("software_product_id", product.id)
          .order("name", { ascending: true }),
        supabase
          .from("assignments")
          .select("*, employees(name, email, department)"),
        supabase
          .from("employees")
          .select("id, name, email, department")
          .order("name", { ascending: true })
      ]);

      const allSubs = (subsRes.data || []) as DetailSubscription[];
      const subIds = new Set(allSubs.map(s => s.id));
      const filteredAssigns = ((assignsRes.data || []) as DetailAssignment[]).filter(
        a => !!a.subscription_id && subIds.has(a.subscription_id)
      );

      setSubscriptions(allSubs);
      setAssignments(filteredAssigns);
      setEmployees(empsRes.data || []);
    } catch (error) {
      console.error("Erro ao carregar dados de licenças:", error);
    } finally {
      setLoading(false);
    }
  }, [supabase, product.id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchData();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchData]);

  const handleDeleteSub = (subId: string, name: string) => {
    if (!permissions.canDelete) return;
    setConfirmDeleteModal({ isOpen: true, subId, name });
  };

  const executeDeleteSub = async () => {
    if (!confirmDeleteModal) return;
    setDeletingId(confirmDeleteModal.subId);
    try {
      const { error } = await supabase.from("subscriptions").delete().eq("id", confirmDeleteModal.subId);
      if (error) throw error;
      setConfirmDeleteModal(null);
      await fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro ao excluir licença.";
      alert(msg);
    } finally {
      setDeletingId(null);
    }
  };

  const togglePasswordReveal = (subId: string) => {
    if (!permissions.canViewCredentials) {
      alert("Acesso negado: Você não possui a permissão VIEW_CREDENTIALS para revelar senhas neste software.");
      return;
    }
    setRevealedPasswords(prev => ({
      ...prev,
      [subId]: !prev[subId]
    }));
  };

  const toggleCostReveal = (subId: string) => {
    setRevealedCosts(prev => ({
      ...prev,
      [subId]: !prev[subId]
    }));
  };

  const formatPtBrDate = (dateStr?: string | null) => {
    if (!dateStr) return "Indefinida";
    if (dateStr.startsWith("2099")) return "Automática / Vitalícia";
    if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
      const [year, month, day] = dateStr.split("T")[0].split("-");
      return `${day}/${month}/${year}`;
    }
    return dateStr;
  };

  const now = new Date().getTime();
  const ninetyDaysMs = 90 * 24 * 60 * 60 * 1000;

  const filteredSubscriptions = subscriptions.filter(s => {
    const q = searchQuery.toLowerCase();
    const matchSearch =
      s.name.toLowerCase().includes(q) ||
      (s.account_email && s.account_email.toLowerCase().includes(q));

    if (!matchSearch) return false;

    const isPerp = s.duration_type === "PERPETUAL" || s.duration_type === "NO_EXPIRATION";
    const isAuto = s.expiration_date?.startsWith("2099") || s.renewal_type === "AUTOMATIC_CARD";

    if (statusFilter === "vencidas") {
      if (isPerp || isAuto || !s.expiration_date) return false;
      return new Date(s.expiration_date).getTime() < now;
    }
    if (statusFilter === "vencendo") {
      if (isPerp || isAuto || !s.expiration_date) return false;
      const diff = new Date(s.expiration_date).getTime() - now;
      return diff >= 0 && diff <= ninetyDaysMs;
    }
    if (statusFilter === "em_dia") {
      if (isPerp || isAuto) return true;
      if (!s.expiration_date) return false;
      return new Date(s.expiration_date).getTime() - now > ninetyDaysMs;
    }
    return true;
  });

  const sortedFilteredSubscriptions = [...filteredSubscriptions].sort((a, b) => {
    const indexA = orderedIds.indexOf(a.id);
    const indexB = orderedIds.indexOf(b.id);
    if (indexA !== -1 && indexB !== -1) return indexA - indexB;
    if (indexA !== -1) return -1;
    if (indexB !== -1) return 1;
    return 0;
  });

  const handleDragStart = (index: number) => {
    setDraggedIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === targetIndex) return;

    const newOrder = [...sortedFilteredSubscriptions];
    const [moved] = newOrder.splice(draggedIndex, 1);
    newOrder.splice(targetIndex, 0, moved);

    const newIds = newOrder.map(s => s.id);
    setOrderedIds(newIds);
    setDraggedIndex(targetIndex);
  };

  const handleDragEnd = () => {
    if (draggedIndex !== null && orderedIds.length > 0) {
      try {
        localStorage.setItem(`licencecontrol_licenses_order_${product.id}`, JSON.stringify(orderedIds));
      } catch (e) {
        console.error(e);
      }
    }
    setDraggedIndex(null);
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 glass-panel rounded-2xl p-6 border border-card-border">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
            <KeyRound className="h-6 w-6 text-brand-primary" />
            Licenças de {product.name}
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Cadastre, edite e acompanhe todas as licenças e vagas para o modelo {product.assignment_model}.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {permissions.canCreate && (
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-white font-semibold text-sm transition-all shadow-lg shadow-brand-primary/20"
            >
              <PlusCircle className="h-4 w-4" />
              Criar Licença
            </button>
          )}
        </div>
      </div>

      {/* Barra de Filtros */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder={`Buscar por nome ou e-mail em ${product.name}...`}
            className="w-full bg-black/40 border border-card-border rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-brand-primary transition-colors"
          />
        </div>
        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="bg-black/40 border border-card-border rounded-xl px-4 py-2.5 text-sm text-white font-medium focus:outline-none focus:border-brand-primary"
        >
          <option value="all">Todos os status</option>
          <option value="em_dia">Em Dia (ou Automática)</option>
          <option value="vencendo">Vencendo em 90 dias</option>
          <option value="vencidas">Vencidas</option>
        </select>
      </div>

      {/* Tabela de Licenças */}
      {loading ? (
        <LoadingSkeleton type="card" count={6} />
      ) : filteredSubscriptions.length === 0 ? (
        <EmptyState
          icon={<KeyRound className="h-8 w-8 text-brand-primary" />}
          title="Nenhuma licença encontrada"
          description={`Não existem assinaturas cadastradas em ${product.name} com os filtros selecionados.`}
          actionLabel={permissions.canCreate ? "Criar Primeira Licença" : undefined}
          onAction={permissions.canCreate ? () => setIsCreateModalOpen(true) : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sortedFilteredSubscriptions.map((s, index) => {
            const subAssigns = assignments.filter(a => a.subscription_id === s.id);
            const inUseCount = subAssigns.filter(a => a.employees?.name !== "Sem usuário").length;
            const isMulti = product.assignment_model === "MULTI_SLOT";
            const isPerp = s.duration_type === "PERPETUAL" || s.duration_type === "NO_EXPIRATION";
            const isAuto = s.expiration_date?.startsWith("2099") || s.renewal_type === "AUTOMATIC_CARD";
            const isExp =
              s.expiration_date &&
              !isAuto &&
              !isPerp &&
              new Date(s.expiration_date).getTime() < now;

            const displayEmail =
              s.account_email && !s.account_email.endsWith("@licencecontrol.local")
                ? s.account_email
                : "Sem e-mail vinculado";

            const isRevealed = !!revealedPasswords[s.id];
            const costValue = s.billing_amount ?? s.cost;
            const hasCost = typeof costValue === "number" && costValue > 0;
            const isCostRevealed = !revealedCosts[s.id];
            const formattedCost = hasCost
              ? new Intl.NumberFormat("pt-BR", {
                  style: "currency",
                  currency: s.billing_currency || "BRL",
                }).format(costValue)
              : null;

            return (
              <div
                key={s.id}
                draggable={true}
                onDragStart={() => handleDragStart(index)}
                onDragOver={(e) => handleDragOver(e, index)}
                onDragEnd={handleDragEnd}
                className={`glass-card rounded-2xl p-5 border border-card-border flex flex-col justify-between hover:border-brand-primary/40 transition-all cursor-grab active:cursor-grabbing ${
                  draggedIndex === index ? "opacity-60 scale-95" : ""
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-start gap-2.5">
                      <span title="Arrastar para reordenar esta licença" className="cursor-grab active:cursor-grabbing">
                        <GripHorizontal className="h-4 w-4 text-gray-500 hover:text-white transition-colors mt-0.5" />
                      </span>
                      <div>
                        <h3 className="text-base font-bold text-white leading-tight">
                          {s.name}
                        </h3>
                        <p className="text-xs text-gray-400 mt-0.5">
                          {displayEmail}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        isExp
                          ? "bg-red-500/10 border-red-500/30 text-red-400"
                          : isPerp
                          ? "bg-indigo-500/10 border-indigo-500/30 text-indigo-400"
                          : isAuto
                          ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                          : "bg-blue-500/10 border-blue-500/30 text-blue-400"
                      }`}
                    >
                      {isExp
                        ? "Vencida"
                        : isPerp
                        ? "Vitalícia"
                        : isAuto
                        ? "Automática"
                        : "Regular"}
                    </span>
                  </div>

                  <div className="space-y-2 text-xs text-gray-300 mb-4">
                    <div className="flex justify-between py-1 border-b border-white/5">
                      <span className="text-gray-400">Capacidade</span>
                      <span className="font-semibold text-white">
                        {isMulti ? `${inUseCount} / ${s.slots_total || 6} vagas` : "1 licença individual"}
                      </span>
                    </div>

                    <div className="flex justify-between items-center py-1 border-b border-white/5">
                      <span className="text-gray-400">Senha / Chave</span>
                      <div className="flex items-center gap-1.5 font-mono">
                        <span>
                          {isRevealed
                            ? s.account_password || "Sem senha"
                            : "••••••••"}
                        </span>
                        <button
                          type="button"
                          onClick={() => togglePasswordReveal(s.id)}
                          className="p-1 rounded hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
                          title={
                            permissions.canViewCredentials
                              ? "Clique para revelar/ocultar"
                              : "Sem permissão VIEW_CREDENTIALS"
                          }
                        >
                          {isRevealed ? (
                            <EyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {hasCost && (
                      <div className="flex justify-between items-center py-1 border-b border-white/5">
                        <span className="text-gray-400">
                          Valor {s.billing_cycle === "MONTHLY" ? "(Mensal)" : s.billing_cycle === "ANNUAL" || s.billing_cycle === "YEARLY" ? "(Anual)" : ""}
                        </span>
                        <div className="flex items-center gap-1.5 font-mono">
                          <span className="font-semibold text-emerald-400">
                            {isCostRevealed ? formattedCost : "R$ ••••••"}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleCostReveal(s.id)}
                            className="p-1 rounded hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
                            title={isCostRevealed ? "Ocultar valor" : "Exibir valor"}
                          >
                            {isCostRevealed ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="flex justify-between py-1">
                      <span className="text-gray-400">Vencimento</span>
                      <span className="font-semibold text-white">
                        {isAuto
                          ? "Automática / Vitalícia"
                          : formatPtBrDate(s.expiration_date)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-card-border/60">
                  <button
                    onClick={() => setSelectedDetailSub(s)}
                    className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white font-medium text-xs transition-colors"
                  >
                    Ver Detalhes
                  </button>

                  {permissions.canEdit && (
                    <button
                      onClick={() => setEditingSub(s)}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white transition-colors"
                      title="Editar licença"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                  )}

                  {permissions.canDelete && (
                    <button
                      disabled={deletingId === s.id}
                      onClick={() => handleDeleteSub(s.id, s.name)}
                      className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors disabled:opacity-50"
                      title="Excluir licença"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal de Criação / Edição Universal */}
      <UniversalLicenseModal
        isOpen={isCreateModalOpen || !!editingSub}
        onClose={() => {
          setIsCreateModalOpen(false);
          setEditingSub(null);
          fetchData();
        }}
        initialData={editingSub}
        products={[product]}
        fieldsMap={{ [product.id]: fields }}
        defaultProductId={product.id}
      />

      {/* Modal de Detalhes da Licença */}
      {selectedDetailSub && (
        <LicenseDetailModal
          isOpen={!!selectedDetailSub}
          onClose={() => setSelectedDetailSub(null)}
          subscription={selectedDetailSub}
          product={product}
          assignments={assignments.filter(a => a.subscription_id === selectedDetailSub.id)}
          fields={fields}
          employees={employees}
          onUpdate={fetchData}
        />
      )}

      {/* Modal Customizado de Confirmação de Exclusão */}
      <ConfirmationModal
        isOpen={!!confirmDeleteModal?.isOpen}
        onClose={() => setConfirmDeleteModal(null)}
        onConfirm={executeDeleteSub}
        title="Excluir licença em definitivo"
        description={
          <>
            Tem certeza que deseja excluir a licença <strong className="text-white">&quot;{confirmDeleteModal?.name}&quot;</strong> permanentemente?
            <br />
            Essa ação removerá todas as atribuições, histórico e vínculos dessa licença.
          </>
        }
        confirmText="Excluir Licença"
        cancelText="Cancelar"
        variant="danger"
        isLoading={!!deletingId}
      />
    </div>
  );
}
