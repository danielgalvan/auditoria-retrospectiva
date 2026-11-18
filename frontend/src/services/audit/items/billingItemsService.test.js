// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getAuditBillingItems,
  getBillingItemAccessRoutes,
  getAuditBillingItemChecks,
  addTissGlosaToBillingItem,
  glossAuditBillingItem,
  releaseAuditBillingItem,
  processAuditBillingItemsBatch,
  updateAuditBillingItemAccessRoute,
  updateAllAuditBillingItemChecks,
  updateAuditBillingItemCheck,
} from "./billingItemsService";
import { API_URL } from "../../common/apiConfig";

describe("billing items service", () => {
  afterEach(() => {
    globalThis.applicationState.clear();
    vi.restoreAllMocks();
  });

  it("preserva a mensagem retornada pela API quando os itens não podem ser ativados", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ detail: "Itens faturados indisponíveis." }),
    });

    await expect(getAuditBillingItems(9815)).rejects.toMatchObject({
      message: "Itens faturados indisponíveis.",
      status: 409,
    });
  });

  it("busca os itens da auditoria sem restringir a conta", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ items: [], generalItems: [], header: {} }),
    });

    await getAuditBillingItems(9826);

    expect(fetchMock.mock.calls[0][0]).not.toContain("nr_seq_conta=");
    expect(fetchMock.mock.calls[0][0]).toContain("include_general_items=false");
  });

  it("pede itens detalhados sem criar outra transação", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ items: [], generalItems: [] }),
    });

    await getAuditBillingItems(9826, {
      includeGeneralItems: true,
      transactionId: 2077,
    });

    expect(fetchMock.mock.calls[0][0]).toContain("include_general_items=true");
    expect(fetchMock.mock.calls[0][0]).toContain("transaction_id=2077");
  });

  it("carrega as vias de acesso e preserva o erro detalhado da API", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ items: [{ code: "M", description: "Múltipla" }] }),
    });
    fetchMock.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ detail: "Catálogo indisponível." }),
    });

    await expect(getBillingItemAccessRoutes(9885)).resolves.toEqual([
      { code: "M", description: "Múltipla" },
    ]);
    await expect(getBillingItemAccessRoutes(9885)).rejects.toThrow("Catálogo indisponível.");
    expect(fetchMock.mock.calls[0][0]).toContain("/audits/9885/billing-items/access-routes?");
  });

  it("envia as três decisões do item com seus campos numéricos", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });
    const item = {
      accountNumber: "13407",
      procedureAccountId: "61383",
      materialAccountId: "",
      procedureParticipantId: "90",
    };

    await addTissGlosaToBillingItem(9885, 3153, item, "1707");
    await glossAuditBillingItem(9885, 3153, item, {
      reason: "1602",
      discountedQuantity: "2.5",
      notes: "Revisado",
    });
    await releaseAuditBillingItem(9885, 3153, item, {
      reason: "2001",
      releasedQuantity: "1",
      notes: "Liberado parcialmente",
    });

    expect(fetchMock.mock.calls.map(([, options]) => JSON.parse(options.body))).toEqual([
      {
        account_number: 13407,
        procedure_account_id: 61383,
        material_account_id: null,
        procedure_participant_id: 90,
        tiss_motive_id: 1707,
      },
      {
        account_number: 13407,
        procedure_account_id: 61383,
        material_account_id: null,
        procedure_participant_id: 90,
        motive_id: 1602,
        discounted_quantity: 2.5,
        notes: "Revisado",
      },
      {
        account_number: 13407,
        procedure_account_id: 61383,
        material_account_id: null,
        procedure_participant_id: 90,
        motive_id: 2001,
        released_quantity: 1,
        notes: "Liberado parcialmente",
      },
    ]);
  });

  it("envia as quatro operações em um único lote com os itens normalizados", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, elapsedMs: 1200 }),
    });
    const item = {
      id: 101,
      accountNumber: "5546",
      procedureAccountId: "36975",
      billedQuantity: 5,
      discountedQuantity: 2,
      releasedQuantity: 3,
    };

    for (const operation of ["gloss", "undo_gloss", "release", "undo_release"]) {
      await processAuditBillingItemsBatch(3702, 2077, {
        operation,
        motiveId: 18,
        tissMotiveId: 1707,
        notes: "Revisado",
        items: [item],
      });
    }

    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(fetchMock.mock.calls[0][0]).toContain("/audits/3702/billing-items/batch?");
    expect(fetchMock.mock.calls[0][1].method).toBe("POST");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      operation_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      operation: "gloss",
      purpose: "selected_items",
      display_details: {},
      motive_id: 18,
      tiss_motive_id: 1707,
      notes: "Revisado",
      items: [
        {
          client_id: "101",
          account_number: 5546,
          procedure_account_id: 36975,
          material_account_id: null,
          procedure_participant_id: null,
          billed_quantity: 5,
          discounted_quantity: 2,
          released_quantity: 3,
          work_item_id: 101,
        },
      ],
    });
    expect(JSON.parse(fetchMock.mock.calls[3][1].body).operation).toBe("undo_release");
  });

  it("atualiza a via de acesso e reporta os erros de gravação", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ success: true }) });
    fetchMock.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ detail: "O item não é honorário." }),
    });
    const item = { accountNumber: "13407", procedureAccountId: "61383" };

    await expect(updateAuditBillingItemAccessRoute(9885, 3153, item, "M")).resolves.toEqual({
      success: true,
    });
    await expect(updateAuditBillingItemAccessRoute(9885, 3153, item, "M")).rejects.toThrow(
      "O item não é honorário.",
    );
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      method: "PUT",
      body: JSON.stringify({
        account_number: 13407,
        procedure_account_id: 61383,
        access_route_code: "M",
      }),
    });
  });

  it("repassa o sinal de cancelamento para a requisição", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const controller = new AbortController();
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ items: [] }),
    });

    await getAuditBillingItems(9826, { signal: controller.signal });

    expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal);
  });

  it("consulta as conferências com transação e sinal de cancelamento", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const controller = new AbortController();
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ checks: [] }),
    });

    await expect(
      getAuditBillingItemChecks(9885, 3153, { signal: controller.signal }),
    ).resolves.toEqual({
      checks: [],
    });

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_URL}/audits/9885/billing-item-checks?connection=OPS_Projetos&transaction_id=3153`,
      expect.objectContaining({ method: "GET", credentials: "include", signal: controller.signal }),
    );
  });

  it("envia o identificador e o estado da conferência individual", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ checked: true }),
    });

    await updateAuditBillingItemCheck(9885, 3153, { itemType: "IC", sourceId: "407" }, true);

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_URL}/audits/9885/billing-item-checks?connection=OPS_Projetos&transaction_id=3153`,
      expect.objectContaining({
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item_type: "IC", source_id: 407, checked: true }),
      }),
    );
  });

  it("envia a conferência em lote e propaga o erro da API", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ updatedCount: 3 }) });
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 409,
      json: async () => ({ detail: "A transação foi encerrada." }),
    });

    await updateAllAuditBillingItemChecks(9885, 3153, false);
    await expect(getAuditBillingItemChecks(9885, 3153)).rejects.toMatchObject({
      message: "A transação foi encerrada.",
      status: 409,
    });

    expect(fetchMock.mock.calls[0][0]).toBe(
      `${API_URL}/audits/9885/billing-item-checks/all?connection=OPS_Projetos&transaction_id=3153`,
    );
    expect(fetchMock.mock.calls[0][1].body).toBe(JSON.stringify({ checked: false }));
  });
});
