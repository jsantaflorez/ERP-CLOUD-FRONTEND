// PlatformShell.jsx — sesión de plataforma sin empresa (2026-12-07).
// El administrador de plataforma que entra por "Plataforma" no está dentro de
// ninguna empresa: el backend solo le responde /v1/platform/**. Por eso no
// usa el Dashboard (que consulta datos de la empresa activa), sino este marco
// mínimo con la pantalla Empresas.
import PropTypes from "prop-types";
import PlatformCompaniesPage from "./pages/PlatformCompaniesPage";

const TEXT = {
  es: { brand: "ZORU", platform: "Plataforma", logout: "Cerrar sesión" },
  en: { brand: "ZORU", platform: "Platform", logout: "Sign out" },
};

export default function PlatformShell({ user, onLogout, language = "es", onLanguageChange }) {
  const t = TEXT[language] || TEXT.es;
  return (
    <div className="min-h-screen bg-slate-100">
      <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-slate-800 px-5 py-3 text-white">
        <div className="flex items-center gap-3">
          <span className="text-base font-black tracking-wide">{t.brand}</span>
          <span className="rounded bg-amber-400/20 px-2 py-0.5 text-xs font-semibold text-amber-200">{t.platform}</span>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-slate-300">{user?.username}</span>
          {onLanguageChange && (
            <button
              type="button"
              onClick={() => onLanguageChange(language === "es" ? "en" : "es")}
              className="rounded border border-slate-600 px-2 py-0.5 text-xs text-slate-200 hover:bg-slate-700"
            >
              {language === "es" ? "EN" : "ES"}
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm hover:bg-slate-100"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M3 4.25A2.25 2.25 0 015.25 2h5.5A2.25 2.25 0 0113 4.25v2a.75.75 0 01-1.5 0v-2a.75.75 0 00-.75-.75h-5.5a.75.75 0 00-.75.75v11.5c0 .414.336.75.75.75h5.5a.75.75 0 00.75-.75v-2a.75.75 0 011.5 0v2A2.25 2.25 0 0110.75 18h-5.5A2.25 2.25 0 013 15.75V4.25z" clipRule="evenodd" />
              <path fillRule="evenodd" d="M19 10a.75.75 0 00-.75-.75H8.704l1.048-.943a.75.75 0 10-1.004-1.114l-2.5 2.25a.75.75 0 000 1.114l2.5 2.25a.75.75 0 101.004-1.114l-1.048-.943h9.546A.75.75 0 0019 10z" clipRule="evenodd" />
            </svg>
            {t.logout}
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl">
        <PlatformCompaniesPage language={language} />
      </main>
    </div>
  );
}

PlatformShell.propTypes = {
  user: PropTypes.shape({ username: PropTypes.string }),
  onLogout: PropTypes.func.isRequired,
  language: PropTypes.string,
  onLanguageChange: PropTypes.func,
};
