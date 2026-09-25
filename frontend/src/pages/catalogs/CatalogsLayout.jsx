import { NavLink, Outlet, useMatch } from "react-router-dom";

import "./CatalogsLayout.css";

function CatalogsLayout() {
  const isGroupDetail = Boolean(useMatch("/cadastros/grupos/:classificationSequence"));

  return (
    <div className="catalogs-layout">
      {!isGroupDetail && (
        <>
          <h1 className="catalogs-title">Cadastros e Configurações</h1>
          <nav className="catalog-tabs" aria-label="Abas de cadastros">
            <NavLink
              to="grupos"
              className={({ isActive }) => (isActive ? "catalog-tab active" : "catalog-tab")}
            >
              Grupos
            </NavLink>
          </nav>
        </>
      )}
      <Outlet />
    </div>
  );
}

export default CatalogsLayout;
