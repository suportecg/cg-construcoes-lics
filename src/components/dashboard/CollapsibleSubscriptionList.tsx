"use client";

import React, { useState } from "react";
import { FilteredSubscriptionList } from "./FilteredSubscriptionList";
import { ChevronDown, ChevronUp, Table } from "lucide-react";

export interface CollapsibleSubscriptionListProps {
  // We use any-compatible types matching FilteredSubscriptionList props
  subs: unknown[];
  assigns: unknown[];
  unassignedEmployees: unknown[];
  initialFilter?: string;
}

export function CollapsibleSubscriptionList({
  subs,
  assigns,
  unassignedEmployees,
  initialFilter,
}: CollapsibleSubscriptionListProps) {
  const [isOpen, setIsOpen] = useState(Boolean(initialFilter));

  return (
    <div className="mt-4" id="subscriptions-list">
      {/* Collapse Toggle Button */}
      <div className="flex items-center justify-between pb-3 border-b border-card-border">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-2.5 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-200 transition-all group"
        >
          <Table className="h-4 w-4 text-brand-primary" />
          <span>
            {isOpen
              ? "Ocultar Tabela Completa de Assinaturas"
              : `Exibir Tabela Completa de Assinaturas (${subs.length})`}
          </span>
          {isOpen ? (
            <ChevronUp className="h-4 w-4 text-gray-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-gray-400" />
          )}
        </button>
        <span className="text-xs text-gray-500 hidden sm:inline">
          {isOpen ? "Visão detalhada expandida" : "Clique para explorar a lista de assinaturas"}
        </span>
      </div>

      {/* Expandable Content */}
      {isOpen && (
        <div className="mt-6 animate-in fade-in slide-in-from-top-2 duration-300">
          <FilteredSubscriptionList
            subs={subs as never[]}
            assigns={assigns as never[]}
            unassignedEmployees={unassignedEmployees as never[]}
            initialFilter={initialFilter}
          />
        </div>
      )}
    </div>
  );
}
