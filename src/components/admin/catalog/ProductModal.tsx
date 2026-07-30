"use client";

import React, { useState } from "react";
import {
  X,
  Check,
  AlertCircle,
} from "lucide-react";
import {
  AssignmentModel,
  ASSIGNMENT_MODELS,
  DurationType,
  DURATION_TYPES,
  PRODUCT_COLOR_OPTIONS,
  PRODUCT_ICON_OPTIONS,
  SoftwareProductWithCount,
} from "@/types/licensing";
import {
  createSoftwareProductAction,
  updateSoftwareProductAction,
} from "@/app/manage/products/actions";
import {
  getProductColorStyles,
  getProductIconComponent,
} from "./ProductIconAndColor";

interface ProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  product?: SoftwareProductWithCount | null;
  onSuccess?: () => void;
}

const MODEL_DESCRIPTIONS: Record<AssignmentModel, string> = {
  MULTI_SLOT:
    "Uma assinatura pode possuir várias vagas de uso (ex: Microsoft 365 Family/Enterprise compartilhadas).",
  INDIVIDUAL:
    "Normalmente uma licença é atribuída diretamente a um usuário específico (ex: Adobe Creative Cloud individual).",
  DEVICE_SERIAL:
    "A licença é identificada por serial, dispositivo ou equipamento físico (ex: AutoCAD, Windows OEM).",
  CORPORATE:
    "A licença pertence à empresa ou unidade organizacional sem necessidade de atribuição individual (ex: Licenças de Servidor ou Site).",
};

export function ProductModal({
  isOpen,
  onClose,
  product,
  onSuccess,
}: ProductModalProps) {
  const isEditing = !!product;
  const isM365 = product?.slug === "microsoft-365";

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [description, setDescription] = useState("");
  const [iconKey, setIconKey] = useState("globe");
  const [colorKey, setColorKey] = useState("blue");
  const [assignmentModel, setAssignmentModel] =
    useState<AssignmentModel>("INDIVIDUAL");
  const [defaultDurationType, setDefaultDurationType] =
    useState<DurationType>("SUBSCRIPTION");
  const [sortOrder, setSortOrder] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  const [prevProduct, setPrevProduct] = useState(product);

  if (isOpen !== prevIsOpen || product !== prevProduct) {
    setPrevIsOpen(isOpen);
    setPrevProduct(product);
    if (isOpen) {
      if (product) {
        setName(product.name || "");
        setSlug(product.slug || "");
        setSlugEdited(true);
        setDescription(product.description || "");
        setIconKey(product.icon_key || "globe");
        setColorKey(product.color_key || "blue");
        setAssignmentModel(product.assignment_model || "INDIVIDUAL");
        setDefaultDurationType(product.default_duration_type || "SUBSCRIPTION");
        setSortOrder(product.sort_order ?? 0);
      } else {
        setName("");
        setSlug("");
        setSlugEdited(false);
        setDescription("");
        setIconKey("palette");
        setColorKey("purple");
        setAssignmentModel("INDIVIDUAL");
        setDefaultDurationType("SUBSCRIPTION");
        setSortOrder(0);
      }
      setError(null);
    }
  }

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setName(value);
    if (!isEditing && !slugEdited) {
      const generated = value
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9-]/g, "");
      setSlug(generated);
    }
  };

  const handleSlugChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSlugEdited(true);
    setSlug(
      e.target.value
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9-]/g, "")
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (!name.trim()) {
      setError("Por favor, preencha o nome do software.");
      setLoading(false);
      return;
    }

    if (!slug.trim()) {
      setError("Por favor, informe o slug do software.");
      setLoading(false);
      return;
    }

    let response;
    if (isEditing && product) {
      response = await updateSoftwareProductAction(product.id, {
        name,
        slug,
        description,
        icon_key: iconKey,
        color_key: colorKey,
        assignment_model: assignmentModel,
        default_duration_type: defaultDurationType,
        sort_order: sortOrder,
      });
    } else {
      response = await createSoftwareProductAction({
        name,
        slug,
        description,
        icon_key: iconKey,
        color_key: colorKey,
        assignment_model: assignmentModel,
        default_duration_type: defaultDurationType,
        sort_order: sortOrder,
      });
    }

    setLoading(false);
    if (!response.success) {
      setError(response.error || "Erro na operação.");
    } else {
      if (onSuccess) onSuccess();
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-2xl border border-card-border bg-[#0b0f19] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-card-border px-6 py-4 bg-white/[0.02]">
          <div>
            <h3 className="text-lg font-bold text-white">
              {isEditing ? `Editar Software — ${product?.name}` : "Novo Software no Catálogo"}
            </h3>
            <p className="text-xs text-gray-400">
              {isEditing
                ? "Altere os metadados e modelo de atribuição deste software."
                : "Cadastre um novo software para posterior controle de licenças."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-white/10 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-red-500/10 border border-red-500/20 p-3.5 text-sm text-red-400">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Nome e Slug */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
                Nome do Software *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={handleNameChange}
                placeholder="Ex: Adobe Creative Cloud"
                className="w-full rounded-xl border border-card-border bg-[#131b2e]/60 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-brand-primary focus:outline-none transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400">
                  Slug (Identificador Estável) *
                </label>
                {isM365 && (
                  <span className="text-[10px] bg-blue-500/10 border border-blue-500/30 text-blue-400 px-2 py-0.5 rounded font-bold">
                    Padrão do Sistema
                  </span>
                )}
              </div>
              <input
                type="text"
                required
                disabled={isM365}
                value={slug}
                onChange={handleSlugChange}
                placeholder="Ex: adobe-creative-cloud"
                className="w-full rounded-xl border border-card-border bg-[#131b2e]/60 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-brand-primary focus:outline-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-mono"
              />
            </div>
          </div>

          {/* Descrição e Ordem */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
                Descrição
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex: Suíte completa de aplicativos de design gráfico e vídeo"
                className="w-full rounded-xl border border-card-border bg-[#131b2e]/60 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-brand-primary focus:outline-none transition-colors resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
                Ordem de Exibição
              </label>
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(parseInt(e.target.value) || 0)}
                placeholder="0"
                className="w-full rounded-xl border border-card-border bg-[#131b2e]/60 px-4 py-2.5 text-sm text-white focus:border-brand-primary focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Ícones (Seletor Controlado) */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
              Ícone do Catálogo
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
              {PRODUCT_ICON_OPTIONS.map((opt) => {
                const IconComp = getProductIconComponent(opt.key);
                const isSelected = iconKey === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setIconKey(opt.key)}
                    className={`flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border transition-all ${
                      isSelected
                        ? "bg-brand-primary/20 border-brand-primary text-white shadow-lg shadow-brand-primary/10 scale-105"
                        : "border-card-border bg-[#131b2e]/40 text-gray-400 hover:text-white hover:border-gray-600"
                    }`}
                    title={opt.label}
                  >
                    <IconComp className="h-5 w-5" />
                    <span className="text-[10px] font-medium truncate max-w-full">
                      {opt.label.split("/")[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cores (Swatches Controlados) */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
              Cor do Card e Ícone
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              {PRODUCT_COLOR_OPTIONS.map((opt) => {
                const isSelected = colorKey === opt.key;
                const styles = getProductColorStyles(opt.key);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setColorKey(opt.key)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all ${
                      isSelected
                        ? `${styles.bg} ${styles.border} ${styles.text} shadow-md ${styles.glow} ring-2 ring-white/20 scale-105`
                        : "border-card-border bg-[#131b2e]/40 text-gray-400 hover:text-white hover:border-gray-600"
                    }`}
                  >
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${styles.bg} ${styles.border}`}
                    />
                    <span>{opt.label}</span>
                    {isSelected && <Check className="h-3.5 w-3.5 ml-0.5" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Modelo de Atribuição */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400">
              Modelo de Atribuição de Licenças *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(Object.keys(ASSIGNMENT_MODELS) as AssignmentModel[]).map((key) => {
                const isSelected = assignmentModel === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAssignmentModel(key)}
                    className={`flex flex-col items-start p-3.5 rounded-xl border text-left transition-all ${
                      isSelected
                        ? "bg-brand-primary/10 border-brand-primary text-white shadow-md"
                        : "border-card-border bg-[#131b2e]/30 text-gray-400 hover:text-gray-200 hover:border-gray-600"
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-1">
                      <span className="text-sm font-bold text-white">
                        {ASSIGNMENT_MODELS[key]}
                      </span>
                      {isSelected && (
                        <div className="h-4 w-4 rounded-full bg-brand-primary flex items-center justify-center">
                          <Check className="h-2.5 w-2.5 text-white" />
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-gray-400 leading-relaxed">
                      {MODEL_DESCRIPTIONS[key]}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tipo de Duração Padrão */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400">
              Tipo de Duração Padrão *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(Object.keys(DURATION_TYPES) as DurationType[]).map((key) => {
                const isSelected = defaultDurationType === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDefaultDurationType(key)}
                    className={`flex items-center justify-between p-3 rounded-xl border transition-all text-left ${
                      isSelected
                        ? "bg-brand-primary/10 border-brand-primary text-white font-semibold shadow-md"
                        : "border-card-border bg-[#131b2e]/30 text-gray-400 hover:text-gray-200 hover:border-gray-600"
                    }`}
                  >
                    <span className="text-xs">{DURATION_TYPES[key]}</span>
                    {isSelected && <Check className="h-4 w-4 text-brand-primary" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Rodapé e Ações */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-card-border">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 rounded-xl border border-card-border text-sm font-medium text-gray-400 hover:bg-white/5 hover:text-white transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-brand-primary to-brand-secondary text-sm font-bold text-white shadow-lg shadow-brand-primary/20 hover:opacity-95 transition-all disabled:opacity-50"
            >
              {loading ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-white" />
              ) : null}
              <span>{isEditing ? "Salvar Alterações" : "Cadastrar Software"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
