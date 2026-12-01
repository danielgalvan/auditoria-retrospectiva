// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { searchAuditMessageAuditors } from "./auditMessageAuditorsService";

describe("auditMessageAuditorsService", () => {
  afterEach(() => {
    globalThis.applicationState.clear();
    vi.restoreAllMocks();
  });

  it("consulta auditores com o termo informado e a conexão da sessão", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [{ id: "t3590", name: "Aline" }],
    });

    await expect(searchAuditMessageAuditors("Aline & equipe")).resolves.toEqual([
      { id: "t3590", name: "Aline" },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "/audits/message-auditors?connection=OPS_Projetos&term=Aline+%26+equipe",
      ),
      { credentials: "include" },
    );
  });

  it("propaga conexão ausente e erro HTTP", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    await expect(searchAuditMessageAuditors("Aline")).rejects.toThrow(
      "Nenhuma conexão selecionada",
    );
    expect(fetchMock).not.toHaveBeenCalled();

    globalThis.applicationState.set("connection", "OPS_Projetos");
    fetchMock.mockResolvedValue({ ok: false, json: async () => ({}) });
    await expect(searchAuditMessageAuditors("Aline")).rejects.toThrow("Erro ao buscar auditores");
  });
});
