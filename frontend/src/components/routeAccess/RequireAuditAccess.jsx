import { Navigate } from "react-router-dom";

import { useProfileCatalogAccess } from "../../contexts/profileCatalogAccess";

function RequireAuditAccess({ children }) {
  const { auditAccess, secondConsultationAccess } = useProfileCatalogAccess();

  if (auditAccess?.loading !== false) {
    return <p className="route-loading">Verificando acesso...</p>;
  }
  if (auditAccess.canView) return children;
  if (secondConsultationAccess?.loading !== false) {
    return <p className="route-loading">Verificando acesso...</p>;
  }

  return (
    <Navigate
      to={secondConsultationAccess.canView ? "/auditorias/segunda-consulta" : "/about"}
      replace
    />
  );
}

export default RequireAuditAccess;
