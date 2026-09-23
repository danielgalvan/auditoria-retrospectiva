import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getAccountCid } from "../../services/accountCidService";
import { getCachedAuditBillingItems } from "../../services/auditBillingItemsCache";
import { resolveSelectedAudit } from "../../services/auditSelectionService";
import { getBeneficiaryData } from "../../services/beneficiaryDataService";
import { getAuditBillingItems } from "../../services/billingItemsService";
import { useAuditAccountData } from "./useAuditAccountData";

vi.mock("../../services/accountCidService", () => ({ getAccountCid: vi.fn() }));
vi.mock("../../services/auditBillingItemsCache", () => ({
  cacheAuditBillingItems: vi.fn(),
  getCachedAuditBillingItems: vi.fn(),
}));
vi.mock("../../services/auditSelectionService", () => ({ resolveSelectedAudit: vi.fn() }));
vi.mock("../../services/beneficiaryDataService", () => ({ getBeneficiaryData: vi.fn() }));
vi.mock("../../services/billingItemsService", () => ({ getAuditBillingItems: vi.fn() }));

afterEach(() => vi.clearAllMocks());

describe("useAuditAccountData", () => {
  it("carrega e normaliza os dados da conta quando não há cache", async () => {
    resolveSelectedAudit.mockResolvedValue({ nrIdTransacao: 20, status: "Em auditoria" });
    getCachedAuditBillingItems.mockReturnValue(null);
    getAuditBillingItems.mockResolvedValue({
      items: [
        {
          number: 123,
          batch: "10",
          type: "Guia",
          releasedValue: 50,
          periodStart: "25/08/2026",
          periodEnd: "26/08/2026",
        },
      ],
      generalItems: [{ id: "item" }],
      header: { billingType: "Internação" },
      transactionId: 20,
    });
    getBeneficiaryData.mockResolvedValue({ beneficiary: "Maria", codBeneficiario: "9" });
    getAccountCid.mockResolvedValue({
      display: "A00",
      auditedCid: "A00 – Cólera",
      auditedCids: [
        {
          position: 1,
          code: "A00",
          description: "Cólera",
          display: "A00 – Cólera",
        },
      ],
    });

    const { result } = renderHook(() => useAuditAccountData(9885, { accountNumber: 123 }));

    await waitFor(() => expect(result.current.audit?.beneficiary).toBe("Maria"));

    expect(getAuditBillingItems).toHaveBeenCalledWith(
      9885,
      expect.objectContaining({
        includeGeneralItems: true,
      }),
    );
    expect(result.current).toMatchObject({
      accountNumber: 123,
      billingTransactionId: 20,
      billingGeneralItems: [{ id: "item" }],
    });
    expect(result.current.audit).toMatchObject({
      cid: "A00",
      auditedCids: [{ position: 1, code: "A00", description: "Cólera", display: "A00 – Cólera" }],
      releasedValue: "R$ 50,00",
      periodStart: "25/08/2026",
      periodEnd: "26/08/2026",
    });
  });
});
