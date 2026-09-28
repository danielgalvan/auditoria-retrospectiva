import { createContext, useContext } from "react";

export const ProfileCatalogAccessContext = createContext(null);

export function useProfileCatalogAccess() {
  return (
    useContext(ProfileCatalogAccessContext) || {
      access: null,
      loading: true,
      error: "",
      refreshAccess: async () => null,
    }
  );
}
