"use client";

import React, { useState, useEffect, Suspense, useCallback, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import {
  Plus,
  UserPlus,
  CreditCard,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Users,
  Edit2,
  X,
  UserX,
  Link as LinkIcon,
  Search,
  RefreshCcw,
  Eye,
  Shield,
  KeyRound,
  Upload,
} from "lucide-react";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { ImportPage } from "@/components/import/ImportPage";
import { UniversalLicenseModal } from "@/components/admin/licenses/UniversalLicenseModal";
import {
  LicenseDetailModal,
  DetailSubscription,
  DetailAssignment,
} from "@/components/admin/licenses/LicenseDetailModal";
import { ConfirmationModal } from "@/components/ui/ConfirmationModal";
import {
  getSoftwareProducts,
  getSoftwareProductFieldsMap,
} from "@/utils/licensing/queries";
import {
  SoftwareProduct,
  SoftwareProductField,
  PRODUCT_COLOR_OPTIONS,
} from "@/types/licensing";
import { ExportReportMenu } from "@/components/export/ExportReportMenu";

const MAGIC_DATE = "2099-12-31";

type ManageTab = "licenses" | "employees" | "assignments" | "import";

export interface ManageEmployee {
  id: string;
  name: string;
  email?: string;
  corporate_email?: string;
  department?: string;
  observations?: string;
  [key: string]: unknown;
}

function ManageURLParamsHandler({
  onParams,
}: {
  onParams: (p: {
    software?: string;
    status?: string;
    search?: string;
    filter?: string;
    tab?: string;
  }) => void;
}) {
  const searchParams = useSearchParams();
  useEffect(() => {
    const software = searchParams.get("software") || undefined;
    const status = searchParams.get("status") || undefined;
    const search = searchParams.get("search") || undefined;
    const filter = searchParams.get("filter") || undefined;
    const tab = searchParams.get("tab") || undefined;
    if (software || status || search || filter || tab) {
      onParams({ software, status, search, filter, tab });
    }
  }, [searchParams, onParams]);
  return null;
}

export default function ManagePage() {
  const [supabase] = useState(() => createClient());
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ManageTab>("licenses");

  const [subscriptions, setSubscriptions] = useState<DetailSubscription[]>([]);
  const [employees, setEmployees] = useState<ManageEmployee[]>([]);
  const [assignments, setAssignments] = useState<DetailAssignment[]>([]);

  // Universal Licensing State
  const [softwareProducts, setSoftwareProducts] = useState<SoftwareProduct[]>([]);
  const [customFieldsMap, setCustomFieldsMap] = useState<
    Record<string, SoftwareProductField[]>
  >({});
  const [universalModalOpen, setUniversalModalOpen] = useState(false);
  const [universalModalEditData, setUniversalModalEditData] =
    useState<DetailSubscription | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailSubscription, setDetailSubscription] =
    useState<DetailSubscription | null>(null);

  // Filters State
  const [selectedSoftwareFilter, setSelectedSoftwareFilter] = useState<string>("all");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>("all");
  const [empStatusFilter, setEmpStatusFilter] = useState<
    "all" | "unassigned" | "assigned"
  >("all");
  const [assignSearchQuery, setAssignSearchQuery] = useState("");
  const [subSearchQuery, setSubSearchQuery] = useState("");
  const [empSearchQuery, setEmpSearchQuery] = useState("");

  // Notifications
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Forms State
  const [isNewEmpModalOpen, setIsNewEmpModalOpen] = useState(false);
  const [empForm, setEmpForm] = useState({ name: "", email: "", department: "" });
  const [assignForm, setAssignForm] = useState({
    subscription_id: "",
    employee_id: "",
  });

  // Modals
  const [deletingSub, setDeletingSub] = useState<DetailSubscription | null>(null);
  const [editingEmp, setEditingEmp] = useState<ManageEmployee | null>(null);
  const [confirmDeleteEmpModal, setConfirmDeleteEmpModal] = useState<{
    isOpen: boolean;
    empId: string;
    empName: string;
  } | null>(null);
  const [confirmRevokeModal, setConfirmRevokeModal] = useState<{
    isOpen: boolean;
    assignId: string;
    empName: string;
  } | null>(null);

  const handleURLParams = useCallback(
    (p: {
      software?: string;
      status?: string;
      search?: string;
      filter?: string;
      tab?: string;
    }) => {
      if (p.tab === "employees" || p.tab === "assignments" || p.tab === "import" || p.tab === "licenses") {
        setActiveTab(p.tab);
      }
      if (p.software) setSelectedSoftwareFilter(p.software);
      if (p.status === "unassigned" || p.status === "assigned") {
        setEmpStatusFilter(p.status);
        setActiveTab("employees");
      } else if (p.status) {
        setSelectedStatusFilter(p.status);
      }
      if (p.filter === "sem_licenca") {
        setEmpStatusFilter("unassigned");
        setActiveTab("employees");
      }
      if (p.search) setSubSearchQuery(p.search);
    },
    []
  );

  const fetchData = useCallback(async () => {
    try {
      const [subsRes, empsRes, assignsRes, productsRes, fieldsMapRes] =
        await Promise.all([
          supabase.from("subscriptions").select("*").order("name"),
          supabase.from("employees").select("*").order("name"),
          supabase
            .from("assignments")
            .select("*, subscriptions(name), employees(id, name, email, corporate_email, department)"),
          getSoftwareProducts(supabase),
          getSoftwareProductFieldsMap(supabase),
        ]);

      setSubscriptions(subsRes.data || []);
      setEmployees(empsRes.data || []);
      setAssignments(assignsRes.data || []);
      setSoftwareProducts(productsRes);
      setCustomFieldsMap(fieldsMapRes);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchData();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchData]);

  const notify = (msg: string, isError = false) => {
    if (isError) setErrorMsg(msg);
    else setSuccessMsg(msg);
    setTimeout(() => {
      setErrorMsg("");
      setSuccessMsg("");
    }, 4500);
  };

  // Colaboradores reais (excluindo registros técnicos "Sem usuário")
  const realEmployees = useMemo(
    () => employees.filter((e) => e.name !== "Sem usuário"),
    [employees]
  );

  // Atribuições reais (excluindo registros técnicos "Sem usuário")
  const realAssignments = useMemo(
    () => assignments.filter((a) => a.employees?.name !== "Sem usuário"),
    [assignments]
  );

  // Renew Subscription (+1 Year)
  const handleRenewSubscription = async (sub: {
    id: string;
    name: string;
    expiration_date?: string;
  }) => {
    setSubmitting(true);
    const dateObj = new Date(sub.expiration_date || new Date().toISOString());
    dateObj.setFullYear(dateObj.getFullYear() + 1);
    const newDateStr = dateObj.toISOString().split("T")[0];

    const { error } = await supabase
      .from("subscriptions")
      .update({
        expiration_date: newDateStr,
      })
      .eq("id", sub.id);

    if (error) {
      notify(error.message, true);
    } else {
      notify(`Assinatura ${sub.name} renovada para ${newDateStr} (+1 ano)!`);
      fetchData();
    }
    setSubmitting(false);
  };

  // Delete Subscription
  const confirmDeleteSubscription = async () => {
    if (!deletingSub) return;
    setSubmitting(true);
    const { error } = await supabase
      .from("subscriptions")
      .delete()
      .eq("id", deletingSub.id);
    if (error) {
      notify(error.message, true);
    } else {
      notify("Assinatura e vínculos excluídos com sucesso!");
      setDeletingSub(null);
      fetchData();
    }
    setSubmitting(false);
  };

  // Create Employee (E-mail agora é 100% opcional)
  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = empForm.name.trim();
    if (!cleanName) {
      notify("O nome do colaborador é obrigatório.", true);
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.from("employees").insert([
      {
        name: cleanName,
        email: empForm.email.trim() || null,
        corporate_email: empForm.email.trim() || null,
        department: empForm.department.trim() || null,
      },
    ]);
    if (error) {
      notify(error.message, true);
    } else {
      notify("Colaborador cadastrado com sucesso!");
      setEmpForm({ name: "", email: "", department: "" });
      setIsNewEmpModalOpen(false);
      fetchData();
    }
    setSubmitting(false);
  };

  // Update Employee
  const handleUpdateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmp) return;
    setSubmitting(true);
    const { error } = await supabase
      .from("employees")
      .update({
        name: editingEmp.name.trim(),
        email: editingEmp.email?.trim() || null,
        corporate_email: editingEmp.corporate_email?.trim() || editingEmp.email?.trim() || null,
        department: editingEmp.department?.trim() || null,
      })
      .eq("id", editingEmp.id);

    if (error) {
      notify(error.message, true);
    } else {
      notify("Colaborador atualizado com sucesso!");
      setEditingEmp(null);
      fetchData();
    }
    setSubmitting(false);
  };

  // Delete Employee
  const handleDeleteEmployee = (empId: string, empName: string) => {
    setConfirmDeleteEmpModal({ isOpen: true, empId, empName });
  };

  const executeDeleteEmployee = async () => {
    if (!confirmDeleteEmpModal) return;
    setSubmitting(true);
    const { error } = await supabase
      .from("employees")
      .delete()
      .eq("id", confirmDeleteEmpModal.empId);
    if (error) {
      notify(error.message, true);
    } else {
      notify("Colaborador excluído com sucesso!");
      setConfirmDeleteEmpModal(null);
      fetchData();
      if (assignForm.employee_id === confirmDeleteEmpModal.empId) {
        setAssignForm((prev) => ({ ...prev, employee_id: "" }));
      }
    }
    setSubmitting(false);
  };

  // Create Assignment (Reaproveita slot "Sem usuário" se existir!)
  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignForm.subscription_id || !assignForm.employee_id) {
      notify("Selecione a assinatura e o colaborador.", true);
      return;
    }

    setSubmitting(true);

    const targetSub = subscriptions.find(
      (s) => s.id === assignForm.subscription_id
    );
    const prod = softwareProducts.find(
      (p) => p.id === targetSub?.software_product_id
    );
    const maxSlots =
      prod && prod.assignment_model !== "MULTI_SLOT"
        ? 1
        : targetSub?.slots_total || 6;

    const currentSubAssigns = assignments.filter(
      (a) => a.subscription_id === assignForm.subscription_id
    );
    const semUsuarioAssign = currentSubAssigns.find(
      (a) => a.employees?.name === "Sem usuário"
    );
    const realSubAssigns = currentSubAssigns.filter(
      (a) => a.employees?.name !== "Sem usuário"
    );

    if (realSubAssigns.length >= maxSlots && !semUsuarioAssign) {
      notify(`Esta assinatura já atingiu o limite de ${maxSlots} vaga(s).`, true);
      setSubmitting(false);
      return;
    }

    if (semUsuarioAssign) {
      const oldPlaceholderEmpId = semUsuarioAssign.employee_id;
      const { error } = await supabase
        .from("assignments")
        .update({ employee_id: assignForm.employee_id })
        .eq("id", semUsuarioAssign.id);

      if (error) {
        notify(error.message, true);
      } else {
        if (oldPlaceholderEmpId && oldPlaceholderEmpId !== assignForm.employee_id) {
          await supabase.from("employees").delete().eq("id", oldPlaceholderEmpId);
        }
        notify("Licença atribuída reaproveitando vaga reservada!");
        setAssignForm({ subscription_id: "", employee_id: "" });
        fetchData();
      }
    } else {
      const { error } = await supabase.from("assignments").insert([
        {
          subscription_id: assignForm.subscription_id,
          employee_id: assignForm.employee_id,
        },
      ]);

      if (error) {
        notify(error.message, true);
      } else {
        notify("Licença atribuída ao colaborador com sucesso!");
        setAssignForm({ subscription_id: "", employee_id: "" });
        fetchData();
      }
    }
    setSubmitting(false);
  };

  // Revoke Assignment
  const handleRevokeAssignment = (assignId: string, empName: string) => {
    setConfirmRevokeModal({ isOpen: true, assignId, empName });
  };

  const executeRevokeAssignment = async () => {
    if (!confirmRevokeModal) return;
    setSubmitting(true);
    const { error } = await supabase
      .from("assignments")
      .delete()
      .eq("id", confirmRevokeModal.assignId);
    if (error) {
      notify(error.message, true);
    } else {
      notify("Licença revogada com sucesso!");
      setConfirmRevokeModal(null);
      fetchData();
    }
    setSubmitting(false);
  };

  const assignedEmployeeIds = useMemo(
    () => new Set(realAssignments.map((a) => a.employee_id)),
    [realAssignments]
  );

  const availableEmployees = useMemo(
    () => realEmployees.filter((e) => !assignedEmployeeIds.has(e.id)),
    [realEmployees, assignedEmployeeIds]
  );

  const subscriptionOptions = useMemo(
    () =>
      subscriptions.map((s) => {
        const subAssigns = realAssignments.filter((a) => a.subscription_id === s.id);
        const max = s.slots_total || 6;
        return {
          value: s.id,
          label: `${s.name} (${subAssigns.length}/${max} em uso)`,
        };
      }),
    [subscriptions, realAssignments]
  );

  const employeeOptions = useMemo(
    () =>
      realEmployees.map((e) => ({
        value: e.id,
        label: `${e.name}${e.department ? ` • ${e.department}` : ""}${
          !assignedEmployeeIds.has(e.id) ? " (Sem licença)" : ""
        }`,
      })),
    [realEmployees, assignedEmployeeIds]
  );

  const filteredAssignments = useMemo(() => {
    return realAssignments.filter((a) => {
      if (!assignSearchQuery) return true;
      const q = assignSearchQuery.toLowerCase();
      const empName = a.employees?.name?.toLowerCase() || "";
      const subName = a.subscriptions?.name?.toLowerCase() || "";
      return empName.includes(q) || subName.includes(q);
    });
  }, [realAssignments, assignSearchQuery]);

  const filteredSubscriptions = useMemo(() => {
    const todayStr = new Date().toISOString().split("T")[0];
    return subscriptions.filter((s) => {
      if (selectedSoftwareFilter !== "all") {
        const prod = softwareProducts.find((p) => p.id === s.software_product_id);
        if (
          s.software_product_id !== selectedSoftwareFilter &&
          prod?.slug !== selectedSoftwareFilter
        )
          return false;
      }

      if (selectedStatusFilter === "ativas") {
        if (
          s.duration_type === "PERPETUAL" ||
          s.duration_type === "NO_EXPIRATION"
        ) {
          // ok
        } else if (
          !s.expiration_date ||
          (s.expiration_date < todayStr && !s.expiration_date.startsWith("2099"))
        ) {
          return false;
        }
      } else if (selectedStatusFilter === "vencidas") {
        if (
          s.duration_type === "PERPETUAL" ||
          s.duration_type === "NO_EXPIRATION"
        )
          return false;
        if (
          !s.expiration_date ||
          s.expiration_date.startsWith("2099") ||
          s.expiration_date >= todayStr
        ) {
          return false;
        }
      } else if (selectedStatusFilter === "vencimento") {
        if (
          s.duration_type === "PERPETUAL" ||
          s.duration_type === "NO_EXPIRATION"
        )
          return false;
        if (!s.expiration_date || s.expiration_date.startsWith("2099"))
          return false;
        const diffTime =
          new Date(s.expiration_date).getTime() - new Date().getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays < 0 || diffDays > 90) return false;
      } else if (selectedStatusFilter === "auto") {
        if (!s.expiration_date?.startsWith("2099")) return false;
      } else if (selectedStatusFilter === "vitalicia") {
        if (
          s.duration_type !== "PERPETUAL" &&
          s.duration_type !== "NO_EXPIRATION"
        )
          return false;
      }

      if (!subSearchQuery) return true;
      const q = subSearchQuery.toLowerCase();
      const matchesName = s.name?.toLowerCase().includes(q);
      const matchesEmail = s.account_email?.toLowerCase().includes(q);
      const matchesUnit = s.organization_unit?.toLowerCase().includes(q);
      const prod = softwareProducts.find((p) => p.id === s.software_product_id);
      const matchesProd = prod?.name?.toLowerCase().includes(q);
      return matchesName || matchesEmail || matchesUnit || matchesProd;
    });
  }, [
    subscriptions,
    softwareProducts,
    selectedSoftwareFilter,
    selectedStatusFilter,
    subSearchQuery,
  ]);

  const filteredEmployees = useMemo(() => {
    return realEmployees.filter((e) => {
      if (empStatusFilter === "unassigned") {
        if (assignedEmployeeIds.has(e.id)) return false;
      } else if (empStatusFilter === "assigned") {
        if (!assignedEmployeeIds.has(e.id)) return false;
      }
      if (!empSearchQuery) return true;
      const q = empSearchQuery.toLowerCase();
      return (
        e.name?.toLowerCase().includes(q) ||
        e.email?.toLowerCase().includes(q) ||
        e.corporate_email?.toLowerCase().includes(q) ||
        e.department?.toLowerCase().includes(q)
      );
    });
  }, [realEmployees, empStatusFilter, assignedEmployeeIds, empSearchQuery]);

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center min-h-[80vh]">
        <div className="h-10 w-10 border-4 border-brand-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const impactedAssignments = deletingSub
    ? realAssignments.filter((a) => a.subscription_id === deletingSub.id)
    : [];

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 flex-1 flex flex-col gap-6 relative">
      <Suspense fallback={null}>
        <ManageURLParamsHandler onParams={handleURLParams} />
      </Suspense>

      {/* Notificações Flutuantes */}
      <div className="fixed top-20 right-4 z-50 flex flex-col gap-2">
        {errorMsg && (
          <div className="flex items-center gap-2.5 px-4 py-3 shadow-xl rounded-xl border border-red-500/30 bg-[var(--card-bg)] text-sm font-bold text-red-500 animate-in slide-in-from-right-10 fade-in duration-300">
            <AlertCircle className="h-5 w-5 shrink-0" /> {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="flex items-center gap-2.5 px-4 py-3 shadow-xl rounded-xl border border-emerald-500/30 bg-[var(--card-bg)] text-sm font-bold text-emerald-500 animate-in slide-in-from-right-10 fade-in duration-300">
            <CheckCircle2 className="h-5 w-5 shrink-0" /> {successMsg}
          </div>
        )}
      </div>

      {/* Cabeçalho Principal + Botões de Ação */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Central de Gestão
          </h1>
          <p className="mt-1 text-sm text-gray-400">
            Gerencie licenças de todos os softwares, colaboradores, atribuições e importação de planilhas em um só lugar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ExportReportMenu
            subs={filteredSubscriptions.map((s) => ({
              ...s,
              software_product:
                softwareProducts.find((p) => p.id === s.software_product_id) ||
                null,
            }))}
            assigns={assignments}
            unassignedEmployees={availableEmployees}
            reportTitle="Relatório Gerencial de Licenças e Contas"
          />

          <button
            type="button"
            onClick={() => setIsNewEmpModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-card-border bg-[var(--card-bg)] hover:border-brand-secondary/50 text-white font-semibold text-xs sm:text-sm transition-all cursor-pointer"
          >
            <UserPlus className="h-4 w-4 text-brand-secondary" />
            <span>Novo Colaborador</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setUniversalModalEditData(null);
              setUniversalModalOpen(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-white font-semibold text-xs sm:text-sm shadow-md transition-all cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Nova Licença</span>
          </button>
        </div>
      </div>

      {/* Navegação por Abas */}
      <div className="flex items-center gap-2 border-b border-card-border overflow-x-auto pb-px">
        <button
          type="button"
          onClick={() => setActiveTab("licenses")}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-all whitespace-nowrap cursor-pointer ${
            activeTab === "licenses"
              ? "border-brand-primary text-brand-primary"
              : "border-transparent text-gray-400 hover:text-white"
          }`}
        >
          <KeyRound className="h-4 w-4" />
          <span>Licenças & Contas</span>
          <span className="px-2 py-0.5 rounded-full text-xs bg-white/10 font-mono">
            {subscriptions.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("employees")}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-all whitespace-nowrap cursor-pointer ${
            activeTab === "employees"
              ? "border-brand-primary text-brand-primary"
              : "border-transparent text-gray-400 hover:text-white"
          }`}
        >
          <Users className="h-4 w-4" />
          <span>Colaboradores</span>
          <span className="px-2 py-0.5 rounded-full text-xs bg-white/10 font-mono">
            {realEmployees.length}
          </span>
          {availableEmployees.length > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400">
              {availableEmployees.length} sem licença
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("assignments")}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-all whitespace-nowrap cursor-pointer ${
            activeTab === "assignments"
              ? "border-brand-primary text-brand-primary"
              : "border-transparent text-gray-400 hover:text-white"
          }`}
        >
          <LinkIcon className="h-4 w-4" />
          <span>Atribuições Ativas</span>
          <span className="px-2 py-0.5 rounded-full text-xs bg-white/10 font-mono">
            {realAssignments.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("import")}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-all whitespace-nowrap cursor-pointer ${
            activeTab === "import"
              ? "border-brand-primary text-brand-primary"
              : "border-transparent text-gray-400 hover:text-white"
          }`}
        >
          <Upload className="h-4 w-4" />
          <span>Importar Planilha (IA)</span>
        </button>
      </div>

      {/* ======================================================== */}
      {/* ABA 1: LICENÇAS E CONTAS                                 */}
      {/* ======================================================== */}
      {activeTab === "licenses" && (
        <div className="space-y-5 animate-in fade-in duration-200">
          {/* Barra de Filtros da Aba Licenças */}
          <div className="glass-panel rounded-2xl p-4 border border-card-border flex flex-col gap-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              {/* Busca */}
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  value={subSearchQuery}
                  onChange={(e) => setSubSearchQuery(e.target.value)}
                  placeholder="Buscar por nome da licença, e-mail, unidade ou software..."
                  className="w-full bg-[var(--surface-subtle)] border border-card-border rounded-xl pl-10 pr-4 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-brand-primary"
                />
              </div>

              {/* Filtro por Status */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
                {[
                  { key: "all", label: "Todas" },
                  { key: "ativas", label: "Ativas" },
                  { key: "vencidas", label: "Vencidas" },
                  { key: "vencimento", label: "A Vencer (90d)" },
                  { key: "auto", label: "Cartão Auto" },
                  { key: "vitalicia", label: "Vitalícias" },
                ].map((st) => (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => setSelectedStatusFilter(st.key)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
                      selectedStatusFilter === st.key
                        ? "bg-brand-primary text-white border-brand-primary"
                        : "bg-[var(--surface-subtle)] text-gray-400 border-card-border hover:text-white"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Filtro por Software */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
              <button
                type="button"
                onClick={() => setSelectedSoftwareFilter("all")}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                  selectedSoftwareFilter === "all"
                    ? "bg-brand-primary/15 text-brand-primary border-brand-primary/30"
                    : "bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white border-transparent"
                }`}
              >
                Todos os Softwares ({subscriptions.length})
              </button>
              {softwareProducts.map((p) => {
                const count = subscriptions.filter(
                  (s) => s.software_product_id === p.id
                ).length;
                const isSelected = selectedSoftwareFilter === p.id;
                const colorOption =
                  PRODUCT_COLOR_OPTIONS.find(
                    (c) => c.key === (p.color_key || "blue")
                  ) || PRODUCT_COLOR_OPTIONS[0];
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedSoftwareFilter(p.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                      isSelected
                        ? `${colorOption.bg} ${colorOption.text} ${colorOption.border}`
                        : "bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white border-transparent"
                    }`}
                  >
                    {p.name} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Grid de Licenças */}
          {filteredSubscriptions.length === 0 ? (
            <div className="glass-panel rounded-2xl p-12 text-center border border-card-border">
              <CreditCard className="h-10 w-10 text-gray-500 mx-auto mb-3" />
              <p className="text-base font-bold text-white">
                Nenhuma licença encontrada
              </p>
              <p className="text-xs text-gray-400 mt-1">
                Tente ajustar os filtros acima ou cadastre uma nova licença.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSubscriptions.map((sub) => {
                const isAutoRenew = sub.expiration_date === MAGIC_DATE;
                const prod = softwareProducts.find(
                  (p) => p.id === sub.software_product_id
                );
                const colorOption =
                  PRODUCT_COLOR_OPTIONS.find(
                    (c) => c.key === (prod?.color_key || "blue")
                  ) || PRODUCT_COLOR_OPTIONS[0];

                const subRealAssigns = realAssignments.filter(
                  (a) => a.subscription_id === sub.id
                );
                const maxSlots =
                  prod && prod.assignment_model !== "MULTI_SLOT"
                    ? 1
                    : sub.slots_total || 6;

                const displayEmail =
                  sub.account_email &&
                  !sub.account_email.endsWith("@licencecontrol.local")
                    ? sub.account_email
                    : "Sem e-mail vinculado";

                return (
                  <div
                    key={sub.id}
                    className="glass-card rounded-2xl p-5 border border-card-border flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        {prod ? (
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border ${colorOption.bg} ${colorOption.text} ${colorOption.border}`}
                          >
                            {prod.name}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-white/10 text-gray-300">
                            Software
                          </span>
                        )}

                        <span className="text-[11px] font-semibold text-gray-400">
                          {subRealAssigns.length} / {maxSlots}{" "}
                          {maxSlots === 1 ? "vaga" : "vagas"}
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-white truncate">
                        {sub.name}
                      </h3>
                      <p className="text-xs text-gray-400 font-mono truncate mt-0.5">
                        {displayEmail}
                      </p>

                      {sub.organization_unit && (
                        <p className="text-xs text-gray-400 mt-1">
                          Unidade:{" "}
                          <strong className="text-gray-200">
                            {sub.organization_unit}
                          </strong>
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-card-border flex items-center justify-between gap-2">
                      <div>
                        {sub.duration_type === "PERPETUAL" ||
                        sub.duration_type === "NO_EXPIRATION" ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-400">
                            <Shield className="h-3.5 w-3.5" />
                            Vitalícia
                          </span>
                        ) : isAutoRenew ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-400">
                            <CreditCard className="h-3.5 w-3.5" />
                            Cartão Auto
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleRenewSubscription(sub)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-[11px] font-semibold transition-colors cursor-pointer"
                            title="Renovar por mais 1 ano"
                          >
                            <RefreshCcw className="h-3 w-3" />
                            <span>
                              {sub.expiration_date
                                ? sub.expiration_date.split("-").reverse().join("/")
                                : "Renovar"}{" "}
                              (+1a)
                            </span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setDetailSubscription(sub);
                            setDetailModalOpen(true);
                          }}
                          className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                          title="Ver Detalhes e Alocar Colaboradores"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setUniversalModalEditData(sub);
                            setUniversalModalOpen(true);
                          }}
                          className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                          title="Editar Licença"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingSub(sub)}
                          className="p-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors cursor-pointer"
                          title="Excluir Licença"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* ABA 2: COLABORADORES                                     */}
      {/* ======================================================== */}
      {activeTab === "employees" && (
        <div
          id="colaboradores-list"
          className="space-y-5 animate-in fade-in duration-200"
        >
          <div className="glass-panel rounded-2xl p-4 border border-card-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                value={empSearchQuery}
                onChange={(e) => setEmpSearchQuery(e.target.value)}
                placeholder="Buscar colaborador por nome, e-mail ou setor..."
                className="w-full bg-[var(--surface-subtle)] border border-card-border rounded-xl pl-10 pr-4 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-brand-primary"
              />
            </div>

            <div className="flex items-center gap-2">
              {[
                { key: "all", label: `Todos (${realEmployees.length})` },
                {
                  key: "assigned",
                  label: `Com Licença (${realEmployees.length - availableEmployees.length})`,
                },
                {
                  key: "unassigned",
                  label: `Sem Licença (${availableEmployees.length})`,
                },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() =>
                    setEmpStatusFilter(
                      item.key as "all" | "assigned" | "unassigned"
                    )
                  }
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                    empStatusFilter === item.key
                      ? "bg-brand-primary text-white border-brand-primary"
                      : "bg-[var(--surface-subtle)] text-gray-400 border-card-border hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {filteredEmployees.length === 0 ? (
            <div className="glass-panel rounded-2xl p-12 text-center border border-card-border">
              <Users className="h-10 w-10 text-gray-500 mx-auto mb-3" />
              <p className="text-base font-bold text-white">
                Nenhum colaborador encontrado
              </p>
              <p className="text-xs text-gray-400 mt-1">
                Cadastre um novo colaborador clicando em &quot;Novo Colaborador&quot; no topo.
              </p>
            </div>
          ) : (
            <div className="glass-panel rounded-2xl border border-card-border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-card-border bg-black/20 text-xs font-bold text-gray-400 uppercase">
                      <th className="py-3.5 px-4">Colaborador</th>
                      <th className="py-3.5 px-4">Setor / Obra</th>
                      <th className="py-3.5 px-4">E-mail</th>
                      <th className="py-3.5 px-4">Licenças Ativas</th>
                      <th className="py-3.5 px-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-card-border text-sm">
                    {filteredEmployees.map((emp) => {
                      const empAssigns = realAssignments.filter(
                        (a) => a.employee_id === emp.id
                      );
                      return (
                        <tr
                          key={emp.id}
                          className="hover:bg-white/5 transition-colors"
                        >
                          <td className="py-3 px-4 font-semibold text-white">
                            {emp.name}
                          </td>
                          <td className="py-3 px-4 text-gray-300 text-xs">
                            {emp.department || "—"}
                          </td>
                          <td className="py-3 px-4 text-gray-400 text-xs font-mono">
                            {emp.corporate_email || emp.email || "—"}
                          </td>
                          <td className="py-3 px-4">
                            {empAssigns.length === 0 ? (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                                Sem licença
                              </span>
                            ) : (
                              <div className="flex flex-wrap gap-1">
                                {empAssigns.map((a) => (
                                  <span
                                    key={a.id}
                                    className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-brand-primary/15 text-brand-primary border border-brand-primary/30"
                                  >
                                    {a.subscriptions?.name || "Licença"}
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => setEditingEmp(emp)}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                                title="Editar Colaborador"
                              >
                                <Edit2 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleDeleteEmployee(emp.id, emp.name)
                                }
                                className="p-1.5 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                                title="Excluir Colaborador"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* ABA 3: ATRIBUIÇÕES ATIVAS                                */}
      {/* ======================================================== */}
      {activeTab === "assignments" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start animate-in fade-in duration-200">
          {/* Card Esquerdo: Formulário de Atribuição Rápida */}
          <div className="glass-panel rounded-2xl p-6 border border-card-border lg:col-span-1">
            <h2 className="text-base font-bold text-white flex items-center gap-2 mb-4">
              <LinkIcon className="h-4 w-4 text-brand-primary" />
              Vincular Colaborador a uma Conta
            </h2>
            <form
              onSubmit={handleCreateAssignment}
              className="flex flex-col gap-4"
            >
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  1. Selecione a Licença / Conta
                </label>
                <CustomSelect
                  options={subscriptionOptions}
                  value={assignForm.subscription_id}
                  onChange={(val) =>
                    setAssignForm({ ...assignForm, subscription_id: val })
                  }
                  placeholder="Escolha uma conta..."
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  2. Selecione o Colaborador
                </label>
                <CustomSelect
                  options={employeeOptions}
                  value={assignForm.employee_id}
                  onChange={(val) =>
                    setAssignForm({ ...assignForm, employee_id: val })
                  }
                  placeholder={
                    employeeOptions.length > 0
                      ? "Escolha um colaborador..."
                      : "Nenhum colaborador cadastrado"
                  }
                  disabled={employeeOptions.length === 0}
                />
              </div>

              <button
                disabled={
                  submitting ||
                  !assignForm.subscription_id ||
                  !assignForm.employee_id
                }
                type="submit"
                className="mt-2 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-sm font-bold text-white shadow-md transition-all cursor-pointer disabled:opacity-50"
              >
                Atribuir Vaga
              </button>
            </form>
          </div>

          {/* Card Direito: Lista de Atribuições em Uso */}
          <div className="glass-panel rounded-2xl p-6 border border-card-border lg:col-span-2 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-bold text-white">
                Atribuições Ativas ({filteredAssignments.length})
              </h2>
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  value={assignSearchQuery}
                  onChange={(e) => setAssignSearchQuery(e.target.value)}
                  placeholder="Buscar por colaborador ou conta..."
                  className="w-full bg-[var(--surface-subtle)] border border-card-border rounded-xl pl-9 pr-4 py-2 text-xs text-white focus:outline-none focus:border-brand-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[520px] overflow-y-auto pr-1 custom-scrollbar">
              {filteredAssignments.length === 0 ? (
                <p className="text-xs text-gray-500 text-center py-8 col-span-2">
                  Nenhuma atribuição ativa encontrada.
                </p>
              ) : (
                filteredAssignments.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between p-3.5 rounded-xl border border-card-border bg-[var(--surface-subtle)] hover:border-brand-primary/40 transition-colors"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="text-sm font-semibold text-white truncate">
                        {a.employees?.name}
                      </p>
                      <p className="text-xs text-brand-primary font-medium truncate">
                        {a.subscriptions?.name}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleRevokeAssignment(
                          a.id,
                          a.employees?.name || "Colaborador"
                        )
                      }
                      className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors shrink-0 cursor-pointer"
                      title="Revogar Licença"
                    >
                      <UserX className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* ABA 4: IMPORTAÇÃO DE PLANILHAS (IA)                      */}
      {/* ======================================================== */}
      {activeTab === "import" && (
        <div className="animate-in fade-in duration-200">
          <ImportPage />
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAIS DE APOIO                                          */}
      {/* ======================================================== */}

      {/* Modal: Cadastrar Novo Colaborador (E-mail Opcional) */}
      {isNewEmpModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-[var(--card-bg)] border border-card-border rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-brand-secondary" />
                Cadastrar Colaborador
              </h3>
              <button
                type="button"
                onClick={() => setIsNewEmpModalOpen(false)}
                className="text-gray-400 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateEmployee} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Nome do Colaborador <span className="text-red-400">*</span>
                </label>
                <input
                  required
                  autoFocus
                  type="text"
                  value={empForm.name}
                  onChange={(e) =>
                    setEmpForm({ ...empForm, name: e.target.value })
                  }
                  placeholder="Ex: Maria Souza"
                  className="w-full rounded-xl border border-card-border bg-[var(--surface-subtle)] px-4 py-2.5 text-sm text-white focus:border-brand-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Setor / Obra{" "}
                  <span className="text-gray-500 font-normal">(Opcional)</span>
                </label>
                <input
                  type="text"
                  value={empForm.department}
                  onChange={(e) =>
                    setEmpForm({ ...empForm, department: e.target.value })
                  }
                  placeholder="Ex: Engenharia, Financeiro, Obra Norte"
                  className="w-full rounded-xl border border-card-border bg-[var(--surface-subtle)] px-4 py-2.5 text-sm text-white focus:border-brand-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  E-mail Corporativo{" "}
                  <span className="text-gray-500 font-normal">(Opcional)</span>
                </label>
                <input
                  type="email"
                  value={empForm.email}
                  onChange={(e) =>
                    setEmpForm({ ...empForm, email: e.target.value })
                  }
                  placeholder="colaborador@empresa.com (opcional)"
                  className="w-full rounded-xl border border-card-border bg-[var(--surface-subtle)] px-4 py-2.5 text-sm text-white focus:border-brand-primary focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewEmpModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-card-border text-xs font-semibold text-gray-400 hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  disabled={submitting}
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-white font-bold text-xs shadow-md transition-all cursor-pointer"
                >
                  {submitting ? "Salvando..." : "Salvar Colaborador"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Editar Colaborador (E-mail Opcional) */}
      {editingEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-[var(--card-bg)] border border-card-border rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Edit2 className="h-5 w-5 text-brand-secondary" /> Editar
                Colaborador
              </h3>
              <button
                type="button"
                onClick={() => setEditingEmp(null)}
                className="text-gray-400 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleUpdateEmployee} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Nome Completo <span className="text-red-400">*</span>
                </label>
                <input
                  required
                  type="text"
                  value={editingEmp.name}
                  onChange={(e) =>
                    setEditingEmp({ ...editingEmp, name: e.target.value })
                  }
                  className="w-full rounded-xl border border-card-border bg-[var(--surface-subtle)] px-4 py-2.5 text-sm text-white focus:border-brand-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Setor / Obra{" "}
                  <span className="text-gray-500 font-normal">(Opcional)</span>
                </label>
                <input
                  type="text"
                  value={editingEmp.department || ""}
                  onChange={(e) =>
                    setEditingEmp({ ...editingEmp, department: e.target.value })
                  }
                  className="w-full rounded-xl border border-card-border bg-[var(--surface-subtle)] px-4 py-2.5 text-sm text-white focus:border-brand-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  E-mail{" "}
                  <span className="text-gray-500 font-normal">(Opcional)</span>
                </label>
                <input
                  type="email"
                  value={editingEmp.email || ""}
                  onChange={(e) =>
                    setEditingEmp({ ...editingEmp, email: e.target.value })
                  }
                  className="w-full rounded-xl border border-card-border bg-[var(--surface-subtle)] px-4 py-2.5 text-sm text-white focus:border-brand-primary focus:outline-none"
                />
              </div>
              <button
                disabled={submitting}
                type="submit"
                className="mt-2 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-white font-bold text-sm transition-all shadow-md cursor-pointer"
              >
                Salvar Alterações
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal (Subscriptions) */}
      {deletingSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-[var(--card-bg)] border border-red-500/30 rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-start gap-3 text-red-500 mb-4">
              <AlertTriangle className="h-7 w-7 shrink-0" />
              <div>
                <h3 className="text-base font-bold">Excluir Licença</h3>
                <p className="text-xs text-gray-300 mt-1">
                  Você está prestes a excluir a licença{" "}
                  <strong>{deletingSub.name}</strong>.
                </p>
              </div>
            </div>

            {impactedAssignments.length > 0 ? (
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 mb-4">
                <p className="text-xs font-bold text-red-400 mb-2">
                  Os seguintes {impactedAssignments.length} colaboradores perderão
                  esta licença:
                </p>
                <ul className="list-disc list-inside text-xs text-gray-300 flex flex-col gap-1">
                  {impactedAssignments.map((a) => (
                    <li key={a.id}>{a.employees?.name}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-xs text-gray-400 mb-4">
                Esta licença não possui colaboradores ativos vinculados no momento.
              </p>
            )}

            <div className="flex items-center gap-3 mt-6">
              <button
                type="button"
                onClick={() => setDeletingSub(null)}
                className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white font-semibold text-xs transition-all border border-card-border"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={confirmDeleteSubscription}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
              >
                Sim, Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmações Customizadas */}
      <ConfirmationModal
        isOpen={!!confirmDeleteEmpModal?.isOpen}
        onClose={() => setConfirmDeleteEmpModal(null)}
        onConfirm={executeDeleteEmployee}
        title="Remover Colaborador"
        description={
          <>
            Tem certeza que deseja remover o colaborador{" "}
            <strong className="text-white">
              &quot;{confirmDeleteEmpModal?.empName}&quot;
            </strong>
            ?
          </>
        }
        confirmText="Excluir Colaborador"
        cancelText="Cancelar"
        variant="danger"
        isLoading={submitting}
      />

      <ConfirmationModal
        isOpen={!!confirmRevokeModal?.isOpen}
        onClose={() => setConfirmRevokeModal(null)}
        onConfirm={executeRevokeAssignment}
        title="Revogar Licença"
        description={
          <>
            Deseja revogar a licença de{" "}
            <strong className="text-white">
              &quot;{confirmRevokeModal?.empName}&quot;
            </strong>
            ?
          </>
        }
        confirmText="Revogar Licença"
        cancelText="Cancelar"
        variant="warning"
        isLoading={submitting}
      />

      {/* Modais Universais de Licença */}
      <UniversalLicenseModal
        isOpen={universalModalOpen}
        onClose={() => {
          setUniversalModalOpen(false);
          setUniversalModalEditData(null);
        }}
        onSuccess={() => {
          fetchData();
        }}
        softwareProducts={softwareProducts}
        customFieldsMap={customFieldsMap}
        initialData={universalModalEditData}
        availableEmployees={realEmployees}
      />

      <LicenseDetailModal
        isOpen={detailModalOpen}
        onClose={() => {
          setDetailModalOpen(false);
          setDetailSubscription(null);
        }}
        subscription={detailSubscription}
        softwareProduct={
          softwareProducts.find(
            (p) => p.id === detailSubscription?.software_product_id
          ) || null
        }
        customFields={
          detailSubscription
            ? customFieldsMap[detailSubscription.software_product_id] || []
            : []
        }
        assignments={
          detailSubscription
            ? assignments.filter(
                (a) => a.subscription_id === detailSubscription.id
              )
            : []
        }
        employees={realEmployees}
        onUpdate={fetchData}
        onEdit={(sub) => {
          setUniversalModalEditData(sub);
          setUniversalModalOpen(true);
        }}
      />
    </div>
  );
}
