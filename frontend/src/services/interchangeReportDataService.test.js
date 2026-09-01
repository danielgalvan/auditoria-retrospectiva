import { afterEach, describe, expect, it, vi } from "vitest";

import { getInterchangeReportData } from "./interchangeReportDataService";

describe("interchangeReportDataService", () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("carrega os procedimentos do relatório para a auditoria selecionada", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [],
    });

    await getInterchangeReportData(8355);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/audits/8355/interchange-report-data?connection=OPS_Projetos"),
      { credentials: "include" },
    );
  });
});
