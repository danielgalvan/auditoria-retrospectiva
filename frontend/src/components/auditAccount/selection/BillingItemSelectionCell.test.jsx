import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import BillingItemSelectionCell from "./BillingItemSelectionCell";
import { BillingItemSelectionProvider } from "./BillingItemSelectionProvider";

const item = {
  id: "item-1",
  number: "10101012",
  type: "Consulta",
  billedQuantity: 2,
  discountedItemQuantity: 0,
};

afterEach(cleanup);

function renderCell({ selected = false, isReadOnly = false, isTotalDiscounted = false } = {}) {
  const toggleItem = vi.fn();
  const isSelected = (key) => selected && key === "13470:item-1";
  render(
    <BillingItemSelectionProvider value={{ isSelected, toggleItem }}>
      <table>
        <tbody>
          <tr>
            <BillingItemSelectionCell
              item={item}
              accountNumber={13470}
              isReadOnly={isReadOnly}
              isTotalDiscounted={isTotalDiscounted}
            />
          </tr>
        </tbody>
      </table>
    </BillingItemSelectionProvider>,
  );
  return toggleItem;
}

describe("BillingItemSelectionCell", () => {
  it("seleciona o item para aplicação da glosa total", () => {
    const toggleItem = renderCell();

    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "Selecionar item 10101012 (Consulta) para glosa ou reversão",
      }),
    );

    expect(toggleItem).toHaveBeenCalledWith(item, 13470);
  });

  it("permite selecionar itens já glosados para reversão", () => {
    render(
      <BillingItemSelectionProvider value={{ isSelected: () => false, toggleItem: vi.fn() }}>
        <table>
          <tbody>
            <tr>
              <BillingItemSelectionCell
                item={{ ...item, discountedItemQuantity: 2 }}
                accountNumber={13470}
              />
            </tr>
          </tbody>
        </table>
      </BillingItemSelectionProvider>,
    );

    expect(
      screen.getByRole("checkbox", {
        name: "Selecionar item 10101012 (Consulta) para glosa ou reversão",
      }),
    ).toBeEnabled();
  });

  it("desabilita itens sem quantidade para seleção em lote", () => {
    render(
      <BillingItemSelectionProvider value={{ isSelected: () => false, toggleItem: vi.fn() }}>
        <table>
          <tbody>
            <tr>
              <BillingItemSelectionCell
                item={{ ...item, billedQuantity: 0 }}
                accountNumber={13470}
              />
            </tr>
          </tbody>
        </table>
      </BillingItemSelectionProvider>,
    );

    expect(
      screen.getByRole("checkbox", {
        name: "Selecionar item 10101012 (Consulta) para glosa ou reversão",
      }),
    ).toBeDisabled();
  });

  it("permite remover da seleção um item que ficou indisponível", () => {
    const toggleItem = renderCell({ selected: true, isReadOnly: true });

    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "Selecionar item 10101012 (Consulta) para glosa ou reversão",
      }),
    );

    expect(toggleItem).toHaveBeenCalledWith(item, 13470);
  });
});
