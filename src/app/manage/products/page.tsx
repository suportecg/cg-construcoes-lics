import React from "react";
import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { getSoftwareProductsWithCount } from "@/utils/licensing/queries";
import { CatalogList } from "@/components/admin/catalog/CatalogList";
import { ShieldAlert, Boxes } from "lucide-react";

export const metadata = {
  title: "Catálogo de Softwares | LicenceControl",
  description: "Administração do catálogo de softwares corporativos e modelos de licenciamento",
};

export default async function ManageProductsPage() {
  const supabase = await createClient();

  // 1. Verificar Autenticação
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  // 2. Verificar Permissão (RBAC: ADMIN ou SUPER_ADMIN)
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .single();

  const isAuthorized =
    profile?.role === "ADMIN" || profile?.role === "SUPER_ADMIN";

  if (!isAuthorized) {
    return (
      <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 flex flex-col items-center justify-center text-center">
        <div className="h-16 w-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500 mb-4 shadow-xl">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <h1 className="text-2xl font-bold text-white">Acesso Restrito</h1>
        <p className="mt-2 text-sm text-gray-400 max-w-md">
          O gerenciamento do Catálogo de Softwares é reservado a usuários com perfil de{" "}
          <strong className="text-white">Administrador</strong> ou{" "}
          <strong className="text-white">Super Administrador</strong>.
        </p>
      </div>
    );
  }

  // 3. Buscar os softwares e o número de licenças associadas eficientemente
  const productsWithCount = await getSoftwareProductsWithCount(supabase);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 flex-1 flex flex-col gap-8">
      {/* Header da Página */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-brand-primary font-semibold text-xs uppercase tracking-wider mb-1">
            <Boxes className="h-4 w-4" />
            <span>Gestão Multisoftware — Etapa 2</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Catálogo de Softwares
          </h1>
          <p className="mt-1 text-sm text-gray-400 max-w-2xl">
            Cadastre e administre os softwares utilizados pela empresa, configure ícones,
            paletas de cores, modelos de atribuição e defina campos personalizados para cada produto.
          </p>
        </div>
      </div>

      {/* Interface do Catálogo (Client Component) */}
      <CatalogList initialProducts={productsWithCount} />
    </div>
  );
}
