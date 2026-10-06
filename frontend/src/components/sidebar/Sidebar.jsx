import "./Sidebar.css";
import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useProfileCatalogAccess } from "../../contexts/profileCatalogAccess";
import { AUTHENTICATED_PROFILE_CHANGED_EVENT } from "../../utils/authenticatedSession";

function hasManagementRole() {
  const roleCode = sessionStorage.getItem("profileRole");
  if (roleCode) return roleCode.trim().toUpperCase() === "G";

  const roleName = (sessionStorage.getItem("profileRoleName") || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
  return roleName === "gestao" || roleName === "gestor";
}

function Sidebar({ isMobileNavOpen = false, onCloseMobileNav = () => {} }) {
  const location = useLocation();
  const connection = sessionStorage.getItem("connection") || "Sem conexão";
  const database = sessionStorage.getItem("database") || "Banco indisponível";
  const tasyVersion = sessionStorage.getItem("tasyVersion") || "Versão indisponível";
  const isAuditRoute = location.pathname === "/" || location.pathname.startsWith("/audits/");
  const isCatalogRoute = location.pathname.startsWith("/cadastros");
  const { access } = useProfileCatalogAccess();
  const [canViewLogs, setCanViewLogs] = useState(hasManagementRole);

  useEffect(() => {
    const refreshLogAccess = () => setCanViewLogs(hasManagementRole());
    window.addEventListener(AUTHENTICATED_PROFILE_CHANGED_EVENT, refreshLogAccess);
    return () => window.removeEventListener(AUTHENTICATED_PROFILE_CHANGED_EVENT, refreshLogAccess);
  }, []);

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
