import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ProfileCatalogAccessContext, useProfileCatalogAccess } from "./profileCatalogAccess";

afterEach(cleanup);

describe("useProfileCatalogAccess", () => {
  it("retorna o estado seguro padrão sem provider", async () => {
    const { result } = renderHook(() => useProfileCatalogAccess());
    expect(result.current.access).toBeNull();
    expect(result.current.loading).toBe(true);
    expect(result.current.error).toBe("");
    await expect(result.current.refreshAccess()).resolves.toBeNull();
  });

  it("devolve os dados fornecidos pelo provider", () => {
    const access = { allowed: true };
    const refreshAccess = async () => access;
    const wrapper = ({ children }) => (
      <ProfileCatalogAccessContext.Provider
        value={{ access, loading: false, error: "", refreshAccess }}
      >
        {children}
      </ProfileCatalogAccessContext.Provider>
    );

    const { result } = renderHook(() => useProfileCatalogAccess(), { wrapper });
    expect(result.current).toEqual({ access, loading: false, error: "", refreshAccess });
  });
});
