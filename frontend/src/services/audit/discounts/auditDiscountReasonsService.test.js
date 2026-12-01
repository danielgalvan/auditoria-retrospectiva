// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { getAuditDiscountReasons } from "./auditDiscountReasonsService";

describe("auditDiscountReasonsService", () => {
  afterEach(() => {
    globalThis.applicationState.clear();
    vi.restoreAllMocks();
  });

  it("consulta os motivos padrão na conexão da sessão", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [{ id: "1", description: "Divergência" }],
    });

    await expect(getAuditDiscountReasons()).resolves.toEqual([
      { id: "1", description: "Divergência" },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/audits/discount-reasons?connection=OPS_Projetos&ie_tipo_motivo=N"),
      { credentials: "include" },
    );
  });

  it("envia o tipo de motivo solicitado", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [],
    });

    await getAuditDiscountReasons("O");

    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("ie_tipo_motivo=O"), {
      credentials: "include",
    });
  });

  it("trata ausência de conexão e erro HTTP", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    await expect(getAuditDiscountReasons()).rejects.toThrow("Nenhuma conexão selecionada");
    expect(fetchMock).not.toHaveBeenCalled();

    globalThis.applicationState.set("connection", "OPS_Projetos");
    fetchMock.mockResolvedValue({ ok: false, json: async () => ({}) });
    await expect(getAuditDiscountReasons()).rejects.toThrow(
      "Não foi possível carregar os motivos de glosa",
    );
  });
});
