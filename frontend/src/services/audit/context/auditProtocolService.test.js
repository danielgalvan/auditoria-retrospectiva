// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { getAuditProtocol, getAuditProtocols } from "./auditProtocolService";

describe("audit protocol service", () => {
  afterEach(() => {
    globalThis.applicationState.clear();
    vi.restoreAllMocks();
  });

  it("consulta o detalhe pelo protocolo materializado na conta", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ protocolNumber: "1527" }),
    });

    await getAuditProtocol(9795, 1527);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "/audits/9795/protocol?connection=OPS_Projetos&nr_seq_protocolo=1527",
      ),
      { credentials: "include" },
    );
  });

  it("consulta todos os protocolos e aceita o filtro por conta", async () => {
    globalThis.applicationState.set("connection", "OPS & Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [{ protocolNumber: "1527" }],
    });

    await expect(getAuditProtocols(9795)).resolves.toEqual([{ protocolNumber: "1527" }]);
    await getAuditProtocol(9795, null, 13407);

    expect(fetchMock.mock.calls[0][0]).toContain("connection=OPS+%26+Projetos");
    expect(fetchMock.mock.calls[0][0]).toContain("/audits/9795/protocols?");
    expect(fetchMock.mock.calls[1][0]).toContain("nr_seq_conta=13407");
  });

  it("rejeita conexão ausente e erros HTTP das consultas", async () => {
    await expect(getAuditProtocols(9795)).rejects.toThrow("Nenhuma conexão selecionada");
    globalThis.applicationState.set("connection", "OPS_Projetos");
    vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok: false, json: async () => ({}) });

    await expect(getAuditProtocols(9795)).rejects.toThrow(
      "Não foi possível consultar os protocolos",
    );
    await expect(getAuditProtocol(9795, 1527)).rejects.toThrow(
      "Não foi possível consultar o protocolo",
    );
  });
});
