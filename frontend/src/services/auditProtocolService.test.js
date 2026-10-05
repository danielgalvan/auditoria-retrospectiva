import { afterEach, describe, expect, it, vi } from "vitest";

import { getAuditProtocol } from "./auditProtocolService";

describe("audit protocol service", () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("consulta o detalhe pelo protocolo materializado na conta", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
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

});
