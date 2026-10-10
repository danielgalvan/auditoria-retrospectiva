import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { BillingItemChecklistProvider } from "./BillingItemChecklistProvider";
import { useBillingItemChecklistContext } from "./useBillingItemChecklistContext";

afterEach(() => cleanup());

function ChecklistValue() {
  const { checkedByKey } = useBillingItemChecklistContext();
  return <output>{String(checkedByKey.get("P:42"))}</output>;
}

describe("BillingItemChecklistProvider", () => {
  it("shares the checklist value with its consumers", () => {
    render(
      <BillingItemChecklistProvider value={{ checkedByKey: new Map([["P:42", true]]) }}>
        <ChecklistValue />
      </BillingItemChecklistProvider>,
    );

    expect(screen.getByText("true")).toBeInTheDocument();
  });
});
