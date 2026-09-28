import "./Sidebar.css";
import { NavLink, useLocation } from "react-router-dom";
import { useProfileCatalogAccess } from "../../contexts/profileCatalogAccess";

function Sidebar() {
  const location = useLocation();
  const connection = sessionStorage.getItem("connection") || "Sem conexão";
  const database = sessionStorage.getItem("database") || "Banco indisponível";
  const tasyVersion = sessionStorage.getItem("tasyVersion") || "Versão indisponível";
  const isAuditRoute = location.pathname === "/" || location.pathname.startsWith("/audits/");
  const isCatalogRoute = location.pathname.startsWith("/cadastros");
  const { access } = useProfileCatalogAccess();

  return (
    <aside className="sidebar">
      <h2>Auditoria Retrospectiva</h2>

      <nav>
        <NavLink
          to="/"
          className={({ isActive }) =>
            isActive || isAuditRoute ? "menu-item active" : "menu-item"
          }
        >
          Auditar
        </NavLink>

        <NavLink
          to="/trocar-perfil"
          className={({ isActive }) => (isActive ? "menu-item active" : "menu-item")}
        >
          Trocar Perfil
        </NavLink>

        <NavLink
          to="/logs"
          className={({ isActive }) => (isActive ? "menu-item active" : "menu-item")}
        >
          Logs
        </NavLink>

        {access?.canManage && (
          <NavLink
            to="/cadastros/grupos"
            className={() => (isCatalogRoute ? "menu-item active" : "menu-item")}
          >
            Cadastros
          </NavLink>
        )}

        <NavLink
          to="/about"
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
  );
}

export default Sidebar;
