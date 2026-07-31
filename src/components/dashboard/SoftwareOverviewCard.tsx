"use client";

import React from "react";
import Link from "next/link";
import { 
  ArrowRight, 
  AlertTriangle, 
  CheckCircle2, 
  Infinity, 
  ShieldCheck, 
  Palette, 
  BarChart3, 
  PenTool, 
  Box, 
  Cpu, 
  Database, 
  Layers, 
  Monitor, 
  Shield, 
  Briefcase, 
  Globe 
} from "lucide-react";
import { 
  SoftwareProduct, 
  PRODUCT_COLOR_OPTIONS, 
  ASSIGNMENT_MODELS 
} from "@/types/licensing";

export interface SoftwareMetrics {
  product: SoftwareProduct;
  subscriptionCount: number;
  totalCapacity: number;
  assignedCount: number;
  freeCount: number;
  expiringIn30DaysCount: number;
  hasPerpetual: boolean;
  hasAutoRenewal: boolean;
  nearestDays?: number;
}

export function getProductIcon(key?: string | null) {
  const iconProps = { className: "h-6 w-6" };
  switch (key) {
    case "microsoft": return <ShieldCheck {...iconProps} />;
    case "palette": return <Palette {...iconProps} />;
    case "barchart3": return <BarChart3 {...iconProps} />;
    case "pentool": return <PenTool {...iconProps} />;
    case "box": return <Box {...iconProps} />;
    case "cpu": return <Cpu {...iconProps} />;
    case "database": return <Database {...iconProps} />;
    case "layers": return <Layers {...iconProps} />;
    case "monitor": return <Monitor {...iconProps} />;
    case "shield": return <Shield {...iconProps} />;
    case "briefcase": return <Briefcase {...iconProps} />;
    case "globe": return <Globe {...iconProps} />;
    default: return <ShieldCheck {...iconProps} />;
  }
}

export function SoftwareOverviewCard({ metrics }: { metrics: SoftwareMetrics }) {
  const { product, subscriptionCount, totalCapacity, assignedCount, freeCount, expiringIn30DaysCount, hasPerpetual, nearestDays } = metrics;

  const colorKey = product.color_key || "blue";
  const colorOption = PRODUCT_COLOR_OPTIONS.find((c) => c.key === colorKey) || PRODUCT_COLOR_OPTIONS[0];

  const isMultiSlot = product.assignment_model === "MULTI_SLOT";
  const badgeLabel = ASSIGNMENT_MODELS[product.assignment_model] || "Assinatura";

  return (
    <div className="glass-panel glass-card rounded-2xl p-5 flex flex-col justify-between border border-card-border hover:border-brand-primary/40 transition-all hover:scale-[1.01]">
      {/* Top Section */}
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`flex h-12 w-12 items-center justify-center rounded-2xl border ${colorOption.bg} ${colorOption.border} ${colorOption.text}`}>
              {getProductIcon(product.icon_key)}
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-white leading-tight">
                {product.name}
              </h3>
              <span className="inline-block mt-1 text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-white/5 text-gray-300 border border-white/10">
                {badgeLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Counts Center */}
        <div className="mt-5 text-center py-3 rounded-xl bg-[#131b2e]/50 border border-card-border/50">
          <p className="text-3xl font-black text-white">{subscriptionCount}</p>
          <p className="text-xs font-semibold text-gray-400">
            {subscriptionCount === 1 ? "Assinatura / Conta" : "Assinaturas / Contas"}
          </p>
        </div>

        {/* Stats Grid */}
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="p-2 rounded-lg bg-white/[0.02] border border-white/5">
            <p className="text-xs text-gray-400 font-medium">
              {isMultiSlot ? "Vagas totais" : "Capacidade"}
            </p>
            <p className="text-base font-bold text-white mt-0.5">{totalCapacity}</p>
          </div>
          <div className="p-2 rounded-lg bg-white/[0.02] border border-white/5">
            <p className="text-xs text-gray-400 font-medium">Atribuídas</p>
            <p className="text-base font-bold text-cyan-400 mt-0.5">{assignedCount}</p>
          </div>
          <div className="p-2 rounded-lg bg-white/[0.02] border border-white/5">
            <p className="text-xs text-gray-400 font-medium">Livres</p>
            <p className="text-base font-bold text-emerald-400 mt-0.5">{freeCount}</p>
          </div>
        </div>
      </div>

      {/* Bottom Alert & Action */}
      <div className="mt-5 pt-4 border-t border-card-border/60 flex flex-col gap-3">
        {/* Status Indicator */}
        <div className="flex items-center gap-2 text-xs font-semibold">
          {expiringIn30DaysCount > 0 ? (
            <span className="flex items-center gap-1.5 text-yellow-400">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {expiringIn30DaysCount === 1 
                ? "1 vence em 30 dias" 
                : `${expiringIn30DaysCount} vencem em 30 dias`}
            </span>
          ) : hasPerpetual ? (
            <span className="flex items-center gap-1.5 text-blue-400">
              <Infinity className="h-3.5 w-3.5 shrink-0" />
              Licença vitalícia
            </span>
          ) : typeof nearestDays === "number" && nearestDays <= 90 ? (
            <span className="flex items-center gap-1.5 text-yellow-400">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              Vence em {nearestDays} dias
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              Situação segura
            </span>
          )}
        </div>

        {/* Action Button */}
        <Link
          href={`/software/${product.slug}`}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-brand-primary/20 hover:bg-brand-primary/30 border border-brand-primary/40 px-4 py-2.5 text-xs font-bold text-white transition-all group shadow-sm"
        >
          <span>Acessar Workspace</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
        </Link>
      </div>
    </div>
  );
}
