import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getCachedAuditBillingItems } from "../../../services/audit/items/auditBillingItemsCache";
import { resolveSelectedAudit } from "../../../services/audit/listing/auditSelectionService";
import { getBeneficiaryData } from "../../../services/audit/account/beneficiaryDataService";
import { getBillingBatchData } from "../../../services/audit/account/billingBatchDataService";
import { getAuditBillingItems } from "../../../services/audit/items/billingItemsService";
import { useAuditDetailData } from "./useAuditDetailData";

vi.mock("../../../services/audit/items/auditBillingItemsCache", () => ({
  cacheAuditBillingItems: vi.fn(),
  getCachedAuditBillingItems: vi.fn(),
}));
vi.mock("../../../services/audit/listing/auditSelectionService", () => ({
  resolveSelectedAudit: vi.fn(),
}));
vi.mock("../../../services/audit/account/beneficiaryDataService", () => ({
  getBeneficiaryData: vi.fn(),
}));
vi.mock("../../../services/audit/account/billingBatchDataService", () => ({
  getBillingBatchData: vi.fn(),
}));
vi.mock("../../../services/audit/items/billingItemsService", () => ({
  getAuditBillingItems: vi.fn(),
}));

beforeEach(() => {
  vi.resetAllMocks();
  getCachedAuditBillingItems.mockReturnValue(null);
  resolveSelectedAudit.mockResolvedValue({ nrSeqAnalise: 9885, nrIdTransacao: 20 });
  getAuditBillingItems.mockResolvedValue({ items: [{ number: 1 }], transactionId: 20 });
  getBeneficiaryData.mockResolvedValue({ codBeneficiario: "9" });
  getBillingBatchData.mockResolvedValue({ number: 100 });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const locationState = {};
const handlers = { onAuditNotFound: vi.fn(), onBeneficiaryNotFound: vi.fn() };

describe("useAuditDetailData", () => {
  it.each([
    ["AUDIT_NOT_FOUND", "onAuditNotFound"],
    ["BENEFICIARY_NOT_FOUND", "onBeneficiaryNotFound"],
  ])("trata ausência de dados %s", async (code, callback) => {
    resolveSelectedAudit.mockRejectedValue(Object.assign(new Error("Não encontrado"), { code }));
    const { result } = renderHook(() => useAuditDetailData(9885, locationState, handlers));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(handlers[callback]).toHaveBeenCalledOnce();
  });

  it("mantém contexto da análise quando os itens falham e preserva itens existentes se a atualização falhar", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    getAuditBillingItems.mockRejectedValueOnce(new Error("Itens indisponíveis"));
    const { result } = renderHook(() => useAuditDetailData(9885, locationState, handlers));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.audit.nrSeqAnalise).toBe(9885);
    expect(result.current.billingItemsError).toBe("Itens indisponíveis");
    await act(async () => result.current.refreshBillingItems());
    expect(result.current.billingItems).toEqual([{ number: 1 }]);
    expect(result.current.billingItemsError).toBe("");
    getAuditBillingItems.mockRejectedValueOnce(new Error("Falha ao atualizar"));
    await act(async () => result.current.refreshBillingItems());
    expect(result.current.billingItems).toEqual([{ number: 1 }]);
    expect(result.current.billingItemsError).toBe("Falha ao atualizar");
    expect(result.current.isRefreshingBillingItems).toBe(false);
  });

  it("ignora uma resposta antiga depois de trocar a análise", async () => {
    let finishOld;
    getAuditBillingItems.mockReturnValueOnce(
      new Promise((resolve) => {
        finishOld = resolve;
      }),
    );
    const { result, rerender } = renderHook(
      ({ number }) => useAuditDetailData(number, locationState, handlers),
      { initialProps: { number: 9885 } },
    );
    await waitFor(() => expect(getAuditBillingItems).toHaveBeenCalledOnce());
    resolveSelectedAudit.mockResolvedValue({ nrSeqAnalise: 9886, nrIdTransacao: 21 });
    rerender({ number: 9886 });
    await waitFor(() => expect(result.current.audit?.nrSeqAnalise).toBe(9886));
    await act(async () => finishOld({ items: [{ number: 999 }], transactionId: 20 }));
    expect(result.current.audit.nrSeqAnalise).toBe(9886);
    expect(result.current.billingItems).toEqual([{ number: 1 }]);
  });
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
