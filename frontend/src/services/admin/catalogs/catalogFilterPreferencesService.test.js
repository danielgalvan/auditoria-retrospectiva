// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { API_URL } from "../../common/apiConfig";
import {
  getCatalogFilterPreference,
  saveCatalogFilterPreference,
} from "./catalogFilterPreferencesService";

function successfulResponse(data = {}) {
  return { ok: true, json: vi.fn().mockResolvedValue(data) };
}

beforeEach(() => {
  globalThis.applicationState.set("connection", "OPS_Projetos");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(successfulResponse()));
});

afterEach(() => {
  globalThis.applicationState.clear();
  vi.unstubAllGlobals();
});

describe("catalogFilterPreferencesService", () => {
  it("carrega os filtros de contexto sem classificação", async () => {
    await getCatalogFilterPreference("profiles");

    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/catalog-filter-preferences/profiles?connection=OPS_Projetos`,
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("salva filtros de grupos associados à classificação", async () => {
    const filters = { search: "ACM", status: "active", role: "E" };
    await saveCatalogFilterPreference("groups", filters, 10);

    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/catalog-filter-preferences/groups?connection=OPS_Projetos&classification_sequence=10`,
      expect.objectContaining({
        method: "PUT",
        credentials: "include",
        body: JSON.stringify({ filters }),
      }),
    );
  });

  it("carrega e salva filtros de papéis por usuário", async () => {
    const filters = { filter: "dgalvan", roleFilter: "G" };
    const path = `${API_URL}/catalog-filter-preferences/user_auditors?connection=OPS_Projetos`;

    await getCatalogFilterPreference("user_auditors");
    await saveCatalogFilterPreference("user_auditors", filters);

    expect(fetch).toHaveBeenNthCalledWith(
      1,
      path,
      expect.objectContaining({ credentials: "include" }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      path,
      expect.objectContaining({
        method: "PUT",
        credentials: "include",
        body: JSON.stringify({ filters }),
      }),
    );
  });

  it("rejeita contextos inválidos, classificação ausente e erros HTTP", async () => {
    await expect(getCatalogFilterPreference("area")).rejects.toThrow("Contexto");
    await expect(getCatalogFilterPreference("groups")).rejects.toThrow("classificação");
    await expect(getCatalogFilterPreference("profiles", 10)).rejects.toThrow(
      "não aceita uma classificação",
    );

    fetch.mockResolvedValueOnce({
      ok: false,
      json: vi.fn().mockResolvedValue({ detail: "Sessão expirada." }),
    });
    await expect(getCatalogFilterPreference("classifications")).rejects.toThrow("Sessão expirada.");
  });
});
