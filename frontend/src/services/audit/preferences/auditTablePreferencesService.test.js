// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { API_URL } from "../../common/apiConfig";
import {
  deleteAuditTablePreference,
  getAuditTablePreference,
  saveAuditTablePreference,
} from "./auditTablePreferencesService";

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

describe("auditTablePreferencesService", () => {
  it("consulta a origem escolhida e mantém a sessão", async () => {
    await getAuditTablePreference("layout", "profile");

    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/audit-table-preferences/layout?connection=OPS_Projetos&source=profile&context=audit_list`,
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("salva o layout no escopo informado", async () => {
    const preference = {
      columnOrder: ["status", "provider"],
      visibleColumnIds: ["status", "provider"],
      columnWidths: { provider: 340 },
    };
    await saveAuditTablePreference("layout", "area", preference);

    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/audit-table-preferences/layout/area?connection=OPS_Projetos&context=audit_list`,
      expect.objectContaining({
        method: "PUT",
        credentials: "include",
        body: JSON.stringify({ preference }),
      }),
    );
  });

  it("exclui somente o escopo e propaga erros da API", async () => {
    await deleteAuditTablePreference("layout", "user");
    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/audit-table-preferences/layout/user?connection=OPS_Projetos&context=audit_list&ignore_missing=false`,
      expect.objectContaining({ method: "DELETE", credentials: "include" }),
    );

    fetch.mockResolvedValueOnce({
      ok: false,
      json: vi.fn().mockResolvedValue({ detail: "Configuração não encontrada." }),
    });
    await expect(deleteAuditTablePreference("layout", "profile")).rejects.toThrow(
      "Configuração não encontrada.",
    );
  });

  it("aplica contexto isolado e exclusão idempotente aos itens faturados", async () => {
    await getAuditTablePreference("layout", "user", "billing_items");
    await saveAuditTablePreference("layout", "user", { columnOrder: [] }, "billing_items");
    await deleteAuditTablePreference("layout", "user", "billing_items", true);

    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      `${API_URL}/audit-table-preferences/layout?connection=OPS_Projetos&source=user&context=billing_items`,
      `${API_URL}/audit-table-preferences/layout/user?connection=OPS_Projetos&context=billing_items`,
      `${API_URL}/audit-table-preferences/layout/user?connection=OPS_Projetos&context=billing_items&ignore_missing=true`,
    ]);
  });
});
