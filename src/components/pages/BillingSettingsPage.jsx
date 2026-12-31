import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import AppHeader from "../common/AppHeader";
import Button from "../ui/Button";
import Alert from "../ui/Alert";
import StatusBadge from "../ui/StatusBadge";
import TestSetPanel from "./TestSetPanel";
import { card, hintClass, inputClass, labelClass, table } from "../ui/tokens";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../constants/apiErrors";

// FE paso 5.4 D3 (2026-12-28): configuración de la facturación electrónica de
// la empresa activa (permiso COMPANY_SETTINGS). Los secretos (PIN, certificado
// y su clave, claves técnicas) solo se ENVÍAN: el backend los guarda en Secret
// Manager y nunca los devuelve; la pantalla solo sabe si están configurados.

const RESPONSIBILITIES = [
  { code: "O-13", es: "Gran contribuyente", en: "Large taxpayer" },
  { code: "O-15", es: "Autorretenedor", en: "Self-withholding agent" },
  { code: "O-23", es: "Agente de retención IVA", en: "VAT withholding agent" },
  { code: "O-47", es: "Régimen simple de tributación", en: "Simple tax regime" },
  { code: "R-99-PN", es: "No aplica – Otros", en: "Not applicable – Others" },
];

const TEXT = {
  es: {
    title: "Facturación electrónica",
    subtitle: "Configuración de la empresa ante la DIAN",
    status: "Estado",
    enabled: "Activa",
    disabled: "Inactiva",
    enable: "Activar facturación",
    disable: "Desactivar",
    enabledOk: "Facturación electrónica activada.",
    disabledOk: "Facturación electrónica desactivada.",
    settings: "Datos del software",
    environment: "Ambiente",
    habilitacion: "Habilitación (pruebas)",
    produccion: "Producción",
    softwareId: "Identificador del software (Software ID)",
    softwareIdHint: "Portal de habilitación DIAN → listado de software → columna Id.",
    testSetId: "TestSetId (solo habilitación)",
    testSetIdHint: "Con TestSetId los envíos cuentan para el set de pruebas. Cuando el set ya esté aceptado, déjelo vacío: cada factura se valida sola en habilitación.",
    taxLevels: "Responsabilidades fiscales del emisor (RUT casilla 53)",
    senderEmail: "Correo de envío de facturas",
    save: "Guardar",
    saved: "Configuración guardada.",
    pin: "PIN del software",
    pinConfigured: "Configurado",
    pinMissing: "Sin configurar",
    pinPlaceholder: "Escriba el PIN para guardarlo o reemplazarlo",
    pinSaved: "PIN guardado.",
    certificate: "Certificado digital",
    certActive: "Certificado activo",
    certNone: "La empresa no tiene certificado activo.",
    certFile: "Archivo .p12 o .pfx",
    certPassword: "Clave del certificado",
    certUpload: "Cargar certificado",
    certUploaded: "Certificado cargado y activo.",
    certHint: "Debe estar a nombre del NIT de la empresa. Al cargar uno nuevo, el anterior queda retirado.",
    validTo: "Vence",
    issuer: "Emitido por",
    history: "Certificados anteriores",
    statusCert: { ACTIVE: "Activo", RETIRED: "Retirado", PENDING: "Pendiente" },
    resolutions: "Resoluciones de numeración",
    resNumber: "Número de resolución",
    resDate: "Fecha",
    kind: "Tipo",
    kinds: { FV: "Factura de venta", NC: "Nota crédito", ND: "Nota débito", DS: "Documento soporte" },
    prefix: "Prefijo",
    rangeFrom: "Desde",
    rangeTo: "Hasta",
    validFrom: "Vigente desde",
    validUntil: "Vigente hasta",
    technicalKey: "Clave técnica",
    techKeyNotApplicable: "No aplica (nota)",
    techKeyConfigured: "Configurada",
    techKeyMissing: "Falta",
    techKeySave: "Guardar clave",
    addResolution: "Registrar resolución",
    resSaved: "Resolución registrada.",
    techKeySaved: "Clave técnica guardada.",
    resStatus: { ACTIVE: "Activa", PENDING: "Pendiente", EXHAUSTED: "Agotada", EXPIRED: "Vencida", INACTIVE: "Inactiva" },
    next: "Siguiente",
    none: "No hay resoluciones registradas.",
    loading: "Cargando...",
    secretNote: "Los datos secretos se guardan cifrados en Google Secret Manager y no se vuelven a mostrar.",
  },
  en: {
    title: "Electronic invoicing",
    subtitle: "Company configuration with the DIAN",
    status: "Status",
    enabled: "Enabled",
    disabled: "Disabled",
    enable: "Enable invoicing",
    disable: "Disable",
    enabledOk: "Electronic invoicing enabled.",
    disabledOk: "Electronic invoicing disabled.",
    settings: "Software data",
    environment: "Environment",
    habilitacion: "Habilitación (testing)",
    produccion: "Production",
    softwareId: "Software ID",
    softwareIdHint: "DIAN habilitación portal → software list → Id column.",
    testSetId: "TestSetId (testing only)",
    testSetIdHint: "With a TestSetId, sends count for the test set. Once the set is accepted, leave it empty: each invoice is validated on its own in habilitación.",
    taxLevels: "Issuer fiscal responsibilities (RUT box 53)",
    senderEmail: "Invoice sender e-mail",
    save: "Save",
    saved: "Configuration saved.",
    pin: "Software PIN",
    pinConfigured: "Configured",
    pinMissing: "Not configured",
    pinPlaceholder: "Type the PIN to save or replace it",
    pinSaved: "PIN saved.",
    certificate: "Digital certificate",
    certActive: "Active certificate",
    certNone: "The company has no active certificate.",
    certFile: ".p12 or .pfx file",
    certPassword: "Certificate password",
    certUpload: "Upload certificate",
    certUploaded: "Certificate uploaded and active.",
    certHint: "It must be issued to the company's NIT. Uploading a new one retires the previous one.",
    validTo: "Expires",
    issuer: "Issued by",
    history: "Previous certificates",
    statusCert: { ACTIVE: "Active", RETIRED: "Retired", PENDING: "Pending" },
    resolutions: "Numbering resolutions",
    resNumber: "Resolution number",
    resDate: "Date",
    kind: "Type",
    kinds: { FV: "Sales invoice", NC: "Credit note", ND: "Debit note", DS: "Support document" },
    prefix: "Prefix",
    rangeFrom: "From",
    rangeTo: "To",
    validFrom: "Valid from",
    validUntil: "Valid until",
    technicalKey: "Technical key",
    techKeyNotApplicable: "Not applicable (note)",
    techKeyConfigured: "Configured",
    techKeyMissing: "Missing",
    techKeySave: "Save key",
    addResolution: "Register resolution",
    resSaved: "Resolution registered.",
    techKeySaved: "Technical key saved.",
    resStatus: { ACTIVE: "Active", PENDING: "Pending", EXHAUSTED: "Exhausted", EXPIRED: "Expired", INACTIVE: "Inactive" },
    next: "Next",
    none: "No resolutions registered.",
    loading: "Loading...",
    secretNote: "Secret data is stored encrypted in Google Secret Manager and is never shown again.",
  },
};

const EMPTY_RESOLUTION = {
  docKind: "FV", resolutionNumber: "", resolutionDate: "", prefix: "", rangeFrom: "", rangeTo: "",
  validFrom: "", validTo: "", technicalKey: "",
};

function fmtDate(value) {
  return value ? String(value).replace("T", " ").slice(0, 16) : "";
}

function Section({ title, children, right }) {
  return (
    <section className={`${card} p-4`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-slate-800">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

Section.propTypes = { title: PropTypes.string.isRequired, children: PropTypes.node, right: PropTypes.node };

function BillingSettingsPage({ language = "es" }) {
  const t = TEXT[language] || TEXT.es;
  const { session } = useAuth();
  const activeTenantId = session.companyName || session.companyId;

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [view, setView] = useState(null);
  const [form, setForm] = useState({ environment: "HABILITACION", softwareId: "", testSetId: "", taxLevelCodes: [], senderEmail: "" });
  const [pin, setPin] = useState("");
  const [certFile, setCertFile] = useState(null);
  const [certPassword, setCertPassword] = useState("");
  const [certificates, setCertificates] = useState([]);
  const [resolutions, setResolutions] = useState([]);
  const [newRes, setNewRes] = useState(EMPTY_RESOLUTION);
  const [techKeys, setTechKeys] = useState({});

  const applyView = (v) => {
    setView(v);
    setForm({
      environment: v.environment || "HABILITACION",
      softwareId: v.softwareId || "",
      testSetId: v.testSetId || "",
      taxLevelCodes: v.taxLevelCodes ? v.taxLevelCodes.split(";") : [],
      senderEmail: v.senderEmail || "",
    });
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, c, r] = await Promise.all([
        api.get("/v1/billing/settings"),
        api.get("/v1/billing/certificates"),
        api.get("/v1/billing/resolutions"),
      ]);
      applyView(s.data.data);
      setCertificates(c.data.data || []);
      setResolutions(r.data.data || []);
      setError(null);
    } catch (e) {
      setError(getApiErrorMessage(e, language));
    } finally {
      setLoading(false);
    }
  }, [language]);

  useEffect(() => { load(); }, [load]);

  const run = async (fn, okMessage) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(okMessage);
    } catch (e) {
      setError(getApiErrorMessage(e, language));
    } finally {
      setBusy(false);
    }
  };

  const saveSettings = () => run(async () => {
    const res = await api.put("/v1/billing/settings", {
      environment: form.environment,
      softwareId: form.softwareId || null,
      testSetId: form.testSetId || null,
      taxLevelCodes: form.taxLevelCodes.join(";"),
      senderEmail: form.senderEmail || null,
    });
    applyView(res.data.data);
  }, t.saved);

  const savePin = () => run(async () => {
    await api.put("/v1/billing/settings/pin", { pin });
    setPin("");
    await load();
  }, t.pinSaved);

  const toggleEnabled = (enabled) => run(async () => {
    const res = await api.put(`/v1/billing/settings/enabled?enabled=${enabled}`);
    applyView(res.data.data);
  }, enabled ? t.enabledOk : t.disabledOk);

  const uploadCertificate = () => run(async () => {
    const data = new FormData();
    data.append("file", certFile);
    data.append("password", certPassword);
    await api.post("/v1/billing/certificates", data, { headers: { "Content-Type": "multipart/form-data" } });
    setCertFile(null);
    setCertPassword("");
    await load();
  }, t.certUploaded);

  const addResolution = () => run(async () => {
    await api.post("/v1/billing/resolutions", {
      ...newRes,
      resolutionDate: newRes.resolutionDate || null,
      prefix: newRes.prefix.trim().toUpperCase(),
      rangeFrom: Number(newRes.rangeFrom),
      rangeTo: Number(newRes.rangeTo),
      technicalKey: newRes.technicalKey || null,
    });
    setNewRes(EMPTY_RESOLUTION);
    await load();
  }, t.resSaved);

  const saveTechKey = (id) => run(async () => {
    await api.put(`/v1/billing/resolutions/${id}/technical-key`, { technicalKey: techKeys[id] || "" });
    setTechKeys((k) => ({ ...k, [id]: "" }));
    await load();
  }, t.techKeySaved);

  const toggleLevel = (code) => setForm((f) => ({
    ...f,
    taxLevelCodes: f.taxLevelCodes.includes(code) ? f.taxLevelCodes.filter((c) => c !== code) : [...f.taxLevelCodes, code],
  }));

  if (loading && !view) {
    return (
      <div className="p-6">
        <AppHeader title={t.title} subtitle={t.subtitle} tenantId={activeTenantId} language={language} />
        <p className={hintClass}>{t.loading}</p>
      </div>
    );
  }

  const active = view?.activeCertificate;
  const previous = certificates.filter((c) => c.status !== "ACTIVE");

  return (
    <div className="flex flex-col gap-4 p-6">
      <AppHeader title={t.title} subtitle={t.subtitle} tenantId={activeTenantId} language={language} />
      {error && <Alert tone="error">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      <Section
        title={t.status}
        right={view?.invoicingEnabled
          ? <Button variant="secondary" size="sm" disabled={busy} onClick={() => toggleEnabled(false)}>{t.disable}</Button>
          : <Button variant="primary" size="sm" disabled={busy} onClick={() => toggleEnabled(true)}>{t.enable}</Button>}
      >
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <StatusBadge tone={view?.invoicingEnabled ? "success" : "neutral"}>
            {view?.invoicingEnabled ? t.enabled : t.disabled}
          </StatusBadge>
          <span>{view?.environment === "PRODUCCION" ? t.produccion : t.habilitacion}</span>
        </div>
      </Section>

      <Section title={t.settings}>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className={labelClass}>{t.environment}</span>
            <select className={inputClass()} value={form.environment} onChange={(e) => setForm({ ...form, environment: e.target.value })}>
              <option value="HABILITACION">{t.habilitacion}</option>
              <option value="PRODUCCION">{t.produccion}</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>{t.softwareId}</span>
            <input className={inputClass()} value={form.softwareId} onChange={(e) => setForm({ ...form, softwareId: e.target.value })} />
            <span className={hintClass}>{t.softwareIdHint}</span>
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>{t.testSetId}</span>
            <input className={inputClass()} value={form.testSetId} onChange={(e) => setForm({ ...form, testSetId: e.target.value })} />
            <span className={hintClass}>{t.testSetIdHint}</span>
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>{t.senderEmail}</span>
            <input type="email" className={inputClass()} value={form.senderEmail} onChange={(e) => setForm({ ...form, senderEmail: e.target.value })} />
          </label>
          <fieldset className="flex flex-col gap-1 md:col-span-2">
            <legend className={labelClass}>{t.taxLevels}</legend>
            <div className="mt-1 flex flex-wrap gap-3">
              {RESPONSIBILITIES.map((r) => (
                <label key={r.code} className="flex items-center gap-1.5 text-sm">
                  <input type="checkbox" checked={form.taxLevelCodes.includes(r.code)} onChange={() => toggleLevel(r.code)} />
                  <span className="font-mono text-xs">{r.code}</span> {r[language] || r.es}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <div className="mt-3">
          <Button disabled={busy || form.taxLevelCodes.length === 0} onClick={saveSettings}>{t.save}</Button>
        </div>
      </Section>

      <Section title={t.pin} right={<StatusBadge tone={view?.pinConfigured ? "success" : "warning"}>{view?.pinConfigured ? t.pinConfigured : t.pinMissing}</StatusBadge>}>
        <div className="flex flex-wrap items-end gap-2">
          <input type="password" autoComplete="new-password" className={`${inputClass()} max-w-xs`} placeholder={t.pinPlaceholder}
                 value={pin} onChange={(e) => setPin(e.target.value)} />
          <Button disabled={busy || !pin.trim()} onClick={savePin}>{t.save}</Button>
        </div>
        <p className={`${hintClass} mt-2`}>{t.secretNote}</p>
      </Section>

      <Section title={t.certificate}>
        {active ? (
          <div className="mb-3 text-sm">
            <div className="flex items-center gap-2">
              <StatusBadge tone="success">{t.certActive}</StatusBadge>
              <span className="text-slate-600">{t.validTo}: {fmtDate(active.validTo)}</span>
            </div>
            <p className="mt-1 break-all text-xs text-slate-600">{active.subject}</p>
            <p className="break-all text-xs text-slate-500">{t.issuer}: {active.issuer}</p>
          </div>
        ) : (
          <Alert tone="warning">{t.certNone}</Alert>
        )}
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1">
            <span className={labelClass}>{t.certFile}</span>
            <input
              type="file"
              accept=".p12,.pfx"
              onChange={(e) => setCertFile(e.target.files?.[0] || null)}
              className="cursor-pointer text-sm text-slate-700 file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-blue-300 file:bg-white file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-blue-700 file:underline hover:file:bg-blue-50 hover:file:border-blue-500"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>{t.certPassword}</span>
            <input type="password" autoComplete="new-password" className={inputClass()} value={certPassword}
                   onChange={(e) => setCertPassword(e.target.value)} />
          </label>
          <Button disabled={busy || !certFile || !certPassword} onClick={uploadCertificate}>{t.certUpload}</Button>
        </div>
        <p className={`${hintClass} mt-2`}>{t.certHint}</p>
        {previous.length > 0 && (
          <div className="mt-3">
            <p className={labelClass}>{t.history}</p>
            <ul className="mt-1 text-xs text-slate-600">
              {previous.map((c) => (
                <li key={c.id}>{t.statusCert[c.status] || c.status} · {t.validTo} {fmtDate(c.validTo)} · {c.serialNumber}</li>
              ))}
            </ul>
          </div>
        )}
      </Section>

      <Section title={t.resolutions}>
        <div className={table.wrapper}>
          <table className={table.table}>
            <thead className={table.thead}>
              <tr>
                <th className={table.th}>{t.kind}</th>
                <th className={table.th}>{t.resNumber}</th>
                <th className={table.th}>{t.prefix}</th>
                <th className={table.thNum}>{t.rangeFrom}</th>
                <th className={table.thNum}>{t.rangeTo}</th>
                <th className={table.thNum}>{t.next}</th>
                <th className={table.th}>{t.validUntil}</th>
                <th className={table.th}>{t.status}</th>
                <th className={table.th}>{t.technicalKey}</th>
              </tr>
            </thead>
            <tbody className={table.tbody}>
              {resolutions.length === 0 && (
                <tr><td colSpan={9} className={table.empty}>{t.none}</td></tr>
              )}
              {resolutions.map((r) => (
                <tr key={r.id} className={table.row}>
                  <td className={table.td}>{t.kinds[r.docKind] || r.docKind}</td>
                  <td className={table.td}>{r.resolutionNumber || "—"}</td>
                  <td className={table.td}>{r.prefix || "—"}</td>
                  <td className={table.tdNum}>{r.rangeFrom}</td>
                  <td className={table.tdNum}>{r.rangeTo}</td>
                  <td className={table.tdNum}>{r.nextNo}</td>
                  <td className={table.td}>{r.validTo}</td>
                  <td className={table.td}>
                    <StatusBadge tone={r.status === "ACTIVE" ? "success" : r.status === "PENDING" ? "neutral" : "warning"}>
                      {t.resStatus[r.status] || r.status}
                    </StatusBadge>
                  </td>
                  <td className={table.td}>
                    {r.docKind !== "FV" ? (
                      <span className={hintClass}>{t.techKeyNotApplicable}</span>
                    ) : r.technicalKeyConfigured ? (
                      <StatusBadge tone="success">{t.techKeyConfigured}</StatusBadge>
                    ) : (
                      <div className="flex items-center gap-1">
                        <input type="password" autoComplete="new-password" className={`${inputClass()} w-40`}
                               value={techKeys[r.id] || ""} onChange={(e) => setTechKeys({ ...techKeys, [r.id]: e.target.value })} />
                        <Button size="xs" variant="secondary" disabled={busy || !(techKeys[r.id] || "").trim()} onClick={() => saveTechKey(r.id)}>
                          {t.techKeySave}
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-4">
          <label className="flex flex-col gap-1">
            <span className={labelClass}>{t.kind}</span>
            <select className={inputClass()} value={newRes.docKind} onChange={(e) => setNewRes({ ...newRes, docKind: e.target.value })}>
              {Object.entries(t.kinds).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>{t.resNumber}</span>
            <input className={inputClass()} value={newRes.resolutionNumber} onChange={(e) => setNewRes({ ...newRes, resolutionNumber: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>{t.resDate}</span>
            <input type="date" className={inputClass()} value={newRes.resolutionDate} onChange={(e) => setNewRes({ ...newRes, resolutionDate: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>{t.prefix}</span>
            <input maxLength={4} className={inputClass()} value={newRes.prefix} onChange={(e) => setNewRes({ ...newRes, prefix: e.target.value.toUpperCase() })} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>{t.rangeFrom}</span>
            <input type="number" min="1" className={inputClass()} value={newRes.rangeFrom} onChange={(e) => setNewRes({ ...newRes, rangeFrom: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>{t.rangeTo}</span>
            <input type="number" min="1" className={inputClass()} value={newRes.rangeTo} onChange={(e) => setNewRes({ ...newRes, rangeTo: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>{t.validFrom}</span>
            <input type="date" className={inputClass()} value={newRes.validFrom} onChange={(e) => setNewRes({ ...newRes, validFrom: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>{t.validUntil}</span>
            <input type="date" className={inputClass()} value={newRes.validTo} onChange={(e) => setNewRes({ ...newRes, validTo: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1 md:col-span-2">
            <span className={labelClass}>{t.technicalKey}</span>
            <input type="password" autoComplete="new-password" className={inputClass()} value={newRes.technicalKey}
                   onChange={(e) => setNewRes({ ...newRes, technicalKey: e.target.value })} />
          </label>
        </div>
        <div className="mt-3">
          <Button
            disabled={busy || (newRes.docKind === "FV" && !newRes.resolutionNumber) || !newRes.rangeFrom || !newRes.rangeTo || !newRes.validFrom || !newRes.validTo}
            onClick={addResolution}
          >
            {t.addResolution}
          </Button>
        </div>
      </Section>

      {view?.invoicingEnabled && view?.environment === "HABILITACION" && view?.testSetId && (
        <TestSetPanel key={view.testSetId} language={language} />
      )}
    </div>
  );
}

BillingSettingsPage.propTypes = { language: PropTypes.string };

export default BillingSettingsPage;
