import { useCallback, useEffect, useState } from "react";

import { ProfileCatalogAccessContext } from "./profileCatalogAccess";
import { getProfileCatalogAccess } from "../services/profileAuditorsService";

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

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshWhenActive);
    };
  }, [refreshAccess]);

  return (
    <ProfileCatalogAccessContext.Provider value={{ access, loading, error, refreshAccess }}>
      {children}
    </ProfileCatalogAccessContext.Provider>
  );
}
