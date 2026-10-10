import { afterEach, describe, expect, it, vi } from "vitest";

import { getAuditAuthorizations } from "./auditAuthorizationsService";

describe("audit authorizations service", () => {
  afterEach(() => {
    globalThis.applicationState.clear();
    vi.restoreAllMocks();
  });

  it("consulta as autorizações de toda a análise sem filtro de conta ou guia", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [],
    });

    await getAuditAuthorizations(9795);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/audits/9795/authorizations?connection=OPS_Projetos"),
      { credentials: "include" },
    );
  });
});
