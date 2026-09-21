import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { searchCids } from "../../../services/accountCidService";
import { updateAuditedCid } from "../../../services/auditedCidService";
import { useAuditedCid } from "./useAuditedCid";
vi.mock("../../../services/accountCidService", () => ({ searchCids: vi.fn() }));
vi.mock("../../../services/auditedCidService", () => ({ updateAuditedCid: vi.fn() }));
describe("useAuditedCid", () => {
  it("valida e grava o CID selecionado", async () => {
    searchCids.mockResolvedValue([{ code: "A00", description: "Cólera" }]);
    updateAuditedCid.mockResolvedValue({ auditedCid: "A00" });
    const { result } = renderHook(() => useAuditedCid({ nrSeqAnalise: 1 }));
    act(() => result.current.open());
    act(() => result.current.setCid("A00"));
    await act(async () => result.current.save());
    await waitFor(() => expect(result.current.auditedCid).toBe("A00 – Cólera"));
    expect(updateAuditedCid).toHaveBeenCalledWith(1, "A00");
  });
});
