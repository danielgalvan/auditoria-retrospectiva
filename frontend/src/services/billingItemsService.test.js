import { afterEach, describe, expect, it, vi } from "vitest";

import { getAuditBillingItems } from "./billingItemsService";

describe("billing items service", () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("preserva a mensagem retornada pela API quando os itens não podem ser ativados", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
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
});
