// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { getInterchangeReportDoctors } from "./interchangeReportDoctorsService";

describe("interchangeReportDoctorsService", () => {
  afterEach(() => {
    globalThis.applicationState.clear();
    vi.restoreAllMocks();
  });

  it("carrega os médicos do relatório usando a conexão selecionada", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [{ code: "12", name: "Dra. Ana", status: "A" }],
    });

    await expect(getInterchangeReportDoctors()).resolves.toEqual([
      { code: "12", name: "Dra. Ana", status: "A" },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/audits/interchange-report-doctors?connection=OPS_Projetos"),
      { credentials: "include" },
    );
  });

  it("falha quando nenhuma conexão está selecionada", async () => {
    await expect(getInterchangeReportDoctors()).rejects.toThrow("Nenhuma conexão selecionada");
  });
});
