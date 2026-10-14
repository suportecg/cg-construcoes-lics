import React from "react";
import Link from "next/link";
import { createClient } from "@/utils/supabase/server";
import { Plus } from "lucide-react";
import { getActiveSoftwareProducts } from "@/utils/licensing/queries";
import { SoftwareProduct, Subscription } from "@/types/licensing";
import { DashboardSummaryCards } from "@/components/dashboard/DashboardSummaryCards";
import { DashboardAlerts } from "@/components/dashboard/DashboardAlerts";
import { SoftwareOverviewGrid } from "@/components/dashboard/SoftwareOverviewGrid";
import { SoftwareMetrics } from "@/components/dashboard/SoftwareOverviewCard";
import { UpcomingExpirations, UpcomingExpirationItem } from "@/components/dashboard/UpcomingExpirations";
import { SoftwareDistributionCard } from "@/components/dashboard/SoftwareDistributionCard";
import { FilteredSubscriptionList } from "@/components/dashboard/FilteredSubscriptionList";
import { ExportReportMenu } from "@/components/export/ExportReportMenu";

type Props = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }> | { [key: string]: string | string[] | undefined };
};

export default async function Dashboard(props: Props) {
  const searchParams = await props.searchParams;
  const filter = (searchParams?.filter as string) || "all";
  const supabase = await createClient();

  // 1. Fetch de Dados Agregados no Servidor (Sem N+1)
  const [
    { data: subscriptionsData },
    { data: assignmentsData },
    { data: employeesData },
    activeProducts,
  ] = await Promise.all([
    supabase
      .from("subscriptions")
      .select("*, software_product:software_products(*)")
      .order("expiration_date", { ascending: true }),
    supabase
      .from("assignments")
      .select("*, employees(*)"),
    supabase
      .from("employees")
      .select("*"),
    getActiveSoftwareProducts(supabase),
  ]);

  const subs = (subscriptionsData || []) as Subscription[];
  const assigns = assignmentsData || [];
  const emps = employeesData || [];

  // 2. Cálculo das Métricas por Software Ativo (Regra #9 e #11)
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const metricsList: SoftwareMetrics[] = activeProducts.map((prod: SoftwareProduct) => {
    // Assinaturas que pertencem ao produto atual
    // Fallback legada para Microsoft 365 quando software_product_id for nulo
    const prodSubs = subs.filter(
      (sub) =>
        sub.software_product_id === prod.id ||
        (prod.slug === "microsoft-365" && !sub.software_product_id)
    );

    const subscriptionCount = prodSubs.length;

    // Regras de cálculo de capacidade por modelo (Regra #9):
    // MULTI_SLOT usa soma dos slots_total (padrão 6 para Microsoft 365).
    // INDIVIDUAL, DEVICE_SERIAL e CORPORATE utilizam 1 licença por assinatura.
    const isMultiSlot = prod.assignment_model === "MULTI_SLOT";
    const totalCapacity = isMultiSlot
      ? prodSubs.reduce((acc, s) => acc + (s.slots_total || 6), 0)
      : subscriptionCount;

    // Atribuições vinculadas às assinaturas do produto onde existe colaborador real
    const prodSubIds = new Set(prodSubs.map((s) => s.id));
    const assignedCount = assigns.filter(
      (a) => prodSubIds.has(a.subscription_id) && a.employees?.name !== "Sem usuário"
    ).length;

    const freeCount = Math.max(0, totalCapacity - assignedCount);

    // Alertas de expiração para o produto (excluindo 2099/cartão e vitalícias)
    let expiringIn30DaysCount = 0;
    let hasPerpetual = false;
    let hasAutoRenewal = false;
    let nearestDays: number | undefined = undefined;

    for (const s of prodSubs) {
      if (s.duration_type === "PERPETUAL" || s.duration_type === "NO_EXPIRATION") {
        hasPerpetual = true;
        continue;
      }
      if (s.renewal_type === "AUTOMATIC_CARD" || s.expiration_date?.startsWith("2099")) {
        hasAutoRenewal = true;
        continue;
      }
      if (s.expiration_date) {
        const expDate = new Date(s.expiration_date);
        expDate.setHours(0, 0, 0, 0);
        const diffDays = Math.ceil((expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays >= 0 && diffDays <= 30) {
          expiringIn30DaysCount++;
        }
        if (diffDays >= 0 && (nearestDays === undefined || diffDays < nearestDays)) {
          nearestDays = diffDays;
        }
      }
    }

    return {
      product: prod,
      subscriptionCount,
      totalCapacity,
      assignedCount,
      freeCount,
      expiringIn30DaysCount,
      hasPerpetual,
      hasAutoRenewal,
      nearestDays,
    };
  });

  // 3. Agregação Executiva Superior (KPIs do Topo)
  const totalSoftwares = activeProducts.length;
  const totalLicenses = metricsList.reduce((acc, m) => acc + m.totalCapacity, 0);
  const inUseLicenses = metricsList.reduce((acc, m) => acc + m.assignedCount, 0);
  const freeLicenses = metricsList.reduce((acc, m) => acc + m.freeCount, 0);
  const expiring30Days = metricsList.reduce((acc, m) => acc + m.expiringIn30DaysCount, 0);

  // Assinaturas já vencidas no total (excluindo 2099, automático e vitalícia)
  const expiredLicenses = subs.filter((s) => {
    if (s.duration_type === "PERPETUAL" || s.duration_type === "NO_EXPIRATION") return false;
    if (!s.expiration_date || s.expiration_date.startsWith("2099") || s.renewal_type === "AUTOMATIC_CARD") {
      return false;
    }
    const expDate = new Date(s.expiration_date);
    expDate.setHours(0, 0, 0, 0);
    return expDate.getTime() < today.getTime();
  }).length;

  // 4. Próximos Vencimentos Reais (Regra #13 e #14)
  const upcomingExpirations: UpcomingExpirationItem[] = subs
    .filter((s) => {
      if (s.duration_type === "PERPETUAL" || s.duration_type === "NO_EXPIRATION") return false;
      if (!s.expiration_date || s.expiration_date.startsWith("2099") || s.renewal_type === "AUTOMATIC_CARD") {
        return false;
      }
      return true;
    })
    .map((s) => {
      const expDate = new Date(s.expiration_date!);
      expDate.setHours(0, 0, 0, 0);
      const daysRemaining = Math.ceil((expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

      const prod =
        activeProducts.find((p: SoftwareProduct) => p.id === s.software_product_id) ||
        (s.software_product as SoftwareProduct | undefined) ||
        activeProducts.find((p: SoftwareProduct) => p.slug === "microsoft-365");

      return {
        id: s.id,
        name: s.name,
        softwareName: prod?.name || "Software",
        softwareIconKey: prod?.icon_key,
        softwareColorKey: prod?.color_key,
        expirationDate: s.expiration_date!,
        organizationUnit: s.organization_unit,
        daysRemaining,
      };
    })
    .sort((a, b) => a.daysRemaining - b.daysRemaining);

  // 5. Colaboradores sem nenhuma licença atribuída
  const assignedEmployeeIds = new Set(
    assigns.filter((a) => a.employees?.name !== "Sem usuário").map((a) => a.employee_id)
  );
  const unassignedEmployees = emps.filter(
    (e) => e.name !== "Sem usuário" && !assignedEmployeeIds.has(e.id)
  );
  const unassignedCount = unassignedEmployees.length;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 flex-1 flex flex-col gap-8">
      {/* 1. TÍTULO E CABEÇALHO DA DASHBOARD */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-gray-400">
            Visão geral de licenças, ocupação de vagas e conformidade da empresa
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <ExportReportMenu
            subs={subs}
            assigns={assigns}
            unassignedEmployees={unassignedEmployees}
            reportTitle="Relatório Executivo Geral de Licenças & Vagas"
            reportSubtitle="Panorama consolidado de contas Family, ocupação de slots, vencimentos importantes e disponibilidade"
          />
          <Link
            href="/manage"
            className="flex items-center gap-2 rounded-xl bg-brand-primary hover:bg-brand-primary-hover px-5 py-2.5 text-sm font-semibold text-white shadow-md transition-all group"
          >
            <Plus className="h-4 w-4 transition-transform group-hover:rotate-90" />
            <span>Central de Gestão / Nova Licença</span>
          </Link>
        </div>
      </div>

      {/* 2. CARDS DE KPIS GERAIS SUPERIORES (6 INDICADORES) */}
      <DashboardSummaryCards
        totalSoftwares={totalSoftwares}
        totalLicenses={totalLicenses}
        inUseLicenses={inUseLicenses}
        freeLicenses={freeLicenses}
        expiring30Days={expiring30Days}
        expiredLicenses={expiredLicenses}
      />

      {/* 3. ALERTAS IMPORTANTES (VISUAL CONDICIONAL - SOMENTE SE HOUVER DADOS) */}
      <DashboardAlerts
        unassignedCount={unassignedCount}
        expiredCount={expiredLicenses}
        expiringIn30DaysCount={expiring30Days}
      />

      {/* 4. SEÇÃO DE SOFTWARES / PRODUTOS ATIVOS */}
      <SoftwareOverviewGrid metricsList={metricsList} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <UpcomingExpirations items={upcomingExpirations} />
        <SoftwareDistributionCard metricsList={metricsList} />
      </div>

      {/* 5. LISTA DETALHADA DE ASSINATURAS E SLOTS (FILTRADA DIRETO NA PÁGINA) */}
      <div id="lista-assinaturas" className="pt-4 border-t border-card-border/40 scroll-mt-24">
        <div className="mb-4">
          <h2 className="text-xl font-bold text-white tracking-tight">
            Assinaturas & Vagas da Empresa
          </h2>
          <p className="text-xs text-gray-400">
            Expanda cada assinatura para gerenciar slots, alocar colaboradores e verificar conformidade
          </p>
        </div>
        <FilteredSubscriptionList
          subs={subs}
          assigns={assigns}
          unassignedEmployees={unassignedEmployees}
          initialFilter={filter}
        />
      </div>
    </div>
  );
}
