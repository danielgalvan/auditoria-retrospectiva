import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getInterfaceConfigurations,
  saveDiscountQuantityInput,
  saveRoleAssignmentMode,
  saveShowProfileSwitcher,
  saveShowAuditValues,
} from "./interfaceConfigurationService";

vi.mock("../../common/apiConfig", () => ({
  API_URL: "http://localhost:5174",
  getSessionConnection: () => "OPS_Projetos",
}));

afterEach(() => vi.unstubAllGlobals());

describe("interfaceConfigurationService", () => {
  it("consulta as configurações na conexão da sessão", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ showAuditValues: false }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getInterfaceConfigurations()).resolves.toEqual({ showAuditValues: false });
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:5174/interface-configurations?connection=OPS_Projetos",
      { credentials: "include" },
    );
  });

  it("salva o valor como booleano usando PUT", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ showAuditValues: false }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await saveShowAuditValues(0);

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:5174/interface-configurations/show-audit-values?connection=OPS_Projetos",
      {
        credentials: "include",
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: false }),
      },
    );
  });

  it("salva o modo de quantidade liberada usando PUT", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ discountQuantityInput: "released" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(saveDiscountQuantityInput("released")).resolves.toEqual({
      discountQuantityInput: "released",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:5174/interface-configurations/discount-quantity-input?connection=OPS_Projetos",
      {
        credentials: "include",
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "released" }),
      },
    );
  });

  it("salva o modo de atribuição de papel por usuário", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ roleAssignmentMode: "user" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(saveRoleAssignmentMode("user")).resolves.toEqual({
      roleAssignmentMode: "user",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:5174/interface-configurations/role-assignment-mode?connection=OPS_Projetos",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ mode: "user" }),
      }),
    );
  });

  it("salva a visibilidade da troca de perfil", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ showProfileSwitcher: false }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(saveShowProfileSwitcher(false)).resolves.toEqual({
      showProfileSwitcher: false,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:5174/interface-configurations/show-profile-switcher?connection=OPS_Projetos",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ enabled: false }),
      }),
    );
  });

  it("propaga a mensagem de erro retornada pela API", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({ detail: "Sem permissão" }),
      }),
    );

    await expect(saveShowAuditValues(true)).rejects.toThrow("Sem permissão");
  });

  it("usa a mensagem padrão quando a resposta de erro não contém JSON válido", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => {
          throw new SyntaxError("Resposta inválida");
        },
      }),
    );

    await expect(getInterfaceConfigurations()).rejects.toThrow(
      "Não foi possível acessar as configurações da interface.",
    );
  });
});
