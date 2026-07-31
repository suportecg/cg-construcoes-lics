"use client";

import React, { useState, useMemo } from "react";
import {
  Search,
  Plus,
  Edit3,
  Sliders,
  Layers,
  Calendar,
  AlertCircle,
  Boxes,
  Lock,
} from "lucide-react";
import {
  ASSIGNMENT_MODELS,
  DURATION_TYPES,
  SoftwareProductWithCount,
} from "@/types/licensing";
import { toggleSoftwareProductActiveAction } from "@/app/manage/products/actions";
import { ProductIconBadge } from "./ProductIconAndColor";
import { ProductModal } from "./ProductModal";
import { CustomFieldsModal } from "./CustomFieldsModal";
import { useRouter } from "next/navigation";

interface CatalogListProps {
  initialProducts: SoftwareProductWithCount[];
}

export function CatalogList({ initialProducts }: CatalogListProps) {
  const router = useRouter();
  const [products, setProducts] = useState<SoftwareProductWithCount[]>(initialProducts);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");

  // Modais
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<SoftwareProductWithCount | null>(null);
  const [isFieldsModalOpen, setIsFieldsModalOpen] = useState(false);
  const [fieldsProduct, setFieldsProduct] = useState<SoftwareProductWithCount | null>(null);

  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sincronizar produtos iniciais ao revalidar
  const [prevInitial, setPrevInitial] = useState(initialProducts);
  if (initialProducts !== prevInitial) {
    setPrevInitial(initialProducts);
    setProducts(initialProducts);
  }

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchSearch =
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.slug.toLowerCase().includes(search.toLowerCase()) ||
        (p.description && p.description.toLowerCase().includes(search.toLowerCase()));

      if (!matchSearch) return false;

      if (statusFilter === "ACTIVE") return p.is_active;
      if (statusFilter === "INACTIVE") return !p.is_active;
      return true;
    });
  }, [products, search, statusFilter]);

  const handleOpenNewProduct = () => {
    setSelectedProduct(null);
    setIsProductModalOpen(true);
  };

  const handleOpenEditProduct = (p: SoftwareProductWithCount) => {
    setSelectedProduct(p);
    setIsProductModalOpen(true);
  };

  const handleOpenFieldsModal = (p: SoftwareProductWithCount) => {
    setFieldsProduct(p);
    setIsFieldsModalOpen(true);
  };

  const handleToggleStatus = async (p: SoftwareProductWithCount) => {
    if (p.slug === "microsoft-365" && p.is_active) {
      setErrorMsg("O Microsoft 365 é o produto padrão e não pode ser desativado.");
      return;
    }
    setErrorMsg(null);
    setLoadingId(p.id);
    const res = await toggleSoftwareProductActiveAction(p.id, !p.is_active);
    setLoadingId(null);

    if (!res.success) {
      setErrorMsg(res.error || "Erro ao alterar status do software.");
    } else {
      router.refresh();
    }
  };

  return (
    <div className="space-y-6">
      {/* Alerta de erro */}
      {errorMsg && (
        <div className="flex items-center justify-between rounded-xl bg-red-500/10 border border-red-500/20 p-4 text-sm text-red-400">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            onClick={() => setErrorMsg(null)}
            className="text-xs font-bold hover:underline"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Barra de Controles e Filtros */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-[#0e1422]/60 p-4 rounded-2xl border border-card-border backdrop-blur-md">
        {/* Busca */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, slug ou descrição..."
            className="w-full rounded-xl border border-card-border bg-[#090d16]/80 pl-10 pr-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-brand-primary focus:outline-none transition-colors"
          />
        </div>

        {/* Filtro de Status */}
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-xl bg-[#090d16]/80 p-1 border border-card-border">
            <button
              onClick={() => setStatusFilter("ALL")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                statusFilter === "ALL"
                  ? "bg-white/10 text-white shadow"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              Todos ({products.length})
            </button>
            <button
              onClick={() => setStatusFilter("ACTIVE")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                statusFilter === "ACTIVE"
                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              Ativos ({products.filter((p) => p.is_active).length})
            </button>
            <button
              onClick={() => setStatusFilter("INACTIVE")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                statusFilter === "INACTIVE"
                  ? "bg-red-500/20 text-red-400 border border-red-500/30"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              Inativos ({products.filter((p) => !p.is_active).length})
            </button>
          </div>

          {/* Botão Novo Software */}
          <button
            onClick={handleOpenNewProduct}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-brand-primary to-brand-secondary text-sm font-bold text-white shadow-lg shadow-brand-primary/20 hover:opacity-95 transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>Novo Software</span>
          </button>
        </div>
      </div>

      {/* Grid de Cards de Softwares */}
      {filteredProducts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center rounded-2xl border border-card-border bg-[#0e1422]/30">
          <Boxes className="h-12 w-12 text-gray-500 mb-3" />
          <h3 className="text-base font-bold text-white">
            Nenhum software encontrado
          </h3>
          <p className="text-sm text-gray-400 max-w-sm mt-1">
            {search || statusFilter !== "ALL"
              ? "Tente ajustar seus termos de busca ou filtros de status."
              : "Seu catálogo está vazio. Comece cadastrando os softwares utilizados pela empresa."}
          </p>
          {(search || statusFilter !== "ALL") && (
            <button
              onClick={() => {
                setSearch("");
                setStatusFilter("ALL");
              }}
              className="mt-4 px-4 py-2 rounded-xl bg-white/5 text-xs font-semibold text-gray-300 hover:bg-white/10"
            >
              Limpar filtros
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((p) => {
            const isM365 = p.slug === "microsoft-365";

            return (
              <div
                key={p.id}
                className={`group relative flex flex-col justify-between rounded-2xl border transition-all duration-300 p-6 ${
                  p.is_active
                    ? "border-card-border bg-[#0e1422]/80 hover:border-gray-600 hover:shadow-xl"
                    : "border-gray-800/80 bg-[#0b0e17]/50 opacity-70"
                }`}
              >
                {/* Cabecalho com Ícone, Status e Nome */}
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3.5">
                      <ProductIconBadge
                        iconKey={p.icon_key}
                        colorKey={p.color_key}
                        size="md"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-base font-extrabold text-white group-hover:text-brand-primary transition-colors">
                            {p.name}
                          </h4>
                          {isM365 && (
                            <span className="text-[10px] bg-blue-500/10 border border-blue-500/30 text-blue-400 px-2 py-0.5 rounded-full font-bold">
                              Padrão
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-400 font-mono mt-0.5">
                          {p.slug}
                        </p>
                      </div>
                    </div>

                    {/* Badge de Status */}
                    <div
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                        p.is_active
                          ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                          : "bg-red-500/10 border-red-500/20 text-red-400"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          p.is_active ? "bg-emerald-400" : "bg-red-400"
                        }`}
                      />
                      <span>{p.is_active ? "Ativo" : "Inativo"}</span>
                    </div>
                  </div>

                  {/* Descrição */}
                  <p className="text-xs text-gray-400 line-clamp-2 min-h-[2.25rem] mb-5">
                    {p.description || "Nenhuma descrição fornecida para este software."}
                  </p>

                  {/* Badges do Modelo e Duração */}
                  <div className="flex flex-wrap items-center gap-2 mb-5">
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-xs text-gray-300">
                      <Layers className="h-3.5 w-3.5 text-brand-primary" />
                      <span className="font-semibold">
                        {ASSIGNMENT_MODELS[p.assignment_model] || p.assignment_model}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-xs text-gray-300">
                      <Calendar className="h-3.5 w-3.5 text-purple-400" />
                      <span>
                        {DURATION_TYPES[p.default_duration_type] || p.default_duration_type}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Linha inferior com contagem de licenças e botões de ação */}
                <div className="flex items-center justify-between pt-4 border-t border-card-border/80">
                  <div className="flex flex-col">
                    <span className="text-xs text-gray-400 font-semibold">
                      Licenças em uso
                    </span>
                    <span className="text-sm font-extrabold text-white">
                      {p.subscription_count || 0}{" "}
                      <span className="text-xs font-normal text-gray-400">
                        {p.subscription_count === 1 ? "assinatura" : "assinaturas"}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {/* Botão Campos Personalizados */}
                    <button
                      onClick={() => handleOpenFieldsModal(p)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-card-border bg-[#131b2e]/60 text-xs font-semibold text-gray-300 hover:text-white hover:border-brand-primary transition-all"
                      title="Configurar campos personalizados para este software"
                    >
                      <Sliders className="h-3.5 w-3.5 text-brand-primary" />
                      <span>Campos</span>
                    </button>

                    {/* Botão Editar Software */}
                    <button
                      onClick={() => handleOpenEditProduct(p)}
                      className="p-2 rounded-xl border border-card-border bg-[#131b2e]/60 text-gray-300 hover:text-white hover:border-gray-500 transition-all"
                      title="Editar informações do software"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>

                    {/* Botão Ativar / Desativar */}
                    {isM365 ? (
                      <div
                        className="p-2 rounded-xl border border-blue-500/20 bg-blue-500/5 text-blue-400 opacity-60 cursor-not-allowed"
                        title="O Microsoft 365 é o produto padrão e não pode ser desativado."
                      >
                        <Lock className="h-4 w-4" />
                      </div>
                    ) : (
                      <button
                        onClick={() => handleToggleStatus(p)}
                        disabled={loadingId === p.id}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all ${
                          p.is_active
                            ? "border-red-500/20 bg-red-500/5 text-red-400 hover:bg-red-500/10"
                            : "border-emerald-500/20 bg-emerald-500/5 text-emerald-400 hover:bg-emerald-500/10"
                        }`}
                        title={p.is_active ? "Desativar software" : "Reativar software"}
                      >
                        {loadingId === p.id ? (
                          <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                        ) : (
                          <span>{p.is_active ? "Desativar" : "Ativar"}</span>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modais */}
      <ProductModal
        isOpen={isProductModalOpen}
        onClose={() => setIsProductModalOpen(false)}
        product={selectedProduct}
        onSuccess={() => router.refresh()}
      />

      <CustomFieldsModal
        isOpen={isFieldsModalOpen}
        onClose={() => setIsFieldsModalOpen(false)}
        product={fieldsProduct}
      />
    </div>
  );
}
