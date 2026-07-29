import React from "react";
import { createClient } from "@/utils/supabase/server";
import { InviteForm } from "./InviteForm";
import { AdminList } from "./AdminList";
import { DangerZoneButton } from "@/components/admin/DangerZoneButton";

export default async function ManageUsersPage() {
  const supabase = await createClient();
  
  // 1. Verificar Autenticação
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  // 2. Verificar Role (RBAC) do usuário logado
  const { data: profile } = await supabase.from("profiles").select("role, full_name").eq("id", user.id).single();
  const isSuperAdmin = profile?.role === 'SUPER_ADMIN';

  // 3. Buscar todos os usuários (Perfis)
  const { data: profiles } = await supabase.from("profiles").select("*").order("created_at", { ascending: false });

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 flex-1 flex flex-col gap-8">
      
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          Contas Administrativas
        </h1>
        <p className="mt-1 text-sm text-gray-400">
          Gerencie o acesso interno da equipe ao painel de controle e credenciais de login.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <InviteForm />
        
        <AdminList 
          profiles={profiles || []} 
          currentUserId={user.id} 
          isSuperAdmin={isSuperAdmin} 
        />
      </div>
      
      {isSuperAdmin && (
        <DangerZoneButton />
      )}
    </div>
  );
}
