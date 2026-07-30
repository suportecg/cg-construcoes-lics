"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Shield,
  ChevronDown,
  ChevronRight,
  Check,
  Sparkles,
  Layers,
  Globe,
  Lock,
  AlertCircle
} from "lucide-react";
import {
  SOFTWARE_PERMISSIONS,
  GLOBAL_PERMISSIONS,
  PERMISSION_PRESETS,
  SoftwarePermissionKey,
  GlobalPermissionKey
} from "@/utils/security/constants";
import { SoftwareProduct } from "@/types/licensing";

export interface PermissionItem {
  permission_key: string;
  software_product_id: string | null;
}

export interface PermissionModalProps {
  isOpen: boolean;
  onClose: () => void;
  userProfile: {
    id: string;
    full_name: string;
    email?: string;
    role: string;
  } | null;
  products: SoftwareProduct[];
  initialPermissions: PermissionItem[];
  onSave: (
    profileId: string,
    permissions: PermissionItem[]
  ) => Promise<void>;
}

export function PermissionModal({
  isOpen,
  onClose,
  userProfile,
  products,
  initialPermissions,
  onSave
}: PermissionModalProps) {
  const [permissions, setPermissions] = useState<PermissionItem[]>(() => initialPermissions || []);
  const [openAccordion, setOpenAccordion] = useState<string | null>("global");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  if (!isOpen || !userProfile) return null;

  const isSuperAdmin = userProfile.role === "SUPER_ADMIN";

  // Verifica se uma permissão global está habilitada
  const hasGlobalPermission = (key: GlobalPermissionKey) => {
    return permissions.some(
      p => p.permission_key === key && p.software_product_id === null
    );
  };

  // Alterna uma permissão global
  const toggleGlobalPermission = (key: GlobalPermissionKey) => {
    if (hasGlobalPermission(key)) {
      setPermissions(prev =>
        prev.filter(
          p => !(p.permission_key === key && p.software_product_id === null)
        )
      );
    } else {
      setPermissions(prev => [
        ...prev,
        { permission_key: key, software_product_id: null }
      ]);
    }
  };

  // Verifica se uma permissão de software está habilitada para o produto
  const hasSoftwarePermission = (
    key: SoftwarePermissionKey,
    productId: string
  ) => {
    return permissions.some(
      p =>
        p.permission_key === key &&
        (p.software_product_id === productId || p.software_product_id === null)
    );
  };

  // Alterna permissão para um software específico
  const toggleSoftwarePermission = (
    key: SoftwarePermissionKey,
    productId: string
  ) => {
    const exists = permissions.some(
      p => p.permission_key === key && p.software_product_id === productId
    );

    if (exists) {
      setPermissions(prev =>
        prev.filter(
          p =>
            !(p.permission_key === key && p.software_product_id === productId)
        )
      );
    } else {
      setPermissions(prev => [
        ...prev,
        { permission_key: key, software_product_id: productId }
      ]);
    }
  };

  // Aplica um preset de permissões para o software
  const applyPresetToSoftware = (
    presetKey: keyof typeof PERMISSION_PRESETS,
    productId: string
  ) => {
    const targetPerms = PERMISSION_PRESETS[presetKey].permissions;

    // Remove permissões de software existentes
    const withoutProduct = permissions.filter(
      p => p.software_product_id !== productId
    );

    // Adiciona as permissões do preset selecionado
    const newProductPerms: PermissionItem[] = targetPerms.map(key => ({
      permission_key: key,
      software_product_id: productId
    }));

    setPermissions([...withoutProduct, ...newProductPerms]);
  };

  const handleSave = async () => {
    setErrorMsg("");
    setSaving(true);
    try {
      await onSave(userProfile.id, permissions);
      onClose();
    } catch (e: unknown) {
      const err = e instanceof Error ? e.message : "Erro ao salvar permissões.";
      setErrorMsg(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="glass-panel border border-card-border rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        {/* Cabeçalho do Modal */}
        <div className="flex items-center justify-between p-6 border-b border-card-border bg-white/5">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-brand-primary/20 border border-brand-primary/30 text-brand-primary flex items-center justify-center">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-white">
                Permissões de Acesso — {userProfile.full_name}
              </h2>
              <p className="text-xs text-gray-400">
                {userProfile.email || "Administrador do sistema"} &bull;{" "}
                <span className="font-bold text-brand-primary">
                  {userProfile.role}
                </span>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Aviso caso seja SUPER_ADMIN */}
        {isSuperAdmin && (
          <div className="m-6 mb-0 p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-3">
            <Lock className="h-5 w-5 shrink-0 text-amber-400" />
            <div>
              <p className="font-bold">Perfil SUPER_ADMIN (Acesso Total)</p>
              <p className="opacity-90">
                Este administrador possui privilégios de SUPER_ADMIN e ignora restrições de permissão por software. As seleções abaixo servem apenas como referência e contingência caso o cargo seja alterado.
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </div>
        )}

        {/* Corpo com Acordeões de Softwares */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* 1. Acordeão: Permissões Globais */}
          <div className="border border-card-border rounded-xl overflow-hidden bg-black/20">
            <button
              type="button"
              onClick={() =>
                setOpenAccordion(
                  openAccordion === "global" ? null : "global"
                )
              }
              className="w-full flex items-center justify-between p-4 bg-white/5 hover:bg-white/10 transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <Globe className="h-5 w-5 text-brand-primary" />
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Permissões Globais da Plataforma
                  </h3>
                  <p className="text-xs text-gray-400">
                    Acesso a visões executivas gerais e catálogo de softwares
                  </p>
                </div>
              </div>
              <ChevronDown
                className={`h-5 w-5 text-gray-400 transition-transform duration-200 ${
                  openAccordion === "global" ? "rotate-180" : ""
                }`}
              />
            </button>

            {openAccordion === "global" && (
              <div className="p-4 border-t border-card-border/60 grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#090d16]">
                {Object.values(GLOBAL_PERMISSIONS).map(perm => {
                  const isChecked = hasGlobalPermission(perm.key);
                  return (
                    <label
                      key={perm.key}
                      className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                        isChecked
                          ? "bg-brand-primary/10 border-brand-primary/40"
                          : "bg-white/5 border-card-border/60 hover:bg-white/10"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleGlobalPermission(perm.key)}
                        className="mt-0.5 rounded border-card-border text-brand-primary focus:ring-brand-primary"
                      />
                      <div>
                        <p className="text-xs font-bold text-white">
                          {perm.name}
                        </p>
                        <p className="text-[11px] text-gray-400 mt-0.5">
                          {perm.description}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. Acordeões para cada Software Ativo do Catálogo */}
          <div className="text-xs font-bold text-gray-400 uppercase tracking-wider px-1 pt-2">
            Permissões por Software ({products.length})
          </div>

          {products.map(prod => {
            const isOpenProd = openAccordion === prod.id;
            const activePermsCount = Object.keys(SOFTWARE_PERMISSIONS).filter(
              key => hasSoftwarePermission(key as SoftwarePermissionKey, prod.id)
            ).length;

            return (
              <div
                key={prod.id}
                className="border border-card-border rounded-xl overflow-hidden bg-black/20"
              >
                <button
                  type="button"
                  onClick={() =>
                    setOpenAccordion(isOpenProd ? null : prod.id)
                  }
                  className="w-full flex items-center justify-between p-4 bg-white/5 hover:bg-white/10 transition-colors text-left"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-white font-bold text-xs"
                      style={{
                        backgroundColor: prod.color_key || "#4f46e5"
                      }}
                    >
                      {prod.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        {prod.name}
                      </h3>
                      <p className="text-xs text-gray-400">
                        {activePermsCount} de{" "}
                        {Object.keys(SOFTWARE_PERMISSIONS).length} permissões ativas
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                        activePermsCount ===
                        Object.keys(SOFTWARE_PERMISSIONS).length
                          ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                          : activePermsCount > 0
                          ? "bg-blue-500/10 border-blue-500/30 text-blue-400"
                          : "bg-gray-500/10 border-gray-500/30 text-gray-400"
                      }`}
                    >
                      {activePermsCount ===
                      Object.keys(SOFTWARE_PERMISSIONS).length
                        ? "Acesso Completo"
                        : activePermsCount > 0
                        ? "Personalizado"
                        : "Sem Acesso"}
                    </span>
                    <ChevronDown
                      className={`h-5 w-5 text-gray-400 transition-transform duration-200 ${
                        isOpenProd ? "rotate-180" : ""
                      }`}
                    />
                  </div>
                </button>

                {isOpenProd && (
                  <div className="p-4 border-t border-card-border/60 bg-[#090d16]">
                    {/* Atalhos de Presets */}
                    <div className="flex flex-wrap items-center gap-2 mb-4 p-2 rounded-xl bg-white/5 border border-white/5">
                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-2">
                        Atalhos Rápidos:
                      </span>
                      {Object.entries(PERMISSION_PRESETS).map(
                        ([key, preset]) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() =>
                              applyPresetToSoftware(
                                key as keyof typeof PERMISSION_PRESETS,
                                prod.id
                              )
                            }
                            className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-brand-primary/20 text-gray-300 hover:text-white text-xs font-semibold border border-card-border transition-all flex items-center gap-1"
                          >
                            <Sparkles className="h-3 w-3 text-brand-primary" />
                            {preset.name}
                          </button>
                        )
                      )}
                    </div>

                    {/* Grade de Checkboxes de Permissões */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {Object.values(SOFTWARE_PERMISSIONS).map(perm => {
                        const isChecked = hasSoftwarePermission(
                          perm.key,
                          prod.id
                        );
                        return (
                          <label
                            key={perm.key}
                            className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                              isChecked
                                ? "bg-brand-primary/10 border-brand-primary/40"
                                : "bg-white/5 border-card-border/60 hover:bg-white/10"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() =>
                                toggleSoftwarePermission(
                                  perm.key,
                                  prod.id
                                )
                              }
                              className="mt-0.5 rounded border-card-border text-brand-primary focus:ring-brand-primary"
                            />
                            <div>
                              <p className="text-xs font-bold text-white">
                                {perm.name}
                              </p>
                              <p className="text-[11px] text-gray-400 mt-0.5">
                                {perm.description}
                              </p>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Rodapé do Modal */}
        <div className="flex items-center justify-end gap-3 p-6 border-t border-card-border bg-white/5">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white text-sm font-semibold transition-colors"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-white text-sm font-bold transition-all shadow-lg shadow-brand-primary/20 disabled:opacity-50 flex items-center gap-2"
          >
            {saving ? (
              <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            Salvar Permissões
          </button>
        </div>
      </div>
    </div>
  );
}
