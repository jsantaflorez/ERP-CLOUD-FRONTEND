import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import AppHeader from "../common/AppHeader";
import Button from "../ui/Button";
import Alert from "../ui/Alert";
import StatusBadge from "../ui/StatusBadge";
import CatalogComboBox from "../ui/CatalogComboBox";
import { card, hintClass, inputClass, labelClass, table } from "../ui/tokens";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../constants/apiErrors";
import { P } from "../../utils/permissions";

// FE paso 5.4 D3 (2026-12-28): facturas de venta de la empresa activa.
// Ver: INVOICE_READ. Crear, emitir, firmar, enviar y consultar: INVOICE_ISSUE
// (por defecto solo el Administrador, V33). Flujo:
//   borrador -> Emitir (toma el número) -> Firmar -> Enviar a la DIAN -> Consultar.
// En habilitación el envío es asíncrono (set de pruebas): "Consultar" trae el resultado.

const TEXT = {
  es: {
    title: "Facturas de venta",
    subtitle: "Facturación electrónica DIAN",
    newInvoice: "+ Nueva factura",
    number: "Número",
    date: "Fecha",
    customer: "Cliente",
    total: "Total",
    status: "Estado",
    actions: "Acciones",
    none: "No hay facturas.",
    draft: "Borrador",
    statuses: { DRAFT: "Borrador", ISSUED: "Emitida", SENT: "Enviada", ACCEPTED: "Aceptada DIAN", REJECTED: "Rechazada DIAN", CONTINGENCY: "Contingencia" },
    issue: "Emitir",
    sign: "Firmar",
    send: "Enviar a la DIAN",
    check: "Consultar DIAN",
    pdf: "PDF",
    history: "Envíos",
    confirmIssue: "Al emitir se asigna el número y la factura ya no se puede modificar. ¿Continuar?",
    paymentForm: "Forma de pago",
    cash: "Contado",
    credit: "Crédito",
    dueDate: "Vence",
    notes: "Notas",
    lines: "Líneas",
    description: "Descripción",
    quantity: "Cantidad",
    unitPrice: "Valor unitario",
    discount: "Descuento",
    taxes: "Impuestos",
    addLine: "+ Línea",
    remove: "Quitar",
    saveDraft: "Guardar borrador",
    cancel: "Cerrar",
    saved: "Borrador guardado.",
    issued: "Factura emitida.",
    signed: "Factura firmada.",
    sent: "Envío registrado.",
    checked: "Consulta registrada.",
    attempt: "Intento",
    operation: "Operación",
    outcome: "Resultado",
    message: "Mensaje",
    outcomes: { ACCEPTED: "Aceptado", REJECTED: "Rechazado", IN_PROCESS: "En proceso", TRANSPORT_ERROR: "Sin respuesta", SERVICE_ERROR: "Error del servicio" },
    loading: "Cargando...",
    cufe: "CUFE",
    noIva: "Sin impuesto",
    kind: "Tipo",
    kinds: { FV: "Factura", NC: "Nota crédito", ND: "Nota débito" },
    creditNote: "Nota crédito",
    debitNote: "Nota débito",
    noteOf: (kind, number) => `${kind} de la factura ${number}`,
    concept: "Concepto de corrección",
    chooseConcept: "Seleccione…",
    concepts: {
      NC: { 1: "Devolución parcial de los bienes y/o no aceptación parcial del servicio", 2: "Anulación de la factura (saldo completo)",
        3: "Rebaja o descuento parcial o total", 4: "Ajuste de precio", 5: "Descuento comercial por pronto pago", 6: "Descuento comercial por volumen de ventas" },
      ND: { 1: "Intereses", 2: "Gastos por cobrar", 3: "Cambio del valor", 4: "Otros" },
    },
    noteHint: "Ajuste las líneas a lo que corrige la nota. Las notas no llevan descuento por línea: registre el valor neto.",
    refersTo: "Factura",
    cude: "CUDE",
  },
  en: {
    title: "Sales invoices",
    subtitle: "DIAN electronic invoicing",
    newInvoice: "+ New invoice",
    number: "Number",
    date: "Date",
    customer: "Customer",
    total: "Total",
    status: "Status",
    actions: "Actions",
    none: "No invoices.",
    draft: "Draft",
    statuses: { DRAFT: "Draft", ISSUED: "Issued", SENT: "Sent", ACCEPTED: "Accepted by DIAN", REJECTED: "Rejected by DIAN", CONTINGENCY: "Contingency" },
    issue: "Issue",
    sign: "Sign",
    send: "Send to DIAN",
    check: "Check DIAN",
    pdf: "PDF",
    history: "Submissions",
    confirmIssue: "Issuing assigns the number and the invoice can no longer be changed. Continue?",
    paymentForm: "Payment",
    cash: "Cash",
    credit: "Credit",
    dueDate: "Due",
    notes: "Notes",
    lines: "Lines",
    description: "Description",
    quantity: "Quantity",
    unitPrice: "Unit price",
    discount: "Discount",
    taxes: "Taxes",
    addLine: "+ Line",
    remove: "Remove",
    saveDraft: "Save draft",
    cancel: "Close",
    saved: "Draft saved.",
    issued: "Invoice issued.",
    signed: "Invoice signed.",
    sent: "Submission recorded.",
    checked: "Status check recorded.",
    attempt: "Attempt",
    operation: "Operation",
    outcome: "Result",
    message: "Message",
    outcomes: { ACCEPTED: "Accepted", REJECTED: "Rejected", IN_PROCESS: "In process", TRANSPORT_ERROR: "No answer", SERVICE_ERROR: "Service error" },
    loading: "Loading...",
    cufe: "CUFE",
    noIva: "No tax",
    kind: "Type",
    kinds: { FV: "Invoice", NC: "Credit note", ND: "Debit note" },
    creditNote: "Credit note",
    debitNote: "Debit note",
    noteOf: (kind, number) => `${kind} for invoice ${number}`,
    concept: "Correction concept",
    chooseConcept: "Select…",
    concepts: {
      NC: { 1: "Partial return of goods / partial non-acceptance of the service", 2: "Invoice annulment (full balance)",
        3: "Partial or total rebate or discount", 4: "Price adjustment", 5: "Prompt payment discount", 6: "Volume discount" },
      ND: { 1: "Interest", 2: "Expenses to collect", 3: "Change of value", 4: "Other" },
    },
    noteHint: "Adjust the lines to what the note corrects. Notes have no line discounts: enter the net amount.",
    refersTo: "Invoice",
    cude: "CUDE",
  },
};

const STATUS_TONE = { DRAFT: "neutral", ISSUED: "neutral", SENT: "warning", ACCEPTED: "success", REJECTED: "danger", CONTINGENCY: "warning" };
const EMPTY_LINE = { description: "", quantity: "1", unitPrice: "", discountAmount: "", taxId: "" };
const money = (v) => (v == null ? "" : Number(v).toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

function SalesInvoicesPage({ language = "es" }) {
  const t = TEXT[language] || TEXT.es;
  const { session, can } = useAuth();
  const activeTenantId = session.companyName || session.companyId;
  const canIssue = typeof can === "function" ? can(P.INVOICE_ISSUE) : true;

  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [taxes, setTaxes] = useState([]);
  const [editing, setEditing] = useState(null); // draft form or null
  const [customer, setCustomer] = useState(null);
  const [history, setHistory] = useState({ id: null, rows: [] });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/v1/sales-documents", { params: { size: 100 } });
      setDocs(res.data.data?.content || []);
      setError(null);
    } catch (e) {
      setError(getApiErrorMessage(e, language));
    } finally {
      setLoading(false);
    }
  }, [language]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!canIssue) return;
    api.get("/v1/taxes")
      .then((r) => setTaxes((r.data.data || []).filter((x) => x.active && x.category !== "RETENCION")))
      .catch(() => {});
  }, [canIssue]);

  const run = async (fn, ok) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(ok);
      await load();
    } catch (e) {
      setError(getApiErrorMessage(e, language));
    } finally {
      setBusy(false);
    }
  };

  const openNew = () => {
    setCustomer(null);
    setEditing({ kind: "FV", customerId: null, paymentForm: "1", dueDate: "", notes: "", lines: [{ ...EMPTY_LINE }] });
  };

  // Nota crédito / débito: parte de las líneas de la factura aceptada; el cliente es el de la factura.
  const openNote = async (invoice, kind) => {
    setError(null);
    setNotice(null);
    try {
      const res = await api.get(`/v1/sales-documents/${invoice.id}/lines`);
      const lines = (res.data.data || []).map((l) => ({
        description: l.description || "",
        quantity: String(l.quantity ?? "1"),
        // Valor neto por unidad (las notas no llevan descuento por línea).
        unitPrice: String(Number(l.quantity) > 0 ? Number(l.lineExtensionAmount) / Number(l.quantity) : l.unitPrice),
        discountAmount: "",
        taxId: l.taxIds && l.taxIds.length ? String(l.taxIds[0]) : "",
      }));
      setCustomer(null);
      setEditing({
        kind,
        referencedDocumentId: invoice.id,
        referenceNumber: `${invoice.prefix || ""}${invoice.number}`,
        correctionConceptCode: "",
        customerId: invoice.customerId,
        paymentForm: invoice.paymentForm || "1",
        dueDate: "",
        notes: "",
        lines: lines.length ? lines : [{ ...EMPTY_LINE }],
      });
    } catch (e) {
      setError(getApiErrorMessage(e, language));
    }
  };

  const setLine = (i, patch) => setEditing((f) => ({ ...f, lines: f.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) }));

  const saveDraft = () => run(async () => {
    const isNote = editing.kind !== "FV";
    await api.post("/v1/sales-documents", {
      kind: editing.kind,
      referencedDocumentId: isNote ? editing.referencedDocumentId : null,
      correctionConceptCode: isNote ? editing.correctionConceptCode : null,
      customerId: editing.customerId,
      paymentForm: editing.paymentForm,
      dueDate: editing.paymentForm === "2" ? editing.dueDate || null : null,
      notes: editing.notes || null,
      lines: editing.lines.map((l) => ({
        description: l.description,
        quantity: Number(l.quantity),
        unitPrice: Number(l.unitPrice),
        discountAmount: !isNote && l.discountAmount ? Number(l.discountAmount) : 0,
        taxIds: l.taxId ? [Number(l.taxId)] : [],
      })),
    });
    setEditing(null);
  }, t.saved);

  const issue = (d) => {
    if (!window.confirm(t.confirmIssue)) return;
    run(() => api.post(`/v1/sales-documents/${d.id}/issue`), t.issued);
  };
  const sign = (d) => run(() => api.post(`/v1/sales-documents/${d.id}/sign`), t.signed);
  const send = (d) => run(async () => { await api.post(`/v1/sales-documents/${d.id}/send`); await showHistory(d.id); }, t.sent);
  const check = (d) => run(async () => { await api.post(`/v1/sales-documents/${d.id}/status`); await showHistory(d.id); }, t.checked);

  const showHistory = async (id) => {
    const res = await api.get(`/v1/sales-documents/${id}/submissions`);
    setHistory({ id, rows: res.data.data || [] });
  };

  const openPdf = async (d) => {
    try {
      const res = await api.get(`/v1/sales-documents/${d.id}/pdf`, { responseType: "blob" });
      const url = URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
      window.open(url, "_blank", "noopener");
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
      setError(getApiErrorMessage(e, language));
    }
  };

  const draftReady = editing && editing.customerId && editing.lines.length > 0
    && editing.lines.every((l) => l.description.trim() && Number(l.quantity) > 0 && l.unitPrice !== "")
    && (editing.paymentForm === "1" || editing.dueDate)
    && (editing.kind === "FV" || editing.correctionConceptCode);
  const editingNote = editing && editing.kind !== "FV";

  return (
    <div className="flex flex-col gap-4 p-6">
      <AppHeader title={t.title} subtitle={t.subtitle} tenantId={activeTenantId} language={language} />
      {error && <Alert tone="error">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      {canIssue && !editing && (
        <div><Button onClick={openNew}>{t.newInvoice}</Button></div>
      )}

      {editing && (
        <section className={`${card} p-4`}>
          {editingNote && (
            <>
              <h2 className="mb-1 text-sm font-bold text-slate-800">{t.noteOf(t.kinds[editing.kind], editing.referenceNumber)}</h2>
              <p className={`${hintClass} mb-3`}>{t.noteHint}</p>
            </>
          )}
          <div className="grid gap-3 md:grid-cols-4">
            {editingNote ? (
              <label className="flex flex-col gap-1 md:col-span-2">
                <span className={labelClass}>{t.concept}</span>
                <select className={inputClass()} value={editing.correctionConceptCode}
                        onChange={(e) => setEditing({ ...editing, correctionConceptCode: e.target.value })}>
                  <option value="">{t.chooseConcept}</option>
                  {Object.entries(t.concepts[editing.kind]).map(([code, label]) => (
                    <option key={code} value={code}>{code} — {label}</option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="flex flex-col gap-1 md:col-span-2">
                <span className={labelClass}>{t.customer}</span>
                <CatalogComboBox
                  kind="thirdParty"
                  language={language}
                  value={editing.customerId}
                  selectedRecord={customer}
                  onChange={(id, record) => { setCustomer(record); setEditing((f) => ({ ...f, customerId: id })); }}
                  className="relative"
                />
              </label>
            )}
            <label className="flex flex-col gap-1">
              <span className={labelClass}>{t.paymentForm}</span>
              <select className={inputClass()} value={editing.paymentForm} onChange={(e) => setEditing({ ...editing, paymentForm: e.target.value })}>
                <option value="1">{t.cash}</option>
                <option value="2">{t.credit}</option>
              </select>
            </label>
            {editing.paymentForm === "2" && (
              <label className="flex flex-col gap-1">
                <span className={labelClass}>{t.dueDate}</span>
                <input type="date" className={inputClass()} value={editing.dueDate} onChange={(e) => setEditing({ ...editing, dueDate: e.target.value })} />
              </label>
            )}
            <label className="flex flex-col gap-1 md:col-span-4">
              <span className={labelClass}>{t.notes}</span>
              <input className={inputClass()} value={editing.notes} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} />
            </label>
          </div>

          <p className={`${labelClass} mt-4`}>{t.lines}</p>
          <div className={`${table.wrapper} mt-1`}>
            <table className={table.table}>
              <thead className={table.thead}>
                <tr>
                  <th className={table.th}>{t.description}</th>
                  <th className={table.thNum}>{t.quantity}</th>
                  <th className={table.thNum}>{t.unitPrice}</th>
                  <th className={table.thNum}>{t.discount}</th>
                  <th className={table.th}>{t.taxes}</th>
                  <th className={table.th} />
                </tr>
              </thead>
              <tbody className={table.tbody}>
                {editing.lines.map((l, i) => (
                  <tr key={i}>
                    <td className={table.td}><input className={inputClass()} value={l.description} onChange={(e) => setLine(i, { description: e.target.value })} /></td>
                    <td className={table.td}><input type="number" min="0" step="any" className={`${inputClass()} w-24 text-right`} value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} /></td>
                    <td className={table.td}><input type="number" min="0" step="any" className={`${inputClass()} w-36 text-right`} value={l.unitPrice} onChange={(e) => setLine(i, { unitPrice: e.target.value })} /></td>
                    <td className={table.td}><input type="number" min="0" step="any" disabled={editingNote} className={`${inputClass()} w-28 text-right`} value={editingNote ? "" : l.discountAmount} onChange={(e) => setLine(i, { discountAmount: e.target.value })} /></td>
                    <td className={table.td}>
                      <select className={inputClass()} value={l.taxId} onChange={(e) => setLine(i, { taxId: e.target.value })}>
                        <option value="">{t.noIva}</option>
                        {taxes.map((x) => <option key={x.id} value={x.id}>{x.fullDescription || `${x.code} - ${x.name}`}</option>)}
                      </select>
                    </td>
                    <td className={table.td}>
                      {editing.lines.length > 1 && (
                        <Button size="xs" variant="ghost" onClick={() => setEditing((f) => ({ ...f, lines: f.lines.filter((_, j) => j !== i) }))}>{t.remove}</Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setEditing((f) => ({ ...f, lines: [...f.lines, { ...EMPTY_LINE }] }))}>{t.addLine}</Button>
            <Button size="sm" disabled={busy || !draftReady} onClick={saveDraft}>{t.saveDraft}</Button>
            <Button variant="ghost" size="sm" onClick={() => setEditing(null)}>{t.cancel}</Button>
          </div>
        </section>
      )}

      <div className={table.wrapper}>
        <table className={table.table}>
          <thead className={table.thead}>
            <tr>
              <th className={table.th}>{t.number}</th>
              <th className={table.th}>{t.kind}</th>
              <th className={table.th}>{t.date}</th>
              <th className={table.thNum}>{t.total}</th>
              <th className={table.th}>{t.status}</th>
              <th className={table.th}>{t.actions}</th>
            </tr>
          </thead>
          <tbody className={table.tbody}>
            {loading && <tr><td colSpan={6} className={table.empty}>{t.loading}</td></tr>}
            {!loading && docs.length === 0 && <tr><td colSpan={6} className={table.empty}>{t.none}</td></tr>}
            {docs.map((d) => (
              <tr key={d.id} className={table.row}>
                <td className={table.td}>
                  {d.number ? `${d.prefix || ""}${d.number}` : <span className={hintClass}>{t.draft} #{d.id}</span>}
                  {d.cufeCude && <div className="max-w-xs truncate font-mono text-[10px] text-slate-500" title={d.cufeCude}>{d.kind === "FV" ? t.cufe : t.cude} {d.cufeCude}</div>}
                </td>
                <td className={table.td}>
                  {t.kinds[d.kind] || d.kind}
                  {d.referencedDocumentId && (() => {
                    const ref = docs.find((x) => x.id === d.referencedDocumentId);
                    return ref ? <div className={hintClass}>{t.refersTo} {ref.prefix || ""}{ref.number}</div> : null;
                  })()}
                </td>
                <td className={table.td}>{d.issueAt ? String(d.issueAt).slice(0, 10) : ""}</td>
                <td className={table.tdNum}>{money(d.payableAmount)}</td>
                <td className={table.td}><StatusBadge tone={STATUS_TONE[d.status] || "neutral"}>{t.statuses[d.status] || d.status}</StatusBadge></td>
                <td className={table.td}>
                  <div className="flex flex-wrap gap-1">
                    {canIssue && d.status === "DRAFT" && <Button size="xs" disabled={busy} onClick={() => issue(d)}>{t.issue}</Button>}
                    {canIssue && d.status === "ISSUED" && !d.signed && <Button size="xs" disabled={busy} onClick={() => sign(d)}>{t.sign}</Button>}
                    {canIssue && d.signed && ["ISSUED", "SENT", "REJECTED"].includes(d.status) && <Button size="xs" disabled={busy} onClick={() => send(d)}>{t.send}</Button>}
                    {canIssue && d.status === "SENT" && <Button size="xs" variant="secondary" disabled={busy} onClick={() => check(d)}>{t.check}</Button>}
                    <Button size="xs" variant="ghost" onClick={() => openPdf(d)}>{t.pdf}</Button>
                    {d.status !== "DRAFT" && <Button size="xs" variant="ghost" onClick={() => showHistory(d.id)}>{t.history}</Button>}
                    {canIssue && !editing && d.kind === "FV" && d.status === "ACCEPTED" && (
                      <>
                        <Button size="xs" variant="secondary" disabled={busy} onClick={() => openNote(d, "NC")}>{t.creditNote}</Button>
                        <Button size="xs" variant="secondary" disabled={busy} onClick={() => openNote(d, "ND")}>{t.debitNote}</Button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {history.id && (
        <section className={`${card} p-4`}>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800">{t.history} #{history.id}</h2>
            <Button size="xs" variant="ghost" onClick={() => setHistory({ id: null, rows: [] })}>{t.cancel}</Button>
          </div>
          <div className={table.wrapper}>
            <table className={table.table}>
              <thead className={table.thead}>
                <tr>
                  <th className={table.th}>{t.attempt}</th>
                  <th className={table.th}>{t.date}</th>
                  <th className={table.th}>{t.operation}</th>
                  <th className={table.th}>{t.outcome}</th>
                  <th className={table.th}>{t.message}</th>
                </tr>
              </thead>
              <tbody className={table.tbody}>
                {history.rows.map((s) => (
                  <tr key={s.attempt}>
                    <td className={table.td}>{s.attempt}</td>
                    <td className={table.td}>{String(s.sentAt).replace("T", " ").slice(0, 19)}</td>
                    <td className={table.td}>{s.operation}</td>
                    <td className={table.td}>
                      <StatusBadge tone={s.outcome === "ACCEPTED" ? "success" : s.outcome === "REJECTED" ? "danger" : "warning"}>
                        {t.outcomes[s.outcome] || s.outcome}
                      </StatusBadge>
                    </td>
                    <td className={`${table.td} whitespace-pre-line text-xs`}>{[s.statusMessage, s.errors].filter(Boolean).join("\n")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

SalesInvoicesPage.propTypes = { language: PropTypes.string };

export default SalesInvoicesPage;
