import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getAuditEditability } from "../services/auditEditabilityService";
import { getReadOnlyAuditMessage } from "../utils/auditEditability";
import { useAuditEditability } from "./useAuditEditability";

vi.mock("../services/auditEditabilityService", () => ({
  getAuditEditability: vi.fn(),
}));

afterEach(() => {
  sessionStorage.clear();
  vi.clearAllMocks();
});

describe("useAuditEditability", () => {
  it("propaga a mensagem de bloqueio de responsável retornada pela API", async () => {
    sessionStorage.setItem("selectedAudit", JSON.stringify({ nrSeqAnalise: 9812, status: "Em auditoria" }));
    getAuditEditability.mockResolvedValue({
      status: "Em auditoria",
      statusCode: "A",
      readOnly: true,
      reasonCode: "USER_NOT_RESPONSIBLE",
      message: "Você não é o responsável por esta análise e não pode editá-la.",
    });

    const { result } = renderHook(() => useAuditEditability(9812));

    await waitFor(() => expect(result.current.isResolved).toBe(true));

    expect(result.current).toMatchObject({
      isReadOnly: true,
      statusCode: "A",
      message: "Você não é o responsável por esta análise e não pode editá-la.",
    });
    expect(getReadOnlyAuditMessage()).toBe(
      "Você não é o responsável por esta análise e não pode editá-la.",
    );
  });
});
