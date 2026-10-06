import { afterEach, describe, expect, it, vi } from "vitest";

import { getAuditBillingItems } from "./billingItemsService";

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
});
