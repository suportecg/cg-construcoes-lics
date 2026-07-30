"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, AlertCircle, Play, ShieldAlert, ArrowLeft } from "lucide-react";
import { NormalizedImportRow } from "@/utils/import/pipeline";
import { SoftwareProduct, SoftwareProductField } from "@/types/licensing";

interface ImportPreviewProps {
  rows: NormalizedImportRow[];
  software: SoftwareProduct | null;
  customFields: SoftwareProductField[];
  mode: "add_new" | "replace_all";
  scope: "SOFTWARE" | "GLOBAL";
  onConfirm: () => void;
  onCancel: () => void;
  errorMsg: string;
}

export function ImportPreview({
  rows,
  software,
  mode,
  scope,
  onConfirm,
  onCancel,
  errorMsg,
}: ImportPreviewProps) {
  const newCount = rows.filter((r) => r.status === "NEW").length;
  const existingCount = rows.filter((r) => r.status === "EXISTING").length;
  const errorCount = rows.filter((r) => r.status === "ERROR").length;
  const duplicateCount = rows.filter((r) => r.status === "DUPLICATE").length;

  const displayRows = rows.slice(0, 15); // Exibe as 15 primeiras linhas no preview na interface

  const renderStatusBadge = (status: NormalizedImportRow["status"]) => {
    switch (status) {
      case "NEW":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="h-3 w-3" /> NOVO
          </span>
        );
      case "EXISTING":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">
            EXISTENTE
          </span>
        );
      case "DUPLICATE":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-500/10 text-orange-400 border border-orange-500/20">
            DUPLICADO
          </span>
        );
      case "ERROR":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-500/10 text-red-400 border border-red-500/20">
            <AlertCircle className="h-3 w-3" /> ERRO
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="glass-panel p-6 border border-brand-primary/40 rounded-2xl animate-in fade-in slide-in-from-bottom-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <ShieldAlert className="h-6 w-6 text-brand-primary" />
            Prévia Obrigatória — {software?.name || "Microsoft 365"}
          </h2>
          <p className="text-sm text-gray-400 mt-1">
            Revise as linhas normalizadas, erros detectados e campos mapeados antes de persistir as informações no banco.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-lg bg-black/40 border border-card-border text-xs font-bold text-gray-300">
            Modo: <strong className="text-white">{mode === "add_new" ? "Adicionar Novos" : "Substituir Tudo"}</strong>
          </span>
          {mode === "replace_all" && (
            <span className="px-3 py-1 rounded-lg bg-red-500/10 border border-red-500/30 text-xs font-bold text-red-400">
              Escopo: <strong>{scope === "SOFTWARE" ? "Apenas este Software" : "GLOBAL"}</strong>
            </span>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-sm font-bold flex items-center gap-2">
          <AlertCircle className="h-5 w-5 shrink-0" /> {errorMsg}
        </div>
      )}

      {/* Cards de Resumo */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="p-3.5 rounded-xl bg-black/30 border border-card-border flex flex-col items-center text-center">
          <span className="text-2xl font-extrabold text-emerald-400">{newCount}</span>
          <span className="text-[11px] font-bold text-gray-400 uppercase mt-0.5">Novas Licenças</span>
        </div>
        <div className="p-3.5 rounded-xl bg-black/30 border border-card-border flex flex-col items-center text-center">
          <span className="text-2xl font-extrabold text-yellow-400">{existingCount}</span>
          <span className="text-[11px] font-bold text-gray-400 uppercase mt-0.5">
            Existentes {mode === "add_new" ? "(Serão ignoradas)" : ""}
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-black/30 border border-card-border flex flex-col items-center text-center">
          <span className="text-2xl font-extrabold text-orange-400">{duplicateCount}</span>
          <span className="text-[11px] font-bold text-gray-400 uppercase mt-0.5">Duplicados</span>
        </div>
        <div className="p-3.5 rounded-xl bg-black/30 border border-card-border flex flex-col items-center text-center">
          <span className="text-2xl font-extrabold text-red-400">{errorCount}</span>
          <span className="text-[11px] font-bold text-gray-400 uppercase mt-0.5">Linhas com Erro</span>
        </div>
      </div>

      {errorCount > 0 && (
        <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-300 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-red-400">
              Atenção! {errorCount} linha(s) com erro(s) de validação identificados.
            </p>
            <p className="text-xs text-red-400/80 mt-1">
              Linhas marcadas com erro não poderão ser processadas corretamente (ou serão rejeitadas pelo sistema). Verifique os detalhes na tabela abaixo.
            </p>
          </div>
        </div>
      )}

      {/* Tabela de Prévia Normalizada */}
      <div className="overflow-x-auto rounded-xl border border-card-border mb-6 max-h-[380px] custom-scrollbar">
        <table className="w-full text-sm text-left">
          <thead className="text-xs uppercase bg-black/60 text-gray-400 sticky top-0 z-10">
            <tr>
              <th className="px-4 py-3">#</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Licença / Login</th>
              <th className="px-4 py-3">Senha</th>
              <th className="px-4 py-3">Usuário (Colaborador)</th>
              <th className="px-4 py-3">Empresa / Obra</th>
              <th className="px-4 py-3">Vencimento / Renovação</th>
              <th className="px-4 py-3">Campos Personalizados</th>
              <th className="px-4 py-3">Alertas / Erros</th>
            </tr>
          </thead>
          <tbody>
            {displayRows.map((r, idx) => {
              const licIdentifier = r.subscription.name || r.subscription.account_email || r.subscription.serial_number || "-";
              const login = r.subscription.account_email || "-";
              const userIdentifier = r.employee.name || r.employee.email || "-";
              const company = r.subscription.organization_unit || r.employee.department || "-";
              const exp = r.subscription.expiration_date;
              const autoRenew = r.subscription.renewal_type === "AUTOMATIC_CARD" || (exp && exp.startsWith("2099"));

              return (
                <tr
                  key={idx}
                  className="border-b border-card-border bg-black/20 hover:bg-[#161e2f]/40 transition-colors"
                >
                  <td className="px-4 py-3 font-mono font-bold text-gray-500">L{r.lineIndex}</td>
                  <td className="px-4 py-3">{renderStatusBadge(r.status)}</td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-white truncate max-w-[170px]">{licIdentifier}</p>
                    {login !== "-" && login !== licIdentifier && (
                      <p className="text-xs text-gray-400 truncate max-w-[170px]">{login}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-400">
                    {r.subscription.account_password ? (
                      <span className="text-emerald-400 font-bold">••••••••</span>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-white truncate max-w-[160px]">{userIdentifier}</p>
                    {r.employee.corporate_email && (
                      <p className="text-xs text-gray-400 truncate max-w-[160px]">{r.employee.corporate_email}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-300 truncate max-w-[140px]">{company}</td>
                  <td className="px-4 py-3">
                    {autoRenew ? (
                      <span className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 text-xs font-bold border border-blue-500/20">
                        Automática (2099)
                      </span>
                    ) : exp ? (
                      <span className="text-gray-300 font-mono text-xs">{exp}</span>
                    ) : (
                      <span className="text-gray-500 text-xs">-</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {Object.keys(r.customFields).length > 0 ? (
                      <div className="flex flex-wrap gap-1 max-w-[180px]">
                        {Object.entries(r.customFields).map(([k, v]) => (
                          <span
                            key={k}
                            className="inline-block px-1.5 py-0.5 rounded bg-purple-500/10 border border-purple-500/20 text-purple-300 text-[10px]"
                          >
                            <strong>{k}:</strong> {String(v)}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-gray-500 text-xs">-</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {r.errors.length > 0 ? (
                      <ul className="text-xs text-red-400 list-disc list-inside">
                        {r.errors.map((e, eidx) => (
                          <li key={eidx}>{e}</li>
                        ))}
                      </ul>
                    ) : r.warnings.length > 0 ? (
                      <ul className="text-xs text-yellow-400 list-disc list-inside">
                        {r.warnings.map((w, widx) => (
                          <li key={widx}>{w}</li>
                        ))}
                      </ul>
                    ) : (
                      <span className="text-emerald-400 text-xs font-bold">Ok</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {rows.length > 15 && (
        <p className="text-xs text-gray-400 mb-6 text-center">
          Exibindo as primeiras 15 de <strong>{rows.length}</strong> linhas da planilha...
        </p>
      )}

      <div className="flex gap-4">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-white font-semibold transition-all border border-card-border flex items-center justify-center gap-2"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar ao Mapeamento
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="flex-[2] py-3 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-white font-bold transition-all shadow-lg shadow-brand-primary/20 flex items-center justify-center gap-2"
        >
          <Play className="h-4 w-4" /> Confirmar e Executar Importação ({rows.length} linhas)
        </button>
      </div>
    </div>
  );
}
