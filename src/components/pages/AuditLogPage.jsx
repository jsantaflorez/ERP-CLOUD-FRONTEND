// AuditLogPage.jsx — Bitácora general, paso 4 (2026-12-04).
// Quién hizo qué y cuándo en la empresa activa: comprobantes, cierres,
// catálogos, usuarios, importaciones e ingresos al sistema. Solo lectura
// (GET /v1/audit-logs, permiso AUDIT_VIEW). La hora llega ya en hora de
// Colombia desde el servidor: se muestra tal cual, sin convertir en el
// navegador. "Ver" abre el detalle con los campos que cambiaron.
import { useEffect, useState } from "react";
import AppHeader from "../common/AppHeader";
import Button from "../ui/Button";
import Modal from "../ui/Modal";
import { ExportMenu, RowActions, CARD, TABLE_WRAP, THEAD, THEAD_ROW, TH, TH_ACTIONS, TD, TD_ACTIONS } from "../ui/tableKit";
import { PeriodPresetSelect } from "../ui/PeriodPresetSelect";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../constants/apiErrors";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  addPdfReportHeader,
  addPdfRunningHeader,
  buildExcelHeaderRows,
  nowLocalIso,
  todayLocalIso,
} from "../../utils/reportExport";

const PAGE_SIZE = 50;
const EXPORT_MAX = 5000;

const ACTIONS = {
  es: {
    CREATE: "Crear", UPDATE: "Modificar", DUPLICATE: "Duplicar", ANNUL: "Anular",
    ACTIVATE: "Activar", DEACTIVATE: "Desactivar", DELETE: "Eliminar", CLOSE: "Cerrar",
    REOPEN: "Reabrir", IMPORT: "Importar", LOGIN_SUCCESS: "Ingreso", LOGIN_FAILURE: "Ingreso fallido",
    LOGIN_BLOCKED: "Ingreso bloqueado",
  },
  en: {
    CREATE: "Create", UPDATE: "Update", DUPLICATE: "Duplicate", ANNUL: "Annul",
    ACTIVATE: "Activate", DEACTIVATE: "Deactivate", DELETE: "Delete", CLOSE: "Close",
    REOPEN: "Reopen", IMPORT: "Import", LOGIN_SUCCESS: "Login", LOGIN_FAILURE: "Failed login",
    LOGIN_BLOCKED: "Blocked login",
  },
};

const ENTITIES = {
  es: {
    JOURNAL_ENTRY: "Comprobante", ACCOUNTING_PERIOD: "Período contable", FISCAL_YEAR: "Año fiscal",
    CHART_OF_ACCOUNTS: "Plan de cuentas", THIRD_PARTY: "Tercero", TAX: "Impuesto",
    DOCUMENT_TYPE: "Tipo de documento", COST_CENTER: "Centro de costo", COMPANY: "Empresa",
    USER: "Usuario", USER_ROLE: "Rol de usuario", ROLE: "Perfil", LEGAL_TEMPLATE: "Plantilla legal",
    IMPORT_PUC: "Importación PUC", IMPORT_THIRD_PARTIES: "Importación terceros",
    IMPORT_OPENING_BALANCES: "Importación saldos", SESSION: "Sesión", POSTING_REQUEST: "Solicitud de contabilización",
  },
  en: {
    JOURNAL_ENTRY: "Journal entry", ACCOUNTING_PERIOD: "Accounting period", FISCAL_YEAR: "Fiscal year",
    CHART_OF_ACCOUNTS: "Chart of accounts", THIRD_PARTY: "Third party", TAX: "Tax",
    DOCUMENT_TYPE: "Document type", COST_CENTER: "Cost center", COMPANY: "Company",
    USER: "User", USER_ROLE: "User role", ROLE: "Profile", LEGAL_TEMPLATE: "Legal template",
    IMPORT_PUC: "Chart import", IMPORT_THIRD_PARTIES: "Third-party import",
    IMPORT_OPENING_BALANCES: "Opening balance import", SESSION: "Session", POSTING_REQUEST: "Posting request",
  },
};

// Nombres en español de los campos más comunes del diff; el resto se muestra
// separando el camelCase ("costCenterName" -> "cost center name").
const FIELD_ES = {
  name: "Nombre", code: "Código", description: "Descripción", active: "Activo", rate: "Tarifa",
  mobile: "Celular", phone: "Teléfono", email: "Correo", address: "Dirección", firstName: "Nombres",
  lastName: "Apellidos", fullName: "Nombre completo", roles: "Roles", prefix: "Prefijo",
  currentConsecutive: "Consecutivo actual", documentNumber: "Número", entryDate: "Fecha",
  items: "Líneas", debit: "Débito", credit: "Crédito", accountCode: "Cuenta", accountName: "Nombre cuenta",
  thirdPartyName: "Tercero", costCenterName: "Centro de costo", legalName: "Razón social",
  tradeName: "Nombre comercial", businessName: "Razón social", cityName: "Ciudad", notes: "Notas",
  postingAccount: "Cuenta de movimiento", requiresThirdParty: "Exige tercero",
  requiresCostCenter: "Exige centro de costo", allowsMovement: "Permite movimiento",
  taxRegime: "Régimen fiscal", personType: "Tipo de persona", documentType: "Tipo de documento",
  verificationDigit: "DV", baseAmount: "Base", requiresBase: "Exige base", bodyHtml: "Cuerpo",
  footerHtml: "Pie", documentTitle: "Título",
};

const humanize = (key) => key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();

const fieldLabel = (key, language) => (language === "es" && FIELD_ES[key]) || humanize(key);

const valueText = (v) => {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "Sí" : "No";
  if (typeof v === "object") {
    const s = JSON.stringify(v);
    return s.length > 300 ? `${s.slice(0, 300)}…` : s;
  }
  return String(v);
};

// changesJson -> filas { field, before, after } para mostrar y exportar.
function diffRows(changesJson) {
  if (!changesJson) return [];
  let parsed;
  try {
    parsed = typeof changesJson === "string" ? JSON.parse(changesJson) : changesJson;
  } catch {
    return [];
  }
  if (parsed.changes) {
    return Object.entries(parsed.changes).map(([field, c]) => ({ field, before: c?.before, after: c?.after }));
  }
  if (parsed.after) {
    return Object.entries(parsed.after).map(([field, v]) => ({ field, before: undefined, after: v }));
  }
  if (parsed.before) {
    return Object.entries(parsed.before).map(([field, v]) => ({ field, before: v, after: undefined }));
  }
  return [];
}

// "2026-12-04T18:54:17.432-05:00" -> "04/12/2026 18:54:17" (ya en hora Colombia).
const formatWhen = (iso) => {
  if (!iso) return "—";
  const [d, rest = ""] = iso.split("T");
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y} ${rest.slice(0, 8)}`;
};

const ACTION_TONE = {
  ANNUL: "bg-red-50 text-red-700 ring-red-600/20",
  DELETE: "bg-red-50 text-red-700 ring-red-600/20",
  DEACTIVATE: "bg-amber-50 text-amber-800 ring-amber-600/20",
  LOGIN_FAILURE: "bg-amber-50 text-amber-800 ring-amber-600/20",
  LOGIN_BLOCKED: "bg-red-50 text-red-700 ring-red-600/20",
  CLOSE: "bg-indigo-50 text-indigo-800 ring-indigo-600/20",
  REOPEN: "bg-indigo-50 text-indigo-800 ring-indigo-600/20",
  CREATE: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
};

// initialFilters: { from, to, entity, q } cuando se abre desde otra pantalla
// (p. ej. "Bitácora del período" en Períodos Contables).
function AuditLogPage({ language = "es", initialFilters = null }) {
  const lang = language === "en" ? "en" : "es";
  const t = {
    es: {
      title: "Bitácora", subtitle: "Quién hizo qué y cuándo en esta empresa",
      startDate: "Desde", endDate: "Hasta", user: "Usuario", allUsers: "Todos los usuarios",
      action: "Acción", allActions: "Todas las acciones", entity: "Elemento", allEntities: "Todos los elementos",
      text: "Texto", textPlaceholder: "Nombre, número, motivo…", search: "Consultar", searching: "Consultando…",
      when: "Fecha y hora", summary: "Resumen", ip: "IP", reason: "Motivo", changes: "Cambios",
      field: "Campo", before: "Antes", after: "Después", noResults: "No hay registros con estos filtros.",
      view: "Ver", detailTitle: "Detalle del registro", close: "Cerrar", noChanges: "Sin detalle de campos.",
      of: "de", prev: "Anterior", next: "Siguiente", exportTitle: "Bitácora", generatedAt: "Generado",
      exporting: "Exportando…", export: "Exportar", records: "registros",
      exportCapped: (n) => `Se exportan los ${n} registros más recientes; acote el rango para ver el resto.`,
    },
    en: {
      title: "Audit log", subtitle: "Who did what and when in this company",
      startDate: "From", endDate: "To", user: "User", allUsers: "All users",
      action: "Action", allActions: "All actions", entity: "Item", allEntities: "All items",
      text: "Text", textPlaceholder: "Name, number, reason…", search: "Search", searching: "Searching…",
      when: "Date and time", summary: "Summary", ip: "IP", reason: "Reason", changes: "Changes",
      field: "Field", before: "Before", after: "After", noResults: "No records match these filters.",
      view: "View", detailTitle: "Record detail", close: "Close", noChanges: "No field detail.",
      of: "of", prev: "Previous", next: "Next", exportTitle: "Audit log", generatedAt: "Generated",
      exporting: "Exporting…", export: "Export", records: "records",
      exportCapped: (n) => `Only the ${n} most recent records are exported; narrow the range to see the rest.`,
    },
  }[lang];

  const today = todayLocalIso();
  const [startDate, setStartDate] = useState(initialFilters?.from || `${today.slice(0, 7)}-01`);
  const [endDate, setEndDate] = useState(initialFilters?.to || today);
  const [user, setUser] = useState("");
  const [action, setAction] = useState("");
  const [entity, setEntity] = useState(initialFilters?.entity || "");
  const [text, setText] = useState(initialFilters?.q || "");
  const [users, setUsers] = useState([]);
  const [companyLegalName, setCompanyLegalName] = useState(null);

  const [result, setResult] = useState(null); // { items, total, page, size }
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [detail, setDetail] = useState(null);

  const { session } = useAuth();
  const activeTenantId = session.companyName || session.companyId;

  useEffect(() => {
    api.get("/v1/audit-logs/users")
      .then((res) => setUsers(Array.isArray(res.data?.data) ? res.data.data : []))
      .catch(() => setUsers([]));
    api.get("/v1/companies/me")
      .then((res) => { if (res.data?.success) setCompanyLegalName(res.data.data?.legalName || null); })
      .catch(() => {});
  }, []);

  const params = (p, size) => ({
    from: startDate, to: endDate,
    user: user || undefined, action: action || undefined, entity: entity || undefined,
    q: text.trim() || undefined, page: p, size,
  });

  const load = async (p) => {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.get("/v1/audit-logs", { params: params(p, PAGE_SIZE) });
      setResult(res.data?.data ?? null);
      setPage(p);
    } catch (err) {
      setError(getApiErrorMessage(err, language, err?.message));
    } finally {
      setLoading(false);
    }
  };

  // Primera consulta al abrir (mes en curso).
  useEffect(() => {
    load(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    load(0);
  };

  const actionLabel = (a) => ACTIONS[lang][a] || a;
  const entityLabel = (e) => ENTITIES[lang][e] || e;
  const itemText = (r) => [entityLabel(r.entityType), r.entityLabel].filter(Boolean).join(": ");
  const changesText = (r) => diffRows(r.changesJson)
    .map((d) => `${fieldLabel(d.field, lang)}: ${d.before === undefined ? "" : `${valueText(d.before)} → `}${valueText(d.after)}`)
    .join("; ");

  const items = result?.items || [];
  const total = result?.total || 0;
  const hasData = items.length > 0;
  const firstRow = total === 0 ? 0 : page * PAGE_SIZE + 1;
  const lastRow = Math.min(total, (page + 1) * PAGE_SIZE);

  const reportPeriodLabel = () => `${startDate} — ${endDate}`;
  const exportFileStem = () => `${t.exportTitle.replace(/\s+/g, "_")}_${startDate}_${endDate}`;

  // Exporta TODO lo que cumple los filtros (hasta EXPORT_MAX), no solo la página.
  const fetchAllForExport = async () => {
    const res = await api.get("/v1/audit-logs", { params: params(0, EXPORT_MAX) });
    const data = res.data?.data;
    if ((data?.total || 0) > EXPORT_MAX) setNotice(t.exportCapped(EXPORT_MAX));
    return data?.items || [];
  };

  const headerInfo = () => ({
    companyName: companyLegalName || activeTenantId,
    reportTitle: t.exportTitle,
    period: reportPeriodLabel(),
    generatedAtLabel: t.generatedAt,
    generatedAt: nowLocalIso(),
  });

  const exportHead = [t.when, t.user, t.action, t.entity, t.summary, t.changes, t.reason, t.ip];
  const exportRow = (r) => [
    formatWhen(r.occurredAt), r.userEmail || "", actionLabel(r.action), itemText(r),
    r.summary || "", changesText(r), r.reason || "", r.ip || "",
  ];

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const rows = await fetchAllForExport();
      const sheet = XLSX.utils.aoa_to_sheet([
        ...buildExcelHeaderRows(headerInfo()),
        exportHead,
        ...rows.map(exportRow),
        [],
        [t.records, rows.length],
      ]);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, sheet, t.exportTitle.slice(0, 31));
      XLSX.writeFile(workbook, `${exportFileStem()}.xlsx`);
    } catch (err) {
      setError(getApiErrorMessage(err, language, err?.message));
    } finally {
      setExporting(false);
    }
  };

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      const rows = await fetchAllForExport();
      const doc = new jsPDF({ orientation: "landscape" });
      const info = headerInfo();
      const cursorY = addPdfReportHeader(doc, info);
      const pageBeforeTable = doc.internal.getCurrentPageInfo().pageNumber;
      autoTable(doc, {
        startY: cursorY,
        head: [exportHead],
        body: rows.map(exportRow),
        styles: { fontSize: 7, overflow: "linebreak" },
        headStyles: { fillColor: [30, 41, 59] },
        columnStyles: { 0: { cellWidth: 28 }, 1: { cellWidth: 38 }, 2: { cellWidth: 20 }, 5: { cellWidth: 70 } },
        margin: { top: 20, bottom: 15 },
        didDrawPage: (data) => {
          if (data.pageNumber > pageBeforeTable) addPdfRunningHeader(doc, info);
        },
      });
      doc.save(`${exportFileStem()}.pdf`);
    } catch (err) {
      setError(getApiErrorMessage(err, language, err?.message));
    } finally {
      setExporting(false);
    }
  };

  const labelCls = "text-[10px] font-black text-slate-500 uppercase tracking-widest";
  const inputCls = "rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-500";

  return (
    <div className="space-y-4 p-4">
      <AppHeader title={t.title} subtitle={t.subtitle} tenantId={activeTenantId} />

      <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-4 rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <PeriodPresetSelect startDate={startDate} endDate={endDate} onChange={(s, e) => { setStartDate(s); setEndDate(e); }} language={language} />
        <div className="flex flex-col gap-1">
          <label className={labelCls}>{t.startDate}</label>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputCls} />
        </div>
        <div className="flex flex-col gap-1">
          <label className={labelCls}>{t.endDate}</label>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputCls} />
        </div>
        <div className="flex min-w-[200px] flex-col gap-1">
          <label className={labelCls}>{t.user}</label>
          <select value={user} onChange={(e) => setUser(e.target.value)} className={inputCls}>
            <option value="">{t.allUsers}</option>
            {users.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>
        <div className="flex min-w-[160px] flex-col gap-1">
          <label className={labelCls}>{t.action}</label>
          <select value={action} onChange={(e) => setAction(e.target.value)} className={inputCls}>
            <option value="">{t.allActions}</option>
            {Object.entries(ACTIONS[lang]).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="flex min-w-[180px] flex-col gap-1">
          <label className={labelCls}>{t.entity}</label>
          <select value={entity} onChange={(e) => setEntity(e.target.value)} className={inputCls}>
            <option value="">{t.allEntities}</option>
            {Object.entries(ENTITIES[lang]).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="flex min-w-[200px] flex-col gap-1">
          <label className={labelCls}>{t.text}</label>
          <input type="text" value={text} onChange={(e) => setText(e.target.value)} placeholder={t.textPlaceholder} className={inputCls} />
        </div>
        <Button type="submit" variant="primary" loading={loading}>
          {loading ? t.searching : t.search}
        </Button>
      </form>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>}
      {notice && <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{notice}</div>}

      {result && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              {activeTenantId && <strong>{activeTenantId}</strong>} — {reportPeriodLabel()} · {total} {t.records}
            </p>
            {hasData && (
              <ExportMenu label={exporting ? t.exporting : t.export} onExcel={handleExportExcel} onPdf={handleExportPdf} disabled={exporting} />
            )}
          </div>

          {!hasData ? (
            <div className="rounded-xl border border-gray-100 bg-white p-10 text-center text-slate-500 shadow-sm">{t.noResults}</div>
          ) : (
            <div className={`${CARD} overflow-hidden`}>
              <div className={TABLE_WRAP}>
                <table className="w-full text-sm">
                  <thead className={THEAD}>
                    <tr className={THEAD_ROW}>
                      <th className={TH}>{t.when}</th>
                      <th className={TH}>{t.user}</th>
                      <th className={TH}>{t.action}</th>
                      <th className={TH}>{t.entity}</th>
                      <th className={`${TH} w-full`}>{t.summary}</th>
                      <th className={TH}>{t.ip}</th>
                      <th className={TH_ACTIONS} />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((r) => (
                      <tr key={r.id} className="group hover:bg-slate-50">
                        <td className={`${TD} whitespace-nowrap tabular-nums text-slate-700`}>{formatWhen(r.occurredAt)}</td>
                        <td className={`${TD} whitespace-nowrap text-slate-700`}>{r.userEmail || "—"}</td>
                        <td className={`${TD} whitespace-nowrap`}>
                          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${ACTION_TONE[r.action] || "bg-slate-50 text-slate-700 ring-slate-500/20"}`}>
                            {actionLabel(r.action)}
                          </span>
                        </td>
                        <td className={`${TD} max-w-[18rem] truncate text-slate-700`} title={itemText(r)}>{itemText(r)}</td>
                        <td className={`${TD} max-w-0 truncate text-slate-500`} title={r.summary || ""}>
                          {r.summary || (diffRows(r.changesJson).length ? changesText(r) : "—")}
                        </td>
                        <td className={`${TD} whitespace-nowrap text-xs text-slate-500`}>{r.ip || "—"}</td>
                        <td className={TD_ACTIONS}>
                          <RowActions labels={{ view: t.view }} itemLabel={r.entityLabel || ""} onView={() => setDetail(r)} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2 text-xs text-slate-500">
                <span>{firstRow}–{lastRow} {t.of} {total}</span>
                <div className="flex gap-2">
                  <Button variant="secondary" size="xs" disabled={loading || page === 0} onClick={() => load(page - 1)}>{t.prev}</Button>
                  <Button variant="secondary" size="xs" disabled={loading || lastRow >= total} onClick={() => load(page + 1)}>{t.next}</Button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {detail && (
        <Modal title={t.detailTitle} subtitle={`${formatWhen(detail.occurredAt)} · ${detail.userEmail || "—"}`} onClose={() => setDetail(null)} size="lg" closeLabel={t.close}>
          <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-1.5 text-sm">
            <dt className="text-slate-500">{t.action}</dt><dd className="text-slate-900">{actionLabel(detail.action)}</dd>
            <dt className="text-slate-500">{t.entity}</dt><dd className="text-slate-900">{itemText(detail) || "—"}</dd>
            <dt className="text-slate-500">{t.summary}</dt><dd className="text-slate-900">{detail.summary || "—"}</dd>
            {detail.reason && (<><dt className="text-slate-500">{t.reason}</dt><dd className="text-slate-900">{detail.reason}</dd></>)}
            <dt className="text-slate-500">{t.ip}</dt><dd className="text-slate-900">{detail.ip || "—"}</dd>
          </dl>
          <h3 className="mt-5 mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">{t.changes}</h3>
          {diffRows(detail.changesJson).length === 0 ? (
            <p className="text-sm text-slate-500">{t.noChanges}</p>
          ) : (
            <div className="max-h-[50vh] overflow-auto rounded-lg border border-slate-200">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-3 py-2">{t.field}</th>
                    <th className="px-3 py-2">{t.before}</th>
                    <th className="px-3 py-2">{t.after}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {diffRows(detail.changesJson).map((d) => (
                    <tr key={d.field} className="align-top">
                      <td className="px-3 py-1.5 font-medium text-slate-700">{fieldLabel(d.field, lang)}</td>
                      <td className="px-3 py-1.5 break-all text-red-700">{d.before === undefined ? "" : valueText(d.before)}</td>
                      <td className="px-3 py-1.5 break-all text-emerald-700">{d.after === undefined ? "" : valueText(d.after)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

export default AuditLogPage;
