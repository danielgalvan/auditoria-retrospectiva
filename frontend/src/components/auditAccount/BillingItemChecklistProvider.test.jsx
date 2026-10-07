import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { BillingItemChecklistProvider } from "./BillingItemChecklistProvider";
import { useBillingItemChecklistContext } from "./useBillingItemChecklistContext";

afterEach(() => cleanup());

function ChecklistValue() {
  const { checkedCount } = useBillingItemChecklistContext();
  return <output>{checkedCount}</output>;
}

describe("BillingItemChecklistProvider", () => {
  it("shares the checklist value with its consumers", () => {
    render(
      <BillingItemChecklistProvider value={{ checkedCount: 3 }}>
        <ChecklistValue />
      </BillingItemChecklistProvider>,
    );

    expect(screen.getByText("3")).toBeInTheDocument();
  });
});
