// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { API_URL } from "../../common/apiConfig";
import { getAuditTissGlosaReasons } from "./auditTissGlosaReasonsService";

beforeEach(() => {
  globalThis.applicationState.set("connection", "OPS_Projetos");
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  globalThis.applicationState.clear();
  vi.unstubAllGlobals();
});

describe("auditTissGlosaReasonsService", () => {
  it("busca os motivos TISS na conexão da sessão", async () => {
    const reasons = [{ sequence: 4, code: "1005", description: "Motivo" }];
    fetch.mockResolvedValue({ ok: true, json: vi.fn().mockResolvedValue(reasons) });

    await expect(getAuditTissGlosaReasons()).resolves.toEqual(reasons);
    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/audits/tiss-glosa-reasons?connection=OPS_Projetos`,
      { credentials: "include" },
    );
  });

  it("rejeita respostas HTTP não bem-sucedidas", async () => {
    fetch.mockResolvedValue({ ok: false, json: async () => ({}) });

    await expect(getAuditTissGlosaReasons()).rejects.toThrow(
      "Não foi possível carregar os motivos TISS de glosa",
    );
  });
});
