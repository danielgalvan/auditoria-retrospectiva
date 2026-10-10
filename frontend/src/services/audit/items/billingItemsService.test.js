import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getAuditBillingItems,
  getAuditBillingItemChecks,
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
