import './Sidebar.css';
import { NavLink, useLocation } from "react-router-dom";

function Sidebar() {
  const location = useLocation();
  const connection = sessionStorage.getItem("connection") || "Sem conexão";
  const database = sessionStorage.getItem("database") || "Banco indisponível";
  const tasyVersion = sessionStorage.getItem("tasyVersion") || "Versão indisponível";
  const isAuditRoute =
    location.pathname === "/" || location.pathname.startsWith("/audits/");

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
          to="/auditor-doctors"
          className={({ isActive }) =>
            isActive ? "menu-item active" : "menu-item"
          }
        >
          Cadastro Médico Auditor
        </NavLink>

        <NavLink
          to="/denial-reasons"
          className={({ isActive }) =>
            isActive ? "menu-item active" : "menu-item"
          }
        >
          Cadastro Motivo Glosa
        </NavLink>

        <NavLink
          to="/logs"
          className={({ isActive }) =>
            isActive ? "menu-item active" : "menu-item"
          }
        >
          Logs
        </NavLink>

        <NavLink
          to="/about"
          className={({ isActive }) =>
            isActive ? "menu-item active" : "menu-item"
          }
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
