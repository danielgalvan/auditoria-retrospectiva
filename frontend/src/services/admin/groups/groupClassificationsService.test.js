// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { API_URL } from "../../common/apiConfig";
import {
  deleteGroupClassification,
  deleteGroupRole,
  enableGroupClassification,
  getGroupClassificationCatalog,
  getConfiguredGroupClassifications,
  getGroupsForClassification,
  setGroupRole,
  setGroupClassificationActive,
  setGroupRoles,
} from "./groupClassificationsService";

function successfulResponse(data = {}) {
  return {
    ok: true,
    json: vi.fn().mockResolvedValue(data),
  };
}

beforeEach(() => {
  globalThis.applicationState.set("connection", "OPS_Projetos");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(successfulResponse()));
});

afterEach(() => {
  globalThis.applicationState.clear();
  vi.unstubAllGlobals();
});

describe("groupClassificationsService", () => {
  it("carrega o catálogo e habilita, inativa ou exclui uma classificação", async () => {
    await getGroupClassificationCatalog();
    await enableGroupClassification(10);
    await setGroupClassificationActive(10, false);
    await deleteGroupClassification(10);

    expect(fetch).toHaveBeenNthCalledWith(
      1,
      `${API_URL}/group-classifications/catalog?connection=OPS_Projetos`,
      expect.objectContaining({ credentials: "include" }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      `${API_URL}/group-classifications/10?connection=OPS_Projetos`,
      expect.objectContaining({ method: "POST" }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      3,
      `${API_URL}/group-classifications/10?connection=OPS_Projetos`,
      expect.objectContaining({ method: "PUT", body: JSON.stringify({ active: false }) }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      4,
      `${API_URL}/group-classifications/10?connection=OPS_Projetos`,
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("consulta os grupos e as classificações habilitadas pela conexão da sessão", async () => {
    await getGroupsForClassification(10);
    await getConfiguredGroupClassifications();

    expect(fetch).toHaveBeenNthCalledWith(
      1,
      `${API_URL}/group-classifications/10/groups?connection=OPS_Projetos`,
      expect.objectContaining({ credentials: "include" }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      `${API_URL}/group-classifications?connection=OPS_Projetos`,
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("usa PUT para salvar o papel ou inativar a configuração do grupo", async () => {
    await setGroupRole(10, 25, "E");
    await setGroupRole(10, 25, "E", false);

    expect(fetch).toHaveBeenNthCalledWith(
      1,
      `${API_URL}/group-classifications/10/groups/25?connection=OPS_Projetos`,
      expect.objectContaining({ method: "PUT", body: JSON.stringify({ role: "E", active: true }) }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      `${API_URL}/group-classifications/10/groups/25?connection=OPS_Projetos`,
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ role: "E", active: false }),
      }),
    );
  });

  it("usa PUT para aplicar um papel aos grupos selecionados em lote", async () => {
    await setGroupRoles(10, [25, 26, 27], "E");

    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/group-classifications/10/groups/bulk/role?connection=OPS_Projetos`,
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ group_sequences: [25, 26, 27], role: "E" }),
      }),
    );
  });

  it("usa DELETE para remover somente a configuração do grupo", async () => {
    await deleteGroupRole(10, 25);

    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/group-classifications/10/groups/25?connection=OPS_Projetos`,
      expect.objectContaining({ method: "DELETE", credentials: "include" }),
    );
  });

  it("propaga a mensagem de erro retornada pela API", async () => {
    fetch.mockResolvedValueOnce({
      ok: false,
      json: vi.fn().mockResolvedValue({ detail: "Classificação não habilitada." }),
    });

    await expect(getGroupsForClassification(10)).rejects.toThrow("Classificação não habilitada.");
  });

  it("usa a mensagem padrão quando a API de erro não retorna JSON", async () => {
    fetch.mockResolvedValueOnce({
      ok: false,
      json: vi.fn().mockRejectedValue(new Error("resposta inválida")),
    });

    await expect(getGroupClassificationCatalog()).rejects.toThrow(
      "Não foi possível concluir a operação.",
    );
  });
});
