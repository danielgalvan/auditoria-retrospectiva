// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { API_URL } from "../../common/apiConfig";
import { getOccurrenceCatalog, updateOccurrenceConfiguration } from "./occurrencesCatalogService";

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

describe("occurrencesCatalogService", () => {
  it("carrega dados atuais sem reutilizar resposta em cache", async () => {
    const catalog = [{ sequence: 119, occurrenceType: "A", enabled: true }];
    fetch.mockResolvedValueOnce(response(catalog));

    await expect(getOccurrenceCatalog()).resolves.toEqual(catalog);
    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/occurrence-catalogs?connection=OPS_Projetos`,
      expect.objectContaining({ credentials: "include", cache: "no-store" }),
    );
  });

  it("salva o tipo e a habilitação da ocorrência", async () => {
    const configuration = { occurrenceType: "A", enabled: true };
    fetch.mockResolvedValueOnce(response({ sequence: 119, ...configuration }));

    await expect(updateOccurrenceConfiguration(119, configuration)).resolves.toEqual({
      sequence: 119,
      ...configuration,
    });
    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/occurrence-catalogs/119?connection=OPS_Projetos`,
      expect.objectContaining({
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ occurrence_type: "A", enabled: true }),
      }),
    );
  });
});
