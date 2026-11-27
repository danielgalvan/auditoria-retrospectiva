import { Navigate } from "react-router-dom";

import { useProfileCatalogAccess } from "../../contexts/profileCatalogAccess";

function RequireSecondConsultationAccess({ children }) {
  const { secondConsultationAccess } = useProfileCatalogAccess();

  if (secondConsultationAccess?.loading !== false) {
    return <p className="route-loading">Verificando acesso...</p>;
  }
  if (!secondConsultationAccess.canView) return <Navigate to="/" replace />;

  return children;
}

export default RequireSecondConsultationAccess;
