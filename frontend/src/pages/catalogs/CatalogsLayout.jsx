import { Navigate, NavLink, Outlet, useMatch } from "react-router-dom";

import { useProfileCatalogAccess } from "../../contexts/profileCatalogAccess";
import { useInterfaceConfiguration } from "../../contexts/interfaceConfiguration";
import { hasManagementRole } from "../../utils/auditorRoleAccess";
import { useAuthenticatedSessionValue } from "../../utils/authenticatedSession";
import "./CatalogsLayout.css";

function CatalogsLayout() {
  const isGroupDetail = Boolean(useMatch("/cadastros/grupos/:classificationSequence"));
  const isDiscountReasonDetail = useMatch("/cadastros/motivos-glosa/:motiveSequence");
  const isReleaseReasonDetail = useMatch("/cadastros/motivos-liberacao/:motiveSequence");
  const isReasonDetail = Boolean(isDiscountReasonDetail || isReleaseReasonDetail);
  const { access, loading, error } = useProfileCatalogAccess();
  const { showProfileSwitcher = true } = useInterfaceConfiguration();
  const profileRole = useAuthenticatedSessionValue("profileRole", "");
  const profileRoleName = useAuthenticatedSessionValue("profileRoleName", "");
  const hasResolvedRole = Boolean(profileRole || profileRoleName);
  const canManageCatalogs =
    access?.bootstrapMode ||
    (access?.canManage && (!hasResolvedRole || hasManagementRole(profileRole, profileRoleName)));
  if (loading) {
    return <p role="status">Carregando Cadastros...</p>;
  }

  if (!canManageCatalogs) {
    return error ? <p role="alert">{error}</p> : <Navigate to="/" replace />;
  }

  return (
    <div className="catalogs-layout">
      {access.bootstrapMode && (
        <p className="catalog-bootstrap-warning" role="status">
          Nenhum papel Gestão está configurado. Cadastros está temporariamente disponível para
          permitir a configuração do primeiro papel Gestão.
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
              to="equipe-usuarios"
              className={({ isActive }) => (isActive ? "catalog-tab active" : "catalog-tab")}
            >
              Equipe e Usuários
            </NavLink>
            {showProfileSwitcher && (
              <NavLink
                to="perfis"
                className={({ isActive }) => (isActive ? "catalog-tab active" : "catalog-tab")}
              >
                Perfis
              </NavLink>
            )}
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
              to="ocorrencias"
              className={({ isActive }) => (isActive ? "catalog-tab active" : "catalog-tab")}
            >
              Ocorrências
            </NavLink>
            <NavLink
              to="criterios-auditoria"
              className={({ isActive }) => (isActive ? "catalog-tab active" : "catalog-tab")}
            >
              Critérios de Auditoria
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
