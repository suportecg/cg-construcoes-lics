"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import {
  AssignmentModel,
  DurationType,
  RenewalType,
} from "@/types/licensing";
import { requirePermission } from "@/utils/security/permissions";

const MAGIC_DATE = "2099-12-31";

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

export interface UniversalLicensePayload {
  id?: string;
  name: string;
  software_product_id: string;
  account_email?: string;
  account_password?: string;
  slots_total?: number;
  expiration_date?: string | null;
  activation_date?: string | null;
  package_type?: string;
  purchase_date?: string | null;
  duration_type: DurationType;
  renewal_type: RenewalType;
  billing_cycle?: string;
  billing_amount?: number | null;
  billing_currency?: string;
  card_last4?: string;
  card_exp_month?: number | null;
  card_exp_year?: number | null;
  serial_number?: string;
  organization_unit?: string;
  observations?: string;
  metadata?: Record<string, unknown>;
  initial_employee_id?: string;
}

function normalizeBillingCycle(cycle?: string | null): string | null {
  if (!cycle) return null;
  const upper = cycle.toUpperCase().trim();
  if (upper === "ANUAL" || upper === "ANNUAL") return "ANNUAL";
  if (upper === "MENSAL" || upper === "MONTHLY") return "MONTHLY";
  if (upper === "VITALICIO" || upper === "VITALÍCIO" || upper === "ONE_TIME" || upper === "PAGAMENTO_UNICO") return "ONE_TIME";
  if (upper === "NOT_APPLICABLE" || upper === "NAO_APLICAVEL" || upper === "NÃO APLICÁVEL") return "NOT_APPLICABLE";
  if (["ANNUAL", "MONTHLY", "ONE_TIME", "OTHER", "NOT_APPLICABLE"].includes(upper)) return upper;
  return "OTHER";
}

/**
 * Cadastra ou atualiza uma licença universal no sistema
 */
export async function saveUniversalLicenseAction(
  payload: UniversalLicensePayload
): Promise<ActionResponse> {
  const auth = await checkAdminAuth();
  if (!auth.authorized || !auth.supabase) {
    return { success: false, error: auth.error };
  }

  const nameClean = payload.name.trim();
  if (!nameClean) {
    return { success: false, error: "O nome ou identificação da licença é obrigatório." };
  }

  if (!payload.software_product_id) {
    return { success: false, error: "Selecione o software correspondente." };
  }

  const permNeeded = payload.id ? "EDIT_LICENSE" : "CREATE_LICENSE";
  const permCheck = await requirePermission({
    permission: permNeeded,
    softwareProductId: payload.software_product_id
  });
  if (!permCheck.authorized) {
    return { success: false, error: permCheck.error };
  }

  // Busca produto para obter modelo de atribuição e slug
  const { data: product, error: prodErr } = await auth.supabase
    .from("software_products")
    .select("id, name, slug, assignment_model, default_duration_type, is_active")
    .eq("id", payload.software_product_id)
    .single();

  if (prodErr || !product) {
    return { success: false, error: "Produto de software inválido ou não encontrado." };
  }

  // Validação de produto inativo na criação
  if (!payload.id && !product.is_active) {
    return {
      success: false,
      error: `O software '${product.name}' está inativo no catálogo e não pode receber novas licenças.`,
    };
  }

  // Tratar datas conforme renewal_type e duration_type
  let finalExpirationDate: string = payload.expiration_date || MAGIC_DATE;
  if (payload.duration_type === "PERPETUAL" || payload.duration_type === "NO_EXPIRATION") {
    finalExpirationDate = MAGIC_DATE;
  } else if (payload.renewal_type === "AUTOMATIC_CARD") {
    // Preservação da regra histórica 2099 para renovação por cartão
    finalExpirationDate = payload.expiration_date && payload.expiration_date.startsWith("2099")
      ? payload.expiration_date
      : MAGIC_DATE;
  }

  // Validação dos campos personalizados obrigatórios ativos
  const { data: customFields } = await auth.supabase
    .from("software_product_fields")
    .select("field_key, label, is_required, is_active")
    .eq("software_product_id", payload.software_product_id)
    .eq("is_active", true);

  const incomingMeta = payload.metadata || {};
  if (customFields) {
    for (const cf of customFields) {
      if (cf.is_required) {
        const val = incomingMeta[cf.field_key];
        if (val === undefined || val === null || String(val).trim() === "") {
          return {
            success: false,
            error: `O campo personalizado obrigatório '${cf.label}' não foi preenchido.`,
          };
        }
      }
    }
  }

  const isMultiSlot = product.assignment_model === "MULTI_SLOT";
  const slotsTotal = isMultiSlot ? Math.max(1, Number(payload.slots_total) || 1) : 1;

  if (payload.id) {
    // == MODO EDIÇÃO ==
    const { data: currentSub, error: curErr } = await auth.supabase
      .from("subscriptions")
      .select("*")
      .eq("id", payload.id)
      .single();

    if (curErr || !currentSub) {
      return { success: false, error: "Licença original não encontrada." };
    }

    // Regra 17: Não permitir reduzir slots_total abaixo da quantidade atual de assignments
    if (isMultiSlot) {
      const { count, error: countErr } = await auth.supabase
        .from("assignments")
        .select("id", { count: "exact", head: true })
        .eq("subscription_id", payload.id);

      const assignCount = countErr ? 0 : (count || 0);
      if (slotsTotal < assignCount) {
        return {
          success: false,
          error: `Não é possível reduzir para ${slotsTotal} vagas pois já existem ${assignCount} colaboradores atribuídos a esta conta.`,
        };
      }
    }

    // Mesclagem segura de metadados: preserva chaves de campos antigos/desativados que não foram enviados
    const existingMeta = (currentSub.metadata as Record<string, unknown>) || {};
    const mergedMetadata = { ...existingMeta, ...incomingMeta };

    const updateData: Record<string, unknown> = {
      name: nameClean,
      software_product_id: payload.software_product_id,
      slots_total: slotsTotal,
      duration_type: payload.duration_type,
      renewal_type: payload.renewal_type,
      billing_currency: payload.billing_currency || "BRL",
      metadata: mergedMetadata,
    };

    if (payload.account_email !== undefined) {
      updateData.account_email = payload.account_email || `licenca.${Date.now()}@licencecontrol.local`;
    }
    if (payload.account_password !== undefined && payload.account_password.trim() !== "") {
      updateData.account_password = payload.account_password;
    }
    if (finalExpirationDate !== undefined) updateData.expiration_date = finalExpirationDate;
    if (payload.activation_date !== undefined) updateData.activation_date = payload.activation_date || null;
    if (payload.package_type !== undefined) updateData.package_type = payload.package_type || null;
    if (payload.purchase_date !== undefined) {
      updateData.purchase_date = payload.purchase_date || currentSub.purchase_date || new Date().toISOString().split("T")[0];
    }
    if (payload.billing_cycle !== undefined) {
      updateData.billing_cycle = normalizeBillingCycle(payload.billing_cycle);
    }
    if (payload.billing_amount !== undefined) updateData.billing_amount = payload.billing_amount || null;
    if (payload.card_last4 !== undefined) updateData.card_last4 = payload.card_last4 || null;
    if (payload.card_exp_month !== undefined) updateData.card_exp_month = payload.card_exp_month || null;
    if (payload.card_exp_year !== undefined) updateData.card_exp_year = payload.card_exp_year || null;
    if (payload.serial_number !== undefined) updateData.serial_number = payload.serial_number || null;
    if (payload.organization_unit !== undefined) updateData.organization_unit = payload.organization_unit || null;
    if (payload.observations !== undefined) updateData.observations = payload.observations || null;

    const { data: updated, error: updateErr } = await auth.supabase
      .from("subscriptions")
      .update(updateData)
      .eq("id", payload.id)
      .select()
      .single();

    if (updateErr) {
      console.error("Erro ao atualizar licença universal:", updateErr);
      return { success: false, error: "Erro ao atualizar a licença no banco de dados." };
    }

    revalidatePath("/manage");
    revalidatePath("/");
    return {
      success: true,
      message: `Licença '${nameClean}' atualizada com sucesso!`,
      data: updated,
    };
  } else {
    // == MODO CRIAÇÃO ==
    const insertData: Record<string, unknown> = {
      name: nameClean,
      software_product_id: payload.software_product_id,
      account_email: payload.account_email || `licenca.${Date.now()}@licencecontrol.local`,
      account_password: payload.account_password || null,
      slots_total: slotsTotal,
      expiration_date: finalExpirationDate,
      activation_date: payload.activation_date || null,
      package_type: payload.package_type || null,
      purchase_date: payload.purchase_date || new Date().toISOString().split("T")[0],
      duration_type: payload.duration_type,
      renewal_type: payload.renewal_type,
      billing_cycle: normalizeBillingCycle(payload.billing_cycle),
      billing_amount: payload.billing_amount || null,
      billing_currency: payload.billing_currency || "BRL",
      card_last4: payload.card_last4 || null,
      card_exp_month: payload.card_exp_month || null,
      card_exp_year: payload.card_exp_year || null,
      serial_number: payload.serial_number || null,
      organization_unit: payload.organization_unit || null,
      observations: payload.observations || null,
      metadata: incomingMeta,
    };

    const { data: created, error: insertErr } = await auth.supabase
      .from("subscriptions")
      .insert(insertData)
      .select()
      .single();

    if (insertErr || !created) {
      console.error("Erro ao criar licença universal:", insertErr);
      return { success: false, error: "Erro ao cadastrar a licença no banco de dados." };
    }

    // Processar atribuição inicial se um funcionário foi selecionado
    if (payload.initial_employee_id) {
      const { error: assignErr } = await auth.supabase.from("assignments").insert({
        subscription_id: created.id,
        employee_id: payload.initial_employee_id,
      });
      if (assignErr) {
        console.warn("Licença criada, mas falhou ao atribuir colaborador inicial:", assignErr);
      }
    }

    revalidatePath("/manage");
    revalidatePath("/");
    return {
      success: true,
      message: `Licença '${nameClean}' cadastrada com sucesso!`,
      data: created,
    };
  }
}

/**
 * Exclui uma licença de forma segura
 */
export async function deleteUniversalLicenseAction(id: string): Promise<ActionResponse> {
  const auth = await checkAdminAuth();
  if (!auth.authorized || !auth.supabase) {
    return { success: false, error: auth.error };
  }

  const { data: sub } = await auth.supabase
    .from("subscriptions")
    .select("software_product_id")
    .eq("id", id)
    .single();

  const permCheck = await requirePermission({
    permission: "DELETE_LICENSE",
    softwareProductId: sub?.software_product_id || "",
  });
  if (!permCheck.authorized) {
    return { success: false, error: permCheck.error };
  }

  const { error } = await auth.supabase.from("subscriptions").delete().eq("id", id);

  if (error) {
    console.error("Erro ao excluir licença:", error);
    return { success: false, error: "Erro ao excluir licença do sistema." };
  }

  revalidatePath("/manage");
  revalidatePath("/");
  return { success: true, message: "Licença excluída com sucesso!" };
}

/**
 * Atribui um colaborador a uma licença existente
 */
export async function assignUniversalLicenseAction(
  subscriptionId: string,
  employeeId: string
): Promise<ActionResponse> {
  const auth = await checkAdminAuth();
  if (!auth.authorized || !auth.supabase) {
    return { success: false, error: auth.error };
  }

  // Verifica subscription e produto
  const { data: sub, error: subErr } = await auth.supabase
    .from("subscriptions")
    .select("id, name, slots_total, software_product_id")
    .eq("id", subscriptionId)
    .single();

  if (subErr || !sub) {
    return { success: false, error: "Licença não encontrada." };
  }

  const permCheck = await requirePermission({
    permission: "ASSIGN_LICENSE",
    softwareProductId: sub.software_product_id,
  });
  if (!permCheck.authorized) {
    return { success: false, error: permCheck.error };
  }

  const { data: product } = await auth.supabase
    .from("software_products")
    .select("assignment_model")
    .eq("id", sub.software_product_id)
    .single();

  const model: AssignmentModel = product?.assignment_model || "MULTI_SLOT";

  // Busca atribuições existentes
  const { data: currentAssigns, error: assignErr } = await auth.supabase
    .from("assignments")
    .select("id, employee_id, employees(name)")
    .eq("subscription_id", subscriptionId);

  if (assignErr) {
    return { success: false, error: "Erro ao verificar atribuições da licença." };
  }

  if (model === "INDIVIDUAL") {
    // Regra 19: INDIVIDUAL permite máximo de 1 usuário. Se já existir, substitui.
    if (currentAssigns && currentAssigns.length > 0) {
      const oldAssign = currentAssigns[0];
      const { error: updateErr } = await auth.supabase
        .from("assignments")
        .update({ employee_id: employeeId })
        .eq("id", oldAssign.id);

      if (updateErr) {
        return { success: false, error: "Erro ao substituir colaborador na licença individual." };
      }

      revalidatePath("/manage");
      revalidatePath("/");
      return { success: true, message: "Colaborador atualizado com sucesso na licença individual!" };
    }
  } else if (model === "MULTI_SLOT") {
    // Regra 17 & 18: Se houver vaga "Sem usuário", substitui por reuso de slot
    const semUsuarioAssign = currentAssigns?.find((a) => {
      const emp = Array.isArray(a.employees) ? a.employees[0] : a.employees;
      return emp?.name === "Sem usuário";
    });

    if (semUsuarioAssign) {
      const { error: reuseErr } = await auth.supabase
        .from("assignments")
        .update({ employee_id: employeeId })
        .eq("id", semUsuarioAssign.id);

      if (reuseErr) {
        return { success: false, error: "Erro ao reatribuir slot da licença." };
      }

      revalidatePath("/manage");
      revalidatePath("/");
      return { success: true, message: "Licença atribuída ao colaborador reaproveitando vaga disponível!" };
    }

    // Verifica limite máximo de slots
    const maxSlots = sub.slots_total || 6;
    if ((currentAssigns?.length || 0) >= maxSlots) {
      return {
        success: false,
        error: `Esta licença atingiu a capacidade total de ${maxSlots} slots alocados.`,
      };
    }
  }

  // Nova atribuição
  const { error: insertErr } = await auth.supabase
    .from("assignments")
    .insert({ subscription_id: subscriptionId, employee_id: employeeId });

  if (insertErr) {
    return { success: false, error: "Erro ao atribuir colaborador à licença." };
  }

  revalidatePath("/manage");
  revalidatePath("/");
  return { success: true, message: "Licença atribuída com sucesso ao colaborador!" };
}

/**
 * Revoga uma atribuição de licença
 */
export async function revokeUniversalLicenseAction(assignmentId: string): Promise<ActionResponse> {
  const auth = await checkAdminAuth();
  if (!auth.authorized || !auth.supabase) {
    return { success: false, error: auth.error };
  }

  const { data: assignment } = await auth.supabase
    .from("assignments")
    .select("subscription_id, subscriptions(software_product_id)")
    .eq("id", assignmentId)
    .single();

  const softwareProductId = (assignment?.subscriptions as { software_product_id?: string })?.software_product_id;

  const permCheck = await requirePermission({
    permission: "ASSIGN_LICENSE",
    softwareProductId: softwareProductId || "",
  });
  if (!permCheck.authorized) {
    return { success: false, error: permCheck.error };
  }

  const { error } = await auth.supabase.from("assignments").delete().eq("id", assignmentId);

  if (error) {
    return { success: false, error: "Erro ao revogar atribuição." };
  }

  revalidatePath("/manage");
  revalidatePath("/");
  return { success: true, message: "Atribuição revogada com sucesso!" };
}
