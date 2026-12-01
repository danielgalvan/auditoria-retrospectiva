// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { getApplicationLogs } from "./applicationLogsService";

const filters = {
  dateFrom: "2026-10-01",
  dateTo: "2026-10-06",
  username: "t3590",
  profileCode: "10",
  category: "ACCESS",
  action: "screen_opened",
  outcome: "SUCCEEDED",
  resourceType: "SCREEN",
  resourceId: "audit_list",
  operationId: "00000000-0000-4000-8000-000000000001",
};

afterEach(() => {
  globalThis.applicationState.clear();
  vi.restoreAllMocks();
});

describe("application logs service", () => {
  it("carrega eventos com os filtros e a paginação selecionados", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const payload = { items: [], total: 0, offset: 50, limit: 25 };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => payload,
    });

    await expect(getApplicationLogs(filters, { offset: 50, limit: 25 })).resolves.toEqual(payload);
    const requestUrl = new URL(fetchMock.mock.calls[0][0]);
    expect(requestUrl.pathname).toBe("/logs/");
    expect(requestUrl.searchParams.get("connection")).toBe("OPS_Projetos");
    expect(requestUrl.searchParams.get("date_from")).toBe("2026-10-01");
    expect(requestUrl.searchParams.get("category")).toBe("ACCESS");
    expect(requestUrl.searchParams.get("operation_id")).toBe(filters.operationId);
    expect(requestUrl.searchParams.get("offset")).toBe("50");
    expect(requestUrl.searchParams.get("limit")).toBe("25");
    expect(fetchMock.mock.calls[0][1]).toEqual({ credentials: "include" });
  });

  it("não envia filtros opcionais vazios", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ items: [], total: 0, offset: 0, limit: 50 }),
    });

    await getApplicationLogs({ dateFrom: "2026-10-01", dateTo: "2026-10-06" });
    const requestUrl = new URL(fetchMock.mock.calls[0][0]);
    expect(requestUrl.searchParams.get("date_from")).toBe("2026-10-01");
    expect(requestUrl.searchParams.has("category")).toBe(false);
    expect(requestUrl.searchParams.has("username")).toBe(false);
  });

  it("rejeita quando falta conexão e quando a API retorna erro", async () => {
    await expect(getApplicationLogs(filters)).rejects.toThrow("Nenhuma conexão selecionada");

    globalThis.applicationState.set("connection", "OPS_Projetos");
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({}),
    });
    await expect(getApplicationLogs(filters)).rejects.toMatchObject({
      message: "Erro ao carregar eventos de auditoria.",
      status: 503,
    });
  });
});
