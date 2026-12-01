import { useCallback, useEffect, useState } from "react";

import { ProfileCatalogAccessContext } from "./profileCatalogAccess";
import { getProfileCatalogAccess } from "../services/admin/profiles/profileAuditorsService";
import { getAuditAreaAccess } from "../services/audit/listing/auditAccessService";
import { getSecondConsultationAccess } from "../services/audit/listing/secondConsultationAccessService";
import { AUTHENTICATED_PROFILE_CHANGED_EVENT } from "../utils/authenticatedSession";

export function ProfileCatalogAccessProvider({ children }) {
  const [access, setAccess] = useState(null);
  const [auditAccess, setAuditAccess] = useState({ canView: false, loading: true });
  const [secondConsultationAccess, setSecondConsultationAccess] = useState({
    canView: false,
    loading: true,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refreshAccess = useCallback(async () => {
    setError("");
    try {
      const nextAccess = await getProfileCatalogAccess();
      setAccess(nextAccess);
      return nextAccess;
    } catch (requestError) {
      setAccess(null);
      setError(requestError.message || "Não foi possível validar o acesso a Cadastros.");
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshSecondConsultationAccess = useCallback(async () => {
    try {
      const nextAccess = await getSecondConsultationAccess();
      setSecondConsultationAccess({ canView: Boolean(nextAccess?.canView), loading: false });
      return nextAccess;
    } catch {
      setSecondConsultationAccess({ canView: false, loading: false });
      return null;
    }
  }, []);

  const refreshAuditAccess = useCallback(async () => {
    try {
      const nextAccess = await getAuditAreaAccess();
      setAuditAccess({ canView: Boolean(nextAccess?.canView), loading: false });
      return nextAccess;
    } catch {
      setAuditAccess({ canView: false, loading: false });
      return null;
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(refreshAccess);
    Promise.resolve().then(refreshAuditAccess);
    Promise.resolve().then(refreshSecondConsultationAccess);
  }, [refreshAccess, refreshAuditAccess, refreshSecondConsultationAccess]);

  useEffect(() => {
    const refreshWhenActive = () => {
      if (document.visibilityState === "hidden") return;
      refreshAccess();
      refreshAuditAccess();
      refreshSecondConsultationAccess();
    };
    const interval = window.setInterval(refreshWhenActive, 60_000);
    window.addEventListener("focus", refreshWhenActive);
    window.addEventListener(AUTHENTICATED_PROFILE_CHANGED_EVENT, refreshWhenActive);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshWhenActive);
      window.removeEventListener(AUTHENTICATED_PROFILE_CHANGED_EVENT, refreshWhenActive);
    };
  }, [refreshAccess, refreshAuditAccess, refreshSecondConsultationAccess]);

  return (
    <ProfileCatalogAccessContext.Provider
      value={{ access, auditAccess, secondConsultationAccess, loading, error, refreshAccess }}
    >
      {children}
    </ProfileCatalogAccessContext.Provider>
  );
}
