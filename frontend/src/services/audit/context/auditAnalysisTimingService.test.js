// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import { getAuditAnalysisTiming } from "./auditAnalysisTimingService";

describe("getAuditAnalysisTiming", () => {
  it("solicita o contexto de tempos da auditoria", async () => {
    globalThis.applicationState.set("connection", "OPS_Projetos");
    const fetchMock = vi.fn(() =>
      Promise.resolve({ ok: true, json: () => Promise.resolve({ totalAnalysisTime: "02:10" }) }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAuditAnalysisTiming(9885)).resolves.toEqual({ totalAnalysisTime: "02:10" });

    expect(fetchMock.mock.calls[0][0]).toContain("/audits/9885/analysis-timing");
  });
});
