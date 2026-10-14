import { Navigate, NavLink, Outlet, useMatch } from "react-router-dom";

import { useInterfaceConfiguration } from "../../contexts/interfaceConfiguration";
import { useProfileCatalogAccess } from "../../contexts/profileCatalogAccess";
import { hasManagementRole } from "../../utils/auditorRoleAccess";
import { useAuthenticatedSessionValue } from "../../utils/authenticatedSession";
import "./CatalogsLayout.css";

function CatalogsLayout() {
  const isGroupDetail = Boolean(useMatch("/cadastros/grupos/:classificationSequence"));
  const isDiscountReasonDetail = useMatch("/cadastros/motivos-glosa/:motiveSequence");
  const isReleaseReasonDetail = useMatch("/cadastros/motivos-liberacao/:motiveSequence");
  const isReasonDetail = Boolean(isDiscountReasonDetail || isReleaseReasonDetail);
  const { roleAssignmentMode, loading: configurationLoading } = useInterfaceConfiguration();
  const { access, loading, error } = useProfileCatalogAccess();
  const profileRole = useAuthenticatedSessionValue("profileRole", "");
  const profileRoleName = useAuthenticatedSessionValue("profileRoleName", "");
  const hasResolvedRole = Boolean(profileRole || profileRoleName);
  const canManageCatalogs =
    access?.bootstrapMode ||
    (access?.canManage && (!hasResolvedRole || hasManagementRole(profileRole, profileRoleName)));
  const userRoleMode = roleAssignmentMode === "user";
  const isProfileRoleRoute = Boolean(useMatch("/cadastros/perfis"));
  const isUserRoleRoute = Boolean(useMatch("/cadastros/usuarios"));

  if (loading || configurationLoading) {
    return <p role="status">Carregando Cadastros...</p>;
  }

  if (!canManageCatalogs) {
    return error ? <p role="alert">{error}</p> : <Navigate to="/" replace />;
  }

  return (
    <div className="catalogs-layout">
      {access.bootstrapMode && (
        <p className="catalog-bootstrap-warning" role="status">
          {userRoleMode
            ? "Nenhum usuário Gestão está configurado. Cadastros está temporariamente disponível para permitir a configuração do primeiro usuário Gestão."
            : "Nenhum perfil Gestão está configurado. Cadastros está temporariamente disponível para todos os usuários; configure ao menos um perfil com papel Gestão."}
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
            {userRoleMode ? (
              <NavLink
                to="usuarios"
                className={({ isActive }) => (isActive ? "catalog-tab active" : "catalog-tab")}
              >
                Usuários
              </NavLink>
            ) : (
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
              to="configuracoes"
              className={({ isActive }) => (isActive ? "catalog-tab active" : "catalog-tab")}
            >
              Configurações
            </NavLink>
          </nav>
        </>
      )}
      {!userRoleMode && isUserRoleRoute ? (
        <Navigate to="/cadastros/perfis" replace />
      ) : userRoleMode && isProfileRoleRoute ? (
        <Navigate to="/cadastros/usuarios" replace />
      ) : (
        <Outlet />
      )}
    </div>
  );
}

export default CatalogsLayout;
