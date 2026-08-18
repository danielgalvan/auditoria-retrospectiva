import './Sidebar.css';
import { NavLink, useLocation } from "react-router-dom";

function Sidebar() {
  const location = useLocation();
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
          to="/about"
          className={({ isActive }) =>
            isActive ? "menu-item active" : "menu-item"
          }
        >
          Sobre
        </NavLink>
      </nav>
    </aside>
  );
}

export default Sidebar;
