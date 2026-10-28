import { act, cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

import { BillingItemBatchJobsProvider } from "./BillingItemBatchJobsContext.jsx";
import { useBillingItemBatchJobs } from "./useBillingItemBatchJobs";

const mocks = vi.hoisted(() => ({
  getAuditBillingItemBatchLock: vi.fn(),
  getAuditBillingItemBatches: vi.fn(),
  getAuthenticatedSession: vi.fn(),
}));

vi.mock("../services/audit/items/billingItemsService", () => ({
  BILLING_ITEM_BATCH_CHANGED_EVENT: "billing-item-batch-changed",
  getAuditBillingItemBatchLock: mocks.getAuditBillingItemBatchLock,
  getAuditBillingItemBatches: mocks.getAuditBillingItemBatches,
}));
vi.mock("../utils/authenticatedSession", () => ({
  getAuthenticatedSession: mocks.getAuthenticatedSession,
}));

const runningJob = {
  operationId: "batch-1",
  auditNumber: 3702,
  status: "running",
  processed: 3,
  total: 10,
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  window.localStorage.clear();
  mocks.getAuthenticatedSession.mockReturnValue({ connection: "OPS", username: "t3590" });
  mocks.getAuditBillingItemBatches.mockResolvedValue([]);
  mocks.getAuditBillingItemBatchLock.mockResolvedValue({ locked: false, operation: null });
});

describe("useBillingItemBatchJobs", () => {
  it("devolve contexto vazio quando usado sem o provider", () => {
    const { result } = renderHook(() => useBillingItemBatchJobs());
    expect(result.current.jobs).toEqual([]);
    expect(result.current.activeJobForAudit).toBeNull();
    expect(result.current.dismissJob).toBeTypeOf("function");
  });

  it("carrega o lote global e o bloqueio da análise aberta", async () => {
    expect(MemoryRouter).toBeTypeOf("function");
    expect(BillingItemBatchJobsProvider).toBeTypeOf("function");
    mocks.getAuditBillingItemBatches.mockResolvedValue([runningJob]);
    mocks.getAuditBillingItemBatchLock.mockResolvedValue({
      locked: true,
      operation: { operationId: "batch-1", status: "running" },
    });
    let current;
    function Probe() {
      current = useBillingItemBatchJobs();
      return <output data-testid="job-count">{current.jobs.length}</output>;
    }

    render(
      <MemoryRouter initialEntries={["/audits/3702/audit"]}>
        <BillingItemBatchJobsProvider>
          <Probe />
        </BillingItemBatchJobsProvider>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByTestId("job-count")).toHaveTextContent("1"));
    expect(current.activeJobForAudit).toEqual(runningJob);
    expect(current.activeAuditLock).toEqual({ operationId: "batch-1", status: "running" });
    expect(current.isAuditLockLoading).toBe(false);
    expect(mocks.getAuditBillingItemBatchLock).toHaveBeenCalledWith(3702);
  });

  it("recebe alterações por evento, permite ocultar o aviso e persiste a escolha", async () => {
    mocks.getAuditBillingItemBatches.mockResolvedValue([runningJob]);
    let current;
    function Probe() {
      current = useBillingItemBatchJobs();
      return (
        <output data-testid="active-operation">
          {current.activeJobForAudit?.operationId || ""}
        </output>
      );
    }

    render(
      <MemoryRouter initialEntries={["/audits/3702/audit"]}>
        <BillingItemBatchJobsProvider>
          <Probe />
        </BillingItemBatchJobsProvider>
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(screen.getByTestId("active-operation")).toHaveTextContent("batch-1"),
    );

    act(() => {
      window.dispatchEvent(new CustomEvent("billing-item-batch-changed", { detail: runningJob }));
    });
    await waitFor(() => expect(current.jobs[0]).toEqual(runningJob));

    act(() => current.dismissJob("batch-1"));
    expect(current.dismissedIds).toContain("batch-1");
    expect(JSON.parse(window.localStorage.getItem("dismissedBillingItemBatchNotices"))).toEqual([
      "batch-1",
    ]);
  });
});
