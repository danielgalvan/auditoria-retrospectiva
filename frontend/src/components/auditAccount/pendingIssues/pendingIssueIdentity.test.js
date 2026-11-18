// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  getPendingIssueCounts,
  getPendingIssuesForItem,
  getPendingIssueItemKey,
} from "./pendingIssueIdentity";

describe("identidade das pendências por item", () => {
  it("separa conta, origem e participante", () => {
    expect(
      getPendingIssueItemKey({
        accountNumber: 13470,
        procedureAccountId: 62442,
        procedureParticipantId: 990,
      }),
    ).toBe("13470:P:62442:990");
    expect(getPendingIssueItemKey({ accountNumber: 13470, materialAccountId: 62442 })).toBe(
      "13470:M:62442:",
    );
    expect(getPendingIssueItemKey({ procedureAccountId: 62442 })).toBe("");
  });

  it("conta pendências abertas e resolvidas e filtra apenas o item correspondente", () => {
    const issues = [
      { id: "1", accountNumber: "1", procedureAccountId: "10", resolved: false },
      { id: "2", accountNumber: "1", procedureAccountId: "10", resolved: true },
      { id: "3", accountNumber: "1", procedureAccountId: "11", resolved: false },
      { id: "4", accountNumber: "2", procedureAccountId: "10", resolved: false },
    ];

    expect(getPendingIssueCounts(issues)).toEqual({
      "1:P:10:": 2,
      "1:P:11:": 1,
      "2:P:10:": 1,
    });
    expect(
      getPendingIssuesForItem(issues, { procedureAccountId: "10" }, "1").map((issue) => issue.id),
    ).toEqual(["1", "2"]);
  });
});
