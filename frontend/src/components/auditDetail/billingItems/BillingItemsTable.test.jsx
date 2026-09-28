import { useState } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import BillingItemsTable from "./BillingItemsTable";

const items = [
  {
    number: 13470,
    guideNumber: 295,
    protocolNumber: 1819,
    batch: 42,
    type: "Consulta",
    provider: "Clínica Central",
    originalValue: "R$ 100,00",
    currentValue: "R$ 90,00",
    auditedValue: "R$ 0,00",
    statusLegend: "V",
  },
  {
    number: 13471,
    guideNumber: 296,
    protocolNumber: 1820,
    batch: 43,
    type: "Exame",
    provider: "Laboratório Sul",
    originalValue: "R$ 200,00",
    currentValue: "R$ 180,00",
    auditedValue: "R$ 20,00",
    statusLegend: "A",
  },
];

function TableHarness({ initialSelection = null, error }) {
  const [selectedItemNumber, selectItem] = useState(initialSelection);
  const table = {
    setContainerRef: vi.fn(),
    setTableRef: vi.fn(),
    syncTableScroll: vi.fn(),
    paginatedItems: items,
    selectedItemNumber,
    selectItem,
  };

  return <BillingItemsTable table={table} error={error} />;
}

afterEach(() => {
  cleanup();
});

describe("BillingItemsTable", () => {
  it("renderiza as contas e identifica a seleção atual", () => {
    render(<TableHarness initialSelection={13470} />);

    const rows = screen.getAllByRole("row").slice(1);
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText("13470")).toBeInTheDocument();
    expect(within(rows[1]).getByText("13471")).toBeInTheDocument();
    expect(rows[0]).toHaveAttribute("aria-selected", "true");
    expect(rows[0]).toHaveClass("is-selected");
    expect(rows[1]).toHaveAttribute("aria-selected", "false");
  });

  it("seleciona a conta clicada", () => {
    render(<TableHarness />);

    const row = screen.getByRole("row", { name: /13471/ });
    fireEvent.click(row);

    expect(row).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("row", { name: /13470/ })).toHaveAttribute("aria-selected", "false");
  });

  it.each(["Enter", " "])("seleciona a conta pelo teclado com %s", (key) => {
    render(<TableHarness />);

    const row = screen.getByRole("row", { name: /13470/ });
    fireEvent.keyDown(row, { key });

    expect(row).toHaveAttribute("aria-selected", "true");
  });

  it("exibe o erro no lugar das contas", () => {
    render(<TableHarness error="Não foi possível carregar os itens." />);

    expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível carregar os itens.");
    expect(screen.queryByText("13470")).not.toBeInTheDocument();
  });
});
