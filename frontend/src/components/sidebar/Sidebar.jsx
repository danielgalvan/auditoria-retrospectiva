import "./Sidebar.css";
import { useEffect } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useProfileCatalogAccess } from "../../contexts/profileCatalogAccess";
import { useInterfaceConfiguration } from "../../contexts/interfaceConfiguration";
import { hasManagementRole } from "../../utils/auditorRoleAccess";
import { EMPTY_VALUE } from "../../utils/displayValue";
import { useAuthenticatedSessionValue } from "../../utils/authenticatedSession";

function Sidebar({ isMobileNavOpen = false, onCloseMobileNav = () => {} }) {
  const location = useLocation();
  const connection = useAuthenticatedSessionValue("connection", "Sem conexão");
  const database = useAuthenticatedSessionValue("database", EMPTY_VALUE);
  const tasyVersion = useAuthenticatedSessionValue("tasyVersion", EMPTY_VALUE);
  const profileRole = useAuthenticatedSessionValue("profileRole", "");
  const profileRoleName = useAuthenticatedSessionValue("profileRoleName", "");
  const hasResolvedRole = Boolean(profileRole || profileRoleName);
  const isAuditRoute = location.pathname === "/" || location.pathname.startsWith("/audits/");
  const isCatalogRoute = location.pathname.startsWith("/cadastros");
  const { access, auditAccess, secondConsultationAccess } = useProfileCatalogAccess();
  const { showProfileSwitcher = true } = useInterfaceConfiguration();
  const canViewLogs = hasManagementRole(profileRole, profileRoleName);
  const canViewCatalogs =
    access?.bootstrapMode || (access?.canManage && (!hasResolvedRole || canViewLogs));

  useEffect(() => {
    if (!isMobileNavOpen) return undefined;

    const mobileViewport = window.matchMedia("(max-width: 860px)");
    if (!mobileViewport.matches) return undefined;

    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onCloseMobileNav();
    };
    const closeOnDesktopResize = (event) => {
      if (!event.matches) onCloseMobileNav();
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    mobileViewport.addEventListener("change", closeOnDesktopResize);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
      mobileViewport.removeEventListener("change", closeOnDesktopResize);
    };
  }, [isMobileNavOpen, onCloseMobileNav]);

  return (
    <>
      {isMobileNavOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Fechar menu de navegação"
          onClick={onCloseMobileNav}
        />
      )}
      <aside id="primary-sidebar" className={`sidebar${isMobileNavOpen ? " is-mobile-open" : ""}`}>
        <div className="sidebar-brand-row">
          <h2>Auditoria Retrospectiva</h2>
          <button
            type="button"
            className="sidebar-mobile-close"
            aria-label="Fechar menu de navegação"
            onClick={onCloseMobileNav}
          >
            ×
          </button>
        </div>

        <nav aria-label="Navegação principal">
          {(auditAccess?.canView ?? true) && (
            <NavLink
              to="/"
              onClick={onCloseMobileNav}
              className={({ isActive }) =>
                isActive || isAuditRoute ? "menu-item active" : "menu-item"
              }
            >
              Auditar
            </NavLink>
          )}

          {secondConsultationAccess?.canView && (
            <NavLink
              to="/auditorias/segunda-consulta"
              onClick={onCloseMobileNav}
              className={({ isActive }) => (isActive ? "menu-item active" : "menu-item")}
            >
              Auditorias Segunda Consulta
            </NavLink>
          )}

          {showProfileSwitcher && (
            <NavLink
              to="/trocar-perfil"
              onClick={onCloseMobileNav}
              className={({ isActive }) => (isActive ? "menu-item active" : "menu-item")}
            >
              Trocar Perfil
            </NavLink>
          )}

          {canViewLogs && (
            <NavLink
              to="/logs"
              onClick={onCloseMobileNav}
              className={({ isActive }) => (isActive ? "menu-item active" : "menu-item")}
            >
              Logs
            </NavLink>
          )}

          {canViewCatalogs && (
            <NavLink
              to="/cadastros/grupos"
              onClick={onCloseMobileNav}
              className={() => (isCatalogRoute ? "menu-item active" : "menu-item")}
            >
              Cadastros
            </NavLink>
          )}

          <NavLink
            to="/about"
            onClick={onCloseMobileNav}
            className={({ isActive }) => (isActive ? "menu-item active" : "menu-item")}
          >
            Sobre
          </NavLink>
        </nav>

        <footer className="sidebar-session-info">
          <div className="sidebar-session-row">
            <span>Versão Tasy</span>
            <strong>{tasyVersion}</strong>
          </div>
          <div className="sidebar-session-row">
            <span>Banco</span>
            <strong title={database}>{database}</strong>
          </div>
          <div className="sidebar-session-row">
            <span>Conexão</span>
            <strong>{connection.replace("_", " ")}</strong>
          </div>
        </footer>
      </aside>
    </>
  );
}

export default Sidebar;
