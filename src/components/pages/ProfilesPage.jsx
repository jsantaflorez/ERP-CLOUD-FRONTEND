// ProfilesPage.jsx — Perfiles de la empresa (perfiles restringidos, paso 3, 2026-12-07).
// Decidido con el usuario:
//  - los perfiles estándar (Administrador, Auxiliar / Contador, Digitador,
//    Consulta) están bloqueados: se ven y se duplican, no se editan;
//  - los perfiles propios se crean, editan y eliminan (solo si nadie los tiene);
//  - lo administra quien tiene "Administrar usuarios".
// Los permisos viajan en la sesión: un cambio aplica cuando el usuario vuelve
// a entrar o cambia de empresa.
import { useEffect, useMemo, useRef, useState } from "react";
import Drawer, { DrawerActions } from "../ui/Drawer";
import Field from "../ui/Field";
import { inputClass, labelClass } from "../ui/tokens";
import AppHeader from "../common/AppHeader";
import Button from "../ui/Button";
import {
  CARD, TABLE_WRAP, THEAD, THEAD_ROW, TH, TH_ACTIONS, TBODY, TR, TD, TD_ACTIONS, RowActions,
} from "../ui/tableKit";
import { useFormKeyboard, ROW_KBD, rowNavKeyDown, FORM_HINTS, DISCARD_MESSAGE } from "../ui/keyboard";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../constants/apiErrors";

// Áreas del catálogo de permisos, en el orden en que se muestran. Un código
// que no esté aquí (permiso nuevo) cae en "Otros".
const GROUPS = [
  { key: "entries", codes: ["JOURNAL_ENTRY_READ", "JOURNAL_ENTRY_CREATE", "JOURNAL_ENTRY_UPDATE", "JOURNAL_ENTRY_ANNUL"] },
  { key: "periods", codes: ["PERIOD_CLOSE", "PERIOD_REOPEN"] },
  { key: "chart", codes: ["ACCOUNT_PLAN_READ", "ACCOUNT_PLAN_CREATE", "ACCOUNT_PLAN_UPDATE", "COA_RESET"] },
  { key: "catalogs", codes: ["MASTER_DATA_READ", "MASTER_DATA_EDIT", "THIRD_PARTY_CREATE", "DOCUMENT_TYPE_RESET"] },
  { key: "reports", codes: ["REPORT_VIEW"] },
  { key: "admin", codes: ["IMPORT_RUN", "COMPANY_SETTINGS", "USER_ADMIN", "AUDIT_VIEW"] },
  { key: "billing", codes: ["INVOICE_READ", "INVOICE_ISSUE"] },
];

const TEXT = {
  es: {
    title: "Perfiles",
    subtitle: "Perfiles y permisos de esta empresa",
    new: "Nuevo perfil",
    edit: "Editar",
    view: "Ver",
    duplicate: "Duplicar",
    delete: "Eliminar",
    moreActions: "Más acciones",
    save: "Guardar",
    saving: "Guardando...",
    cancel: "Cancelar",
    close: "Cerrar",
    name: "Nombre",
    users: "Usuarios",
    permissionsCol: "Permisos",
    standard: "Estándar",
    actions: "Acciones",
    noResults: "No hay perfiles.",
    lockedNote: "Perfil estándar: no se puede modificar. Duplícalo para crear uno propio con los ajustes que necesites.",
    sessionNote: "Los cambios aplican a cada usuario cuando vuelve a entrar o cambia de empresa.",
    nameRequired: "Escribe un nombre.",
    copyOf: (name) => `${name} (copia)`,
    created: "Perfil creado.",
    updated: "Perfil actualizado.",
    deleted: "Perfil eliminado.",
    confirmDelete: (name) => `¿Eliminar el perfil «${name}»?`,
    errorConn: "Error de conexión con el servidor.",
    groups: {
      entries: "Comprobantes", periods: "Períodos", chart: "Plan de cuentas", catalogs: "Catálogos",
      reports: "Reportes", admin: "Administración", billing: "Facturación electrónica", other: "Otros",
    },
    perm: {
      JOURNAL_ENTRY_READ: "Consultar comprobantes",
      JOURNAL_ENTRY_CREATE: "Crear comprobantes",
      JOURNAL_ENTRY_UPDATE: "Editar comprobantes (períodos abiertos)",
      JOURNAL_ENTRY_ANNUL: "Anular comprobantes",
      PERIOD_CLOSE: "Cerrar meses y años",
      PERIOD_REOPEN: "Reabrir meses y años",
      ACCOUNT_PLAN_READ: "Consultar plan de cuentas",
      ACCOUNT_PLAN_CREATE: "Crear cuentas",
      ACCOUNT_PLAN_UPDATE: "Editar cuentas",
      COA_RESET: "Reiniciar el plan de cuentas",
      MASTER_DATA_READ: "Consultar catálogos",
      MASTER_DATA_EDIT: "Editar catálogos (terceros, centros de costo, impuestos, tipos de documento)",
      THIRD_PARTY_CREATE: "Crear terceros",
      DOCUMENT_TYPE_RESET: "Reiniciar consecutivos",
      REPORT_VIEW: "Ver reportes",
      IMPORT_RUN: "Importar datos (SIEWIN, saldos)",
      COMPANY_SETTINGS: "Configurar la empresa",
      USER_ADMIN: "Administrar usuarios y perfiles",
      AUDIT_VIEW: "Ver la bitácora",
      INVOICE_READ: "Consultar facturas de venta",
      INVOICE_ISSUE: "Crear, emitir y enviar facturas a la DIAN",
    },
  },
  en: {
    title: "Profiles",
    subtitle: "Profiles and permissions of this company",
    new: "New profile",
    edit: "Edit",
    view: "View",
    duplicate: "Duplicate",
    delete: "Delete",
    moreActions: "More actions",
    save: "Save",
    saving: "Saving...",
    cancel: "Cancel",
    close: "Close",
    name: "Name",
    users: "Users",
    permissionsCol: "Permissions",
    standard: "Standard",
    actions: "Actions",
    noResults: "No profiles.",
    lockedNote: "Standard profile: it cannot be changed. Duplicate it to make your own with the adjustments you need.",
    sessionNote: "Changes apply to each user the next time they sign in or switch company.",
    nameRequired: "Enter a name.",
    copyOf: (name) => `${name} (copy)`,
    created: "Profile created.",
    updated: "Profile updated.",
    deleted: "Profile deleted.",
    confirmDelete: (name) => `Delete the profile “${name}”?`,
    errorConn: "Server connection error.",
    groups: {
      entries: "Journal entries", periods: "Periods", chart: "Chart of accounts", catalogs: "Catalogs",
      reports: "Reports", admin: "Administration", billing: "Electronic invoicing", other: "Other",
    },
    perm: {
      JOURNAL_ENTRY_READ: "View journal entries",
      JOURNAL_ENTRY_CREATE: "Create journal entries",
      JOURNAL_ENTRY_UPDATE: "Edit journal entries (open periods)",
      JOURNAL_ENTRY_ANNUL: "Annul journal entries",
      PERIOD_CLOSE: "Close months and years",
      PERIOD_REOPEN: "Reopen months and years",
      ACCOUNT_PLAN_READ: "View chart of accounts",
      ACCOUNT_PLAN_CREATE: "Create accounts",
      ACCOUNT_PLAN_UPDATE: "Edit accounts",
      COA_RESET: "Reset the chart of accounts",
      MASTER_DATA_READ: "View catalogs",
      MASTER_DATA_EDIT: "Edit catalogs (third parties, cost centers, taxes, document types)",
      THIRD_PARTY_CREATE: "Create third parties",
      DOCUMENT_TYPE_RESET: "Reset consecutives",
      REPORT_VIEW: "View reports",
      IMPORT_RUN: "Import data (SIEWIN, balances)",
      COMPANY_SETTINGS: "Company settings",
      USER_ADMIN: "Manage users and profiles",
      AUDIT_VIEW: "View the audit log",
      INVOICE_READ: "View sales invoices",
      INVOICE_ISSUE: "Create, issue and send invoices to the DIAN",
    },
  },
};

function ProfilesPage({ language = "es" }) {
  const t = TEXT[language] || TEXT.es;
  const { session } = useAuth();
  const activeTenantId = session.companyName || session.companyId;

  const [rows, setRows] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  // Panel: mode "view" (estándar, solo lectura), "edit" (propio) o "new".
  const [panel, setPanel] = useState(null); // { mode, role }
  const [form, setForm] = useState({ name: "", permissionCodes: [], copyFromRoleId: null });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const panelRef = useRef(null);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const load = () => {
    setLoading(true);
    Promise.all([api.get("/v1/roles/profiles"), api.get("/v1/roles/permissions")])
      .then(([p, c]) => {
        setRows(p.data?.data || []);
        setCatalog(c.data?.data || []);
      })
      .catch((err) => showToast(getApiErrorMessage(err, language, t.errorConn), "error"))
      .finally(() => setLoading(false));
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, []);

  // Catálogo agrupado por área, con "Otros" para códigos sin grupo.
  const grouped = useMemo(() => {
    const known = new Set(catalog.map((p) => p.code));
    const used = new Set();
    const out = GROUPS.map((g) => {
      const codes = g.codes.filter((c) => known.has(c));
      codes.forEach((c) => used.add(c));
      return { key: g.key, codes };
    }).filter((g) => g.codes.length > 0);
    const rest = catalog.map((p) => p.code).filter((c) => !used.has(c));
    if (rest.length > 0) out.push({ key: "other", codes: rest });
    return out;
  }, [catalog]);

  const openNew = () => {
    setForm({ name: "", permissionCodes: [], copyFromRoleId: null });
    setError("");
    setPanel({ mode: "new", role: null });
  };

  // Ver = solo lectura (todos); Editar = solo los perfiles propios.
  const openRole = (role, mode) => {
    setForm({ name: role.name, permissionCodes: [...role.permissionCodes], copyFromRoleId: null });
    setError("");
    setPanel({ mode: role.systemRole ? "view" : mode, role });
  };

  const openDuplicate = (role) => {
    setForm({ name: t.copyOf(role.name), permissionCodes: [...role.permissionCodes], copyFromRoleId: role.id });
    setError("");
    setPanel({ mode: "new", role: null });
  };

  const closePanel = () => setPanel(null);

  const toggle = (code) =>
    setForm((prev) => ({
      ...prev,
      permissionCodes: prev.permissionCodes.includes(code)
        ? prev.permissionCodes.filter((c) => c !== code)
        : [...prev.permissionCodes, code],
    }));

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError(t.nameRequired);
      return;
    }
    setSaving(true);
    try {
      const body = { name: form.name.trim(), permissionCodes: form.permissionCodes, copyFromRoleId: form.copyFromRoleId };
      if (panel.mode === "edit") {
        await api.put(`/v1/roles/profiles/${panel.role.id}`, body);
        showToast(t.updated);
      } else {
        await api.post("/v1/roles/profiles", body);
        showToast(t.created);
      }
      closePanel();
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err, language, t.errorConn), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (role) => {
    if (!window.confirm(t.confirmDelete(role.name))) return;
    try {
      await api.delete(`/v1/roles/profiles/${role.id}`);
      showToast(t.deleted);
      load();
    } catch (err) {
      showToast(getApiErrorMessage(err, language, t.errorConn), "error");
    }
  };

  const readOnly = panel?.mode === "view";

  useFormKeyboard({
    active: Boolean(panel),
    containerRef: panelRef,
    onClose: closePanel,
    getSnapshot: readOnly ? undefined : () => JSON.stringify(form),
    discardMessage: DISCARD_MESSAGE[language],
  });

  const panelTitle = panel
    ? panel.mode === "new"
      ? t.new
      : `${readOnly ? t.view : t.edit} — ${panel.role.name}`
    : "";

  return (
    <div className="space-y-4 p-4">
      {toast && (
        <div className={`fixed bottom-6 right-6 z-[100] rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-xl ${
          toast.type === "error" ? "bg-red-700" : "bg-emerald-700"
        }`}>
          {toast.msg}
        </div>
      )}

      <AppHeader
        title={t.title}
        subtitle={t.subtitle}
        tenantId={activeTenantId}
        language={language}
        actions={<Button variant="primary" onClick={openNew}>+ {t.new}</Button>}
      />

      <div className={`${CARD} ${TABLE_WRAP}`}>
        <table className="w-full text-sm">
          <thead className={THEAD}>
            <tr className={THEAD_ROW}>
              <th className={TH}>{t.name}</th>
              <th className={`${TH} text-right`}>{t.users}</th>
              <th className={`${TH} text-right`}>{t.permissionsCol}</th>
              <th className={TH_ACTIONS}><span className="sr-only">{t.actions}</span></th>
            </tr>
          </thead>
          <tbody className={TBODY} onKeyDown={rowNavKeyDown}>
            {loading ? (
              <tr><td colSpan={4} className="py-16 text-center text-slate-500">...</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={4} className="py-16 text-center text-slate-500">{t.noResults}</td></tr>
            ) : (
              rows.map((role) => (
                <tr key={role.id} className={TR} {...ROW_KBD}>
                  <td className={`${TD} font-medium text-slate-900`}>
                    {role.name}
                    {role.systemRole && (
                      <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-500">
                        {t.standard}
                      </span>
                    )}
                  </td>
                  <td className={`${TD} text-right tabular-nums text-slate-600`}>{role.userCount}</td>
                  <td className={`${TD} text-right tabular-nums text-slate-600`}>{role.permissionCodes.length}</td>
                  <td className={TD_ACTIONS}>
                    <RowActions
                      labels={t}
                      itemLabel={role.name}
                      onView={() => openRole(role, "view")}
                      onEdit={role.systemRole ? undefined : () => openRole(role, "edit")}
                      reserveEdit
                      menuItems={[
                        { key: "dup", label: t.duplicate, onClick: () => openDuplicate(role) },
                        ...(role.systemRole
                          ? []
                          : [{ key: "del", label: t.delete, danger: true, separatorBefore: true, onClick: () => handleDelete(role) }]),
                      ]}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {panel && (
        <Drawer
          title={panelTitle}
          onClose={closePanel}
          panelRef={panelRef}
          hints={readOnly ? undefined : FORM_HINTS[language] || FORM_HINTS.es}
          onSubmit={readOnly ? undefined : handleSave}
          closeLabel={t.close}
          footer={
            readOnly ? (
              <>
                {!panel.role.systemRole && (
                  <Button type="button" variant="primary" size="lg" onClick={() => openRole(panel.role, "edit")}>
                    {t.edit}
                  </Button>
                )}
                <Button type="button" variant={panel.role.systemRole ? "primary" : "secondary"} size="lg"
                  onClick={() => openDuplicate(panel.role)}>
                  {t.duplicate}
                </Button>
                <Button type="button" variant="secondary" size="lg" onClick={closePanel}>{t.close}</Button>
              </>
            ) : (
              <DrawerActions submitLabel={saving ? t.saving : t.save} cancelLabel={t.cancel} onCancel={closePanel} loading={saving} />
            )
          }
        >
          <div className="space-y-5">
            {readOnly ? (
              panel.role.systemRole && (
                <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">{t.lockedNote}</p>
              )
            ) : (
              <Field label={t.name} error={error}>
                <input
                  value={form.name}
                  maxLength={100}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  className={inputClass(Boolean(error))}
                />
              </Field>
            )}

            {grouped.map((g) => (
              <fieldset key={g.key} className="space-y-1.5">
                <legend className={labelClass}>{t.groups[g.key] || g.key}</legend>
                {g.codes.map((code) => (
                  <label
                    key={code}
                    className={`flex items-center gap-2 text-sm ${readOnly ? "text-slate-600" : "cursor-pointer text-slate-700"}`}
                  >
                    <input
                      type="checkbox"
                      checked={form.permissionCodes.includes(code)}
                      disabled={readOnly}
                      onChange={() => toggle(code)}
                    />
                    {t.perm[code] || code}
                  </label>
                ))}
              </fieldset>
            ))}

            <p className="text-[11px] text-slate-500">{t.sessionNote}</p>
          </div>
        </Drawer>
      )}
    </div>
  );
}

export default ProfilesPage;
