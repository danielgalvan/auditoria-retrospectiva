import { NavLink, Outlet } from "react-router-dom";

function ConfigurationsLayout() {
  return (
    <div className="configurations-layout">
      <nav className="catalog-tabs" aria-label="Abas de configurações">
        <NavLink
          end
          to="auditoria"
          className={({ isActive }) => (isActive ? "catalog-tab active" : "catalog-tab")}
        >
          Auditoria
        </NavLink>
        <NavLink
          to="auditoria-segunda-consulta"
          className={({ isActive }) => (isActive ? "catalog-tab active" : "catalog-tab")}
        >
          Auditoria Segunda Consulta
        </NavLink>
      </nav>
      <Outlet />
    </div>
  );
}

export default ConfigurationsLayout;
