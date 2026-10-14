import React from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { requirePermission, hasPermission } from "@/utils/security/permissions";
import { WorkspaceAssignmentsClient } from "@/components/workspace/WorkspaceAssignmentsClient";
import { ShieldAlert } from "lucide-react";

export default async function WorkspaceAssignmentsPage({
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

  const viewCheck = await requirePermission({
    permission: "VIEW_LICENSES",
    softwareProductId: product.id
  });

  if (!viewCheck.authorized) {
    return (
      <div className="glass-panel rounded-2xl p-8 max-w-md mx-auto text-center border border-red-500/30">
        <ShieldAlert className="h-12 w-12 text-red-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-white mb-2">Acesso Negado</h2>
        <p className="text-sm text-gray-400">
          Você não possui permissão para visualizar atribuições em <strong>{product.name}</strong>.
        </p>
      </div>
    );
  }

  const [canAssign, canViewCredentials] = await Promise.all([
    hasPermission(user.id, "ASSIGN_LICENSE", product.id),
    hasPermission(user.id, "VIEW_CREDENTIALS", product.id)
  ]);

  const { data: fieldsData } = await supabase
    .from("software_product_fields")
    .select("*")
    .eq("software_product_id", product.id)
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("label", { ascending: true });

  const fields = fieldsData || [];

  return (
    <WorkspaceAssignmentsClient
      product={product}
      fields={fields}
      canAssign={canAssign}
      canViewCredentials={canViewCredentials}
    />
  );
}
