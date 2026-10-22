import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { InterfaceConfigurationContext } from "../../../../../contexts/interfaceConfiguration";
import ItemDiscountActions from "./ItemDiscountActions";

vi.mock("../history/ItemDiscountHistory", () => ({
  default: ({ item }) => <div data-testid="discount-history">Histórico {item.id}</div>,
}));

afterEach(cleanup);

describe("ItemDiscountActions", () => {
  it("permite glosar e reverter item com histórico de glosas", () => {
    const onDiscountItem = vi.fn();
    const item = { id: 7, discountedItemQuantity: 2 };
    const rowClick = vi.fn();
    render(
      <InterfaceConfigurationContext.Provider value={{ discountQuantityInput: "discounted" }}>
        <div onClick={rowClick}>
          <ItemDiscountActions item={item} onDiscountItem={onDiscountItem} />
        </div>
      </InterfaceConfigurationContext.Provider>,
    );
    const button = screen.getByRole("button", { name: "Glosar Item" });

    fireEvent.click(button);
    fireEvent.click(screen.getByRole("button", { name: "Desfazer Glosa" }));

    expect(onDiscountItem).toHaveBeenNthCalledWith(1, item);
    expect(onDiscountItem).toHaveBeenNthCalledWith(2, { ...item, revertDiscount: true });
    expect(rowClick).not.toHaveBeenCalled();
    expect(screen.getByTestId("discount-history")).toHaveTextContent("Histórico 7");
  });

  it("desabilita as ações de edição em auditoria somente para consulta", () => {
    render(
      <InterfaceConfigurationContext.Provider value={{ discountQuantityInput: "discounted" }}>
        <ItemDiscountActions item={{ id: 7, discountedItemQuantity: 0 }} isReadOnly />
      </InterfaceConfigurationContext.Provider>,
    );

    expect(screen.getByRole("button", { name: "Glosar Item" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Glosar Item" })).toHaveAttribute("title");
    expect(screen.queryByRole("button", { name: "Reverter Glosa Total" })).not.toBeInTheDocument();
  });
});
