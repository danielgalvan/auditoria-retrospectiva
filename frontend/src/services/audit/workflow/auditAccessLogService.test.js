// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { getAuditAccessClientId, startAuditAccessLog } from "./auditAccessLogService";

afterEach(() => {
  globalThis.applicationState.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("auditAccessLogService", () => {
  it("gera um identificador próprio por aba e mantém o mesmo na navegação da aba", () => {
    const firstAuditClient = getAuditAccessClientId(15);
    const sameAuditClient = getAuditAccessClientId("15");
    const secondAuditClient = getAuditAccessClientId(16);

    expect(sameAuditClient).toBe(firstAuditClient);
    expect(secondAuditClient).not.toBe(firstAuditClient);
  });

  it("envia tipo de acesso e identificador da aba na entrada", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ active: true, accessType: "V" }),
    });
    vi.stubGlobal("fetch", fetchSpy);

    await startAuditAccessLog("15", "V");

    const requestUrl = new URL(fetchSpy.mock.calls[0][0]);
    expect(requestUrl.pathname).toBe("/audits/15/access-log/entry");
    expect(requestUrl.searchParams.get("connection")).toBe("OPS_Projetos");
    expect(requestUrl.searchParams.get("access_type")).toBe("V");
    expect(requestUrl.searchParams.get("client_id")).toBeTruthy();
    expect(fetchSpy.mock.calls[0][1]).toMatchObject({
      method: "POST",
      credentials: "include",
    });
  });
});
