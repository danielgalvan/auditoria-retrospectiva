// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { processAuditBillingItemsBatch } from "../../../../../services/audit/items/billingItemsService";
import {
  glossBillingItemsSequentially,
  releaseBillingItemsSequentially,
  releasePendingBillingItemsSequentially,
  undoBillingItemReleases,
} from "./billingItemBatchActions";

vi.mock("../../../../../services/audit/items/billingItemsService", () => ({
  processAuditBillingItemsBatch: vi.fn(),
}));

describe("billing item batch actions", () => {
  afterEach(() => vi.clearAllMocks());

  it.each([
    ["glosa", glossBillingItemsSequentially, { reason: 18, tissReasonSequence: 1707 }, "gloss"],
    [
      "liberação",
      releasePendingBillingItemsSequentially,
      { reason: 19, tissReasonSequence: 1708 },
      "release",
    ],
    ["desfazer glosa", releaseBillingItemsSequentially, null, "undo_gloss"],
    ["desfazer liberação", undoBillingItemReleases, null, "undo_release"],
  ])(
    "envia %s em uma única chamada e correlaciona os resultados",
    async (_label, action, details, operation) => {
      const item = {
        id: 101,
        accountNumber: 5546,
        procedureAccountId: 36975,
        billedQuantity: 5,
        discountedItemQuantity: 2,
      };
      processAuditBillingItemsBatch.mockResolvedValue({
        accepted: true,
        operationId: "op-101",
        auditNumber: 3702,
        purpose: "selected_items",
        status: "queued",
        total: 1,
      });
      const onProgress = vi.fn();

      const result = await action({
        auditNumber: 3702,
        transactionId: 2077,
        motiveId: 19,
        items: [item],
        details: details || undefined,
        tissMotiveId: 1708,
        onProgress,
      });

      expect(processAuditBillingItemsBatch).toHaveBeenCalledTimes(1);
      const [, , payload] = processAuditBillingItemsBatch.mock.calls[0];
      expect(payload.operation).toBe(operation);
      expect(payload.items).toHaveLength(1);
      expect(payload.items[0]).toMatchObject({
        clientId: "101",
        billedQuantity: 5,
        workItemId: 101,
      });
      if (operation === "gloss") {
        expect(payload.items[0].discountedQuantity).toBe(3);
      }
      if (operation === "release") {
        expect(payload.items[0].releasedQuantity).toBe(3);
      }
      expect(result).toEqual({
        operationId: "op-101",
        auditNumber: 3702,
        purpose: "selected_items",
        status: "queued",
        total: 1,
        transactionId: 2077,
      });
      expect(payload.onProgress).toBe(onProgress);
    },
  );

  it("envia as quantidades restantes para as decisões em lote", async () => {
    processAuditBillingItemsBatch.mockResolvedValue({
      transactionId: 2077,
      succeeded: [],
      failures: [],
    });
    await glossBillingItemsSequentially({
      auditNumber: 3702,
      transactionId: 2077,
      items: [{ id: 12, accountNumber: 5546, billedQuantity: 5, discountedItemQuantity: 2 }],
      details: { reason: 18, tissReasonSequence: 1707 },
    });

    expect(processAuditBillingItemsBatch.mock.calls[0][2].items[0]).toMatchObject({
      clientId: "12",
      billedQuantity: 5,
      discountedQuantity: 3,
    });
  });
});
