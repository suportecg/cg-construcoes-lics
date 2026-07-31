"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import {
  AssignmentModel,
  DurationType,
  RESERVED_FIELD_KEYS,
  SoftwareProductFieldType,
} from "@/types/licensing";
import { requirePermission, requireGlobalPermission } from "@/utils/security/permissions";

interface ActionResponse {
  success: boolean;
  message?: string;
  error?: string;
  data?: unknown;
}

/**
 * Verifica se o usuário autenticado é um ADMIN ou SUPER_ADMIN
 */
async function checkAdminAuth() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { authorized: false, error: "Usuário não autenticado." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, full_name, is_active")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || profile.is_active === false) {
    return { authorized: false, error: "Acesso negado: Perfil inativo ou inexistente." };
  }

  if (profile.role !== "ADMIN" && profile.role !== "SUPER_ADMIN") {
    return {
      authorized: false,
      error: "Permissão negada. Requer perfil ADMIN ou SUPER_ADMIN.",
    };
  }

  return { authorized: true, user, profile, supabase };
}

/**
 * Cria um novo produto de software no catálogo
 */
export async function createSoftwareProductAction(data: {
  name: string;
  slug: string;
  description?: string;
  icon_key?: string;
  color_key?: string;
  assignment_model: AssignmentModel;
  default_duration_type: DurationType;
  sort_order?: number;
}): Promise<ActionResponse> {
  const auth = await checkAdminAuth();
  if (!auth.authorized || !auth.supabase) {
    return { success: false, error: auth.error };
  }

  const permCheck = await requireGlobalPermission({ permission: "MANAGE_SOFTWARE_CATALOG" });
  if (!permCheck.authorized) {
    return { success: false, error: permCheck.error };
  }

  const nameClean = data.name.trim();
  const slugClean = data.slug
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "");

  if (!nameClean) {
    return { success: false, error: "O nome do software é obrigatório." };
  }

  if (!slugClean) {
    return { success: false, error: "O slug do software é obrigatório e deve ser em minúsculas." };
  }

  if (slugClean === "microsoft-365") {
    return {
      success: false,
      error: "O slug 'microsoft-365' é reservado ao produto padrão do sistema.",
    };
  }

  // Verificar se o slug já existe
  const { data: existing } = await auth.supabase
    .from("software_products")
    .select("id")
    .eq("slug", slugClean)
    .maybeSingle();

  if (existing) {
    return {
      success: false,
      error: `O slug '${slugClean}' já está cadastrado em outro software.`,
    };
  }

  const { data: created, error } = await auth.supabase
    .from("software_products")
    .insert({
      name: nameClean,
      slug: slugClean,
      description: data.description?.trim() || null,
      icon_key: data.icon_key || "globe",
      color_key: data.color_key || "blue",
      assignment_model: data.assignment_model,
      default_duration_type: data.default_duration_type,
      is_active: true,
      sort_order: data.sort_order ?? 0,
    })
    .select()
    .single();

  if (error) {
    console.error("Erro em createSoftwareProductAction:", error);
    return { success: false, error: "Erro ao criar software no catálogo." };
  }

  revalidatePath("/manage/products");
  revalidatePath("/manage");
  return { success: true, message: "Software adicionado com sucesso!", data: created };
}

/**
 * Atualiza um produto existente (protegendo o Microsoft 365 de alterações perigosas)
 */
export async function updateSoftwareProductAction(
  id: string,
  data: {
    name?: string;
    slug?: string;
    description?: string;
    icon_key?: string;
    color_key?: string;
    assignment_model?: AssignmentModel;
    default_duration_type?: DurationType;
    is_active?: boolean;
    sort_order?: number;
  }
): Promise<ActionResponse> {
  const auth = await checkAdminAuth();
  if (!auth.authorized || !auth.supabase) {
    return { success: false, error: auth.error };
  }

  const permCheck = await requirePermission({
    permission: "MANAGE_SOFTWARE_SETTINGS",
    softwareProductId: id,
  });
  if (!permCheck.authorized) {
    return { success: false, error: permCheck.error };
  }

  // Buscar o produto atual
  const { data: current, error: fetchErr } = await auth.supabase
    .from("software_products")
    .select("*")
    .eq("id", id)
    .single();

  if (fetchErr || !current) {
    return { success: false, error: "Produto de software não encontrado." };
  }

  const isM365 = current.slug === "microsoft-365";

  // Não permitir alterar o slug do Microsoft 365
  let newSlug = current.slug;
  if (data.slug && data.slug.trim()) {
    const slugClean = data.slug
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-]/g, "");

    if (isM365 && slugClean !== "microsoft-365") {
      return {
        success: false,
        error: "O slug do Microsoft 365 ('microsoft-365') é permanente e não pode ser alterado.",
      };
    }

    if (slugClean !== current.slug) {
      // Verificar se outro produto usa este slug
      const { data: slugExisting } = await auth.supabase
        .from("software_products")
        .select("id")
        .eq("slug", slugClean)
        .neq("id", id)
        .maybeSingle();

      if (slugExisting) {
        return {
          success: false,
          error: `O slug '${slugClean}' já está em uso por outro software.`,
        };
      }
      newSlug = slugClean;
    }
  }

  // Proteção contra desativação do Microsoft 365
  if (isM365 && data.is_active === false) {
    return {
      success: false,
      error: "O Microsoft 365 é o produto padrão da aplicação e não pode ser desativado.",
    };
  }

  const updatePayload: Record<string, unknown> = {};
  if (data.name !== undefined) updatePayload.name = data.name.trim();
  if (data.description !== undefined) updatePayload.description = data.description.trim() || null;
  if (data.icon_key !== undefined) updatePayload.icon_key = data.icon_key;
  if (data.color_key !== undefined) updatePayload.color_key = data.color_key;
  if (data.assignment_model !== undefined) updatePayload.assignment_model = data.assignment_model;
  if (data.default_duration_type !== undefined) updatePayload.default_duration_type = data.default_duration_type;
  if (data.is_active !== undefined) updatePayload.is_active = data.is_active;
  if (data.sort_order !== undefined) updatePayload.sort_order = data.sort_order;
  updatePayload.slug = newSlug;

  const { data: updated, error: updateErr } = await auth.supabase
    .from("software_products")
    .update(updatePayload)
    .eq("id", id)
    .select()
    .single();

  if (updateErr) {
    console.error("Erro em updateSoftwareProductAction:", updateErr);
    return { success: false, error: "Erro ao atualizar software." };
  }

  revalidatePath("/manage/products");
  revalidatePath("/manage");
  return { success: true, message: "Software atualizado com sucesso!", data: updated };
}

/**
 * Ativa ou desativa um software (exceto Microsoft 365)
 */
export async function toggleSoftwareProductActiveAction(
  id: string,
  isActive: boolean
): Promise<ActionResponse> {
  const auth = await checkAdminAuth();
  if (!auth.authorized || !auth.supabase) {
    return { success: false, error: auth.error };
  }

  const permCheck = await requirePermission({
    permission: "MANAGE_SOFTWARE_SETTINGS",
    softwareProductId: id,
  });
  if (!permCheck.authorized) {
    return { success: false, error: permCheck.error };
  }

  const { data: current, error: fetchErr } = await auth.supabase
    .from("software_products")
    .select("slug, name")
    .eq("id", id)
    .single();

  if (fetchErr || !current) {
    return { success: false, error: "Produto de software não encontrado." };
  }

  if (current.slug === "microsoft-365" && !isActive) {
    return {
      success: false,
      error: "O Microsoft 365 é o produto padrão e não pode ser desativado.",
    };
  }

  const { error: updateErr } = await auth.supabase
    .from("software_products")
    .update({ is_active: isActive })
    .eq("id", id);

  if (updateErr) {
    console.error("Erro ao alternar status do software:", updateErr);
    return { success: false, error: "Erro ao atualizar status do software." };
  }

  revalidatePath("/manage/products");
  revalidatePath("/manage");
  return {
    success: true,
    message: `Software ${isActive ? "ativado" : "desativado"} com sucesso!`,
  };
}

/**
 * Adiciona um campo personalizado a um produto de software
 */
export async function createProductFieldAction(data: {
  software_product_id: string;
  field_key: string;
  label: string;
  description?: string;
  field_type: SoftwareProductFieldType;
  is_required: boolean;
  sort_order?: number;
}): Promise<ActionResponse> {
  const auth = await checkAdminAuth();
  if (!auth.authorized || !auth.supabase) {
    return { success: false, error: auth.error };
  }

  const permCheck = await requirePermission({
    permission: "MANAGE_SOFTWARE_SETTINGS",
    softwareProductId: data.software_product_id,
  });
  if (!permCheck.authorized) {
    return { success: false, error: permCheck.error };
  }

  const labelClean = data.label.trim();
  const keyClean = data.field_key
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_]/g, "");

  if (!labelClean) {
    return { success: false, error: "O rótulo do campo (Label) é obrigatório." };
  }

  if (!keyClean) {
    return { success: false, error: "A chave do campo (field_key) é obrigatória." };
  }

  // Verificar se a chave está na lista reservada
  if (RESERVED_FIELD_KEYS.includes(keyClean)) {
    return {
      success: false,
      error: `A chave '${keyClean}' é reservada pelo sistema e não pode ser utilizada para campos personalizados.`,
    };
  }

  // Verificar se a chave já existe neste produto
  const { data: existing } = await auth.supabase
    .from("software_product_fields")
    .select("id")
    .eq("software_product_id", data.software_product_id)
    .eq("field_key", keyClean)
    .maybeSingle();

  if (existing) {
    return {
      success: false,
      error: `A chave '${keyClean}' já existe para este software. Escolha uma chave única.`,
    };
  }

  const { data: created, error } = await auth.supabase
    .from("software_product_fields")
    .insert({
      software_product_id: data.software_product_id,
      field_key: keyClean,
      label: labelClean,
      description: data.description?.trim() || null,
      field_type: data.field_type,
      is_required: data.is_required,
      sort_order: data.sort_order ?? 0,
      is_active: true,
    })
    .select()
    .single();

  if (error) {
    console.error("Erro em createProductFieldAction:", error);
    return { success: false, error: "Erro ao criar campo personalizado." };
  }

  revalidatePath("/manage/products");
  return { success: true, message: "Campo personalizado adicionado com sucesso!", data: created };
}

/**
 * Atualiza propriedades de um campo personalizado existente
 */
export async function updateProductFieldAction(
  id: string,
  data: {
    label?: string;
    description?: string;
    field_type?: SoftwareProductFieldType;
    is_required?: boolean;
    sort_order?: number;
    is_active?: boolean;
  }
): Promise<ActionResponse> {
  const auth = await checkAdminAuth();
  if (!auth.authorized || !auth.supabase) {
    return { success: false, error: auth.error };
  }

  const { data: existingField } = await auth.supabase
    .from("software_product_fields")
    .select("software_product_id")
    .eq("id", id)
    .single();

  const permCheck = await requirePermission({
    permission: "MANAGE_SOFTWARE_SETTINGS",
    softwareProductId: existingField?.software_product_id || undefined,
  });
  if (!permCheck.authorized) {
    return { success: false, error: permCheck.error };
  }

  const updatePayload: Record<string, unknown> = {};
  if (data.label !== undefined) updatePayload.label = data.label.trim();
  if (data.description !== undefined) updatePayload.description = data.description.trim() || null;
  if (data.field_type !== undefined) updatePayload.field_type = data.field_type;
  if (data.is_required !== undefined) updatePayload.is_required = data.is_required;
  if (data.sort_order !== undefined) updatePayload.sort_order = data.sort_order;
  if (data.is_active !== undefined) updatePayload.is_active = data.is_active;

  const { data: updated, error } = await auth.supabase
    .from("software_product_fields")
    .update(updatePayload)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    console.error("Erro em updateProductFieldAction:", error);
    return { success: false, error: "Erro ao atualizar campo personalizado." };
  }

  revalidatePath("/manage/products");
  return { success: true, message: "Campo personalizado atualizado!", data: updated };
}

/**
 * Ativa ou desativa um campo personalizado sem excluir dados históricos do JSONB
 */
export async function toggleProductFieldActiveAction(
  id: string,
  isActive: boolean
): Promise<ActionResponse> {
  const auth = await checkAdminAuth();
  if (!auth.authorized || !auth.supabase) {
    return { success: false, error: auth.error };
  }

  const { data: existingField } = await auth.supabase
    .from("software_product_fields")
    .select("software_product_id")
    .eq("id", id)
    .single();

  const permCheck = await requirePermission({
    permission: "MANAGE_SOFTWARE_SETTINGS",
    softwareProductId: existingField?.software_product_id || undefined,
  });
  if (!permCheck.authorized) {
    return { success: false, error: permCheck.error };
  }

  const { error } = await auth.supabase
    .from("software_product_fields")
    .update({ is_active: isActive })
    .eq("id", id);

  if (error) {
    console.error("Erro ao alterar status do campo:", error);
    return { success: false, error: "Erro ao alterar status do campo." };
  }

  revalidatePath("/manage/products");
  return {
    success: true,
    message: `Campo personalizado ${isActive ? "ativado" : "desativado"} com sucesso!`,
  };
}
