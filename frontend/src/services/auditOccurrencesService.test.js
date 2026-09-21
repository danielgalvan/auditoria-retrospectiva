import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getAuditOccurrences,
  updateAuditOccurrenceStatus,
} from "./auditOccurrencesService";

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

  it("envia o contexto pai e filho ao carregar ocorrências de um honorário", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ occurrences: [] }),
    });

    await getAuditOccurrences(1726, 1992, {
      procedureAccountId: 62442,
      procedureParticipantId: 990,
    });

    expect(fetchMock.mock.calls[0][0]).toContain("nr_seq_conta_proc=62442");
    expect(fetchMock.mock.calls[0][0]).toContain("nr_seq_proc_partic=990");
  });

  it("atualiza a situação de uma ocorrência materializada", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ occurrences: [] }),
    });

    await updateAuditOccurrenceStatus(1726, 1992, 81, false);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/audits/1726/occurrences/81?connection=OPS_Projetos&nr_seq_conta=1992"),
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ active: false }),
      }),
    );
  });
});
