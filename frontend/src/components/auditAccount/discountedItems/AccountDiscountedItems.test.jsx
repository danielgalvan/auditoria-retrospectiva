import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AccountDiscountedItems from "./AccountDiscountedItems";

afterEach(cleanup);

describe("AccountDiscountedItems", () => {
  it("edita e reverte o item original por seu mesmo identificador", () => {
    const onDiscountItem = vi.fn();
    const item = {
      id: "43",
      accountNumber: "13407",
      guideNumber: "390",
      originTab: "Procedimentos",
      date: "10/09/2026",
      startTime: "08:00",
      tableDescription: "TUSS",
      number: "10104020",
      type: "Atendimento médico",
      billedQuantity: 1,
      currentValue: 163.37,
      discountedItemQuantity: 1,
      auditedValue: 10,
      finalQuantity: 0,
      finalValue: 153.37,
    };

    render(<AccountDiscountedItems items={[item]} onDiscountItem={onDiscountItem} />);

    expect(screen.getByRole("button", { name: /Conta 13407/ })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByText("Procedimentos")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Alterar glosa" }));
    expect(onDiscountItem).toHaveBeenLastCalledWith(item);

    fireEvent.click(screen.getByRole("button", { name: "Reverter glosa" }));
    expect(onDiscountItem).toHaveBeenLastCalledWith({ ...item, revertDiscount: true });
  });
});
