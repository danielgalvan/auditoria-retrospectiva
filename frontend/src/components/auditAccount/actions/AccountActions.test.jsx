import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AccountActions from "./AccountActions";

afterEach(cleanup);

describe("AccountActions", () => {
  it("desabilita atualizar em auditoria finalizada", () => {
    render(
      <AccountActions
        auditNumber={9826}
        accountNumber={13213}
        isRefreshing={false}
        isReadOnly
        onRefresh={vi.fn()}
        onApplyTotalDiscount={vi.fn()}
        onRevertTotalDiscount={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "Atualizar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Glosa Total" })).toBeDisabled();
  });
});
