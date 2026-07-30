"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, Calendar, CheckCircle2, ArrowRight } from "lucide-react";
import { getProductIcon } from "./SoftwareOverviewCard";
import { PRODUCT_COLOR_OPTIONS } from "@/types/licensing";

export interface UpcomingExpirationItem {
  id: string;
  name: string;
  softwareName: string;
  softwareIconKey?: string | null;
  softwareColorKey?: string | null;
  expirationDate: string;
  organizationUnit?: string | null;
  daysRemaining: number;
}

export interface UpcomingExpirationsProps {
  items: UpcomingExpirationItem[];
}

export function UpcomingExpirations({ items }: UpcomingExpirationsProps) {
  return (
    <div className="glass-panel glass-card rounded-2xl p-5 border border-card-border flex flex-col justify-between">
      <div>
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-card-border/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-yellow-500/10 rounded-xl border border-yellow-500/20 text-yellow-400">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white leading-tight">
                Próximos Vencimentos
              </h3>
              <p className="text-[11px] text-gray-400">
                Assinaturas que exigirão renovação manual
              </p>
            </div>
          </div>
          <Link
            href="/manage?status=vencimento"
            className="text-xs font-bold text-brand-secondary hover:text-white transition-colors flex items-center gap-1"
          >
            <span>Ver todos</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        {/* List */}
        <div className="mt-4 flex flex-col gap-2.5">
          {items.length === 0 ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-400 mx-auto" />
              <p className="mt-2 text-sm font-bold text-white">Nenhum vencimento próximo</p>
              <p className="mt-1 text-xs text-gray-400 max-w-xs mx-auto">
                Todas as assinaturas estão com longo prazo ou utilizam renovação automática / licença vitalícia.
              </p>
            </div>
          ) : (
            items.slice(0, 6).map((item) => {
              const colorKey = item.softwareColorKey || "blue";
              const colorOption =
                PRODUCT_COLOR_OPTIONS.find((c) => c.key === colorKey) || PRODUCT_COLOR_OPTIONS[0];

              const isExpired = item.daysRemaining < 0;
              const isUrgent = item.daysRemaining <= 30;

              return (
                <Link
                  key={item.id}
                  href={`/manage?search=${encodeURIComponent(item.name)}`}
                  className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] hover:bg-white/[0.06] border border-white/5 transition-all group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${colorOption.bg} ${colorOption.border} ${colorOption.text}`}>
                      {getProductIcon(item.softwareIconKey)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate group-hover:text-brand-secondary transition-colors">
                        {item.name}
                      </p>
                      <div className="flex items-center gap-2 text-[11px] text-gray-400 truncate">
                        <span className="font-semibold text-gray-300">{item.softwareName}</span>
                        {item.organizationUnit && (
                          <>
                            <span>•</span>
                            <span className="truncate">{item.organizationUnit}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 ml-2">
                    <div className="text-right">
                      <span
                        className={`inline-block text-[11px] font-extrabold px-2 py-0.5 rounded-full border ${
                          isExpired
                            ? "bg-red-500/20 text-red-400 border-red-500/30"
                            : isUrgent
                            ? "bg-yellow-500/20 text-yellow-400 border-yellow-500/30"
                            : "bg-blue-500/10 text-blue-400 border-blue-500/20"
                        }`}
                      >
                        {isExpired
                          ? "Vencida"
                          : item.daysRemaining === 0
                          ? "Vence hoje"
                          : `${item.daysRemaining} dias`}
                      </span>
                      <p className="text-[10px] text-gray-500 mt-0.5 font-medium">
                        {item.expirationDate.split("-").reverse().join("/")}
                      </p>
                    </div>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
