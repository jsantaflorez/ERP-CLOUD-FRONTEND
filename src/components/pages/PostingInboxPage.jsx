// PostingInboxPage.jsx — C3 paso 3 (2026-12-05): "Pendientes por contabilizar".
// Los módulos (facturación, tesorería, nómina...) no contabilizan dentro de
// su propia operación: dejan una solicitud que un proceso automático
// contabiliza cada minuto. Aquí se ve qué se contabilizó, qué está en cola y
// qué falló y por qué (mes cerrado, cuenta inactiva...). Una fallida se
// reintenta cuando se corrige la causa: vuelve a la cola y el proceso la
// toma en su siguiente pasada (máximo un minuto).
import { useCallback, useEffect, useState } from "react";
import AppHeader from "../common/AppHeader";
import Button from "../ui/Button";
import Modal from "../ui/Modal";
import { CARD, TABLE_WRAP, THEAD, THEAD_ROW, TH, TH_ACTIONS, TD, TD_ACTIONS, FilterChip, RowActions } from "../ui/tableKit";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { API_ERROR_LABELS, getApiErrorMessage } from "../../constants/apiErrors";
import { formatMoney } from "../../utils/amountFormat";
import { P } from "../../utils/permissions";

const PAGE_SIZE = 50;
const STATUS_TONE = {
  FAILED: "bg-red-50 text-red-700 ring-red-600/20",
  PENDING: "bg-amber-50 text-amber-800 ring-amber-600/20",
  POSTED: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
  CANCELLED: "bg-slate-50 text-slate-600 ring-slate-500/20",
};

// "2026-12-05T15:31:02.64" -> "05/12/2026 15:31"
const formatWhen = (iso) => {
  if (!iso) return "—";
  const [d, rest = ""] = String(iso).split("T");
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y}${rest ? ` ${rest.slice(0, 5)}` : ""}`;
};
const formatDate = (iso) => {
  if (!iso) return "—";
  const [y, m, d] = String(iso).split("-");
  return `${d}/${m}/${y}`;
};

function PostingInboxPage({ language = "es", onCountsChange }) {
  const lang = language === "en" ? "en" : "es";
  const t = {
    es: {
      title: "Pendientes por contabilizar",
      subtitle: "Asientos que envían los módulos. Un proceso automático los contabiliza cada minuto.",
      FAILED: "Con error", PENDING: "En cola", POSTED: "Contabilizados", CANCELLED: "Cancelados", all: "Todos",
      created: "Recibido", source: "Origen", entryDate: "Fecha asiento", description: "Descripción",
      amount: "Valor", status: "Estado", result: "Comprobante / motivo", view: "Ver", retry: "Reintentar",
      noResults: "No hay solicitudes en esta vista.", detailTitle: "Solicitud de contabilización",
      module: "Módulo", document: "Documento", event: "Evento", version: "Versión", attempts: "Intentos",
      nextAttempt: "Próximo intento", lines: "Líneas", createdBy: "Creado por", postedAt: "Contabilizado el",
      error: "Motivo", close: "Cerrar", retried: "Enviada de nuevo a la cola. Se contabiliza en el próximo minuto.",
      retryHint: "Corrija primero la causa (por ejemplo, reabra el período) y luego reintente.",
      prev: "Anterior", next: "Siguiente", of: "de", refresh: "Actualizar",
    },
    en: {
      title: "Pending postings",
      subtitle: "Entries sent by the modules. An automatic process posts them every minute.",
      FAILED: "Failed", PENDING: "Queued", POSTED: "Posted", CANCELLED: "Cancelled", all: "All",
      created: "Received", source: "Source", entryDate: "Entry date", description: "Description",
      amount: "Amount", status: "Status", result: "Entry / reason", view: "View", retry: "Retry",
      noResults: "No requests in this view.", detailTitle: "Posting request",
      module: "Module", document: "Document", event: "Event", version: "Version", attempts: "Attempts",
      nextAttempt: "Next attempt", lines: "Lines", createdBy: "Created by", postedAt: "Posted at",
      error: "Reason", close: "Close", retried: "Queued again. It will be posted within the next minute.",
      retryHint: "Fix the cause first (e.g. reopen the period), then retry.",
      prev: "Previous", next: "Next", of: "of", refresh: "Refresh",
    },
  }[lang];

  const { session, can } = useAuth();
  const canRetry = can(P.JOURNAL_ENTRY_CREATE);
  const activeTenantId = session.companyName || session.companyId;

  const [status, setStatus] = useState("FAILED");
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [detail, setDetail] = useState(null);

  const load = useCallback(async (s, p) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/v1/posting-requests", { params: { status: s || undefined, page: p, size: PAGE_SIZE } });
      const d = res.data?.data ?? null;
      setData(d);
      onCountsChange?.(d?.counts || null);
    } catch (err) {
      setError(getApiErrorMessage(err, language, err?.message));
    } finally {
      setLoading(false);
    }
  }, [language, onCountsChange]);

  useEffect(() => { load(status, page); }, [load, status, page]);

  const errorText = (r) => (r.lastErrorCode && API_ERROR_LABELS[lang]?.[r.lastErrorCode]) || r.lastErrorMessage || r.lastErrorCode || "—";

  const handleRetry = async (r) => {
    setNotice(null);
    try {
      await api.post(`/v1/posting-requests/${r.id}/retry`);
      setNotice(t.retried);
      setDetail(null);
      load(status, page);
    } catch (err) {
      setError(getApiErrorMessage(err, language, err?.message));
    }
  };

  const counts = data?.counts || {};
  const items = data?.items || [];
  const total = data?.total || 0;
  const firstRow = total === 0 ? 0 : page * PAGE_SIZE + 1;
  const lastRow = Math.min(total, (page + 1) * PAGE_SIZE);
  const chips = [["FAILED"], ["PENDING"], ["POSTED"], [""]];

  return (
    <div className="space-y-4 p-4">
      <AppHeader
        title={t.title}
        subtitle={t.subtitle}
        tenantId={activeTenantId}
        actions={<Button variant="secondary" onClick={() => load(status, page)} loading={loading}>{t.refresh}</Button>}
      />

      <div className="flex flex-wrap items-center gap-2">
        {chips.map(([s]) => (
          <FilterChip key={s || "all"} active={status === s} onClick={() => { setStatus(s); setPage(0); }}>
            {s ? `${t[s]} (${counts[s] ?? 0})` : t.all}
          </FilterChip>
        ))}
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}

      {data && (items.length === 0 ? (
        <div className="rounded-xl border border-gray-100 bg-white p-10 text-center text-slate-500 shadow-sm">{t.noResults}</div>
      ) : (
        <div className={`${CARD} overflow-hidden`}>
          <div className={TABLE_WRAP}>
            <table className="w-full text-sm">
              <thead className={THEAD}>
                <tr className={THEAD_ROW}>
                  <th className={TH}>{t.created}</th>
                  <th className={TH}>{t.source}</th>
                  <th className={TH}>{t.entryDate}</th>
                  <th className={`${TH} w-full`}>{t.description}</th>
                  <th className={`${TH} text-right`}>{t.amount}</th>
                  <th className={TH}>{t.status}</th>
                  <th className={TH}>{t.result}</th>
                  <th className={TH_ACTIONS} />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((r) => (
                  <tr key={r.id} className="group hover:bg-slate-50">
                    <td className={`${TD} whitespace-nowrap tabular-nums text-slate-600`}>{formatWhen(r.createdAt)}</td>
                    <td className={`${TD} whitespace-nowrap`}>
                      <span className="font-semibold text-slate-900">{r.sourceDocumentId}</span>
                      <span className="ml-1.5 text-xs text-slate-500">{r.sourceModule}</span>
                    </td>
                    <td className={`${TD} whitespace-nowrap tabular-nums text-slate-700`}>{formatDate(r.entryDate)}</td>
                    <td className={`${TD} max-w-0 truncate text-slate-700`} title={r.description || ""}>{r.description || "—"}</td>
                    <td className={`${TD} whitespace-nowrap text-right tabular-nums text-slate-900`}>{r.amount != null ? formatMoney(Number(r.amount)) : "—"}</td>
                    <td className={`${TD} whitespace-nowrap`}>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${STATUS_TONE[r.status] || STATUS_TONE.CANCELLED}`}>
                        {t[r.status] || r.status}
                      </span>
                    </td>
                    <td className={`${TD} max-w-[18rem] truncate`} title={r.status === "FAILED" ? errorText(r) : ""}>
                      {r.status === "POSTED"
                        ? <span className="font-mono text-xs font-bold text-slate-800">{r.journalDocumentNumber || `#${r.journalEntryId}`}</span>
                        : r.status === "FAILED"
                          ? <span className="text-red-700">{errorText(r)}</span>
                          : <span className="text-slate-500">{formatWhen(r.nextAttemptAt)}</span>}
                    </td>
                    <td className={TD_ACTIONS}>
                      <RowActions
                        labels={{ view: t.view }}
                        itemLabel={r.sourceDocumentId}
                        onView={() => setDetail(r)}
                        status={r.status === "FAILED" && canRetry ? { label: t.retry, onClick: () => handleRetry(r) } : undefined}
                        reserveStatus
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2 text-xs text-slate-500">
            <span>{firstRow}–{lastRow} {t.of} {total}</span>
            <div className="flex gap-2">
              <Button variant="secondary" size="xs" disabled={loading || page === 0} onClick={() => setPage(page - 1)}>{t.prev}</Button>
              <Button variant="secondary" size="xs" disabled={loading || lastRow >= total} onClick={() => setPage(page + 1)}>{t.next}</Button>
            </div>
          </div>
        </div>
      ))}

      {detail && (
        <Modal
          title={t.detailTitle}
          subtitle={`${detail.sourceModule} · ${detail.sourceDocumentId}`}
          onClose={() => setDetail(null)}
          size="lg"
          closeLabel={t.close}
          footer={detail.status === "FAILED" && canRetry ? (
            <Button variant="primary" onClick={() => handleRetry(detail)}>{t.retry}</Button>
          ) : null}
        >
          <dl className="grid grid-cols-[9rem_1fr] gap-x-4 gap-y-1.5 text-sm">
            <dt className="text-slate-500">{t.status}</dt><dd className="text-slate-900">{t[detail.status] || detail.status}</dd>
            {detail.status === "FAILED" && (<><dt className="text-slate-500">{t.error}</dt><dd className="text-red-700">{errorText(detail)}</dd></>)}
            <dt className="text-slate-500">{t.module}</dt><dd className="text-slate-900">{detail.sourceModule}</dd>
            <dt className="text-slate-500">{t.document}</dt><dd className="text-slate-900">{detail.sourceDocumentId}</dd>
            <dt className="text-slate-500">{t.event}</dt><dd className="text-slate-900">{detail.sourceEventType} · {t.version} {detail.sourceVersion}</dd>
            <dt className="text-slate-500">{t.entryDate}</dt><dd className="text-slate-900">{formatDate(detail.entryDate)}</dd>
            <dt className="text-slate-500">{t.description}</dt><dd className="text-slate-900">{detail.description || "—"}</dd>
            <dt className="text-slate-500">{t.amount}</dt><dd className="tabular-nums text-slate-900">{detail.amount != null ? formatMoney(Number(detail.amount)) : "—"} · {detail.lines} {t.lines.toLowerCase()}</dd>
            <dt className="text-slate-500">{t.attempts}</dt><dd className="text-slate-900">{detail.attempts}</dd>
            {detail.status === "PENDING" && (<><dt className="text-slate-500">{t.nextAttempt}</dt><dd className="text-slate-900">{formatWhen(detail.nextAttemptAt)}</dd></>)}
            {detail.status === "POSTED" && (<><dt className="text-slate-500">{t.postedAt}</dt><dd className="text-slate-900">{formatWhen(detail.postedAt)} · {detail.journalDocumentNumber || `#${detail.journalEntryId}`}</dd></>)}
            <dt className="text-slate-500">{t.created}</dt><dd className="text-slate-900">{formatWhen(detail.createdAt)}{detail.createdBy ? ` · ${detail.createdBy}` : ""}</dd>
          </dl>
          {detail.status === "FAILED" && <p className="mt-4 text-xs text-slate-500">{t.retryHint}</p>}
        </Modal>
      )}
    </div>
  );
}

export default PostingInboxPage;
