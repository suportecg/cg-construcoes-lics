"use client";

import React, { useState, useEffect, useCallback } from "react";
import { createClient } from "@/utils/supabase/client";
import {
  UserCheck,
  Search
} from "lucide-react";
import { LicenseDetailModal, DetailSubscription, DetailAssignment } from "@/components/admin/licenses/LicenseDetailModal";
import { SoftwareProduct, SoftwareProductField } from "@/types/licensing";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";

export function WorkspaceAssignmentsClient({
  product,
  fields,
  canAssign,
  canViewCredentials
}: {
  product: SoftwareProduct;
  fields: SoftwareProductField[];
  canAssign: boolean;
  canViewCredentials: boolean;
}) {
  const [supabase] = useState(() => createClient());
  const [subscriptions, setSubscriptions] = useState<DetailSubscription[]>([]);
  const [assignments, setAssignments] = useState<DetailAssignment[]>([]);
  const [employees, setEmployees] = useState<{ id: string; name: string; email: string; department?: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDetailSub, setSelectedDetailSub] = useState<DetailSubscription | null>(null);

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
      console.error("Erro ao carregar dados de atribuições:", error);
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

  const getModelLabel = (model: string) => {
    switch (model) {
      case "MULTI_SLOT":
        return "Vagas & Slots";
      case "DEVICE_SERIAL":
        return "Seriais & Dispositivos";
      case "CORPORATE":
        return "Alocação Organizacional";
      case "INDIVIDUAL":
      default:
        return "Atribuição Individual";
    }
  };

  const filteredSubscriptions = subscriptions.filter(s => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    const subAssigns = assignments.filter(a => a.subscription_id === s.id);
    const hasEmp = subAssigns.some(a =>
      (a.employees?.name && a.employees.name.toLowerCase().includes(q)) ||
      (a.employees?.email && a.employees.email.toLowerCase().includes(q))
    );
    return (
      s.name.toLowerCase().includes(q) ||
      (s.account_email && s.account_email.toLowerCase().includes(q)) ||
      hasEmp
    );
  });

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 glass-panel rounded-2xl p-6 border border-card-border">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-brand-primary/20 text-brand-primary border border-brand-primary/30">
              {product.assignment_model}
            </span>
            <span className="text-xs font-bold text-gray-400">
              {getModelLabel(product.assignment_model)}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white">
            Atribuições de {product.name}
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Gerencie alocação de usuários e vagas em tempo real.
          </p>
        </div>

        <div>
          {!canAssign && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold">
              Apenas Leitura
            </span>
          )}
        </div>
      </div>

      {/* Busca */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder="Buscar por nome da licença ou nome/e-mail do colaborador..."
          className="w-full bg-black/40 border border-card-border rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-brand-primary transition-colors"
        />
      </div>

      {/* Grid de Atribuições Adaptadas por Modelo */}
      {loading ? (
        <LoadingSkeleton type="card" count={4} />
      ) : filteredSubscriptions.length === 0 ? (
        <EmptyState
          icon={<UserCheck className="h-8 w-8 text-brand-primary" />}
          title="Nenhuma atribuição encontrada"
          description={`Não existem assinaturas com vagas ou slots correspondentes à busca em ${product.name}.`}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredSubscriptions.map(sub => {
            const subAssigns = assignments.filter(a => a.subscription_id === sub.id);
            const isMulti = product.assignment_model === "MULTI_SLOT";
            const totalCapacity = isMulti ? (sub.slots_total || 6) : 1;
            const inUseCount = subAssigns.filter(a => a.employees?.name !== "Sem usuário").length;

            return (
              <div
                key={sub.id}
                className="glass-card rounded-2xl p-5 border border-card-border flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div>
                      <h3 className="text-base font-bold text-white">
                        {sub.name}
                      </h3>
                      <p className="text-xs text-gray-400">
                        {sub.account_email && !sub.account_email.endsWith("@licencecontrol.local")
                          ? sub.account_email
                          : "Sem e-mail vinculado"}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-brand-primary">
                        {inUseCount} / {totalCapacity} {isMulti ? "vagas" : "alocado"}
                      </span>
                    </div>
                  </div>

                  {/* Lista de Slots / Ocupantes */}
                  <div className="space-y-2 mb-4">
                    {subAssigns.length === 0 ? (
                      <div className="p-3 rounded-xl bg-white/5 border border-dashed border-card-border text-center text-xs text-gray-400">
                        Nenhum colaborador atribuído ainda.
                      </div>
                    ) : (
                      subAssigns.map((assign, idx) => {
                        const isSemUsuario = assign.employees?.name === "Sem usuário";

                        return (
                          <div
                            key={assign.id || idx}
                            onClick={() => setSelectedDetailSub(sub)}
                            className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                              isSemUsuario
                                ? "bg-amber-500/5 border-amber-500/30 text-amber-300 hover:border-amber-500/50"
                                : "bg-emerald-500/10 border-emerald-500/20 text-white hover:border-emerald-500/40"
                            }`}
                          >
                            <div className="flex items-center gap-2 overflow-hidden">
                              <div className={`h-6 w-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                                isSemUsuario
                                  ? "bg-amber-500/20 text-amber-400"
                                  : "bg-emerald-500/20 text-emerald-400"
                              }`}>
                                {isSemUsuario ? "+" : ((assign.employees?.name && assign.employees.name.charAt(0).toUpperCase()) || "U")}
                              </div>
                              <div className="truncate">
                                <p className="font-bold truncate">
                                  {isSemUsuario ? "Disponível (Conta Pronta)" : (assign.employees?.name || "Colaborador")}
                                </p>
                                <p className="text-[10px] opacity-70 truncate">
                                  {assign.employees?.email || ""}
                                </p>
                              </div>
                            </div>

                            <span className="text-[10px] font-semibold opacity-80 shrink-0">
                              {isSemUsuario ? "Clique p/ Alocar" : (assign.employees?.department || "Ativo")}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-card-border/60 flex justify-end">
                  <button
                    onClick={() => setSelectedDetailSub(sub)}
                    className="px-4 py-2 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-white font-semibold text-xs transition-all shadow-md"
                  >
                    {canAssign ? "Gerenciar Alocação" : "Ver Detalhes da Vaga"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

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
    </div>
  );
}
