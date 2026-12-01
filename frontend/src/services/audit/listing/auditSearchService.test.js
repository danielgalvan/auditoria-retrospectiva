// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { searchAudits, searchBeneficiaries, searchProviders } from "./auditSearchService";

describe("auditSearchService", () => {
  afterEach(() => {
    globalThis.applicationState.clear();
    vi.restoreAllMocks();
  });

  it("executa a ativação nativa pela rota principal de auditorias", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ transactionId: 2551, audits: [] }),
    });

    await searchAudits({ nr_seq_analise: 9145 });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/audits/search?connection=OPS_Projetos"),
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("busca sugestões de beneficiário na conexão da sessão", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [{ id: "18", name: "Anne Souza" }],
    });

    await expect(searchBeneficiaries("Anne")).resolves.toEqual([{ id: "18", name: "Anne Souza" }]);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/audits/beneficiary-search?connection=OPS_Projetos&name=Anne"),
      { credentials: "include" },
    );
  });

  it("busca sugestões de prestador com os parâmetros e credenciais da sessão", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [{ id: "161", code: "27014", name: "Hospital XV Ltda" }],
    });

    await expect(searchProviders("Hospital XV & Filhos")).resolves.toEqual([
      { id: "161", code: "27014", name: "Hospital XV Ltda" },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "/audits/provider-search?connection=OPS_Projetos&name=Hospital+XV+%26+Filhos",
      ),
      { credentials: "include" },
    );
  });

  it("rejeita a busca de prestadores quando a API responde com erro", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok: false, json: async () => ({}) });

    await expect(searchProviders("Hospital XV")).rejects.toThrow("Erro ao buscar prestadores");
  });

  it("não chama a API sem conexão selecionada", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");

    await expect(searchProviders("Hospital XV")).rejects.toThrow("Nenhuma conexão selecionada");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
