// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getAuditOccurrenceObservation,
  getAuditOccurrences,
  glossAuditOccurrence,
  releaseAuditOccurrence,
  updateAuditOccurrenceStatus,
} from "./auditOccurrencesService";

describe("audit occurrences service", () => {
  afterEach(() => {
    globalThis.applicationState.clear();
    vi.restoreAllMocks();
  });

  const operations = [
    ["consultar", () => getAuditOccurrences(9885, 13470)],
    ["consultar detalhes", () => getAuditOccurrenceObservation(9885, 13470, 58914)],
    ["alterar situação", () => updateAuditOccurrenceStatus(9885, 13470, 1, false)],
    ["glosar", () => glossAuditOccurrence(9885, 13470, 1, { reason: 27, opinion: "Parecer" })],
    [
      "liberar",
      () =>
        releaseAuditOccurrence(9885, 13470, 1, { reason: 2, opinion: "Parecer", transactionId: 1 }),
    ],
  ];

  it.each(operations)("exige conexão para %s", async (_, operation) => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    expect(operation).toThrow("Nenhuma conexão selecionada");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(operations)("não reporta sucesso se o servidor falhar ao %s", async (_, operation) => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: false,
      json: async () => ({}),
    });
    await expect(operation()).rejects.toThrow(/Não foi possível/);
  });

  it("carrega as ocorrências da conta selecionada", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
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

  it("carrega observação e documentação da ocorrência selecionada", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ observation: "Observação", clientDocumentation: "Documento" }),
    });

    await expect(
      getAuditOccurrenceObservation(1726, 1992, 58914, { procedureAccountId: "62442" }),
    ).resolves.toEqual({
      observation: "Observação",
      clientDocumentation: "Documento",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "/audits/1726/occurrences/58914/observation?connection=OPS_Projetos&nr_seq_conta=1992&nr_seq_conta_proc=62442",
      ),
      { credentials: "include" },
    );
  });

  it("envia o contexto pai e filho ao carregar ocorrências de um honorário", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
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
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ occurrences: [] }),
    });

    await updateAuditOccurrenceStatus(1726, 1992, 81, false);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "/audits/1726/occurrences/81?connection=OPS_Projetos&nr_seq_conta=1992",
      ),
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ active: false }),
      }),
    );
  });

  it("envia motivo, parecer e contexto do item para glosar a ocorrência", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ occurrences: [] }),
    });

    await glossAuditOccurrence(9885, 13528, 1, {
      reason: "27",
      opinion: "Parecer",
      itemContext: { procedureAccountId: 62801 },
    });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "/audits/9885/occurrences/1/gloss?connection=OPS_Projetos&nr_seq_conta=13528",
      ),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          nr_seq_mot_liberacao: 27,
          ds_parecer: "Parecer",
          nr_seq_conta_proc: 62801,
          nr_seq_conta_mat: null,
          nr_seq_proc_partic: null,
        }),
      }),
    );
  });

  it("envia motivo, parecer e transação para liberar o item", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ transactionId: 2606, occurrences: [] }),
    });

    await releaseAuditOccurrence(9885, 13528, 4, {
      reason: "38",
      opinion: "Observação",
      transactionId: 2606,
      itemContext: { procedureAccountId: 62801 },
    });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "/audits/9885/occurrences/4/release?connection=OPS_Projetos&nr_seq_conta=13528",
      ),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          nr_seq_mot_liberacao: 38,
          ds_parecer: "Observação",
          nr_id_transacao: 2606,
          nr_seq_conta_proc: 62801,
          nr_seq_conta_mat: null,
          nr_seq_proc_partic: null,
        }),
      }),
    );
  });
});
