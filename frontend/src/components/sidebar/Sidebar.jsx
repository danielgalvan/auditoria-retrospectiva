import "./Sidebar.css";
import { useEffect } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useProfileCatalogAccess } from "../../contexts/profileCatalogAccess";
import { useAuthenticatedSessionValue } from "../../utils/authenticatedSession";

function hasManagementRole(roleCode, roleNameValue) {
  if (roleCode) return roleCode.trim().toUpperCase() === "G";

  const roleName = (roleNameValue || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
  return roleName === "gestao" || roleName === "gestor";
}

function Sidebar({ isMobileNavOpen = false, onCloseMobileNav = () => {} }) {
  const location = useLocation();
  const connection = useAuthenticatedSessionValue("connection", "Sem conexão");
  const database = useAuthenticatedSessionValue("database", "Banco indisponível");
  const tasyVersion = useAuthenticatedSessionValue("tasyVersion", "Versão indisponível");
  const profileRole = useAuthenticatedSessionValue("profileRole", "");
  const profileRoleName = useAuthenticatedSessionValue("profileRoleName", "");
  const isAuditRoute = location.pathname === "/" || location.pathname.startsWith("/audits/");
  const isCatalogRoute = location.pathname.startsWith("/cadastros");
  const { access } = useProfileCatalogAccess();
  const canViewLogs = hasManagementRole(profileRole, profileRoleName);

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
          <NavLink
            to="/"
            onClick={onCloseMobileNav}
            className={({ isActive }) =>
              isActive || isAuditRoute ? "menu-item active" : "menu-item"
            }
          >
            Auditar
          </NavLink>

          <NavLink
            to="/trocar-perfil"
            onClick={onCloseMobileNav}
            className={({ isActive }) => (isActive ? "menu-item active" : "menu-item")}
          >
            Trocar Perfil
          </NavLink>

          {canViewLogs && (
            <NavLink
              to="/logs"
              onClick={onCloseMobileNav}
              className={({ isActive }) => (isActive ? "menu-item active" : "menu-item")}
            >
              Logs
            </NavLink>
          )}

          {access?.canManage && (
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
