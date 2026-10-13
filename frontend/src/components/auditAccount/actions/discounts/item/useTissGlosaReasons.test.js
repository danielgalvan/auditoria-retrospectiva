import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useTissGlosaReasons } from "./useTissGlosaReasons";

const mocks = vi.hoisted(() => ({ getAuditTissGlosaReasons: vi.fn() }));

vi.mock("../../../../../services/audit/discounts/auditTissGlosaReasonsService", () => ({
  getAuditTissGlosaReasons: mocks.getAuditTissGlosaReasons,
}));

describe("useTissGlosaReasons", () => {
  it("carrega os motivos disponíveis", async () => {
    const reasons = [{ sequence: 4, code: "1005", description: "Motivo" }];
    mocks.getAuditTissGlosaReasons.mockResolvedValue(reasons);

    const { result } = renderHook(() => useTissGlosaReasons());
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.reasons).toEqual(reasons);
    expect(result.current.loadError).toBe("");
  });

  it("expõe mensagem quando o catálogo não carrega", async () => {
    mocks.getAuditTissGlosaReasons.mockRejectedValue(new Error("HTTP 500"));

    const { result } = renderHook(() => useTissGlosaReasons());
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.reasons).toEqual([]);
    expect(result.current.loadError).toBe("Não foi possível carregar os motivos TISS de glosa.");
  });
});
