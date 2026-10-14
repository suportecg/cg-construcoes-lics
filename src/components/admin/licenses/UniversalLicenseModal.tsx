"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  X,
  Shield,
  CreditCard,
  Calendar,
  Eye,
  EyeOff,
  User,
  Users,
  Monitor,
  Building2,
  AlertCircle,
  Save,
  Loader2,
  FileText,
  DollarSign,
  Key,
  Layers,
  Edit2,
  Check,
} from "lucide-react";
import {
  SoftwareProduct,
  SoftwareProductField,
  DurationType,
  RenewalType,
  PRODUCT_COLOR_OPTIONS,
} from "@/types/licensing";
import { saveUniversalLicenseAction, UniversalLicensePayload } from "@/app/manage/licenses/actions";
import { DetailSubscription } from "./LicenseDetailModal";

interface UniversalLicenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  softwareProducts?: SoftwareProduct[];
  products?: SoftwareProduct[];
  customFieldsMap?: Record<string, SoftwareProductField[]>;
  fieldsMap?: Record<string, SoftwareProductField[]>;
  initialData?: DetailSubscription | null;
  preselectedProductId?: string;
  defaultProductId?: string;
  availableEmployees?: { id: string; name: string; email?: string }[];
}

const MAGIC_DATE = "2099-12-31";

export function UniversalLicenseModal({
  isOpen,
  onClose,
  onSuccess,
  softwareProducts,
  products,
  customFieldsMap,
  fieldsMap,
  initialData = null,
  preselectedProductId,
  defaultProductId,
  availableEmployees = [],
}: UniversalLicenseModalProps) {
  const activeProducts = useMemo(
    () => softwareProducts || products || [],
    [softwareProducts, products]
  );
  const activeFieldsMap = customFieldsMap || fieldsMap || {};
  const activePreselectedId = preselectedProductId || defaultProductId;
  const isEditing = Boolean(initialData?.id);

  // Seleção principal de software
  const [selectedProductId, setSelectedProductId] = useState<string>("");

  // Informações Gerais
  const [name, setName] = useState("");
  const [packageType, setPackageType] = useState("");
  const [organizationUnit, setOrganizationUnit] = useState("");
  const [observations, setObservations] = useState("");

  // Credenciais
  const [accountEmail, setAccountEmail] = useState("");
  const [accountPassword, setAccountPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Licenciamento & Duração
  const [durationType, setDurationType] = useState<DurationType>("SUBSCRIPTION");
  const [expirationDate, setExpirationDate] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [serialLabel, setSerialLabel] = useState<string>("Número de Série / Serial");
  const [isEditingSerialLabel, setIsEditingSerialLabel] = useState<boolean>(false);
  const [tempSerialLabel, setTempSerialLabel] = useState<string>("");

  useEffect(() => {
    if (selectedProductId) {
      const timer = setTimeout(() => {
        try {
          const saved = localStorage.getItem(`licencecontrol_serial_label_${selectedProductId}`);
          if (saved) setSerialLabel(saved);
          else setSerialLabel("Número de Série / Serial");
        } catch (e) {
          console.error(e);
        }
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [selectedProductId]);

  const handleSaveSerialLabel = () => {
    const trimmed = tempSerialLabel.trim() || "Número de Série / Serial";
    setSerialLabel(trimmed);
    if (selectedProductId) {
      try {
        localStorage.setItem(`licencecontrol_serial_label_${selectedProductId}`, trimmed);
      } catch (e) {
        console.error(e);
      }
    }
    setIsEditingSerialLabel(false);
  };

  // Renovação & Financeiro
  const [renewalType, setRenewalType] = useState<RenewalType>("MANUAL");
  const [billingCycle, setBillingCycle] = useState("ANNUAL");
  const [billingAmount, setBillingAmount] = useState<string>("");
  const [billingCurrency, setBillingCurrency] = useState("BRL");
  const [cardLast4, setCardLast4] = useState("");
  const [cardExpMonth, setCardExpMonth] = useState("");
  const [cardExpYear, setCardExpYear] = useState("");

  // Atribuição & Vagas
  const [slotsTotal, setSlotsTotal] = useState<number>(6);
  const [initialEmployeeId, setInitialEmployeeId] = useState<string>("");

  // Metadados dinâmicos (campos personalizados)
  const [metadata, setMetadata] = useState<Record<string, unknown>>({});

  // Feedback e status de submissão
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Produto atualmente selecionado no catálogo
  const currentProduct = activeProducts.find((p) => p.id === selectedProductId);
  const customFields = selectedProductId ? (activeFieldsMap[selectedProductId] || []) : [];

  // Obter cores temáticas da UI
  const colorKey = currentProduct?.color_key || "blue";
  const colorOption =
    PRODUCT_COLOR_OPTIONS.find((c) => c.key === colorKey) || PRODUCT_COLOR_OPTIONS[0];

  // Sincronizar dados quando abre o modal ou alterna modo de edição
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!isOpen) {
        setErrorMsg("");
        setSuccessMsg("");
        return;
      }

      if (isEditing && initialData) {
        setSelectedProductId(initialData.software_product_id || "");
        setName(initialData.name || "");
        setPackageType(initialData.package_type || "");
        setOrganizationUnit(initialData.organization_unit || "");
        setObservations(initialData.observations || "");

        setAccountEmail(initialData.account_email || "");
        setAccountPassword(initialData.account_password || "");
        setShowPassword(false);

        setDurationType((initialData.duration_type as DurationType) || "SUBSCRIPTION");
        const isAuto2099 =
          initialData.expiration_date && initialData.expiration_date.startsWith("2099");
        if (isAuto2099) {
          setRenewalType("AUTOMATIC_CARD");
          setExpirationDate("");
        } else {
          setRenewalType((initialData.renewal_type as RenewalType) || "MANUAL");
          setExpirationDate(initialData.expiration_date || "");
        }
        setSerialNumber(initialData.serial_number || "");

        setBillingCycle(String(initialData.billing_cycle || "ANNUAL"));
        setBillingAmount(
          initialData.billing_amount !== null && initialData.billing_amount !== undefined
            ? String(initialData.billing_amount)
            : ""
        );
        setBillingCurrency(String(initialData.billing_currency || "BRL"));
        setCardLast4(String(initialData.card_last4 || ""));
        setCardExpMonth(initialData.card_exp_month ? String(initialData.card_exp_month) : "");
        setCardExpYear(initialData.card_exp_year ? String(initialData.card_exp_year) : "");

        setSlotsTotal(Number(initialData.slots_total) || 6);
        setInitialEmployeeId("");
        setMetadata((initialData.metadata as Record<string, unknown>) || {});
      } else {
        const defaultProd = activePreselectedId
          ? activeProducts.find((p) => p.id === activePreselectedId)
          : activeProducts.find((p) => p.slug === "microsoft-365") || activeProducts[0];

        setSelectedProductId(defaultProd?.id || "");
        setName("");
        setPackageType("");
        setOrganizationUnit("");
        setObservations("");
        setAccountEmail("");
        setAccountPassword("");
        setShowPassword(false);

        setDurationType(defaultProd?.default_duration_type || "SUBSCRIPTION");
        setRenewalType("MANUAL");
        setExpirationDate("");
        setSerialNumber("");

        setBillingCycle("ANNUAL");
        setBillingAmount("");
        setBillingCurrency("BRL");
        setCardLast4("");
        setCardExpMonth("");
        setCardExpYear("");

        setSlotsTotal(defaultProd?.assignment_model === "MULTI_SLOT" ? 6 : 1);
        setInitialEmployeeId("");
        setMetadata({});
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [isOpen, isEditing, initialData, activeProducts, activePreselectedId]);

  // Se alterar o produto no modo criação, atualiza duração e slots padrão
  const handleProductChange = (newProdId: string) => {
    setSelectedProductId(newProdId);
    if (!isEditing) {
      const prod = activeProducts.find((p) => p.id === newProdId);
      if (prod) {
        setDurationType(prod.default_duration_type || "SUBSCRIPTION");
        setSlotsTotal(prod.assignment_model === "MULTI_SLOT" ? 6 : 1);
      }
    }
  };

  if (!isOpen) return null;

  const handleCustomFieldChange = (key: string, val: unknown) => {
    setMetadata((prev) => ({
      ...prev,
      [key]: val,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!selectedProductId) {
      setErrorMsg("Selecione um software do catálogo.");
      return;
    }

    if (!name.trim()) {
      setErrorMsg("O nome/identificação da licença é obrigatório.");
      return;
    }

    // Checagem de obrigatoriedades em campos personalizados
    for (const cf of customFields) {
      if (cf.is_required) {
        const val = metadata[cf.field_key];
        if (val === undefined || val === null || String(val).trim() === "") {
          setErrorMsg(`O campo personalizado obrigatório "${cf.label}" precisa ser preenchido.`);
          return;
        }
      }
    }

    setSubmitting(true);

    const payload: UniversalLicensePayload = {
      id: isEditing ? initialData?.id : undefined,
      name: name.trim(),
      software_product_id: selectedProductId,
      account_email: accountEmail.trim() || undefined,
      account_password: accountPassword.trim() || undefined,
      slots_total: currentProduct?.assignment_model === "MULTI_SLOT" ? Number(slotsTotal) : 1,
      duration_type: durationType,
      renewal_type: renewalType,
      expiration_date:
        durationType === "SUBSCRIPTION"
          ? renewalType === "AUTOMATIC_CARD"
            ? MAGIC_DATE
            : expirationDate || null
          : null,
      serial_number: serialNumber.trim() || undefined,
      package_type: packageType.trim() || undefined,
      organization_unit: organizationUnit.trim() || undefined,
      observations: observations.trim() || undefined,
      billing_cycle: billingCycle,
      billing_amount: billingAmount ? Number(billingAmount) : null,
      billing_currency: billingCurrency,
      card_last4: cardLast4.trim() || undefined,
      card_exp_month: cardExpMonth ? Number(cardExpMonth) : null,
      card_exp_year: cardExpYear ? Number(cardExpYear) : null,
      metadata: metadata,
      initial_employee_id: initialEmployeeId || undefined,
    };

    const res = await saveUniversalLicenseAction(payload);
    setSubmitting(false);

    if (!res.success) {
      setErrorMsg(res.error || "Ocorreu um erro ao salvar a licença.");
    } else {
      setSuccessMsg(res.message || "Licença salva com sucesso!");
      setTimeout(() => {
        onSuccess?.();
        onClose();
      }, 700);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-[#090d16] border border-card-border rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-card-border bg-[#101726]">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-xl ${colorOption.bg} ${colorOption.text} border ${colorOption.border}`}>
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-white">
                {isEditing ? "Editar Licença Universal" : "Nova Licença Universal"}
              </h2>
              <p className="text-xs text-gray-400">
                Configure os detalhes da conta, atribuição, finanças e campos personalizados.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Notificações no Topo */}
        {errorMsg && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm font-bold flex items-center gap-2">
            <span>{successMsg}</span>
          </div>
        )}

        {/* Corpo rolável */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar">
          
          {/* SEÇÃO 1: Informações Gerais e Software */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-white/10">
              <Layers className="h-4 w-4 text-brand-primary" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                1. Informações Gerais
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Software do Catálogo <span className="text-red-400">*</span>
                </label>
                <select
                  required
                  value={selectedProductId}
                  onChange={(e) => handleProductChange(e.target.value)}
                  className="w-full bg-[#161e2f] border border-card-border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-brand-primary transition-colors"
                >
                  <option value="">Selecione um software...</option>
                  {activeProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.assignment_model === "MULTI_SLOT" ? "Múltiplas Vagas" : p.assignment_model === "INDIVIDUAL" ? "Individual" : p.assignment_model === "DEVICE_SERIAL" ? "Dispositivo/Serial" : "Corporativa"})
                    </option>
                  ))}
                </select>
                {currentProduct && (
                  <p className="mt-1 text-[11px] text-gray-400 flex items-center gap-1.5">
                    Modelo de Atribuição:{" "}
                    <span className="font-bold text-white uppercase">
                      {currentProduct.assignment_model}
                    </span>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Nome ou Identificação da Licença <span className="text-red-400">*</span>
                </label>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Assinatura Equipe de Vendas, Adobe Master..."
                  className="w-full bg-[#161e2f] border border-card-border rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-brand-primary transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Plano / Tipo de Pacote
                </label>
                <input
                  type="text"
                  value={packageType}
                  onChange={(e) => setPackageType(e.target.value)}
                  placeholder="Ex: Family, All Apps, Pro, Enterprise"
                  className="w-full bg-[#161e2f] border border-card-border rounded-xl px-4 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-brand-primary transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Unidade / Empresa / Obra
                </label>
                <input
                  type="text"
                  value={organizationUnit}
                  onChange={(e) => setOrganizationUnit(e.target.value)}
                  placeholder="Ex: Matriz, Obra Sul, Departamento de TI"
                  className="w-full bg-[#161e2f] border border-card-border rounded-xl px-4 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-brand-primary transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                Observações Adicionais
              </label>
              <textarea
                rows={2}
                value={observations}
                onChange={(e) => setObservations(e.target.value)}
                placeholder="Detalhes ou anotações internas da licença..."
                className="w-full bg-[#161e2f] border border-card-border rounded-xl px-4 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-brand-primary transition-colors resize-none"
              />
            </div>
          </div>

          {/* SEÇÃO 2: Credenciais da Conta */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-white/10">
              <Key className="h-4 w-4 text-brand-secondary" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                2. Credenciais de Acesso
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  E-mail / Login da Conta
                </label>
                <input
                  type="text"
                  value={accountEmail}
                  onChange={(e) => setAccountEmail(e.target.value)}
                  placeholder="admin@empresa.com"
                  className="w-full bg-[#161e2f] border border-card-border rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-brand-primary transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Senha da Conta
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={accountPassword}
                    onChange={(e) => setAccountPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full bg-[#161e2f] border border-card-border rounded-xl pl-4 pr-10 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-brand-primary transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-white"
                    title={showPassword ? "Ocultar senha" : "Exibir senha"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* SEÇÃO 3: Licenciamento & Duração */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-white/10">
              <Calendar className="h-4 w-4 text-purple-400" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                3. Duração & Licenciamento
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Tipo de Duração
                </label>
                <select
                  value={durationType}
                  onChange={(e) => setDurationType(e.target.value as DurationType)}
                  className="w-full bg-[#161e2f] border border-card-border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-brand-primary transition-colors"
                >
                  <option value="SUBSCRIPTION">Assinatura / Temporária</option>
                  <option value="PERPETUAL">Licença Vitalícia (Perpetual)</option>
                  <option value="NO_EXPIRATION">Sem Vencimento</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Data de Vencimento
                </label>
                {durationType === "PERPETUAL" || durationType === "NO_EXPIRATION" ? (
                  <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-400 text-xs font-bold">
                    <Shield className="h-4 w-4" />
                    <span>
                      {durationType === "PERPETUAL" ? "Vitalícia (Sem Expiração)" : "Sem Vencimento"}
                    </span>
                  </div>
                ) : renewalType === "AUTOMATIC_CARD" ? (
                  <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-400 text-xs font-bold">
                    <CreditCard className="h-4 w-4" />
                    <span>Cartão Automático (2099-12-31)</span>
                  </div>
                ) : (
                  <input
                    type="date"
                    value={expirationDate}
                    onChange={(e) => setExpirationDate(e.target.value)}
                    className="w-full bg-[#161e2f] border border-card-border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-brand-primary transition-colors"
                  />
                )}
              </div>

              <div>
                <div className="flex items-center gap-1.5 mb-1.5 group/serial">
                  {isEditingSerialLabel ? (
                    <div className="flex items-center gap-1 bg-black/60 border border-brand-primary rounded-lg px-2 py-0.5">
                      <input
                        type="text"
                        value={tempSerialLabel}
                        onChange={(e) => setTempSerialLabel(e.target.value)}
                        autoFocus
                        className="bg-transparent text-xs font-bold text-white outline-none w-40"
                        onKeyDown={(e) => {
                          if (e.key === "Escape") setIsEditingSerialLabel(false);
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleSaveSerialLabel();
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={handleSaveSerialLabel}
                        className="text-emerald-400 hover:text-emerald-300 p-0.5"
                        title="Salvar nome"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <label className="block text-xs font-semibold text-gray-300">
                        {serialLabel}
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setTempSerialLabel(serialLabel);
                          setIsEditingSerialLabel(true);
                        }}
                        className="opacity-0 group-hover/serial:opacity-100 transition-opacity p-0.5 hover:bg-white/10 rounded text-gray-400 hover:text-white"
                        title="Renomear título deste campo (ex: Código BKP)"
                      >
                        <Edit2 className="h-3 w-3" />
                      </button>
                    </>
                  )}
                </div>
                <input
                  type="text"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  placeholder="XXXX-XXXX-XXXX-XXXX"
                  className="w-full bg-[#161e2f] border border-card-border rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-500 font-mono focus:outline-none focus:border-brand-primary transition-colors"
                />
              </div>
            </div>
          </div>

          {/* SEÇÃO 4: Renovação & Financeiro */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-white/10">
              <DollarSign className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                4. Renovação & Financeiro
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Forma de Renovação
                </label>
                <select
                  value={renewalType}
                  onChange={(e) => setRenewalType(e.target.value as RenewalType)}
                  className="w-full bg-[#161e2f] border border-card-border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-brand-primary transition-colors"
                >
                  <option value="MANUAL">Manual (Aviso prévio)</option>
                  <option value="AUTOMATIC_CARD">Cartão de Crédito Automático</option>
                  <option value="NOT_APPLICABLE">Não Aplicável / Isento</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Ciclo de Cobrança
                </label>
                <select
                  value={billingCycle}
                  onChange={(e) => setBillingCycle(e.target.value)}
                  className="w-full bg-[#161e2f] border border-card-border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-brand-primary transition-colors"
                >
                  <option value="ANNUAL">Anual</option>
                  <option value="MONTHLY">Mensal</option>
                  <option value="ONE_TIME">Pagamento Único / Vitalício</option>
                  <option value="OTHER">Outro (Trimestral/Semestral)</option>
                  <option value="NOT_APPLICABLE">Não Aplicável</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Valor da Cobrança ({billingCurrency})
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={billingAmount}
                  onChange={(e) => setBillingAmount(e.target.value)}
                  placeholder="Ex: 449.00"
                  className="w-full bg-[#161e2f] border border-card-border rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-brand-primary transition-colors"
                />
              </div>
            </div>

            {renewalType === "AUTOMATIC_CARD" && (
              <div className="p-4 rounded-xl bg-purple-500/10 border border-purple-500/20 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-purple-300 mb-1">
                    Últimos 4 Dígitos do Cartão
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={cardLast4}
                    onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, ""))}
                    placeholder="1234"
                    className="w-full bg-black/40 border border-purple-500/30 rounded-lg px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-purple-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-purple-300 mb-1">
                    Mês de Validade
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={cardExpMonth}
                    onChange={(e) => setCardExpMonth(e.target.value)}
                    placeholder="08"
                    className="w-full bg-black/40 border border-purple-500/30 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-purple-300 mb-1">
                    Ano de Validade
                  </label>
                  <input
                    type="number"
                    min="2024"
                    max="2040"
                    value={cardExpYear}
                    onChange={(e) => setCardExpYear(e.target.value)}
                    placeholder="2028"
                    className="w-full bg-black/40 border border-purple-500/30 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400"
                  />
                </div>
              </div>
            )}
          </div>

          {/* SEÇÃO 5: Atribuição & Vagas */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-white/10">
              <Users className="h-4 w-4 text-blue-400" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                5. Modelo de Atribuição & Vagas
              </h3>
            </div>

            {currentProduct?.assignment_model === "MULTI_SLOT" ? (
              <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="h-5 w-5 text-blue-400" />
                    <div>
                      <p className="text-sm font-bold text-white">Modelo Múltiplas Vagas (Family / Pool)</p>
                      <p className="text-xs text-gray-300">
                        Esta licença compartilha um pacote de slots que podem ser atribuídos a diferentes colaboradores.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="max-w-xs">
                  <label className="block text-xs font-semibold text-gray-300 mb-1">
                    Total de Slots da Licença
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={slotsTotal}
                    onChange={(e) => setSlotsTotal(Math.max(1, Number(e.target.value)))}
                    className="w-full bg-black/40 border border-blue-500/30 rounded-xl px-4 py-2 text-sm text-white font-bold focus:outline-none focus:border-blue-400"
                  />
                </div>
              </div>
            ) : currentProduct?.assignment_model === "INDIVIDUAL" ? (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 space-y-3">
                <div className="flex items-center gap-2">
                  <User className="h-5 w-5 text-emerald-400" />
                  <div>
                    <p className="text-sm font-bold text-white">Modelo Individual (1:1)</p>
                    <p className="text-xs text-gray-300">
                      Esta licença é nominal e só pode ser atribuída a um único colaborador por vez.
                    </p>
                  </div>
                </div>
              </div>
            ) : currentProduct?.assignment_model === "DEVICE_SERIAL" ? (
              <div className="p-4 rounded-xl bg-orange-500/10 border border-orange-500/20">
                <div className="flex items-center gap-2">
                  <Monitor className="h-5 w-5 text-orange-400" />
                  <div>
                    <p className="text-sm font-bold text-white">Modelo Dispositivo / Serial</p>
                    <p className="text-xs text-gray-300">
                      A licença está vinculada a um equipamento ou patrimônio via Número de Série.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-500/10 border border-slate-500/20">
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-slate-400" />
                  <div>
                    <p className="text-sm font-bold text-white">Modelo Corporativo / Site</p>
                    <p className="text-xs text-gray-300">
                      Licença corporativa global sem obrigatoriedade de controle nominal por vaga.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {!isEditing &&
              (currentProduct?.assignment_model === "MULTI_SLOT" ||
                currentProduct?.assignment_model === "INDIVIDUAL") &&
              availableEmployees.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                    Atribuir Imediatamente a um Colaborador (Opcional)
                  </label>
                  <select
                    value={initialEmployeeId}
                    onChange={(e) => setInitialEmployeeId(e.target.value)}
                    className="w-full bg-[#161e2f] border border-card-border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-brand-primary transition-colors"
                  >
                    <option value="">Deixar vaga livre para atribuir depois...</option>
                    {availableEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.email || "Sem e-mail"})
                      </option>
                    ))}
                  </select>
                </div>
              )}
          </div>

          {/* SEÇÃO 6: Campos Específicos do Software (Campos Personalizados) */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-white/10">
              <FileText className="h-4 w-4 text-brand-primary" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                6. Campos Específicos ({currentProduct?.name || "Software"})
              </h3>
            </div>

            {customFields.length === 0 ? (
              <div className="p-4 rounded-xl bg-white/5 border border-white/10 text-center">
                <p className="text-xs text-gray-400">
                  Este software não possui campos personalizados cadastrados.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {customFields.map((field) => {
                  const val = (metadata[field.field_key] as string | number) ?? "";
                  return (
                    <div key={field.id} className="flex flex-col">
                      <label className="block text-xs font-semibold text-gray-300 mb-1">
                        {field.label}{" "}
                        {field.is_required && <span className="text-red-400">*</span>}
                      </label>
                      {field.description && (
                        <p className="text-[10px] text-gray-500 mb-1">{field.description}</p>
                      )}

                      {field.field_type === "BOOLEAN" ? (
                        <div className="flex items-center gap-2 mt-1">
                          <input
                            type="checkbox"
                            checked={Boolean(val)}
                            onChange={(e) =>
                              handleCustomFieldChange(field.field_key, e.target.checked)
                            }
                            className="h-4 w-4 rounded border-card-border bg-[#161e2f] text-brand-primary focus:ring-brand-primary"
                          />
                          <span className="text-xs text-white">
                            {val ? "Sim / Ativado" : "Não / Desativado"}
                          </span>
                        </div>
                      ) : field.field_type === "NUMBER" ? (
                        <input
                          type="number"
                          value={val}
                          onChange={(e) =>
                            handleCustomFieldChange(field.field_key, e.target.value)
                          }
                          className="w-full bg-[#161e2f] border border-card-border rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-primary"
                        />
                      ) : field.field_type === "DATE" ? (
                        <input
                          type="date"
                          value={val}
                          onChange={(e) =>
                            handleCustomFieldChange(field.field_key, e.target.value)
                          }
                          className="w-full bg-[#161e2f] border border-card-border rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-primary"
                        />
                      ) : (
                        <input
                          type={field.field_type === "EMAIL" ? "email" : "text"}
                          value={val}
                          onChange={(e) =>
                            handleCustomFieldChange(field.field_key, e.target.value)
                          }
                          placeholder={field.label}
                          className="w-full bg-[#161e2f] border border-card-border rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-primary"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Botões do rodapé */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-card-border">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white font-semibold text-sm transition-colors border border-card-border"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || !selectedProductId}
              className="px-6 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primary-hover disabled:opacity-50 text-white font-bold text-sm transition-all shadow-lg shadow-brand-primary/20 flex items-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Salvando...</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  <span>{isEditing ? "Salvar Alterações" : "Cadastrar Licença"}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
