// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { getAvailableUserProfiles, setCurrentUserProfile } from "./profileSwitcherService";

afterEach(() => {
  globalThis.applicationState.clear();
  vi.unstubAllGlobals();
});

describe("profileSwitcherService", () => {
  it("consulta os perfis disponíveis na conexão da sessão", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const payload = { currentProfileCode: 10, profiles: [] };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => payload }));

    await expect(getAvailableUserProfiles()).resolves.toEqual(payload);

    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/profile-switcher\?connection=OPS_Projetos$/),
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("envia o perfil escolhido e propaga erros de autorização da API", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ profileCode: 77 }) })
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({ detail: "Perfil indisponível" }),
      });
    vi.stubGlobal("fetch", fetchMock);

    await expect(setCurrentUserProfile(77)).resolves.toEqual({ profileCode: 77 });
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      expect.stringMatching(/\/profile-switcher\/current\?connection=OPS_Projetos$/),
      expect.objectContaining({
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile_code: 77 }),
      }),
    );
    await expect(setCurrentUserProfile(999)).rejects.toThrow("Perfil indisponível");
  });
});
