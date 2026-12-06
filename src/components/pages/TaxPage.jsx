import { useEffect, useMemo, useRef, useState } from "react";
import Drawer, { DrawerActions } from "../ui/Drawer";
import Field from "../ui/Field";
import Toggle from "../ui/Toggle";
import { inputClass } from "../ui/tokens";
import AppHeader from "../common/AppHeader";
import Button from "../ui/Button";
import {
  CARD, TABLE_WRAP, THEAD, THEAD_ROW, TH, TH_ACTIONS, TBODY, TR, TD, TD_ACTIONS,
  InactiveTag, FlagCell, RowActions, ShortcutKbd, Toolbar, SearchInput,
  KeyboardHints,
} from "../ui/tableKit";
import { useFormKeyboard, ROW_KBD, rowNavKeyDown, FORM_HINTS, DISCARD_MESSAGE } from "../ui/keyboard";
import api from "../../services/api"; // Centralized Axios instance with multi-tenancy context
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../constants/apiErrors";
import CatalogComboBox from "../ui/CatalogComboBox";
import Modal from "../ui/Modal";

const initialForm = {
  code: "",
  name: "",
  category: "",
  type: "",
  rate: "0",
  requiresBase: true,
  minimumBase: "0",
  sign: "D",
  accountId: "",
  active: true,
  dianTaxCode: "",
};

// Local today as YYYY-MM-DD (not toISOString: that is UTC and turns into tomorrow at night).
const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// C5 (2026-12-05): DIAN tax code suggested from the free-text type -- same
// rules as the backend (DianTaxCode.suggestFor) and migration V21.
function suggestDianCode(type, category) {
  const t = (type || "").trim().toUpperCase();
  if (t.startsWith("RETEFUENTE") || t.startsWith("RETERENTA")) return "06";
  if (t.startsWith("RETEICA")) return "07";
  if (t.startsWith("RETEIVA")) return "05";
  if (t.startsWith("IMPOCONSUMO") || t.startsWith("INC")) return "04";
  if (t.startsWith("IVA") || category === "IVA") return "01";
  if (t === "ICA") return "03";
  if (t.startsWith("IMP_CARBONO")) return "23";
  return "";
}

// NEW (2026-10-15, user request): replaces the fixed 5-value TAX_TYPES
// enum built the day before (2026-10-14, never committed) -- that
// locked the catalog to a closed set of hardcoded tax names, exactly
// what the user asked to avoid so the system stays ready for future
// Colombian tax reforms (impuestos saludables, al carbono, a
// plasticos, etc.) without a code change + redeploy every time.
//
// Split into two independent fields instead:
//  - category: this fixed, SMALL list (3 values, matches the
//    backend's TaxCategory enum exactly) -- genuinely stable, since
//    it describes which fiscal report a tax feeds, not its specific
//    legal name. IVA Generado vs Descontable is told apart by `sign`
//    (C/D), not a 4th category value -- see the backend's
//    TaxCategory.java javadoc for the full reasoning.
//  - type: free text (see TYPE_SUGGESTIONS below) -- the actual tax
//    name ("RETEFUENTE", "IMPOCONSUMO", "IMP_CARBONO", anything a
//    future reform invents). Never validated against a fixed list,
//    so a brand-new tax is just a new row here, no deploy needed.
const TAX_CATEGORIES = ["RETENCION", "IVA", "OTRO"];

// Clickable suggestions shown under the "Tipo" field once a category
// is chosen -- pure UX convenience (click to fill, never forced, same
// spirit as the PUC name-suggestion hint in ChartOfAccountPage.jsx).
// Not an exhaustive or enforced list: the user can always type
// something else entirely (a brand-new tax reform's name).
const TYPE_SUGGESTIONS = {
  RETENCION: ["RETEFUENTE", "RETEICA", "RETEIVA"],
  IVA: ["IVA_GENERADO", "IVA_DESCONTABLE"],
  OTRO: ["IMPOCONSUMO", "IMP_SALUDABLE", "IMP_CARBONO", "OTRO"],
};

// Fase 4 (2026-11-24): objeto estable para no relanzar la búsqueda.
const TAX_ACCOUNT_LOOKUP_PARAMS = { postingOnly: true, activeOnly: true };

function TaxPage({ language = "es" }) {
  const [rows, setRows]                   = useState([]);
  // Fase 4 (2026-11-24): la cuenta vinculada se busca en el servidor
  // (CatalogComboBox); aquí solo se guarda la cuenta elegida.
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [form, setForm]                   = useState(initialForm);
  // C5: DIAN catalog, rate history of the tax being edited and "Nueva tarifa desde".
  const [dianCodes, setDianCodes] = useState([]);
  const [rateHistory, setRateHistory] = useState([]);
  const [newRate, setNewRate] = useState(null); // { rate, validFrom, error, saving }
  const dianTouchedRef = useRef(false);
  const [errors, setErrors]               = useState({});
  const [open, setOpen]                   = useState(false);
  const [, setEditingId]                   = useState(null);
  const [searchTerm, setSearchTerm]       = useState("");
  const [loading, setLoading]             = useState(false);
  const [toast, setToast]                 = useState(null);

  // Reference pointer to guarantee consistent identity states during transactional operations
  const editingIdRef = useRef(null);

  // Resolve active multi-tenant identifier from AuthContext (reactive —
  // updates automatically if switchCompany() runs), instead of reading
  // localStorage directly, which wouldn't trigger a re-render.
  const { session } = useAuth();
  const activeTenantId = session.companyName || session.companyId;

  const t = {
    es: {
      title: "Impuestos",
      subtitle: "Definición y Configuración de Reglas Fiscales",
      new: "Nuevo",
      edit: "Editar",
      save: "Guardar",
      update: "Actualizar",
      cancel: "Cancelar",
      search: "Buscar por código, nombre o tipo...",
      code: "Código",
      name: "Nombre",
      category: "Categoría",
      selectCategory: "Seleccione una categoría...",
      categories: {
        RETENCION: "Retención",
        IVA: "IVA",
        OTRO: "Otro Impuesto",
      },
      type: "Tipo",
      typePlaceholder: "Ej: RETEFUENTE, IMPOCONSUMO, IMP_CARBONO...",
      typeSuggestionsHint: "Sugerencias:",
      rate: "Tarifa",
      requiresBase: "Requiere Base",
      noRequiresBase: "Sin Base",
      minimumBase: "Base Mínima",
      sign: "Signo",
      debit: "Débito",
      credit: "Crédito",
      signSuggestedHint: "Sugerido según la Naturaleza de la cuenta elegida — cámbielo si es necesario.",
      dianCode: "Código DIAN", selectDianCode: "Seleccione el tributo...", dianMissing: "Falta código DIAN",
      dianSuggestedHint: "Sugerido según el Tipo — cámbielo si no corresponde.",
      rateLockedHint: (d) => `Vigente desde ${d}. Para cambiarla use «Nueva tarifa desde».`,
      newRate: "Nueva tarifa desde…", newRateTitle: "Nueva tarifa", newRateRate: "Nueva tarifa (%)",
      newRateFrom: "Vigente desde", newRateHint: "La tarifa actual se cierra el día anterior. Lo ya contabilizado conserva su tarifa.",
      newRateSaved: "Nueva tarifa registrada.", rateHistory: "Historial de tarifas", validFrom: "Desde", validTo: "Hasta",
      current: "vigente", always: "siempre", saveRate: "Guardar tarifa",
      account: "Cuenta Contable",
      active: "Activo",
      inactive: "Inactivo",
      actions: "Acciones",
      required: "Campo obligatorio",
      invalidNumber: "Valor inválido",
      deactivate: "Desactivar",
      activate: "Activar",
      noResults: "Sin registros",
      loading: "Cargando registros...",
      selectAccount: "Seleccione una cuenta...",
      confirmDeactivate: "¿Desactivar este impuesto?",
      confirmActivate: "¿Activar este impuesto?",
      successCreate: "¡Impuesto creado!",
      successUpdate: "¡Actualizado correctamente!",
      successDeactivate: "Impuesto desactivado.",
      successActivate: "Impuesto activado.",
      errorConn: "Error de conexión con el servidor.",
      accountLoadError: "No fue posible cargar las cuentas contables.",
      loadingAccounts: "Cargando cuentas...",
      newShortcutHint: "(tecla Insert)",
    },
    en: {
      title: "Taxes",
      subtitle: "Tax Configuration and Fiscal Rules",
      new: "New",
      edit: "Edit",
      save: "Save",
      update: "Update",
      cancel: "Cancel",
      search: "Search by code, name or type...",
      code: "Code",
      name: "Name",
      category: "Category",
      selectCategory: "Select a category...",
      categories: {
        RETENCION: "Withholding",
        IVA: "VAT",
        OTRO: "Other Tax",
      },
      type: "Type",
      typePlaceholder: "E.g.: RETEFUENTE, IMPOCONSUMO, IMP_CARBONO...",
      typeSuggestionsHint: "Suggestions:",
      rate: "Rate",
      requiresBase: "Requires Base",
      noRequiresBase: "No Base",
      minimumBase: "Minimum Base",
      sign: "Sign",
      debit: "Debit",
      credit: "Credit",
      signSuggestedHint: "Suggested based on the selected account's Nature — change it if needed.",
      dianCode: "DIAN code", selectDianCode: "Select the tax...", dianMissing: "DIAN code missing",
      dianSuggestedHint: "Suggested from the Type — change it if it doesn't fit.",
      rateLockedHint: (d) => `In force since ${d}. To change it use "New rate from".`,
      newRate: "New rate from…", newRateTitle: "New rate", newRateRate: "New rate (%)",
      newRateFrom: "In force from", newRateHint: "The current rate is closed the day before. What was already posted keeps its rate.",
      newRateSaved: "New rate saved.", rateHistory: "Rate history", validFrom: "From", validTo: "To",
      current: "current", always: "always", saveRate: "Save rate",
      account: "Account",
      active: "Active",
      inactive: "Inactive",
      actions: "Actions",
      required: "Required field",
      invalidNumber: "Invalid value",
      deactivate: "Deactivate",
      activate: "Activate",
      noResults: "No records",
      loading: "Loading records...",
      selectAccount: "Select an account...",
      confirmDeactivate: "Deactivate this tax?",
      confirmActivate: "Activate this tax?",
      successCreate: "Tax created!",
      successUpdate: "Updated successfully!",
      successDeactivate: "Tax deactivated.",
      successActivate: "Tax activated.",
      errorConn: "Server connection error.",
      accountLoadError: "Could not load chart of accounts.",
      loadingAccounts: "Loading accounts...",
      newShortcutHint: "(Insert key)",
    },
  }[language];

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  /**
   * Fetches full collection of operational tax configurations from the system ledger.
   */
  const loadTaxes = async () => {
    setLoading(true);
    try {
      const response = await api.get("/v1/taxes");
      if (response.data && response.data.success) {
        setRows(Array.isArray(response.data.data) ? response.data.data : []);
      } else {
        showToast(response.data?.message || t.errorConn, "error");
      }
    } catch (error) {
      showToast(getApiErrorMessage(error, language, t.errorConn), "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTaxes();
    api.get("/v1/taxes/dian-codes")
      .then((res) => setDianCodes(Array.isArray(res.data?.data) ? res.data.data : []))
      .catch(() => setDianCodes([]));
  }, []);

  const loadRateHistory = (taxId) => {
    api.get(`/v1/taxes/${taxId}/rates`)
      .then((res) => setRateHistory(Array.isArray(res.data?.data) ? res.data.data : []))
      .catch(() => setRateHistory([]));
  };
  const submitNewRate = async () => {
    const rateNum = Number(newRate.rate);
    if (newRate.rate === "" || isNaN(rateNum) || rateNum < 0 || !newRate.validFrom) {
      setNewRate((r) => ({ ...r, error: t.required }));
      return;
    }
    const taxId = editingIdRef.current;
    setNewRate((r) => ({ ...r, saving: true, error: null }));
    try {
      const res = await api.post(`/v1/taxes/${taxId}/rates`, { rate: rateNum, validFrom: newRate.validFrom });
      const updated = res.data?.data;
      setForm((prev) => ({ ...prev, rate: updated?.rate != null ? String(updated.rate) : prev.rate }));
      setNewRate(null);
      loadRateHistory(taxId);
      loadTaxes();
      showToast(t.newRateSaved);
    } catch (err) {
      setNewRate((r) => ({ ...r, saving: false, error: getApiErrorMessage(err, language, t.errorConn) }));
    }
  };
  const formatDate = (iso) => {
    if (!iso) return "—";
    if (String(iso).startsWith("1900-")) return t.always;
    const [y, m, d] = String(iso).split("-");
    return `${d}/${m}/${y}`;
  };

  // Solo cuentas activas DE MOVIMIENTO para "Cuenta Vinculada" (TaxService
  // rechaza las demás); ahora lo filtra el servidor (Fase 4).
  const filteredRows = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return rows;
    return rows.filter(
      (r) =>
        r.code?.toLowerCase().includes(term) ||
        r.name?.toLowerCase().includes(term) ||
        r.type?.toLowerCase().includes(term) ||
        r.category?.toLowerCase().includes(term) ||
        t.categories[r.category]?.toLowerCase().includes(term) ||
        r.accountCode?.toLowerCase().includes(term) ||
        r.accountName?.toLowerCase().includes(term)
    );
  }, [rows, searchTerm]);

  const resetForm = () => {
    dianTouchedRef.current = false;
    setRateHistory([]);
    setForm(initialForm);
    setSelectedAccount(null);
    setErrors({});
    setEditingId(null);
    editingIdRef.current = null;
  };

  const openCreatePanel = () => {
    resetForm();
    setOpen(true);
  };

  // NEW (2026-09-15): keyboard shortcut for "Nuevo" -- same reasoning as
  // Plan de Cuentas / Asientos Contables: long lists shouldn't require
  // scrolling back to the top every time. Guarded on !open so it never
  // interrupts an in-progress create/edit.
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key !== "Insert" || document.querySelector('[aria-modal="true"]') || open) return;
      e.preventDefault();
      openCreatePanel();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  const openEditPanel = (item) => {
    setForm({
      code:         item.code || "",
      name:         item.name || "",
      category:     item.category || "",
      type:         item.type || "",
      // FIX: rate/minimumBase are kept as strings in form state (see
      // handleChange below) so the user can type decimals like "0.966"
      // without React normalizing the trailing "." away on every
      // keystroke. Coerce whatever the backend sends into a string here.
      rate:         item.rate != null ? String(item.rate) : "0",
      requiresBase: item.requiresBase ?? true,
      minimumBase:  item.minimumBase != null ? String(item.minimumBase) : "0",
      sign:         item.sign || "D",
      accountId:    item.accountId != null ? String(item.accountId) : "",
      active:       item.active ?? true,
      dianTaxCode:  item.dianTaxCode || suggestDianCode(item.type, item.category),
    });
    dianTouchedRef.current = Boolean(item.dianTaxCode);
    loadRateHistory(item.id);
    setSelectedAccount(item.accountId != null
      ? { id: item.accountId, code: item.accountCode || "", name: item.accountName || "" }
      : null);
    setErrors({});
    setEditingId(item.id);
    editingIdRef.current = item.id;
    setOpen(true);
  };

  const closePanel = () => {
    setOpen(false);
    resetForm();
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    let val = type === "checkbox" ? checked : value;

    if (name === "code") val = value.toUpperCase().slice(0, 10);
    if (name === "name") val = value.slice(0, 100);
    // "type" is free text again (2026-10-15, see TYPE_SUGGESTIONS above
    // for why) -- uppercased like "code", since every example so far
    // ("RETEFUENTE", "IMPOCONSUMO") is a code-like all-caps token, and
    // this also matches what the backend migration's UPPER(type)
    // pattern-matching expects when backfilling `category`.
    if (name === "type") val = value.toUpperCase().slice(0, 30);

    // FIX: previously these coerced to Number() and clamped with Math.max
    // on every keystroke. That meant typing a trailing decimal point
    // (e.g. "19." while aiming for "19.5") got silently stripped back to
    // "19" on the next render, since Number("19.") === 19 — making it
    // effectively impossible to type a fractional rate like Colombia's
    // ICA (often ~0.966%). Now we keep the raw string while typing and
    // only parse/clamp to a real number at validate()/submit time.
    // (rate/minimumBase intentionally NOT special-cased here anymore —
    // native <input type="number"> already restricts to numeric input.)

    if (name === "dianTaxCode") dianTouchedRef.current = true;
    setForm((prev) => {
      const next = { ...prev, [name]: val };
      // C5: the DIAN code follows the type/category until the user picks one.
      if ((name === "type" || name === "category") && !dianTouchedRef.current) {
        next.dianTaxCode = suggestDianCode(next.type, next.category);
      }

      // NEW (2026-10-16, user request): suggest Signo from the chosen
      // account's own Naturaleza -- both use the identical "D"/"C"
      // convention (AccountNature and Tax.sign), so the match is
      // direct, no translation table needed. Still fully editable
      // afterward (see signSuggestedHint) -- a tax can legitimately
      // need the opposite sign of its account in an edge case, same
      // reasoning as ChartOfAccountPage's contra-account exception.

      return next;
    });
  };

  const validate = () => {
    const errs = {};
    if (!form.code?.trim()) errs.code = t.required;
    if (!form.name?.trim()) errs.name = t.required;
    if (!form.category?.trim()) errs.category = t.required;
    if (!form.type?.trim()) errs.type = t.required;
    if (!form.dianTaxCode) errs.dianTaxCode = t.required;

    // FIX: added explicit isNaN checks. Once rate/minimumBase stopped being
    // eagerly clamped in handleChange, a non-numeric or empty string would
    // make Number(form.rate) evaluate to NaN, and `NaN < 0` is false — so
    // invalid values used to slip through validation silently.
    const rateNum = Number(form.rate);
    if (form.rate === "" || isNaN(rateNum) || rateNum < 0) errs.rate = t.invalidNumber;

    const minBaseNum = Number(form.minimumBase);
    if (form.minimumBase === "" || isNaN(minBaseNum) || minBaseNum < 0) errs.minimumBase = t.invalidNumber;

    if (!form.sign?.trim()) errs.sign = t.required;
    if (!form.accountId?.toString().trim()) errs.accountId = t.required;

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  /**
   * Submits database persistence requests for structural Tax nodes.
   */
  const handleSave = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    const payload = {
      code:         form.code.trim(),
      name:         form.name.trim(),
      category:     form.category,
      type:         form.type.trim(),
      rate:         Number(form.rate) || 0,
      requiresBase: Boolean(form.requiresBase),
      minimumBase:  Number(form.minimumBase) || 0,
      sign:         form.sign,
      accountId:    Number(form.accountId),
      active:       Boolean(form.active),
      dianTaxCode:  form.dianTaxCode || null,
    };

    const currentId = editingIdRef.current;
    try {
      let response;
      if (currentId) {
        response = await api.put(`/v1/taxes/${currentId}`, payload);
      } else {
        response = await api.post("/v1/taxes", payload);
      }

      if (response.data && response.data.success) {
        showToast(currentId ? t.successUpdate : t.successCreate);
        closePanel();
        loadTaxes();
      } else {
        showToast(response.data?.message || t.errorConn, "error");
      }
    } catch (error) {
      showToast(getApiErrorMessage(error, language, t.errorConn), "error");
    }
  };

  /**
   * Alters status definitions inside the ledger database through standard PATCH verbs.
   */
  const handleDeactivate = async (id) => {
    if (!window.confirm(t.confirmDeactivate)) return;
    try {
      const response = await api.patch(`/v1/taxes/${id}/deactivate`);
      if (response.status === 200 || response.data?.success) {
        showToast(t.successDeactivate);
        loadTaxes();
      } else {
        showToast(response.data?.message || t.errorConn, "error");
      }
    } catch (error) {
      showToast(getApiErrorMessage(error, language, t.errorConn), "error");
    }
  };

  /**
   * Reinstate operational capabilities for specified components.
   */
  const handleActivate = async (id) => {
    if (!window.confirm(t.confirmActivate)) return;
    try {
      const response = await api.patch(`/v1/taxes/${id}/activate`);
      if (response.status === 200 || response.data?.success) {
        showToast(t.successActivate);
        loadTaxes();
      } else {
        showToast(response.data?.message || t.errorConn, "error");
      }
    } catch (error) {
      showToast(getApiErrorMessage(error, language, t.errorConn), "error");
    }
  };

  // UI 2026-11-10: panel 100% teclado (Enter = siguiente campo, Ctrl+Enter
  // guarda, Esc cierra con aviso si hay cambios). Ver ui/keyboard.js.
  const panelRef = useRef(null);
  useFormKeyboard({
    active: open,
    containerRef: panelRef,
    onClose: closePanel,
    getSnapshot: () => JSON.stringify(form),
    discardMessage: DISCARD_MESSAGE[language],
  });

  return (
    <div className="space-y-6 p-4">
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-[100] rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-xl transition-all ${
            toast.type === "error" ? "bg-red-700" : "bg-emerald-700"
          }`}
        >
          {toast.msg}
        </div>
      )}

      <AppHeader
        title={t.title}
        subtitle={t.subtitle}
        tenantId={activeTenantId}
        actions={
          <>
            <Button
              variant="primary"
              onClick={openCreatePanel}
              title={`${t.new} ${t.newShortcutHint}`}
              aria-keyshortcuts="Insert"
            >
              + {t.new}
              <ShortcutKbd>Ins</ShortcutKbd>
            </Button>
          </>
        }
      />

      <Toolbar>
        <SearchInput value={searchTerm} onChange={setSearchTerm} placeholder={t.search} />
      </Toolbar>

      <div className={`${CARD} ${TABLE_WRAP}`}>
        {loading ? (
          <div className="flex items-center justify-center py-20 text-slate-500 text-sm">
            {t.loading}
          </div>
        ) : (
          <table className="w-full text-sm">
            {/* UI 2026-11-10: tabla compacta; cifras alineadas a la derecha con
                dígitos tabulares; Signo como texto; "Requiere base" como ✓ / —;
                "Activo" solo como etiqueta en los inactivos. */}
            <thead className={THEAD}>
              <tr className={THEAD_ROW}>
                <th className={TH}>{t.code}</th>
                <th className={TH}>{t.name}</th>
                <th className={TH}>{t.category}</th>
                <th className={TH}>{t.type}</th>
                <th className={TH}>{t.dianCode}</th>
                <th className={`${TH} text-right`}>{t.rate}</th>
                <th className={`${TH} text-right`}>{t.minimumBase}</th>
                <th className={TH}>{t.sign}</th>
                <th className={TH}>{t.account}</th>
                <th className={`${TH} text-center`}>{t.requiresBase}</th>
                <th className={TH_ACTIONS}><span className="sr-only">{t.actions}</span></th>
              </tr>
            </thead>
            <tbody className={TBODY} onKeyDown={rowNavKeyDown}>
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-16 text-center text-slate-500">
                    {t.noResults}
                  </td>
                </tr>
              ) : (
                filteredRows.map((item) => (
                  <tr key={item.id} className={TR} {...ROW_KBD}>
                    <td className={`${TD} whitespace-nowrap font-semibold ${item.active ? "text-slate-900" : "text-slate-500"}`}>{item.code}</td>
                    <td className={`${TD} ${item.active ? "text-slate-700" : "text-slate-500"}`}>
                      {item.name}
                      {!item.active && <InactiveTag>{t.inactive}</InactiveTag>}
                    </td>
                    <td className={`${TD} whitespace-nowrap text-slate-600`}>{t.categories[item.category] || item.category}</td>
                    <td className={`${TD} whitespace-nowrap text-slate-600`}>{item.type}</td>
                    <td className={`${TD} whitespace-nowrap`} title={item.dianTaxName || ""}>
                      {item.dianTaxCode
                        ? <span className="tabular-nums text-slate-800">{item.dianTaxCode}</span>
                        : <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/20">{t.dianMissing}</span>}
                    </td>
                    <td className={`${TD} text-right tabular-nums text-slate-800`}>
                      {/* C5: the rate in force today; a future one is shown below it. */}
                      {(() => {
                        const today = todayIso();
                        const versions = Array.isArray(item.rates) ? item.rates : [];
                        const current = versions.find((r) => r.validFrom <= today);
                        const upcoming = versions.find((r) => r.validFrom > today);
                        return (
                          <>
                            {current ? current.rate : item.rate}%
                            {upcoming && (
                              <span className="block text-[11px] text-amber-700">
                                {upcoming.rate}% {t.validFrom.toLowerCase()} {formatDate(upcoming.validFrom)}
                              </span>
                            )}
                          </>
                        );
                      })()}
                    </td>
                    <td className={`${TD} text-right tabular-nums text-slate-700`}>{item.minimumBase}</td>
                    <td className={`${TD} whitespace-nowrap text-slate-600`}>{item.sign === "D" ? t.debit : t.credit}</td>
                    <td className={`${TD} max-w-[16rem] truncate text-slate-600`} title={item.accountName || ""}>
                      {item.accountCode?.trim()
                        ? <><span className="tabular-nums text-slate-800">{item.accountCode}</span> {item.accountName || ""}</>
                        : item.accountId ?? "—"}
                    </td>
                    <td className={`${TD} text-center`}>
                      <FlagCell on={Boolean(item.requiresBase)} label={t.requiresBase} />
                    </td>
                    <td className={TD_ACTIONS}>
                      <RowActions
                        labels={t}
                        itemLabel={item.code}
                        active={item.active}
                        onEdit={() => openEditPanel(item)}
                        onDeactivate={() => handleDeactivate(item.id)}
                        onActivate={() => handleActivate(item.id)}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      {open && (
        <Drawer
          title={`${editingIdRef.current ? t.edit : t.new} — ${t.title}`}
          onClose={closePanel}
          panelRef={panelRef}
          hints={FORM_HINTS[language] || FORM_HINTS.es}
          size="lg"
          onSubmit={handleSave}
          closeLabel={t.cancel}
          footer={<DrawerActions submitLabel={editingIdRef.current ? t.update : t.save} cancelLabel={t.cancel} onCancel={closePanel} />}
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <Field label={t.code} error={errors.code}>
                <input
                  name="code"
                  value={form.code}
                  onChange={handleChange}
                  maxLength={10}
                  placeholder="Ej: IVA19"
                  className={inputCls(errors.code)}
                />
              </Field>

              <Field label={t.name} error={errors.name}>
                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  maxLength={100}
                  placeholder="Ej: IVA Ventas 19%"
                  className={inputCls(errors.name)}
                />
              </Field>

              {/* NEW (2026-10-15, user request): category is the fixed,
                  small, stable list (3 values) -- this is what the
                  planned fiscal reports (Informe de IVA / Retenciones)
                  actually key on. Chosen first since it drives which
                  suggestions the Tipo field below offers. */}
              <Field label={t.category} error={errors.category}>
                <select
                  name="category"
                  value={form.category}
                  onChange={handleChange}
                  className={inputCls(errors.category)}
                >
                  <option value="">{t.selectCategory}</option>
                  {TAX_CATEGORIES.map((value) => (
                    <option key={value} value={value}>
                      {t.categories[value]}
                    </option>
                  ))}
                </select>
              </Field>

              {/* Tipo is free text again (2026-10-15, superseding the
                  fixed TAX_TYPES <select> built the day before, never
                  committed) -- see TYPE_SUGGESTIONS above for why: a
                  future tax reform's name is never blocked behind a
                  code change here. The suggestions below are filtered
                  by the category chosen above and are purely a
                  clickable convenience, same pattern as the PUC
                  name-suggestion hint in ChartOfAccountPage.jsx --
                  clicking one fills the field, it's never forced. */}
              <Field label={t.type} error={errors.type}>
                <input
                  name="type"
                  value={form.type}
                  onChange={handleChange}
                  maxLength={30}
                  placeholder={t.typePlaceholder}
                  className={inputCls(errors.type)}
                />
                {form.category && TYPE_SUGGESTIONS[form.category] && (
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    <span className="text-xs text-slate-500">{t.typeSuggestionsHint}</span>
                    {TYPE_SUGGESTIONS[form.category].map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => setForm((prev) => ({
                          ...prev,
                          type: suggestion,
                          ...(dianTouchedRef.current ? {} : { dianTaxCode: suggestDianCode(suggestion, prev.category) }),
                        }))}
                        className={`text-[10px] px-2 py-0.5 rounded-full border transition-colors ${
                          form.type === suggestion
                            ? "border-emerald-400 bg-emerald-50 text-emerald-700"
                            : "border-slate-200 text-slate-500 hover:border-emerald-300 hover:text-emerald-600"
                        }`}
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                )}
              </Field>

              <Field label={t.dianCode} error={errors.dianTaxCode}>
                <select name="dianTaxCode" value={form.dianTaxCode} onChange={handleChange} className={inputCls(errors.dianTaxCode)}>
                  <option value="">{t.selectDianCode}</option>
                  {dianCodes.map((c) => (
                    <option key={c.code} value={c.code}>{c.code} - {c.label}</option>
                  ))}
                </select>
                {form.dianTaxCode && !dianTouchedRef.current && (
                  <span className="text-xs text-slate-500">{t.dianSuggestedHint}</span>
                )}
              </Field>

              <Field label={t.sign} error={errors.sign}>
                <select
                  name="sign"
                  value={form.sign}
                  onChange={handleChange}
                  className={inputCls(errors.sign)}
                >
                  <option value="D">D - {t.debit}</option>
                  <option value="C">C - {t.credit}</option>
                </select>
                {form.accountId && (
                  <span className="text-xs text-slate-500">{t.signSuggestedHint}</span>
                )}
              </Field>

              <Field label={t.rate} error={errors.rate}>
                <div className="relative">
                  <input
                    type="number"
                    name="rate"
                    value={form.rate}
                    onChange={handleChange}
                    step="0.0001"
                    min="0"
                    placeholder="Ej: 19 o 0.966"
                    aria-label={t.rate}
                    disabled={Boolean(editingIdRef.current)}
                    className={`${inputCls(errors.rate)} font-mono pr-8`}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">
                    %
                  </span>
                </div>
                {editingIdRef.current && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-slate-500">
                      {t.rateLockedHint(formatDate(rateHistory[0]?.validFrom))}
                    </span>
                    <Button type="button" variant="secondary" size="xs"
                      onClick={() => setNewRate({ rate: "", validFrom: "", error: null, saving: false })}>
                      {t.newRate}
                    </Button>
                  </div>
                )}
              </Field>

              <Field label={t.minimumBase} error={errors.minimumBase}>
                <input
                  type="number"
                  name="minimumBase"
                  value={form.minimumBase}
                  onChange={handleChange}
                  step="0.01"
                  min="0"
                  placeholder="Ej: 0"
                  className={`${inputCls(errors.minimumBase)} font-mono`}
                />
              </Field>

              <div className="md:col-span-2">
                <Field label={t.account} error={errors.accountId}>
                  <CatalogComboBox
                    kind="account"
                    name="accountId"
                    language={language}
                    params={TAX_ACCOUNT_LOOKUP_PARAMS}
                    value={form.accountId}
                    selectedRecord={selectedAccount}
                    onChange={(id, record) => {
                      setSelectedAccount(record);
                      // Sugiere el Signo según la Naturaleza de la cuenta (2026-10-16).
                      setForm((prev) => ({ ...prev, accountId: id, ...(record?.nature ? { sign: record.nature } : {}) }));
                    }}
                    className="relative"
                    error={errors.accountId}
                    placeholder={t.selectAccount}
                    noResultsLabel={t.noResults}
                  />
                </Field>
              </div>

              {/* 2026-12-04: "Activo" solo desde la fila. */}
              <div className="md:col-span-2 flex gap-6">
                <Toggle
                  name="requiresBase"
                  checked={form.requiresBase}
                  onChange={handleChange}
                  label={t.requiresBase}
                />
              </div>

              {editingIdRef.current && rateHistory.length > 0 && (
                <div className="md:col-span-2">
                  <p className="mb-1.5 text-xs font-semibold text-slate-700">{t.rateHistory}</p>
                  <table className="w-full overflow-hidden rounded-lg border border-slate-200 text-sm">
                    <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-3 py-1.5">{t.rate}</th>
                        <th className="px-3 py-1.5">{t.validFrom}</th>
                        <th className="px-3 py-1.5">{t.validTo}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rateHistory.map((r) => (
                        <tr key={r.id}>
                          <td className="px-3 py-1.5 font-mono tabular-nums text-slate-900">{r.rate}%</td>
                          <td className="px-3 py-1.5 text-slate-700">{formatDate(r.validFrom)}</td>
                          <td className="px-3 py-1.5 text-slate-700">
                            {r.validTo ? formatDate(r.validTo) : <span className="font-semibold text-emerald-700">{t.current}</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

          </div>
        </Drawer>
      )}

      {/* C5: "Nueva tarifa desde" -- above the drawer. */}
      {newRate && (
        <Modal
          title={t.newRateTitle}
          subtitle={`${form.code} — ${form.name}`}
          onClose={() => setNewRate(null)}
          size="sm"
          layer="z-[60]"
          closeLabel={t.cancel}
          footer={(
            <>
              <Button variant="secondary" onClick={() => setNewRate(null)} disabled={newRate.saving}>{t.cancel}</Button>
              <Button variant="primary" onClick={submitNewRate} loading={newRate.saving}>{t.saveRate}</Button>
            </>
          )}
        >
          <div className="flex flex-col gap-4">
            <Field label={t.newRateRate}>
              <input type="number" step="0.0001" min="0" autoFocus value={newRate.rate}
                onChange={(e) => setNewRate((r) => ({ ...r, rate: e.target.value, error: null }))}
                className={`${inputCls(newRate.error)} font-mono`} />
            </Field>
            <Field label={t.newRateFrom}>
              <input type="date" value={newRate.validFrom}
                onChange={(e) => setNewRate((r) => ({ ...r, validFrom: e.target.value, error: null }))}
                className={inputCls(newRate.error)} />
            </Field>
            <p className="text-xs text-slate-500">{t.newRateHint}</p>
            {newRate.error && <p className="text-sm font-medium text-red-700">{newRate.error}</p>}
          </div>
        </Modal>
      )}
    </div>
  );
}

// Campos con el estilo común del sistema (ui/tokens), como en Documentos.
const inputCls = (err) => inputClass(Boolean(err));




export default TaxPage;
