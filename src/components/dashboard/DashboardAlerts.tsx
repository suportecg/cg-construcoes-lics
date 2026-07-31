"use client";

import React from "react";
import Link from "next/link";
import { AlertCircle, AlertTriangle, ArrowRight, UserMinus } from "lucide-react";

export interface DashboardAlertsProps {
  unassignedCount: number;
  expiredCount: number;
  expiringIn30DaysCount: number;
}

export function DashboardAlerts({
  unassignedCount,
  expiredCount,
  expiringIn30DaysCount,
}: DashboardAlertsProps) {
  // Só exibe alertas quando realmente há itens que exigem atenção (Regra #12)
  if (unassignedCount === 0 && expiredCount === 0 && expiringIn30DaysCount === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3">
      {/* 1. Alerta de Colaboradores sem Licença */}
      {unassignedCount > 0 && (
        <Link
          href="?filter=unassigned#subscriptions-list"
          scroll={true}
          className="flex items-center justify-between p-4 rounded-xl border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20 hover:border-red-500/50 hover:scale-[1.01] transition-all cursor-pointer group shadow-lg shadow-red-500/5"
        >
          <div className="flex items-start gap-3">
            <UserMinus className="h-6 w-6 shrink-0 mt-0.5 text-red-500" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="font-bold text-red-500 group-hover:underline">
                  Colaboradores sem licença atribuída
                </h4>
                <span className="text-[10px] uppercase font-bold bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full border border-red-500/30">
                  Crítico
                </span>
              </div>
              <p className="text-sm mt-1 opacity-90 text-gray-300">
                Existem <strong>{unassignedCount} colaborador(es)</strong> cadastrados que não possuem nenhuma licença associada.
              </p>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-xs font-bold text-red-400 group-hover:text-red-300 transition-colors shrink-0 pl-4">
            <span>Resolver ({unassignedCount})</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </div>
        </Link>
      )}

      {/* 2. Alerta de Assinaturas Vencidas */}
      {expiredCount > 0 && (
        <Link
          href="?filter=vencidas#subscriptions-list"
          scroll={true}
          className="flex items-center justify-between p-4 rounded-xl border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20 hover:border-red-500/50 hover:scale-[1.01] transition-all cursor-pointer group shadow-lg shadow-red-500/5"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="h-6 w-6 shrink-0 mt-0.5 text-red-500" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="font-bold text-red-500 group-hover:underline">
                  Licença(s) / Assinatura(s) Vencida(s)!
                </h4>
                <span className="text-[10px] uppercase font-bold bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full border border-red-500/30">
                  Ação Imediata
                </span>
              </div>
              <p className="text-sm mt-1 opacity-90 text-gray-300">
                Existem <strong>{expiredCount} assinatura(s) expirada(s)</strong>. Acesse para renovar ou desativar o pacote.
              </p>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-xs font-bold text-red-400 group-hover:text-red-300 transition-colors shrink-0 pl-4">
            <span>Ver {expiredCount} vencida(s)</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </div>
        </Link>
      )}

      {/* 3. Alerta de Assinaturas Vencendo em 30 dias */}
      {expiringIn30DaysCount > 0 && (
        <Link
          href="?filter=vencimento#subscriptions-list"
          scroll={true}
          className="flex items-center justify-between p-4 rounded-xl border border-yellow-500/30 bg-yellow-500/10 text-yellow-500 hover:bg-yellow-500/20 hover:border-yellow-500/50 hover:scale-[1.01] transition-all cursor-pointer group shadow-lg shadow-yellow-500/5"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-6 w-6 shrink-0 mt-0.5 text-yellow-500" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="font-bold text-yellow-400 group-hover:underline">
                  Próximo ao Vencimento
                </h4>
                <span className="text-[10px] uppercase font-bold bg-yellow-500/20 text-yellow-400 px-2 py-0.5 rounded-full border border-yellow-500/30">
                  Atenção
                </span>
              </div>
              <p className="text-sm mt-1 opacity-90 text-gray-300">
                Você tem <strong>{expiringIn30DaysCount} assinatura(s)</strong> que vencem nos próximos 30 dias.
              </p>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-xs font-bold text-yellow-400 group-hover:text-yellow-300 transition-colors shrink-0 pl-4">
            <span>Verificações ({expiringIn30DaysCount})</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </div>
        </Link>
      )}
    </div>
  );
}
