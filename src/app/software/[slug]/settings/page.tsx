import React from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { requirePermission } from "@/utils/security/permissions";
import { WorkspaceSettingsClient } from "@/components/workspace/WorkspaceSettingsClient";
import { ShieldAlert } from "lucide-react";

export default async function WorkspaceSettingsPage({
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

  const settingsCheck = await requirePermission({
    permission: "MANAGE_SOFTWARE_SETTINGS",
    softwareProductId: product.id
  });

  if (!settingsCheck.authorized) {
    return (
      <div className="glass-panel rounded-2xl p-8 max-w-md mx-auto text-center border border-red-500/30">
        <ShieldAlert className="h-12 w-12 text-red-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-white mb-2">Acesso Negado</h2>
        <p className="text-sm text-gray-400">
          Você não possui a permissão <span className="text-red-400 font-mono">MANAGE_SOFTWARE_SETTINGS</span> para alterar parâmetros ou campos personalizados neste software.
        </p>
      </div>
    );
  }

  return <WorkspaceSettingsClient product={product} />;
}
