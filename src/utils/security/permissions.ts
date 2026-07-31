// ETAPA 6: WORKSPACES POR SOFTWARE E SISTEMA DE PERMISSÕES GRANULARES
// Serviço de autorização no servidor (Server-Side Authorization)

import { createClient } from "@/utils/supabase/server";
import { SoftwarePermissionKey, GlobalPermissionKey, PermissionKey } from "./constants";

export interface AuthCheckResult {
  authorized: boolean;
  error?: string;
  userId?: string;
  role?: string;
}

/**
 * Verifica no servidor se o usuário possui permissão para executar uma ação em um software específico.
 */
export async function requirePermission({
  permission,
  softwareProductId
}: {
  permission: SoftwarePermissionKey;
  softwareProductId: string;
}): Promise<AuthCheckResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { authorized: false, error: "Usuário não autenticado." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .single();

  if (!profile || profile.is_active === false) {
    return { authorized: false, error: "Acesso negado: Perfil inativo ou inexistente.", userId: user.id };
  }

  // SUPER_ADMIN sempre possui acesso total
  if (profile.role === "SUPER_ADMIN") {
    return { authorized: true, userId: user.id, role: profile.role };
  }

  // Verificar se possui a permissão no software ou de forma global
  const { data: perm } = await supabase
    .from("profile_permissions")
    .select("id")
    .eq("profile_id", user.id)
    .eq("permission_key", permission)
    .or(`software_product_id.eq.${softwareProductId},software_product_id.is.null`)
    .limit(1)
    .maybeSingle();

  if (!perm) {
    return {
      authorized: false,
      error: `Acesso negado: Permissão '${permission}' necessária para este software.`,
      userId: user.id,
      role: profile.role
    };
  }

  return { authorized: true, userId: user.id, role: profile.role };
}

/**
 * Verifica no servidor se o usuário possui uma permissão global.
 */
export async function requireGlobalPermission({
  permission
}: {
  permission: GlobalPermissionKey;
}): Promise<AuthCheckResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { authorized: false, error: "Usuário não autenticado." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .single();

  if (!profile || profile.is_active === false) {
    return { authorized: false, error: "Acesso negado: Perfil inativo ou inexistente.", userId: user.id };
  }

  // Permissões estritamente restritas a SUPER_ADMIN
  if (permission === "MANAGE_ADMIN_USERS" && profile.role !== "SUPER_ADMIN") {
    return {
      authorized: false,
      error: "Apenas SUPER_ADMIN pode gerenciar administradores e permissões.",
      userId: user.id,
      role: profile.role
    };
  }

  // SUPER_ADMIN possui acesso irrestrito
  if (profile.role === "SUPER_ADMIN") {
    return { authorized: true, userId: user.id, role: profile.role };
  }

  // Verificar na tabela profile_permissions por permissões globais
  const { data: perm } = await supabase
    .from("profile_permissions")
    .select("id")
    .eq("profile_id", user.id)
    .eq("permission_key", permission)
    .is("software_product_id", null)
    .limit(1)
    .maybeSingle();

  if (!perm) {
    return {
      authorized: false,
      error: `Acesso negado: Permissão global '${permission}' necessária.`,
      userId: user.id,
      role: profile.role
    };
  }

  return { authorized: true, userId: user.id, role: profile.role };
}

/**
 * Função utilitária para checar se o usuário possui uma permissão (booleano)
 */
export async function hasPermission(
  userId: string,
  permissionKey: PermissionKey,
  softwareProductId?: string
): Promise<boolean> {
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", userId)
    .single();

  if (!profile || profile.is_active === false) return false;
  if (profile.role === "SUPER_ADMIN") return true;

  const query = supabase
    .from("profile_permissions")
    .select("id")
    .eq("profile_id", userId)
    .eq("permission_key", permissionKey);

  if (softwareProductId) {
    query.or(`software_product_id.eq.${softwareProductId},software_product_id.is.null`);
  } else {
    query.is("software_product_id", null);
  }

  const { data: perm } = await query.limit(1).maybeSingle();
  return !!perm;
}

/**
 * Retorna todos os softwares ativos onde o perfil possui a permissão VIEW_WORKSPACE.
 */
export async function getAuthorizedWorkspaces(userId: string) {
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", userId)
    .single();

  if (!profile || profile.is_active === false) {
    return [];
  }

  const { data: allProducts } = await supabase
    .from("software_products")
    .select("*")
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (!allProducts) return [];

  // SUPER_ADMIN vê todos os softwares ativos
  if (profile.role === "SUPER_ADMIN") {
    return allProducts;
  }

  // Buscar todos os software_product_ids liberados por permissão VIEW_WORKSPACE
  const { data: perms } = await supabase
    .from("profile_permissions")
    .select("software_product_id")
    .eq("profile_id", userId)
    .eq("permission_key", "VIEW_WORKSPACE");

  if (!perms) return [];

  const authorizedIds = new Set(
    perms.map(p => p.software_product_id).filter((id): id is string => id !== null)
  );

  const hasGlobalView = perms.some(p => p.software_product_id === null);

  if (hasGlobalView) {
    return allProducts;
  }

  return allProducts.filter(p => authorizedIds.has(p.id));
}
