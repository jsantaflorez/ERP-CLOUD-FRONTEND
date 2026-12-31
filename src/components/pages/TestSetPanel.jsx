import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import Button from "../ui/Button";
import Alert from "../ui/Alert";
import StatusBadge from "../ui/StatusBadge";
import CatalogComboBox from "../ui/CatalogComboBox";
import { card, hintClass, inputClass, labelClass, table } from "../ui/tokens";
import api from "../../services/api";
import { getApiErrorMessage } from "../../constants/apiErrors";

/**
 * FE paso 5.5: asistente del set de pruebas de habilitación. Crea y envía las facturas de prueba UNA por llamada
 * (el backend no espera muchas respuestas de la DIAN en una sola petición) y consulta el resultado de 5 en 5.
 */
const TEXT = {
  es: {
    title: "Set de pruebas de habilitación",
    intro: "ZORU crea, emite, firma y envía las facturas de prueba al set de la DIAN. Las facturas de prueba no tienen efecto contable.",
    quantity: "Cantidad de facturas",
    quantityHint: "La que pida el portal de habilitación de la DIAN para esta empresa.",
    customer: "Cliente de prueba",
    tax: "Impuesto",
    noTax: "Sin impuesto",
    description: "Descripción",
    defaultDescription: "Servicio de prueba habilitación DIAN",
    price: "Valor antes de impuestos",
    generate: "Generar y enviar set",
    sending: (n, total) => `Enviando ${n} de ${total}…`,
    sentDone: (n) => `${n} facturas de prueba enviadas. Espere unos minutos y consulte el resultado.`,
    stoppedAt: (n) => `Se detuvo después de ${n} envíos.`,
    refresh: "Consultar resultado",
    checking: (n, total) => `Consultando ${n} de ${total}…`,
    checked: "Resultado consultado.",
    total: "Enviadas",
    accepted: "Aceptadas",
    rejected: "Rechazadas",
    inProcess: "En proceso",
    notSent: "Sin respuesta",
    setAnswer: "Respuesta de la DIAN sobre el set",
    setAcceptedTitle: "¡Set de pruebas aceptado!",
    nextSteps: [
      "En el portal de la DIAN (habilitación), confirme que la empresa quedó habilitada.",
      "Solicite o asocie el rango de numeración de producción y consulte su clave técnica.",
      "En esta pantalla: cambie el ambiente a Producción, borre el TestSetId, registre la resolución de producción y guarde.",
    ],
    number: "Número",
    status: "Estado",
    value: "Total",
    message: "Último mensaje",
    empty: "Aún no se han enviado facturas al set.",
    statuses: { ISSUED: "Emitida", SENT: "En proceso", ACCEPTED: "Aceptada", REJECTED: "Rechazada", DRAFT: "Borrador", CONTINGENCY: "Contingencia" },
  },
  en: {
    title: "Habilitación test set",
    intro: "ZORU creates, issues, signs and sends the test invoices to the DIAN set. Test invoices have no accounting effect.",
    quantity: "Number of invoices",
    quantityHint: "The number the DIAN habilitación portal asks for this company.",
    customer: "Test customer",
    tax: "Tax",
    noTax: "No tax",
    description: "Description",
    defaultDescription: "Servicio de prueba habilitación DIAN",
    price: "Amount before taxes",
    generate: "Generate and send set",
    sending: (n, total) => `Sending ${n} of ${total}…`,
    sentDone: (n) => `${n} test invoices sent. Wait a few minutes and check the result.`,
    stoppedAt: (n) => `Stopped after ${n} sends.`,
    refresh: "Check result",
    checking: (n, total) => `Checking ${n} of ${total}…`,
    checked: "Result checked.",
    total: "Sent",
    accepted: "Accepted",
    rejected: "Rejected",
    inProcess: "In process",
    notSent: "No answer",
    setAnswer: "DIAN answer about the set",
    setAcceptedTitle: "Test set accepted!",
    nextSteps: [
      "In the DIAN portal (habilitación), confirm the company is enabled.",
      "Request or associate the production numbering range and look up its technical key.",
      "On this screen: switch the environment to Production, clear the TestSetId, add the production resolution and save.",
    ],
    number: "Number",
    status: "Status",
    value: "Total",
    message: "Last message",
    empty: "No invoices have been sent to the set yet.",
    statuses: { ISSUED: "Issued", SENT: "In process", ACCEPTED: "Accepted", REJECTED: "Rejected", DRAFT: "Draft", CONTINGENCY: "Contingency" },
  },
};

const STATUS_TONE = { ISSUED: "neutral", SENT: "warning", ACCEPTED: "success", REJECTED: "danger" };
const REFRESH_BATCH = 5;

function money(v) {
  return v == null ? "" : Number(v).toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function TestSetPanel({ language = "es" }) {
  const t = TEXT[language] || TEXT.es;
  const [summary, setSummary] = useState(null);
  const [taxes, setTaxes] = useState([]);
  const [customer, setCustomer] = useState(null);
  const [form, setForm] = useState({ quantity: "", customerId: null, taxId: "", description: "", unitPrice: "100000" });
  const [progress, setProgress] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/v1/billing/test-set");
      setSummary(res.data.data);
    } catch (e) {
      setError(getApiErrorMessage(e, language));
    }
  }, [language]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    api.get("/v1/taxes")
      .then((r) => setTaxes((r.data.data || []).filter((x) => x.active && x.category !== "RETENCION")))
      .catch(() => {});
  }, []);

  const generate = async () => {
    const total = Number(form.quantity);
    setBusy(true);
    setError(null);
    setNotice(null);
    let sent = 0;
    try {
      for (let i = 1; i <= total; i += 1) {
        setProgress(t.sending(i, total));
        await api.post("/v1/billing/test-set/invoices", {
          customerId: form.customerId,
          taxId: form.taxId ? Number(form.taxId) : null,
          description: form.description || null,
          unitPrice: Number(form.unitPrice),
        });
        sent = i;
      }
      setNotice(t.sentDone(sent));
    } catch (e) {
      setError(`${getApiErrorMessage(e, language)} ${t.stoppedAt(sent)}`);
    } finally {
      setProgress(null);
      setBusy(false);
      await load();
    }
  };

  const refresh = async () => {
    const pending = (summary?.documents || []).filter((d) => d.status === "SENT").map((d) => d.id);
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      let last = summary;
      for (let i = 0; i < pending.length; i += REFRESH_BATCH) {
        setProgress(t.checking(Math.min(i + REFRESH_BATCH, pending.length), pending.length));
        const res = await api.post("/v1/billing/test-set/refresh", { documentIds: pending.slice(i, i + REFRESH_BATCH) });
        last = res.data.data;
      }
      if (pending.length === 0) await load(); else setSummary(last);
      setNotice(t.checked);
    } catch (e) {
      setError(getApiErrorMessage(e, language));
    } finally {
      setProgress(null);
      setBusy(false);
    }
  };

  if (!summary || !summary.available) return null;
  const canGenerate = !busy && Number(form.quantity) > 0 && form.customerId && Number(form.unitPrice) > 0;

  return (
    <section className={`${card} p-4`}>
      <h2 className="mb-1 text-sm font-bold text-slate-800">{t.title}</h2>
      <p className={hintClass}>{t.intro}</p>
      {error && <div className="mt-3"><Alert tone="error">{error}</Alert></div>}
      {notice && <div className="mt-3"><Alert tone="success">{notice}</Alert></div>}

      {summary.setAccepted && (
        <div className="mt-3 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">
          <p className="font-bold">{t.setAcceptedTitle}</p>
          <ol className="mt-1 list-decimal pl-5">
            {t.nextSteps.map((s) => <li key={s}>{s}</li>)}
          </ol>
        </div>
      )}

      <div className="mt-3 grid gap-3 md:grid-cols-4">
        <label className="flex flex-col gap-1">
          <span className={labelClass}>{t.quantity}</span>
          <input type="number" min="1" max="200" className={inputClass()} value={form.quantity}
                 onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
          <span className={hintClass}>{t.quantityHint}</span>
        </label>
        <label className="flex flex-col gap-1 md:col-span-3">
          <span className={labelClass}>{t.customer}</span>
          <CatalogComboBox
            kind="thirdParty"
            language={language}
            value={form.customerId}
            selectedRecord={customer}
            onChange={(id, record) => { setCustomer(record); setForm((f) => ({ ...f, customerId: id })); }}
            className="relative"
          />
        </label>
        <label className="flex flex-col gap-1 md:col-span-2">
          <span className={labelClass}>{t.description}</span>
          <input className={inputClass()} placeholder={t.defaultDescription} value={form.description}
                 onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelClass}>{t.price}</span>
          <input type="number" min="1" className={inputClass()} value={form.unitPrice}
                 onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelClass}>{t.tax}</span>
          <select className={inputClass()} value={form.taxId} onChange={(e) => setForm({ ...form, taxId: e.target.value })}>
            <option value="">{t.noTax}</option>
            {taxes.map((x) => <option key={x.id} value={x.id}>{x.code} — {x.name}</option>)}
          </select>
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button disabled={!canGenerate} onClick={generate}>{t.generate}</Button>
        <Button variant="secondary" disabled={busy || summary.inProcess === 0} onClick={refresh}>{t.refresh}</Button>
        {progress && <span className="text-sm text-slate-600">{progress}</span>}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 text-sm md:grid-cols-5">
        {[["total", summary.total], ["accepted", summary.accepted], ["rejected", summary.rejected],
          ["inProcess", summary.inProcess], ["notSent", summary.notSent]].map(([k, v]) => (
          <div key={k} className="rounded-lg border border-slate-200 p-2">
            <p className={labelClass}>{t[k]}</p>
            <p className="text-lg font-bold text-slate-800">{v}</p>
          </div>
        ))}
      </div>

      {summary.setMessage && (
        <p className="mt-3 text-sm text-slate-700"><span className="font-semibold">{t.setAnswer}:</span> {summary.setMessage}</p>
      )}

      <div className={`${table.wrapper} mt-3`}>
        <table className={table.table}>
          <thead>
            <tr>
              <th className={table.th}>{t.number}</th>
              <th className={table.th}>{t.status}</th>
              <th className={`${table.th} text-right`}>{t.value}</th>
              <th className={table.th}>{t.message}</th>
            </tr>
          </thead>
          <tbody>
            {summary.documents.length === 0 && (
              <tr><td className={table.td} colSpan={4}>{t.empty}</td></tr>
            )}
            {summary.documents.map((d) => (
              <tr key={d.id}>
                <td className={table.td}>{d.number}</td>
                <td className={table.td}><StatusBadge tone={STATUS_TONE[d.status] || "neutral"}>{t.statuses[d.status] || d.status}</StatusBadge></td>
                <td className={`${table.td} text-right`}>{money(d.payableAmount)}</td>
                <td className={`${table.td} whitespace-pre-line text-xs`}>{[d.lastMessage, d.errors].filter(Boolean).join("\n")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

TestSetPanel.propTypes = { language: PropTypes.string };

export default TestSetPanel;
