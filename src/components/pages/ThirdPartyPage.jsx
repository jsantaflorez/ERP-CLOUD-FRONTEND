import { useEffect, useRef, useState } from "react"; // CHANGED (2026-11-01): useMemo no longer needed -- filtering moved server-side
import Drawer, { DrawerActions, DrawerTabs } from "../ui/Drawer";
import Field from "../ui/Field";
import { inputClass, labelClass } from "../ui/tokens";
import AppHeader from "../common/AppHeader";
import Button from "../ui/Button";
import {
  CARD, TABLE_WRAP, THEAD, THEAD_ROW, TH, TH_ACTIONS, TBODY, TR, TD, TD_ACTIONS,
  InactiveTag, RowActions, ExportMenu, ShortcutKbd, KeyboardHints,
  Toolbar, ToolbarDivider, SearchInput, FilterLabel, FilterChip, FILTER_SELECT,
} from "../ui/tableKit";
import { useFormKeyboard, ROW_KBD, rowNavKeyDown, FORM_HINTS, DISCARD_MESSAGE } from "../ui/keyboard";
import ListPager from "../ui/ListPager";
import { usePaging } from "../ui/usePaging";
import api from "../../services/api"; // Centralized Axios instance with multi-tenancy context
import { useAuth } from "../../context/AuthContext";
import { P } from "../../utils/permissions";
import { TAX_REGIME_LABELS, TAX_REGIMES_BY_PERSON } from "../../constants/taxRegimes";
import { getApiErrorMessage } from "../../constants/apiErrors";
import { downloadIssuesCsv } from "../../utils/downloadIssuesCsv";
import { DOCUMENT_TYPES, DOCUMENT_TYPE_LABELS } from "../../constants/documentTypes";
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

// Initial structure for a blank form setup based on ERP specs
// FIX: taxRegime is now filtered by personType via TAX_REGIMES_BY_PERSON
// (see the accounting tab's <select> and handleChange below). The default
// here must be one of the values valid for the default personType
// ("JURIDICA" → CORPORATE is its first/canonical option).
const initialForm = {
  documentNumber: "",
  documentType: "NIT",
  verificationDigit: "",
  personType: "JURIDICA",
  taxRegime: "CORPORATE",
  firstName: "",
  middleName: "",
  lastName: "",
  secondLastName: "",
  businessName: "",
  tradeName: "",
  email: "",
  billingEmail: "",
  mobile: "",
  phone: "",
  address: "",
  cityId: "",
  defaultCostCenterId: "",
  active: true,
  // C7 (2026-12-07): roles, RUT responsibilities and the optional billing /
  // shipping addresses (the main one is address + cityId above).
  roles: [],
  fiscalResponsibilityIds: [],
  billingAddress: "",
  billingCityId: "",
  shippingAddress: "",
  shippingCityId: "",
};

// C7: the 5 fixed roles (ThirdPartyRole in the backend), several per third party.
const ROLE_OPTIONS = ["CUSTOMER", "SUPPLIER", "EMPLOYEE", "PARTNER", "OTHER"];
const ROLE_LABELS = {
  es: { CUSTOMER: "Cliente", SUPPLIER: "Proveedor", EMPLOYEE: "Empleado", PARTNER: "Socio/Accionista", OTHER: "Otro" },
  en: { CUSTOMER: "Customer", SUPPLIER: "Supplier", EMPLOYEE: "Employee", PARTNER: "Partner/Shareholder", OTHER: "Other" },
};
// RUT "No aplica": goes alone (the backend rejects it combined).
const NOT_APPLICABLE_CODE = "R-99-PN";

// Returns the first (canonical) tax regime option valid for a given
// personType, per TAX_REGIMES_BY_PERSON. Used both to reset the field
// when personType changes, and to repair stale/invalid data on edit.
const getDefaultTaxRegimeForPersonType = (personType) => {
  const options = TAX_REGIMES_BY_PERSON[personType] || [];
  return options[0] || "";
};

// INDIVIDUAL and CORPORATE both display as "Régimen Ordinario" in
// TAX_REGIME_LABELS (they mean the same fiscal concept for different
// person types). Without the person type nearby, the table/View panel
// would show two different regimes as identical text. This appends the
// person type in parentheses ONLY for those ambiguous cases — the other
// regimes (VAT_REGISTERED, etc.) already read unambiguously on their own.
const AMBIGUOUS_REGIMES = ["INDIVIDUAL", "CORPORATE"];

const getRegimeDisplayLabel = (taxRegime, personType, language, t) => {
  const label = TAX_REGIME_LABELS[language]?.[taxRegime] || taxRegime;
  if (AMBIGUOUS_REGIMES.includes(taxRegime)) {
    const suffix = personType === "JURIDICA" ? t.juridica : t.natural;
    return `${label} (${suffix})`;
  }
  return label;
};

// FIX: mirrors ThirdPartyService.calculateDV exactly (Colombian NIT
// verification digit, Modulo 11 algorithm). The backend ALWAYS computes
// this itself from documentNumber for any purely numeric document — it
// never reads whatever the frontend sends for verificationDigit. The old
// form had this as a manually-typed input, disabled unless
// documentType === "NIT" (so it was unusable for Natural persons with a
// numeric CC, even though the backend computes a DV for those too).
// Now computed live here purely for preview — the saved value always
// comes from the backend's own calculation on save/reload.
const calculateVerificationDigit = (documentNumber) => {
  const primes = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71];
  const cleanDoc = (documentNumber || "").replace(/[^0-9]/g, "");

  if (!cleanDoc) return null;
  if (cleanDoc.length > primes.length) return null; // matches backend's 15-digit max guard

  let sum = 0;
  for (let i = 0; i < cleanDoc.length; i++) {
    const digit = Number(cleanDoc[cleanDoc.length - 1 - i]);
    sum += digit * primes[i];
  }

  const remainder = sum % 11;
  return remainder < 2 ? remainder : 11 - remainder;
};

// NEW: Maps each validated field to the tab where it lives.
// Used to (a) jump to the first tab containing an error, and
// (b) flag tabs with a red dot when they contain invalid fields.
const FIELD_TAB_MAP = {
  personType: "basic",
  documentType: "basic",
  documentNumber: "basic",
  businessName: "basic",
  firstName: "basic",
  lastName: "basic",
  cityId: "location",
  billingCityId: "location",
  shippingCityId: "location",
  taxRegime: "accounting",
};

const TAB_ORDER = ["basic", "location", "accounting"];

// NEW (2026-11-01, user request): every distinct TaxRegime value across
// both person types, for the "Regimen" quick filter -- derived from
// TAX_REGIMES_BY_PERSON instead of a separate hardcoded list, so it can
// never drift out of sync with taxRegimes.js (same "single source of
// truth" reasoning already used elsewhere in this file).
const ALL_TAX_REGIMES = Array.from(
  new Set([...TAX_REGIMES_BY_PERSON.NATURAL, ...TAX_REGIMES_BY_PERSON.JURIDICA])
);

// FilterChip y piezas de tabla: ui/tableKit.jsx (UI 2026-11-10).

function ThirdPartyPage({ language = "es", autoOpenSiewin = false, onAutoOpenSiewinHandled }) {
  // --- Component States ---
  const [rows, setRows]                         = useState([]);
  const [cities, setCities]                     = useState([]);
  const [costCenters, setCostCenters]           = useState([]);
  const [form, setForm]                         = useState(initialForm);
  // C7: RUT responsibility catalog of the country of the chosen city.
  const [fiscalCatalog, setFiscalCatalog]       = useState([]);
  const [errors, setErrors]                     = useState({});
  const [open, setOpen]                         = useState(false);
  const [activeTab, setActiveTab]               = useState("basic"); // 'basic', 'location', 'accounting'
  const [, setEditingId]                         = useState(null);
  const [searchTerm, setSearchTerm]             = useState("");
  // FIX (2026-11-01): debounced copy actually sent to the server -- see
  // loadThirdParties() below. Typing updates searchTerm instantly (so the
  // input feels responsive); this settles 300ms after the user stops
  // typing, which is what actually triggers the API call.
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");

  // --- Quick filters (2026-11-01, user request) ---
  const [personTypeFilter, setPersonTypeFilter]   = useState("ALL");
  const [documentTypeFilter, setDocumentTypeFilter] = useState("ALL");
  const [taxRegimeFilter, setTaxRegimeFilter]     = useState("ALL");
  const [loading, setLoading]                   = useState(false);
  const [isSaving, setIsSaving]                 = useState(false);
  const [exporting, setExporting]               = useState(false);

  // --- SIEWIN third-party importer modal states (2026-11-01) --- see
  // propuesta-importador-terceros-siewin-2026-10-31.md. Same state shape
  // as ChartOfAccountPage.jsx's SIEWIN PUC importer modal.
  const [showSiewinModal, setShowSiewinModal]   = useState(false);
  const [siewinFileName, setSiewinFileName]     = useState("");
  const [siewinRows, setSiewinRows]             = useState(null);
  const [siewinImporting, setSiewinImporting]   = useState(false);
  const [siewinIssues, setSiewinIssues]         = useState(null);
  const [siewinParseError, setSiewinParseError] = useState("");
  const [siewinDragOver, setSiewinDragOver]     = useState(false);
  const [siewinSuccessResult, setSiewinSuccessResult] = useState(null);
  const siewinFileInputRef = useRef(null);

  const [toast, setToast]                       = useState(null);

  // --- Read-only "View" panel states (separate from the edit form) ---
  const [viewItem, setViewItem]                 = useState(null); // the row being viewed, or null when closed
  const [viewTab, setViewTab]                   = useState("basic");

  // --- Spring Data Pagination States ---
  // 2026-11-17: sin paginación (mismo criterio que Plan de Cuentas) -- se
  // cargan todos los terceros que coinciden con la búsqueda/filtros y la
  // tabla hace scroll con encabezado fijo. loadSeqRef descarta respuestas
  // viejas si el usuario sigue escribiendo mientras llega una carga larga.
  const loadSeqRef = useRef(0);
  // 2026-11-17: filas por página elegidas por el usuario (25/50/100/200/
  // Todas), recordadas en este navegador. Ver ui/usePaging.js.
  const paging = usePaging(rows, {
    storageKey: "erp_tp_page_size",
    resetKey: [personTypeFilter, documentTypeFilter, taxRegimeFilter, debouncedSearchTerm].join("|"),
  });

  // Mutable reference tracking current execution ID to bypass stale state closures
  const editingIdRef = useRef(null);

  // Resolve active multi-tenant identifier from AuthContext (reactive —
  // updates automatically if switchCompany() runs), instead of reading
  // localStorage directly, which wouldn't trigger a re-render.
  const { session, can } = useAuth();
  const activeTenantId = session.companyName || session.companyId;
  // NEW (2026-11-01, user request): exported report header uses the
  // company's LEGAL name -- same fix/reasoning as every other report in
  // the app (see ChartOfAccountPage). Fetched alongside cities/cost
  // centers in loadCatalogs() below.
  const [companyLegalName, setCompanyLegalName] = useState(null);

  // --- UI Translation Dictionary ---
  const t = {
    es: {
      title: "Terceros",
      subtitle: "Administración de Clientes, Proveedores y Empleados",
      new: "Nuevo Tercero",
      edit: "Editar",
      save: "Guardar",
      update: "Actualizar",
      cancel: "Cancelar",
      search: "Buscar por identificación, nombre, razón social...",
      identity: "Identificación",
      name: "Nombre / Razón Social",
      type: "Tipo Persona",
      regime: "Régimen Fiscal",
      email: "Correo",
      billingEmail: "Correo Facturación Electrónica",
      mobile: "Celular",
      phone: "Teléfono",
      address: "Dirección",
      city: "Ciudad / Municipio",
      costCenter: "Centro de Costo por Defecto",
      roles: "Roles",
      fiscalResponsibilities: "Responsabilidades fiscales (RUT casilla 53)",
      notApplicableHint: "«R-99-PN No aplica» no se combina con otras.",
      billingSection: "Dirección de facturación (opcional)",
      shippingSection: "Dirección de entrega (opcional)",
      billingCity: "Ciudad de facturación",
      shippingCity: "Ciudad de entrega",
      otherAddress: "Dirección",
      active: "Activo",
      inactive: "Inactivo",
      actions: "Acciones",
      required: "Campo obligatorio",
      deactivate: "Desactivar",
      exportLabel: "Exportar",
      activate: "Activar",
      noResults: "Sin registros",
      loading: "Cargando registros...",
      selectOption: "Seleccione...",
      tabBasic: "1. Datos Básicos",
      tabLocation: "2. Ubicación y Contacto",
      tabAccounting: "3. Clasificación Fiscal/Contable",
      docType: "Tipo Doc.",
      docNum: "Nro. Documento",
      dv: "DV",
      natural: "Natural",
      juridica: "Jurídica",
      businessName: "Razón Social (Casilla 35 RUT)",
      tradeName: "Nombre Comercial (Casilla 36 RUT)",
      firstName: "Primer Nombre",
      middleName: "Otros Nombres",
      lastName: "Primer Apellido",
      secondLastName: "Segundo Apellido",
      confirmDeactivate: "¿Desactivar este tercero? Sus movimientos y reportes se conservan, pero no podrá usarse en comprobantes nuevos.",
      confirmActivate: "¿Activar este tercero?",
      successCreate: "¡Tercero creado exitosamente!",
      successUpdate: "¡Tercero actualizado correctamente!",
      successDeactivate: "Tercero desactivado.",
      successActivate: "Tercero activado.",
      errorConn: "Error de comunicación con el servidor.",
      fixErrors: "Revisa los campos marcados en rojo.",
      view: "Ver",
      viewTitle: "Detalle de Tercero",
      notProvided: "No registrado",
      regimeHint: "Mostrando regímenes aplicables para:",
      yes: "Sí",
      no: "No",
      recordSingular: "tercero",
      recordPlural: "terceros",
      newShortcutHint: "(tecla Insert)",
      // SIEWIN third-party importer (2026-11-01)
      siewinOpenLink: "Importar desde SIEWIN",
      siewinModalTitle: "Importar Terceros desde SIEWIN",
      siewinModalBody: "Selecciona el archivo exportado de SIEWIN (.xlsx/.xls/.csv) con el catálogo de terceros (t_terceros). Se valida todo el archivo antes de crear cualquier tercero.",
      siewinFileReadyPrefix: "Archivo:",
      siewinRowsSuffix: "filas detectadas",
      siewinParseEmpty: "El archivo no contiene filas.",
      siewinParseError: "No se pudo leer el archivo. Verifica que sea un .xlsx, .xls o .csv válido.",
      siewinIssuesTitle: "El archivo tiene problemas que impiden la importación:",
      siewinIssueMissingDocNumber: "Fila sin número de documento",
      siewinIssueDuplicateBatch: "Documento duplicado dentro del archivo",
      siewinIssueDuplicateCompany: "El documento ya existe en esta compañía",
      siewinIssueUnmappedDocType: "Tipo de documento no reconocido",
      siewinIssueAmbiguousPerson: "No se pudo determinar si es Natural o Jurídica",
      siewinIssueMunicipalityNotFound: "Código de municipio no existe en el catálogo cargado",
      siewinIssueMore: "más",
      siewinDownloadErrors: "Descargar errores (CSV)",
      siewinCsvHeaders: ["Tipo de problema", "Fila", "Detalle"],
      siewinCsvFileBase: "errores-migracion-terceros",
      siewinImportButton: "Migrar Terceros",
      siewinSuccess: "¡Terceros importados exitosamente! Total creados:",
      siewinPhoneListTitle: "Terceros con teléfono no válido en el origen (se dejó vacío):",
      siewinDropHint: "Arrastra el archivo aquí o haz clic para elegirlo",
      siewinChooseFileButton: "Elegir archivo",
      siewinChangeFileButton: "Cambiar archivo",
      siewinCloseButton: "Cerrar",
      // Quick filters (2026-11-01)
      filterAllOption: "Todos",
      filterClear: "Limpiar filtros",
      // Export (2026-11-01)
      exportExcel: "Exportar Excel",
      exportPdf: "Exportar PDF",
      generatedAt: "Generado"
    },
    en: {
      title: "Third Parties",
      subtitle: "Management of Customers, Vendors, and Employees",
      new: "New Third Party",
      edit: "Edit",
      save: "Save",
      update: "Update",
      cancel: "Cancel",
      search: "Search by ID, name, corporate title...",
      identity: "Identification",
      name: "Name / Business Name",
      type: "Person Type",
      regime: "Tax Regime",
      email: "Email",
      billingEmail: "E-Invoicing Email",
      mobile: "Mobile",
      phone: "Phone",
      address: "Address",
      city: "City",
      costCenter: "Default Cost Center",
      roles: "Roles",
      fiscalResponsibilities: "Fiscal responsibilities (RUT box 53)",
      notApplicableHint: "“R-99-PN Not applicable” cannot be combined.",
      billingSection: "Billing address (optional)",
      shippingSection: "Shipping address (optional)",
      billingCity: "Billing city",
      shippingCity: "Shipping city",
      otherAddress: "Address",
      active: "Active",
      inactive: "Inactive",
      actions: "Actions",
      required: "Required field",
      deactivate: "Deactivate",
      exportLabel: "Export",
      activate: "Activate",
      noResults: "No records found",
      loading: "Loading records...",
      selectOption: "Select...",
      tabBasic: "1. Basic Info",
      tabLocation: "2. Location & Contacts",
      tabAccounting: "3. Tax & Accounting",
      docType: "Doc. Type",
      docNum: "Document Number",
      dv: "DV",
      natural: "Natural Person",
      juridica: "Legal Entity",
      businessName: "Corporate Legal Name",
      tradeName: "Trade / Commercial Name",
      firstName: "First Name",
      middleName: "Middle Name",
      lastName: "First Last Name",
      secondLastName: "Second Last Name",
      confirmDeactivate: "Deactivate this third party? Its movements and reports are kept, but it can't be used in new vouchers.",
      confirmActivate: "Activate this third party?",
      successCreate: "Third Party created successfully!",
      successUpdate: "Third Party updated successfully!",
      successDeactivate: "Third Party deactivated.",
      successActivate: "Third Party activated.",
      errorConn: "Server connection error.",
      fixErrors: "Please review the fields highlighted in red.",
      view: "View",
      viewTitle: "Third Party Detail",
      notProvided: "Not provided",
      regimeHint: "Showing regimes applicable to:",
      yes: "Yes",
      no: "No",
      recordSingular: "third party",
      recordPlural: "third parties",
      newShortcutHint: "(Insert key)",
      // SIEWIN third-party importer (2026-11-01)
      siewinOpenLink: "Import from SIEWIN",
      siewinModalTitle: "Import Third Parties from SIEWIN",
      siewinModalBody: "Select the SIEWIN export (.xlsx/.xls/.csv) with the third-party catalog (t_terceros). The whole file is validated before any third party is created.",
      siewinFileReadyPrefix: "File:",
      siewinRowsSuffix: "rows detected",
      siewinParseEmpty: "The file has no rows.",
      siewinParseError: "Could not read the file. Check that it's a valid .xlsx, .xls or .csv.",
      siewinIssuesTitle: "The file has problems that prevent importing:",
      siewinIssueMissingDocNumber: "Row with no document number",
      siewinIssueDuplicateBatch: "Duplicate document within the file",
      siewinIssueDuplicateCompany: "Document already exists in this company",
      siewinIssueUnmappedDocType: "Unrecognized document type",
      siewinIssueAmbiguousPerson: "Couldn't determine Natural or Legal Entity",
      siewinIssueMunicipalityNotFound: "Municipality code not in the loaded catalog",
      siewinIssueMore: "more",
      siewinDownloadErrors: "Download errors (CSV)",
      siewinCsvHeaders: ["Problem type", "Row", "Detail"],
      siewinCsvFileBase: "third-party-migration-errors",
      siewinImportButton: "Migrate Third Parties",
      siewinSuccess: "Third parties imported successfully! Total created:",
      siewinPhoneListTitle: "Third parties with an invalid source phone (left empty):",
      siewinDropHint: "Drag the file here or click to choose it",
      siewinChooseFileButton: "Choose file",
      siewinChangeFileButton: "Change file",
      siewinCloseButton: "Close",
      // Quick filters (2026-11-01)
      filterAllOption: "All",
      filterClear: "Clear filters",
      // Export (2026-11-01)
      exportExcel: "Export Excel",
      exportPdf: "Export PDF",
      generatedAt: "Generated"
    }
  }[language];

  // NEW: maps each validated field to its human-readable label in the
  // active language, so the error toast can list exactly which fields
  // are missing instead of a generic "check the red fields" message.
  const FIELD_LABEL_MAP = {
    documentNumber: t.docNum,
    documentType: t.docType,
    personType: t.type,
    taxRegime: t.regime,
    cityId: t.city,
    billingCityId: t.billingCity,
    shippingCityId: t.shippingCity,
    businessName: t.businessName,
    firstName: t.firstName,
    lastName: t.lastName,
  };

  // --- Feedback Utilities ---
  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  // --- API Communications ---
  // FIX (2026-11-01): search and the 3 quick filters are now sent to the
  // backend (/v1/third-parties?search=&personType=&documentType=&taxRegime=)
  // instead of being re-filtered client-side over whatever 10 rows
  // happened to be on the loaded page. That client-side approach was the
  // original bug report: filtering by NIT showed nothing whenever the
  // current page's 10 rows all happened to be CC -- matches on OTHER
  // pages were invisible. The backend already had a working
  // findBySearchTerm() for `search`; this just wires it up and extends
  // it with the 3 new filter columns (see ThirdPartyRepository.findByFilters()).
  // 2026-11-17: ya no pide una sola página de 10 -- recorre todas las
  // páginas (200 por petición) con la misma búsqueda/filtros, igual que
  // loadAccounts() en ChartOfAccountPage. Reutiliza
  // fetchAllFilteredThirdParties() (la misma que usan los exports).
  const loadThirdParties = async () => {
    const seq = ++loadSeqRef.current;
    setLoading(true);
    try {
      const all = await fetchAllFilteredThirdParties();
      if (seq === loadSeqRef.current) setRows(all);
    } catch (error) {
      if (seq === loadSeqRef.current) showToast(getApiErrorMessage(error, language, t.errorConn), "error");
    } finally {
      if (seq === loadSeqRef.current) setLoading(false);
    }
  };

const loadCatalogs = async () => {
    // Fetch Cities catalog independently to prevent cascading failures
    try {
      const resCities = await api.get("/v1/cities");
      if (resCities.data?.success) {
        setCities(Array.isArray(resCities.data.data) ? resCities.data.data : []);
      } else if (Array.isArray(resCities.data)) {
        setCities(resCities.data);
      }
    } catch (error) {
      console.error("Error loading cities:", error.response?.data || error.message);
      // Fallback to dictionary error message without breaking the tab switching state
      showToast(t.errorConn, "error");
    }

    // Fetch Cost Centers catalog independently
    try {
      const resCostCenters = await api.get("/v1/cost-centers");
      if (resCostCenters.data?.success) {
        const ccData = resCostCenters.data.data;
        setCostCenters(Array.isArray(ccData) ? ccData : (Array.isArray(ccData?.content) ? ccData.content : []));
      } else if (resCostCenters.data?.content) {
        setCostCenters(resCostCenters.data.content);
      } else if (Array.isArray(resCostCenters.data)) {
        setCostCenters(resCostCenters.data);
      }
    } catch (error) {
      console.error("Error loading cost centers:", error.response?.data || error.message);
    }

    // Fetch the company's legal name independently -- non-critical for
    // the page itself, only used by the export header (see
    // companyLegalName above), so a failure here never blocks anything
    // else on this page.
    try {
      const resCompany = await api.get("/v1/companies/me");
      if (resCompany.data?.success) {
        setCompanyLegalName(resCompany.data.data?.legalName || null);
      }
    } catch (error) {
      console.error("Error loading company:", error.response?.data || error.message);
    }
  };

  // Settle searchTerm into debouncedSearchTerm 300ms after typing stops
  // -- this is what actually triggers a server request (see the reload
  // effect below), so typing doesn't fire one request per keystroke.
  useEffect(() => {
    const handle = setTimeout(() => setDebouncedSearchTerm(searchTerm.trim()), 300);
    return () => clearTimeout(handle);
  }, [searchTerm]);

  // Reload records whenever a quick filter or the debounced
  // search term changes -- all of it is now resolved server-side (see
  // loadThirdParties's own comment for why).
  useEffect(() => {
    loadThirdParties();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personTypeFilter, documentTypeFilter, taxRegimeFilter, debouncedSearchTerm]);

  useEffect(() => {
    loadCatalogs();
  }, []);

  // --- Filter Evaluation ---
  // Only drives the "Limpiar filtros" link's visibility now -- the
  // actual filtering is server-side (see loadThirdParties). `rows` is
  // rendered directly, no client-side re-filtering on top of it.
  const hasActiveQuickFilter =
    personTypeFilter !== "ALL" || documentTypeFilter !== "ALL" || taxRegimeFilter !== "ALL";

  // --- Form Lifecycle Controls ---
  const resetForm = () => {
    setForm(initialForm);
    setErrors({});
    setEditingId(null);
    editingIdRef.current = null;
    setActiveTab("basic");
  };

  const openCreatePanel = () => {
    resetForm();
    setOpen(true);
  };

  // NEW (2026-09-15): keyboard shortcut for "Nuevo Tercero" -- same
  // reasoning as Plan de Cuentas / Asientos Contables: long lists
  // shouldn't require scrolling back to the top every time. Guarded on
  // !open so it never interrupts an in-progress create/edit.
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
    const personType = item.personType || "JURIDICA";

    // Defensive repair: if this record's stored taxRegime isn't a valid
    // option for its personType (e.g. legacy data, or a value that
    // predates the personType-based filtering), fall back to a sensible
    // default instead of loading an invalid combination into the form.
    const validRegimes = TAX_REGIMES_BY_PERSON[personType] || [];
    const resolvedTaxRegime = validRegimes.includes(item.taxRegime)
      ? item.taxRegime
      : getDefaultTaxRegimeForPersonType(personType);

    setForm({
      documentNumber:       item.documentNumber || "",
      documentType:         item.documentType || "NIT",
      verificationDigit:    item.verificationDigit != null ? String(item.verificationDigit) : "",
      personType,
      taxRegime:            resolvedTaxRegime,
      firstName:            item.firstName || "",
      middleName:           item.middleName || "",
      lastName:             item.lastName || "",
      secondLastName:       item.secondLastName || "",
      businessName:         item.businessName || "",
      tradeName:            item.tradeName || "",
      email:                item.email || "",
      billingEmail:         item.billingEmail || "",
      mobile:               item.mobile || "",
      phone:                item.phone || "",
      address:              item.address || "",
      cityId:               item.cityId != null ? String(item.cityId) : "",
      defaultCostCenterId:  item.defaultCostCenterId != null ? String(item.defaultCostCenterId) : "",
      active:               item.active ?? true,
      roles:                item.roles || [],
      fiscalResponsibilityIds: [],
      billingAddress: "",
      billingCityId: "",
      shippingAddress: "",
      shippingCityId: "",
    });
    setErrors({});
    setEditingId(item.id);
    editingIdRef.current = item.id;
    setActiveTab("basic");
    setOpen(true);
    // C7: the list only brings the roles; responsibilities and addresses
    // come with the full record.
    api.get(`/v1/third-parties/${item.id}`)
      .then((res) => {
        const d = res.data?.data;
        if (!d || editingIdRef.current !== item.id) return;
        setForm((prev) => ({ ...prev, ...childrenToForm(d) }));
      })
      .catch(() => {});
  };

  const closePanel = () => {
    setOpen(false);
    resetForm();
  };

  // --- Read-only "View" panel controls ---
  const openViewPanel = (item) => {
    setViewItem(item);
    setViewTab("basic");
    api.get(`/v1/third-parties/${item.id}`)
      .then((res) => {
        const d = res.data?.data;
        if (d) setViewItem((prev) => (prev && prev.id === d.id ? d : prev));
      })
      .catch(() => {});
  };

  // C7: roles / responsibilities toggles.
  const toggleRole = (role) =>
    setForm((prev) => ({
      ...prev,
      roles: prev.roles.includes(role) ? prev.roles.filter((r) => r !== role) : [...prev.roles, role],
    }));

  const toggleResponsibility = (item) =>
    setForm((prev) => {
      const selected = prev.fiscalResponsibilityIds.includes(item.id);
      if (selected) {
        return { ...prev, fiscalResponsibilityIds: prev.fiscalResponsibilityIds.filter((id) => id !== item.id) };
      }
      if (item.code === NOT_APPLICABLE_CODE) {
        return { ...prev, fiscalResponsibilityIds: [item.id] };
      }
      const notApplicableIds = fiscalCatalog.filter((f) => f.code === NOT_APPLICABLE_CODE).map((f) => f.id);
      return {
        ...prev,
        fiscalResponsibilityIds: [...prev.fiscalResponsibilityIds.filter((id) => !notApplicableIds.includes(id)), item.id],
      };
    });

  // C7: catalog for the country of the chosen city; drops selections that
  // do not belong to it (e.g. the city moved to another country).
  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    api.get("/v1/third-parties/fiscal-responsibilities", { params: form.cityId ? { cityId: form.cityId } : {} })
      .then((res) => {
        if (cancelled) return;
        const list = res.data?.data || [];
        setFiscalCatalog(list);
        setForm((prev) => ({
          ...prev,
          fiscalResponsibilityIds: prev.fiscalResponsibilityIds.filter((id) => list.some((f) => f.id === id)),
        }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, form.cityId]);

  const closeViewPanel = () => {
    setViewItem(null);
    setViewTab("basic");
  };

  const getCityName = (cityId) => {
    if (cityId == null || cityId === "") return null;
    const match = cities.find((c) => String(c.id) === String(cityId));
    return match ? match.name : null;
  };

  const getCostCenterLabel = (ccId) => {
    if (ccId == null || ccId === "") return null;
    const match = costCenters.find((cc) => String(cc.id) === String(ccId));
    return match ? `${match.code} - ${match.name}` : null;
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    let val = type === "checkbox" ? checked : value;

    if (name === "documentNumber") val = value.replace(/\s/g, "").slice(0, 20);
    // FIX: verificationDigit is no longer a manually-typed field (see the
    // <input readOnly> below) — it's derived automatically from
    // documentNumber, same as the backend always does. The old
    // `if (name === "verificationDigit")` clamp branch is gone since
    // nothing dispatches onChange for that field anymore.

    setForm((prev) => {
      const next = { ...prev, [name]: val };

      // FIX: auto-calculate the verification digit live as the user
      // types the document number, mirroring calculateVerificationDigit
      // (same Modulo-11 algorithm as the backend). Applies to ANY
      // purely-numeric document (CC, NIT, etc.) — not just NIT — since
      // that's what the backend actually does. Non-numeric documents
      // (e.g. Passport) show no DV, same as the backend's behavior.
      if (name === "documentNumber") {
        const dv = calculateVerificationDigit(val);
        next.verificationDigit = dv != null ? String(dv) : "";
      }

      // FIX: taxRegime options are now filtered by personType (see the
      // accounting tab's <select> below). If personType changes, the
      // previously selected taxRegime may no longer be a valid option for
      // the new type (e.g. CORPORATE while switching to NATURAL) — reset
      // it to a sensible default instead of silently submitting a value
      // that isn't valid for this person type. This is the same class of
      // bug as the earlier stale "COMMON" default.
      if (name === "personType") {
        const validRegimes = TAX_REGIMES_BY_PERSON[val] || [];
        if (!validRegimes.includes(prev.taxRegime)) {
          next.taxRegime = getDefaultTaxRegimeForPersonType(val);
        }
      }

      return next;
    });
  };

  // --- Client Side Validations ---
  // NOTE: returns the error map directly (instead of relying on the errors
  // state, which would still be stale at the point handleSave needs it).
  const validate = () => {
    const errs = {};
    if (!form.documentNumber?.trim()) errs.documentNumber = t.required;
    if (!form.documentType?.trim()) errs.documentType = t.required;
    if (!form.personType?.trim()) errs.personType = t.required;
    if (!form.taxRegime?.trim()) errs.taxRegime = t.required;
    if (!form.cityId) errs.cityId = t.required;
    if (form.billingAddress?.trim() && !form.billingCityId) errs.billingCityId = t.required;
    if (form.shippingAddress?.trim() && !form.shippingCityId) errs.shippingCityId = t.required;

    if (form.personType === "JURIDICA") {
      if (!form.businessName?.trim()) errs.businessName = t.required;
    } else {
      if (!form.firstName?.trim()) errs.firstName = t.required;
      if (!form.lastName?.trim()) errs.lastName = t.required;
    }

    setErrors(errs);
    return errs;
  };

  // Helper: does a given tab contain any of the current errors?
  // Pestañas del panel (crear/editar y Ver).
  const tabs = [
    { id: "basic", label: t.tabBasic },
    { id: "location", label: t.tabLocation },
    { id: "accounting", label: t.tabAccounting },
  ];

  const tabHasError = (tabId) =>
    Object.keys(errors).some((field) => FIELD_TAB_MAP[field] === tabId);

  // --- Data Persist Processing ---
  const handleSave = async (e) => {
    e.preventDefault();
    const errs = validate();

    if (Object.keys(errs).length > 0) {
      // FIX: jump to the first tab (in display order) that actually has an
      // invalid field, instead of silently staying on whichever tab the
      // user happened to be on. This is what made errors "invisible" when
      // the failing field lived in "Ubicación" or "Clasificación Fiscal"
      // while the user was on "Datos Básicos".
      const firstErrorTab = TAB_ORDER.find((tabId) =>
        Object.keys(errs).some((field) => FIELD_TAB_MAP[field] === tabId)
      );
      if (firstErrorTab) setActiveTab(firstErrorTab);

      // FIX: the toast used to just say "check the fields highlighted in
      // red" without naming them — easy to miss on a long form with
      // several tabs, especially when the actual cause is something
      // non-obvious (e.g. the city list failed to load, so cityId can
      // never be satisfied). Now lists the specific field names.
      const missingFieldLabels = Object.keys(errs)
        .map((field) => FIELD_LABEL_MAP[field])
        .filter(Boolean);
      const detail = missingFieldLabels.length > 0 ? `: ${missingFieldLabels.join(", ")}` : "";
      showToast(`${t.fixErrors}${detail}`, "error");
      return;
    }

// We activate the loading state right before the request
    setIsSaving(true);

    const { billingAddress, billingCityId, shippingAddress, shippingCityId, ...formFields } = form;
    const payload = {
      ...formFields,
      // C7: roles, responsibilities and the optional addresses (an address
      // without a city is not sent, i.e. it is removed).
      roles:                   form.roles,
      fiscalResponsibilityIds: form.fiscalResponsibilityIds,
      addresses: [
        { type: "BILLING", address: billingAddress?.trim() || null, cityId: billingCityId ? Number(billingCityId) : null },
        { type: "SHIPPING", address: shippingAddress?.trim() || null, cityId: shippingCityId ? Number(shippingCityId) : null },
      ].filter((a) => a.cityId != null),
      documentNumber:      form.documentNumber.trim(),
      verificationDigit:   form.verificationDigit !== "" ? Number(form.verificationDigit) : null,
      tradeName:           form.tradeName?.trim() || null,
      businessName:        form.personType === "JURIDICA" ? form.businessName.trim() : null,
      firstName:           form.personType === "NATURAL" ? form.firstName.trim() : null,
      middleName:          form.personType === "NATURAL" ? form.middleName.trim() : null,
      lastName:            form.personType === "NATURAL" ? form.lastName.trim() : null,
      secondLastName:      form.personType === "NATURAL" ? form.secondLastName.trim() : null,
      cityId:              Number(form.cityId),
      defaultCostCenterId: form.defaultCostCenterId !== "" ? Number(form.defaultCostCenterId) : null,
    };

    const currentId = editingIdRef.current;
    try {
      let response;
      if (currentId) {
        response = await api.put(`/v1/third-parties/${currentId}`, payload);
      } else {
        response = await api.post("/v1/third-parties", payload);
      }

      if (response.data && response.data.success) {
        showToast(currentId ? t.successUpdate : t.successCreate);
        closePanel();
        loadThirdParties();
      } else {
        showToast(response.data?.message || t.errorConn, "error");
      }
    } catch (error) {
      showToast(getApiErrorMessage(error, language, t.errorConn), "error");
    }finally {
       setIsSaving(false);
    }
  };

  // --- Soft Deletions / State Switches ---
  const handleDeactivate = async (id) => {
    if (!window.confirm(t.confirmDeactivate)) return;
    try {
      const response = await api.patch(`/v1/third-parties/${id}/deactivate`);
      if (response.status === 200 || response.data?.success) {
        showToast(t.successDeactivate);
        loadThirdParties();
      }
    } catch (error) {
      showToast(getApiErrorMessage(error, language, t.errorConn), "error");
    }
    // NOTE: removed a stray `finally { setIsSaving(false) }` that used to be
    // here — this handler never calls setIsSaving(true), so that reset was
    // dead code left over from copy-pasting handleSave's pattern. If you
    // want a loading indicator on Activar/Desactivar too, it should track
    // the specific row being toggled (e.g. a `togglingId` state), not the
    // same `isSaving` flag used by the create/edit form — otherwise toggling
    // one row would visually disable the Save button in an unrelated panel.
  };

  const handleActivate = async (id) => {
    if (!window.confirm(t.confirmActivate)) return;
    try {
      const response = await api.patch(`/v1/third-parties/${id}/activate`);
      if (response.status === 200 || response.data?.success) {
        showToast(t.successActivate);
        loadThirdParties();
      }
    } catch (error) {
      showToast(getApiErrorMessage(error, language, t.errorConn), "error");
    }
  };

  // --- SIEWIN third-party importer (2026-11-01) ---
  // Same frontend-parses-to-JSON pattern already approved for the PUC
  // importer: no business logic here, only cell extraction from the
  // uploaded file into the exact shape SiewinThirdPartyRowDTO expects.
  const openSiewinModal = () => {
    setSiewinIssues(null);
    setSiewinSuccessResult(null);
    setSiewinParseError("");
    setSiewinRows(null);
    setSiewinFileName("");
    setShowSiewinModal(true);
  };

  // NEW (2026-11-12): llegada desde "Migración desde SIEWIN" (paso 2) --
  // abre el modal de importación SIEWIN una sola vez y avisa al Dashboard
  // para que una visita posterior a Terceros no lo reabra.
  useEffect(() => {
    if (!autoOpenSiewin) return;
    openSiewinModal();
    if (onAutoOpenSiewinHandled) onAutoOpenSiewinHandled();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenSiewin]);

  const closeSiewinModal = () => {
    if (siewinImporting) return;
    setShowSiewinModal(false);
  };

  const processSiewinFile = async (file) => {
    if (!file) return;
    setSiewinParseError("");
    setSiewinIssues(null);
    setSiewinFileName(file.name);
    try {
      const isCsv = /\.csv$/i.test(file.name);
      let workbook;
      if (isCsv) {
        const text = await file.text();
        workbook = XLSX.read(text, { type: "string" });
      } else {
        const buffer = await file.arrayBuffer();
        workbook = XLSX.read(buffer, { type: "array" });
      }
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const raw = XLSX.utils.sheet_to_json(sheet, { defval: null });

      // Trims to null (not "") so the backend's hasText()-style checks
      // treat a blank cell the same as a genuinely missing one.
      const s = (v) => {
        if (v === null || v === undefined) return null;
        const str = String(v).trim();
        return str === "" ? null : str;
      };
      const toIntOrNull = (v) => {
        if (v === null || v === undefined || v === "") return null;
        const n = parseInt(v, 10);
        return Number.isNaN(n) ? null : n;
      };

      // Column names copied verbatim from the real
      // CATALOGO_TERCEROS...xls header -- see
      // SiewinThirdPartyRowDTO's javadoc for which source columns are
      // deliberately NOT read here (D.V., the person-type flag, COD.PAIS).
      const parsedRows = raw.map((r) => ({
        documentNumber: s(r["ID."]),
        documentTypeCode: toIntOrNull(r["0=CC,1=NIT,2=C.EXTR,3=T.I."]),
        primerApellido: s(r["PRIMER APELLIDO"]),
        segundoApellido: s(r["SEGUNDO APELLIDO"]),
        primerNombre: s(r["PRIMER NOMBRE"]),
        segundoNombre: s(r["SEGUNDO NOMBRE"]),
        razonSocial: s(r["RAZON SOCIAL"]),
        direccion: s(r["DIRECCION"]),
        codMunicipio: toIntOrNull(r["COD.MUNICIPIO"]),
        telefono: s(r["TELEFONO"]),
      }));

      if (parsedRows.length === 0) {
        setSiewinParseError(t.siewinParseEmpty);
        setSiewinRows(null);
        return;
      }
      setSiewinRows(parsedRows);
    } catch {
      setSiewinParseError(t.siewinParseError);
      setSiewinRows(null);
    }
  };

  const handleSiewinFileChange = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (file) processSiewinFile(file);
  };

  const handleSiewinDrop = (e) => {
    e.preventDefault();
    setSiewinDragOver(false);
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) processSiewinFile(file);
  };

  const handleImportSiewin = async () => {
    if (!siewinRows || siewinRows.length === 0) return;
    setSiewinImporting(true);
    setSiewinIssues(null);
    try {
      const response = await api.post("/v1/third-parties/import-siewin", { rows: siewinRows });
      if (response.data && response.data.success) {
        const result = response.data.data || {};
        setSiewinSuccessResult(result);
        setSiewinRows(null);
        showToast(`${t.siewinSuccess} ${result.thirdPartiesCreated ?? ""}`.trim());
        loadThirdParties();
      } else {
        showToast(response.data?.message || t.errorConn, "error");
      }
    } catch (error) {
      const details = error?.response?.data?.data;
      if (error?.response?.data?.message === "SIEWIN_THIRD_PARTY_INTEGRITY_GAP" && details) {
        setSiewinIssues(details);
      } else {
        showToast(getApiErrorMessage(error, language, t.errorConn), "error");
      }
    } finally {
      setSiewinImporting(false);
    }
  };

  // --- Export (2026-11-01, user request) ---
  // Exports whatever the active search/filters currently match, not the
  // whole Terceros table -- confirmed explicitly with the user, unlike
  // Plan de Cuentas (a small, bounded catalog where the opposite made
  // sense). Re-fetches from the backend with the SAME filter params
  // loadThirdParties() already sends, paging through everything that
  // matches. Since 2026-11-17 loadThirdParties() itself uses this too.
  const fetchAllFilteredThirdParties = async () => {
    let page = 0;
    let all = [];
    let isLastPage = false;

    while (!isLastPage) {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("size", "200");
      if (debouncedSearchTerm) params.set("search", debouncedSearchTerm);
      if (personTypeFilter !== "ALL") params.set("personType", personTypeFilter);
      if (documentTypeFilter !== "ALL") params.set("documentType", documentTypeFilter);
      if (taxRegimeFilter !== "ALL") params.set("taxRegime", taxRegimeFilter);

      const response = await api.get(`/v1/third-parties?${params.toString()}`);
      const payload = response.data;
      const pageContent = Array.isArray(payload?.content)
        ? payload.content
        : Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(payload)
        ? payload
        : [];
      all = all.concat(pageContent);

      // A plain array (not a Page wrapper) has no "last" flag -- treat
      // it as complete after one pass rather than looping forever.
      isLastPage = Array.isArray(payload) || payload?.last !== false;
      page += 1;
    }

    return all;
  };

  const exportIdentity = (item) =>
    `${item.documentType || ""} ${item.documentNumber || ""}${item.verificationDigit != null ? `-${item.verificationDigit}` : ""}`.trim();

  const exportName = (item) =>
    item.legalDisplayName || item.businessName || `${item.firstName || ""} ${item.lastName || ""}`.trim();

  const exportColumns = (item) => [
    exportIdentity(item),
    exportName(item),
    item.personType === "JURIDICA" ? t.juridica : t.natural,
    getRegimeDisplayLabel(item.taxRegime, item.personType, language, t),
    item.email || "",
    item.mobile || "",
    item.phone || "",
    item.address || "",
    item.cityName || "",
    item.active ? t.active : t.inactive,
  ];

  const exportHeaderInfo = () => ({
    companyName: companyLegalName || activeTenantId,
    reportTitle: t.title,
    generatedAtLabel: t.generatedAt,
    generatedAt: nowLocalIso(),
  });

  const exportFileStem = () => `${t.title.replace(/\s+/g, "_")}_${todayLocalIso()}`;

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const data = await fetchAllFilteredThirdParties();
      if (!data.length) {
        showToast(t.noResults, "error");
        return;
      }

      const sheetRows = [
        ...buildExcelHeaderRows(exportHeaderInfo()),
        [t.identity, t.name, t.type, t.regime, t.email, t.mobile, t.phone, t.address, t.city, t.active],
        ...data.map(exportColumns),
      ];

      const sheet = XLSX.utils.aoa_to_sheet(sheetRows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, sheet, t.title.slice(0, 31));
      XLSX.writeFile(workbook, `${exportFileStem()}.xlsx`);
    } catch (error) {
      showToast(getApiErrorMessage(error, language, t.errorConn), "error");
    } finally {
      setExporting(false);
    }
  };

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      const data = await fetchAllFilteredThirdParties();
      if (!data.length) {
        showToast(t.noResults, "error");
        return;
      }

      const doc = new jsPDF({ orientation: "landscape" });
      const headerInfo = exportHeaderInfo();
      const cursorY = addPdfReportHeader(doc, headerInfo);
      const pageBeforeTable = doc.internal.getCurrentPageInfo().pageNumber;

      autoTable(doc, {
        startY: cursorY,
        head: [[t.identity, t.name, t.type, t.regime, t.email, t.mobile, t.phone, t.address, t.city, t.active]],
        body: data.map(exportColumns),
        styles: { fontSize: 7, cellPadding: 1.5 },
        headStyles: { fillColor: [30, 41, 59] },
        columnStyles: {
          0: { cellWidth: 28 },
          1: { cellWidth: 45 },
        },
        margin: { top: 20, bottom: 15 },
        didDrawPage: (pageData) => {
          if (pageData.pageNumber > pageBeforeTable) {
            addPdfRunningHeader(doc, headerInfo);
          }
        },
      });

      doc.save(`${exportFileStem()}.pdf`);
    } catch (error) {
      showToast(getApiErrorMessage(error, language, t.errorConn), "error");
    } finally {
      setExporting(false);
    }
  };

  // UI 2026-11-10: panel 100% teclado (Enter = siguiente campo, Ctrl+Enter
  // guarda, Esc cierra con aviso si hay cambios). Ver ui/keyboard.js.
  const panelRef = useRef(null);
  // Panel "Ver" (solo lectura): Esc cierra, Tab queda dentro.
  const viewPanelRef = useRef(null);
  useFormKeyboard({ active: Boolean(viewItem), containerRef: viewPanelRef, onClose: closeViewPanel });
  useFormKeyboard({
    active: open,
    containerRef: panelRef,
    onClose: closePanel,
    getSnapshot: () => JSON.stringify(form),
    discardMessage: DISCARD_MESSAGE[language],
    // Terceros tiene 3 pestañas: Enter en el último campo de una pestaña
    // pasa a la siguiente (y solo en la última llega a Guardar).
    onLastField: () => {
      const i = TAB_ORDER.indexOf(activeTab);
      if (i < 0 || i >= TAB_ORDER.length - 1) return false;
      setActiveTab(TAB_ORDER[i + 1]);
      requestAnimationFrame(() => {
        panelRef.current?.querySelector("form input:not([disabled]):not([readonly]), form select:not([disabled])")?.focus();
      });
      return true;
    },
  });

  return (
    <div className="space-y-6 p-4">
      {/* Toast Alert Banner */}
      {toast && (
        <div className={`fixed bottom-6 right-6 z-[100] rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-xl ${toast.type === "error" ? "bg-red-700" : "bg-emerald-700"}`}>
          {toast.msg}
        </div>
      )}

      {/* Main Core View Header */}
      <AppHeader
        title={t.title}
        subtitle={t.subtitle}
        tenantId={activeTenantId}
        actions={
          <>
            {rows.length > 0 && (
              <ExportMenu
                label={t.exportLabel}
                onExcel={handleExportExcel}
                onPdf={handleExportPdf}
                disabled={exporting}
              />
            )}
            {/* B2 (2026-11-26): la importación SIEWIN exige IMPORT_RUN. */}
            {can(P.IMPORT_RUN) && (
            <Button variant="ghost" size="sm" onClick={openSiewinModal}>
              {t.siewinOpenLink}
            </Button>
            )}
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

      {/* UI 2026-11-10: búsqueda + filtros rápidos (2026-11-01) en una sola
          barra. Tipo de Persona como chips (2 opciones); Tipo de Documento y
          Régimen como selects (11 y 6 opciones). */}
      <Toolbar>
        <SearchInput value={searchTerm} onChange={setSearchTerm} placeholder={t.search} />
        <ToolbarDivider />
        <div className="flex flex-wrap items-center gap-2">
          <FilterLabel>{t.type}</FilterLabel>
          <FilterChip active={personTypeFilter === "ALL"} onClick={() => setPersonTypeFilter("ALL")}>
            {t.filterAllOption}
          </FilterChip>
          <FilterChip active={personTypeFilter === "JURIDICA"} onClick={() => setPersonTypeFilter("JURIDICA")}>
            {t.juridica}
          </FilterChip>
          <FilterChip active={personTypeFilter === "NATURAL"} onClick={() => setPersonTypeFilter("NATURAL")}>
            {t.natural}
          </FilterChip>
        </div>

        <div className="flex items-center gap-2">
          <FilterLabel>{t.docType}</FilterLabel>
          <select
            value={documentTypeFilter}
            onChange={(e) => setDocumentTypeFilter(e.target.value)}
            className={FILTER_SELECT}
          >
            <option value="ALL">{t.filterAllOption}</option>
            {DOCUMENT_TYPES.map((value) => (
              <option key={value} value={value}>
                {DOCUMENT_TYPE_LABELS[language]?.[value] || value}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <FilterLabel>{t.regime}</FilterLabel>
          <select
            value={taxRegimeFilter}
            onChange={(e) => setTaxRegimeFilter(e.target.value)}
            className={FILTER_SELECT}
          >
            <option value="ALL">{t.filterAllOption}</option>
            {ALL_TAX_REGIMES.map((value) => (
              <option key={value} value={value}>
                {getRegimeDisplayLabel(value, value === "CORPORATE" ? "JURIDICA" : "NATURAL", language, t)}
              </option>
            ))}
          </select>
        </div>

        {hasActiveQuickFilter && (
          <button
            type="button"
            onClick={() => {
              setPersonTypeFilter("ALL");
              setDocumentTypeFilter("ALL");
              setTaxRegimeFilter("ALL");
            }}
            className="ml-auto text-xs font-medium text-slate-500 underline hover:text-slate-700"
          >
            {t.filterClear}
          </button>
        )}
      </Toolbar>

      {/* Primary Master Listing Datagrid Container */}
      {/* UI 2026-11-10: tabla compacta (ver ui/tableKit.jsx). Sin columna
          "Activo": la etiqueta "Inactivo" aparece solo en la excepción. */}
      <div className={`${CARD} overflow-hidden`}>
        <div className={TABLE_WRAP}>
          {loading ? (
            <div className="flex items-center justify-center py-20 text-slate-500 text-sm">
              {t.loading}
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className={THEAD}>
                <tr className={THEAD_ROW}>
                  <th className={TH}>{t.identity}</th>
                  <th className={TH}>{t.name}</th>
                  <th className={TH}>{t.type}</th>
                  <th className={TH}>{t.regime}</th>
                  <th className={TH}>{t.roles}</th>
                  <th className={TH_ACTIONS}><span className="sr-only">{t.actions}</span></th>
                </tr>
              </thead>
              <tbody className={TBODY} onKeyDown={rowNavKeyDown}>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-16 text-center text-slate-500">{t.noResults}</td>
                  </tr>
                ) : (
                  paging.pageItems.map((item) => {
                    const idLabel = `${item.documentType} ${item.documentNumber}${item.verificationDigit != null ? `-${item.verificationDigit}` : ""}`;
                    return (
                      <tr key={item.id} className={TR} {...ROW_KBD}>
                        <td className={`${TD} whitespace-nowrap font-medium tabular-nums ${item.active ? "text-slate-700" : "text-slate-500"}`}>
                          {idLabel}
                        </td>
                        <td className={`${TD} ${item.active ? "font-medium text-slate-900" : "text-slate-500"}`}>
                          {item.legalDisplayName || item.businessName || `${item.firstName || ""} ${item.lastName || ""}`.trim()}
                          {!item.active && <InactiveTag>{t.inactive}</InactiveTag>}
                        </td>
                        <td className={`${TD} whitespace-nowrap text-slate-600`}>
                          {item.personType === "JURIDICA" ? t.juridica : t.natural}
                        </td>
                        <td className={`${TD} whitespace-nowrap text-slate-600`}>
                          {getRegimeDisplayLabel(item.taxRegime, item.personType, language, t)}
                        </td>
                        <td className={`${TD} text-slate-600`}>
                          <div className="flex flex-wrap gap-1">
                            {(item.roles || []).map((r) => (
                              <span key={r} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                                {ROLE_LABELS[language]?.[r] || r}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className={TD_ACTIONS}>
                          <RowActions
                            labels={t}
                            itemLabel={idLabel}
                            active={item.active}
                            onView={() => openViewPanel(item)}
                            onEdit={() => openEditPanel(item)}
                            onDeactivate={() => handleDeactivate(item.id)}
                            onActivate={() => handleActivate(item.id)}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* 2026-11-17: filas por página a elección del usuario (ver usePaging). */}
        {!loading && (
          <ListPager paging={paging} language={language} itemLabel={{ singular: t.recordSingular, plural: t.recordPlural }} />
        )}
      </div>

      {/* Contextual Side Panel Form Container */}
      {open && (
        <Drawer
          title={`${editingIdRef.current ? t.edit : t.new} — ${t.title}`}
          onClose={closePanel}
          panelRef={panelRef}
          hints={FORM_HINTS[language] || FORM_HINTS.es}
          toolbar={<DrawerTabs tabs={tabs} active={activeTab} onChange={setActiveTab} hasError={tabHasError} />}
          onSubmit={handleSave}
          closeLabel={t.cancel}
          footer={<DrawerActions submitLabel={editingIdRef.current ? t.update : t.save} cancelLabel={t.cancel} onCancel={closePanel} loading={isSaving} />}
        >
                          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 auto-rows-max">

                            {/* TAB SECTION 1: BASIC METADATA DATA */}
                            {activeTab === "basic" && (
                              <>
                                <Field label={t.type} error={errors.personType}>
                                  <select name="personType" value={form.personType} onChange={handleChange} className={inputCls(errors.personType)}>
                                    <option value="JURIDICA">{t.juridica}</option>
                                    <option value="NATURAL">{t.natural}</option>
                                  </select>
                                </Field>

                                <Field label={t.docType} error={errors.documentType}>
                                  {/* CHANGED (2026-11-01): was hardcoded to 4 options
                                      (NIT/CC/CE/PP) -- now the full 11-type DIAN
                                      catalog (see constants/documentTypes.js). */}
                                  <select name="documentType" value={form.documentType} onChange={handleChange} className={inputCls(errors.documentType)}>
                                    {DOCUMENT_TYPES.map((value) => (
                                      <option key={value} value={value}>
                                        {DOCUMENT_TYPE_LABELS[language]?.[value] || value}
                                      </option>
                                    ))}
                                  </select>
                                </Field>

                                {/* Document Number & DV Alignment Grid */}
                                <div className="grid grid-cols-3 gap-2 align-bottom md:col-span-2">
                                  <div className="col-span-2">
                                    <Field label={t.docNum} error={errors.documentNumber}>
                                      <input name="documentNumber" value={form.documentNumber} onChange={handleChange} className={inputCls(errors.documentNumber)} placeholder="12345678" />
                                    </Field>
                                  </div>
                                  <div>
                                    <Field label={t.dv}>
                                      {/* FIX: was a manually-typed input,
                                          disabled unless documentType === "NIT"
                                          — meaning it never worked for Natural
                                          persons (default documentType "CC"),
                                          and never actually calculated
                                          anything. Now read-only and
                                          auto-computed from documentNumber
                                          (see handleChange), matching what
                                          the backend always does regardless
                                          of document type. */}
                                      <input
                                        type="text"
                                        name="verificationDigit"
                                        value={form.verificationDigit}
                                        readOnly
                                        className={`${inputCls()} bg-slate-50 cursor-not-allowed`}
                                        placeholder="—"
                                      />
                                    </Field>
                                  </div>
                                </div>

                                {form.personType === "JURIDICA" ? (
                                  <div className="md:col-span-2">
                                    <Field label={t.businessName} error={errors.businessName}>
                                      <input name="businessName" value={form.businessName} onChange={handleChange} className={inputCls(errors.businessName)} placeholder="Empresa S.A.S." />
                                    </Field>
                                  </div>
                                ) : (
                                  <>
                                    <Field label={t.firstName} error={errors.firstName}>
                                      <input name="firstName" value={form.firstName} onChange={handleChange} className={inputCls(errors.firstName)} placeholder="" />
                                    </Field>
                                    <Field label={t.middleName}>
                                      <input name="middleName" value={form.middleName} onChange={handleChange} className={inputCls()} placeholder="" />
                                    </Field>
                                    <Field label={t.lastName} error={errors.lastName}>
                                      <input name="lastName" value={form.lastName} onChange={handleChange} className={inputCls(errors.lastName)} placeholder="" />
                                    </Field>
                                    <Field label={t.secondLastName}>
                                      <input name="secondLastName" value={form.secondLastName} onChange={handleChange} className={inputCls()} placeholder="" />
                                    </Field>
                                  </>
                                )}

                                <div className="md:col-span-2">
                                  <Field label={t.tradeName}>
                                    <input name="tradeName" value={form.tradeName} onChange={handleChange} className={inputCls()} placeholder="" />
                                  </Field>
                                </div>

                                {/* C7: roles, several per third party */}
                                <div className="md:col-span-2">
                                  <span className={labelClass}>{t.roles}</span>
                                  <div className="mt-1 flex flex-wrap gap-2">
                                    {ROLE_OPTIONS.map((role) => {
                                      const on = form.roles.includes(role);
                                      return (
                                        <button
                                          key={role}
                                          type="button"
                                          aria-pressed={on}
                                          onClick={() => toggleRole(role)}
                                          className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                                            on
                                              ? "border-blue-600 bg-blue-50 text-blue-700"
                                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                          }`}
                                        >
                                          {ROLE_LABELS[language]?.[role] || role}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              </>
                            )}

                            {/* TAB SECTION 2: GEOGRAPHY, ADDRESS & CONTACTS */}
                            {activeTab === "location" && (
                              <>
                                <div className="md:col-span-2">
                                  <Field label={t.city} error={errors.cityId}>
                                    <select name="cityId" value={form.cityId} onChange={handleChange} className={inputCls(errors.cityId)}>
                                      <option value="">{t.selectOption}</option>
                                      {cities.map((c) => (
                                        <option key={c.id} value={c.id}>{c.name}</option>
                                      ))}
                                    </select>
                                  </Field>
                                </div>

                                <div className="md:col-span-2">
                                  <Field label={t.address}>
                                    <input name="address" value={form.address} onChange={handleChange} className={inputCls()} placeholder="" />
                                  </Field>
                                </div>

                                <Field label={t.mobile}>
                                  <input name="mobile" value={form.mobile} onChange={handleChange} className={inputCls()} placeholder="" />
                                </Field>
                                <Field label={t.phone}>
                                  <input name="phone" value={form.phone} onChange={handleChange} className={inputCls()} placeholder="" />
                                </Field>

                                <div className="md:col-span-2">
                                  <Field label={t.email}>
                                    <input type="email" name="email" value={form.email} onChange={handleChange} className={inputCls()} placeholder="Ej.:contacto@correo.com" />
                                  </Field>
                                </div>
                                <div className="md:col-span-2">
                                  <Field label={t.billingEmail}>
                                    <input type="email" name="billingEmail" value={form.billingEmail} onChange={handleChange} className={inputCls()} placeholder="Ej.:facturacion@correo.com" />
                                  </Field>
                                </div>

                                {/* C7: optional billing / shipping addresses */}
                                {[
                                  { key: "billing", title: t.billingSection, cityLabel: t.billingCity },
                                  { key: "shipping", title: t.shippingSection, cityLabel: t.shippingCity },
                                ].map(({ key, title, cityLabel }) => (
                                  <div key={key} className="md:col-span-2 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 md:grid-cols-2">
                                    <p className="md:col-span-2 text-[11px] font-black uppercase tracking-widest text-slate-500">{title}</p>
                                    <Field label={cityLabel} error={errors[`${key}CityId`]}>
                                      <select
                                        name={`${key}CityId`}
                                        value={form[`${key}CityId`]}
                                        onChange={handleChange}
                                        className={inputCls(errors[`${key}CityId`])}
                                      >
                                        <option value="">{t.selectOption}</option>
                                        {cities.map((c) => (
                                          <option key={c.id} value={c.id}>{c.name}</option>
                                        ))}
                                      </select>
                                    </Field>
                                    <Field label={t.otherAddress}>
                                      <input name={`${key}Address`} value={form[`${key}Address`]} onChange={handleChange} className={inputCls()} />
                                    </Field>
                                  </div>
                                ))}
                              </>
                            )}

                            {/* TAB SECTION 3: FISCAL REGIME & ACCOUNTING LOGIC */}
                           {activeTab === "accounting" && (
                             <>
                               <div className="md:col-span-2">
                                 <Field label={t.regime} error={errors.taxRegime}>
                                   <select
                                     name="taxRegime"
                                     value={form.taxRegime}
                                     onChange={handleChange}
                                     className={inputCls(errors.taxRegime)}
                                   >
                                     {/* FIX: options are filtered by form.personType via
                                         TAX_REGIMES_BY_PERSON (now just an array of valid
                                         codes per person type — no duplicated label field,
                                         to avoid the same translation-drift bug we hit with
                                         AccountCategory). Display text always comes from
                                         TAX_REGIME_LABELS[language], the single bilingual
                                         source of truth also used by the table/View panel. */}
                                     {(TAX_REGIMES_BY_PERSON[form.personType] || []).map((value) => (
                                       <option key={value} value={value}>
                                         {TAX_REGIME_LABELS[language]?.[value] || value}
                                       </option>
                                     ))}
                                   </select>
                                 </Field>
                                 <p className="mt-1 text-[11px] text-slate-500">
                                   {t.regimeHint} <strong>{form.personType === "JURIDICA" ? t.juridica : t.natural}</strong>
                                 </p>
                               </div>

                               {/* C7: RUT responsibilities of the city's country */}
                               <div className="md:col-span-2">
                                 <span className={labelClass}>{t.fiscalResponsibilities}</span>
                                 <div className="mt-1 space-y-1.5 rounded-lg border border-slate-200 p-3">
                                   {fiscalCatalog.map((f) => (
                                     <label key={f.id} className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                                       <input
                                         type="checkbox"
                                         checked={form.fiscalResponsibilityIds.includes(f.id)}
                                         onChange={() => toggleResponsibility(f)}
                                       />
                                       <span className="font-semibold tabular-nums">{f.code}</span>
                                       <span>{f.name}</span>
                                     </label>
                                   ))}
                                 </div>
                                 <p className="mt-1 text-[11px] text-slate-500">{t.notApplicableHint}</p>
                               </div>

                               <div className="md:col-span-2 pt-2">
                                 <Field label={t.costCenter}>
                                   {/* FIX: was showing ALL cost centers regardless of
                                       allowsMovement, but the backend's
                                       mapRequestToEntity() only accepts cost centers
                                       where allowsMovement === true — a "header" cost
                                       center (one with children) can't be assigned as
                                       a third party's default. Filtered here so a user
                                       can't pick an option that's guaranteed to fail. */}
                                   <select name="defaultCostCenterId" value={form.defaultCostCenterId} onChange={handleChange} className={inputCls()}>
                                     <option value="">{t.selectOption}</option>
                                     {costCenters
                                       .filter((cc) => cc.allowsMovement)
                                       .map((cc) => (
                                         <option key={cc.id} value={cc.id}>{cc.code} - {cc.name}</option>
                                       ))}
                                   </select>
                                 </Field>
                               </div>
                             </>
                           )}
                          </div>

        </Drawer>
      )}

      {/* SIEWIN third-party importer modal (2026-11-01) -- same
          dropzone/issues/success pattern as ChartOfAccountPage.jsx's
          SIEWIN PUC importer modal, adapted to this importer's own
          violation categories (see SiewinThirdPartyImportService). */}
      {showSiewinModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/30" onClick={closeSiewinModal} />
          <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between">
              <h2 className="text-lg font-black text-slate-800">{t.siewinModalTitle}</h2>
              <button onClick={closeSiewinModal} className="text-slate-500 hover:text-slate-700 text-2xl leading-none">×</button>
            </div>

            <div className="px-6 py-5 space-y-4">
              <p className="text-sm text-slate-500">{t.siewinModalBody}</p>

              {!siewinSuccessResult && (
                <>
                  <input
                    ref={siewinFileInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    onChange={handleSiewinFileChange}
                  />
                  <div
                    onClick={() => siewinFileInputRef.current?.click()}
                    onDragOver={(e) => { e.preventDefault(); setSiewinDragOver(true); }}
                    onDragLeave={() => setSiewinDragOver(false)}
                    onDrop={handleSiewinDrop}
                    className={`cursor-pointer rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
                      siewinRows
                        ? "border-emerald-300 bg-emerald-50"
                        : siewinDragOver
                        ? "border-indigo-400 bg-indigo-50"
                        : "border-slate-200 bg-slate-50 hover:border-indigo-300"
                    }`}
                  >
                    <svg className="mx-auto h-8 w-8 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                    </svg>
                    <p className="mt-2 text-sm font-semibold text-slate-600">
                      {siewinFileName ? `${t.siewinFileReadyPrefix} ${siewinFileName}` : t.siewinDropHint}
                    </p>
                    {siewinRows && (
                      <p className="mt-1 text-xs text-emerald-600">{siewinRows.length} {t.siewinRowsSuffix}</p>
                    )}
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="mt-3"
                      onClick={(e) => { e.stopPropagation(); siewinFileInputRef.current?.click(); }}
                    >
                      {siewinFileName ? t.siewinChangeFileButton : t.siewinChooseFileButton}
                    </Button>
                  </div>

                  {siewinParseError && (
                    <p className="text-[12px] text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{siewinParseError}</p>
                  )}
                </>
              )}

              {siewinIssues && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold">{t.siewinIssuesTitle}</p>
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => downloadIssuesCsv(
                        [
                          { title: t.siewinIssueMissingDocNumber, items: siewinIssues.missingDocumentNumber },
                          { title: t.siewinIssueDuplicateBatch, items: siewinIssues.duplicateInBatch },
                          { title: t.siewinIssueDuplicateCompany, items: siewinIssues.duplicateInCompany },
                          { title: t.siewinIssueUnmappedDocType, items: siewinIssues.unmappedDocumentTypes },
                          { title: t.siewinIssueAmbiguousPerson, items: siewinIssues.ambiguousPersonType },
                          { title: t.siewinIssueMunicipalityNotFound, items: siewinIssues.municipalityNotFound },
                        ],
                        { fileBaseName: t.siewinCsvFileBase, headers: t.siewinCsvHeaders }
                      )}
                    >
                      {t.siewinDownloadErrors}
                    </Button>
                  </div>
                  <SiewinIssueList title={t.siewinIssueMissingDocNumber} items={siewinIssues.missingDocumentNumber} moreLabel={t.siewinIssueMore} />
                  <SiewinIssueList title={t.siewinIssueDuplicateBatch} items={siewinIssues.duplicateInBatch} moreLabel={t.siewinIssueMore} />
                  <SiewinIssueList title={t.siewinIssueDuplicateCompany} items={siewinIssues.duplicateInCompany} moreLabel={t.siewinIssueMore} />
                  <SiewinIssueList title={t.siewinIssueUnmappedDocType} items={siewinIssues.unmappedDocumentTypes} moreLabel={t.siewinIssueMore} />
                  <SiewinIssueList title={t.siewinIssueAmbiguousPerson} items={siewinIssues.ambiguousPersonType} moreLabel={t.siewinIssueMore} />
                  <SiewinIssueList title={t.siewinIssueMunicipalityNotFound} items={siewinIssues.municipalityNotFound} moreLabel={t.siewinIssueMore} />
                </div>
              )}

              {siewinSuccessResult && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 space-y-2">
                  <p className="font-bold">
                    {t.siewinSuccess} {siewinSuccessResult.thirdPartiesCreated}
                  </p>
                  {siewinSuccessResult.phonePlaceholderWarnings?.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold">{t.siewinPhoneListTitle}</p>
                      <ul className="mt-1 max-h-32 overflow-y-auto list-disc pl-4 text-xs">
                        {siewinSuccessResult.phonePlaceholderWarnings.map((w) => (
                          <li key={w}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="sticky bottom-0 bg-white border-t border-slate-100 px-6 py-4 flex gap-3">
              {siewinSuccessResult ? (
                <Button type="button" variant="primary" fullWidth onClick={closeSiewinModal}>
                  {t.siewinCloseButton}
                </Button>
              ) : (
                <>
                  <Button type="button" variant="secondary" fullWidth onClick={closeSiewinModal} disabled={siewinImporting}>
                    {t.cancel}
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    fullWidth
                    loading={siewinImporting}
                    disabled={!siewinRows || siewinRows.length === 0}
                    onClick={handleImportSiewin}
                  >
                    {t.siewinImportButton}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Read-only "View" Side Panel — shows the same 3 tabs as Editar, but no inputs */}
      {viewItem && (
        <Drawer
          title={t.viewTitle}
          onClose={closeViewPanel}
          panelRef={viewPanelRef}
          toolbar={<DrawerTabs tabs={tabs} active={viewTab} onChange={setViewTab} />}
          closeLabel={t.cancel}
          footer={(
            <>
              <Button type="button" variant="primary" size="lg" className="min-w-[8rem]" onClick={() => { closeViewPanel(); openEditPanel(viewItem); }}>
                {t.edit}
              </Button>
              <Button type="button" variant="secondary" size="lg" onClick={closeViewPanel}>
                {t.cancel}
              </Button>
            </>
          )}
        >
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 auto-rows-max">

                {viewTab === "basic" && (
                  <>
                    <DataRow label={t.type} value={viewItem.personType === "JURIDICA" ? t.juridica : t.natural} t={t} />
                    <DataRow label={t.docType} value={viewItem.documentType} t={t} />
                    <DataRow
                      label={t.docNum}
                      value={`${viewItem.documentNumber || ""}${viewItem.verificationDigit != null ? `-${viewItem.verificationDigit}` : ""}`}
                      t={t}
                    />
                    {viewItem.personType === "JURIDICA" ? (
                      <div className="md:col-span-2">
                        <DataRow label={t.businessName} value={viewItem.businessName} t={t} />
                      </div>
                    ) : (
                      <>
                        <DataRow label={t.firstName} value={viewItem.firstName} t={t} />
                        <DataRow label={t.middleName} value={viewItem.middleName} t={t} />
                        <DataRow label={t.lastName} value={viewItem.lastName} t={t} />
                        <DataRow label={t.secondLastName} value={viewItem.secondLastName} t={t} />
                      </>
                    )}
                    <div className="md:col-span-2">
                      <DataRow label={t.tradeName} value={viewItem.tradeName} t={t} />
                    </div>
                    <div className="md:col-span-2">
                      <DataRow label={t.active} value={viewItem.active ? t.yes : t.no} t={t} />
                    </div>
                    <div className="md:col-span-2">
                      <DataRow
                        label={t.roles}
                        value={(viewItem.roles || []).map((r) => ROLE_LABELS[language]?.[r] || r).join(", ")}
                        t={t}
                      />
                    </div>
                  </>
                )}

                {viewTab === "location" && (
                  <>
                    <div className="md:col-span-2">
                      <DataRow label={t.city} value={viewItem.cityName || getCityName(viewItem.cityId)} t={t} />
                    </div>
                    <div className="md:col-span-2">
                      <DataRow label={t.address} value={viewItem.address} t={t} />
                    </div>
                    <DataRow label={t.mobile} value={viewItem.mobile} t={t} />
                    <DataRow label={t.phone} value={viewItem.phone} t={t} />
                    <div className="md:col-span-2">
                      <DataRow label={t.email} value={viewItem.email} t={t} />
                    </div>
                    <div className="md:col-span-2">
                      <DataRow label={t.billingEmail} value={viewItem.billingEmail} t={t} />
                    </div>
                    {(viewItem.addresses || [])
                      .filter((a) => a.type !== "MAIN")
                      .map((a) => (
                        <div key={a.type} className="md:col-span-2">
                          <DataRow
                            label={a.type === "BILLING" ? t.billingSection : t.shippingSection}
                            value={[a.address, a.cityName].filter(Boolean).join(" — ")}
                            t={t}
                          />
                        </div>
                      ))}
                  </>
                )}

                {viewTab === "accounting" && (
                  <>
                    <div className="md:col-span-2">
                      {/* FIX: reuse getRegimeDisplayLabel (same source as
                          the table) which appends the person type in
                          parentheses for INDIVIDUAL/CORPORATE — both
                          display as "Régimen Ordinario" otherwise. */}
                      <DataRow
                        label={t.regime}
                        value={getRegimeDisplayLabel(viewItem.taxRegime, viewItem.personType, language, t)}
                        t={t}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <DataRow label={t.costCenter} value={getCostCenterLabel(viewItem.defaultCostCenterId)} t={t} />
                    </div>
                    <div className="md:col-span-2">
                      <DataRow
                        label={t.fiscalResponsibilities}
                        value={(viewItem.fiscalResponsibilities || []).map((f) => `${f.code} ${f.name}`).join(", ")}
                        t={t}
                      />
                    </div>
                  </>
                )}

              </div>

        </Drawer>
      )}
    </div>
  );
}

// C7: roles / responsibilities / billing and shipping addresses of a full
// third-party record, in form shape.
function childrenToForm(d) {
  const billing = (d.addresses || []).find((a) => a.type === "BILLING");
  const shipping = (d.addresses || []).find((a) => a.type === "SHIPPING");
  return {
    roles: d.roles || [],
    fiscalResponsibilityIds: (d.fiscalResponsibilities || []).map((f) => f.id),
    billingAddress: billing?.address || "",
    billingCityId: billing?.cityId != null ? String(billing.cityId) : "",
    shippingAddress: shipping?.address || "",
    shippingCityId: shipping?.cityId != null ? String(shipping.cityId) : "",
  };
}

// Campos con el estilo común del sistema (ui/tokens), como en Documentos.
const inputCls = (err) => inputClass(Boolean(err));

// Read-only equivalent of <Field>: shows label + value, with a placeholder when empty
function DataRow({ label, value, t }) {
  return (
    <div className="flex flex-col gap-1">
      <span className={labelClass}>{label}</span>
      <div className="min-h-[38px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800">
        {value ? value : <span className="italic text-slate-500">{t.notProvided}</span>}
      </div>
    </div>
  );
}

// Renders one violation category from the SIEWIN importer's
// SIEWIN_THIRD_PARTY_INTEGRITY_GAP details map, same "up to 20 items +
// a '...N mas' tail" pattern as ChartOfAccountPage.jsx's PUC importer.
// Renders nothing when the category has no violations.
function SiewinIssueList({ title, items, moreLabel }) {
  if (!items || items.length === 0) return null;
  const shown = items.slice(0, 20);
  const extra = items.length - shown.length;
  return (
    <div>
      <p className="font-semibold">{title} ({items.length})</p>
      <ul className="mt-1 max-h-28 overflow-y-auto list-disc pl-4">
        {shown.map((item, idx) => (
          <li key={idx}>{item}</li>
        ))}
      </ul>
      {extra > 0 && <p className="mt-1 italic">...{extra} {moreLabel}</p>}
    </div>
  );
}

export default ThirdPartyPage;
