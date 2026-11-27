// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  clearUserAuditorRoles,
  getUserAuditorCatalog,
  setUserAuditorRoles,
} from "./userAuditorsService";

vi.mock("../../common/apiConfig", () => ({
  API_URL: "http://localhost:5174",
  getSessionConnection: () => "OPS_Projetos",
  getSessionConnectionQuery: () => "connection=OPS_Projetos",
}));

afterEach(() => vi.unstubAllGlobals());

describe("userAuditorsService", () => {
  it("consulta o catálogo na conexão ativa e normaliza o filtro", async () => {
    const payload = [{ username: "T3590", name: "Auditor", eligible: true }];
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => payload });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getUserAuditorCatalog("  t3590  ")).resolves.toEqual(payload);

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:5174/user-auditors?connection=OPS_Projetos&search=t3590",
      { credentials: "include" },
    );
  });

  it("omite busca vazia e envia a atribuição em lote", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => [] })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ updatedCount: 2 }) });
    vi.stubGlobal("fetch", fetchMock);

    await getUserAuditorCatalog("   ");
    await expect(setUserAuditorRoles(["T1", "T2"], "G")).resolves.toEqual({
      updatedCount: 2,
    });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://localhost:5174/user-auditors?connection=OPS_Projetos",
      { credentials: "include" },
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "http://localhost:5174/user-auditors/bulk/role?connection=OPS_Projetos",
      {
        credentials: "include",
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usernames: ["T1", "T2"], role: "G" }),
      },
    );
  });

  it("remove papéis em lote e propaga erro da API", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ deletedCount: 1 }) })
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({ detail: "Não é possível remover o último usuário Gestão." }),
      });
    vi.stubGlobal("fetch", fetchMock);

    await expect(clearUserAuditorRoles(["T3590"])).resolves.toEqual({ deletedCount: 1 });
    await expect(setUserAuditorRoles(["T1"], "E")).rejects.toThrow(
      "Não é possível remover o último usuário Gestão.",
    );

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://localhost:5174/user-auditors/bulk?connection=OPS_Projetos",
      {
        credentials: "include",
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usernames: ["T3590"] }),
      },
    );
  });

  it("usa mensagem padrão quando a API retorna erro sem JSON válido", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => {
          throw new SyntaxError("Resposta inválida");
        },
      }),
    );

    await expect(getUserAuditorCatalog()).rejects.toThrow("Não foi possível concluir a operação.");
  });
});
