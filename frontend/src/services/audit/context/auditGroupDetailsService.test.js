// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { getAuditGroupDetails } from "./auditGroupDetailsService";

afterEach(() => {
  globalThis.applicationState.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("auditGroupDetailsService", () => {
  it("requires a selected connection", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(getAuditGroupDetails(9885)).rejects.toThrow("Nenhuma conexão selecionada");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("loads group details with credentials", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const response = { ok: true, json: vi.fn().mockResolvedValue([{ sequence: 1 }]) };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(response);

    expect(await getAuditGroupDetails(9885)).toEqual([{ sequence: 1 }]);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/audits/9885/group-details?connection=OPS_Projetos"),
      { credentials: "include" },
    );
  });

  it("reports server errors and uses the fallback when the body is invalid", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce({
        ok: false,
        json: vi.fn().mockResolvedValue({ detail: "Acesso negado" }),
      })
      .mockResolvedValueOnce({ ok: false, json: vi.fn().mockRejectedValue(new Error("bad json")) });

    await expect(getAuditGroupDetails(9885)).rejects.toThrow("Acesso negado");
    await expect(getAuditGroupDetails(9885)).rejects.toThrow(
      "Não foi possível carregar os detalhes dos grupos.",
    );
  });
});
