// Toggle.jsx — interruptor (sí/no) común de los formularios (UI 2026-12-05).
// Reemplaza las copias locales de cada catálogo (Toggle, CcToggle). Un solo
// color "encendido" (azul primario), foco visible y texto de ayuda opcional.
// Entrega a onChange el evento del checkbox, igual que un <input>, así los
// handleChange existentes (name/checked) siguen sirviendo.
import PropTypes from "prop-types";

export default function Toggle({ name, checked, onChange, label, hint, disabled = false }) {
  return (
    <div className="flex flex-col gap-1">
      <label className={`flex items-center gap-3 select-none ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}>
        <span className="relative inline-flex shrink-0">
          <input
            type="checkbox"
            name={name}
            checked={Boolean(checked)}
            onChange={onChange}
            disabled={disabled}
            className="peer sr-only"
          />
          <span className={`h-6 w-11 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-blue-700 peer-focus-visible:ring-offset-2 ${checked ? "bg-blue-700" : "bg-slate-300"}`} />
          <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : ""}`} />
        </span>
        <span className="text-sm font-medium text-slate-700">{label}</span>
      </label>
      {hint && <p className="pl-14 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
Toggle.propTypes = {
  name: PropTypes.string,
  checked: PropTypes.bool,
  onChange: PropTypes.func,
  label: PropTypes.node.isRequired,
  hint: PropTypes.node,
  disabled: PropTypes.bool,
};
