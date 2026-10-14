"use client";

import React, { useState, useMemo } from "react";
import { useRouter, usePathname } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { CustomSelect } from "@/components/ui/CustomSelect";
import {
  CreditCard,
  Clock,
  User,
  UserMinus,
  UserPlus,
  Search,
  X,
  Save,
  Eye,
  EyeOff,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Trash2,
  UserCheck,
  Link as LinkIcon,
  ArrowRightLeft,
  UserX,
  KeyRound,
  Infinity as InfinityIcon,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { ConfirmationModal } from "@/components/ui/ConfirmationModal";
import { ExportReportMenu } from "@/components/export/ExportReportMenu";

const getExpirationStatus = (
  expDate: Date | null | undefined,
  renewalType?: string,
  durationType?: string
) => {
  if (durationType === "PERPETUAL" || durationType === "NO_EXPIRATION") {
    return {
      color: "text-indigo-400",
      bg: "bg-indigo-500/15",
      border: "border-indigo-500/30",
      label: durationType === "PERPETUAL" ? "Vitalícia" : "Sem Vencimento",
      glow: "border-card-border",
      isAuto: true,
      isPerpetual: true,
    };
  }

  if (
    renewalType === "AUTOMATIC_CARD" ||
    (expDate && !isNaN(expDate.getTime()) && expDate.toISOString().startsWith("2099"))
  ) {
    return {
      color: "text-purple-400",
      bg: "bg-purple-500/15",
      border: "border-purple-500/30",
      label: "Cartão (Auto)",
      glow: "border-card-border",
      isAuto: true,
      isPerpetual: false,
    };
  }

  if (!expDate || isNaN(expDate.getTime())) {
    return {
      color: "text-red-500",
      bg: "bg-red-500/15",
      border: "border-red-500/30",
      label: "Vencida",
      glow: "border-red-500/40",
      isAuto: false,
      isPerpetual: false,
    };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffTime = expDate.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      color: "text-red-500",
      bg: "bg-red-500/15",
      border: "border-red-500/30",
      label: "Vencida",
      glow: "border-red-500/40",
      isAuto: false,
      isPerpetual: false,
    };
  }
  if (diffDays <= 15) {
    return {
      color: "text-orange-500",
      bg: "bg-orange-500/15",
      border: "border-orange-500/30",
      label: `Crítico (${diffDays}d)`,
      glow: "border-orange-500/40",
      isAuto: false,
      isPerpetual: false,
    };
  }
  if (diffDays <= 90) {
    return {
      color: "text-amber-500",
      bg: "bg-amber-500/15",
      border: "border-amber-500/30",
      label: `Vence em ${diffDays}d`,
      glow: "border-amber-500/30",
      isAuto: false,
      isPerpetual: false,
    };
  }
  if (diffDays >= 180) {
    return {
      color: "text-emerald-500",
      bg: "bg-emerald-500/15",
      border: "border-emerald-500/30",
      label: "Em Dia",
      glow: "border-card-border",
      isAuto: false,
      isPerpetual: false,
    };
  }

  return {
    color: "text-blue-400",
    bg: "bg-blue-500/15",
    border: "border-blue-500/30",
    label: "Regular",
    glow: "border-card-border",
    isAuto: false,
    isPerpetual: false,
  };
};

export function FilteredSubscriptionList({
  subs,
  assigns,
  unassignedEmployees = [],
  initialFilter,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  subs: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  assigns: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  unassignedEmployees?: any[];
  initialFilter?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [supabase] = useState(() => createClient());
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<string>(() =>
    initialFilter === "unassigned" ? "sem_licenca" : initialFilter || "all"
  );
  const [prevInitialFilter, setPrevInitialFilter] = useState(initialFilter);
  if (initialFilter !== prevInitialFilter) {
    setPrevInitialFilter(initialFilter);
    setActiveFilter(
      initialFilter === "unassigned" ? "sem_licenca" : initialFilter || "all"
    );
  }

  const [deletingEmpId, setDeletingEmpId] = useState<string | null>(null);
  const [deletedEmpIds, setDeletedEmpIds] = useState<string[]>([]);
  const [assignedEmpIds, setAssignedEmpIds] = useState<string[]>([]);
  const [unassignedSearchQuery, setUnassignedSearchQuery] = useState("");

  // Atualiza o filtro instantaneamente sem recarregar o servidor
  const handleSelectFilter = (newFilter: string) => {
    const normalized = newFilter === "unassigned" ? "sem_licenca" : newFilter;
    setActiveFilter(normalized);
    if (typeof window !== "undefined") {
      const url = normalized === "all" ? pathname : `${pathname}?filter=${normalized}`;
      window.history.replaceState(null, "", url);
    }
  };

  // Modal para atribuir licença a colaborador sem licença ou transferir
  const [assignModal, setAssignModal] = useState<{
    isOpen: boolean;
    empId?: string;
    empName?: string;
    empEmail?: string;
    empDepartment?: string;
    currentAssignId?: string;
    currentSubName?: string;
  }>({ isOpen: false });
  const [selectedAssignSubId, setSelectedAssignSubId] = useState<string>("");
  const [isAssignSubmitting, setIsAssignSubmitting] = useState(false);

  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    empId?: string;
    empName?: string;
  }>({ isOpen: false });
  const [confirmRemoveUserModal, setConfirmRemoveUserModal] = useState(false);
  const [confirmClearSlotModal, setConfirmClearSlotModal] = useState(false);

  const handleDeleteEmployeeClick = (empId: string, empName: string) => {
    setDeleteModal({ isOpen: true, empId, empName });
  };

  const handleDeleteEmployeeConfirm = async () => {
    if (!deleteModal.empId) return;
    const empId = deleteModal.empId;
    setDeletingEmpId(empId);
    try {
      const { error } = await supabase.from("employees").delete().eq("id", empId);
      if (error) {
        alert(`Erro ao excluir: ${error.message}`);
      } else {
        setDeletedEmpIds((prev) => [...prev, empId]);
        setDeleteModal({ isOpen: false });
        router.refresh();
      }
    } catch (err) {
      console.error(err);
      alert("Erro inesperado ao excluir colaborador.");
    } finally {
      setDeletingEmpId(null);
    }
  };

  const allVisibleUnassignedEmployees = useMemo(
    () =>
      unassignedEmployees.filter(
        (emp) =>
          emp.name !== "Sem usuário" &&
          !deletedEmpIds.includes(emp.id) &&
          !assignedEmpIds.includes(emp.id)
      ),
    [unassignedEmployees, deletedEmpIds, assignedEmpIds]
  );

  const visibleUnassignedEmployees = useMemo(() => {
    if (!unassignedSearchQuery) return allVisibleUnassignedEmployees;
    const q = unassignedSearchQuery.toLowerCase();
    return allVisibleUnassignedEmployees.filter(
      (emp) =>
        emp.name?.toLowerCase().includes(q) ||
        emp.email?.toLowerCase().includes(q) ||
        emp.corporate_email?.toLowerCase().includes(q) ||
        emp.department?.toLowerCase().includes(q)
    );
  }, [allVisibleUnassignedEmployees, unassignedSearchQuery]);

  // Todos os colaboradores reais disponíveis para seleção rápida (sem licença + já cadastrados)
  const allRealEmployees = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; email?: string; corporate_email?: string; department?: string; hasLicense: boolean }
    >();

    for (const emp of allVisibleUnassignedEmployees) {
      map.set(emp.id, {
        id: emp.id,
        name: emp.name,
        email: emp.email,
        corporate_email: emp.corporate_email,
        department: emp.department,
        hasLicense: false,
      });
    }

    for (const a of assigns) {
      if (a.employees && a.employees.id && a.employees.name !== "Sem usuário") {
        if (!map.has(a.employees.id)) {
          map.set(a.employees.id, {
            id: a.employees.id,
            name: a.employees.name,
            email: a.employees.email,
            corporate_email: a.employees.corporate_email,
            department: a.employees.department,
            hasLicense: true,
          });
        }
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.hasLicense !== b.hasLicense) return a.hasLicense ? 1 : -1;
      return a.name.localeCompare(b.name);
    });
  }, [allVisibleUnassignedEmployees, assigns]);

  const handleOpenAssignModal = (
    emp: { id: string; name: string; email?: string; corporate_email?: string; department?: string },
    currentAssignId?: string,
    currentSubName?: string
  ) => {
    setAssignModal({
      isOpen: true,
      empId: emp.id,
      empName: emp.name,
      empEmail: emp.email || emp.corporate_email || "Sem e-mail",
      empDepartment: emp.department || "Sem setor",
      currentAssignId,
      currentSubName,
    });
    setSelectedAssignSubId("");
  };

  const handleConfirmAssignModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignModal.empId || !selectedAssignSubId) return;
    setIsAssignSubmitting(true);
    try {
      const targetSubAssigns = assigns.filter((a) => a.subscription_id === selectedAssignSubId);
      const semUsuarioAssign = targetSubAssigns.find((a) => a.employees?.name === "Sem usuário");

      if (assignModal.currentAssignId) {
        if (semUsuarioAssign) {
          await supabase.from("assignments").delete().eq("id", semUsuarioAssign.id);
          if (semUsuarioAssign.employee_id) {
            await supabase.from("employees").delete().eq("id", semUsuarioAssign.employee_id);
          }
        }
        const { error } = await supabase
          .from("assignments")
          .update({ subscription_id: selectedAssignSubId })
          .eq("id", assignModal.currentAssignId);
        if (error) throw error;
      } else {
        if (semUsuarioAssign) {
          // Se a vaga reservada tinha e-mail da conta salvo, preserva no colaborador caso ele não tenha
          if (semUsuarioAssign.employees?.email) {
            await supabase
              .from("employees")
              .update({
                email: semUsuarioAssign.employees.email,
                password: semUsuarioAssign.employees.password || undefined,
              })
              .eq("id", assignModal.empId);
          }
          const { error } = await supabase
            .from("assignments")
            .update({ employee_id: assignModal.empId })
            .eq("id", semUsuarioAssign.id);
          if (error) throw error;

          if (semUsuarioAssign.employee_id) {
            await supabase.from("employees").delete().eq("id", semUsuarioAssign.employee_id);
          }
        } else {
          const { error } = await supabase
            .from("assignments")
            .insert([{ subscription_id: selectedAssignSubId, employee_id: assignModal.empId }]);
          if (error) throw error;
        }
      }
      setAssignedEmpIds((prev) => [...prev, assignModal.empId!]);
      setAssignModal({ isOpen: false });
      setSelectedAssignSubId("");
      router.refresh();
    } catch (err: unknown) {
      console.error(err);
      const msg = err instanceof Error ? err.message : "Erro inesperado";
      alert(`Erro ao atribuir licença: ${msg}`);
    } finally {
      setIsAssignSubmitting(false);
    }
  };

  const subscriptionsWithFreeSlots = useMemo(
    () =>
      subs.filter((s) => {
        const sAssigns = assigns.filter((a) => a.subscription_id === s.id);
        const sSemUsuario = sAssigns.filter((a) => a.employees?.name === "Sem usuário").length;
        const sEmpty = (s.slots_total || 6) - sAssigns.length;
        return sEmpty + sSemUsuario > 0;
      }),
    [subs, assigns]
  );

  const assignSubOptions = useMemo(
    () =>
      subscriptionsWithFreeSlots.map((s) => ({
        value: s.id,
        label: `${s.name} (${s.slots_total === 1 ? "Individual" : `${s.slots_total || 6} vagas`}) ${
          s.account_email && !s.account_email.endsWith("@licencecontrol.local")
            ? `- ${s.account_email}`
            : ""
        }`,
      })),
    [subscriptionsWithFreeSlots]
  );

  const selectedAssignSub = subs.find((s) => s.id === selectedAssignSubId);

  // Quick Assign Modal State (Refatorado para separar "Selecionar Existente" vs "Novo Colaborador" e tornar e-mail opcional)
  const [showPassword, setShowPassword] = useState(false);
  const [showCredentialsSection, setShowCredentialsSection] = useState(false);
  const [slotAssignMode, setSlotAssignMode] = useState<"new_person" | "existing_person">("new_person");
  const [selectedExistingEmpId, setSelectedExistingEmpId] = useState<string>("");

  const [quickAssign, setQuickAssign] = useState<{
    isOpen: boolean;
    type: "new" | "reserved" | "edit" | "view_adm";
    subId?: string;
    empId?: string;
    assignId?: string;
    subName?: string;
    email: string;
    password?: string;
    name: string;
    corporate_email: string;
    department: string;
  }>({
    isOpen: false,
    type: "new",
    email: "",
    password: "",
    name: "",
    corporate_email: "",
    department: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [slotModalError, setSlotModalError] = useState("");

  const handleQuickAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSlotModalError("");
    setIsSubmitting(true);

    try {
      if (quickAssign.type === "view_adm" && quickAssign.subId) {
        const { error } = await supabase
          .from("subscriptions")
          .update({
            account_password: quickAssign.password,
          })
          .eq("id", quickAssign.subId);
        if (error) throw error;
      } else if (
        (quickAssign.type === "new" || quickAssign.type === "reserved") &&
        slotAssignMode === "existing_person"
      ) {
        // MODO A: Vincular um colaborador já existente na vaga livre ou reservada
        if (!selectedExistingEmpId) {
          setSlotModalError("Selecione um colaborador da lista.");
          setIsSubmitting(false);
          return;
        }

        // Atualizar dados de credencial da conta no colaborador escolhido se informados
        const updatePayload: Record<string, unknown> = {};
        if (quickAssign.email.trim()) updatePayload.email = quickAssign.email.trim();
        if (quickAssign.password) updatePayload.password = quickAssign.password;

        if (Object.keys(updatePayload).length > 0) {
          await supabase.from("employees").update(updatePayload).eq("id", selectedExistingEmpId);
        }

        if (quickAssign.type === "reserved" && quickAssign.assignId) {
          const oldPlaceholderEmpId = quickAssign.empId;
          const { error: assignErr } = await supabase
            .from("assignments")
            .update({ employee_id: selectedExistingEmpId })
            .eq("id", quickAssign.assignId);
          if (assignErr) throw assignErr;

          if (oldPlaceholderEmpId && oldPlaceholderEmpId !== selectedExistingEmpId) {
            await supabase.from("employees").delete().eq("id", oldPlaceholderEmpId);
          }
        } else if (quickAssign.subId) {
          const { error: assignErr } = await supabase.from("assignments").insert([
            {
              subscription_id: quickAssign.subId,
              employee_id: selectedExistingEmpId,
            },
          ]);
          if (assignErr) throw assignErr;
        }

        setAssignedEmpIds((prev) => [...prev, selectedExistingEmpId]);
      } else if (quickAssign.type === "reserved" && quickAssign.empId) {
        // MODO B (Vaga Reservada "Sem usuário"): Atualiza o registro com o nome real do colaborador (sem exigir e-mail!)
        const cleanName = quickAssign.name.trim();
        if (!cleanName || cleanName.toLowerCase() === "sem usuário") {
          setSlotModalError("Informe o nome do colaborador para ocupar esta vaga.");
          setIsSubmitting(false);
          return;
        }

        const { error } = await supabase
          .from("employees")
          .update({
            name: cleanName,
            email: quickAssign.email.trim() || null,
            password: quickAssign.password || null,
            corporate_email: quickAssign.corporate_email.trim() || null,
            department: quickAssign.department.trim() || null,
            observations: null,
          })
          .eq("id", quickAssign.empId);
        if (error) throw error;
      } else if (quickAssign.type === "edit" && quickAssign.empId) {
        // Edição de colaborador já alocado
        const cleanName = quickAssign.name.trim();
        if (!cleanName) {
          setSlotModalError("O nome do colaborador não pode ficar vazio.");
          setIsSubmitting(false);
          return;
        }

        const { error } = await supabase
          .from("employees")
          .update({
            name: cleanName,
            email: quickAssign.email.trim() || null,
            password: quickAssign.password || null,
            corporate_email: quickAssign.corporate_email.trim() || null,
            department: quickAssign.department.trim() || null,
          })
          .eq("id", quickAssign.empId);
        if (error) throw error;
      } else if (quickAssign.type === "new" && quickAssign.subId) {
        // MODO B (Vaga Livre): Cria novo colaborador exigindo APENAS o nome! E-mail é 100% opcional
        const cleanName = quickAssign.name.trim();
        if (!cleanName) {
          setSlotModalError("Informe o nome do colaborador.");
          setIsSubmitting(false);
          return;
        }

        const { data: emp, error: empError } = await supabase
          .from("employees")
          .insert([
            {
              name: cleanName,
              email: quickAssign.email.trim() || null,
              password: quickAssign.password || null,
              corporate_email: quickAssign.corporate_email.trim() || null,
              department: quickAssign.department.trim() || null,
            },
          ])
          .select()
          .single();
        if (empError) throw empError;

        if (emp) {
          const { error: assignError } = await supabase.from("assignments").insert([
            {
              subscription_id: quickAssign.subId,
              employee_id: emp.id,
            },
          ]);
          if (assignError) throw assignError;
        }
      }

      setQuickAssign({ ...quickAssign, isOpen: false });
      setShowPassword(false);
      setSlotModalError("");
      router.refresh();
    } catch (err: unknown) {
      console.error(err);
      const msg = err instanceof Error ? err.message : "Erro ao salvar informações.";
      setSlotModalError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemoveUserFromSlot = () => {
    if (!quickAssign.assignId || !quickAssign.empId) return;
    setConfirmRemoveUserModal(true);
  };

  const executeRemoveUserFromSlot = async () => {
    if (!quickAssign.assignId || !quickAssign.empId) return;

    setIsSubmitting(true);
    try {
      const fallbackEmail = quickAssign.corporate_email || quickAssign.email || null;
      await supabase
        .from("employees")
        .update({
          email: fallbackEmail,
        })
        .eq("id", quickAssign.empId);

      // Cria registro "Sem usuário" para manter o e-mail da conta alocado na vaga como credencial pronta
      const { data: semUsuarioEmp, error: empError } = await supabase
        .from("employees")
        .insert([
          {
            name: "Sem usuário",
            email: quickAssign.email || null,
            password: quickAssign.password || null,
            department: "",
            corporate_email: null,
            observations: "Vaga reservada / credencial pronta",
          },
        ])
        .select()
        .single();

      if (empError) throw empError;

      if (semUsuarioEmp) {
        const { error: assignError } = await supabase
          .from("assignments")
          .update({
            employee_id: semUsuarioEmp.id,
          })
          .eq("id", quickAssign.assignId);
        if (assignError) throw assignError;
      }

      setConfirmRemoveUserModal(false);
      setQuickAssign({ ...quickAssign, isOpen: false });
      router.refresh();
    } catch (err: unknown) {
      console.error(err);
      const msg = err instanceof Error ? err.message : "Erro inesperado";
      alert(`Erro ao retirar usuário do slot: ${msg}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClearSlot = () => {
    if (!quickAssign.assignId) return;
    setConfirmClearSlotModal(true);
  };

  const executeClearSlot = async () => {
    if (!quickAssign.assignId) return;

    setIsSubmitting(true);
    try {
      const isPlaceholder = quickAssign.type === "reserved" && quickAssign.empId;
      const { error } = await supabase.from("assignments").delete().eq("id", quickAssign.assignId);
      if (error) throw error;

      // Se era um registro fictício "Sem usuário", apaga-o também para não deixar lixo no banco
      if (isPlaceholder && quickAssign.empId) {
        await supabase.from("employees").delete().eq("id", quickAssign.empId);
      }

      setConfirmClearSlotModal(false);
      setQuickAssign({ ...quickAssign, isOpen: false });
      router.refresh();
    } catch (err: unknown) {
      console.error(err);
      const msg = err instanceof Error ? err.message : "Erro inesperado";
      alert(`Erro ao limpar slot: ${msg}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Contadores memoizados para os filtros
  const { countVencidas, countVencimento, countLivres, countEmDia, countAuto } = useMemo(() => {
    const nowTime = new Date().getTime();
    let vencidas = 0;
    let vencimento = 0;
    let livres = 0;
    let emDia = 0;
    let auto = 0;

    for (const sub of subs) {
      const isPerp =
        sub.duration_type === "PERPETUAL" || sub.duration_type === "NO_EXPIRATION";
      const isAutoCard =
        sub.renewal_type === "AUTOMATIC_CARD" || sub.expiration_date?.startsWith("2099");

      if (isAutoCard && !isPerp) auto++;

      if (isPerp || isAutoCard) {
        emDia++;
      } else if (sub.expiration_date) {
        const diffDays = Math.ceil(
          (new Date(sub.expiration_date).getTime() - nowTime) / (1000 * 60 * 60 * 24)
        );
        if (diffDays < 0) vencidas++;
        else if (diffDays <= 90) vencimento++;
        else emDia++;
      }

      const subAssigns = assigns.filter((a) => a.subscription_id === sub.id);
      const subSemUsuario = subAssigns.filter((a) => a.employees?.name === "Sem usuário").length;
      const maxCap =
        sub.software_product && sub.software_product.assignment_model !== "MULTI_SLOT"
          ? 1
          : sub.slots_total || 6;
      const subEmpty = maxCap - subAssigns.length;
      if (subEmpty + subSemUsuario > 0) livres++;
    }

    return {
      countVencidas: vencidas,
      countVencimento: vencimento,
      countLivres: livres,
      countEmDia: emDia,
      countAuto: auto,
    };
  }, [subs, assigns]);

  const filteredSubs = useMemo(() => {
    const nowTime = new Date().getTime();

    const list = subs.filter((sub) => {
      const isPerp =
        sub.duration_type === "PERPETUAL" || sub.duration_type === "NO_EXPIRATION";
      const isAutoCard =
        sub.renewal_type === "AUTOMATIC_CARD" || sub.expiration_date?.startsWith("2099");

      if (activeFilter === "vencimento") {
        if (isPerp || isAutoCard || !sub.expiration_date) return false;
        const diffDays = Math.ceil(
          (new Date(sub.expiration_date).getTime() - nowTime) / (1000 * 60 * 60 * 24)
        );
        if (diffDays < 0 || diffDays > 90) return false;
      } else if (activeFilter === "vencidas") {
        if (isPerp || isAutoCard || !sub.expiration_date) return false;
        const diffDays = Math.ceil(
          (new Date(sub.expiration_date).getTime() - nowTime) / (1000 * 60 * 60 * 24)
        );
        if (diffDays >= 0) return false;
      } else if (activeFilter === "sem_licenca" || activeFilter === "livres") {
        const subAssigns = assigns.filter((a) => a.subscription_id === sub.id);
        const subSemUsuario = subAssigns.filter((a) => a.employees?.name === "Sem usuário").length;
        const maxCap =
          sub.software_product && sub.software_product.assignment_model !== "MULTI_SLOT"
            ? 1
            : sub.slots_total || 6;
        const subEmpty = maxCap - subAssigns.length;
        if (subEmpty + subSemUsuario <= 0) return false;
      } else if (activeFilter === "em_dia") {
        if (isPerp || isAutoCard) {
          // ok
        } else {
          if (!sub.expiration_date) return false;
          const diffDays = Math.ceil(
            (new Date(sub.expiration_date).getTime() - nowTime) / (1000 * 60 * 60 * 24)
          );
          if (diffDays <= 90) return false;
        }
      } else if (activeFilter === "auto") {
        if (!isAutoCard) return false;
      } else if (activeFilter === "ativas") {
        if (!isPerp && !isAutoCard) {
          if (!sub.expiration_date) return false;
          const expDate = new Date(sub.expiration_date);
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          if (expDate < today) return false;
        }
      } else if (activeFilter === "em_uso") {
        const subAssigns = assigns.filter(
          (a) => a.subscription_id === sub.id && a.employees?.name !== "Sem usuário"
        );
        if (subAssigns.length === 0) return false;
      }

      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();

      if (sub.name?.toLowerCase().includes(q)) return true;
      if (sub.account_email?.toLowerCase().includes(q)) return true;
      if (sub.organization_unit?.toLowerCase().includes(q)) return true;
      if (sub.software_product?.name?.toLowerCase().includes(q)) return true;

      const subAssigns = assigns.filter((a) => a.subscription_id === sub.id);
      return subAssigns.some(
        (a) =>
          a.employees?.name?.toLowerCase().includes(q) ||
          a.employees?.email?.toLowerCase().includes(q) ||
          a.employees?.department?.toLowerCase().includes(q)
      );
    });

    if (activeFilter === "livres") {
      list.sort((a, b) => {
        const getFree = (item: typeof a) => {
          const itemAssigns = assigns.filter((assign) => assign.subscription_id === item.id);
          const itemSemUsuario = itemAssigns.filter(
            (assign) => assign.employees?.name === "Sem usuário"
          ).length;
          const itemEmpty = (item.slots_total || 6) - itemAssigns.length;
          return itemEmpty + itemSemUsuario;
        };
        return getFree(b) - getFree(a);
      });
    } else if (activeFilter === "vencimento") {
      list.sort((a, b) => {
        const dateA = a.expiration_date ? new Date(a.expiration_date).getTime() : 0;
        const dateB = b.expiration_date ? new Date(b.expiration_date).getTime() : 0;
        return dateA - dateB;
      });
    } else {
      list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    }

    return list;
  }, [subs, assigns, activeFilter, searchQuery]);

  return (
    <div id="subscriptions-list" className="flex flex-col gap-5">
      {/* Barra de Busca, Filtro Rápido e Exportação */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 max-w-xl">
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <Search className="h-4 w-4 text-gray-400" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por conta, software, e-mail, obra ou colaborador..."
              className="w-full bg-[var(--card-bg)] border border-card-border rounded-xl pl-10 pr-9 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-brand-primary transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <ExportReportMenu
            subs={filteredSubs}
            assigns={assigns}
            unassignedEmployees={allVisibleUnassignedEmployees}
            reportTitle="Relatório de Assinaturas, Vagas e Vencimentos"
          />
        </div>

        {/* Pílulas de Filtro Instantâneo */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
          <button
            type="button"
            onClick={() => handleSelectFilter("all")}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all border shrink-0 cursor-pointer ${
              activeFilter === "all"
                ? "bg-brand-primary text-white border-brand-primary shadow-sm"
                : "bg-[var(--card-bg)] text-gray-400 border-card-border hover:text-white"
            }`}
          >
            <span>Todas</span>
            <span className="px-1.5 py-0.2 rounded-md bg-black/20 text-[10px] font-mono">
              {subs.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectFilter("livres")}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all border shrink-0 cursor-pointer ${
              activeFilter === "livres"
                ? "bg-brand-secondary/20 text-brand-secondary border-brand-secondary/40"
                : "bg-[var(--card-bg)] text-gray-400 border-card-border hover:text-white"
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Com Vagas Livres</span>
            <span className="px-1.5 py-0.2 rounded-md bg-white/10 text-[10px] font-mono">
              {countLivres}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectFilter("em_uso")}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all border shrink-0 cursor-pointer ${
              activeFilter === "em_uso"
                ? "bg-cyan-500/20 text-cyan-400 border-cyan-500/40"
                : "bg-[var(--card-bg)] text-gray-400 border-card-border hover:text-white"
            }`}
          >
            <span>Em Uso</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectFilter("vencimento")}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all border shrink-0 cursor-pointer ${
              activeFilter === "vencimento"
                ? "bg-amber-500/20 text-amber-400 border-amber-500/40"
                : "bg-[var(--card-bg)] text-gray-400 border-card-border hover:text-white"
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>A Vencer</span>
            <span className="px-1.5 py-0.2 rounded-md bg-white/10 text-[10px] font-mono">
              {countVencimento}
            </span>
          </button>

          {countVencidas > 0 && (
            <button
              type="button"
              onClick={() => handleSelectFilter("vencidas")}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all border shrink-0 cursor-pointer ${
                activeFilter === "vencidas"
                  ? "bg-red-500/20 text-red-400 border-red-500/40"
                  : "bg-[var(--card-bg)] text-gray-400 border-card-border hover:text-red-400"
              }`}
            >
              <AlertCircle className="h-3.5 w-3.5" />
              <span>Vencidas</span>
              <span className="px-1.5 py-0.2 rounded-md bg-red-500/20 text-red-400 font-bold text-[10px] font-mono">
                {countVencidas}
              </span>
            </button>
          )}

          {allVisibleUnassignedEmployees.length > 0 && (
            <button
              type="button"
              onClick={() => handleSelectFilter("sem_licenca")}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all border shrink-0 cursor-pointer ${
                activeFilter === "sem_licenca"
                  ? "bg-red-500/20 text-red-400 border-red-500/40"
                  : "bg-[var(--card-bg)] text-gray-400 border-card-border hover:text-red-400"
              }`}
            >
              <User className="h-3.5 w-3.5" />
              <span>Sem Licença</span>
              <span className="px-1.5 py-0.2 rounded-md bg-red-500/20 text-red-400 font-bold text-[10px] font-mono">
                {allVisibleUnassignedEmployees.length}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleSelectFilter("em_dia")}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all border shrink-0 cursor-pointer ${
              activeFilter === "em_dia"
                ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/40"
                : "bg-[var(--card-bg)] text-gray-400 border-card-border hover:text-white"
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Em Dia ({countEmDia})</span>
          </button>

          {countAuto > 0 && (
            <button
              type="button"
              onClick={() => handleSelectFilter("auto")}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all border shrink-0 cursor-pointer ${
                activeFilter === "auto"
                  ? "bg-purple-500/20 text-purple-400 border-purple-500/40"
                  : "bg-[var(--card-bg)] text-gray-400 border-card-border hover:text-white"
              }`}
            >
              <CreditCard className="h-3.5 w-3.5" />
              <span>Auto ({countAuto})</span>
            </button>
          )}
        </div>
      </div>

      {/* Painel de Colaboradores Sem Licença */}
      {(activeFilter === "sem_licenca" ||
        (activeFilter === "all" && allVisibleUnassignedEmployees.length > 0)) &&
        allVisibleUnassignedEmployees.length > 0 && (
          <div className="glass-panel rounded-2xl p-5 border border-amber-500/30 bg-amber-500/5 flex flex-col gap-4 animate-in fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="p-2.5 rounded-xl bg-amber-500/15 text-amber-500 border border-amber-500/25">
                  <User className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    Colaboradores Aguardando Licença
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                      {allVisibleUnassignedEmployees.length} pendente(s)
                    </span>
                  </h3>
                  <p className="text-xs text-gray-400">
                    Clique em &quot;Atribuir&quot; ao lado do colaborador para vinculá-lo a uma conta disponível.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Search className="h-3.5 w-3.5 text-gray-400" />
                  </div>
                  <input
                    type="text"
                    value={unassignedSearchQuery}
                    onChange={(e) => setUnassignedSearchQuery(e.target.value)}
                    placeholder="Filtrar colaborador..."
                    className="w-full bg-[var(--card-bg)] border border-card-border rounded-xl pl-9 pr-8 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-brand-primary transition-colors"
                  />
                  {unassignedSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setUnassignedSearchQuery("")}
                      className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-gray-400 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {visibleUnassignedEmployees.length === 0 ? (
              <div className="p-4 rounded-xl bg-black/20 border border-card-border text-center">
                <p className="text-xs text-gray-400">
                  Nenhum colaborador pendente encontrado com &quot;{unassignedSearchQuery}&quot;.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {visibleUnassignedEmployees.map((emp) => (
                  <div
                    key={emp.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-[var(--card-bg)] border border-card-border hover:border-brand-primary/40 transition-all"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="text-sm font-semibold text-white truncate">{emp.name}</p>
                      <p className="text-xs text-gray-400 truncate">
                        {emp.corporate_email || emp.email || "Sem e-mail informado"}
                      </p>
                      {emp.department && (
                        <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-white/5 text-gray-300 border border-card-border">
                          {emp.department}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenAssignModal(emp)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand-primary/15 hover:bg-brand-primary text-brand-primary hover:text-white border border-brand-primary/30 text-xs font-semibold transition-all cursor-pointer"
                        title="Atribuir licença"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        <span>Atribuir</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteEmployeeClick(emp.id, emp.name)}
                        disabled={deletingEmpId === emp.id}
                        className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 transition-colors cursor-pointer"
                        title="Excluir colaborador"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      {/* Grid de Assinaturas e Vagas */}
      {filteredSubs.length === 0 ? (
        <div className="glass-panel rounded-2xl p-12 flex flex-col items-center justify-center text-center">
          <CreditCard className="h-12 w-12 text-gray-500 mb-3 stroke-[1.5]" />
          <h3 className="text-base font-bold text-white">Nenhuma assinatura encontrada</h3>
          <p className="text-xs text-gray-400 mt-1 max-w-md">
            {subs.length === 0
              ? "Para começar a controlar suas licenças, cadastre sua primeira licença na Central de Gestão."
              : "Nenhuma assinatura corresponde aos filtros ou termo pesquisado."}
          </p>
          {activeFilter !== "all" && (
            <button
              type="button"
              onClick={() => handleSelectFilter("all")}
              className="mt-4 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              Mostrar todas as assinaturas
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {filteredSubs.map((sub) => {
            const subAssigns = assigns.filter((a) => a.subscription_id === sub.id);
            const expDate = sub.expiration_date ? new Date(sub.expiration_date) : null;
            const status = getExpirationStatus(expDate, sub.renewal_type, sub.duration_type);

            const isSingleModel =
              sub.software_product && sub.software_product.assignment_model !== "MULTI_SLOT";
            const maxSlots = isSingleModel ? 1 : sub.slots_total || 6;
            const actualSlotsCount = Math.max(maxSlots, subAssigns.length);
            const slots = Array.from({ length: actualSlotsCount }).map(
              (_, i) => subAssigns[i] || null
            );

            const realAssignedCount = subAssigns.filter(
              (a) => a.employees?.name !== "Sem usuário"
            ).length;
            const reservedCount = subAssigns.filter(
              (a) => a.employees?.name === "Sem usuário"
            ).length;
            const displayEmail =
              sub.account_email && !sub.account_email.endsWith("@licencecontrol.local")
                ? sub.account_email
                : null;

            return (
              <div
                key={sub.id}
                className={`glass-panel rounded-2xl p-5 flex flex-col gap-4 border transition-all ${status.glow}`}
              >
                {/* Cabeçalho do Card da Assinatura */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {sub.software_product?.name && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-brand-primary/15 text-brand-primary border border-brand-primary/25">
                          {sub.software_product.name}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${status.bg} ${status.color} px-2 py-0.5 rounded-md border ${status.border}`}
                      >
                        {status.isPerpetual ? (
                          <InfinityIcon className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        {status.label}
                      </span>
                      {sub.package_type && (
                        <span className="text-[10px] font-semibold bg-white/5 text-gray-300 px-2 py-0.5 rounded-md border border-card-border">
                          {sub.package_type}
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-white mt-1.5 truncate">{sub.name}</h3>
                    {displayEmail && (
                      <p className="text-xs text-gray-400 font-mono truncate">{displayEmail}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0 self-start">
                    <div className="text-left sm:text-right">
                      <p className="text-[10px] uppercase font-semibold text-gray-400">
                        Vencimento
                      </p>
                      <p className={`text-xs font-bold mt-0.5 ${status.color}`}>
                        {status.isPerpetual
                          ? "Vitalícia"
                          : status.isAuto
                          ? "Automático"
                          : expDate
                          ? expDate.toLocaleDateString("pt-BR", { timeZone: "UTC" })
                          : "—"}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSlotModalError("");
                        setQuickAssign({
                          isOpen: true,
                          type: "view_adm",
                          subId: sub.id,
                          email: displayEmail || "",
                          password: sub.account_password || "",
                          name: sub.name || "",
                          corporate_email: "",
                          department: "",
                        });
                      }}
                      className="p-2 rounded-xl border border-card-border bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white transition-colors cursor-pointer"
                      title="Ver / Editar Credencial Admin da Assinatura"
                    >
                      <KeyRound className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Barra de Ocupação */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-400 font-medium">
                      Ocupação:{" "}
                      <strong className="text-white">{realAssignedCount}</strong> de{" "}
                      {actualSlotsCount} {actualSlotsCount === 1 ? "vaga" : "vagas"}
                      {reservedCount > 0 && (
                        <span className="text-amber-400 ml-1.5">
                          ({reservedCount} com conta pronta sem usuário)
                        </span>
                      )}
                    </span>
                    <span className="text-xs font-semibold text-emerald-400">
                      {Math.max(0, actualSlotsCount - realAssignedCount)} disponível(is)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-black/30 overflow-hidden">
                    <div
                      className="h-full bg-brand-primary rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round((realAssignedCount / Math.max(1, actualSlotsCount)) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Grid de Slots */}
                <div
                  className={`grid gap-2.5 ${
                    actualSlotsCount === 1
                      ? "grid-cols-1"
                      : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                  }`}
                >
                  {slots.map((assign, idx) => {
                    const isSemUsuario = assign && assign.employees?.name === "Sem usuário";

                    return (
                      <button
                        type="button"
                        key={assign?.id || idx}
                        onClick={() => {
                          setSlotModalError("");
                          setSelectedExistingEmpId("");
                          setShowPassword(false);

                          if (isSemUsuario) {
                            // Vaga reservada ("Sem usuário"): NUNCA preenche name com "Sem usuário"!
                            setSlotAssignMode(
                              allVisibleUnassignedEmployees.length > 0
                                ? "existing_person"
                                : "new_person"
                            );
                            setShowCredentialsSection(Boolean(assign.employees?.email));
                            setQuickAssign({
                              isOpen: true,
                              type: "reserved",
                              subId: sub.id,
                              empId: assign.employees.id,
                              assignId: assign.id,
                              subName: sub.name,
                              email: assign.employees.email || "",
                              password: assign.employees.password || "",
                              name: "", // Campo limpo para digitar o nome real!
                              corporate_email: "",
                              department: assign.employees.department || "",
                            });
                          } else if (assign) {
                            // Colaborador já alocado
                            setSlotAssignMode("new_person");
                            setShowCredentialsSection(Boolean(assign.employees?.email));
                            setQuickAssign({
                              isOpen: true,
                              type: "edit",
                              subId: sub.id,
                              empId: assign.employees.id,
                              assignId: assign.id,
                              subName: sub.name,
                              email: assign.employees.email || "",
                              password: assign.employees.password || "",
                              name: assign.employees.name || "",
                              corporate_email: assign.employees.corporate_email || "",
                              department: assign.employees.department || "",
                            });
                          } else {
                            // Vaga Livre
                            setSlotAssignMode(
                              allVisibleUnassignedEmployees.length > 0
                                ? "existing_person"
                                : "new_person"
                            );
                            setShowCredentialsSection(false);
                            setQuickAssign({
                              isOpen: true,
                              type: "new",
                              subId: sub.id,
                              subName: sub.name,
                              email: "",
                              password: "",
                              name: "",
                              corporate_email: "",
                              department: "",
                            });
                          }
                        }}
                        className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                          isSemUsuario
                            ? "bg-amber-500/5 border-amber-500/30 hover:border-amber-500/60 hover:bg-amber-500/10"
                            : assign
                            ? "bg-[var(--surface-subtle)] border-card-border hover:border-brand-primary/60"
                            : "bg-black/15 border-card-border border-dashed hover:border-brand-primary/50 hover:bg-brand-primary/5"
                        }`}
                      >
                        {isSemUsuario ? (
                          <>
                            <div className="h-8 w-8 shrink-0 rounded-lg bg-amber-500/15 flex items-center justify-center border border-amber-500/30 text-amber-400">
                              <UserPlus className="h-4 w-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                                  Disponível (Conta Pronta)
                                </span>
                              </div>
                              <p
                                className="text-xs font-medium text-gray-300 truncate mt-0.5"
                                title={assign.employees?.email || "Clique para atribuir um colaborador"}
                              >
                                {assign.employees?.email || "Clique para alocar colaborador"}
                              </p>
                            </div>
                          </>
                        ) : assign ? (
                          <>
                            <div className="h-8 w-8 shrink-0 rounded-lg bg-brand-primary/15 flex items-center justify-center border border-brand-primary/30 text-brand-primary font-bold text-xs">
                              {assign.employees?.name?.substring(0, 2).toUpperCase() || (
                                <User className="h-4 w-4" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p
                                className="text-xs font-bold text-white truncate"
                                title={assign.employees?.name}
                              >
                                {assign.employees?.name}
                              </p>
                              <p
                                className="text-[11px] text-gray-400 truncate"
                                title={
                                  assign.employees?.department ||
                                  assign.employees?.corporate_email ||
                                  assign.employees?.email ||
                                  ""
                                }
                              >
                                {assign.employees?.department ||
                                  assign.employees?.corporate_email ||
                                  assign.employees?.email ||
                                  "Colaborador alocado"}
                              </p>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="h-8 w-8 shrink-0 rounded-lg bg-white/5 flex items-center justify-center border border-card-border text-gray-400">
                              <UserPlus className="h-4 w-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-gray-400">Vaga Livre</p>
                              <p className="text-[10px] text-gray-500">
                                Clique para alocar vaga {idx + 1}
                              </p>
                            </div>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Inteligente de Alocação / Edição de Vaga */}
      {quickAssign.isOpen &&
        (() => {
          const activeSub =
            subs.find((s) => s.id === quickAssign.subId) ||
            subs.find((s) => s.name === quickAssign.subName);
          const softwareName = activeSub?.software_product?.name || "Software";
          const isAddingPerson =
            quickAssign.type === "new" || quickAssign.type === "reserved";

          const existingEmployeeOptions = allRealEmployees.map((emp) => ({
            value: emp.id,
            label: `${emp.name}${emp.department ? ` • ${emp.department}` : ""}${
              !emp.hasLicense ? " (Sem licença)" : ""
            }`,
          }));

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200">
              <div className="bg-[var(--card-bg)] border border-card-border rounded-2xl p-6 w-full max-w-lg shadow-2xl relative max-h-[90vh] overflow-y-auto">
                {/* Cabeçalho do Modal */}
                <div className="flex justify-between items-start gap-4 pb-4 border-b border-card-border">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-brand-primary/15 border border-brand-primary/30 text-brand-primary">
                      {quickAssign.type === "view_adm" ? (
                        <KeyRound className="h-5 w-5" />
                      ) : isAddingPerson ? (
                        <UserPlus className="h-5 w-5" />
                      ) : (
                        <User className="h-5 w-5" />
                      )}
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-white">
                        {quickAssign.type === "new"
                          ? "Alocar Colaborador na Vaga Livre"
                          : quickAssign.type === "reserved"
                          ? "Alocar Colaborador na Vaga Reservada"
                          : quickAssign.type === "view_adm"
                          ? "Credenciais da Conta Principal"
                          : "Gerenciar Colaborador da Vaga"}
                      </h3>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {activeSub?.name || quickAssign.subName || softwareName}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickAssign({ ...quickAssign, isOpen: false });
                      setShowPassword(false);
                      setSlotModalError("");
                    }}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {slotModalError && (
                  <div className="mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{slotModalError}</span>
                  </div>
                )}

                <form onSubmit={handleQuickAssignSubmit} className="mt-5 flex flex-col gap-4">
                  {/* Se estiver preenchendo uma vaga Livre ou Reservada, permite escolher Colaborador Existente OU Digitar Novo */}
                  {isAddingPerson && (
                    <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-black/20 border border-card-border">
                      <button
                        type="button"
                        onClick={() => setSlotAssignMode("existing_person")}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          slotAssignMode === "existing_person"
                            ? "bg-brand-primary text-white shadow"
                            : "text-gray-400 hover:text-white"
                        }`}
                      >
                        Selecionar Cadastrado ({allRealEmployees.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSlotAssignMode("new_person")}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          slotAssignMode === "new_person"
                            ? "bg-brand-primary text-white shadow"
                            : "text-gray-400 hover:text-white"
                        }`}
                      >
                        Digitar Novo Nome
                      </button>
                    </div>
                  )}

                  {/* MODO 1: Selecionar colaborador já cadastrado */}
                  {isAddingPerson && slotAssignMode === "existing_person" && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                          Escolha o Colaborador <span className="text-red-400">*</span>
                        </label>
                        {existingEmployeeOptions.length === 0 ? (
                          <div className="p-3 rounded-xl bg-black/20 border border-card-border text-xs text-gray-400">
                            Nenhum colaborador cadastrado disponível. Clique na aba{" "}
                            <strong className="text-white">&quot;Digitar Novo Nome&quot;</strong> acima para
                            cadastrar rapidamente.
                          </div>
                        ) : (
                          <CustomSelect
                            options={existingEmployeeOptions}
                            value={selectedExistingEmpId}
                            onChange={(val) => setSelectedExistingEmpId(val)}
                            placeholder="Selecione um colaborador da lista..."
                          />
                        )}
                      </div>
                    </div>
                  )}

                  {/* MODO 2: Digitar Nome do Colaborador (Novo ou Editando) */}
                  {quickAssign.type !== "view_adm" &&
                    (!isAddingPerson || slotAssignMode === "new_person") && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-semibold text-gray-300 mb-1">
                            Nome do Colaborador <span className="text-red-400">*</span>
                          </label>
                          <input
                            required
                            autoFocus
                            type="text"
                            value={quickAssign.name}
                            onChange={(e) =>
                              setQuickAssign({ ...quickAssign, name: e.target.value })
                            }
                            placeholder="Ex: João Silva ou Sala de Reunião"
                            className="w-full rounded-xl border border-card-border bg-[var(--surface-subtle)] px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-brand-primary focus:outline-none"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-gray-300 mb-1">
                              Setor / Obra{" "}
                              <span className="text-gray-500 font-normal">(Opcional)</span>
                            </label>
                            <input
                              type="text"
                              value={quickAssign.department}
                              onChange={(e) =>
                                setQuickAssign({ ...quickAssign, department: e.target.value })
                              }
                              placeholder="Ex: Engenharia, Obra Sul"
                              className="w-full rounded-xl border border-card-border bg-[var(--surface-subtle)] px-3.5 py-2 text-sm text-white placeholder-gray-500 focus:border-brand-primary focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-gray-300 mb-1">
                              E-mail do Colaborador{" "}
                              <span className="text-gray-500 font-normal">(Opcional)</span>
                            </label>
                            <input
                              type="email"
                              value={quickAssign.corporate_email}
                              onChange={(e) =>
                                setQuickAssign({
                                  ...quickAssign,
                                  corporate_email: e.target.value,
                                })
                              }
                              placeholder="colaborador@empresa.com"
                              className="w-full rounded-xl border border-card-border bg-[var(--surface-subtle)] px-3.5 py-2 text-sm text-white placeholder-gray-500 focus:border-brand-primary focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                  {/* Seção de Credenciais da Conta (Sempre aberta em view_adm, ou recolhível nos slots) */}
                  {quickAssign.type === "view_adm" ? (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-gray-300 mb-1">
                          E-mail / Login da Assinatura ({softwareName})
                        </label>
                        <input
                          type="text"
                          disabled
                          value={quickAssign.email || "Sem e-mail cadastrado"}
                          className="w-full rounded-xl border border-card-border bg-black/20 px-4 py-2.5 text-sm text-gray-400 cursor-not-allowed"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-300 mb-1">
                          Senha da Assinatura
                        </label>
                        <div className="relative">
                          <input
                            type={showPassword ? "text" : "password"}
                            value={quickAssign.password || ""}
                            onChange={(e) =>
                              setQuickAssign({ ...quickAssign, password: e.target.value })
                            }
                            placeholder="Sem senha salva"
                            className="w-full rounded-xl border border-card-border bg-[var(--surface-subtle)] pl-4 pr-10 py-2.5 text-sm text-white focus:border-brand-primary focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                          >
                            {showPassword ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-card-border bg-black/15 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setShowCredentialsSection(!showCredentialsSection)}
                        className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-semibold text-gray-300 hover:text-white transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <KeyRound className="h-3.5 w-3.5 text-brand-primary" />
                          Credencial da Conta desta Vaga (Opcional)
                          {quickAssign.email && (
                            <span className="px-2 py-0.5 rounded bg-brand-primary/15 text-brand-primary font-mono text-[10px]">
                              {quickAssign.email}
                            </span>
                          )}
                        </span>
                        {showCredentialsSection ? (
                          <ChevronUp className="h-4 w-4 text-gray-400" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-gray-400" />
                        )}
                      </button>

                      {showCredentialsSection && (
                        <div className="p-4 pt-2 border-t border-card-border space-y-3">
                          <p className="text-[11px] text-gray-400">
                            Se esta vaga utiliza um login/e-mail específico do {softwareName} (ex:
                            conta convidada do Family), você pode informá-lo abaixo.
                          </p>
                          <div>
                            <label className="block text-xs font-semibold text-gray-300 mb-1">
                              E-mail / Login da Vaga ({softwareName})
                            </label>
                            <input
                              type="text"
                              value={quickAssign.email}
                              onChange={(e) =>
                                setQuickAssign({ ...quickAssign, email: e.target.value })
                              }
                              placeholder="Ex: conta.office@outlook.com (opcional)"
                              className="w-full rounded-xl border border-card-border bg-[var(--surface-subtle)] px-3.5 py-2 text-sm text-white placeholder-gray-500 focus:border-brand-primary focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-gray-300 mb-1">
                              Senha da Conta da Vaga
                            </label>
                            <div className="relative">
                              <input
                                type={showPassword ? "text" : "password"}
                                value={quickAssign.password || ""}
                                onChange={(e) =>
                                  setQuickAssign({ ...quickAssign, password: e.target.value })
                                }
                                placeholder="Opcional"
                                className="w-full rounded-xl border border-card-border bg-[var(--surface-subtle)] pl-3.5 pr-10 py-2 text-sm text-white placeholder-gray-500 focus:border-brand-primary focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                              >
                                {showPassword ? (
                                  <EyeOff className="h-4 w-4" />
                                ) : (
                                  <Eye className="h-4 w-4" />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Botão Principal de Salvar */}
                  <button
                    disabled={isSubmitting}
                    type="submit"
                    className="mt-1 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-white font-bold text-sm transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="h-4 w-4" />
                    <span>
                      {isAddingPerson ? "Confirmar Alocação na Vaga" : "Salvar Alterações"}
                    </span>
                  </button>

                  {/* Ações Secundárias (Quando editando colaborador ou vaga reservada) */}
                  {(quickAssign.type === "edit" || quickAssign.type === "reserved") && (
                    <div className="pt-3 border-t border-card-border flex flex-col gap-2">
                      {quickAssign.type === "edit" && quickAssign.empId && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={handleRemoveUserFromSlot}
                            className="py-2 px-3 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 font-semibold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                            title="Retira a pessoa da vaga mas preserva o e-mail/senha da conta pronto para o próximo"
                          >
                            <UserMinus className="h-3.5 w-3.5" />
                            <span>Desvincular Pessoa (Manter Conta)</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              const empId = quickAssign.empId!;
                              const currentAssignId = quickAssign.assignId;
                              const currentSubName = quickAssign.subName;
                              setQuickAssign({ ...quickAssign, isOpen: false });
                              handleOpenAssignModal(
                                {
                                  id: empId,
                                  name: quickAssign.name,
                                  email: quickAssign.email,
                                  corporate_email: quickAssign.corporate_email,
                                  department: quickAssign.department,
                                },
                                currentAssignId,
                                currentSubName
                              );
                            }}
                            className="py-2 px-3 rounded-xl bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 text-purple-400 font-semibold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <ArrowRightLeft className="h-3.5 w-3.5" />
                            <span>Transferir de Conta</span>
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={handleClearSlot}
                        className="py-2 px-3 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 font-semibold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                        title="Libera a vaga completamente removendo o vínculo desta assinatura"
                      >
                        <UserX className="h-3.5 w-3.5" />
                        <span>Liberar Vaga Completamente</span>
                      </button>
                    </div>
                  )}
                </form>
              </div>
            </div>
          );
        })()}

      {/* Confirmação de Exclusão de Colaborador */}
      <ConfirmationModal
        isOpen={Boolean(deleteModal.isOpen && deleteModal.empId)}
        onClose={() => setDeleteModal({ isOpen: false })}
        onConfirm={handleDeleteEmployeeConfirm}
        title="Excluir Colaborador"
        description={
          <>
            Tem certeza que deseja remover o colaborador{" "}
            <strong className="text-white">&ldquo;{deleteModal.empName}&rdquo;</strong> do sistema?
          </>
        }
        confirmText="Sim, excluir"
        cancelText="Cancelar"
        variant="danger"
        isLoading={deletingEmpId !== null}
      />

      {/* Modal de Atribuir Licença / Transferir Colaborador */}
      {assignModal.isOpen && assignModal.empId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-lg rounded-2xl border border-card-border bg-[var(--card-bg)] p-6 shadow-2xl flex flex-col gap-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-brand-primary/15 text-brand-primary border border-brand-primary/30">
                  {assignModal.currentAssignId ? (
                    <ArrowRightLeft className="h-5 w-5" />
                  ) : (
                    <LinkIcon className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {assignModal.currentAssignId
                      ? "Transferir para Outra Assinatura"
                      : "Atribuir Licença ao Colaborador"}
                  </h3>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {assignModal.currentAssignId
                      ? `Movendo de "${assignModal.currentSubName || "Assinatura atual"}"`
                      : "Alocando colaborador em uma assinatura com vaga disponível"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAssignModal({ isOpen: false })}
                className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-black/20 border border-card-border flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">{assignModal.empName}</p>
                <p className="text-xs text-gray-400 truncate mt-0.5">{assignModal.empEmail}</p>
              </div>
              <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-white/10 text-white shrink-0">
                {assignModal.empDepartment}
              </span>
            </div>

            <form onSubmit={handleConfirmAssignModal} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Selecione a Assinatura de Destino (com vagas livres)
                </label>
                <CustomSelect
                  options={assignSubOptions}
                  value={selectedAssignSubId}
                  onChange={(val) => setSelectedAssignSubId(val)}
                  placeholder="Selecione uma assinatura disponível..."
                />
              </div>

              {selectedAssignSub &&
                (() => {
                  const subStatus = getExpirationStatus(
                    selectedAssignSub.expiration_date
                      ? new Date(selectedAssignSub.expiration_date)
                      : null,
                    selectedAssignSub.renewal_type,
                    selectedAssignSub.duration_type
                  );
                  const subAssigns = assigns.filter(
                    (a) => a.subscription_id === selectedAssignSub.id
                  );
                  const subSemUsuarioCount = subAssigns.filter(
                    (a) => a.employees?.name === "Sem usuário"
                  ).length;
                  const totalSlots = selectedAssignSub.slots_total || 6;
                  const freeSlots = Math.max(
                    0,
                    totalSlots - subAssigns.length + subSemUsuarioCount
                  );

                  return (
                    <div className="p-4 rounded-xl bg-[var(--surface-subtle)] border border-brand-primary/30 grid grid-cols-3 gap-3 text-xs">
                      <div>
                        <span className="text-[10px] text-gray-400 font-semibold uppercase block">
                          Conta
                        </span>
                        <p className="font-bold text-white truncate mt-0.5">
                          {selectedAssignSub.name}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-400 font-semibold uppercase block">
                          Status
                        </span>
                        <p className={`font-bold mt-0.5 ${subStatus.color}`}>{subStatus.label}</p>
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-400 font-semibold uppercase block">
                          Disponibilidade
                        </span>
                        <p className="font-bold text-emerald-400 mt-0.5">
                          {freeSlots} de {totalSlots} livres
                        </p>
                      </div>
                    </div>
                  );
                })()}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAssignModal({ ...assignModal, isOpen: false })}
                  disabled={isAssignSubmitting}
                  className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-card-border text-gray-300 hover:text-white font-semibold text-xs transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isAssignSubmitting || !selectedAssignSubId}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-white font-bold text-xs transition-colors shadow-md disabled:opacity-50 cursor-pointer"
                >
                  {isAssignSubmitting ? (
                    <span>Processando...</span>
                  ) : (
                    <>
                      <UserCheck className="h-4 w-4" />
                      <span>
                        {assignModal.currentAssignId
                          ? "Confirmar Transferência"
                          : "Confirmar Atribuição"}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal para Desvincular Pessoa mantendo Conta */}
      <ConfirmationModal
        isOpen={confirmRemoveUserModal}
        onClose={() => setConfirmRemoveUserModal(false)}
        onConfirm={executeRemoveUserFromSlot}
        title="Desvincular pessoa mantendo a conta"
        description={
          <>
            Deseja retirar <strong className="text-white">&quot;{quickAssign.name}&quot;</strong>{" "}
            desta vaga?
            <br />O e-mail e a senha da conta continuarão salvos na vaga como{" "}
            <strong>&quot;Disponível (Conta Pronta)&quot;</strong> para o próximo colaborador.
          </>
        }
        confirmText="Desvincular Pessoa"
        cancelText="Cancelar"
        variant="warning"
        isLoading={isSubmitting}
      />

      {/* Modal para Liberar Vaga Completamente */}
      <ConfirmationModal
        isOpen={confirmClearSlotModal}
        onClose={() => setConfirmClearSlotModal(false)}
        onConfirm={executeClearSlot}
        title="Liberar vaga completamente"
        description={
          <>
            Deseja limpar esta vaga completamente?
            <br />O vínculo será removido desta assinatura, deixando o slot livre.
          </>
        }
        confirmText="Liberar Vaga"
        cancelText="Cancelar"
        variant="danger"
        isLoading={isSubmitting}
      />
    </div>
  );
}
