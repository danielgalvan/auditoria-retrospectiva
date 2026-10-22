import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AccountDiscountedItems from "./AccountDiscountedItems";
import { InterfaceConfigurationContext } from "../../../contexts/interfaceConfiguration";

afterEach(cleanup);

function renderInGlosaMode(ui, configuration = {}) {
  return render(
    <InterfaceConfigurationContext.Provider
      value={{
        showAuditValues: true,
        loading: false,
        discountQuantityInput: "discounted",
        ...configuration,
      }}
    >
      {ui}
    </InterfaceConfigurationContext.Provider>,
  );
}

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

    renderInGlosaMode(<AccountDiscountedItems items={[item]} onDiscountItem={onDiscountItem} />);

    expect(screen.getByRole("button", { name: /Conta 13407/ })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByText("Procedimentos")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Glosar Item" }));
    expect(onDiscountItem).toHaveBeenLastCalledWith(item);

    fireEvent.click(screen.getByRole("button", { name: "Desfazer Glosa" }));
    expect(onDiscountItem).toHaveBeenLastCalledWith({ ...item, revertDiscount: true });
  });

  it("seleciona a linha e encaminha o item para a consulta de ocorrências", () => {
    const onSelectOccurrenceItem = vi.fn();
    const item = {
      id: "43",
      accountNumber: "13407",
      guideNumber: "390",
      originTab: "Procedimentos",
      type: "Atendimento médico",
      billedQuantity: 1,
      currentValue: 163.37,
      discountedItemQuantity: 1,
      auditedValue: 10,
      finalQuantity: 0,
      finalValue: 153.37,
    };

    render(
      <AccountDiscountedItems
        items={[item]}
        onDiscountItem={vi.fn()}
        onSelectOccurrenceItem={onSelectOccurrenceItem}
      />,
    );
    const row = screen.getByText("Atendimento médico").closest("tr");

    fireEvent.click(row);

    expect(row).toHaveClass("is-selected");
    expect(onSelectOccurrenceItem).toHaveBeenCalledWith(item);
  });

  it("desabilita as ações quando a auditoria é somente leitura", () => {
    const item = {
      id: "43",
      accountNumber: "13407",
      type: "Atendimento médico",
      billedQuantity: 1,
      currentValue: 163.37,
      discountedItemQuantity: 1,
      auditedValue: 10,
      finalQuantity: 0,
      finalValue: 153.37,
    };

    renderInGlosaMode(
      <AccountDiscountedItems items={[item]} isReadOnly onDiscountItem={vi.fn()} />,
    );

    expect(screen.getByRole("button", { name: "Glosar Item" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Desfazer Glosa" })).toBeDisabled();
  });

  it("oculta ações individuais na lista de glosa total", () => {
    const item = {
      id: "43",
      accountNumber: "13407",
      type: "Atendimento médico",
      billedQuantity: 1,
      currentValue: 163.37,
      discountedItemQuantity: 1,
      auditedValue: 10,
      finalQuantity: 0,
      finalValue: 153.37,
    };

    renderInGlosaMode(
      <AccountDiscountedItems items={[item]} isTotalDiscounted onDiscountItem={vi.fn()} />,
    );

    expect(screen.queryByRole("columnheader", { name: "Ações" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Glosar Item" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Desfazer Glosa" })).not.toBeInTheDocument();
  });

  it("oculta as colunas de valores e mantém quantidades na configuração desmarcada", () => {
    const item = {
      id: "43",
      accountNumber: "13407",
      type: "Atendimento médico",
      billedQuantity: 1,
      currentValue: 163.37,
      discountedItemQuantity: 1,
      auditedValue: 10,
      finalQuantity: 0,
      finalValue: 153.37,
    };

    renderInGlosaMode(<AccountDiscountedItems items={[item]} onDiscountItem={vi.fn()} />, {
      showAuditValues: false,
    });

    expect(screen.getByRole("columnheader", { name: "Qtd. cobrada" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Qtd. glosas" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Valor total" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("columnheader", { name: "Valor glosa total" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Valor final" })).not.toBeInTheDocument();
  });

  it("mantém os itens da conta maior antes do card da próxima conta", () => {
    render(
      <AccountDiscountedItems
        items={[
          { id: "1", accountNumber: "13407", type: "Glosa 1", billedQuantity: 1 },
          { id: "2", accountNumber: "13407", type: "Glosa 2", billedQuantity: 1 },
          { id: "3", accountNumber: "13407", type: "Última glosa da conta", billedQuantity: 1 },
          { id: "4", accountNumber: "13408", type: "Glosa da próxima conta", billedQuantity: 1 },
        ]}
        onDiscountItem={vi.fn()}
      />,
    );

    const cards = document.querySelectorAll(".account-guides-list > .account-guide");
    expect(cards).toHaveLength(2);
    expect(cards[0].querySelector("tbody").children).toHaveLength(3);
    expect(cards[1].querySelector("tbody").children).toHaveLength(1);
    expect(within(cards[0]).getByText("Última glosa da conta")).toBeInTheDocument();
    expect(within(cards[1]).getByText("Glosa da próxima conta")).toBeInTheDocument();
    expect(cards[0].nextElementSibling).toBe(cards[1]);
  });
});
