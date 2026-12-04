// Acciones por fila compartidas (2026-12-04): extraidas de JournalEntryPage
// para que Periodos Contables (y las pantallas que sigan) tengan la misma
// experiencia que Documentos Contables: una accion visible fija a la derecha
// (data-row-primary: Enter sobre la fila la ejecuta, ver keyboard.js) y el
// resto en el menu (puntos verticales).
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// Row action as an icon (UI 2026-11-21, pedido del usuario: Ver, Editar y
// Duplicar como íconos para descargar la columna de acciones). The label goes
// to aria-label AND title: a bare icon tells nothing to a screen reader, and
// the tooltip is how a mouse user learns what it does. Anular stays as red
// text on purpose: it is the destructive action.
export function RowIconButton({ label, onClick, children, ...rest }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="relative inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
      {...rest}
    >
      {children}
    </button>
  );
}

// Keeps the icons of every row in the same columns when one is not shown.
export function RowIconSlot() {
  return <span className="inline-block h-7 w-7" aria-hidden="true" />;
}

function IconDots() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path d="M10 3a1.5 1.5 0 110 3 1.5 1.5 0 010-3zm0 5.5a1.5 1.5 0 110 3 1.5 1.5 0 010-3zm1.5 7a1.5 1.5 0 10-3 0 1.5 1.5 0 003 0z" />
    </svg>
  );
}

// The one visible action of a row: Editar when the entry can still be
// changed, Ver otherwise. Enter on the row clicks it (data-row-primary).
export function RowPrimaryButton({ label, title, icon, onClick }) {
  return (
    <button
      type="button"
      data-row-primary=""
      onClick={onClick}
      title={title || label}
      className="inline-flex h-7 w-[5.5rem] items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
    >
      {icon}
      {label}
    </button>
  );
}

// ⋮ menu of a row. Rendered in a portal with position:fixed so the table's
// own scroll box never clips it (last rows open it upwards). Keys stay inside
// the menu (stopPropagation): ↑/↓ move, Enter picks, Escape/Tab close --
// otherwise the table's row navigation (keyboard.js) would also react.
export function RowMenu({ label, items }) {
  const [pos, setPos] = useState(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const open = pos != null;

  const toggle = () => {
    if (open) { setPos(null); return; }
    const r = buttonRef.current.getBoundingClientRect();
    const height = items.length * 34 + 16;
    const up = r.bottom + height > window.innerHeight - 8;
    setPos({
      right: Math.max(8, window.innerWidth - r.right),
      top: up ? undefined : r.bottom + 4,
      bottom: up ? window.innerHeight - r.top + 4 : undefined,
    });
  };

  useEffect(() => {
    if (!open) return undefined;
    menuRef.current?.querySelector("[role=menuitem]")?.focus();
    const onPointerDown = (e) => {
      if (!menuRef.current?.contains(e.target) && !buttonRef.current?.contains(e.target)) setPos(null);
    };
    const onScroll = (e) => {
      if (!menuRef.current?.contains(e.target)) setPos(null);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [open]);

  const onMenuKeyDown = (e) => {
    e.stopPropagation();
    const nodes = Array.from(menuRef.current?.querySelectorAll("[role=menuitem]") || []);
    const i = nodes.indexOf(document.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); nodes[(i + 1) % nodes.length]?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); nodes[(i - 1 + nodes.length) % nodes.length]?.focus(); }
    else if (e.key === "Home") { e.preventDefault(); nodes[0]?.focus(); }
    else if (e.key === "End") { e.preventDefault(); nodes[nodes.length - 1]?.focus(); }
    else if (e.key === "Escape") { e.preventDefault(); setPos(null); buttonRef.current?.focus(); }
    else if (e.key === "Tab") { setPos(null); }
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        onClick={toggle}
        className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-slate-100 hover:text-slate-900 ${open ? "bg-slate-100 text-slate-900" : "text-slate-500"}`}
      >
        <IconDots />
      </button>
      {open && createPortal(
        <div
          ref={menuRef}
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKeyDown}
          style={{ position: "fixed", top: pos.top, bottom: pos.bottom, right: pos.right }}
          className="z-50 min-w-[12rem] rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
        >
          {items.map((it) => (
            <div key={it.key}>
              {it.separatorBefore && <div className="my-1 border-t border-slate-100" role="separator" />}
              <button
                type="button"
                role="menuitem"
                onClick={() => { setPos(null); it.onClick(); }}
                className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm focus:outline-none ${
                  it.danger
                    ? "text-red-700 hover:bg-red-50 focus:bg-red-50"
                    : "text-slate-700 hover:bg-slate-50 focus:bg-slate-100"
                }`}
              >
                <span className="flex h-4 w-4 shrink-0 items-center justify-center" aria-hidden="true">{it.icon}</span>
                <span className="flex-1">{it.label}</span>
                {it.hint && <kbd className="font-sans text-[10px] text-slate-400">{it.hint}</kbd>}
              </button>
            </div>
          ))}
        </div>,
        document.body
      )}
    </>
  );
}
