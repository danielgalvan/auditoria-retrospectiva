// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { getInterchangeReportAnalysisData } from "./interchangeReportAnalysisDataService";

afterEach(() => {
  globalThis.applicationState.clear();
  vi.restoreAllMocks();
});

describe("interchange report analysis data service", () => {
  it("requests data for the analysis without an account identifier", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const payload = { accountType: "Ambulatorial" };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => payload,
    });

    await expect(getInterchangeReportAnalysisData(9885)).resolves.toEqual(payload);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "/audits/9885/interchange-report-analysis-data?connection=OPS_Projetos",
      ),
      { credentials: "include" },
    );
  });

  it("rejects when there is no connection", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({}),
    });

    globalThis.applicationState.clear();
    await expect(getInterchangeReportAnalysisData(9885)).rejects.toThrow(
      "Nenhuma conexão selecionada",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports a failed analysis data request", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok: false, json: async () => ({}) });

    await expect(getInterchangeReportAnalysisData(9885)).rejects.toThrow(
      "Erro ao carregar dados da análise",
    );
  });
});
