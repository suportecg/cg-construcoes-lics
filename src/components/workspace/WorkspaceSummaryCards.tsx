"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { KeyRound, Users, CheckCircle2, Edit2, Check } from "lucide-react";
import { SoftwareProduct } from "@/types/licensing";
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

interface WorkspaceSummaryCardsProps {
  product: SoftwareProduct;
  totalSubsCount: number;
  totalCapacity: number;
  assignedCount: number;
  freeCapacity: number;
  semUsuarioCount: number;
  isMultiSlot: boolean;
  filter?: string;
}

type CardKey = "packages" | "total_capacity" | "assigned" | "free_capacity";

interface CardDef {
  key: CardKey;
  defaultTitle: string;
}

const DEFAULT_CARDS: CardDef[] = [
  { key: "packages", defaultTitle: "PACOTES ATIVOS" },
  { key: "total_capacity", defaultTitle: "ATIVAÇÕES TOTAIS" },
  { key: "assigned", defaultTitle: "ATIVAÇÕES REALIZADAS" },
  { key: "free_capacity", defaultTitle: "ATIVAÇÕES LIVRES" },
];

export function WorkspaceSummaryCards({
  product,
  totalSubsCount,
  totalCapacity,
  assignedCount,
  freeCapacity,
  semUsuarioCount,
  isMultiSlot,
  filter,
}: WorkspaceSummaryCardsProps) {
  const { colorScheme } = useTheme();
  const titlesStorageKey = `licencecontrol_card_titles_${product.slug}`;

  const [titles, setTitles] = useState<Record<CardKey, string>>({
    packages: "PACOTES ATIVOS",
    total_capacity: "ATIVAÇÕES TOTAIS",
    assigned: "ATIVAÇÕES REALIZADAS",
    free_capacity: "ATIVAÇÕES LIVRES",
  });

  const [editingKey, setEditingKey] = useState<CardKey | null>(null);
  const [tempTitle, setTempTitle] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const savedTitles = localStorage.getItem(titlesStorageKey);
        if (savedTitles) {
          const parsed = JSON.parse(savedTitles);
          setTitles((prev) => ({ ...prev, ...parsed }));
        }
      } catch (e) {
        console.error("Erro ao ler títulos dos cards do localStorage:", e);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [titlesStorageKey]);

  const saveTitles = (newTitles: Record<CardKey, string>) => {
    setTitles(newTitles);
    try {
      localStorage.setItem(titlesStorageKey, JSON.stringify(newTitles));
    } catch (e) {
      console.error("Erro ao salvar títulos:", e);
    }
  };

  const handleStartEdit = (key: CardKey, currentTitle: string, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setEditingKey(key);
    setTempTitle(currentTitle);
  };

  const handleSaveTitle = (key: CardKey, e?: React.FormEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const trimmed = tempTitle.trim();
    const finalTitle = trimmed || DEFAULT_CARDS.find((c) => c.key === key)?.defaultTitle || "CARD";
    saveTitles({ ...titles, [key]: finalTitle.toUpperCase() });
    setEditingKey(null);
  };

  const renderTitleHeader = (key: CardKey) => {
    const title = titles[key] || "TITLE";

    return (
      <div className="flex items-center gap-1.5 group/title">
        {editingKey === key ? (
          <form
            onSubmit={(e) => handleSaveTitle(key, e)}
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-1 bg-black/60 border border-brand-primary rounded-lg px-2 py-0.5"
          >
            <input
              type="text"
              value={tempTitle}
              onChange={(e) => setTempTitle(e.target.value)}
              autoFocus
              className="bg-transparent text-xs font-bold text-white uppercase outline-none w-32"
              onKeyDown={(e) => {
                if (e.key === "Escape") setEditingKey(null);
              }}
            />
            <button
              type="submit"
              className="text-emerald-400 hover:text-emerald-300 p-0.5"
              title="Salvar nome"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
          </form>
        ) : (
          <>
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              {title}
            </span>
            <button
              type="button"
              onClick={(e) => handleStartEdit(key, title, e)}
              className="opacity-70 hover:opacity-100 transition-opacity p-1 hover:bg-white/10 rounded text-gray-400 hover:text-white"
              title="Renomear título deste card (ex: alterar no AutoCad)"
            >
              <Edit2 className="h-3.5 w-3.5" />
            </button>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Card 1: Pacotes Ativos */}
      <div className="glass-card rounded-2xl p-5 border border-card-border hover:border-brand-primary/40 transition-all relative">
        <div className="flex items-center justify-between mb-3">
          {renderTitleHeader("packages")}
          <div className="h-9 w-9 rounded-xl bg-brand-primary/10 border border-brand-primary/20 text-brand-primary flex items-center justify-center">
            {colorScheme === "zelda" ? (
              <TriforceIcon className="h-4 w-4" />
            ) : colorScheme === "gta6" ? (
              <GtaViRomanIcon className="h-4 w-4" />
            ) : (
              <KeyRound className="h-4 w-4" />
            )}
          </div>
        </div>
        <div className="text-2xl font-extrabold text-white">
          {totalSubsCount}
        </div>
        <div className="text-xs text-gray-400 mt-1 flex items-center gap-1.5">
          <span className="text-brand-primary font-semibold">
            Contas {product.name}
          </span>
        </div>
      </div>

      {/* Card 2: Ativações Totais */}
      <div className="glass-card rounded-2xl p-5 border border-card-border hover:border-blue-500/40 transition-all relative">
        <div className="flex items-center justify-between mb-3">
          {renderTitleHeader("total_capacity")}
          <div className="h-9 w-9 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center">
            {colorScheme === "zelda" ? (
              <RupeeIcon className="h-4 w-4 text-emerald-400" />
            ) : colorScheme === "gta6" ? (
              <VicePalmIcon className="h-4 w-4 text-cyan-400" />
            ) : (
              <Users className="h-4 w-4" />
            )}
          </div>
        </div>
        <div className="text-2xl font-extrabold text-white">
          {totalCapacity}
        </div>
        <div className="text-xs text-gray-400 mt-1 flex items-center gap-1.5">
          <span>Capacidade Total{isMultiSlot ? " (x6)" : ""}</span>
        </div>
      </div>

      {/* Card 3: Ativações Realizadas */}
      <div className="glass-card rounded-2xl p-5 border border-card-border hover:border-emerald-500/40 transition-all relative">
        <div className="flex items-center justify-between mb-3">
          {renderTitleHeader("assigned")}
          <div className="h-9 w-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
            {colorScheme === "zelda" ? (
              <OcarinaIcon className="h-4 w-4 text-blue-400" />
            ) : colorScheme === "gta6" ? (
              <ViceStarIcon className="h-4 w-4 text-amber-400" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
          </div>
        </div>
        <div className="text-2xl font-extrabold text-white">
          {assignedCount}
        </div>
        <div className="text-xs text-gray-400 mt-1 flex items-center gap-1.5">
          <span className="text-emerald-400 font-semibold">
            Colaboradores com acesso
          </span>
        </div>
      </div>

      {/* Card 4: Ativações Livres */}
      <Link
        href={filter === "livres" ? `/software/${product.slug}` : `/software/${product.slug}?filter=livres`}
        scroll={false}
        className={`glass-card rounded-2xl p-5 border transition-all hover:scale-[1.02] relative block ${
          filter === "livres"
            ? "border-cyan-500/50 bg-cyan-500/5"
            : "border-card-border hover:border-cyan-500/40"
        }`}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            {renderTitleHeader("free_capacity")}
            {filter === "livres" && (
              <span className="text-[9px] uppercase font-bold bg-cyan-500/20 text-cyan-400 px-1.5 py-0.5 rounded">
                Filtro Ativo
              </span>
            )}
          </div>
          <div className="h-9 w-9 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center">
            {colorScheme === "zelda" ? (
              <NaviFairyIcon className="h-4 w-4 text-cyan-300" />
            ) : (
              <Users className="h-4 w-4" />
            )}
          </div>
        </div>
        <div className="text-2xl font-extrabold text-white">
          {freeCapacity}
        </div>
        <div className="text-xs text-gray-400 mt-1 flex flex-col gap-0.5">
          <span className="text-blue-400 font-semibold">
            • {freeCapacity - semUsuarioCount} livres para convite
          </span>
          {semUsuarioCount > 0 && (
            <span className="text-gray-500">
              • {semUsuarioCount} reservadas (Sem usuário)
            </span>
          )}
        </div>
      </Link>
    </div>
  );
}
