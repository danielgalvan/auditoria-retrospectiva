import { afterEach, describe, expect, it, vi } from "vitest";

import { getAuditOccurrences } from "./auditOccurrencesService";

describe("audit occurrences service", () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("carrega as ocorrências da conta selecionada", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ occurrences: [] }),
    });

    await getAuditOccurrences(1726, 1992);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/audits/1726/occurrences?connection=OPS_Projetos&nr_seq_conta=1992"),
      { credentials: "include" },
    );
  });
});
