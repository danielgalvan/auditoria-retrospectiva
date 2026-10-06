import { afterEach, describe, expect, it, vi } from "vitest";

import { getAccountHonoraria } from "./accountHonorariaService";

describe("account honoraria service", () => {
  afterEach(() => {
    globalThis.applicationState.clear();
    vi.restoreAllMocks();
  });

  it("consulta os honorários da conta selecionada", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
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

  it("rejeita ausência de conexão, erro detalhado e resposta sem detalhe", async () => {
    await expect(getAccountHonoraria(9881, 13407, 2138)).rejects.toThrow(
      "Nenhuma conexão selecionada",
    );
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ detail: "Conta sem honorários" }),
    });
    await expect(getAccountHonoraria(9881, 13407, 2138)).rejects.toThrow("Conta sem honorários");

    fetchMock.mockResolvedValueOnce({
      ok: false,
      json: async () => {
        throw new Error("bad json");
      },
    });
    await expect(getAccountHonoraria(9881, 13407, 2138)).rejects.toThrow(
      "Erro ao buscar honorários da conta",
    );
  });
});
