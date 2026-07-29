"use server";

import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { revalidatePath } from "next/cache";

export async function inviteUserAction(email: string, fullName: string, generatePassword: boolean) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Não autenticado." };
  
  const adminClient = createAdminClient();
  
  if (generatePassword) {
    // Gerar senha aleatória segura (Letras, números e caracteres especiais)
    const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%*";
    let tempPassword = "";
    for (let i = 0; i < 10; i++) tempPassword += chars.charAt(Math.floor(Math.random() * chars.length));

    // Criar usuário forçando confirmação de e-mail e injetando a marca d'água de senha temporária
    const { data, error } = await adminClient.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true, // Ignora o limite de e-mail do Supabase!
      user_metadata: {
        full_name: fullName,
        requires_password_change: true
      }
    });

    if (error) return { error: error.message };
    
    revalidatePath("/manage/users");
    return { success: true, tempPassword };
  } else {
    // Envio tradicional de e-mail de convite
    const { error } = await adminClient.auth.admin.inviteUserByEmail(email, {
      data: { full_name: fullName }
    });

    if (error) return { error: error.message };
    
    revalidatePath("/manage/users");
    return { success: true };
  }
}

export async function deleteUserAction(targetId: string) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Não autenticado." };

    const { data: currentProfile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
    if (currentProfile?.role !== 'SUPER_ADMIN') {
      return { error: "Sem permissão para deletar administradores." };
    }

    if (targetId === user.id) {
      return { error: "Você não pode deletar a si mesmo." };
    }

    const adminClient = createAdminClient();

    // 1. Apagar da tabela profiles primeiro para garantir a remoção na listagem
    const { error: profileError } = await adminClient.from("profiles").delete().eq("id", targetId);
    if (profileError) {
      console.error("Erro ao deletar perfil em profiles:", profileError);
    }

    // 2. Deleta de auth.users via adminClient
    const { error } = await adminClient.auth.admin.deleteUser(targetId);
    if (error) {
      return { error: "Falha ao deletar credencial do usuário: " + error.message };
    }

    revalidatePath("/manage/users");
    return { success: true };
  } catch (err: any) {
    return { error: err.message || "Erro inesperado ao deletar administrador." };
  }
}

export async function changeUserPasswordAction(targetId: string, newPassword: string, requirePasswordChange: boolean) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Não autenticado." };

    const { data: currentProfile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
    if (currentProfile?.role !== 'SUPER_ADMIN') {
      return { error: "Sem permissão para alterar senha de administradores." };
    }

    if (newPassword.length < 6) {
      return { error: "A senha deve ter pelo menos 6 caracteres." };
    }

    const adminClient = createAdminClient();

    // 1. Buscar metadados existentes para não sobrescrever o full_name
    const { data: userData, error: fetchError } = await adminClient.auth.admin.getUserById(targetId);
    if (fetchError || !userData?.user) {
      return { error: "Usuário não encontrado." };
    }

    const existingMetadata = userData.user.user_metadata || {};

    // 2. Atualizar a senha e a diretiva de redefinição
    const { error: updateError } = await adminClient.auth.admin.updateUserById(targetId, {
      password: newPassword,
      user_metadata: {
        ...existingMetadata,
        requires_password_change: requirePasswordChange
      }
    });

    if (updateError) {
      return { error: "Falha ao alterar senha: " + updateError.message };
    }

    revalidatePath("/manage/users");
    return { success: true };
  } catch (err: any) {
    return { error: err.message || "Erro inesperado ao alterar senha do usuário." };
  }
}

export async function changeRoleAction(targetId: string, newRole: string) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Não autenticado." };

    const { data: currentProfile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
    if (currentProfile?.role !== 'SUPER_ADMIN') {
      return { error: "Sem permissão para alterar cargo de administradores." };
    }

    const { error } = await supabase.from("profiles").update({ role: newRole }).eq("id", targetId);
    if (error) {
      return { error: "Falha ao alterar cargo: " + error.message };
    }

    revalidatePath("/manage/users");
    return { success: true };
  } catch (err: any) {
    return { error: err.message || "Erro inesperado ao alterar cargo." };
  }
}

