import { afterEach, describe, expect, it, vi } from "vitest";

import {
  deleteInterchangeReport,
  downloadInterchangeReportPdf,
  getSavedInterchangeReport,
  saveInterchangeReport,
} from "./interchangeReportInterfaceService";

describe("interchangeReportInterfaceService", () => {
  afterEach(() => {
    globalThis.applicationState.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("consulta o relatório salvo pela análise e conta", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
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
    globalThis.applicationState.set("connection", "OPS_Projetos");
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
    globalThis.applicationState.set("connection", "OPS_Projetos");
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

  it.each([
    [getSavedInterchangeReport, "carregar"],
    [saveInterchangeReport, "salvar"],
    [deleteInterchangeReport, "excluir"],
    [downloadInterchangeReportPdf, "exportar"],
  ])("informa falha HTTP ao %s", async (service, action) => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok: false });
    await expect(service(1720, 7260)).rejects.toThrow(new RegExp(action));
  });

  it("exige conexão antes de chamar o servidor", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    await expect(getSavedInterchangeReport(1720, 7260)).rejects.toThrow(
      "Nenhuma conexão selecionada",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("baixa o PDF com o nome da análise/conta e libera a URL temporária", async () => {
    globalThis.applicationState.set("connection", "OPS & Projetos");
    const blob = new Blob(["pdf"], { type: "application/pdf" });
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue({ ok: true, blob: async () => blob });
    const createObjectURL = vi.fn().mockReturnValue("blob:http://localhost/report");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", Object.assign(class extends URL {}, { createObjectURL, revokeObjectURL }));
    let download;
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () {
      download = { name: this.download, href: this.href };
    });
    await downloadInterchangeReportPdf(1720, 7260);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("connection=OPS+%26+Projetos&nr_seq_conta=7260"),
      { credentials: "include" },
    );
    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(download).toEqual({
      name: "intercambio-1720-7260.pdf",
      href: "blob:http://localhost/report",
    });
    expect(revokeObjectURL).toHaveBeenCalledWith(download.href);
  });
});
