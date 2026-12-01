// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { API_URL } from "../../common/apiConfig";
import {
  deleteProfileRole,
  getProfileCatalog,
  getProfileCatalogAccess,
  setProfileRoleActive,
  setProfileRoles,
} from "./profileAuditorsService";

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

describe("profileAuditorsService", () => {
  it("consulta o acesso e o catálogo pela conexão ativa", async () => {
    await getProfileCatalogAccess();
    await getProfileCatalog("auditoria 1284");

    expect(fetch).toHaveBeenNthCalledWith(
      1,
      `${API_URL}/profile-auditors/access?connection=OPS_Projetos`,
      expect.objectContaining({ credentials: "include" }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      `${API_URL}/profile-auditors?connection=OPS_Projetos&search=auditoria+1284`,
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("aplica um papel em lote e altera a situação local do perfil", async () => {
    await setProfileRoles([12, 13], "E");
    await setProfileRoleActive(12, false);

    expect(fetch).toHaveBeenNthCalledWith(
      1,
      `${API_URL}/profile-auditors/bulk/role?connection=OPS_Projetos`,
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ profile_codes: [12, 13], role: "E" }),
      }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      `${API_URL}/profile-auditors/12?connection=OPS_Projetos`,
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ active: false, role: null }),
      }),
    );
  });

  it("remove a configuração sem alterar o cadastro do Tasy e propaga erros HTTP", async () => {
    await deleteProfileRole(12);
    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/profile-auditors/12?connection=OPS_Projetos`,
      expect.objectContaining({ method: "DELETE" }),
    );

    fetch.mockResolvedValueOnce({
      ok: false,
      json: vi.fn().mockResolvedValue({ detail: "Não é possível remover o último perfil Gestão." }),
    });
    await expect(deleteProfileRole(12)).rejects.toThrow(
      "Não é possível remover o último perfil Gestão.",
    );
  });
});
