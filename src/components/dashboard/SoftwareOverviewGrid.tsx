"use client";

import React from "react";
import Link from "next/link";
import { Boxes, ArrowRight } from "lucide-react";
import { SoftwareOverviewCard, SoftwareMetrics } from "./SoftwareOverviewCard";

export interface SoftwareOverviewGridProps {
  metricsList: SoftwareMetrics[];
}

export function SoftwareOverviewGrid({ metricsList }: SoftwareOverviewGridProps) {
  if (metricsList.length === 0) {
    return (
      <div className="glass-panel glass-card rounded-2xl p-8 text-center border border-card-border">
        <Boxes className="h-10 w-10 text-gray-500 mx-auto" />
        <h3 className="mt-4 text-lg font-bold text-white">Nenhum software ativo cadastrado</h3>
        <p className="mt-1 text-sm text-gray-400 max-w-md mx-auto">
          Você ainda não possui produtos ativos no catálogo de softwares. Adicione produtos em Catálogo de Softwares para iniciar a gestão.
        </p>
        <Link
          href="/manage/products"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-primary to-brand-secondary px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand-primary/20 hover:scale-[1.02] transition-all"
        >
          <span>Ir para Catálogo de Softwares</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Header do Grid */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-white tracking-tight">
            Softwares / Produtos
          </h2>
          <p className="text-xs text-gray-400">
            Resumo de todas as licenças por software
          </p>
        </div>
        <Link
          href="/manage/products"
          className="flex items-center gap-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-4 py-2 text-xs font-semibold text-gray-300 hover:text-white transition-all self-start sm:self-auto group"
        >
          <Boxes className="h-3.5 w-3.5 text-gray-400 group-hover:text-white transition-colors" />
          <span>Ver todos os softwares</span>
        </Link>
      </div>

      {/* Grid de Softwares */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {metricsList.map((item) => (
          <SoftwareOverviewCard key={item.product.id} metrics={item} />
        ))}
      </div>
    </div>
  );
}
