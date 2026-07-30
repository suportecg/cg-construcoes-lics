"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  X,
  Plus,
  Edit2,
  Check,
  AlertCircle,
  Info,
  Sliders,
} from "lucide-react";
import {
  FIELD_TYPES,
  RESERVED_FIELD_KEYS,
  SoftwareProductField,
  SoftwareProductFieldType,
  SoftwareProductWithCount,
} from "@/types/licensing";
import {
  createProductFieldAction,
  toggleProductFieldActiveAction,
  updateProductFieldAction,
} from "@/app/manage/products/actions";
import { createClient } from "@/utils/supabase/client";

interface CustomFieldsModalProps {
  isOpen: boolean;
  onClose: () => void;
  product?: SoftwareProductWithCount | null;
}

export function CustomFieldsModal({
  isOpen,
  onClose,
  product,
}: CustomFieldsModalProps) {
  const [fields, setFields] = useState<SoftwareProductField[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modo form
  const [showForm, setShowForm] = useState(false);
  const [editingField, setEditingField] = useState<SoftwareProductField | null>(null);

  // Form states
  const [label, setLabel] = useState("");
  const [fieldKey, setFieldKey] = useState("");
  const [fieldKeyEdited, setFieldKeyEdited] = useState(false);
  const [description, setDescription] = useState("");
  const [fieldType, setFieldType] = useState<SoftwareProductFieldType>("TEXT");
  const [isRequired, setIsRequired] = useState(false);
  const [sortOrder, setSortOrder] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  const [prevProduct, setPrevProduct] = useState(product);

  if (isOpen !== prevIsOpen || product !== prevProduct) {
    setPrevIsOpen(isOpen);
    setPrevProduct(product);
    if (isOpen) {
      setLoading(true);
      setShowForm(false);
      setEditingField(null);
      setError(null);
      setSuccessMsg(null);
    }
  }

  const fetchFields = useCallback(async () => {
    if (!product) return;

    const supabase = createClient();
    const { data, error: fetchErr } = await supabase
      .from("software_product_fields")
      .select("*")
      .eq("software_product_id", product.id)
      .order("sort_order", { ascending: true })
      .order("label", { ascending: true });

    if (fetchErr) {
      setError("Erro ao carregar campos personalizados.");
      setFields([]);
    } else {
      setFields((data || []) as unknown as SoftwareProductField[]);
      setError(null);
    }
    setLoading(false);
  }, [product]);

  useEffect(() => {
    if (isOpen && product) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      fetchFields();
    }
  }, [isOpen, product, fetchFields]);

  const handleOpenNewForm = () => {
    setEditingField(null);
    setLabel("");
    setFieldKey("");
    setFieldKeyEdited(false);
    setDescription("");
    setFieldType("TEXT");
    setIsRequired(false);
    setSortOrder(fields.length + 1);
    setShowForm(true);
    setError(null);
  };

  const handleOpenEditForm = (field: SoftwareProductField) => {
    setEditingField(field);
    setLabel(field.label);
    setFieldKey(field.field_key);
    setFieldKeyEdited(true);
    setDescription(field.description || "");
    setFieldType(field.field_type);
    setIsRequired(field.is_required);
    setSortOrder(field.sort_order);
    setShowForm(true);
    setError(null);
  };

  const handleLabelChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setLabel(val);
    if (!editingField && !fieldKeyEdited) {
      const autoKey = val
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "_")
        .replace(/[^a-z0-9_]/g, "");
      setFieldKey(autoKey);
    }
  };

  const handleFieldKeyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFieldKeyEdited(true);
    setFieldKey(
      e.target.value
        .toLowerCase()
        .replace(/\s+/g, "_")
        .replace(/[^a-z0-9_]/g, "")
    );
  };

  const handleSubmitField = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    const keyClean = fieldKey
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "_")
      .replace(/[^a-z0-9_]/g, "");

    if (RESERVED_FIELD_KEYS.includes(keyClean)) {
      setError(`A chave '${keyClean}' é reservada pelo sistema (como id, serial_number, metadata, etc.) e não pode ser utilizada.`);
      setSubmitting(false);
      return;
    }

    let response;
    if (editingField) {
      response = await updateProductFieldAction(editingField.id, {
        label,
        description,
        field_type: fieldType,
        is_required: isRequired,
        sort_order: sortOrder,
      });
    } else {
      response = await createProductFieldAction({
        software_product_id: product.id,
        field_key: keyClean,
        label,
        description,
        field_type: fieldType,
        is_required: isRequired,
        sort_order: sortOrder,
      });
    }

    setSubmitting(false);
    if (!response.success) {
      setError(response.error || "Erro ao salvar campo personalizado.");
    } else {
      setSuccessMsg(response.message || "Campo salvo com sucesso!");
      setShowForm(false);
      fetchFields();
    }
  };

  const handleToggleActive = async (field: SoftwareProductField) => {
    setError(null);
    setSuccessMsg(null);

    const res = await toggleProductFieldActiveAction(field.id, !field.is_active);
    if (!res.success) {
      setError(res.error || "Erro ao alterar status do campo.");
    } else {
      setSuccessMsg(res.message || "Status alterado com sucesso!");
      fetchFields();
    }
  };

  if (!isOpen || !product) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-3xl rounded-2xl border border-card-border bg-[#0b0f19] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-card-border px-6 py-4 bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-brand-primary/10 border border-brand-primary/20 flex items-center justify-center text-brand-primary">
              <Sliders className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">
                Campos Personalizados — {product.name}
              </h3>
              <p className="text-xs text-gray-400">
                Defina atributos e metadados dinâmicos específicos para as licenças deste software.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-white/10 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-red-500/10 border border-red-500/20 p-3.5 text-sm text-red-400">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3.5 text-sm text-emerald-400">
              <Check className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Form para adicionar/editar campo */}
          {showForm ? (
            <form
              onSubmit={handleSubmitField}
              className="rounded-2xl border border-brand-primary/30 bg-[#121929]/70 p-5 space-y-4 shadow-xl"
            >
              <div className="flex items-center justify-between border-b border-card-border pb-3">
                <span className="text-sm font-bold text-white">
                  {editingField ? `Editar Campo: ${editingField.label}` : "Adicionar Novo Campo Personalizado"}
                </span>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="text-xs text-gray-400 hover:text-white"
                >
                  Cancelar
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
                    Label (Rótulo Amigável) *
                  </label>
                  <input
                    type="text"
                    required
                    value={label}
                    onChange={handleLabelChange}
                    placeholder="Ex: Número do Patrimônio"
                    className="w-full rounded-xl border border-card-border bg-[#090d16]/80 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-brand-primary focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
                    Chave do Banco (field_key) *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!!editingField}
                    value={fieldKey}
                    onChange={handleFieldKeyChange}
                    placeholder="Ex: numero_patrimonio"
                    className="w-full rounded-xl border border-card-border bg-[#090d16]/80 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-brand-primary focus:outline-none transition-colors font-mono disabled:opacity-50"
                  />
                  <p className="text-[10px] text-gray-400 mt-1">
                    Chave única armazenada em <code className="text-gray-300">metadata</code>.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
                    Tipo do Campo *
                  </label>
                  <select
                    value={fieldType}
                    onChange={(e) =>
                      setFieldType(e.target.value as SoftwareProductFieldType)
                    }
                    className="w-full rounded-xl border border-card-border bg-[#090d16]/80 px-4 py-2.5 text-sm text-white focus:border-brand-primary focus:outline-none transition-colors"
                  >
                    {(Object.keys(FIELD_TYPES) as SoftwareProductFieldType[]).map(
                      (key) => (
                        <option key={key} value={key} className="bg-[#0b0f19]">
                          {FIELD_TYPES[key]}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
                    Ordem de Exibição
                  </label>
                  <input
                    type="number"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(parseInt(e.target.value) || 0)}
                    className="w-full rounded-xl border border-card-border bg-[#090d16]/80 px-4 py-2.5 text-sm text-white focus:border-brand-primary focus:outline-none transition-colors"
                  />
                </div>

                <div className="flex items-center pt-6">
                  <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-200">
                    <input
                      type="checkbox"
                      checked={isRequired}
                      onChange={(e) => setIsRequired(e.target.checked)}
                      className="h-4 w-4 rounded border-card-border bg-[#090d16] text-brand-primary focus:ring-brand-primary"
                    />
                    <span className="font-medium">Campo Obrigatório</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
                  Descrição / Ajuda
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ex: Informe a etiqueta de inventário afixada na máquina"
                  className="w-full rounded-xl border border-card-border bg-[#090d16]/80 px-4 py-2 text-sm text-white placeholder-gray-500 focus:border-brand-primary focus:outline-none transition-colors"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-gray-400 hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-brand-primary to-brand-secondary text-xs font-bold text-white shadow-lg shadow-brand-primary/20 hover:opacity-95 transition-all disabled:opacity-50"
                >
                  {submitting ? (
                    <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/20 border-t-white" />
                  ) : null}
                  <span>{editingField ? "Salvar Campo" : "Cadastrar Campo"}</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-gray-300">
                {fields.length === 0
                  ? "Nenhum campo personalizado cadastrado para este software."
                  : `${fields.length} ${
                      fields.length === 1 ? "campo cadastrado" : "campos cadastrados"
                    }`}
              </span>
              <button
                type="button"
                onClick={handleOpenNewForm}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-primary/10 border border-brand-primary/20 text-brand-primary text-xs font-bold hover:bg-brand-primary hover:text-white transition-all shadow-md"
              >
                <Plus className="h-4 w-4" />
                <span>Adicionar campo</span>
              </button>
            </div>
          )}

          {/* Lista de campos cadastrados */}
          {loading ? (
            <div className="py-12 text-center text-sm text-gray-400">
              Carregando campos personalizados...
            </div>
          ) : fields.length > 0 ? (
            <div className="space-y-3">
              {fields.map((field) => (
                <div
                  key={field.id}
                  className={`flex items-center justify-between p-4 rounded-xl border transition-all ${
                    field.is_active
                      ? "border-card-border bg-[#131b2e]/30 hover:border-gray-700"
                      : "border-gray-800 bg-[#0d121c]/40 opacity-60"
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">
                          {field.label}
                        </span>
                        <code className="text-xs bg-white/5 border border-white/10 px-2 py-0.5 rounded font-mono text-gray-400">
                          {field.field_key}
                        </code>
                        <span className="text-xs bg-brand-primary/10 border border-brand-primary/20 text-brand-primary px-2 py-0.5 rounded font-semibold">
                          {FIELD_TYPES[field.field_type] || field.field_type}
                        </span>
                        {field.is_required && (
                          <span className="text-[10px] bg-amber-500/10 border border-amber-500/20 text-amber-400 px-2 py-0.5 rounded font-bold">
                            Obrigatório
                          </span>
                        )}
                        {!field.is_active && (
                          <span className="text-[10px] bg-red-500/10 border border-red-500/20 text-red-400 px-2 py-0.5 rounded font-bold">
                            Desativado
                          </span>
                        )}
                      </div>
                      {field.description && (
                        <p className="text-xs text-gray-400 mt-1">
                          {field.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenEditForm(field)}
                      className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
                      title="Editar campo"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(field)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                        field.is_active
                          ? "bg-red-500/10 text-red-400 hover:bg-red-500/20"
                          : "bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20"
                      }`}
                      title={
                        field.is_active
                          ? "Desativar campo (preserva histórico em metadata)"
                          : "Reativar campo"
                      }
                    >
                      {field.is_active ? "Desativar" : "Reativar"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {/* Banner informativo */}
          <div className="flex items-start gap-3 p-4 rounded-xl bg-blue-500/5 border border-blue-500/20 text-xs text-blue-300">
            <Info className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-blue-300">
                Preservação de Dados Históricos
              </p>
              <p className="text-gray-400 mt-0.5">
                A desativação de um campo oculta-o em novas inserções de licenças, mas preserva integralmente os dados já gravados em <code className="text-gray-300">metadata</code>. Nenhum dado histórico é removido.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-4 border-t border-card-border bg-white/[0.02]">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-sm font-semibold text-white transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
