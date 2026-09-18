import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getCachedAuditBillingItems } from "../../services/auditBillingItemsCache";
import { resolveSelectedAudit } from "../../services/auditSelectionService";
import { getBeneficiaryData } from "../../services/beneficiaryDataService";
import { getBillingBatchData } from "../../services/billingBatchDataService";
import { getAuditBillingItems } from "../../services/billingItemsService";
import { useAuditDetailData } from "./useAuditDetailData";

vi.mock("../../services/auditBillingItemsCache", () => ({
  cacheAuditBillingItems: vi.fn(),
  getCachedAuditBillingItems: vi.fn(),
}));
vi.mock("../../services/auditSelectionService", () => ({ resolveSelectedAudit: vi.fn() }));
vi.mock("../../services/beneficiaryDataService", () => ({ getBeneficiaryData: vi.fn() }));
vi.mock("../../services/billingBatchDataService", () => ({ getBillingBatchData: vi.fn() }));
vi.mock("../../services/billingItemsService", () => ({ getAuditBillingItems: vi.fn() }));

afterEach(() => vi.clearAllMocks());

describe("useAuditDetailData", () => {
  it("carrega o contexto técnico e atualiza somente os itens faturados", async () => {
    resolveSelectedAudit.mockResolvedValue({
      nrSeqAnalise: 9885,
      nrIdTransacao: 20,
      status: "Em auditoria",
      responsible: "t3590",
    });
    getCachedAuditBillingItems.mockReturnValue(null);
    getAuditBillingItems.mockResolvedValueOnce({ items: [{ number: 1 }], transactionId: 20 });
    getBeneficiaryData.mockResolvedValue({ codBeneficiario: "9" });
    getBillingBatchData.mockResolvedValue({ number: 100 });
    const handlers = { onAuditNotFound: vi.fn(), onBeneficiaryNotFound: vi.fn() };
    const locationState = {};

    const { result } = renderHook(() => useAuditDetailData(9885, locationState, handlers));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.technicalData).toMatchObject({
      auditNumber: 9885,
      status: "Em auditoria",
    });
    expect(result.current.billingItems).toEqual([{ number: 1 }]);

    getAuditBillingItems.mockResolvedValueOnce({ items: [{ number: 2 }], transactionId: 21 });
    await act(async () => result.current.refreshBillingItems());

    expect(result.current.billingItems).toEqual([{ number: 2 }]);
    expect(result.current.billingItemsTransactionId).toBe(21);
  });
});
