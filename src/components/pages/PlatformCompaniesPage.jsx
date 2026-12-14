// PlatformCompaniesPage.jsx — Alta de empresas (paso 4, 2026-12-07).
// Solo para el administrador de plataforma (users.platform_admin, V26):
// crea una empresa lista para trabajar en un solo paso — empresa, 4 perfiles
// estándar, PUC (opcional), tipos CE/RC/NC/CC/FV y el primer administrador
// (nuevo o existente). Todo o nada: si algo falla, no queda nada creado.
// Activación por paquetes (V28, 2026-12-12): con un PUC que tiene paquetes
// (comercial) se elige tipo de entidad, sectores y módulos; solo eso (más la
// base mínima) queda activo, el resto inactivo y disponible para activar.
import { useEffect, useState } from "react";
import Field from "../ui/Field";
import { inputClass, labelClass } from "../ui/tokens";
import AppHeader from "../common/AppHeader";
import Button from "../ui/Button";
import { CARD } from "../ui/tableKit";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../constants/apiErrors";
import { TAX_REGIME_LABELS, TAX_REGIMES_BY_PERSON } from "../../constants/taxRegimes";

const EMPTY = {
  legalName: "",
  taxId: "",
  taxRegime: "CORPORATE",
  cityId: "",
  email: "",
  tenantId: "",
  chartTemplate: "COMERCIAL",
  adminEmail: "",
  adminFirstName: "",
  adminLastName: "",
  adminPassword: "",
  entityType: "",
  sectors: [],
  modules: [],
};

const TEXT = {
  es: {
    title: "Empresas",
    subtitle: "Alta de empresas (administración de la plataforma)",
    company: "Empresa",
    legalName: "Razón social",
    taxId: "NIT (sin dígito de verificación)",
    taxRegime: "Régimen",
    city: "Ciudad",
    email: "Correo de la empresa",
    tenantId: "Identificador (opcional)",
    tenantHint: (slug) => (slug ? `Si lo dejas vacío: ${slug}` : "Se arma con la razón social."),
    chartTemplate: "Plan de cuentas",
    chartComercial: "PUC comercial",
    chartSolidario: "PUC sector solidario",
    chartNone: "Sin plan (lo importa después)",
    admin: "Primer administrador",
    adminHint: "Si el correo ya es usuario de ZORU, solo se le da acceso; nombre y contraseña se ignoran.",
    adminEmail: "Correo",
    adminFirstName: "Nombre",
    adminLastName: "Apellido",
    adminPassword: "Contraseña inicial",
    includes: "Se crea con: 4 perfiles estándar, tipos de documento CE, RC, NC, CC y FV, y el plan de cuentas elegido.",
    activation: "Cuentas activas del plan",
    activationHint: "Quedan activas la base mínima y lo que marques aquí. El resto del PUC queda inactivo y la empresa lo activa cuando lo necesite.",
    entityType: "Tipo de entidad (define la cuenta de capital)",
    sectors: "Sector económico (según el RUT; uno o varios)",
    modules: "Módulos opcionales",
    selectAtLeastOneSector: "Marca al menos un sector",
    resultActive: "Cuentas activas",
    create: "Crear empresa",
    creating: "Creando...",
    clear: "Limpiar",
    required: "Obligatorio",
    selectOption: "Seleccione...",
    resultTitle: "Empresa creada",
    resultId: "Identificador",
    resultProfiles: "Perfiles",
    resultAccounts: "Cuentas importadas",
    resultTypes: "Tipos de documento",
    resultAdmin: "Administrador",
    adminNew: "usuario nuevo",
    adminExisting: "usuario existente, con acceso agregado",
    resultNext: "Para trabajar en ella, cierra sesión y entra eligiendo la empresa nueva.",
    listTitle: "Empresas registradas",
    status: "Estado",
    active: "Activa",
    inactive: "Inactiva",
    errorConn: "Error de conexión con el servidor.",
  },
  en: {
    title: "Companies",
    subtitle: "Company provisioning (platform administration)",
    company: "Company",
    legalName: "Legal name",
    taxId: "NIT (without check digit)",
    taxRegime: "Regime",
    city: "City",
    email: "Company e-mail",
    tenantId: "Identifier (optional)",
    tenantHint: (slug) => (slug ? `If left empty: ${slug}` : "Built from the legal name."),
    chartTemplate: "Chart of accounts",
    chartComercial: "Commercial PUC",
    chartSolidario: "Solidarity sector PUC",
    chartNone: "No chart (imported later)",
    admin: "First administrator",
    adminHint: "If the e-mail is already a ZORU user, only access is granted; name and password are ignored.",
    adminEmail: "E-mail",
    adminFirstName: "First name",
    adminLastName: "Last name",
    adminPassword: "Initial password",
    includes: "Created with: 4 standard profiles, document types CE, RC, NC, CC and FV, and the chosen chart.",
    activation: "Active accounts of the chart",
    activationHint: "The minimum base and what you check here stay active. The rest of the PUC stays inactive and the company activates it when needed.",
    entityType: "Entity type (defines the capital account)",
    sectors: "Economic sector (per the RUT; one or more)",
    modules: "Optional modules",
    selectAtLeastOneSector: "Check at least one sector",
    resultActive: "Active accounts",
    create: "Create company",
    creating: "Creating...",
    clear: "Clear",
    required: "Required",
    selectOption: "Select...",
    resultTitle: "Company created",
    resultId: "Identifier",
    resultProfiles: "Profiles",
    resultAccounts: "Accounts imported",
    resultTypes: "Document types",
    resultAdmin: "Administrator",
    adminNew: "new user",
    adminExisting: "existing user, access added",
    resultNext: "To work in it, sign out and sign in choosing the new company.",
    listTitle: "Registered companies",
    status: "Status",
    active: "Active",
    inactive: "Inactive",
    errorConn: "Server connection error.",
  },
};

// Same rule as CompanyProvisioningService.tenantIdFor (preview only; the server decides).
function slugOf(text) {
  return (text || "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 50)
    .replace(/-$/, "");
}

function PlatformCompaniesPage({ language = "es" }) {
  const t = TEXT[language] || TEXT.es;
  const { session } = useAuth();
  const activeTenantId = session.companyName || session.companyId;
  const [companies, setCompanies] = useState([]);
  const loadCompanies = () =>
    api.get("/v1/platform/companies")
      .then((res) => setCompanies(res.data?.data || []))
      .catch(() => {});

  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [cities, setCities] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  // V28: packages of the chosen template (empty = template without packages).
  const [packages, setPackages] = useState([]);
  const entityPackages = packages.filter((p) => p.kind === "ENTITY");
  const sectorPackages = packages.filter((p) => p.kind === "SECTOR");
  const modulePackages = packages.filter((p) => p.kind === "MODULE");
  const usesPackages = Boolean(form.chartTemplate) && packages.length > 0;

  useEffect(() => {
    let cancelled = false;
    if (!form.chartTemplate) {
      setPackages([]);
      return undefined;
    }
    api.get("/v1/platform/companies/chart-packages", { params: { template: form.chartTemplate } })
      .then((res) => {
        const data = res.data?.success ? res.data.data : res.data;
        if (!cancelled) setPackages(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!cancelled) setPackages([]);
      });
    return () => {
      cancelled = true;
    };
  }, [form.chartTemplate]);

  const toggleIn = (name, code) =>
    setForm((prev) => ({
      ...prev,
      [name]: prev[name].includes(code) ? prev[name].filter((c) => c !== code) : [...prev[name], code],
    }));

  useEffect(() => {
    let cancelled = false;
    // Plataforma: the platform session has no company, so cities come from
    // the platform endpoint (same list as /v1/cities).
    api.get("/v1/platform/companies/cities")
      .then((res) => {
        const data = res.data?.success ? res.data.data : res.data;
        if (!cancelled) setCities(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (!cancelled) setError(getApiErrorMessage(err, language, t.errorConn));
      });
    loadCompanies();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (name) => (e) => setForm((prev) => ({ ...prev, [name]: e.target.value }));

  const validate = () => {
    const errs = {};
    ["legalName", "taxId", "cityId", "email", "adminEmail"].forEach((k) => {
      if (!String(form[k] || "").trim()) errs[k] = t.required;
    });
    if (usesPackages) {
      if (!form.entityType) errs.entityType = t.required;
      if (form.sectors.length === 0) errs.sectors = t.selectAtLeastOneSector;
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!validate()) return;
    setSaving(true);
    try {
      const body = {
        ...form,
        cityId: Number(form.cityId),
        tenantId: form.tenantId.trim() || null,
        chartTemplate: form.chartTemplate || null,
        adminFirstName: form.adminFirstName.trim() || null,
        adminLastName: form.adminLastName.trim() || null,
        adminPassword: form.adminPassword || null,
        entityType: usesPackages ? form.entityType : null,
        sectors: usesPackages ? form.sectors : null,
        modules: usesPackages ? form.modules : null,
      };
      const res = await api.post("/v1/platform/companies", body);
      setResult(res.data?.data || null);
      loadCompanies();
      setForm(EMPTY);
      setErrors({});
    } catch (err) {
      setError(getApiErrorMessage(err, language, t.errorConn));
    } finally {
      setSaving(false);
    }
  };

  const input = (name, props = {}) => (
    <input value={form[name]} onChange={set(name)} className={inputClass(Boolean(errors[name]))} {...props} />
  );

  return (
    <div className="space-y-4 p-4">
      <AppHeader title={t.title} subtitle={t.subtitle} tenantId={activeTenantId} language={language} />

      {result && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <p className="font-bold">{t.resultTitle}: {result.legalName}</p>
          <ul className="mt-1 space-y-0.5">
            <li>{t.resultId}: <span className="font-semibold">{result.tenantId}</span></li>
            <li>{t.resultProfiles}: {(result.profiles || []).join(", ")}</li>
            <li>{t.resultAccounts}: {result.accountsImported}</li>
            {result.accountsActive != null && <li>{t.resultActive}: {result.accountsActive}</li>}
            <li>{t.resultTypes}: {(result.documentTypes || []).join(", ")}</li>
            <li>{t.resultAdmin}: {result.adminEmail} ({result.adminCreated ? t.adminNew : t.adminExisting})</li>
          </ul>
          <p className="mt-2 text-xs">{t.resultNext}</p>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      <form onSubmit={handleSubmit} className={`${CARD} space-y-6 p-5`}>
        <fieldset className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <legend className={`${labelClass} mb-2`}>{t.company}</legend>
          <div className="md:col-span-2">
            <Field label={t.legalName} error={errors.legalName}>{input("legalName", { maxLength: 150 })}</Field>
          </div>
          <Field label={t.taxId} error={errors.taxId}>{input("taxId", { maxLength: 20, inputMode: "numeric" })}</Field>
          <Field label={t.taxRegime}>
            <select value={form.taxRegime} onChange={set("taxRegime")} className={inputClass(false)}>
              {TAX_REGIMES_BY_PERSON.JURIDICA.map((v) => (
                <option key={v} value={v}>{TAX_REGIME_LABELS[language]?.[v] || v}</option>
              ))}
            </select>
          </Field>
          <Field label={t.city} error={errors.cityId}>
            <select value={form.cityId} onChange={set("cityId")} className={inputClass(Boolean(errors.cityId))}>
              <option value="">{t.selectOption}</option>
              {cities.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
          <Field label={t.email} error={errors.email}>{input("email", { type: "email", maxLength: 100 })}</Field>
          <Field label={t.tenantId}>
            {input("tenantId", { maxLength: 50, placeholder: slugOf(form.legalName) })}
          </Field>
          <p className="self-end pb-2 text-[11px] text-slate-500">{t.tenantHint(slugOf(form.tenantId || form.legalName))}</p>
          <Field label={t.chartTemplate}>
            <select value={form.chartTemplate} onChange={set("chartTemplate")} className={inputClass(false)}>
              <option value="COMERCIAL">{t.chartComercial}</option>
              <option value="SOLIDARIO">{t.chartSolidario}</option>
              <option value="">{t.chartNone}</option>
            </select>
          </Field>
        </fieldset>

        {usesPackages && (
          <fieldset className="space-y-4 border-t border-slate-100 pt-5">
            <legend className={`${labelClass} mb-2`}>{t.activation}</legend>
            <p className="-mt-2 text-[11px] text-slate-500">{t.activationHint}</p>
            <Field label={t.entityType} error={errors.entityType}>
              <select value={form.entityType} onChange={set("entityType")} className={inputClass(Boolean(errors.entityType))}>
                <option value="">{t.selectOption}</option>
                {entityPackages.map((p) => (
                  <option key={p.code} value={p.code}>{p.name}</option>
                ))}
              </select>
            </Field>
            <div>
              <p className={labelClass}>{t.sectors}</p>
              <div className="mt-1 grid grid-cols-1 gap-x-4 gap-y-1 md:grid-cols-2">
                {sectorPackages.map((p) => (
                  <label key={p.code} className="flex items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" checked={form.sectors.includes(p.code)} onChange={() => toggleIn("sectors", p.code)} />
                    {p.name}
                  </label>
                ))}
              </div>
              {errors.sectors && <p className="mt-1 text-xs text-red-600">{errors.sectors}</p>}
            </div>
            <div>
              <p className={labelClass}>{t.modules}</p>
              <div className="mt-1 grid grid-cols-1 gap-x-4 gap-y-1 md:grid-cols-2">
                {modulePackages.map((p) => (
                  <label key={p.code} className="flex items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" checked={form.modules.includes(p.code)} onChange={() => toggleIn("modules", p.code)} />
                    {p.name}
                  </label>
                ))}
              </div>
            </div>
          </fieldset>
        )}

        <fieldset className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 md:grid-cols-2">
          <legend className={`${labelClass} mb-2`}>{t.admin}</legend>
          <p className="md:col-span-2 -mt-2 text-[11px] text-slate-500">{t.adminHint}</p>
          <div className="md:col-span-2">
            <Field label={t.adminEmail} error={errors.adminEmail}>{input("adminEmail", { type: "email" })}</Field>
          </div>
          <Field label={t.adminFirstName}>{input("adminFirstName")}</Field>
          <Field label={t.adminLastName}>{input("adminLastName")}</Field>
          <Field label={t.adminPassword}>{input("adminPassword", { type: "password", autoComplete: "new-password" })}</Field>
        </fieldset>

        <p className="text-xs text-slate-500">{t.includes}</p>

        <div className="flex gap-3">
          <Button type="submit" variant="primary" disabled={saving}>{saving ? t.creating : t.create}</Button>
          <Button type="button" variant="secondary" onClick={() => { setForm(EMPTY); setErrors({}); setError(""); }}>
            {t.clear}
          </Button>
        </div>
      </form>

      <div className={`${CARD} overflow-hidden`}>
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] font-black uppercase tracking-widest text-slate-500">
          {t.listTitle} ({companies.length})
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <th className="px-4 py-2">{t.legalName}</th>
              <th className="px-4 py-2">NIT</th>
              <th className="px-4 py-2">{t.resultId}</th>
              <th className="px-4 py-2">{t.status}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {companies.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-2 font-medium text-slate-800">{c.legalName}</td>
                <td className="px-4 py-2 tabular-nums text-slate-600">{c.taxId}</td>
                <td className="px-4 py-2 text-slate-600">{c.tenantId}</td>
                <td className="px-4 py-2 text-slate-600">{c.active ? t.active : t.inactive}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default PlatformCompaniesPage;
