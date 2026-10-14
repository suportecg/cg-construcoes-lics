"use client";

import React from "react";
import Link from "next/link";
import { 
  Boxes, 
  CreditCard, 
  Users, 
  UserCheck, 
  AlertTriangle, 
  AlertCircle 
} from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import {
  TriforceIcon,
  OcarinaIcon,
  RupeeIcon,
  NaviFairyIcon,
  VicePalmIcon,
  ViceStarIcon,
  GtaViRomanIcon,
} from "@/components/ui/ThemeIcons";

export interface DashboardSummaryCardsProps {
  totalSoftwares: number;
  totalLicenses: number;
  inUseLicenses: number;
  freeLicenses: number;
  expiring30Days: number;
  expiredLicenses: number;
}

export function DashboardSummaryCards({
  totalSoftwares,
  totalLicenses,
  inUseLicenses,
  freeLicenses,
  expiring30Days,
  expiredLicenses,
}: DashboardSummaryCardsProps) {
  const { colorScheme } = useTheme();
  const usagePercentage =
    totalLicenses > 0 ? Math.round((inUseLicenses / totalLicenses) * 100) : 0;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {/* 1. Softwares Cadastrados */}
      <Link
        href="/manage"
        className="glass-panel glass-card rounded-2xl p-5 flex flex-col justify-between border border-card-border hover:border-blue-500/40 hover:scale-[1.02] transition-all cursor-pointer block"
      >
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Softwares Cadastrados
          </p>
          <div className="p-2.5 bg-blue-500/10 rounded-xl border border-blue-500/20 text-blue-400">
            {colorScheme === "zelda" ? (
              <TriforceIcon className="h-4 w-4 text-amber-400" />
            ) : colorScheme === "gta6" ? (
              <GtaViRomanIcon className="h-4 w-4 text-pink-400" />
            ) : (
              <Boxes className="h-4 w-4" />
            )}
          </div>
        </div>
        <div className="mt-3">
          <h3 className="text-3xl font-black text-white">{totalSoftwares}</h3>
          <p className="mt-1 text-xs text-blue-400 font-medium">
            Gerenciar softwares
          </p>
        </div>
      </Link>

      {/* 2. Licenças Totais */}
      <Link
        href="/?filter=all#lista-assinaturas"
        scroll={true}
        className="glass-panel glass-card rounded-2xl p-5 flex flex-col justify-between border border-card-border hover:border-emerald-500/40 hover:scale-[1.02] transition-all cursor-pointer block"
      >
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Licenças Totais
          </p>
          <div className="p-2.5 bg-emerald-500/10 rounded-xl border border-emerald-500/20 text-emerald-400">
            {colorScheme === "zelda" ? (
              <RupeeIcon className="h-4 w-4 text-emerald-400" />
            ) : colorScheme === "gta6" ? (
              <VicePalmIcon className="h-4 w-4 text-cyan-400" />
            ) : (
              <CreditCard className="h-4 w-4" />
            )}
          </div>
        </div>
        <div className="mt-3">
          <h3 className="text-3xl font-black text-white">{totalLicenses}</h3>
          <p className="mt-1 text-xs text-gray-400 font-medium">
            Todos os produtos
          </p>
        </div>
      </Link>

      {/* 3. Licenças em Uso */}
      <Link
        href="/?filter=em_uso#lista-assinaturas"
        scroll={true}
        className="glass-panel glass-card rounded-2xl p-5 flex flex-col justify-between border border-card-border hover:border-cyan-500/40 hover:scale-[1.02] transition-all cursor-pointer block"
      >
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Licenças em Uso
          </p>
          <div className="p-2.5 bg-cyan-500/10 rounded-xl border border-cyan-500/20 text-cyan-400">
            {colorScheme === "zelda" ? (
              <OcarinaIcon className="h-4 w-4 text-blue-400" />
            ) : colorScheme === "gta6" ? (
              <ViceStarIcon className="h-4 w-4 text-amber-400" />
            ) : (
              <Users className="h-4 w-4" />
            )}
          </div>
        </div>
        <div className="mt-3">
          <h3 className="text-3xl font-black text-white">{inUseLicenses}</h3>
          <p className="mt-1 text-xs text-cyan-400 font-medium">
            {usagePercentage}% do total • Filtrar em uso
          </p>
        </div>
      </Link>

      {/* 4. Licenças Livres */}
      <Link
        href="/?filter=livres#lista-assinaturas"
        scroll={true}
        className="glass-panel glass-card rounded-2xl p-5 flex flex-col justify-between border border-card-border hover:border-amber-500/40 hover:scale-[1.02] transition-all cursor-pointer block"
      >
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Licenças Livres
          </p>
          <div className="p-2.5 bg-amber-500/10 rounded-xl border border-amber-500/20 text-amber-400">
            {colorScheme === "zelda" ? (
              <NaviFairyIcon className="h-4 w-4 text-cyan-300" />
            ) : (
              <UserCheck className="h-4 w-4" />
            )}
          </div>
        </div>
        <div className="mt-3">
          <h3 className="text-3xl font-black text-white">{freeLicenses}</h3>
          <p className="mt-1 text-xs text-gray-400 font-medium">
            Disponíveis para uso • Filtrar livres
          </p>
        </div>
      </Link>

      {/* 5. Vencem em 30 dias */}
      <Link
        href="/?filter=vencimento#lista-assinaturas"
        scroll={true}
        className={`glass-panel glass-card rounded-2xl p-5 flex flex-col justify-between border transition-all hover:scale-[1.02] cursor-pointer block ${
          expiring30Days > 0 
            ? "border-yellow-500/40 bg-yellow-500/5 hover:border-yellow-500/60" 
            : "border-card-border hover:border-yellow-500/40"
        }`}
      >
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Vencem em 30 dias
          </p>
          <div className="p-2.5 bg-yellow-500/10 rounded-xl border border-yellow-500/20 text-yellow-400">
            <AlertTriangle className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3">
          <h3 className="text-3xl font-black text-white">{expiring30Days}</h3>
          <p className={`mt-1 text-xs font-medium ${expiring30Days > 0 ? "text-yellow-400" : "text-gray-400"}`}>
            {expiring30Days > 0 ? "Atenção necessária • Filtrar" : "Regular • Ver lista"}
          </p>
        </div>
      </Link>

      {/* 6. Vencidas */}
      <Link
        href="/?filter=vencidas#lista-assinaturas"
        scroll={true}
        className={`glass-panel glass-card rounded-2xl p-5 flex flex-col justify-between border transition-all hover:scale-[1.02] cursor-pointer block ${
          expiredLicenses > 0 
            ? "border-red-500/40 bg-red-500/5 hover:border-red-500/60" 
            : "border-card-border hover:border-red-500/40"
        }`}
      >
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Vencidas
          </p>
          <div className="p-2.5 bg-red-500/10 rounded-xl border border-red-500/20 text-red-500">
            <AlertCircle className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3">
          <h3 className="text-3xl font-black text-white">{expiredLicenses}</h3>
          <p className={`mt-1 text-xs font-medium ${expiredLicenses > 0 ? "text-red-400" : "text-gray-400"}`}>
            {expiredLicenses > 0 ? "Ação necessária • Filtrar" : "Todas regulares"}
          </p>
        </div>
      </Link>
    </div>
  );
}
