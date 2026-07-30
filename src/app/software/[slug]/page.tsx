import React from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import {
  KeyRound,
  Users,
  CheckCircle2,
  Clock,
  ShieldCheck,
  DollarSign,
  AlertTriangle,
  Cpu,
  Building2,
  TrendingUp,
  Calendar,
  Plus
} from "lucide-react";
import Link from "next/link";
import { FilteredSubscriptionList } from "@/components/dashboard/FilteredSubscriptionList";
import { DashboardAlerts } from "@/components/dashboard/DashboardAlerts";

export default async function WorkspaceDashboardPage({
  params,
  searchParams
}: {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }> | { [key: string]: string | string[] | undefined };
}) {
  const { slug } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const filter = (resolvedSearchParams?.filter as string) || "all";
  const supabase = await createClient();

  const { data: product } = await supabase
    .from("software_products")
    .select("*")
    .eq("slug", slug)
    .single();

  if (!product) {
    notFound();
  }

  // Buscar apenas as assinaturas e atribuições deste software + colaboradores para o cálculo
  const [{ data: subs }, { data: assigns }, { data: emps }] = await Promise.all([
    supabase
      .from("subscriptions")
      .select("*")
      .eq("software_product_id", product.id)
      .order("name", { ascending: true }),
    supabase
      .from("assignments")
      .select("*, employees(*)"),
    supabase
      .from("employees")
      .select("*")
  ]);

  const subscriptions = subs || [];
  const allAssigns = assigns || [];
  const employees = emps || [];

  const subIds = new Set(subscriptions.map(s => s.id));
  const assignments = allAssigns.filter(a => subIds.has(a.subscription_id));

  // Colaboradores sem nenhuma licença em toda a empresa (evita que usuários de outro software apareçam como pendentes aqui)
  const assignedEmployeeIds = new Set(
    allAssigns
      .filter(a => a.employees?.name !== "Sem usuário")
      .map(a => a.employee_id)
  );
  const unassignedEmployees = employees.filter(
    e => e.name !== "Sem usuário" && !assignedEmployeeIds.has(e.id)
  );

  // Cálculos dinâmicos baseados no assignment_model
  const isMultiSlot = product.assignment_model === "MULTI_SLOT";
  const isDevice = product.assignment_model === "DEVICE_SERIAL";
  const isCorporate = product.assignment_model === "CORPORATE";

  // Total de contas / licenças cadastradas
  const totalSubsCount = subscriptions.length;

  // Capacidade total (para MULTI_SLOT soma os slots, para outros conta como 1 por licença)
  const totalCapacity = isMultiSlot
    ? subscriptions.reduce((acc, s) => acc + (s.slots_total || 6), 0)
    : totalSubsCount;

  // Em uso (exclui "Sem usuário")
  const assignedCount = assignments.filter(a => a.employees?.name !== "Sem usuário").length;

  // Sem usuário (reservadas ou vagas marcadas)
  const semUsuarioCount = assignments.filter(a => a.employees?.name === "Sem usuário").length;

  // Capacidade Livre
  const freeCapacity = Math.max(0, totalCapacity - assignedCount);

  // Vencimentos e Regra 2099
  const now = new Date().getTime();
  const ninetyDaysMs = 90 * 24 * 60 * 60 * 1000;

  const expiredCount = subscriptions.filter(s => {
    if (!s.expiration_date || s.expiration_date.startsWith("2099")) return false;
    return new Date(s.expiration_date).getTime() < now;
  }).length;

  const expiringSoonCount = subscriptions.filter(s => {
    if (!s.expiration_date || s.expiration_date.startsWith("2099")) return false;
    const diff = new Date(s.expiration_date).getTime() - now;
    return diff >= 0 && diff <= ninetyDaysMs;
  }).length;

  const autoRenewCount = subscriptions.filter(s =>
    s.expiration_date?.startsWith("2099")
  ).length;

  const totalCost = subscriptions.reduce((acc, s) => acc + (Number(s.cost) || 0), 0);

  return (
    <div className="space-y-8">
      {/* Cabeçalho do Workspace */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 glass-panel rounded-2xl p-6 border border-card-border">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: product.color || "#4f46e5" }}
            />
            <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
              Workspace Executivo
            </span>
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white/5 border border-white/10 text-brand-primary">
              {product.assignment_model}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            {product.name}
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Visão geral em tempo real de capacidade, alocação e conformidade do software.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href={`/software/${product.slug}/licenses`}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-brand-primary to-brand-secondary hover:opacity-95 text-white font-semibold text-sm transition-all shadow-lg shadow-brand-primary/20"
          >
            <Plus className="h-4 w-4" />
            <span>Nova Licença</span>
          </Link>
        </div>
      </div>

      {/* Alertas de Vencimento no Topo (Idêntico à interface original) */}
      <DashboardAlerts
        unassignedCount={0}
        expiredCount={expiredCount}
        expiringIn30DaysCount={expiringSoonCount}
      />

      {/* Grid de 4 KPIs à moda antiga (Pacotes e Ativações) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Pacotes Ativos */}
        <div className="glass-card rounded-2xl p-5 border border-card-border hover:border-brand-primary/40 transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              PACOTES ATIVOS
            </span>
            <div className="h-9 w-9 rounded-xl bg-brand-primary/10 border border-brand-primary/20 text-brand-primary flex items-center justify-center">
              <KeyRound className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-white">
            {totalSubsCount}
          </div>
          <div className="text-xs text-gray-400 mt-1 flex items-center gap-1.5">
            <span className="text-brand-primary font-semibold">
              Contas {product.name}
            </span>
          </div>
        </div>

        {/* Card 2: Ativações Totais */}
        <div className="glass-card rounded-2xl p-5 border border-card-border hover:border-blue-500/40 transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              ATIVAÇÕES TOTAIS
            </span>
            <div className="h-9 w-9 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-white">
            {totalCapacity}
          </div>
          <div className="text-xs text-gray-400 mt-1 flex items-center gap-1.5">
            <span>Capacidade Total{isMultiSlot ? " (x6)" : ""}</span>
          </div>
        </div>

        {/* Card 3: Ativações Realizadas */}
        <div className="glass-card rounded-2xl p-5 border border-card-border hover:border-emerald-500/40 transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              ATIVAÇÕES REALIZADAS
            </span>
            <div className="h-9 w-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-white">
            {assignedCount}
          </div>
          <div className="text-xs text-gray-400 mt-1 flex items-center gap-1.5">
            <span className="text-emerald-400 font-semibold">
              Colaboradores com acesso
            </span>
          </div>
        </div>

        {/* Card 4: Ativações Livres (Clicável para filtrar) */}
        <Link
          href={filter === "livres" ? `/software/${product.slug}` : `/software/${product.slug}?filter=livres`}
          scroll={false}
          className={`glass-card rounded-2xl p-5 border cursor-pointer transition-all hover:scale-[1.02] ${
            filter === "livres"
              ? "border-cyan-500/50 bg-cyan-500/5"
              : "border-card-border hover:border-cyan-500/40"
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                ATIVAÇÕES LIVRES
              </span>
              {filter === "livres" && <span className="text-[9px] uppercase font-bold bg-cyan-500/20 text-cyan-400 px-1.5 py-0.5 rounded">Filtro Ativo</span>}
            </div>
            <div className="h-9 w-9 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-white">
            {freeCapacity}
          </div>
          <div className="text-xs text-gray-400 mt-1 flex flex-col gap-0.5">
            <span className="text-blue-400 font-semibold">
              • {freeCapacity - semUsuarioCount} livres para convite
            </span>
            {semUsuarioCount > 0 && (
              <span className="text-amber-400 font-semibold">
                • {semUsuarioCount} sem usuário atribuído
              </span>
            )}
          </div>
        </Link>
      </div>

      {/* Lista Completa de Licenças e Slots (Restaurada idêntica à original) */}
      <div className="pt-4 border-t border-card-border/40">
        <div className="mb-4">
          <h2 className="text-xl font-bold text-white tracking-tight">
            Assinaturas & Vagas ({product.name})
          </h2>
          <p className="text-xs text-gray-400">
            Expanda cada assinatura para gerenciar slots, alocar colaboradores e conferir conformidade
          </p>
        </div>
        <FilteredSubscriptionList
          subs={subscriptions}
          assigns={assignments}
          unassignedEmployees={unassignedEmployees}
          initialFilter={filter}
        />
      </div>
    </div>
  );
}

