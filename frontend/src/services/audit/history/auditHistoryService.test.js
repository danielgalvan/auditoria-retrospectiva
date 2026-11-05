import { afterEach, describe, expect, it, vi } from "vitest";

import {
  downloadAuditHistory,
  downloadAuditHistoryPdf,
  getAuditHistory,
} from "./auditHistoryService";

afterEach(() => {
  globalThis.applicationState.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("audit history service", () => {
  it("requests history with the authenticated connection and source header", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const payload = { audit: 9885 };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => payload,
    });

    await expect(getAuditHistory(9885, 304)).resolves.toEqual(payload);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/audits/9885/history?connection=OPS_Projetos&nr_seq_segurado=304"),
      expect.objectContaining({
        credentials: "include",
        headers: { "X-Client-Source": "AuditHistory" },
      }),
    );
  });

  it("rejects requests when no connection is selected", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");

    await expect(getAuditHistory(9885, 304)).rejects.toThrow("Nenhuma conexão selecionada");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("preserves the server detail and response metadata on history errors", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: false,
      status: 403,
      url: "http://localhost:5174/audits/9885/history",
      json: async () => ({ detail: "Acesso negado" }),
    });

    await expect(getAuditHistory(9885, 304)).rejects.toMatchObject({
      message: "Acesso negado",
      status: 403,
      url: "http://localhost:5174/audits/9885/history",
      responseBody: { detail: "Acesso negado" },
    });
  });

  it.each([
    [downloadAuditHistory, "/history/export?", "auditoria-9885.csv", "Erro ao exportar histórico"],
    [
      downloadAuditHistoryPdf,
      "/history/pdf?",
      "auditoria-9885.pdf",
      "Erro ao exportar PDF do histórico",
    ],
  ])("downloads the requested history format", async (download, endpoint, filename) => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const blob = new Blob(["history"]);
    const createObjectURL = vi.fn(() => "blob:history");
    const revokeObjectURL = vi.fn();
    const downloadedFiles = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () {
      downloadedFiles.push(this.download);
    });
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      blob: async () => blob,
    });

    await download(9885, 304);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(`/audits/9885${endpoint}connection=OPS_Projetos&nr_seq_segurado=304`),
      { credentials: "include" },
    );
    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(click).toHaveBeenCalledOnce();
    expect(downloadedFiles).toEqual([filename]);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:history");
  });

  it.each([
    [downloadAuditHistory, "Erro ao exportar histórico"],
    [downloadAuditHistoryPdf, "Erro ao exportar PDF do histórico"],
  ])("reports a failed export", async (download, message) => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok: false, json: async () => ({}) });

    await expect(download(9885, 304)).rejects.toThrow(message);
  });
});
