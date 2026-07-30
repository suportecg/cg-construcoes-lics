"use client";

import React from "react";
import Link from "next/link";
import { PieChart, ArrowRight } from "lucide-react";
import { getProductIcon } from "./SoftwareOverviewCard";
import { PRODUCT_COLOR_OPTIONS } from "@/types/licensing";
import { SoftwareMetrics } from "./SoftwareOverviewCard";

export interface SoftwareDistributionCardProps {
  metricsList: SoftwareMetrics[];
}

export function SoftwareDistributionCard({ metricsList }: SoftwareDistributionCardProps) {
  return (
    <div className="glass-panel glass-card rounded-2xl p-5 border border-card-border flex flex-col justify-between">
      <div>
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-card-border/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-500/10 rounded-xl border border-blue-500/20 text-blue-400">
              <PieChart className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white leading-tight">
                Distribuição por Software
              </h3>
              <p className="text-[11px] text-gray-400">
                Ocupação real em relação à capacidade
              </p>
            </div>
          </div>
          <Link
            href="/manage/products"
            className="text-xs font-bold text-brand-secondary hover:text-white transition-colors flex items-center gap-1"
          >
            <span>Catálogo</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        {/* List of Software Products Distribution */}
        <div className="mt-4 flex flex-col gap-3">
          {metricsList.length === 0 ? (
            <p className="py-6 text-center text-xs text-gray-400">
              Nenhum software com licenças registradas.
            </p>
          ) : (
            metricsList.slice(0, 6).map((item) => {
              const colorKey = item.product.color_key || "blue";
              const colorOption =
                PRODUCT_COLOR_OPTIONS.find((c) => c.key === colorKey) || PRODUCT_COLOR_OPTIONS[0];

              const percentage =
                item.totalCapacity > 0
                  ? Math.min(100, Math.round((item.assignedCount / item.totalCapacity) * 100))
                  : 0;

              return (
                <div
                  key={item.product.id}
                  className="flex flex-col gap-1.5 p-3 rounded-xl bg-white/[0.02] hover:bg-white/[0.05] border border-white/5 transition-all"
                >
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${colorOption.bg} ${colorOption.border} ${colorOption.text}`}>
                        {getProductIcon(item.product.icon_key)}
                      </div>
                      <span className="font-extrabold text-white truncate">
                        {item.product.name}
                      </span>
                    </div>
                    <span className="font-bold text-gray-300 shrink-0 ml-2">
                      {item.assignedCount} / {item.totalCapacity}{" "}
                      <span className="text-gray-500 font-normal">({percentage}%)</span>
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="h-1.5 w-full rounded-full bg-white/5 overflow-hidden mt-1">
                    <div
                      className={`h-full transition-all duration-500 rounded-full ${
                        percentage >= 90
                          ? "bg-red-500"
                          : percentage >= 70
                          ? "bg-yellow-400"
                          : "bg-gradient-to-r from-brand-primary to-brand-secondary"
                      }`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
