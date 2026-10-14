"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Download,
  FileText,
  FileSpreadsheet,
  ChevronDown,
  Loader2,
} from "lucide-react";
import {
  exportLicensingReportPDF,
  exportLicensingReportXLSX,
  ReportSubscriptionItem,
  ReportAssignmentItem,
  ReportEmployeeItem,
} from "@/utils/export/reports";

interface ExportReportMenuProps {
  subs: ReportSubscriptionItem[];
  assigns: ReportAssignmentItem[];
  unassignedEmployees?: ReportEmployeeItem[];
  reportTitle?: string;
  reportSubtitle?: string;
  defaultSoftwareName?: string;
}

export function ExportReportMenu({
  subs,
  assigns,
  unassignedEmployees = [],
  reportTitle,
  reportSubtitle,
  defaultSoftwareName = "Microsoft 365",
}: ExportReportMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [exportingType, setExportingType] = useState<"pdf" | "xlsx" | null>(
    null
  );
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleExportPDF = async () => {
    setExportingType("pdf");
    try {
      await exportLicensingReportPDF({
        title: reportTitle,
        subtitle: reportSubtitle,
        subs,
        assigns,
        unassignedEmployees,
        defaultSoftwareName,
      });
    } catch (err) {
      console.error("Erro ao gerar PDF:", err);
      alert("Erro ao gerar relatório PDF.");
    } finally {
      setExportingType(null);
      setIsOpen(false);
    }
  };

  const handleExportXLSX = async () => {
    setExportingType("xlsx");
    try {
      await exportLicensingReportXLSX({
        title: reportTitle,
        subs,
        assigns,
        unassignedEmployees,
        defaultSoftwareName,
      });
    } catch (err) {
      console.error("Erro ao gerar Excel:", err);
      alert("Erro ao gerar planilha Excel (.xlsx).");
    } finally {
      setExportingType(null);
      setIsOpen(false);
    }
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        disabled={exportingType !== null}
        className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-card-border bg-[var(--card-bg)] hover:border-brand-primary/50 text-white font-semibold text-xs sm:text-sm transition-all shadow-sm cursor-pointer disabled:opacity-60"
      >
        {exportingType ? (
          <Loader2 className="h-4 w-4 animate-spin text-brand-primary" />
        ) : (
          <Download className="h-4 w-4 text-brand-primary" />
        )}
        <span>Exportar Relatório</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-gray-400 transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-card-border bg-[var(--card-bg)] shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
          <div className="px-3 py-1.5 border-b border-card-border mb-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
              Exportar Visão ({subs.length} contas)
            </p>
            <p className="text-[10px] text-gray-500">
              Inclui ocupação Family, vencimentos importantes e vagas livres
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportPDF}
            disabled={exportingType !== null}
            className="w-full flex items-start gap-3 p-2.5 rounded-xl hover:bg-white/10 text-left transition-colors cursor-pointer group"
          >
            <div className="p-2 rounded-lg bg-red-500/15 text-red-400 border border-red-500/30 shrink-0 mt-0.5">
              <FileText className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-white group-hover:text-brand-primary transition-colors">
                Relatório Executivo (.PDF)
              </p>
              <p className="text-[11px] text-gray-400 leading-snug">
                Documento formatado pronto para impressão/diretoria com destaques de vencimento e vagas.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={handleExportXLSX}
            disabled={exportingType !== null}
            className="w-full flex items-start gap-3 p-2.5 rounded-xl hover:bg-white/10 text-left transition-colors cursor-pointer group mt-1"
          >
            <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0 mt-0.5">
              <FileSpreadsheet className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-white group-hover:text-emerald-400 transition-colors">
                Planilha Completa (.XLSX)
              </p>
              <p className="text-[11px] text-gray-400 leading-snug">
                Excel estilizado com 3 abas (Visão Geral, Vaga a Vaga e Painel de Alertas) com filtros.
              </p>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
