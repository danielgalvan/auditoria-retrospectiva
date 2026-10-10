import { useCallback, useEffect, useState } from "react";

import { ProfileCatalogAccessContext } from "./profileCatalogAccess";
import { getProfileCatalogAccess } from "../services/admin/profiles/profileAuditorsService";
import { AUTHENTICATED_PROFILE_CHANGED_EVENT } from "../utils/authenticatedSession";

export function ProfileCatalogAccessProvider({ children }) {
  const [access, setAccess] = useState(null);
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

  useEffect(() => {
    Promise.resolve().then(refreshAccess);
  }, [refreshAccess]);

  useEffect(() => {
    const refreshWhenActive = () => {
      if (document.visibilityState !== "hidden") refreshAccess();
    };
    const interval = window.setInterval(refreshWhenActive, 60_000);
    window.addEventListener("focus", refreshWhenActive);
    window.addEventListener(AUTHENTICATED_PROFILE_CHANGED_EVENT, refreshAccess);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshWhenActive);
      window.removeEventListener(AUTHENTICATED_PROFILE_CHANGED_EVENT, refreshAccess);
    };
  }, [refreshAccess]);

  return (
    <ProfileCatalogAccessContext.Provider value={{ access, loading, error, refreshAccess }}>
      {children}
    </ProfileCatalogAccessContext.Provider>
  );
}
