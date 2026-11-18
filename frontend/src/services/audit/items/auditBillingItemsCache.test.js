// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";

import {
  cacheAuditBillingItems,
  clearCachedAuditBillingItems,
  getCachedAuditBillingItems,
} from "./auditBillingItemsCache";

describe("cache dos itens faturados", () => {
  afterEach(() => globalThis.applicationState.clear());

  it("mantém a mesma transação enquanto a auditoria permanece aberta", () => {
    const response = { transactionId: 2046, items: [{ number: "12506" }] };

    cacheAuditBillingItems(9729, response);

    expect(getCachedAuditBillingItems(9729)).toEqual(response);
  });

  it("invalida a transação ao abrir a auditoria novamente pela lista", () => {
    cacheAuditBillingItems(9729, { transactionId: 2046 });

    clearCachedAuditBillingItems(9729);

    expect(getCachedAuditBillingItems(9729)).toBeNull();
  });
});
