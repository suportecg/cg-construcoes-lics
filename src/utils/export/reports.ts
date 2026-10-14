import type ExcelJS from "exceljs";

export interface ReportSubscriptionItem {
  id: string;
  name: string;
  account_email?: string | null;
  slots_total?: number | null;
  expiration_date?: string | null;
  activation_date?: string | null;
  package_type?: string | null;
  duration_type?: string | null;
  renewal_type?: string | null;
  organization_unit?: string | null;
  serial_number?: string | null;
  billing_amount?: number | null;
  billing_currency?: string | null;
  software_product_id?: string | null;
  software_product?: {
    id?: string;
    name?: string;
    slug?: string;
    assignment_model?: string;
  } | null;
}

export interface ReportAssignmentItem {
  id: string;
  subscription_id?: string | null;
  employee_id?: string | null;
  employees?: {
    id?: string;
    name?: string;
    email?: string;
    corporate_email?: string;
    department?: string;
  } | null;
}

export interface ReportEmployeeItem {
  id: string;
  name: string;
  email?: string | null;
  corporate_email?: string | null;
  department?: string | null;
}

export type UrgencyStatus =
  | "EXPIRED"
  | "CRITICAL"
  | "EXPIRING"
  | "AUTO"
  | "PERPETUAL"
  | "REGULAR";

export interface EnrichedSubscriptionReportRow {
  id: string;
  name: string;
  softwareName: string;
  packageType: string;
  accountEmail: string;
  organizationUnit: string;
  totalSlots: number;
  inUseCount: number;
  reservedSlotsCount: number;
  freeSlotsCount: number;
  hasManyFreeSlots: boolean;
  occupancyLabel: string;
  expirationDateFormatted: string;
  daysRemaining: number | null;
  urgencyStatus: UrgencyStatus;
  urgencyBadge: string;
  alertsText: string;
  isImportantAlert: boolean;
  usersNamesList: string[];
  slotsDetails: {
    slotNumber: number;
    status: "OCUPADO" | "CONTA_PRONTA" | "LIVRE";
    userName: string;
    userEmail: string;
    department: string;
  }[];
}

export function buildEnrichedReportData(
  subs: ReportSubscriptionItem[],
  assigns: ReportAssignmentItem[],
  defaultSoftwareName = "Microsoft 365"
): {
  rows: EnrichedSubscriptionReportRow[];
  summary: {
    totalAccounts: number;
    totalSlots: number;
    totalInUse: number;
    totalFree: number;
    expiredCount: number;
    expiringSoonCount: number;
    manyFreeAccountsCount: number;
  };
} {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let totalSlots = 0;
  let totalInUse = 0;
  let totalFree = 0;
  let expiredCount = 0;
  let expiringSoonCount = 0;
  let manyFreeAccountsCount = 0;

  const rows: EnrichedSubscriptionReportRow[] = subs.map((sub) => {
    const subAssigns = assigns.filter((a) => a.subscription_id === sub.id);
    const softwareName =
      sub.software_product?.name || defaultSoftwareName || "Software";
    const isSingleModel =
      sub.software_product?.assignment_model &&
      sub.software_product.assignment_model !== "MULTI_SLOT";

    const maxSlots = isSingleModel
      ? 1
      : Math.max(sub.slots_total || 6, subAssigns.length);

    const realAssigns = subAssigns.filter(
      (a) => a.employees?.name && a.employees.name !== "Sem usuário"
    );
    const reservedAssigns = subAssigns.filter(
      (a) => a.employees?.name === "Sem usuário"
    );

    const inUseCount = realAssigns.length;
    const reservedSlotsCount = reservedAssigns.length;
    const freeSlotsCount = Math.max(0, maxSlots - inUseCount);

    // Considera "muita licença livre" se for multi-slot e tiver >= 2 vagas livres (ou >= 50% ociosa)
    const hasManyFreeSlots =
      maxSlots > 1 && (freeSlotsCount >= 2 || freeSlotsCount / maxSlots >= 0.5);

    const cleanEmail =
      sub.account_email &&
      !sub.account_email.endsWith("@licencecontrol.local")
        ? sub.account_email
        : "Não informado";

    // Avaliação de vencimento e importância
    const isPerp =
      sub.duration_type === "PERPETUAL" ||
      sub.duration_type === "NO_EXPIRATION";
    const isAuto =
      sub.renewal_type === "AUTOMATIC_CARD" ||
      sub.expiration_date?.startsWith("2099");

    let urgencyStatus: UrgencyStatus = "REGULAR";
    let urgencyBadge = "EM DIA";
    let expirationDateFormatted = "—";
    let daysRemaining: number | null = null;

    if (isPerp) {
      urgencyStatus = "PERPETUAL";
      urgencyBadge = "VITALÍCIA";
      expirationDateFormatted = "Vitalícia";
    } else if (isAuto) {
      urgencyStatus = "AUTO";
      urgencyBadge = "CARTÃO AUTO";
      expirationDateFormatted = "Renovação Automática";
    } else if (sub.expiration_date) {
      const [y, m, d] = sub.expiration_date.split("T")[0].split("-");
      expirationDateFormatted = y && m && d ? `${d}/${m}/${y}` : sub.expiration_date;

      const expDate = new Date(sub.expiration_date);
      expDate.setHours(0, 0, 0, 0);
      daysRemaining = Math.ceil(
        (expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
      );

      if (daysRemaining < 0) {
        urgencyStatus = "EXPIRED";
        urgencyBadge = `IMPORTANTE: VENCIDA (${Math.abs(daysRemaining)}d atrás)`;
      } else if (daysRemaining <= 30) {
        urgencyStatus = "CRITICAL";
        urgencyBadge =
          daysRemaining === 0
            ? "IMPORTANTE: VENCE HOJE!"
            : `IMPORTANTE: VENCE EM ${daysRemaining} DIAS`;
      } else if (daysRemaining <= 90) {
        urgencyStatus = "EXPIRING";
        urgencyBadge = `ATENÇÃO: VENCE EM ${daysRemaining} DIAS`;
      } else {
        urgencyStatus = "REGULAR";
        urgencyBadge = `EM DIA (${daysRemaining} dias)`;
      }
    } else {
      urgencyStatus = "EXPIRED";
      urgencyBadge = "SEM DATA / PENDENTE";
    }

    const alertsList: string[] = [];
    if (urgencyStatus === "EXPIRED") {
      alertsList.push("URGENTE: LICENÇA VENCIDA");
      expiredCount++;
    } else if (urgencyStatus === "CRITICAL" || urgencyStatus === "EXPIRING") {
      alertsList.push(
        `IMPORTANTE: VAI VENCER (${daysRemaining}d)`
      );
      expiringSoonCount++;
    }

    if (hasManyFreeSlots) {
      alertsList.push(
        `MUITAS VAGAS LIVRES (${freeSlotsCount} de ${maxSlots} disponíveis)`
      );
      manyFreeAccountsCount++;
    } else if (freeSlotsCount === 1 && maxSlots > 1) {
      alertsList.push("1 vaga livre");
    }

    const isImportantAlert =
      urgencyStatus === "EXPIRED" ||
      urgencyStatus === "CRITICAL" ||
      urgencyStatus === "EXPIRING";

    const usersNamesList = realAssigns.map(
      (a) =>
        `${a.employees?.name || "Colaborador"}${
          a.employees?.department ? ` (${a.employees.department})` : ""
        }`
    );

    const slotsDetails = Array.from({ length: maxSlots }).map((_, idx) => {
      const assign = subAssigns[idx];
      if (!assign) {
        return {
          slotNumber: idx + 1,
          status: "LIVRE" as const,
          userName: "— Vaga Livre —",
          userEmail: "—",
          department: "—",
        };
      }
      if (assign.employees?.name === "Sem usuário") {
        return {
          slotNumber: idx + 1,
          status: "CONTA_PRONTA" as const,
          userName: "Disponível (Conta Pronta s/ Usuário)",
          userEmail: assign.employees?.email || "—",
          department: "—",
        };
      }
      return {
        slotNumber: idx + 1,
        status: "OCUPADO" as const,
        userName: assign.employees?.name || "Colaborador",
        userEmail:
          assign.employees?.corporate_email || assign.employees?.email || "—",
        department: assign.employees?.department || "Não informado",
      };
    });

    totalSlots += maxSlots;
    totalInUse += inUseCount;
    totalFree += freeSlotsCount;

    return {
      id: sub.id,
      name: sub.name || "Sem Nome",
      softwareName,
      packageType:
        sub.package_type || (maxSlots > 1 ? `Family (${maxSlots} vagas)` : "Individual"),
      accountEmail: cleanEmail,
      organizationUnit: sub.organization_unit || "Matriz / Geral",
      totalSlots: maxSlots,
      inUseCount,
      reservedSlotsCount,
      freeSlotsCount,
      hasManyFreeSlots,
      occupancyLabel: `${inUseCount} / ${maxSlots} (${freeSlotsCount} livre${
        freeSlotsCount === 1 ? "" : "s"
      })`,
      expirationDateFormatted,
      daysRemaining,
      urgencyStatus,
      urgencyBadge,
      alertsText: alertsList.length > 0 ? alertsList.join(" • ") : "Regular / Otimizada",
      isImportantAlert,
      usersNamesList,
      slotsDetails,
    };
  });

  // Ordenar: primeiro as IMPORTANTES (Vencidas -> Críticas -> A vencer), depois as com mais vagas livres, depois por nome
  rows.sort((a, b) => {
    const priorityScore = (r: EnrichedSubscriptionReportRow) => {
      if (r.urgencyStatus === "EXPIRED") return 1;
      if (r.urgencyStatus === "CRITICAL") return 2;
      if (r.urgencyStatus === "EXPIRING") return 3;
      if (r.hasManyFreeSlots) return 4;
      return 5;
    };
    const scoreA = priorityScore(a);
    const scoreB = priorityScore(b);
    if (scoreA !== scoreB) return scoreA - scoreB;
    return a.name.localeCompare(b.name);
  });

  return {
    rows,
    summary: {
      totalAccounts: rows.length,
      totalSlots,
      totalInUse,
      totalFree,
      expiredCount,
      expiringSoonCount,
      manyFreeAccountsCount,
    },
  };
}

/**
 * Exporta Relatório Executivo & Detalhado em PDF elegante (Paisagem A4)
 */
export async function exportLicensingReportPDF(params: {
  title?: string;
  subtitle?: string;
  subs: ReportSubscriptionItem[];
  assigns: ReportAssignmentItem[];
  unassignedEmployees?: ReportEmployeeItem[];
  defaultSoftwareName?: string;
}) {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const { rows, summary } = buildEnrichedReportData(
    params.subs,
    params.assigns,
    params.defaultSoftwareName
  );

  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const nowStr = new Date().toLocaleString("pt-BR");
  const reportTitle =
    params.title || "Relatório Executivo de Licenças, Vagas e Vencimentos";
  const reportSubtitle =
    params.subtitle ||
    "Controle de Ocupação por Conta (Family / Corporativo), Alertas de Renovação e Disponibilidade";

  // 1. Banner Superior Elegante
  doc.setFillColor(24, 30, 44);
  doc.rect(0, 0, 297, 28, "F");

  // Faixa de Destaque Laranja/Primária
  doc.setFillColor(233, 84, 32);
  doc.rect(0, 27, 297, 1.5, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(reportTitle, 14, 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(200, 206, 218);
  doc.text(reportSubtitle, 14, 18.5);
  doc.text(`Gerado em: ${nowStr}`, 283, 12, { align: "right" });
  doc.text("LicenceControl — Gestão Corporativa", 283, 18.5, { align: "right" });

  // 2. Cards de Resumo Executivo (KPIs)
  const kpis = [
    {
      label: "CONTAS / PACOTES",
      value: String(summary.totalAccounts),
      sub: `${summary.totalSlots} vagas totais`,
      bg: [241, 245, 249] as [number, number, number],
      text: [15, 23, 42] as [number, number, number],
      border: [203, 213, 225] as [number, number, number],
    },
    {
      label: "USUÁRIOS ALOCADOS",
      value: `${summary.totalInUse} / ${summary.totalSlots}`,
      sub: `${
        summary.totalSlots > 0
          ? Math.round((summary.totalInUse / summary.totalSlots) * 100)
          : 0
      }% de ocupação`,
      bg: [236, 253, 245] as [number, number, number],
      text: [6, 95, 70] as [number, number, number],
      border: [167, 243, 208] as [number, number, number],
    },
    {
      label: "LICENÇAS LIVRES",
      value: String(summary.totalFree),
      sub: `${summary.manyFreeAccountsCount} conta(s) c/ muita vaga livre`,
      bg: [239, 246, 255] as [number, number, number],
      text: [30, 64, 175] as [number, number, number],
      border: [191, 219, 254] as [number, number, number],
    },
    {
      label: "A VENCER (IMPORTANTE)",
      value: String(summary.expiringSoonCount),
      sub: "Próximos 90 dias",
      bg:
        summary.expiringSoonCount > 0
          ? ([254, 243, 199] as [number, number, number])
          : ([241, 245, 249] as [number, number, number]),
      text:
        summary.expiringSoonCount > 0
          ? ([180, 83, 9] as [number, number, number])
          : ([71, 85, 105] as [number, number, number]),
      border:
        summary.expiringSoonCount > 0
          ? ([252, 211, 77] as [number, number, number])
          : ([203, 213, 225] as [number, number, number]),
    },
    {
      label: "VENCIDAS (CRÍTICO)",
      value: String(summary.expiredCount),
      sub: summary.expiredCount > 0 ? "Ação imediata!" : "Nenhuma vencida",
      bg:
        summary.expiredCount > 0
          ? ([254, 226, 226] as [number, number, number])
          : ([241, 245, 249] as [number, number, number]),
      text:
        summary.expiredCount > 0
          ? ([185, 28, 28] as [number, number, number])
          : ([71, 85, 105] as [number, number, number]),
      border:
        summary.expiredCount > 0
          ? ([252, 165, 165] as [number, number, number])
          : ([203, 213, 225] as [number, number, number]),
    },
  ];

  const cardWidth = 51.8;
  const gap = 2.5;
  kpis.forEach((kpi, idx) => {
    const x = 14 + idx * (cardWidth + gap);
    const y = 33;
    doc.setFillColor(...kpi.bg);
    doc.setDrawColor(...kpi.border);
    doc.roundedRect(x, y, cardWidth, 18, 2, 2, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(...kpi.text);
    doc.text(kpi.label, x + 3, y + 5);

    doc.setFontSize(12);
    doc.text(kpi.value, x + 3, y + 11.5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.8);
    doc.text(kpi.sub, x + 3, y + 15.8);
  });

  // 3. Tabela Principal: Contas, Quantidade de Usuários, Vagas Livres, Vencimentos e Destaques
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(24, 30, 44);
  doc.text(
    "1. Visão Geral das Contas, Quantidade de Usuários, Vencimentos e Alertas",
    14,
    57
  );

  const tableBody = rows.map((r) => [
    r.name,
    r.softwareName,
    r.accountEmail,
    `${r.inUseCount} de ${r.totalSlots} usuário(s)`,
    r.freeSlotsCount === 0
      ? "Lotada (0 livres)"
      : r.hasManyFreeSlots
      ? `${r.freeSlotsCount} LIVRES (Muita vaga)`
      : `${r.freeSlotsCount} livre(s)`,
    r.expirationDateFormatted,
    r.urgencyBadge,
    r.usersNamesList.length > 0
      ? r.usersNamesList.join(", ")
      : "Nenhum usuário alocado",
  ]);

  autoTable(doc, {
    startY: 60,
    head: [
      [
        "Conta / Identificação",
        "Software",
        "E-mail da Conta",
        "Qtd. Usuários",
        "Licenças Livres",
        "Vencimento",
        "Status / Importância",
        "Colaboradores Alocados nesta Conta",
      ],
    ],
    body: tableBody,
    theme: "grid",
    styles: {
      fontSize: 7.5,
      cellPadding: 2.2,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      valign: "middle",
    },
    headStyles: {
      fillColor: [24, 30, 44],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.8,
    },
    columnStyles: {
      0: { cellWidth: 32, fontStyle: "bold" },
      1: { cellWidth: 24 },
      2: { cellWidth: 42 },
      3: { cellWidth: 25, halign: "center" },
      4: { cellWidth: 28, halign: "center" },
      5: { cellWidth: 23, halign: "center" },
      6: { cellWidth: 38, halign: "center", fontStyle: "bold" },
      7: { cellWidth: 57 },
    },
    didParseCell(data) {
      if (data.section === "body") {
        const rowData = rows[data.row.index];
        if (!rowData) return;

        // Destacar linhas com vencimento próximo ou vencidas
        if (rowData.urgencyStatus === "EXPIRED") {
          if (data.column.index === 6 || data.column.index === 5) {
            data.cell.styles.fillColor = [254, 226, 226];
            data.cell.styles.textColor = [185, 28, 28];
          }
        } else if (
          rowData.urgencyStatus === "CRITICAL" ||
          rowData.urgencyStatus === "EXPIRING"
        ) {
          if (data.column.index === 6 || data.column.index === 5) {
            data.cell.styles.fillColor = [254, 243, 199];
            data.cell.styles.textColor = [180, 83, 9];
          }
        } else if (rowData.urgencyStatus === "AUTO" || rowData.urgencyStatus === "PERPETUAL") {
          if (data.column.index === 6) {
            data.cell.styles.fillColor = [243, 232, 255];
            data.cell.styles.textColor = [107, 33, 168];
          }
        }

        // Destacar contas com muitas licenças livres
        if (data.column.index === 4) {
          if (rowData.hasManyFreeSlots) {
            data.cell.styles.fillColor = [219, 234, 254];
            data.cell.styles.textColor = [29, 78, 216];
            data.cell.styles.fontStyle = "bold";
          } else if (rowData.freeSlotsCount === 0) {
            data.cell.styles.textColor = [100, 116, 139];
          }
        }
      }
    },
  });

  // 4. Se houver colaboradores sem licença, adiciona seção no relatório
  const realUnassigned = (params.unassignedEmployees || []).filter(
    (e) => e.name !== "Sem usuário"
  );
  if (realUnassigned.length > 0) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lastY = (doc as any).lastAutoTable?.finalY || 150;
    const startUnassignedY = lastY + 10 > 180 ? (doc.addPage(), 20) : lastY + 10;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(185, 28, 28);
    doc.text(
      `2. Colaboradores Aguardando Licença (${realUnassigned.length} pendentes)`,
      14,
      startUnassignedY
    );

    autoTable(doc, {
      startY: startUnassignedY + 3,
      head: [["Nome do Colaborador", "Setor / Obra", "E-mail Corporativo", "Situação"]],
      body: realUnassigned.map((emp) => [
        emp.name,
        emp.department || "Não informado",
        emp.corporate_email || emp.email || "Sem e-mail",
        "PENDENTE DE LICENÇA",
      ]),
      theme: "grid",
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [185, 28, 28], textColor: [255, 255, 255] },
    });
  }

  // Numeração de páginas no rodapé
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Página ${i} de ${pageCount} • LicenceControl Relatório Oficial`,
      148.5,
      204,
      { align: "center" }
    );
  }

  const fileDate = new Date().toISOString().split("T")[0];
  doc.save(`relatorio-licencas-${fileDate}.pdf`);
}

/**
 * Exporta Planilha Excel (.xlsx) rica com múltiplas abas, cores, filtros e formatação condicional
 */
export async function exportLicensingReportXLSX(params: {
  title?: string;
  subs: ReportSubscriptionItem[];
  assigns: ReportAssignmentItem[];
  unassignedEmployees?: ReportEmployeeItem[];
  defaultSoftwareName?: string;
}) {
  const ExcelJSModule = await import("exceljs");
  const WorkbookClass =
    ExcelJSModule.default?.Workbook || ExcelJSModule.Workbook;
  const workbook: ExcelJS.Workbook = new WorkbookClass();

  workbook.creator = "LicenceControl";
  workbook.created = new Date();

  const { rows, summary } = buildEnrichedReportData(
    params.subs,
    params.assigns,
    params.defaultSoftwareName
  );

  // =========================================================================
  // ABA 1: VISÃO GERAL DAS CONTAS (Ocupação, Vencimento, Alertas Importantes)
  // =========================================================================
  const wsAccounts = workbook.addWorksheet("1. Visão Geral das Contas", {
    views: [{ state: "frozen", ySplit: 5 }],
  });

  // Título Principal
  wsAccounts.mergeCells("A1:J1");
  const titleCell = wsAccounts.getCell("A1");
  titleCell.value =
    params.title ||
    "RELATÓRIO EXECUTIVO DE LICENÇAS, CONTAS FAMILY E VENCIMENTOS";
  titleCell.font = { name: "Calibri", size: 14, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF181E2C" },
  };
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  wsAccounts.getRow(1).height = 28;

  // Subtítulo com KPIs resumidos
  wsAccounts.mergeCells("A2:J2");
  const subCell = wsAccounts.getCell("A2");
  subCell.value = `Gerado em ${new Date().toLocaleString("pt-BR")}  |  Total de Contas: ${
    summary.totalAccounts
  }  |  Usuários Alocados: ${summary.totalInUse}/${
    summary.totalSlots
  }  |  Vagas Livres: ${summary.totalFree}  |  A Vencer (Importante): ${
    summary.expiringSoonCount
  }  |  Vencidas: ${summary.expiredCount}`;
  subCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFE95420" } };
  subCell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFF8FAFC" },
  };
  subCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  wsAccounts.getRow(2).height = 20;

  // Legenda de Cores na Linha 3
  wsAccounts.mergeCells("A3:J3");
  const legendCell = wsAccounts.getCell("A3");
  legendCell.value =
    "LEGENDA DE DESTAQUES:  [Vermelho] Licença Vencida (Crítico)   •   [Amarelo/Laranja] IMPORTANTE: Vai vencer em breve   •   [Azul] Conta com muitas licenças livres   •   [Verde] Em dia / Ocupação saudável";
  legendCell.font = { name: "Calibri", size: 9, italic: true, color: { argb: "FF475569" } };
  wsAccounts.getRow(3).height = 18;

  wsAccounts.getRow(4).height = 8;

  // Cabeçalho da Tabela (Linha 5)
  const accountHeaders = [
    "Conta / Identificação",
    "Software",
    "Plano / Tipo",
    "E-mail da Conta (Login)",
    "Unidade / Obra",
    "Total de Vagas",
    "Usuários na Conta",
    "Licenças Livres",
    "Data de Vencimento",
    "Status / Alerta Importante",
    "Colaboradores Alocados",
  ];

  const headerRow = wsAccounts.getRow(5);
  headerRow.values = accountHeaders;
  headerRow.height = 24;

  headerRow.eachCell((cell) => {
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1E293B" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: "FF334155" } },
      bottom: { style: "medium", color: { argb: "FFE95420" } },
      left: { style: "thin", color: { argb: "FF334155" } },
      right: { style: "thin", color: { argb: "FF334155" } },
    };
  });

  // Popular linhas
  rows.forEach((r, idx) => {
    const rowIndex = 6 + idx;
    const row = wsAccounts.getRow(rowIndex);
    row.values = [
      r.name,
      r.softwareName,
      r.packageType,
      r.accountEmail,
      r.organizationUnit,
      r.totalSlots,
      r.inUseCount,
      r.freeSlotsCount,
      r.expirationDateFormatted,
      r.alertsText,
      r.usersNamesList.length > 0
        ? r.usersNamesList.join(", ")
        : "Sem usuários alocados",
    ];
    row.height = 22;

    const isEven = idx % 2 === 0;
    const baseBg = isEven ? "FFFFFFFF" : "FFF8FAFC";

    row.eachCell((cell, colNumber) => {
      cell.font = { name: "Calibri", size: 10, color: { argb: "FF0F172A" } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: baseBg },
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FFE2E8F0" } },
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };

      if ([6, 7, 8, 9].includes(colNumber)) {
        cell.alignment = { vertical: "middle", horizontal: "center" };
      } else {
        cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
      }
    });

    // Destaque 1: Coluna de Licenças Livres (Coluna 8)
    const freeCell = row.getCell(8);
    if (r.hasManyFreeSlots) {
      freeCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFDBEAFE" }, // Azul claro
      };
      freeCell.font = {
        name: "Calibri",
        size: 10,
        bold: true,
        color: { argb: "FF1D4ED8" },
      };
    } else if (r.freeSlotsCount === 0) {
      freeCell.font = {
        name: "Calibri",
        size: 10,
        color: { argb: "FF94A3B8" },
      };
    } else {
      freeCell.font = {
        name: "Calibri",
        size: 10,
        bold: true,
        color: { argb: "FF059669" },
      };
    }

    // Destaque 2: Colunas de Vencimento (9) e Status/Alerta (10)
    const expCell = row.getCell(9);
    const statusCell = row.getCell(10);

    if (r.urgencyStatus === "EXPIRED") {
      expCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } };
      expCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFB91C1C" } };
      statusCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } };
      statusCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFB91C1C" } };
    } else if (r.urgencyStatus === "CRITICAL" || r.urgencyStatus === "EXPIRING") {
      expCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } };
      expCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFB45309" } };
      statusCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } };
      statusCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFB45309" } };
    } else if (r.hasManyFreeSlots) {
      statusCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDBEAFE" } };
      statusCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF1D4ED8" } };
    } else {
      statusCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCFCE7" } };
      statusCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF15803D" } };
    }

    row.getCell(1).font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0F172A" } };
  });

  // Ajustar larguras das colunas da Aba 1
  const colWidths1 = [28, 20, 18, 34, 20, 15, 18, 16, 20, 38, 48];
  colWidths1.forEach((w, i) => {
    wsAccounts.getColumn(i + 1).width = w;
  });

  wsAccounts.autoFilter = {
    from: { row: 5, column: 1 },
    to: { row: 5 + rows.length, column: 11 },
  };

  // =========================================================================
  // ABA 2: DETALHAMENTO DE VAGAS E USUÁRIOS POR CONTA (Slot a Slot)
  // =========================================================================
  const wsSlots = workbook.addWorksheet("2. Detalhamento de Vagas", {
    views: [{ state: "frozen", ySplit: 3 }],
  });

  wsSlots.mergeCells("A1:H1");
  const slotsTitle = wsSlots.getCell("A1");
  slotsTitle.value = "DETALHAMENTO SLOT A SLOT (USUÁRIOS ALOCADOS E VAGAS LIVRES POR CONTA)";
  slotsTitle.font = { name: "Calibri", size: 13, bold: true, color: { argb: "FFFFFFFF" } };
  slotsTitle.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF181E2C" } };
  slotsTitle.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  wsSlots.getRow(1).height = 26;

  const slotHeaders = [
    "Conta / Assinatura",
    "Software",
    "E-mail Principal da Conta",
    "Vaga #",
    "Status da Vaga",
    "Colaborador Alocado",
    "Setor / Obra",
    "E-mail do Colaborador / Vaga",
  ];
  const slotHeaderRow = wsSlots.getRow(3);
  slotHeaderRow.values = slotHeaders;
  slotHeaderRow.height = 22;
  slotHeaderRow.eachCell((cell) => {
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E293B" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });

  let slotRowIdx = 4;
  rows.forEach((r) => {
    r.slotsDetails.forEach((slot) => {
      const row = wsSlots.getRow(slotRowIdx++);
      row.values = [
        r.name,
        r.softwareName,
        r.accountEmail,
        `Vaga ${slot.slotNumber} de ${r.totalSlots}`,
        slot.status === "OCUPADO"
          ? "Em Uso"
          : slot.status === "CONTA_PRONTA"
          ? "Livre (Conta Pronta)"
          : "Vaga Livre",
        slot.userName,
        slot.department,
        slot.userEmail,
      ];
      row.height = 19;

      const statusCell = row.getCell(5);
      if (slot.status === "OCUPADO") {
        statusCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCFCE7" } };
        statusCell.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: "FF15803D" } };
      } else if (slot.status === "CONTA_PRONTA") {
        statusCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } };
        statusCell.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: "FFB45309" } };
      } else {
        statusCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDBEAFE" } };
        statusCell.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: "FF1D4ED8" } };
      }
    });
  });

  const colWidths2 = [28, 20, 34, 16, 20, 32, 22, 34];
  colWidths2.forEach((w, i) => {
    wsSlots.getColumn(i + 1).width = w;
  });

  wsSlots.autoFilter = {
    from: { row: 3, column: 1 },
    to: { row: Math.max(3, slotRowIdx - 1), column: 8 },
  };

  // =========================================================================
  // ABA 3: ALERTAS IMPORTANTES (Vencendo, Vencidas e Contas Ociosas)
  // =========================================================================
  const wsAlerts = workbook.addWorksheet("3. Destaques e Alertas");
  wsAlerts.mergeCells("A1:F1");
  const alertTitle = wsAlerts.getCell("A1");
  alertTitle.value =
    "PAINEL DE AÇÃO: CONTAS PRÓXIMAS DO VENCIMENTO, VENCIDAS OU COM MUITAS VAGAS LIVRES";
  alertTitle.font = { name: "Calibri", size: 13, bold: true, color: { argb: "FFFFFFFF" } };
  alertTitle.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFC7162B" } };
  alertTitle.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  wsAlerts.getRow(1).height = 26;

  const alertRows = rows.filter(
    (r) => r.isImportantAlert || r.hasManyFreeSlots
  );

  const alertHeaderRow = wsAlerts.getRow(3);
  alertHeaderRow.values = [
    "Prioridade / Motivo do Alerta",
    "Conta / Identificação",
    "Software",
    "E-mail da Conta",
    "Vencimento",
    "Ocupação Atual",
  ];
  alertHeaderRow.height = 22;
  alertHeaderRow.eachCell((cell) => {
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E293B" } };
  });

  alertRows.forEach((r, idx) => {
    const row = wsAlerts.getRow(4 + idx);
    row.values = [
      r.alertsText,
      r.name,
      r.softwareName,
      r.accountEmail,
      r.expirationDateFormatted,
      `${r.inUseCount} em uso / ${r.freeSlotsCount} livre(s) (Total: ${r.totalSlots})`,
    ];
    row.height = 21;

    const prioCell = row.getCell(1);
    if (r.urgencyStatus === "EXPIRED") {
      prioCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } };
      prioCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFB91C1C" } };
    } else if (r.isImportantAlert) {
      prioCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } };
      prioCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFB45309" } };
    } else {
      prioCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDBEAFE" } };
      prioCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF1D4ED8" } };
    }
  });

  [44, 28, 20, 34, 20, 30].forEach((w, i) => {
    wsAlerts.getColumn(i + 1).width = w;
  });

  // Gerar e baixar arquivo .xlsx no navegador
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const fileDate = new Date().toISOString().split("T")[0];
  link.href = url;
  link.download = `planilha-licencas-${fileDate}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
