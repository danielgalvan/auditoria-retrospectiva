import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getAccountCid } from "../../../services/audit/account/accountCidService";
import { getCachedAuditBillingItems } from "../../../services/audit/items/auditBillingItemsCache";
import { resolveSelectedAudit } from "../../../services/audit/listing/auditSelectionService";
import { getBeneficiaryData } from "../../../services/audit/account/beneficiaryDataService";
import { getAuditBillingItems } from "../../../services/audit/items/billingItemsService";
import { useAuditAccountData } from "./useAuditAccountData";

vi.mock("../../../services/audit/account/accountCidService", () => ({ getAccountCid: vi.fn() }));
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
vi.mock("../../../services/audit/items/billingItemsService", () => ({
  getAuditBillingItems: vi.fn(),
}));

beforeEach(() => {
  vi.resetAllMocks();
  resolveSelectedAudit.mockResolvedValue({ nrSeqAnalise: 9885, nrIdTransacao: 20 });
  getCachedAuditBillingItems.mockReturnValue(null);
  getAuditBillingItems.mockResolvedValue({
    items: [{ number: 123 }],
    generalItems: [],
    transactionId: 20,
  });
  getBeneficiaryData.mockResolvedValue({ beneficiary: "Maria" });
  getAccountCid.mockResolvedValue({});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("useAuditAccountData", () => {
  it("reutiliza cache completo, tolera falha do CID e recarrega sem cache ao atualizar", async () => {
    const cached = {
      includesGeneralItems: true,
      items: [{ number: 123 }],
      generalItems: [{ id: "cached" }],
      transactionId: 20,
    };
    getCachedAuditBillingItems.mockReturnValue(cached);
    getAccountCid.mockRejectedValue(new Error("CID offline"));
    const { result } = renderHook(() => useAuditAccountData(9885));
    await waitFor(() => expect(result.current.audit?.beneficiary).toBe("Maria"));
    expect(getAuditBillingItems).not.toHaveBeenCalled();
    expect(result.current.audit.cid).toBe("Informar Valor");
    act(() => result.current.refreshAudit());
    await waitFor(() => expect(getAuditBillingItems).toHaveBeenCalledOnce());
    await waitFor(() => expect(result.current.isRefreshing).toBe(false));
    expect(result.current.billingGeneralItems).toEqual([]);
  });

  it("não consulta itens quando não há análise selecionada", async () => {
    resolveSelectedAudit.mockResolvedValue(null);
    const { result } = renderHook(() => useAuditAccountData(9885));
    await act(async () => {});
    expect(result.current.audit).toBeNull();
    expect(getAuditBillingItems).not.toHaveBeenCalled();
  });

  it("informa falha de carga e recupera os dados na próxima atualização", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    getAuditBillingItems.mockRejectedValueOnce(new Error("Itens indisponíveis"));
    const { result } = renderHook(() => useAuditAccountData(9885));
    await waitFor(() => expect(result.current.loadError).toBe("Itens indisponíveis"));
    act(() => result.current.refreshAudit());
    await waitFor(() => expect(result.current.audit?.beneficiary).toBe("Maria"));
    expect(result.current.loadError).toBe("");
  });

  it("cancela as requisições na desmontagem sem tratar cancelamento como erro", async () => {
    let signal;
    getAuditBillingItems.mockImplementation((_, options) => {
      signal = options.signal;
      return new Promise((_, reject) =>
        signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))),
      );
    });
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    const { unmount } = renderHook(() => useAuditAccountData(9885));
    await waitFor(() => expect(signal).toBeDefined());
    await act(async () => unmount());
    expect(signal.aborted).toBe(true);
    expect(errorLog).not.toHaveBeenCalled();
  });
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
