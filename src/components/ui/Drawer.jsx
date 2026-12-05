// Drawer.jsx — panel lateral de crear/editar de los catálogos (UI 2026-12-05).
// Patrón maestro-detalle: la tabla queda a la izquierda (visible bajo el velo)
// y el formulario se desliza a la derecha, sin perder el contexto.
//
// Una sola estructura para todas las pantallas:
//   encabezado (título + cerrar) · franja de atajos · [pestañas] ·
//   cuerpo con scroll · pie fijo con las acciones (Guardar / Cancelar).
// Con onSubmit, cuerpo y pie van dentro de un <form>: Enter/Ctrl+Enter de
// useFormKeyboard siguen funcionando igual (el form vive dentro de panelRef).
import PropTypes from "prop-types";
import Button from "./Button";
import { KeyboardHints } from "./tableKit";

const WIDTHS = { md: "max-w-md", lg: "max-w-xl", xl: "max-w-3xl" };

export default function Drawer({
  title, subtitle, onClose, panelRef, hints, toolbar, size = "lg", onSubmit, footer, children,
  closeLabel = "Cerrar", layer = "z-50",
}) {
  const Body = onSubmit ? "form" : "div";
  return (
    <div className={`fixed inset-0 ${layer} flex justify-end`}>
      <div className="absolute inset-0 bg-slate-900/30" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative m-2 flex h-[calc(100%-1rem)] w-full ${WIDTHS[size] || WIDTHS.lg} flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl`}
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 truncate text-sm text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`${closeLabel} (Esc)`}
            title={`${closeLabel} (Esc)`}
            className="-mr-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
            </svg>
          </button>
        </header>

        {hints && (
          <div className="border-b border-slate-200 bg-slate-50 px-6 py-2">
            <KeyboardHints items={hints} />
          </div>
        )}

        {toolbar}

        <Body onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
          {footer && (
            <div className="flex shrink-0 items-center gap-3 border-t border-slate-200 bg-white px-6 py-4">
              {footer}
            </div>
          )}
        </Body>
      </div>
    </div>
  );
}
Drawer.propTypes = {
  title: PropTypes.node.isRequired,
  subtitle: PropTypes.node,
  onClose: PropTypes.func.isRequired,
  panelRef: PropTypes.oneOfType([PropTypes.func, PropTypes.object]),
  hints: PropTypes.arrayOf(PropTypes.arrayOf(PropTypes.string)),
  toolbar: PropTypes.node,
  size: PropTypes.oneOf(["md", "lg", "xl"]),
  onSubmit: PropTypes.func,
  footer: PropTypes.node,
  children: PropTypes.node,
  closeLabel: PropTypes.string,
  layer: PropTypes.string,
};

// Pie estándar de un formulario: acción primaria + Cancelar, como en
// Documentos Contables (botones grandes, alineados a la izquierda).
export function DrawerActions({ submitLabel, cancelLabel, onCancel, loading = false, disabled = false }) {
  return (
    <>
      <Button type="submit" variant="primary" size="lg" loading={loading} disabled={disabled} className="min-w-[8rem]">
        {submitLabel}
      </Button>
      <Button type="button" variant="secondary" size="lg" onClick={onCancel} disabled={loading}>
        {cancelLabel}
      </Button>
    </>
  );
}
DrawerActions.propTypes = {
  submitLabel: PropTypes.node.isRequired,
  cancelLabel: PropTypes.node.isRequired,
  onCancel: PropTypes.func.isRequired,
  loading: PropTypes.bool,
  disabled: PropTypes.bool,
};

// Pestañas del panel (p. ej. Terceros: Básico / Ubicación / Contable), para
// el slot "toolbar" del Drawer. hasError(id) marca con un punto rojo la
// pestaña que tiene un campo con error.
export function DrawerTabs({ tabs, active, onChange, hasError }) {
  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto whitespace-nowrap border-b border-slate-200 px-6">
      {tabs.map((tab) => {
        const selected = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(tab.id)}
            className={`relative -mb-px border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors ${
              selected ? "border-blue-700 text-blue-700" : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {tab.label}
            {hasError?.(tab.id) && (
              <span className="absolute right-0.5 top-1.5 h-2 w-2 rounded-full bg-red-600" aria-hidden="true" />
            )}
          </button>
        );
      })}
    </div>
  );
}
DrawerTabs.propTypes = {
  tabs: PropTypes.arrayOf(PropTypes.shape({ id: PropTypes.string, label: PropTypes.node })).isRequired,
  active: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  hasError: PropTypes.func,
};
