"use client";

import React, { useState } from "react";
import { 
  Users, 
  Trash2, 
  ArrowUpCircle, 
  ArrowDownCircle, 
  ShieldCheck, 
  KeyRound, 
  AlertCircle, 
  CheckCircle2, 
  Copy, 
  Lock, 
  RefreshCw, 
  X,
  AlertTriangle,
  Shield,
  Power,
  PowerOff
} from "lucide-react";
import { 
  deleteUserAction, 
  changeUserPasswordAction, 
  changeRoleAction,
  saveUserPermissionsAction,
  toggleUserActiveStatusAction
} from "./actions";
import { PermissionModal, PermissionItem } from "@/components/admin/PermissionModal";
import { SoftwareProduct } from "@/types/licensing";

interface Profile {
  id: string;
  full_name: string;
  email?: string;
  role: string;
  created_at: string;
  is_active?: boolean;
}

interface AdminListProps {
  profiles: Profile[];
  currentUserId: string;
  isSuperAdmin: boolean;
  products?: SoftwareProduct[];
  allPermissions?: { profile_id: string; permission_key: string; software_product_id: string | null }[];
}

export function AdminList({
  profiles,
  currentUserId,
  isSuperAdmin,
  products = [],
  allPermissions = []
}: AdminListProps) {
  // Estado para Modal de Permissões Granulares
  const [selectedPermissionUser, setSelectedPermissionUser] = useState<Profile | null>(null);
  const [statusLoadingId, setStatusLoadingId] = useState<string | null>(null);

  const handleToggleActive = async (profile: Profile) => {
    const currentStatus = profile.is_active !== false;
    setStatusLoadingId(profile.id);
    const res = await toggleUserActiveStatusAction(profile.id, !currentStatus);
    if (res.error) {
      alert(res.error);
    }
    setStatusLoadingId(null);
  };

  const handleSavePermissions = async (profileId: string, perms: PermissionItem[]) => {
    const res = await saveUserPermissionsAction(profileId, perms);
    if (res.error) {
      throw new Error(res.error);
    }
  };
  // Estado para Modal de Alterar Senha
  const [selectedPasswordUser, setSelectedPasswordUser] = useState<Profile | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [requirePasswordChange, setRequirePasswordChange] = useState(true);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [copied, setCopied] = useState(false);

  // Estado para Modal de Exclusão de Administrador
  const [selectedDeleteUser, setSelectedDeleteUser] = useState<Profile | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  // Estado de alteração de cargo (Role)
  const [roleLoadingId, setRoleLoadingId] = useState<string | null>(null);

  // Função para abrir modal de alteração de senha
  const openPasswordModal = (profile: Profile) => {
    setSelectedPasswordUser(profile);
    setNewPassword("");
    setRequirePasswordChange(true);
    setPasswordError("");
    setPasswordSuccess("");
    setCopied(false);
  };

  const closePasswordModal = () => {
    setSelectedPasswordUser(null);
    setNewPassword("");
    setPasswordError("");
    setPasswordSuccess("");
  };

  // Gerar senha aleatória forte
  const generateRandomPassword = () => {
    const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%*";
    let tempPassword = "";
    for (let i = 0; i < 10; i++) {
      tempPassword += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setNewPassword(tempPassword);
    setPasswordError("");
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPasswordUser) return;
    setPasswordLoading(true);
    setPasswordError("");
    setPasswordSuccess("");

    const res = await changeUserPasswordAction(
      selectedPasswordUser.id, 
      newPassword, 
      requirePasswordChange
    );

    if (res.error) {
      setPasswordError(res.error);
    } else {
      setPasswordSuccess("Senha alterada com sucesso!");
    }
    setPasswordLoading(false);
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(newPassword);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Função para abrir modal de exclusão
  const openDeleteModal = (profile: Profile) => {
    setSelectedDeleteUser(profile);
    setDeleteError("");
  };

  const closeDeleteModal = () => {
    if (deleteLoading) return;
    setSelectedDeleteUser(null);
    setDeleteError("");
  };

  const handleConfirmDelete = async () => {
    if (!selectedDeleteUser) return;
    setDeleteLoading(true);
    setDeleteError("");

    const res = await deleteUserAction(selectedDeleteUser.id);
    if (res.error) {
      setDeleteError(res.error);
      setDeleteLoading(false);
    } else {
      setDeleteLoading(false);
      setSelectedDeleteUser(null);
    }
  };

  // Alteração de Cargo (Promover/Rebaixar)
  const handleRoleChange = async (targetId: string, currentRole: string) => {
    setRoleLoadingId(targetId);
    const targetRole = currentRole === "ADMIN" ? "SUPER_ADMIN" : "ADMIN";
    await changeRoleAction(targetId, targetRole);
    setRoleLoadingId(null);
  };

  return (
    <div className="glass-panel rounded-2xl p-6 border border-card-border lg:col-span-2">
      <h2 className="text-lg font-bold text-white flex items-center gap-2 mb-6">
        <Users className="h-5 w-5 text-brand-secondary" />
        Equipe Administrativa
      </h2>

      <div className="flex flex-col gap-3">
        {profiles?.map((p) => (
          <div
            key={p.id}
            className="flex items-center justify-between p-4 rounded-xl border border-card-border bg-black/20 hover:bg-[#161e2f]/40 transition-all duration-200"
          >
            <div className="flex items-center gap-4">
              <div
                className={`h-10 w-10 shrink-0 rounded-full flex items-center justify-center border text-xs font-bold shadow-md ${
                  p.role === "SUPER_ADMIN"
                    ? "bg-amber-500/20 border-amber-500/40 text-amber-500 shadow-amber-500/10"
                    : "bg-brand-primary/20 border-brand-primary/30 text-brand-primary shadow-brand-primary/10"
                }`}
              >
                {p.full_name?.substring(0, 2).toUpperCase() || "AD"}
              </div>
              <div>
                <p className="text-sm font-bold text-gray-200 flex items-center gap-2">
                  {p.full_name || "Usuário"}
                  {p.id === currentUserId && (
                    <span className="text-[10px] bg-white/10 text-white px-2 py-0.5 rounded-full border border-white/20">
                      Você
                    </span>
                  )}
                </p>
                <p className="text-xs text-gray-400 font-mono mt-0.5">
                  Membro desde {new Date(p.created_at).toLocaleDateString("pt-BR")}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span
                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-md border ${
                  p.role === "SUPER_ADMIN"
                    ? "bg-amber-500/10 text-amber-500 border-amber-500/30"
                    : "bg-gray-500/10 text-gray-400 border-gray-500/30"
                }`}
              >
                {p.role}
              </span>

              <span
                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-md border ${
                  p.is_active !== false
                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                    : "bg-red-500/10 text-red-400 border-red-500/30"
                }`}
              >
                {p.is_active !== false ? "Ativo" : "Desativado"}
              </span>

              {isSuperAdmin && p.id !== currentUserId && (
                <div className="flex items-center gap-1 border-l border-card-border pl-3 ml-1">
                  {/* Botão de Permissões Granulares */}
                  <button
                    type="button"
                    onClick={() => setSelectedPermissionUser(p)}
                    className="p-2 rounded-lg border border-transparent hover:bg-purple-500/20 hover:text-purple-400 hover:border-purple-500/30 text-gray-400 transition-all"
                    title="Permissões por Software"
                  >
                    <Shield className="h-4 w-4" />
                  </button>

                  {/* Botão de Ativar / Desativar */}
                  <button
                    type="button"
                    disabled={statusLoadingId === p.id}
                    onClick={() => handleToggleActive(p)}
                    className={`p-2 rounded-lg border border-transparent transition-all disabled:opacity-50 ${
                      p.is_active !== false
                        ? "hover:bg-red-500/20 hover:text-red-400 hover:border-red-500/30 text-gray-400"
                        : "hover:bg-emerald-500/20 hover:text-emerald-400 hover:border-emerald-500/30 text-gray-400"
                    }`}
                    title={p.is_active !== false ? "Desativar Administrador" : "Ativar Administrador"}
                  >
                    {statusLoadingId === p.id ? (
                      <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin inline-block" />
                    ) : p.is_active !== false ? (
                      <PowerOff className="h-4 w-4 text-red-400" />
                    ) : (
                      <Power className="h-4 w-4 text-emerald-400" />
                    )}
                  </button>
                  {/* Botão de Promover/Rebaixar */}
                  <button
                    type="button"
                    disabled={roleLoadingId === p.id}
                    onClick={() => handleRoleChange(p.id, p.role)}
                    className="p-2 rounded-lg border border-transparent hover:bg-white/10 text-gray-400 hover:text-white transition-all disabled:opacity-50"
                    title={
                      p.role === "ADMIN"
                        ? "Promover a SUPER_ADMIN"
                        : "Rebaixar para ADMIN"
                    }
                  >
                    {roleLoadingId === p.id ? (
                      <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin inline-block" />
                    ) : p.role === "ADMIN" ? (
                      <ArrowUpCircle className="h-4 w-4 text-emerald-400 hover:text-emerald-300" />
                    ) : (
                      <ArrowDownCircle className="h-4 w-4 text-amber-400 hover:text-amber-300" />
                    )}
                  </button>

                  {/* Botão de Alterar Senha */}
                  <button
                    type="button"
                    onClick={() => openPasswordModal(p)}
                    className="p-2 rounded-lg border border-transparent hover:bg-brand-primary/20 hover:text-brand-primary hover:border-brand-primary/30 text-gray-400 transition-all"
                    title="Alterar Senha do Administrador"
                  >
                    <KeyRound className="h-4 w-4" />
                  </button>

                  {/* Botão de Excluir */}
                  <button
                    type="button"
                    onClick={() => openDeleteModal(p)}
                    className="p-2 rounded-lg border border-transparent hover:bg-red-500/20 hover:text-red-500 hover:border-red-500/30 text-gray-400 transition-all"
                    title="Excluir Usuário"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}

              {!isSuperAdmin && (
                <span title="Sem permissão para alterar" className="ml-2">
                  <ShieldCheck className="h-4 w-4 text-gray-600" />
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* MODAL DE ALTERAÇÃO DE SENHA */}
      {selectedPasswordUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="glass-panel glass-card w-full max-w-md rounded-3xl border border-white/10 p-6 shadow-2xl relative animate-in zoom-in-95 duration-200">
            <button
              type="button"
              onClick={closePasswordModal}
              className="absolute right-5 top-5 p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3 mb-6">
              <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-brand-primary to-brand-secondary flex items-center justify-center shadow-lg shadow-brand-primary/20">
                <KeyRound className="h-6 w-6 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white leading-tight">
                  Alterar Senha
                </h3>
                <p className="text-xs text-gray-400">
                  {selectedPasswordUser.full_name} ({selectedPasswordUser.role})
                </p>
              </div>
            </div>

            {passwordError && (
              <div className="flex items-start gap-2 p-3 mb-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-xs">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{passwordError}</span>
              </div>
            )}

            {passwordSuccess && (
              <div className="flex flex-col gap-3 p-4 mb-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                  <span>{passwordSuccess}</span>
                </div>
                {newPassword && (
                  <div className="flex items-center gap-2 bg-black/40 p-2.5 rounded-lg border border-emerald-500/20">
                    <code className="text-sm font-mono font-bold flex-1 text-white truncate">
                      {newPassword}
                    </code>
                    <button
                      type="button"
                      onClick={copyToClipboard}
                      className="p-1.5 bg-white/5 hover:bg-white/10 rounded-md transition-colors"
                      title="Copiar senha"
                    >
                      {copied ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <Copy className="h-4 w-4 text-gray-300" />
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-gray-300">
                    Nova Senha
                  </label>
                  <button
                    type="button"
                    onClick={generateRandomPassword}
                    className="text-xs text-brand-primary hover:text-white font-semibold flex items-center gap-1 transition-colors"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Gerar Aleatória
                  </button>
                </div>
                <input
                  required
                  type="text"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="block w-full rounded-xl border border-card-border bg-[#090d16] px-4 py-3 text-sm text-white focus:border-brand-primary focus:outline-none transition-all font-mono"
                />
              </div>

              {/* Toggle: Redefinir no Próximo Acesso vs Permanente */}
              <div className="flex flex-col gap-2 p-3.5 rounded-xl bg-black/30 border border-white/5">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                  Tipo de Senha
                </p>

                <label
                  className={`flex items-center gap-3 p-2.5 rounded-xl border cursor-pointer transition-all ${
                    requirePasswordChange
                      ? "bg-brand-primary/10 border-brand-primary/30 text-brand-primary"
                      : "border-transparent text-gray-400 hover:bg-white/5"
                  }`}
                >
                  <input
                    type="radio"
                    className="sr-only"
                    checked={requirePasswordChange}
                    onChange={() => setRequirePasswordChange(true)}
                  />
                  <RefreshCw className="h-4 w-4 shrink-0" />
                  <div className="flex flex-col">
                    <span className="text-xs font-bold">
                      Redefinir no Próximo Acesso
                    </span>
                    <span className="text-[10px] text-gray-400 leading-tight">
                      O usuário será obrigado a cadastrar sua própria senha ao logar
                    </span>
                  </div>
                </label>

                <label
                  className={`flex items-center gap-3 p-2.5 rounded-xl border cursor-pointer transition-all ${
                    !requirePasswordChange
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                      : "border-transparent text-gray-400 hover:bg-white/5"
                  }`}
                >
                  <input
                    type="radio"
                    className="sr-only"
                    checked={!requirePasswordChange}
                    onChange={() => setRequirePasswordChange(false)}
                  />
                  <Lock className="h-4 w-4 shrink-0" />
                  <div className="flex flex-col">
                    <span className="text-xs font-bold">Senha Permanente</span>
                    <span className="text-[10px] text-gray-400 leading-tight">
                      O usuário poderá utilizar esta senha indefinidamente
                    </span>
                  </div>
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closePasswordModal}
                  className="px-4 py-2.5 rounded-xl border border-card-border bg-white/5 hover:bg-white/10 text-xs font-bold text-gray-300 transition-colors"
                >
                  Fechar
                </button>
                <button
                  type="submit"
                  disabled={passwordLoading}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-brand-primary to-brand-secondary hover:from-brand-primary-hover hover:to-brand-secondary text-xs font-bold text-white shadow-lg shadow-brand-primary/20 transition-all disabled:opacity-50 flex items-center gap-2"
                >
                  {passwordLoading ? (
                    <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    "Salvar Alterações"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO PERSONALIZADO */}
      {selectedDeleteUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="glass-panel glass-card w-full max-w-md rounded-3xl border border-red-500/20 p-6 shadow-2xl relative animate-in zoom-in-95 duration-200">
            <button
              type="button"
              disabled={deleteLoading}
              onClick={closeDeleteModal}
              className="absolute right-5 top-5 p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-50"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="h-12 w-12 rounded-2xl bg-red-500/20 border border-red-500/30 flex items-center justify-center text-red-500 shrink-0">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white leading-tight">
                  Excluir Administrador
                </h3>
                <p className="text-xs text-red-400 font-semibold">
                  Atenção: Ação irreversível
                </p>
              </div>
            </div>

            <p className="text-sm text-gray-300 mb-6 leading-relaxed">
              Tem certeza que deseja DELETAR o usuário{" "}
              <strong className="text-white font-bold">
                {selectedDeleteUser.full_name}
              </strong>
              ? Essa ação não pode ser desfeita e todo o acesso administrativo
              desta conta será revogado imediatamente.
            </p>

            {deleteError && (
              <div className="flex items-start gap-2 p-3 mb-6 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                disabled={deleteLoading}
                onClick={closeDeleteModal}
                className="px-4 py-2.5 rounded-xl border border-card-border bg-white/5 hover:bg-white/10 text-xs font-bold text-gray-300 transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleteLoading}
                onClick={handleConfirmDelete}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white shadow-lg shadow-red-600/30 transition-all disabled:opacity-50 flex items-center gap-2"
              >
                {deleteLoading ? (
                  <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <Trash2 className="h-4 w-4" />
                    Sim, Deletar
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE PERMISSÕES GRANULARES */}
      {selectedPermissionUser && (
        <PermissionModal
          isOpen={!!selectedPermissionUser}
          onClose={() => setSelectedPermissionUser(null)}
          userProfile={selectedPermissionUser}
          products={products}
          initialPermissions={allPermissions.filter(perm => perm.profile_id === selectedPermissionUser.id)}
          onSave={handleSavePermissions}
        />
      )}
    </div>
  );
}
