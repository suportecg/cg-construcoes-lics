"use client";

import React, { useState, useEffect, useCallback } from "react";
import { createClient } from "@/utils/supabase/client";
import {
  Settings,
  Tag,
  Edit,
  Sliders,
  Database
} from "lucide-react";
import { ProductModal } from "@/components/admin/catalog/ProductModal";
import { CustomFieldsModal } from "@/components/admin/catalog/CustomFieldsModal";
import { SoftwareProduct, SoftwareProductField, ASSIGNMENT_MODELS, DURATION_TYPES } from "@/types/licensing";

export function WorkspaceSettingsClient({
  product: initialProduct
}: {
  product: SoftwareProduct;
}) {
  const [supabase] = useState(() => createClient());
  const [product, setProduct] = useState<SoftwareProduct>(initialProduct);
  const [customFields, setCustomFields] = useState<SoftwareProductField[]>([]);
  const [loadingFields, setLoadingFields] = useState(true);

  // Estados dos modais
  const [isEditProductOpen, setIsEditProductOpen] = useState(false);
  const [isCustomFieldsOpen, setIsCustomFieldsOpen] = useState(false);

  const fetchData = useCallback(async () => {
    setLoadingFields(true);
    const [{ data: prod }, { data: fields }] = await Promise.all([
      supabase
        .from("software_products")
        .select("*")
        .eq("id", product.id)
        .single(),
      supabase
        .from("software_product_fields")
        .select("*")
        .eq("software_product_id", product.id)
        .order("sort_order", { ascending: true })
        .order("label", { ascending: true })
    ]);

    if (prod) setProduct(prod);
    setCustomFields(fields || []);
    setLoadingFields(false);
  }, [supabase, product.id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchData();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchData]);

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 glass-panel rounded-2xl p-6 border border-card-border">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
            <Settings className="h-6 w-6 text-brand-primary" />
            Configurações de {product.name}
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Altere metadados do software, modelo de alocação e gerencie campos personalizados.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsEditProductOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-white font-semibold text-sm transition-all shadow-lg shadow-brand-primary/20"
          >
            <Edit className="h-4 w-4" />
            Editar Software
          </button>
        </div>
      </div>

      {/* Grid de Configurações */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Painel 1: Parâmetros e Modelo */}
        <div className="glass-panel rounded-2xl p-6 border border-card-border flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="h-9 w-9 rounded-xl bg-brand-primary/10 border border-brand-primary/20 text-brand-primary flex items-center justify-center">
                <Sliders className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-white">
                  Modelo de Licenciamento
                </h2>
                <p className="text-xs text-gray-400">
                  Como as licenças e vagas são distribuídas
                </p>
              </div>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between items-center py-2 border-b border-white/5">
                <span className="text-gray-400">Nome do Produto</span>
                <span className="font-bold text-white">{product.name}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-white/5">
                <span className="text-gray-400">Identificador (slug)</span>
                <span className="font-mono text-xs text-gray-300 bg-black/40 px-2 py-1 rounded">
                  {product.slug}
                </span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-white/5">
                <span className="text-gray-400">Modelo</span>
                <span className="font-bold text-white bg-brand-primary/20 border border-brand-primary/30 text-brand-primary px-2.5 py-0.5 rounded-full text-xs">
                  {ASSIGNMENT_MODELS[product.assignment_model] || product.assignment_model}
                </span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-white/5">
                <span className="text-gray-400">Duração Padrão</span>
                <span className="font-semibold text-gray-300">
                  {DURATION_TYPES[product.default_duration_type] || product.default_duration_type}
                </span>
              </div>
              <div className="flex justify-between items-center py-2">
                <span className="text-gray-400">Cor de Referência</span>
                <div className="flex items-center gap-2">
                  <div
                    className="h-4 w-4 rounded-full border border-white/20"
                    style={{ backgroundColor: product.color_key || "#4f46e5" }}
                  />
                  <span className="font-mono text-xs text-gray-300">
                    {product.color_key || "#4f46e5"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-card-border/60">
            <button
              onClick={() => setIsEditProductOpen(true)}
              className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white font-semibold text-xs border border-card-border transition-all"
            >
              Modificar Parâmetros do Produto
            </button>
          </div>
        </div>

        {/* Painel 2: Campos Customizados */}
        <div className="glass-panel rounded-2xl p-6 border border-card-border flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="h-9 w-9 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center">
                  <Tag className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">
                    Campos Customizados
                  </h2>
                  <p className="text-xs text-gray-400">
                    Definições da tabela software_product_fields
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                {customFields.length} {customFields.length === 1 ? "campo" : "campos"}
              </span>
            </div>

            {loadingFields ? (
              <div className="py-8 text-center text-xs text-gray-500">
                Carregando campos personalizados...
              </div>
            ) : customFields.length === 0 ? (
              <div className="py-8 text-center border border-dashed border-card-border rounded-xl">
                <Database className="h-8 w-8 text-gray-600 mx-auto mb-2 opacity-50" />
                <p className="text-sm font-semibold text-gray-300">
                  Nenhum campo personalizado
                </p>
                <p className="text-xs text-gray-500 mt-0.5">
                  Adicione campos específicos como &quot;Chave Serial&quot;, &quot;Unidade&quot;, etc.
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {customFields.map(f => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-card-border text-xs"
                  >
                    <div>
                      <span className="font-bold text-white">{f.label}</span>
                      <span className="ml-2 font-mono text-[10px] text-gray-400">
                        ({f.field_key})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-black/40 text-purple-300 font-semibold text-[10px] uppercase">
                        {f.field_type}
                      </span>
                      {f.is_required && (
                        <span className="text-amber-400 font-bold text-[10px]">
                          *Obrigatório
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-card-border/60">
            <button
              onClick={() => setIsCustomFieldsOpen(true)}
              className="w-full py-2.5 rounded-xl bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 hover:text-white font-semibold text-xs border border-purple-500/30 transition-all flex items-center justify-center gap-2"
            >
              <Tag className="h-3.5 w-3.5" />
              Gerenciar Campos Customizados
            </button>
          </div>
        </div>
      </div>

      {/* Modais do Catálogo */}
      <ProductModal
        isOpen={isEditProductOpen}
        onClose={() => setIsEditProductOpen(false)}
        product={product}
        onSuccess={() => {
          setIsEditProductOpen(false);
          fetchData();
        }}
      />

      <CustomFieldsModal
        isOpen={isCustomFieldsOpen}
        onClose={() => {
          setIsCustomFieldsOpen(false);
          fetchData();
        }}
        product={product}
      />
    </div>
  );
}
