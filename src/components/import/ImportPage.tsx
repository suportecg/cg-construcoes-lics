"use client";

import React, { useState, useEffect } from "react";
import Papa from "papaparse";
import { 
  Upload, 
  Link as LinkIcon, 
  FileSpreadsheet, 
  AlertTriangle, 
  ChevronRight, 
  Layers,
  Globe,
  Tag
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { getActiveSoftwareProducts, getActiveSoftwareProductFields } from "@/utils/licensing/queries";
import { SoftwareProduct, SoftwareProductField, ASSIGNMENT_MODELS, DURATION_TYPES } from "@/types/licensing";
import { ColumnMapper } from "./ColumnMapper";
import { ImportPreview } from "./ImportPreview";
import { ImportProgress } from "./ImportProgress";
import { validatePreviewRows, NormalizedImportRow } from "@/utils/import/pipeline";

type ImportMode = "add_new" | "replace_all";
type ImportScope = "SOFTWARE" | "GLOBAL";
type Step = "input" | "mapping" | "preview" | "processing" | "result";

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_ROWS = 10000;

export function ImportPage({
  initialSoftwareId,
  lockedScope
}: {
  initialSoftwareId?: string;
  lockedScope?: ImportScope;
} = {}) {
  const supabase = createClient();

  const [step, setStep] = useState<Step>("input");
  const [sourceType, setSourceType] = useState<"csv" | "sheets">("csv");
  const [mode, setMode] = useState<ImportMode>("add_new");
  const [scope, setScope] = useState<ImportScope>(lockedScope || "SOFTWARE");
  
  const [softwareProducts, setSoftwareProducts] = useState<SoftwareProduct[]>([]);
  const [selectedSoftwareId, setSelectedSoftwareId] = useState<string>(initialSoftwareId || "");
  const [customFields, setCustomFields] = useState<SoftwareProductField[]>([]);

  const [sheetsUrl, setSheetsUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  
  const [rawData, setRawData] = useState<Record<string, string>[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [previewRows, setPreviewRows] = useState<NormalizedImportRow[]>([]);
  
  const [isMappingLoading, setIsMappingLoading] = useState(false);
  const [result, setResult] = useState<{ success: number; skipped: number; errors: { line: number; reason: string }[] } | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    async function loadProducts() {
      const prods = await getActiveSoftwareProducts(supabase);
      setSoftwareProducts(prods);
      if (prods.length > 0 && !selectedSoftwareId) {
        if (initialSoftwareId) {
          setSelectedSoftwareId(initialSoftwareId);
        } else {
          const m365 = prods.find(p => p.slug === "microsoft-365");
          setSelectedSoftwareId(m365 ? m365.id : prods[0].id);
        }
      }
    }
    loadProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    async function loadCustomFields() {
      if (!selectedSoftwareId) {
        setCustomFields([]);
        return;
      }
      const fields = await getActiveSoftwareProductFields(supabase, selectedSoftwareId);
      setCustomFields(fields);
    }
    loadCustomFields();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSoftwareId]);

  const selectedSoftware = softwareProducts.find(p => p.id === selectedSoftwareId) || null;
  const isM365 = selectedSoftware?.slug === "microsoft-365";

  const extractSheetId = (url: string) => {
    const match = url.match(/\/d\/([a-zA-Z0-9-_]+)/);
    return match ? match[1] : null;
  };

  const extractGid = (url: string) => {
    const match = url.match(/[#&?]gid=([0-9]+)/);
    return match ? match[1] : "0";
  };

  const handleProcessInput = async () => {
    setErrorMsg("");
    let csvText = "";

    try {
      if (!selectedSoftwareId) {
        throw new Error("Selecione um software para continuar.");
      }

      setIsMappingLoading(true);

      if (sourceType === "sheets") {
        if (!sheetsUrl) throw new Error("Insira a URL da planilha.");
        const sheetId = extractSheetId(sheetsUrl);
        const gid = extractGid(sheetsUrl);
        if (!sheetId) throw new Error("URL do Google Sheets inválida.");
        const exportUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;
        const res = await fetch(exportUrl);
        if (!res.ok) throw new Error("Falha ao ler a planilha. Verifique se o link está público em 'Qualquer pessoa com o link'.");
        csvText = await res.text();
      } else {
        if (!file) throw new Error("Selecione um arquivo CSV.");
        if (file.size > MAX_FILE_SIZE_BYTES) {
          throw new Error("O arquivo selecionado excede o limite máximo de 10 MB.");
        }
        csvText = await file.text();
      }

      Papa.parse(csvText, {
        header: true,
        skipEmptyLines: true,
        complete: async (results) => {
          if (!results.meta.fields || results.meta.fields.length === 0) {
            setErrorMsg("Nenhum cabeçalho encontrado no arquivo.");
            setIsMappingLoading(false);
            return;
          }

          if (results.data.length > MAX_ROWS) {
            setErrorMsg(`A planilha possui ${results.data.length} linhas, excedendo o limite máximo de ${MAX_ROWS} linhas por importação. Por favor, divida o arquivo.`);
            setIsMappingLoading(false);
            return;
          }

          if (results.data.length === 0) {
            setErrorMsg("O arquivo está vazio ou não possui linhas de dados validas.");
            setIsMappingLoading(false);
            return;
          }
          
          setHeaders(results.meta.fields);
          setRawData(results.data as Record<string, string>[]);

          // Chamada para API Groq contextualizada ao software selecionado
          const mapRes = await fetch("/api/import/map-columns", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              headers: results.meta.fields,
              softwareProductId: selectedSoftwareId,
              softwareName: selectedSoftware?.name,
              softwareSlug: selectedSoftware?.slug,
              assignmentModel: selectedSoftware?.assignment_model,
              durationType: selectedSoftware?.default_duration_type
            })
          });

          if (!mapRes.ok) {
            const err = await mapRes.json();
            throw new Error(err.error || "Erro ao mapear colunas via IA.");
          }

          const mapData = await mapRes.json();
          setMapping(mapData.mapping || {});
          setStep("mapping");
          setIsMappingLoading(false);
        }
      });
    } catch (e: unknown) {
      const err = e as Error;
      setErrorMsg(err.message || "Erro desconhecido");
      setIsMappingLoading(false);
    }
  };

  const handleConfirmMapping = async () => {
    // Normaliza linhas em modo preview com senhas mascaradas e indicação de erros
    const normalized = validatePreviewRows(rawData, mapping, selectedSoftware, customFields);
    setPreviewRows(normalized);
    setStep("preview");
  };

  const handleExecuteImport = async () => {
    setStep("processing");
    try {
      const res = await fetch("/api/import/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rows: rawData,
          mapping,
          mode,
          scope,
          softwareProductId: selectedSoftwareId
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Falha na importação");

      setResult(data);
      setStep("result");
    } catch (e: unknown) {
      const err = e as Error;
      setErrorMsg(err.message || "Erro na importação");
      setStep("preview"); // retorna para prévia em caso de erro na requisição
    }
  };

  return (
    <div className="flex flex-col gap-6">
      
      {/* STEPS UI */}
      {step === "input" && (
        <div className="glass-panel p-6 border border-brand-primary/40 rounded-2xl animate-in fade-in slide-in-from-bottom-4">
          <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
            <FileSpreadsheet className="h-6 w-6 text-brand-primary" />
            Importação Universal Multisoftware
          </h2>

          {errorMsg && (
            <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-sm font-bold flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 shrink-0" /> {errorMsg}
            </div>
          )}

          {/* 1. Selecionar o Software do Catálogo */}
          <div className="mb-6">
            <label className="block text-sm font-bold text-white mb-2 flex items-center gap-2">
              <Layers className="h-4 w-4 text-brand-secondary" />
              1. Qual software você deseja importar?
            </label>
            <select
              value={selectedSoftwareId}
              onChange={(e) => setSelectedSoftwareId(e.target.value)}
              className="w-full bg-[#090d16] border border-card-border text-white text-sm rounded-xl p-3 focus:ring-brand-primary focus:border-brand-primary font-semibold"
            >
              {softwareProducts.map((prod) => (
                <option key={prod.id} value={prod.id}>
                  {prod.name} ({ASSIGNMENT_MODELS[prod.assignment_model]})
                </option>
              ))}
            </select>

            {selectedSoftware && (
              <div className="mt-3 p-3 rounded-xl bg-black/30 border border-card-border flex flex-wrap items-center gap-4 text-xs text-gray-300">
                <span>Modelo: <strong className="text-white">{ASSIGNMENT_MODELS[selectedSoftware.assignment_model]}</strong></span>
                <span>Duração Padrão: <strong className="text-white">{DURATION_TYPES[selectedSoftware.default_duration_type]}</strong></span>
                {customFields.length > 0 && (
                  <span className="flex items-center gap-1 text-purple-400 font-bold">
                    <Tag className="h-3 w-3" /> {customFields.length} Campo(s) Personalizado(s) ativo(s)
                  </span>
                )}
              </div>
            )}
          </div>

          {/* 2. Selecionar Fonte de Dados */}
          <label className="block text-sm font-bold text-white mb-2 flex items-center gap-2">
            <Globe className="h-4 w-4 text-brand-secondary" />
            2. Fonte de Dados (Arquivo CSV ou Planilha Pública Google Sheets)
          </label>
          <div className="flex gap-4 mb-4">
            <button 
              type="button"
              onClick={() => setSourceType("csv")} 
              className={`flex-1 p-4 rounded-xl border flex flex-col items-center justify-center gap-2 transition-all ${
                sourceType === "csv" 
                  ? 'bg-brand-primary/10 border-brand-primary text-brand-primary' 
                  : 'bg-black/20 border-card-border text-gray-400 hover:bg-white/5'
              }`}
            >
              <Upload className="h-6 w-6" />
              <span className="font-bold text-sm">Upload CSV</span>
            </button>
            <button 
              type="button"
              onClick={() => setSourceType("sheets")} 
              className={`flex-1 p-4 rounded-xl border flex flex-col items-center justify-center gap-2 transition-all ${
                sourceType === "sheets" 
                  ? 'bg-brand-primary/10 border-brand-primary text-brand-primary' 
                  : 'bg-black/20 border-card-border text-gray-400 hover:bg-white/5'
              }`}
            >
              <LinkIcon className="h-6 w-6" />
              <span className="font-bold text-sm">Google Sheets (Link Público)</span>
            </button>
          </div>

          <div className="mb-6 p-4 rounded-xl bg-black/20 border border-card-border">
            {sourceType === "csv" && (
              <input 
                type="file" 
                accept=".csv" 
                onChange={(e) => setFile(e.target.files?.[0] || null)} 
                className="w-full text-sm text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-brand-primary/20 file:text-brand-primary hover:file:bg-brand-primary/30" 
              />
            )}
            {sourceType === "sheets" && (
              <input 
                type="url" 
                placeholder="https://docs.google.com/spreadsheets/d/..." 
                value={sheetsUrl} 
                onChange={(e) => setSheetsUrl(e.target.value)} 
                className="w-full bg-transparent border-none focus:outline-none text-white text-sm" 
              />
            )}
          </div>

          {/* 3. Modo e Escopo de Importação */}
          <h3 className="text-sm font-bold text-white mb-3">3. Modo e Escopo de Importação</h3>
          <div className="flex flex-col gap-3 mb-6">
            <label className={`p-4 rounded-xl border flex items-start gap-3 cursor-pointer transition-all ${mode === "add_new" ? 'bg-brand-secondary/10 border-brand-secondary/40' : 'bg-black/20 border-card-border opacity-60 hover:opacity-100'}`}>
              <input 
                type="radio" 
                className="mt-1" 
                checked={mode === "add_new"} 
                onChange={() => setMode("add_new")} 
              />
              <div>
                <p className="font-bold text-white text-sm">Adicionar apenas novos (Seguro / Default)</p>
                <p className="text-xs text-gray-400 mt-1">
                  Ignora e-mails que já existem no sistema. Adiciona novas licenças mantendo os dados e vínculos atuais intactos.
                </p>
              </div>
            </label>

            <label className={`p-4 rounded-xl border flex items-start gap-3 cursor-pointer transition-all ${mode === "replace_all" ? 'bg-red-500/10 border-red-500/40' : 'bg-black/20 border-card-border opacity-60 hover:opacity-100'}`}>
              <input 
                type="radio" 
                className="mt-1" 
                checked={mode === "replace_all"} 
                onChange={() => setMode("replace_all")} 
              />
              <div>
                <p className="font-bold text-red-400 text-sm flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" /> Substituir Tudo (Destrutivo)
                </p>
                <p className="text-xs text-red-400/70 mt-1">
                  Substitui as licenças e atribuições no banco pela planilha recém-enviada.
                </p>

                {mode === "replace_all" && (
                  <div className="mt-3 p-3 rounded-lg bg-black/40 border border-red-500/30 flex flex-col gap-2">
                    <p className="text-xs font-bold text-gray-200">Selecione o Escopo de Substituição:</p>
                    <label className="flex items-center gap-2 cursor-pointer text-xs text-gray-300">
                      <input 
                        type="radio" 
                        name="import_scope"
                        checked={scope === "SOFTWARE"} 
                        onChange={() => setScope("SOFTWARE")} 
                      />
                      <span>Apenas o software selecionado (<strong className="text-white">{selectedSoftware?.name}</strong>) — Não apaga outros softwares.</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer text-xs text-red-400">
                      <input 
                        type="radio" 
                        name="import_scope"
                        checked={scope === "GLOBAL"} 
                        onChange={() => setScope("GLOBAL")} 
                      />
                      <span>GLOBAL (Atenção: Substitui TODAS as licenças e funcionários de TODOS os softwares).</span>
                    </label>
                  </div>
                )}
              </div>
            </label>
          </div>

          <button 
            type="button"
            onClick={handleProcessInput} 
            disabled={isMappingLoading || (sourceType === "csv" && !file) || (sourceType === "sheets" && !sheetsUrl)} 
            className="w-full py-4 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-white font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center gap-2"
          >
            {isMappingLoading ? (
              <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <>
                Avançar para Mapeamento (IA) <ChevronRight className="h-5 w-5" />
              </>
            )}
          </button>
        </div>
      )}

      {step === "mapping" && (
        <ColumnMapper 
          headers={headers} 
          mapping={mapping} 
          rows={rawData} 
          setMapping={setMapping} 
          onConfirm={handleConfirmMapping} 
          onCancel={() => setStep("input")} 
          errorMsg={errorMsg}
          softwareName={selectedSoftware?.name}
          isM365={isM365}
          customFields={customFields}
        />
      )}

      {step === "preview" && (
        <ImportPreview 
          rows={previewRows}
          software={selectedSoftware}
          customFields={customFields}
          mode={mode}
          scope={scope}
          onConfirm={handleExecuteImport}
          onCancel={() => setStep("mapping")}
          errorMsg={errorMsg}
        />
      )}

      {step === "processing" && (
        <div className="glass-panel p-12 border border-brand-primary/40 rounded-2xl flex flex-col items-center justify-center text-center animate-in zoom-in-95">
          <div className="h-16 w-16 border-4 border-brand-primary border-t-transparent rounded-full animate-spin mb-6"></div>
          <h2 className="text-2xl font-bold text-white">
            Importando licenças de {selectedSoftware?.name || "Microsoft 365"}...
          </h2>
          <p className="text-gray-400 mt-2">
            Isso pode levar alguns minutos dependendo do tamanho da planilha.
          </p>
        </div>
      )}

      {step === "result" && result && (
        <ImportProgress 
          result={result} 
          softwareName={selectedSoftware?.name}
          onFinish={() => window.location.reload()} 
        />
      )}

    </div>
  );
}
