import { afterEach, describe, expect, it, vi } from "vitest";

import { getInterchangeAuthorizedProcedures } from "./interchangeAuthorizedProceduresService";

describe("interchangeAuthorizedProceduresService", () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("carrega os procedimentos autorizados e realizados para a auditoria selecionada", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ columns: [], items: [] }),
    });

    await getInterchangeAuthorizedProcedures(8355);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/audits/8355/interchange-authorized-procedures-data?connection=OPS_Projetos"),
      { credentials: "include" },
    );
  });
});
