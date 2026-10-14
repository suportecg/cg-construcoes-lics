import React from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { Plus } from "lucide-react";
import Link from "next/link";
import { FilteredSubscriptionList } from "@/components/dashboard/FilteredSubscriptionList";
import { DashboardAlerts } from "@/components/dashboard/DashboardAlerts";
import { WorkspaceSummaryCards } from "@/components/workspace/WorkspaceSummaryCards";
import { ExportReportMenu } from "@/components/export/ExportReportMenu";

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
    if (s.duration_type === "PERPETUAL" || s.duration_type === "NO_EXPIRATION") return false;
    if (!s.expiration_date || s.expiration_date.startsWith("2099") || s.renewal_type === "AUTOMATIC_CARD") return false;
    return new Date(s.expiration_date).getTime() < now;
  }).length;

  const expiringSoonCount = subscriptions.filter(s => {
    if (s.duration_type === "PERPETUAL" || s.duration_type === "NO_EXPIRATION") return false;
    if (!s.expiration_date || s.expiration_date.startsWith("2099") || s.renewal_type === "AUTOMATIC_CARD") return false;
    const diff = new Date(s.expiration_date).getTime() - now;
    return diff >= 0 && diff <= ninetyDaysMs;
  }).length;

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

        <div className="flex flex-wrap items-center gap-3">
          <ExportReportMenu
            subs={subscriptions}
            assigns={assignments}
            unassignedEmployees={unassignedEmployees}
            defaultSoftwareName={product.name}
            reportTitle={`Relatório de Licenças e Ocupação — ${product.name}`}
            reportSubtitle={`Controle detalhado de contas, vagas livres e vencimentos de ${product.name}`}
          />
          <Link
            href={`/software/${product.slug}/licenses`}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-white font-semibold text-sm transition-all shadow-md"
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
      {/* Grid de 4 KPIs com suporte a Drag & Drop e Títulos Editáveis */}
      <WorkspaceSummaryCards
        product={product}
        totalSubsCount={totalSubsCount}
        totalCapacity={totalCapacity}
        assignedCount={assignedCount}
        freeCapacity={freeCapacity}
        semUsuarioCount={semUsuarioCount}
        isMultiSlot={isMultiSlot}
        filter={filter}
      />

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

