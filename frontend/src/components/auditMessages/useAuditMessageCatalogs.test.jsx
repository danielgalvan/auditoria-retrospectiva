import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { getAuditMessageAuditorTypes } from "../../services/auditMessageAuditorTypesService";
import { getAuditMessageCouncilUfs } from "../../services/auditMessageCouncilUfsService";
import { useAuditMessageCatalogs } from "./useAuditMessageCatalogs";
vi.mock("../../services/auditMessageAuditorTypesService", () => ({
  getAuditMessageAuditorTypes: vi.fn(),
}));
vi.mock("../../services/auditMessageCouncilUfsService", () => ({
  getAuditMessageCouncilUfs: vi.fn(),
}));
describe("useAuditMessageCatalogs", () => {
  it("carrega os dois catálogos", async () => {
    getAuditMessageAuditorTypes.mockResolvedValue([{ value: "1" }]);
    getAuditMessageCouncilUfs.mockResolvedValue([{ value: "PR" }]);
    const { result } = renderHook(useAuditMessageCatalogs);
    await waitFor(() => expect(result.current.auditorTypes).toHaveLength(1));
    expect(result.current.councilUfs).toEqual([{ value: "PR" }]);
  });
});
