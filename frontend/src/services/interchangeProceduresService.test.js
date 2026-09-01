import { afterEach, describe, expect, it, vi } from "vitest";

import { searchInterchangeProcedures } from "./interchangeProceduresService";

describe("interchangeProceduresService", () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("pesquisa procedimentos pela origem selecionada e termo", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [],
    });

    await searchInterchangeProcedures("5", "abdominal");

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("ie_origem_proced=5&term=abdominal"),
      { credentials: "include" },
    );
  });
});
