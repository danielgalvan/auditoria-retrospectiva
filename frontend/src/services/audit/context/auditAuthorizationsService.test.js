import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getAuditAuthorizations,
  getAdvanceAuditGuides,
  saveAdvanceAuditItemDecision,
  setAdvanceAuditOccurrenceStatus,
  undoAdvanceAuditItemDecision,
} from "./auditAuthorizationsService";
import { API_URL } from "../../common/apiConfig";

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

  it("propaga o erro ao carregar as autorizações e as guias antecipadas", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: false,
      json: async () => ({ detail: "Falha Oracle" }),
    });

    await expect(getAuditAuthorizations(9795)).rejects.toThrow(
      "Não foi possível consultar as autorizações",
    );
    await expect(getAdvanceAuditGuides(9795, 3153)).rejects.toThrow(
      "Não foi possível carregar as guias da auditoria antecipada.",
    );
  });

  it("carrega as guias da transação atual sem cache", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ guides: [], items: [], occurrences: [] }),
    });

    await getAdvanceAuditGuides(9795, 3153);

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_URL}/audits/9795/advance-guides?connection=OPS_Projetos&nr_id_transacao=3153`,
      expect.objectContaining({ credentials: "include", cache: "no-store" }),
    );
  });

  it("salva ou desfaz uma decisão de item com quantidade autorizada formatada", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });
    const item = {
      guideSequence: "291",
      id: "45",
      sourceType: "MATERIAL",
    };

    await saveAdvanceAuditItemDecision(9795, 3153, item, {
      authorizedQuantity: 1.25,
      notes: "Autorizado parcialmente",
    });
    await undoAdvanceAuditItemDecision(9795, 3153, item);

    expect(fetchMock.mock.calls.map(([, options]) => JSON.parse(options.body))).toEqual([
      {
        guide_sequence: 291,
        item_sequence: 45,
        item_type: "MATERIAL",
        authorized_quantity: "1.2500",
        notes: "Autorizado parcialmente",
      },
      { guide_sequence: 291, item_sequence: 45, item_type: "MATERIAL" },
    ]);
    expect(fetchMock.mock.calls[0][0]).toContain("/items/decision?");
    expect(fetchMock.mock.calls[1][0]).toContain("/items/undo-decision?");
  });

  it("altera o estado de ocorrência e traduz o detalhe de erro da API", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ success: true }) });
    fetchMock.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ detail: "Ocorrência não analisável." }),
    });
    const item = { guideSequence: "291", id: "45", sourceType: "PROCEDIMENTO" };
    const occurrence = { id: "1707", type: "G" };

    await setAdvanceAuditOccurrenceStatus(9795, 3153, item, occurrence, true);
    await expect(
      setAdvanceAuditOccurrenceStatus(9795, 3153, item, occurrence, false),
    ).rejects.toThrow("Ocorrência não analisável.");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      guide_sequence: 291,
      item_sequence: 45,
      item_type: "PROCEDIMENTO",
      occurrence_sequence: 1707,
      occurrence_type: "G",
      active: true,
    });
  });
});
