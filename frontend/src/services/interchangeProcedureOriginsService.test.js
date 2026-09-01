import { afterEach, describe, expect, it, vi } from "vitest";

import { getInterchangeProcedureOrigins } from "./interchangeProcedureOriginsService";

describe("interchangeProcedureOriginsService", () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("carrega as origens permitidas para o listbox", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [],
    });

    await getInterchangeProcedureOrigins();

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/audits/interchange-procedure-origins?connection=OPS_Projetos"),
      { credentials: "include" },
    );
  });
});
