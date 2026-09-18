import { afterEach, describe, expect, it, vi } from "vitest";

import {
  deleteInterchangeReport,
  getSavedInterchangeReport,
  saveInterchangeReport,
} from "./interchangeReportInterfaceService";

describe("interchangeReportInterfaceService", () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("consulta o relatório salvo pela análise e conta", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ saved: false, data: null }),
    });

    await expect(getSavedInterchangeReport(1720, 7260)).resolves.toEqual({
      saved: false,
      data: null,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "/audits/1720/interchange-report?connection=OPS_Projetos&nr_seq_conta=7260",
      ),
      { credentials: "include" },
    );
  });

  it("salva o cabeçalho do relatório", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    const payload = { nr_seq_conta: 7260, ie_conta_parcial: false };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ reportId: "41" }),
    });

    await expect(saveInterchangeReport(1720, payload)).resolves.toEqual({ reportId: "41" });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/audits/1720/interchange-report?connection=OPS_Projetos"),
      expect.objectContaining({ method: "PUT", body: JSON.stringify(payload) }),
    );
  });

  it("exclui o relatório salvo pela análise e conta", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ deleted: true }),
    });

    await expect(deleteInterchangeReport(1720, 7260)).resolves.toEqual({ deleted: true });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "/audits/1720/interchange-report?connection=OPS_Projetos&nr_seq_conta=7260",
      ),
      { method: "DELETE", credentials: "include" },
    );
  });
});
