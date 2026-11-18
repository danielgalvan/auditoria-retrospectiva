// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { API_URL } from "../../common/apiConfig";
import {
  getDiscountReasonCatalog,
  updateDiscountReason,
  updateDiscountReasonsBulk,
} from "./discountReasonsCatalogService";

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

describe("discountReasonsCatalogService", () => {
  it("carrega catálogo discriminando o tipo do motivo", async () => {
    fetch.mockResolvedValueOnce(response([{ sequence: 7 }]));

    await expect(getDiscountReasonCatalog("S")).resolves.toEqual([{ sequence: 7 }]);
    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/discount-reason-catalogs/S?connection=OPS_Projetos`,
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("atualiza um motivo, incluindo o parecer quando enviado", async () => {
    const changes = { active: true, requires_opinion: true, opinion: "Parecer ajustado" };

    await updateDiscountReason("N", 32, changes);

    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/discount-reason-catalogs/N/32?connection=OPS_Projetos`,
      expect.objectContaining({
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      }),
    );
  });

  it("atualiza em lote e reporta erros devolvidos pela API", async () => {
    const changes = { active: false, requires_opinion: false };
    fetch.mockResolvedValueOnce(response({ updatedCount: 2 }));

    await expect(updateDiscountReasonsBulk("N", [7, 8], changes)).resolves.toEqual({
      updatedCount: 2,
    });
    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/discount-reason-catalogs/N/bulk?connection=OPS_Projetos`,
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ motive_sequences: [7, 8], ...changes }),
      }),
    );

    fetch.mockResolvedValueOnce({
      ok: false,
      json: vi.fn().mockResolvedValue({ detail: "Sessão expirada." }),
    });
    await expect(getDiscountReasonCatalog("N")).rejects.toThrow("Sessão expirada.");
  });

  it("usa mensagem genérica quando a API retorna erro sem corpo JSON", async () => {
    fetch.mockResolvedValueOnce({
      ok: false,
      json: vi.fn().mockRejectedValue(new Error("resposta inválida")),
    });

    await expect(updateDiscountReason("N", 12, { active: false })).rejects.toThrow(
      "Não foi possível concluir a operação.",
    );
  });
});
