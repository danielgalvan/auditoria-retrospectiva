// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { getAuditAccessData } from "./auditAccessDataService";

afterEach(() => {
  globalThis.applicationState.clear();
  vi.restoreAllMocks();
});

describe("auditAccessDataService", () => {
  it("carrega os dados de acesso com a conexão selecionada", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const payload = { logByAuditor: [], summaryByGroup: [] };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue(payload),
    });

    await expect(getAuditAccessData(9885)).resolves.toEqual(payload);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/audits/9885/access-data?connection=OPS_Projetos"),
      { credentials: "include" },
    );
  });

  it("propaga erros da API e usa mensagem padrão para respostas inválidas", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce({
        ok: false,
        json: vi.fn().mockResolvedValue({ detail: "Acesso negado" }),
      })
      .mockResolvedValueOnce({
        ok: false,
        json: vi.fn().mockRejectedValue(new Error("JSON inválido")),
      });

    await expect(getAuditAccessData(9885)).rejects.toThrow("Acesso negado");
    await expect(getAuditAccessData(9885)).rejects.toThrow(
      "Não foi possível carregar os dados de acesso.",
    );
  });

  it("não consulta a API sem uma conexão selecionada", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");

    await expect(getAuditAccessData(9885)).rejects.toThrow("Nenhuma conexão selecionada");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
