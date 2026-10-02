import { afterEach, describe, expect, it, vi } from "vitest";

import { clearApplicationLogs, getApplicationLogs } from "./applicationLogsService";

afterEach(() => {
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe("application logs service", () => {
  it("loads logs and adds the selected category to the query", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    const payload = [{ category: "api" }];
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => payload,
    });

    await expect(getApplicationLogs("api")).resolves.toEqual(payload);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/logs/?connection=OPS_Projetos&category=api"),
      { credentials: "include" },
    );
  });

  it("omits an empty category and rejects when the connection is missing", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [],
    });

    await getApplicationLogs();
    expect(fetchMock.mock.calls[0][0]).toContain("/logs/?connection=OPS_Projetos");
    expect(fetchMock.mock.calls[0][0]).not.toContain("category=");

    sessionStorage.clear();
    await expect(clearApplicationLogs()).rejects.toThrow("Nenhuma conexão selecionada");
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("clears logs with DELETE and returns the server result", async () => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    const payload = { deleted: 4 };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => payload,
    });

    await expect(clearApplicationLogs("api")).resolves.toEqual(payload);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/logs/?connection=OPS_Projetos&category=api"),
      { method: "DELETE", credentials: "include" },
    );
  });

  it.each([
    [getApplicationLogs, "Erro ao carregar logs da aplicação"],
    [clearApplicationLogs, "Erro ao limpar logs da aplicação"],
  ])("reports server errors", async (request, message) => {
    sessionStorage.setItem("connection", "OPS_Projetos");
    vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok: false });

    await expect(request()).rejects.toThrow(message);
  });
});
