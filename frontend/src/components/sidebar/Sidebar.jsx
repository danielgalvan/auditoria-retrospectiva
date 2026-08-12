import './Sidebar.css';
import { NavLink } from "react-router-dom";

function Sidebar() {
  return (
    <aside className="sidebar">
      <h2>Auditoria Retrospectiva</h2>

      <nav>
        <NavLink
          to="/"
          className={({ isActive }) =>
            isActive ? "menu-item active" : "menu-item"
          }
        >
          Auditar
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