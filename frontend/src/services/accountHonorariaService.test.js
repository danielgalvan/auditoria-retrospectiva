import { afterEach, describe, expect, it, vi } from "vitest";

import { getAccountHonoraria } from "./accountHonorariaService";

describe("account honoraria service", () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("consulta os honorários da conta selecionada", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ items: [] }),
    });

    await getAccountHonoraria(9881, 13407, 2138);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "/audits/9881/account-honoraria?connection=OPS_Projetos&nr_seq_conta=13407&nr_id_transacao=2138",
      ),
      { credentials: "include" },
    );
  });
});
