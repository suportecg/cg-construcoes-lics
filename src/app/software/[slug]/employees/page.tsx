import React from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { requirePermission, hasPermission } from "@/utils/security/permissions";
import { Users, UserCheck, ShieldAlert, Building2, Mail, Briefcase } from "lucide-react";
import Link from "next/link";

export default async function WorkspaceEmployeesPage({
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

  // 1. Verificar permissão para visualizar colaboradores/workspace
  const viewCheck = await requirePermission({
    permission: "VIEW_WORKSPACE",
    softwareProductId: product.id
  });

  if (!viewCheck.authorized) {
    return (
      <div className="glass-panel rounded-2xl p-8 max-w-md mx-auto text-center border border-red-500/30">
        <ShieldAlert className="h-12 w-12 text-red-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-white mb-2">Acesso Negado</h2>
        <p className="text-sm text-gray-400">
          Você não possui acesso a este workspace.
        </p>
      </div>
    );
  }

  const canManageEmployees = await hasPermission(user.id, "MANAGE_EMPLOYEES", product.id);

  // 2. Buscar assinaturas deste software
  const { data: subs } = await supabase
    .from("subscriptions")
    .select("id, name")
    .eq("software_product_id", product.id);

  const subIds = (subs || []).map(s => s.id);

  // 3. Buscar atribuições para este software
  const { data: assigns } = await supabase
    .from("assignments")
    .select("employee_id, subscription_id")
    .in("subscription_id", subIds.length > 0 ? subIds : ["00000000-0000-0000-0000-000000000000"]);

  const assignedEmployeeIds = new Set(
    (assigns || [])
      .map(a => a.employee_id)
      .filter((id): id is string => id !== null)
  );

  // 4. Buscar todos os colaboradores cadastrados para relacionar
  const { data: empsData } = await supabase
    .from("employees")
    .select("id, name, email, department, position")
    .order("name", { ascending: true });

  const allEmployees = empsData || [];
  const activeEmployeesInSoftware = allEmployees.filter(
    e => assignedEmployeeIds.has(e.id) && e.name !== "Sem usuário"
  );

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 glass-panel rounded-2xl p-6 border border-card-border">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
            <Users className="h-6 w-6 text-brand-primary" />
            Colaboradores de {product.name}
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Colaboradores que possuem atribuições ou acesso ativo ao software {product.name}.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href={`/software/${product.slug}/assignments`}
            className="px-4 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-white font-semibold text-sm transition-all shadow-lg shadow-brand-primary/20"
          >
            Gerenciar Atribuições
          </Link>
        </div>
      </div>

      {/* Resumo Rápido */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="glass-card rounded-2xl p-5 border border-card-border">
          <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
            Com Acesso Ativo ({product.name})
          </div>
          <div className="text-2xl font-extrabold text-white">
            {activeEmployeesInSoftware.length}
          </div>
          <p className="text-xs text-gray-400 mt-1">
            Colaboradores alocados em pelo menos uma licença ou vaga
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-card-border">
          <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
            Permissão Operacional
          </div>
          <div className="text-lg font-bold text-white flex items-center gap-2">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                canManageEmployees ? "bg-emerald-400" : "bg-amber-400"
              }`}
            />
            {canManageEmployees ? "MANAGE_EMPLOYEES (Ativa)" : "Apenas Leitura"}
          </div>
          <p className="text-xs text-gray-400 mt-1">
            {canManageEmployees
              ? "Você pode vincular e gerenciar colaboradores neste software."
              : "Consulte o SUPER_ADMIN para liberar edições no cadastro de colaboradores."}
          </p>
        </div>
      </div>

      {/* Tabela de Colaboradores com Acesso */}
      {activeEmployeesInSoftware.length === 0 ? (
        <div className="glass-panel rounded-2xl p-12 text-center border border-card-border">
          <UserCheck className="h-10 w-10 text-gray-500 mx-auto mb-3 opacity-60" />
          <p className="text-base font-bold text-white">
            Nenhum colaborador alocado ainda em {product.name}
          </p>
          <p className="text-sm text-gray-400 mt-1 mb-4">
            Acesse o módulo de atribuições ou licenças para vincular usuários às vagas.
          </p>
          <Link
            href={`/software/${product.slug}/assignments`}
            className="inline-block px-5 py-2.5 rounded-xl bg-brand-primary text-white font-semibold text-sm hover:bg-brand-primary-hover transition-all"
          >
            Ir para Atribuições
          </Link>
        </div>
      ) : (
        <div className="glass-panel rounded-2xl border border-card-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-card-border bg-white/5 text-xs font-bold text-gray-400 uppercase">
                  <th className="py-3 px-4">Colaborador</th>
                  <th className="py-3 px-4">E-mail</th>
                  <th className="py-3 px-4">Departamento</th>
                  <th className="py-3 px-4">Cargo</th>
                  <th className="py-3 px-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-card-border/60 text-sm">
                {activeEmployeesInSoftware.map(emp => (
                  <tr key={emp.id} className="hover:bg-white/5 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-white flex items-center gap-2">
                      <div className="h-8 w-8 rounded-full bg-brand-primary/20 text-brand-primary flex items-center justify-center font-bold text-xs shrink-0">
                        {emp.name.charAt(0).toUpperCase()}
                      </div>
                      <span className="truncate">{emp.name}</span>
                    </td>
                    <td className="py-3.5 px-4 text-gray-300">
                      <div className="flex items-center gap-1.5">
                        <Mail className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                        <span className="truncate">{emp.email}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-gray-300">
                      <div className="flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                        <span>{emp.department || "Não definido"}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-gray-300">
                      <div className="flex items-center gap-1.5">
                        <Briefcase className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                        <span>{emp.position || "Não definido"}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Link
                        href={`/software/${product.slug}/assignments`}
                        className="text-xs font-semibold text-brand-primary hover:underline"
                      >
                        Ver Vaga
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
