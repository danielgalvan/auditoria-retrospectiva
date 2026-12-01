// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { getSession, login, logout, renewTasySession } from "./authService";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("authService", () => {
  it("envia as credenciais e inclui o cookie de sessão na autenticação", async () => {
    const credentials = { username: "t3590", password: "senha", connection: "OPS_Projetos" };
    const session = { username: "t3590", connection: "OPS_Projetos" };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue(session),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(login(credentials)).resolves.toEqual(session);

    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("/auth/login"), {
      credentials: "include",
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credentials),
    });
  });

  it("recupera a sessão atual enviando o cookie", async () => {
    const session = { username: "t3590", connection: "OPS_Projetos" };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue(session),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getSession()).resolves.toEqual(session);

    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("/auth/session"), {
      credentials: "include",
    });
  });

  it("renova a sessão Tasy sem enviar senha", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ renewed: true }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(renewTasySession()).resolves.toEqual({ renewed: true });

    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("/auth/tasy-session/renewal"), {
      credentials: "include",
      method: "POST",
    });
  });

  it("encerra a sessão e aceita resposta sem conteúdo", async () => {
    const json = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 204, json });
    vi.stubGlobal("fetch", fetchMock);

    await expect(logout()).resolves.toBeNull();

    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("/auth/logout"), {
      credentials: "include",
      method: "POST",
    });
    expect(json).not.toHaveBeenCalled();
  });

  it("propaga a mensagem de credenciais inválidas retornada pelo backend", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: vi.fn().mockResolvedValue({ detail: "Usuário ou senha inválidos." }),
      }),
    );

    await expect(login({ username: "t3590", password: "incorreta" })).rejects.toThrow(
      "Usuário ou senha inválidos.",
    );
  });

  it("usa uma mensagem padrão se a resposta de erro não tiver JSON válido", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: vi.fn().mockRejectedValue(new Error("Resposta inválida")),
      }),
    );

    await expect(getSession()).rejects.toThrow("Não foi possível autenticar.");
  });
});
