import React from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { requirePermission } from "@/utils/security/permissions";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import Link from "next/link";

export default async function WorkspaceLayout({
  children,
  params
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  // 1. Buscar software pelo slug
  const { data: product } = await supabase
    .from("software_products")
    .select("id, name, slug, assignment_model, color_key, icon_key, is_active")
    .eq("slug", slug)
    .single();

  if (!product || !product.is_active) {
    notFound();
  }

  // 2. Verificar permissão de visualização do workspace
  const authCheck = await requirePermission({
    permission: "VIEW_WORKSPACE",
    softwareProductId: product.id
  });

  if (!authCheck.authorized) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4">
        <div className="glass-panel rounded-2xl p-8 max-w-md w-full text-center border border-red-500/30">
          <div className="h-14 w-14 bg-red-500/20 border border-red-500/40 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold text-white mb-2">Acesso Restrito ao Workspace</h1>
          <p className="text-sm text-gray-400 mb-6">
            Você não possui a permissão <span className="text-red-400 font-mono">VIEW_WORKSPACE</span> para o software <strong>{product.name}</strong>.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-white font-semibold text-sm transition-all shadow-lg shadow-brand-primary/20"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao Dashboard Geral
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[var(--background)] p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
      {children}
    </div>
  );
}

