import React from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { requirePermission } from "@/utils/security/permissions";
import { ImportPage } from "@/components/import/ImportPage";
import { ShieldAlert } from "lucide-react";

export default async function WorkspaceImportPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    notFound();
  }

  const { data: product } = await supabase
    .from("software_products")
    .select("*")
    .eq("slug", slug)
    .single();

  if (!product) {
    notFound();
  }

  const importCheck = await requirePermission({
    permission: "IMPORT_LICENSES",
    softwareProductId: product.id
  });

  if (!importCheck.authorized) {
    return (
      <div className="glass-panel rounded-2xl p-8 max-w-md mx-auto text-center border border-red-500/30">
        <ShieldAlert className="h-12 w-12 text-red-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-white mb-2">Acesso Negado</h2>
        <p className="text-sm text-gray-400">
          Você não possui a permissão <span className="text-red-400 font-mono">IMPORT_LICENSES</span> para executar importação de planilhas neste software.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ImportPage initialSoftwareId={product.id} lockedScope="SOFTWARE" />
    </div>
  );
}
