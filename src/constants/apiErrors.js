// src/constants/apiErrors.js
//
// Maps stable backend error codes (e.g. "DUPLICATE_VALUE") to human
// language messages, per active UI language — the same pattern already
// used for TAX_REGIME_LABELS. The backend should return one of these
// CODES in its `message` field (see
// ChartOfAccountsService#extractConstraintMessage), never prose in a
// specific language, so the frontend controls translation the same way
// it does for every other piece of UI text.

export const API_ERROR_LABELS = {
  es: {
    DUPLICATE_VALUE: "Ya existe un registro con este valor. Verifica el código o identificador.",
    FK_CONSTRAINT: "No se puede realizar esta acción porque el registro está relacionado con otros datos.",
    REQUIRED_FIELD_MISSING: "Falta un campo obligatorio.",
    DATA_INTEGRITY_VIOLATION: "No se pudo procesar la solicitud por una inconsistencia en los datos.",
    // NEW: codes from InvalidOperationException (business-rule rejections,
    // not DB constraint violations). Shared across modules where the
    // underlying rule is conceptually the same (e.g. a parent node can't
    // accept direct postings/movements, whether it's a cost center or a
    // chart-of-accounts account).
    PARENT_ALLOWS_MOVEMENT: "No se puede agregar un centro hijo: el centro padre permite movimiento.",
    HAS_CHILDREN_CANNOT_POST: "Este registro tiene subcuentas o centros hijos y no puede permitir movimientos/asientos directos.",
    POSTING_ACCOUNT_HAS_MOVEMENTS: "No se puede quitar \"Cuenta de Movimiento\" porque esta cuenta ya tiene asientos contables registrados.",
    REQUIRES_THIRD_PARTY_HAS_MOVEMENTS: "No se puede quitar \"Exige Tercero\" porque esta cuenta ya tiene asientos contables registrados.",
    REQUIRES_COST_CENTER_HAS_MOVEMENTS: "No se puede quitar \"Exige Centro de Costo\" porque esta cuenta ya tiene asientos contables registrados.",
    PARENT_IS_POSTING_ACCOUNT: "El registro padre es una cuenta/centro de movimiento y no puede tener hijos.",
    PARENT_POSTING_HAS_MOVEMENTS: "La cuenta padre ya tiene movimientos registrados: no puede convertirse en cuenta agrupadora para recibir subcuentas.",
    PARENT_POSTING_HAS_TAX: "La cuenta padre está asociada a un impuesto: no puede convertirse en cuenta agrupadora para recibir subcuentas.",
    CHART_ENTITY_TYPE_REQUIRED: "Elige el tipo de entidad de la empresa (define la cuenta de capital).",
    CHART_SECTOR_REQUIRED: "Marca al menos un sector económico de la empresa.",
    CHART_PACKAGE_UNKNOWN: "Uno de los paquetes de cuentas elegidos no existe para este plan de cuentas.",
    CATEGORY_CLASS_MISMATCH: "La categoría seleccionada no corresponde a la clase de cuenta elegida.",
    FINANCIAL_STATEMENT_CLASS_MISMATCH: "El estado financiero seleccionado no corresponde a la clase de cuenta elegida (Activo/Pasivo/Patrimonio va en Balance General; Ingreso/Gasto/Costo va en Estado de Resultados).",
    CODE_IMMUTABLE: "El código no se puede modificar una vez creado el registro.",
    SELF_PARENT_NOT_ALLOWED: "Un registro no puede ser su propio padre.",
    CIRCULAR_REFERENCE: "Referencia circular detectada: no se puede mover el registro bajo uno de sus propios descendientes.",
    ACCOUNT_NOT_POSTING_ACCOUNT: "La cuenta contable seleccionada no es una cuenta de movimiento.",
    ACCOUNT_INACTIVE: "La cuenta contable seleccionada está inactiva.",
    CONSECUTIVE_CANNOT_DECREASE: "No se puede asignar un consecutivo menor al actual.",
    PARENT_INACTIVE_CANNOT_ACTIVATE: "No se puede activar esta cuenta porque la cuenta padre está inactiva. Activa primero el padre.",
    ACCOUNT_HAS_ACTIVE_CHILDREN: "No se puede desactivar esta cuenta porque tiene subcuentas activas. Desactívalas primero.",
    POSTING_ACCOUNT_CODE_TOO_SHORT: "Las cuentas de movimiento requieren al menos 6 dígitos.",
    ROOT_ACCOUNT_CODE_INVALID_LENGTH: "Las cuentas raíz deben tener exactamente 1 dígito.",
    CHILD_CODE_MUST_START_WITH_PARENT: "El código de la subcuenta debe comenzar con el código de la cuenta padre.",
    INVALID_CODE_STRUCTURE: "La estructura del código no es válida para el nivel jerárquico seleccionado.",
    PARENT_CLASS_MISMATCH: "La cuenta padre pertenece a otra clase contable — las subcuentas deben compartir la misma clase.",
    HAS_ACCOUNTING_MOVEMENTS_CANNOT_DEACTIVATE: "No se puede desactivar este tercero porque tiene movimientos contables. Contacta a tu administrador si necesitas archivarlo.",
    DOCUMENT_NUMBER_TOO_LONG: "El número de documento es demasiado largo para calcular el dígito de verificación (máximo 15 dígitos).",
    BUSINESS_NAME_REQUIRED: "La razón social es obligatoria para personas jurídicas.",
    NAMES_REQUIRED_FOR_NATURAL: "El primer nombre y el primer apellido son obligatorios para personas naturales.",
    INVALID_COST_CENTER: "El centro de costo seleccionado no es válido, no pertenece a la compañía, o no permite movimientos.",
    THIRD_PARTY_INACTIVE: "El tercero seleccionado está inactivo y no se puede usar en este comprobante. Actívalo desde Terceros o elige otro.",
    ENTRY_ANNULLED_IMMUTABLE: "No se puede editar un documento anulado. Su efecto ya fue cancelado.",
    ENTRY_INACTIVE_IMMUTABLE: "No se puede modificar un asiento contable inactivo.",
    CLOSING_ENTRY_IMMUTABLE: "Un comprobante de cierre de año no se puede editar.",
    CLOSING_DOC_TYPE_RESERVED: "El tipo de comprobante CIERRE está reservado para el cierre automático de año; no se puede usar en comprobantes manuales.",
    OPENING_DOC_TYPE_RESERVED: "El tipo de comprobante APERTURA está reservado para la Migración de Saldos desde SIEWIN; no se puede usar en comprobantes manuales. Para ajustar los saldos iniciales, edita el comprobante de apertura existente.",
    REVERSAL_DOC_TYPE_RESERVED: "El tipo de documento ANULACION está reservado para los reversos que el sistema crea al anular un documento; no se puede usar en documentos manuales.",
    // C1 (2026-12-03): códigos de los tipos de documento del sistema.
    DOCUMENT_TYPE_CODE_RESERVED: "Los códigos CIERRE, APERTURA y ANULACION están reservados para los tipos de documento que crea el sistema. Usa otro código.",
    SYSTEM_DOCUMENT_TYPE_CODE_LOCKED: "Este tipo de documento lo usa el sistema: puedes cambiar su nombre y demás datos, pero no su código.",
    FISCAL_YEAR_ALREADY_CLOSED: "Ese año fiscal ya está cerrado. Para volver a cerrarlo, primero usa Reabrir Año.",
    ENTRY_FROM_MODULE_IMMUTABLE: "Este comprobante lo generó otro módulo (por ejemplo, facturación) desde uno de sus documentos. Solo se puede modificar o anular desde ese módulo.",
    REVERSAL_ENTRY_IMMUTABLE: "Este documento es el reverso de una anulación: no se puede editar, duplicar ni anular.",
    ENTRY_ALREADY_ANNULLED: "Este asiento contable ya está anulado.",
    ENTRY_MODIFIED_BY_OTHER_USER: "Otro usuario guardó cambios en este comprobante mientras lo editabas. Vuelve al listado, ábrelo de nuevo y repite tu corrección.",
    CONCURRENT_MODIFICATION: "Otro usuario modificó este registro al mismo tiempo. Recarga la pantalla e inténtalo de nuevo.",
    INVALID_IDEMPOTENCY_KEY: "La solicitud no es válida (llave de idempotencia). Recarga la pantalla e inténtalo de nuevo.",
    ITEM_HAS_BOTH_DEBIT_AND_CREDIT: "Cada línea del asiento debe tener débito O crédito, no ambos.",
    ITEM_MISSING_DEBIT_OR_CREDIT: "Cada línea del asiento debe tener débito o crédito.",
    ENTRY_DATE_REQUIRED: "La fecha del asiento es obligatoria.",
    ENTRY_DATE_IN_FUTURE: "La fecha del asiento no puede ser una fecha futura.",
    // Accounting-period lock (AccountingPeriodService) -- blocks posting/editing
    // once a month or fiscal year has been explicitly closed.
    TAX_RATE_CHANGE_NEEDS_NEW_RATE: "La tarifa no se cambia editando el impuesto: use «Nueva tarifa desde» para que quede el historial.",
    TAX_RATE_START_NOT_AFTER_CURRENT: "La nueva tarifa debe empezar después de la fecha en que empezó la tarifa vigente.",
    INVALID_FISCAL_RESPONSIBILITY: "Esa responsabilidad fiscal no corresponde al país de la ciudad del tercero.",
    ROLE_SYSTEM_LOCKED: "Los perfiles estándar no se pueden modificar; duplícalo para crear uno propio.",
    COMPANY_TAX_ID_TAKEN: "Ya existe una empresa con ese NIT.",
    COMPANY_TAX_ID_INVALID: "El NIT debe tener dígitos.",
    COMPANY_TENANT_ID_TAKEN: "Ese identificador de empresa ya está en uso; escribe otro.",
    COMPANY_TENANT_ID_INVALID: "El identificador necesita al menos 3 letras o números.",
    ROLE_IN_USE: "El perfil está asignado a usuarios; quítaselo primero.",
    ROLE_NAME_TAKEN: "Ya existe un perfil con ese nombre.",
    ROLE_NAME_REQUIRED: "Escribe el nombre del perfil.",
    INVALID_PERMISSION: "Uno de los permisos no existe.",
    FISCAL_RESPONSIBILITY_NOT_APPLICABLE_ALONE: "«R-99-PN No aplica» no se puede combinar con otras responsabilidades.",
    ADDRESS_CITY_REQUIRED: "La dirección de facturación o de entrega necesita una ciudad.",
    DIAN_TAX_CODE_REQUIRED: "Elija el código DIAN del tributo de este impuesto.",
    INVALID_DIAN_TAX_CODE: "El código DIAN del tributo no es válido.",
    INVALID_CURRENCY: "La moneda de una línea no es un código válido (ISO 4217, por ejemplo USD).",
    FX_AMOUNT_AND_RATE_REQUIRED: "Una línea en moneda extranjera necesita su valor en esa moneda y la tasa de cambio.",
    FX_NOT_ALLOWED_IN_FUNCTIONAL_CURRENCY: "Una línea en pesos no lleva valor en divisa ni tasa de cambio.",
    FX_AMOUNT_MISMATCH: "El valor en pesos de una línea no coincide con su valor en divisa por la tasa de cambio.",
    POSTING_REQUEST_NOT_FAILED: "Solo se puede reintentar una solicitud con error.",
    INVALID_POSTING_PAYLOAD: "El asiento enviado por el módulo no se pudo leer.",
    FISCAL_YEAR_CLOSED: "El año fiscal está cerrado. Ábrelo de nuevo desde Períodos Contables si necesitas contabilizar en él.",
    ACCOUNTING_PERIOD_CLOSED: "El período contable de esa fecha está cerrado. Ábrelo de nuevo desde Períodos Contables si necesitas contabilizar en él.",
    PERIOD_ALREADY_CLOSED: "Ese mes ya está cerrado. Reábrelo primero desde Períodos Contables si necesitas corregir la fecha o las notas de cierre.",
    PERIOD_DATE_REQUIRED: "La fecha es obligatoria.",
    INVALID_YEAR: "El año no es válido.",
    INVALID_MONTH: "El mes no es válido.",
    MONTHS_NOT_CLOSED_BEFORE_YEAR_END: "No se puede cerrar el año fiscal: primero debes cerrar individualmente todos los meses de enero a noviembre.",
    // Cierre de Año (AccountingPeriodService.closeYear/reopenYear) -- NEW (2026-10-03)
    GAIN_LOSS_ACCOUNTS_MUST_DIFFER: "La cuenta de Ganancia y la de Pérdida deben ser diferentes.",
    CLOSING_ACCOUNT_REQUIRED: "Debes seleccionar la cuenta de Ganancia y la cuenta de Pérdida.",
    INVALID_CLOSING_ACCOUNT: "La cuenta seleccionada no es válida. Debe ser una cuenta de movimiento de Patrimonio (clase 3) de esta compañía.",
    CLOSING_ACCOUNT_CANNOT_REQUIRE_DIMENSIONS: "La cuenta elegida no puede exigir Tercero ni Centro de Costo: la línea de cierre contra ella siempre es consolidada.",
    RESULT_ACCOUNTS_MISSING_THIRD_PARTY_OR_COST_CENTER: "No se puede cerrar el año automáticamente: hay cuentas de resultado que exigen Tercero o Centro de Costo con movimientos que no lo tienen. Corrige esos movimientos antes de cerrar.",
    PRIOR_YEAR_NOT_CLOSED: "No se puede cerrar este año: el año anterior debe cerrarse primero.",
    NEXT_YEAR_MUST_BE_OPEN_BEFORE_REOPEN: "No se puede reabrir este año porque el año siguiente todavía está cerrado. Reabre primero el año siguiente.",
    // Multiempresa Fase 1/2 (UserSessionController.switchCompany) -- the
    // authenticated user tried to switch into a company they have no
    // UserRole for, or their account is temporarily locked.
    NO_ACCESS_TO_COMPANY: "No tienes acceso a la empresa seleccionada.",
    ACCOUNT_LOCKED: "Tu cuenta está bloqueada temporalmente por varios intentos fallidos. Inténtalo de nuevo en 15 minutos.",
    INVALID_CREDENTIALS: "Correo o contraseña incorrectos.",
    // B1 (2026-11-25): login en dos pasos.
    NO_ACTIVE_COMPANIES: "Tu usuario no tiene empresas activas. Contacta al administrador de tu empresa.",
    LOGIN_SESSION_EXPIRED: "Pasó demasiado tiempo para elegir la empresa. Ingresa de nuevo tu contraseña.",
    NETWORK_ERROR: "No se pudo conectar con el servidor. Verifica tu conexión e inténtalo de nuevo.",
    SERVER_UNAVAILABLE: "El servidor respondió con un error al consultar tus empresas. Inténtalo de nuevo en un momento.",
    // Multiempresa Fase 3 (UserManagementController/UserManagementService).
    PASSWORD_TOO_SHORT: "La contraseña debe tener al menos 6 caracteres.",
    ROLE_NOT_IN_COMPANY: "El rol seleccionado no pertenece a esta empresa.",
    // Auditoría pre-producción 2026-11-02
    ACCESS_DENIED: "No tienes permisos para realizar esta acción. Solicítala a un administrador de la empresa.",
    TOO_MANY_REQUESTS: "Demasiados intentos. Espera un minuto e inténtalo de nuevo.",
    USER_SHARED_WITH_OTHER_COMPANIES: "Este usuario también trabaja en otras empresas: solo él puede cambiar sus datos o su contraseña. Puedes retirarle el acceso a esta empresa.",
    ACCESS_REVOKED: "Tu acceso a esta empresa fue retirado o desactivado. Inicia sesión de nuevo.",
    MISSING_TENANT_CONTEXT: "Tu sesión no es válida. Inicia sesión de nuevo.",
    INVALID_TENANT: "La empresa de tu sesión no existe. Inicia sesión de nuevo.",
    DATA_ACCESS_ERROR: "No se pudo guardar la información por un error de datos. Si persiste, contacta a soporte.",
    CANNOT_DEACTIVATE_OWN_ACCOUNT: "No puedes desactivar tu propia cuenta.",
    CANNOT_REVOKE_OWN_ACCESS: "No puedes retirarte a ti mismo de esta empresa.",
    NAME_REQUIRED_FOR_NEW_USER: "Nombre y apellido son obligatorios para una persona nueva.",
    // Fase 4 (Importar PUC Estandar).
    NO_CHART_TEMPLATE_SELECTED: "Selecciona una plantilla de PUC (Comercial o Solidario) antes de importar.",
    CHART_TEMPLATE_MISMATCH: "La empresa ya tiene configurada otra plantilla de PUC distinta a la seleccionada.",
    CHART_OF_ACCOUNTS_NOT_EMPTY: "El Plan de Cuentas ya tiene cuentas registradas. La importacion solo esta disponible con el plan vacio.",
    TEMPLATE_INTEGRITY_GAP: "La plantilla de PUC tiene un problema de integridad (codigos sin su grupo padre o con longitud invalida) y la importacion fue cancelada. Contacta a soporte para revisar los datos de la plantilla.",
    TEMPLATE_UNMAPPED_GROUP: "Un grupo de la plantilla de PUC no tiene una categoria configurada y la importacion fue cancelada. Contacta a soporte para completar la configuracion.",
    IMPORT_PUC_UNRESOLVED_PARENT: "Ocurrio un problema interno importando el PUC estandar. Intenta de nuevo o contacta soporte.",
    // Importador de PUC legado SIEWIN (2026-10-31). SIEWIN_IMPORT_INTEGRITY_GAP
    // normally never reaches this generic lookup -- ChartOfAccountPage.jsx
    // reads its structured details (error.response.data.data) directly and
    // renders the per-violation lists instead. This label is just the
    // fallback for any other place that error code might surface.
    SIEWIN_IMPORT_INTEGRITY_GAP: "El archivo SIEWIN tiene problemas de datos que impiden la importacion. Revisa el detalle mostrado en el formulario.",
    SIEWIN_EMPTY_FILE: "El archivo no contiene filas para importar.",
    SIEWIN_UNMAPPED_GROUP: "Un grupo del archivo SIEWIN no tiene una categoria configurada. Contacta a soporte para completar la configuracion.",
    COMPANY_NOT_FOUND: "No se encontro la compania de la sesion actual.",
    // Importador de Terceros legado SIEWIN (2026-11-01).
    // SIEWIN_THIRD_PARTY_INTEGRITY_GAP normally never reaches this generic
    // lookup -- ThirdPartyPage.jsx reads its structured details
    // (error.response.data.data) directly and renders the per-violation
    // lists instead, same pattern as the PUC importer. This label is just
    // the fallback for any other place that error code might surface.
    SIEWIN_THIRD_PARTY_INTEGRITY_GAP: "El archivo de terceros SIEWIN tiene problemas de datos que impiden la importacion. Revisa el detalle mostrado en el formulario.",
    // Migracion de saldos de apertura SIEWIN (2026-11-12). Varios de
    // estos codigos normalmente nunca llegan a este lookup generico --
    // OpeningBalanceImportPage.jsx lee el detalle estructurado
    // (error.response.data.data) directamente para
    // SIEWIN_BALANCE_IMPORT_INTEGRITY_GAP y SIEWIN_BALANCE_OUT_OF_BALANCE,
    // mismo patron que los otros importadores SIEWIN. Estas etiquetas son
    // el respaldo por si ese codigo aparece en otro lugar.
    SIEWIN_BALANCE_MISSING_YEAR: "Debes indicar el ano de cierre que estas migrando.",
    SIEWIN_BALANCE_EMPTY_FILE: "El archivo no contiene filas para importar.",
    SIEWIN_BALANCE_IMPORT_INTEGRITY_GAP: "El archivo de saldos SIEWIN tiene problemas de datos que impiden la importacion. Revisa el detalle mostrado en el formulario.",
    SIEWIN_BALANCE_OUT_OF_BALANCE: "Los subtotales del archivo no cuadran contra las cuentas recalculadas. Revisa el detalle mostrado en el formulario.",
    SIEWIN_BALANCE_CLOSING_ACCOUNTS_NOT_CONFIGURED: "Falta configurar las cuentas de cierre de la compañía (cuenta de ganancia y cuenta de pérdida). Son las cuentas donde se registra el resultado del ejercicio. Ve a Administración > Períodos Contables, elígelas y guarda. Al volver aquí el archivo seguirá cargado.",
    SIEWIN_BALANCE_NO_LINES_TO_POST: "El archivo no genero ninguna linea de apertura con saldo. Revisa el archivo.",
    SIEWIN_BALANCE_MULTIPLE_OPENING_ENTRIES_FOUND: "Existe mas de un comprobante de apertura vivo para esta compania. Contacta a soporte antes de continuar.",
    // Certificados de Retencion (2026-11-07): validaciones del
    // backend en WithholdingCertificateService/LegalDocumentTemplateService.
    TAX_TYPE_REQUIRED: "Selecciona un tipo de impuesto.",
    THIRD_PARTY_REQUIRED: "Selecciona un tercero.",
    THIRD_PARTY_NOT_FOUND: "No se encontro el tercero seleccionado.",
    NO_RETENTION_MOVEMENTS: "No hay movimientos de retencion para los filtros seleccionados.",
    INVALID_TAX_YEAR: "El ano gravable no es valido.",
    UNKNOWN_TEMPLATE_KEY: "La plantilla solicitada no existe.",
    // Datos de la Empresa (2026-11-09): validaciones del backend en
    // CompanyService.updateSignatureSettings().
    INVALID_LOGO_FORMAT: "El logo debe ser una imagen valida (PNG o JPG).",
    LOGO_TOO_LARGE: "La imagen del logo pesa demasiado.",
    // Facturación electrónica (FE, 2026-12-29)
    BILLING_ALREADY_ACCEPTED: "La DIAN ya aceptó este documento.",
    BILLING_CERTIFICATE_EXPIRED: "El certificado digital está vencido.",
    BILLING_CERTIFICATE_FILE: "Archivo de certificado vacío o demasiado grande.",
    BILLING_CERTIFICATE_MISSING: "La empresa no tiene certificado digital activo.",
    BILLING_CERTIFICATE_NIT_MISMATCH: "El certificado no está a nombre del NIT de la empresa.",
    BILLING_CITY_MISSING: "Falta la ciudad de la empresa o del cliente.",
    BILLING_CITY_UNKNOWN: "La ciudad no está en la tabla de municipios de la DIAN.",
    BILLING_CUSTOMER_DOC_MISSING: "El cliente no tiene tipo y número de documento.",
    BILLING_CUSTOMER_DV_MISSING: "El cliente con NIT no tiene dígito de verificación.",
    BILLING_CUSTOMER_MISSING: "Cliente no encontrado.",
    BILLING_DOCUMENT_NOT_FOUND: "Documento no encontrado.",
    BILLING_ENV_CHANGE_ENABLED: "Desactive la facturación antes de cambiar de ambiente.",
    BILLING_FILE_COUNTER_EXHAUSTED: "Se agotó el consecutivo de archivos de la DIAN del año.",
    BILLING_FORBIDDEN: "El dato no pertenece a la empresa actual.",
    BILLING_ISSUER_NIT_MISSING: "La empresa no tiene NIT con dígito de verificación.",
    BILLING_ISSUER_TAX_LEVEL_MISSING: "Faltan las responsabilidades fiscales del emisor (RUT casilla 53).",
    BILLING_KIND_NOT_SUPPORTED: "Por ahora solo se envían facturas de venta.",
    BILLING_NOT_CONFIGURED: "La empresa no tiene configurada la facturación electrónica.",
    BILLING_NOT_ENABLED: "La facturación electrónica no está activa para la empresa.",
    TEST_SET_NOT_AVAILABLE: "El set de pruebas solo está disponible en habilitación con TestSetId.",
    TEST_SET_CUSTOMER_REQUIRED: "Seleccione el cliente de prueba.",
    TEST_SET_PRICE_INVALID: "El valor de la factura de prueba debe ser mayor que cero.",
    TEST_SET_REFRESH_TOO_MANY: "Consulte máximo 5 documentos por vez.",
    BILLING_NOT_ISSUED: "El documento no ha sido emitido.",
    BILLING_NOT_SIGNED: "El documento no está firmado.",
    BILLING_NO_LINES: "La factura no tiene líneas.",
    BILLING_NO_TRACK_ID: "El documento no tiene envíos pendientes de respuesta.",
    BILLING_PIN_MISSING: "Falta el PIN del software.",
    BILLING_RESOLUTION_DATES: "La vigencia inicial no puede ser posterior a la final.",
    BILLING_RESOLUTION_EXPIRED: "La resolución ya está vencida.",
    BILLING_RESOLUTION_MISSING: "Falta una resolución de factura activa con clave técnica.",
    BILLING_RESOLUTION_NOT_FOUND: "Resolución no encontrada.",
    BILLING_RESOLUTION_OVERLAP: "El rango se cruza con otra resolución del mismo tipo y prefijo.",
    BILLING_RESOLUTION_RANGE: "El rango inicial no puede ser mayor que el final.",
    BILLING_SECRET_UNAVAILABLE: "Falta o no se pudo leer un dato secreto de facturación (PIN, certificado o clave técnica). Configúrelo de nuevo.",
    BILLING_SOFTWARE_ID_MISSING: "Falta el identificador del software (Software ID).",
    BILLING_TAX_LEVEL_UNKNOWN: "Responsabilidad fiscal desconocida.",
    BILLING_TECHNICAL_KEY_MISSING: "Falta la clave técnica de la resolución.",
    BILLING_TEST_SET_MISSING: "Falta el TestSetId de habilitación.",
    NUMBERING_RESOLUTION_EXHAUSTED: "No hay una resolución de numeración vigente para este tipo y prefijo. Registre la siguiente resolución antes de emitir.",
    NUMBERING_RESOLUTION_NOT_YET_VALID: "La resolución de numeración aún no está vigente.",
    NUMBERING_PREFIX_REQUIRED: "Hay varias resoluciones activas: indique el prefijo.",
    SALES_ACCOUNT_INVALID: "La cuenta de ingreso debe ser de movimiento, activa y de esta empresa.",
    SALES_CUSTOMER_NOT_FOUND: "El cliente no existe en esta empresa.",
    SALES_DOCUMENT_KIND_INVALID: "Tipo de documento no válido.",
    SALES_DOCUMENT_NOT_DRAFT: "El documento ya fue emitido y no se puede modificar.",
    SALES_DOCUMENT_NOT_FOUND: "Documento no encontrado.",
    SALES_DUE_DATE_REQUIRED: "Una venta a crédito exige fecha de vencimiento.",
    SALES_LINE_DESCRIPTION_REQUIRED: "Cada línea necesita una descripción o un producto.",
    SALES_LINE_DISCOUNT_INVALID: "El descuento de una línea no es válido.",
    SALES_LINE_PRICE_INVALID: "El precio de una línea no es válido.",
    SALES_LINE_QUANTITY_INVALID: "La cantidad de una línea debe ser mayor que cero.",
    SALES_NO_LINES: "El documento debe tener al menos una línea.",
    SALES_PRODUCT_NOT_FOUND: "Producto no encontrado en esta empresa.",
    SALES_REFERENCE_INVALID: "Una nota solo puede referenciar una factura emitida.",
    SALES_REFERENCE_NOT_ALLOWED: "Una factura no referencia otro documento.",
    SALES_REFERENCE_NOT_FOUND: "El documento referenciado no existe en esta empresa.",
    SALES_TAX_INACTIVE: "El impuesto está inactivo.",
    SALES_TAX_NOT_ALLOWED: "Las retenciones no van en las líneas; regístrelas como retención informativa.",
    SALES_TAX_NOT_FOUND: "Impuesto no encontrado en esta empresa.",
    SALES_TAX_WITHOUT_DIAN_CODE: "El impuesto no tiene código DIAN.",
    SALES_TOTAL_NOT_POSITIVE: "El total del documento debe ser mayor que cero.",
    SALES_WITHHOLDING_INVALID: "Solo un impuesto de categoría Retención puede ir como retención.",
  },
  en: {
    DUPLICATE_VALUE: "A record with this value already exists. Check the code or identifier.",
    FK_CONSTRAINT: "This action can't be completed because the record is linked to other data.",
    REQUIRED_FIELD_MISSING: "A required field is missing.",
    DATA_INTEGRITY_VIOLATION: "The request couldn't be processed due to a data inconsistency.",
    PARENT_ALLOWS_MOVEMENT: "Can't add a sub-center: the parent center allows movement.",
    HAS_CHILDREN_CANNOT_POST: "This record has sub-accounts or child centers and can't allow direct postings/movements.",
    POSTING_ACCOUNT_HAS_MOVEMENTS: "Can't remove \"Posting Account\" status because this account already has journal entry movements recorded.",
    REQUIRES_THIRD_PARTY_HAS_MOVEMENTS: "Can't remove \"Requires Third Party\" because this account already has journal entry movements recorded.",
    REQUIRES_COST_CENTER_HAS_MOVEMENTS: "Can't remove \"Requires Cost Center\" because this account already has journal entry movements recorded.",
    PARENT_IS_POSTING_ACCOUNT: "The parent record is a posting account/center and can't have children.",
    PARENT_POSTING_HAS_MOVEMENTS: "The parent account already has movements recorded: it can't become a group account to receive sub-accounts.",
    PARENT_POSTING_HAS_TAX: "The parent account is linked to a tax: it can't become a group account to receive sub-accounts.",
    CHART_ENTITY_TYPE_REQUIRED: "Choose the company's entity type (it defines the capital account).",
    CHART_SECTOR_REQUIRED: "Check at least one economic sector for the company.",
    CHART_PACKAGE_UNKNOWN: "One of the chosen account packages does not exist for this chart of accounts.",
    CATEGORY_CLASS_MISMATCH: "The selected category doesn't belong to the chosen account class.",
    FINANCIAL_STATEMENT_CLASS_MISMATCH: "The selected financial statement doesn't match the chosen account class (Asset/Liability/Equity belongs on the Balance Sheet; Revenue/Expense/Cost belongs on the Income Statement).",
    CODE_IMMUTABLE: "The code can't be changed once the record is created.",
    SELF_PARENT_NOT_ALLOWED: "A record can't be its own parent.",
    CIRCULAR_REFERENCE: "Circular reference detected — can't move the record under one of its own descendants.",
    ACCOUNT_NOT_POSTING_ACCOUNT: "The selected account is not a posting account.",
    ACCOUNT_INACTIVE: "The selected account is inactive.",
    CONSECUTIVE_CANNOT_DECREASE: "Can't assign a consecutive number lower than the current one.",
    PARENT_INACTIVE_CANNOT_ACTIVATE: "Can't activate this account because its parent account is inactive. Activate the parent first.",
    ACCOUNT_HAS_ACTIVE_CHILDREN: "Can't deactivate this account because it has active sub-accounts. Deactivate them first.",
    POSTING_ACCOUNT_CODE_TOO_SHORT: "Posting accounts require at least 6 digits.",
    ROOT_ACCOUNT_CODE_INVALID_LENGTH: "Root accounts must have exactly 1 digit.",
    CHILD_CODE_MUST_START_WITH_PARENT: "The sub-account code must start with the parent account's code.",
    INVALID_CODE_STRUCTURE: "The code structure isn't valid for the selected hierarchy level.",
    PARENT_CLASS_MISMATCH: "The parent account belongs to a different account class — sub-accounts must share the same class.",
    HAS_ACCOUNTING_MOVEMENTS_CANNOT_DEACTIVATE: "Can't deactivate this third party because it has accounting movements. Contact your administrator if you need to archive it.",
    DOCUMENT_NUMBER_TOO_LONG: "The document number is too long to calculate the verification digit (max 15 digits).",
    BUSINESS_NAME_REQUIRED: "Business name is required for legal entities.",
    NAMES_REQUIRED_FOR_NATURAL: "First and last name are required for natural persons.",
    INVALID_COST_CENTER: "The selected cost center is invalid, doesn't belong to the company, or doesn't allow movements.",
    THIRD_PARTY_INACTIVE: "The selected third party is inactive and can't be used in this voucher. Activate it in Third Parties or pick another one.",
    ENTRY_ANNULLED_IMMUTABLE: "Can't edit an annulled journal entry. Its financial effect has already been neutralized.",
    ENTRY_INACTIVE_IMMUTABLE: "Can't modify an inactive journal entry.",
    CLOSING_ENTRY_IMMUTABLE: "A year-end closing entry can't be edited.",
    CLOSING_DOC_TYPE_RESERVED: "The CIERRE document type is reserved for the automatic year-end closing and can't be used for manual entries.",
    OPENING_DOC_TYPE_RESERVED: "The APERTURA document type is reserved for the SIEWIN opening-balance migration and can't be used for manual entries. To adjust opening balances, edit the existing opening entry.",
    REVERSAL_DOC_TYPE_RESERVED: "The ANULACION document type is reserved for the reverse entries the system creates when a document is annulled; it can't be used for manual entries.",
    DOCUMENT_TYPE_CODE_RESERVED: "The codes CIERRE, APERTURA and ANULACION are reserved for the document types the system creates. Use another code.",
    SYSTEM_DOCUMENT_TYPE_CODE_LOCKED: "The system uses this document type: you can change its name and other data, but not its code.",
    FISCAL_YEAR_ALREADY_CLOSED: "That fiscal year is already closed. To close it again, use Reopen Year first.",
    ENTRY_FROM_MODULE_IMMUTABLE: "Another module (for example, invoicing) posted this entry from one of its documents. It can only be changed or annulled from that module.",
    REVERSAL_ENTRY_IMMUTABLE: "This document is the reverse of an annulment: it cannot be edited, duplicated or annulled.",
    ENTRY_ALREADY_ANNULLED: "This journal entry is already annulled.",
    ENTRY_MODIFIED_BY_OTHER_USER: "Another user saved changes to this entry while you were editing it. Go back to the list, open it again and redo your correction.",
    CONCURRENT_MODIFICATION: "Another user changed this record at the same time. Reload the screen and try again.",
    INVALID_IDEMPOTENCY_KEY: "Invalid request (idempotency key). Reload the screen and try again.",
    ITEM_HAS_BOTH_DEBIT_AND_CREDIT: "Each entry line must have a debit OR a credit, not both.",
    ITEM_MISSING_DEBIT_OR_CREDIT: "Each entry line must have a debit or a credit.",
    ENTRY_DATE_REQUIRED: "The entry date is required.",
    ENTRY_DATE_IN_FUTURE: "The entry date cannot be in the future.",
    // Accounting-period lock (AccountingPeriodService) -- blocks posting/editing
    // once a month or fiscal year has been explicitly closed.
    TAX_RATE_CHANGE_NEEDS_NEW_RATE: "The rate is not changed by editing the tax: use \"New rate from\" so the history is kept.",
    TAX_RATE_START_NOT_AFTER_CURRENT: "The new rate must start after the date the current rate started.",
    INVALID_FISCAL_RESPONSIBILITY: "That fiscal responsibility does not belong to the country of the third party's city.",
    ROLE_SYSTEM_LOCKED: "Standard profiles cannot be changed; duplicate it to make your own.",
    COMPANY_TAX_ID_TAKEN: "A company with that NIT already exists.",
    COMPANY_TAX_ID_INVALID: "The NIT must have digits.",
    COMPANY_TENANT_ID_TAKEN: "That company identifier is already in use; choose another.",
    COMPANY_TENANT_ID_INVALID: "The identifier needs at least 3 letters or digits.",
    ROLE_IN_USE: "The profile is assigned to users; remove it from them first.",
    ROLE_NAME_TAKEN: "A profile with that name already exists.",
    ROLE_NAME_REQUIRED: "Enter the profile name.",
    INVALID_PERMISSION: "One of the permissions does not exist.",
    FISCAL_RESPONSIBILITY_NOT_APPLICABLE_ALONE: "“R-99-PN Not applicable” cannot be combined with other responsibilities.",
    ADDRESS_CITY_REQUIRED: "The billing or shipping address needs a city.",
    DIAN_TAX_CODE_REQUIRED: "Choose the DIAN tax code of this tax.",
    INVALID_DIAN_TAX_CODE: "The DIAN tax code is not valid.",
    INVALID_CURRENCY: "A line's currency is not a valid code (ISO 4217, e.g. USD).",
    FX_AMOUNT_AND_RATE_REQUIRED: "A foreign-currency line needs its amount in that currency and the exchange rate.",
    FX_NOT_ALLOWED_IN_FUNCTIONAL_CURRENCY: "A line in the functional currency has no foreign amount or rate.",
    FX_AMOUNT_MISMATCH: "A line's amount in pesos does not match its foreign amount times the exchange rate.",
    POSTING_REQUEST_NOT_FAILED: "Only a failed request can be retried.",
    INVALID_POSTING_PAYLOAD: "The entry sent by the module could not be read.",
    FISCAL_YEAR_CLOSED: "The fiscal year is closed. Reopen it from Accounting Periods if you need to post to it.",
    ACCOUNTING_PERIOD_CLOSED: "The accounting period for that date is closed. Reopen it from Accounting Periods if you need to post to it.",
    PERIOD_ALREADY_CLOSED: "That month is already closed. Reopen it first from Accounting Periods if you need to correct the closing date or notes.",
    PERIOD_DATE_REQUIRED: "The date is required.",
    INVALID_YEAR: "The year is not valid.",
    INVALID_MONTH: "The month is not valid.",
    MONTHS_NOT_CLOSED_BEFORE_YEAR_END: "Can't close the fiscal year: every month from January to November must be closed individually first.",
    // Cierre de Año (AccountingPeriodService.closeYear/reopenYear) -- NEW (2026-10-03)
    GAIN_LOSS_ACCOUNTS_MUST_DIFFER: "The Gain and Loss accounts must be different.",
    CLOSING_ACCOUNT_REQUIRED: "You must select both the Gain account and the Loss account.",
    INVALID_CLOSING_ACCOUNT: "The selected account isn't valid. It must be a posting Equity account (class 3) belonging to this company.",
    CLOSING_ACCOUNT_CANNOT_REQUIRE_DIMENSIONS: "The chosen account can't require a Third Party or Cost Center: its closing line is always a single consolidated amount.",
    RESULT_ACCOUNTS_MISSING_THIRD_PARTY_OR_COST_CENTER: "Can't close the year automatically: some result accounts require a Third Party or Cost Center and have movements missing one. Fix those movements before closing.",
    PRIOR_YEAR_NOT_CLOSED: "Can't close this year: the prior year must be closed first.",
    NEXT_YEAR_MUST_BE_OPEN_BEFORE_REOPEN: "Can't reopen this year because the following year is still closed. Reopen the following year first.",
    NO_ACCESS_TO_COMPANY: "You don't have access to the selected company.",
    ACCOUNT_LOCKED: "Your account is temporarily locked after several failed attempts. Try again in 15 minutes.",
    INVALID_CREDENTIALS: "Incorrect email or password.",
    NO_ACTIVE_COMPANIES: "Your user has no active companies. Contact your company's administrator.",
    LOGIN_SESSION_EXPIRED: "Too much time passed to choose the company. Enter your password again.",
    NETWORK_ERROR: "Could not reach the server. Check your connection and try again.",
    SERVER_UNAVAILABLE: "The server returned an error while loading your companies. Try again in a moment.",
    PASSWORD_TOO_SHORT: "Password must be at least 6 characters.",
    ROLE_NOT_IN_COMPANY: "The selected role doesn't belong to this company.",
    // Pre-production audit 2026-11-02
    ACCESS_DENIED: "You don't have permission to do this. Ask a company administrator.",
    TOO_MANY_REQUESTS: "Too many attempts. Wait a minute and try again.",
    USER_SHARED_WITH_OTHER_COMPANIES: "This user also works for other companies: only they can change their details or password. You can remove their access to this company.",
    ACCESS_REVOKED: "Your access to this company was revoked or deactivated. Please sign in again.",
    MISSING_TENANT_CONTEXT: "Your session is not valid. Please sign in again.",
    INVALID_TENANT: "Your session's company no longer exists. Please sign in again.",
    DATA_ACCESS_ERROR: "The data could not be saved because of a data error. If it persists, contact support.",
    CANNOT_DEACTIVATE_OWN_ACCOUNT: "You can't deactivate your own account.",
    CANNOT_REVOKE_OWN_ACCESS: "You can't remove yourself from this company.",
    NAME_REQUIRED_FOR_NEW_USER: "First and last name are required for a new person.",
    // Phase 4 (Import Standard Chart of Accounts).
    NO_CHART_TEMPLATE_SELECTED: "Select a chart-of-accounts template (Comercial or Solidario) before importing.",
    CHART_TEMPLATE_MISMATCH: "This company already has a different chart-of-accounts template configured.",
    CHART_OF_ACCOUNTS_NOT_EMPTY: "The Chart of Accounts already has accounts. Importing is only available when it's empty.",
    TEMPLATE_INTEGRITY_GAP: "The chart-of-accounts template has an integrity problem (codes missing their parent group, or with an invalid length) and the import was cancelled. Contact support to review the template data.",
    TEMPLATE_UNMAPPED_GROUP: "A group in the chart-of-accounts template has no category configured and the import was cancelled. Contact support to complete the configuration.",
    IMPORT_PUC_UNRESOLVED_PARENT: "An internal problem occurred while importing the standard chart of accounts. Try again or contact support.",
    // SIEWIN legacy PUC importer (2026-10-31). SIEWIN_IMPORT_INTEGRITY_GAP
    // normally never reaches this generic lookup -- ChartOfAccountPage.jsx
    // reads its structured details (error.response.data.data) directly and
    // renders the per-violation lists instead. This label is just the
    // fallback for any other place that error code might surface.
    SIEWIN_IMPORT_INTEGRITY_GAP: "The SIEWIN file has data problems that prevent importing. Review the detail shown in the form.",
    SIEWIN_EMPTY_FILE: "The file has no rows to import.",
    SIEWIN_UNMAPPED_GROUP: "A group in the SIEWIN file has no category configured. Contact support to complete the configuration.",
    COMPANY_NOT_FOUND: "The current session's company could not be found.",
    // SIEWIN legacy Third Party importer (2026-11-01). Same fallback-only
    // note as SIEWIN_IMPORT_INTEGRITY_GAP above.
    SIEWIN_THIRD_PARTY_INTEGRITY_GAP: "The SIEWIN third-party file has data problems that prevent importing. Review the detail shown in the form.",
    // SIEWIN opening-balance migration (2026-11-12). Several of these
    // codes normally never reach this generic lookup --
    // OpeningBalanceImportPage.jsx reads the structured detail
    // (error.response.data.data) directly for
    // SIEWIN_BALANCE_IMPORT_INTEGRITY_GAP and SIEWIN_BALANCE_OUT_OF_BALANCE,
    // same pattern as the other SIEWIN importers. These labels are just
    // the fallback for any other place that error code might surface.
    SIEWIN_BALANCE_MISSING_YEAR: "You must indicate the closing year being migrated.",
    SIEWIN_BALANCE_EMPTY_FILE: "The file has no rows to import.",
    SIEWIN_BALANCE_IMPORT_INTEGRITY_GAP: "The SIEWIN balance file has data problems that prevent importing. Review the detail shown in the form.",
    SIEWIN_BALANCE_OUT_OF_BALANCE: "The file's subtotals don't match the recalculated accounts. Review the detail shown in the form.",
    SIEWIN_BALANCE_CLOSING_ACCOUNTS_NOT_CONFIGURED: "The company's closing accounts (gain account and loss account) are not configured. They receive the result of the year. Go to Administration > Accounting Periods, choose them and save. When you come back, the file will still be loaded.",
    SIEWIN_BALANCE_NO_LINES_TO_POST: "The file produced no opening-balance line with a balance. Review the file.",
    SIEWIN_BALANCE_MULTIPLE_OPENING_ENTRIES_FOUND: "There is more than one live opening-balance entry for this company. Contact support before continuing.",
    // Withholding Certificates (2026-11-07): backend validations in
    // WithholdingCertificateService/LegalDocumentTemplateService.
    TAX_TYPE_REQUIRED: "Select a tax type.",
    THIRD_PARTY_REQUIRED: "Select a third party.",
    THIRD_PARTY_NOT_FOUND: "The selected third party could not be found.",
    NO_RETENTION_MOVEMENTS: "No withholding movements found for the selected filters.",
    INVALID_TAX_YEAR: "The tax year is not valid.",
    UNKNOWN_TEMPLATE_KEY: "The requested template does not exist.",
    // Company Data (2026-11-09): backend validations in
    // CompanyService.updateSignatureSettings().
    INVALID_LOGO_FORMAT: "The logo must be a valid image (PNG or JPG).",
    LOGO_TOO_LARGE: "The logo image is too large.",
    // Facturación electrónica (FE, 2026-12-29)
    BILLING_ALREADY_ACCEPTED: "The DIAN already accepted this document.",
    BILLING_CERTIFICATE_EXPIRED: "The digital certificate has expired.",
    BILLING_CERTIFICATE_FILE: "Certificate file empty or too large.",
    BILLING_CERTIFICATE_MISSING: "The company has no active digital certificate.",
    BILLING_CERTIFICATE_NIT_MISMATCH: "The certificate is not issued to the company's NIT.",
    BILLING_CITY_MISSING: "The company or customer city is missing.",
    BILLING_CITY_UNKNOWN: "The city is not in the DIAN municipality table.",
    BILLING_CUSTOMER_DOC_MISSING: "The customer has no document type and number.",
    BILLING_CUSTOMER_DV_MISSING: "The NIT customer has no verification digit.",
    BILLING_CUSTOMER_MISSING: "Customer not found.",
    BILLING_DOCUMENT_NOT_FOUND: "Document not found.",
    BILLING_ENV_CHANGE_ENABLED: "Disable invoicing before changing the environment.",
    BILLING_FILE_COUNTER_EXHAUSTED: "The yearly DIAN file counter is exhausted.",
    BILLING_FORBIDDEN: "The data does not belong to the current company.",
    BILLING_ISSUER_NIT_MISSING: "The company has no NIT with verification digit.",
    BILLING_ISSUER_TAX_LEVEL_MISSING: "The issuer fiscal responsibilities (RUT box 53) are missing.",
    BILLING_KIND_NOT_SUPPORTED: "Only sales invoices are sent for now.",
    BILLING_NOT_CONFIGURED: "The company has not configured electronic invoicing.",
    BILLING_NOT_ENABLED: "Electronic invoicing is not enabled for the company.",
    TEST_SET_NOT_AVAILABLE: "The test set is only available in habilitación with a TestSetId.",
    TEST_SET_CUSTOMER_REQUIRED: "Select the test customer.",
    TEST_SET_PRICE_INVALID: "The test invoice amount must be greater than zero.",
    TEST_SET_REFRESH_TOO_MANY: "Check at most 5 documents at a time.",
    BILLING_NOT_ISSUED: "The document has not been issued.",
    BILLING_NOT_SIGNED: "The document is not signed.",
    BILLING_NO_LINES: "The invoice has no lines.",
    BILLING_NO_TRACK_ID: "The document has no submission waiting for an answer.",
    BILLING_PIN_MISSING: "The software PIN is missing.",
    BILLING_RESOLUTION_DATES: "The start date cannot be after the end date.",
    BILLING_RESOLUTION_EXPIRED: "The resolution has already expired.",
    BILLING_RESOLUTION_MISSING: "An active invoice resolution with technical key is missing.",
    BILLING_RESOLUTION_NOT_FOUND: "Resolution not found.",
    BILLING_RESOLUTION_OVERLAP: "The range overlaps another resolution of the same type and prefix.",
    BILLING_RESOLUTION_RANGE: "The range start cannot be greater than its end.",
    BILLING_SECRET_UNAVAILABLE: "A billing secret (PIN, certificate or technical key) is missing or unreadable. Configure it again.",
    BILLING_SOFTWARE_ID_MISSING: "The Software ID is missing.",
    BILLING_TAX_LEVEL_UNKNOWN: "Unknown fiscal responsibility.",
    BILLING_TECHNICAL_KEY_MISSING: "The resolution technical key is missing.",
    BILLING_TEST_SET_MISSING: "The habilitación TestSetId is missing.",
    NUMBERING_RESOLUTION_EXHAUSTED: "There is no numbering resolution in force for this type and prefix. Register the next resolution before issuing.",
    NUMBERING_RESOLUTION_NOT_YET_VALID: "The numbering resolution is not in force yet.",
    NUMBERING_PREFIX_REQUIRED: "Several resolutions are active: indicate the prefix.",
    SALES_ACCOUNT_INVALID: "The revenue account must be a posting, active account of this company.",
    SALES_CUSTOMER_NOT_FOUND: "The customer does not exist in this company.",
    SALES_DOCUMENT_KIND_INVALID: "Invalid document type.",
    SALES_DOCUMENT_NOT_DRAFT: "The document was already issued and cannot be changed.",
    SALES_DOCUMENT_NOT_FOUND: "Document not found.",
    SALES_DUE_DATE_REQUIRED: "A credit sale requires a due date.",
    SALES_LINE_DESCRIPTION_REQUIRED: "Each line needs a description or a product.",
    SALES_LINE_DISCOUNT_INVALID: "A line discount is not valid.",
    SALES_LINE_PRICE_INVALID: "A line price is not valid.",
    SALES_LINE_QUANTITY_INVALID: "A line quantity must be greater than zero.",
    SALES_NO_LINES: "The document needs at least one line.",
    SALES_PRODUCT_NOT_FOUND: "Product not found in this company.",
    SALES_REFERENCE_INVALID: "A note can only reference an issued invoice.",
    SALES_REFERENCE_NOT_ALLOWED: "An invoice does not reference another document.",
    SALES_REFERENCE_NOT_FOUND: "The referenced document does not exist in this company.",
    SALES_TAX_INACTIVE: "The tax is inactive.",
    SALES_TAX_NOT_ALLOWED: "Withholdings do not go on lines; register them as informative withholdings.",
    SALES_TAX_NOT_FOUND: "Tax not found in this company.",
    SALES_TAX_WITHOUT_DIAN_CODE: "The tax has no DIAN code.",
    SALES_TOTAL_NOT_POSITIVE: "The document total must be greater than zero.",
    SALES_WITHHOLDING_INVALID: "Only a Withholding-category tax can be a withholding.",
  },
};

/**
 * Resolves a user-facing error message for a failed Axios request.
 *
 * Priority:
 *  1. If the backend's `message` field matches a known error CODE
 *     (e.g. "DUPLICATE_VALUE"), return the translated label for the
 *     active language.
 *  2. Otherwise, fall back to whatever raw message the backend sent
 *     (covers validation errors, custom messages, etc. that aren't part
 *     of this fixed code list).
 *  3. If there's no response at all (network error, server down),
 *     fall back to the caller-provided generic message (typically
 *     t.errorConn).
 *
 * @param {*} error - The error caught from an Axios call.
 * @param {"es"|"en"} language - Active UI language.
 * @param {string} fallback - Generic fallback (e.g. t.errorConn).
 */
export function getApiErrorMessage(error, language, fallback) {
  const backendMessage = error?.response?.data?.message;
  const lang = API_ERROR_LABELS[language] ? language : "es";

  if (backendMessage && API_ERROR_LABELS[lang][backendMessage]) {
    return API_ERROR_LABELS[lang][backendMessage];
  }

  return backendMessage || fallback;
}
