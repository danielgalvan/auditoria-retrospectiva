import { afterEach, describe, expect, it, vi } from "vitest";

import { getAuditAuthorizations } from "./auditAuthorizationsService";

describe("audit authorizations service", () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("consulta as autorizações pela guia materializada nos itens faturados", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [],
    });

    await getAuditAuthorizations(9795, 330, 12890);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "/audits/9795/authorizations?connection=OPS_Projetos&nr_seq_guia=330&nr_seq_conta=12890",
      ),
      { credentials: "include" },
    );
  });

  it("permite resolver a guia pela conta se ela não estiver no estado da tela", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [],
    });

    await getAuditAuthorizations(9795, null, 12890);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "/audits/9795/authorizations?connection=OPS_Projetos&nr_seq_conta=12890",
      ),
      { credentials: "include" },
    );
  });
});
