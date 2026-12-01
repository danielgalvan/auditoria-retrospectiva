import { createContext, useContext } from "react";

export const ProfileCatalogAccessContext = createContext(null);

export function useProfileCatalogAccess() {
  return (
    useContext(ProfileCatalogAccessContext) || {
      access: null,
      auditAccess: { canView: false, loading: true },
      secondConsultationAccess: { canView: false, loading: true },
      loading: true,
      error: "",
      refreshAccess: async () => null,
    }
  );
}
