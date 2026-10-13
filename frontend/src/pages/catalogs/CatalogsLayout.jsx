import { Navigate, NavLink, Outlet, useMatch } from "react-router-dom";

import { useProfileCatalogAccess } from "../../contexts/profileCatalogAccess";
import "./CatalogsLayout.css";

function CatalogsLayout() {
  const isGroupDetail = Boolean(useMatch("/cadastros/grupos/:classificationSequence"));
  const isDiscountReasonDetail = useMatch("/cadastros/motivos-glosa/:motiveSequence");
  const isReleaseReasonDetail = useMatch("/cadastros/motivos-liberacao/:motiveSequence");
  const isReasonDetail = Boolean(isDiscountReasonDetail || isReleaseReasonDetail);
  const { access, loading, error } = useProfileCatalogAccess();

  if (loading) {
    return <p role="status">Validando acesso a Cadastros...</p>;
  }

  if (!access?.canManage) {
    return error ? <p role="alert">{error}</p> : <Navigate to="/" replace />;
  }

  return (
    <div className="catalogs-layout">
      {access.bootstrapMode && (
        <p className="catalog-bootstrap-warning" role="status">
          Nenhum perfil Gestão está configurado. Cadastros está temporariamente disponível para
          todos os usuários; configure ao menos um perfil com papel Gestão.
        </p>
      )}
      {!isGroupDetail && !isReasonDetail && (
        <>
          <h1 className="catalogs-title">Cadastros e Configurações</h1>
          <nav className="catalog-tabs" aria-label="Abas de cadastros">
            <NavLink
              to="grupos"
              className={({ isActive }) => (isActive ? "catalog-tab active" : "catalog-tab")}
            >
              Grupos
            </NavLink>
            <NavLink
              to="medicos-intercambio"
              className={({ isActive }) => (isActive ? "catalog-tab active" : "catalog-tab")}
            >
              Equipe
            </NavLink>
            <NavLink
              to="perfis"
              className={({ isActive }) => (isActive ? "catalog-tab active" : "catalog-tab")}
            >
              Perfis
            </NavLink>
            <NavLink
              to="motivos-glosa"
              className={({ isActive }) => (isActive ? "catalog-tab active" : "catalog-tab")}
            >
              Motivos de Glosa
            </NavLink>
            <NavLink
              to="motivos-glosa-tiss"
              className={({ isActive }) => (isActive ? "catalog-tab active" : "catalog-tab")}
            >
              Motivos TISS de Glosa
            </NavLink>
            <NavLink
              to="motivos-liberacao"
              className={({ isActive }) => (isActive ? "catalog-tab active" : "catalog-tab")}
            >
              Motivos para Liberação
            </NavLink>
            <NavLink
              to="configuracoes"
              className={({ isActive }) => (isActive ? "catalog-tab active" : "catalog-tab")}
            >
              Configurações
            </NavLink>
          </nav>
        </>
      )}
      <Outlet />
    </div>
  );
}

export default CatalogsLayout;
