// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { API_URL } from "../../common/apiConfig";
import {
  getTissGlosaReasonCatalog,
  updateTissGlosaReasonsBulk,
  updateTissGlosaReasonsOpinionBulk,
} from "./tissGlosaReasonsCatalogService";

function response(data = {}) {
  return { ok: true, json: vi.fn().mockResolvedValue(data) };
}

beforeEach(() => {
  globalThis.applicationState.set("connection", "OPS_Projetos");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response([])));
});

afterEach(() => {
  globalThis.applicationState.clear();
  vi.unstubAllGlobals();
});

describe("tissGlosaReasonsCatalogService", () => {
  it("carrega o catálogo na conexão ativa", async () => {
    const catalog = [{ sequence: 4, code: "1005", enabled: true }];
    fetch.mockResolvedValueOnce(response(catalog));

    await expect(getTissGlosaReasonCatalog()).resolves.toEqual(catalog);
    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/tiss-glosa-reasons?connection=OPS_Projetos`,
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("envia a atualização de habilitação em lote", async () => {
    fetch.mockResolvedValueOnce(response({ updatedCount: 2 }));

    await expect(updateTissGlosaReasonsBulk([4, 9], true)).resolves.toEqual({ updatedCount: 2 });
    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/tiss-glosa-reasons/bulk?connection=OPS_Projetos`,
      expect.objectContaining({
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason_sequences: [4, 9], enabled: true }),
      }),
    );
  });

  it("envia a configuração de parecer obrigatório em lote", async () => {
    fetch.mockResolvedValueOnce(response({ updatedCount: 2 }));

    await expect(updateTissGlosaReasonsOpinionBulk([4, 9], true)).resolves.toEqual({
      updatedCount: 2,
    });
    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/tiss-glosa-reasons/bulk?connection=OPS_Projetos`,
      expect.objectContaining({
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason_sequences: [4, 9], requires_opinion: true }),
      }),
    );
  });

  it("propaga o detalhe da API e usa mensagem genérica sem JSON válido", async () => {
    fetch.mockResolvedValueOnce({
      ok: false,
      json: vi.fn().mockResolvedValue({ detail: "Motivo fora da versão TISS." }),
    });
    await expect(getTissGlosaReasonCatalog()).rejects.toThrow("Motivo fora da versão TISS.");

    fetch.mockResolvedValueOnce({
      ok: false,
      json: vi.fn().mockRejectedValue(new Error("corpo inválido")),
    });
    await expect(updateTissGlosaReasonsBulk([4], false)).rejects.toThrow(
      "Não foi possível concluir a operação.",
    );
  });
});
