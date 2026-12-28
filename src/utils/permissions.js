// src/utils/permissions.js
//
// B2 (auditoría F1-27, 2026-11-26): la pantalla muestra menús y botones según
// los PERMISOS del usuario en la empresa activa, los mismos que exige el
// backend en cada endpoint (security/Perm.java, matriz en la migración V10).
// Los permisos llegan con la sesión (paso 2 del ingreso y cambio de empresa)
// y se refrescan al cargar la aplicación (GET /v1/session/permissions).
//
// Si una sesión todavía no trae permisos (abierta antes de este cambio, o
// mientras llega el refresco), se derivan de los roles con la misma matriz
// por defecto; el backend decide de todas formas.

export const P = {
  JOURNAL_ENTRY_READ: "JOURNAL_ENTRY_READ",
  JOURNAL_ENTRY_CREATE: "JOURNAL_ENTRY_CREATE",
  JOURNAL_ENTRY_UPDATE: "JOURNAL_ENTRY_UPDATE",
  JOURNAL_ENTRY_ANNUL: "JOURNAL_ENTRY_ANNUL",
  PERIOD_CLOSE: "PERIOD_CLOSE",
  PERIOD_REOPEN: "PERIOD_REOPEN",
  ACCOUNT_PLAN_READ: "ACCOUNT_PLAN_READ",
  ACCOUNT_PLAN_CREATE: "ACCOUNT_PLAN_CREATE",
  ACCOUNT_PLAN_UPDATE: "ACCOUNT_PLAN_UPDATE",
  MASTER_DATA_READ: "MASTER_DATA_READ",
  MASTER_DATA_EDIT: "MASTER_DATA_EDIT",
  DOCUMENT_TYPE_RESET: "DOCUMENT_TYPE_RESET",
  IMPORT_RUN: "IMPORT_RUN",
  COA_RESET: "COA_RESET",
  REPORT_VIEW: "REPORT_VIEW",
  COMPANY_SETTINGS: "COMPANY_SETTINGS",
  USER_ADMIN: "USER_ADMIN",
  AUDIT_VIEW: "AUDIT_VIEW", // V18 (bitácora): solo Administrador
  THIRD_PARTY_CREATE: "THIRD_PARTY_CREATE", // V24: crear terceros sin editarlos
  INVOICE_READ: "INVOICE_READ", // V33 (facturación electrónica): ver facturas; por defecto solo Administrador
  INVOICE_ISSUE: "INVOICE_ISSUE", // V33: crear, emitir y enviar facturas; por defecto solo Administrador
  PLATFORM_ADMIN: "PLATFORM_ADMIN", // V26: marca global de plataforma (alta de empresas), fuera de los perfiles
};

const ALL = Object.values(P);
// V25: el Contador también edita y anula comprobantes.
const ACCOUNTANT = [
  P.JOURNAL_ENTRY_READ, P.JOURNAL_ENTRY_CREATE, P.JOURNAL_ENTRY_UPDATE, P.JOURNAL_ENTRY_ANNUL,
  P.ACCOUNT_PLAN_READ, P.ACCOUNT_PLAN_CREATE, P.ACCOUNT_PLAN_UPDATE,
  P.MASTER_DATA_READ, P.MASTER_DATA_EDIT, P.THIRD_PARTY_CREATE, P.REPORT_VIEW,
];
// V24: perfil estándar Digitador.
const DIGITADOR = [
  P.JOURNAL_ENTRY_READ, P.JOURNAL_ENTRY_CREATE, P.ACCOUNT_PLAN_READ,
  P.MASTER_DATA_READ, P.THIRD_PARTY_CREATE, P.REPORT_VIEW,
];
const VIEWER = [P.JOURNAL_ENTRY_READ, P.ACCOUNT_PLAN_READ, P.MASTER_DATA_READ, P.REPORT_VIEW];

// Misma matriz por defecto que V10__permissions_matrix.sql.
const DEFAULT_BY_ROLE = {
  COMPANY_ADMIN: ALL,
  ACCOUNTANT,
  DIGITADOR,
  VIEWER,
};

/** Permisos efectivos de la sesión: los del servidor, o derivados de los roles. */
export function effectivePermissions(session) {
  if (Array.isArray(session?.permissions)) return session.permissions;
  const roles = Array.isArray(session?.roles) ? session.roles : [];
  return [...new Set(roles.flatMap((r) => DEFAULT_BY_ROLE[r] || []))];
}

/** ¿La sesión tiene ALGUNO de los permisos indicados? */
export function canAny(session, ...codes) {
  const perms = effectivePermissions(session);
  return codes.some((c) => perms.includes(c));
}
