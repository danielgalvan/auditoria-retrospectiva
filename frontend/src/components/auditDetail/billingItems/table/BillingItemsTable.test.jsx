import { useState } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import BillingItemsTable from "./BillingItemsTable";
import { DEFAULT_BILLING_ITEM_COLUMN_ORDER } from "./billingItemColumns";

const items = [
  {
    number: 13470,
    guideNumber: 295,
    protocolNumber: 1819,
    batch: 42,
    type: "Consulta",
    provider: "Clínica Central",
    requestingProvider: "Dr. João Solicitante",
    originalValue: "R$ 100,00",
    currentValue: "R$ 90,00",
    releasedValue: "R$ 85,00",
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
    requestingProvider: "Dra. Ana Solicitante",
    originalValue: "R$ 200,00",
    currentValue: "R$ 180,00",
    releasedValue: "R$ 160,00",
    auditedValue: "R$ 20,00",
    statusLegend: "A",
  },
];

function TableHarness({
  initialSelection = null,
  error,
  setSort = vi.fn(),
  clearSort = vi.fn(),
  sortColumnId = null,
  sortDirection = null,
}) {
  const [selectedItemNumber, selectItem] = useState(initialSelection);
  const [columnOrder, setColumnOrder] = useState(DEFAULT_BILLING_ITEM_COLUMN_ORDER);
  const [columnWidths, setColumnWidths] = useState({});
  const table = {
    setContainerRef: vi.fn(),
    setTableRef: vi.fn(),
    syncTableScroll: vi.fn(),
    paginatedItems: items,
    sortColumnId,
    sortDirection,
    selectedItemNumber,
    selectItem,
    setSort,
    clearSort,
    columnOrder,
    columnWidths,
    setColumnOrder,
    setColumnWidth: (columnId, width) =>
      setColumnWidths((current) => ({ ...current, [columnId]: width })),
    preferencesDisabled: false,
  };

  return <BillingItemsTable table={table} error={error} />;
}

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  globalThis.applicationState.clear();
});

describe("BillingItemsTable", () => {
  it("renderiza as contas e identifica a seleção atual", () => {
    render(<TableHarness initialSelection={13470} />);

    const rows = screen.getAllByRole("row").slice(1);
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText("13470")).toBeInTheDocument();
    expect(within(rows[0]).getByText("Dr. João Solicitante")).toBeInTheDocument();
    expect(within(rows[1]).getByText("13471")).toBeInTheDocument();
    expect(rows[0]).toHaveAttribute("aria-selected", "true");
    expect(rows[0]).toHaveClass("is-selected");
    expect(rows[1]).toHaveAttribute("aria-selected", "false");
  });

  it("exibe os valores calculado e liberado nas colunas com os novos títulos", () => {
    render(<TableHarness />);

    const row = screen.getByRole("row", { name: /13470/ });
    expect(screen.getByRole("columnheader", { name: /Vlr\. Calculado/ })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /Vlr\. Liberado/ })).toBeInTheDocument();
    expect(
      screen
        .getAllByRole("columnheader")
        .slice(-3)
        .map((header) => header.dataset.columnId),
    ).toEqual(["calculatedValue", "releasedValue", "auditedValue"]);
    expect(within(row).getByText("R$ 90,00")).toBeInTheDocument();
    expect(within(row).getByText("R$ 85,00")).toBeInTheDocument();
    expect(within(row).queryByText("R$ 100,00")).not.toBeInTheDocument();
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

  it("abre as opções de ordenação e aplica o sentido escolhido", () => {
    const setSort = vi.fn();
    render(<TableHarness setSort={setSort} />);

    fireEvent.click(screen.getByRole("button", { name: "Ordenar coluna Conta" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Ordenar decrescente/ }));

    expect(setSort).toHaveBeenCalledWith("number", "desc");
    expect(screen.queryByLabelText("Ordenar Conta")).not.toBeInTheDocument();
  });

  it("mostra a direção ativa e permite remover a ordenação", () => {
    const clearSort = vi.fn();
    render(<TableHarness sortColumnId="number" sortDirection="asc" clearSort={clearSort} />);

    const header = screen.getByRole("columnheader", { name: /Conta/ });
    expect(header).toHaveAttribute("aria-sort", "ascending");
    expect(screen.getByRole("button", { name: "Ordenar coluna Conta" })).toHaveTextContent("↑");

    fireEvent.click(screen.getByRole("button", { name: "Ordenar coluna Conta" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Remover ordenação" }));

    expect(clearSort).toHaveBeenCalledOnce();
  });

  it("exibe o erro no lugar das contas", () => {
    render(<TableHarness error="Não foi possível carregar os itens." />);

    expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível carregar os itens.");
    expect(screen.queryByText("13470")).not.toBeInTheDocument();
  });

  it("reordena a coluna inteira por arrasto, mantendo Status na primeira posição", () => {
    render(<TableHarness />);

    const dataTransfer = {
      effectAllowed: "",
      dropEffect: "",
      setData: vi.fn(),
      getData: vi.fn(),
    };
    dataTransfer.getData.mockReturnValue("provider");

    const statusHeader = document.querySelector('th[data-column-id="status"]');
    const accountHeader = document.querySelector('th[data-column-id="number"]');
    const providerHeader = document.querySelector('th[data-column-id="provider"]');
    expect(statusHeader.draggable).toBe(false);

    fireEvent.dragStart(providerHeader, { dataTransfer });
    fireEvent.dragOver(accountHeader, { dataTransfer });
    fireEvent.drop(accountHeader, { dataTransfer });

    expect(screen.getAllByRole("columnheader").map((header) => header.dataset.columnId)).toEqual([
      "status",
      "alerts",
      "provider",
      "number",
      "guideNumber",
      "protocolNumber",
      "batch",
      "providerProtocolNumber",
      "type",
      "requestingProvider",
      "calculatedValue",
      "releasedValue",
      "auditedValue",
    ]);
    expect(within(screen.getAllByRole("row")[1]).getByText("Clínica Central")).toBeInTheDocument();
  });

  it("redimensiona colunas sem permitir menos de 75 px", () => {
    render(<TableHarness />);

    const resizeHandle = screen.getByRole("button", { name: "Redimensionar coluna Conta" });
    fireEvent.pointerDown(resizeHandle, { clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: -1000, pointerId: 1 });
    fireEvent.pointerUp(window, { pointerId: 1 });

    expect(document.querySelector('col[data-column-id="number"]')).toHaveStyle({ width: "75px" });
  });

  it("ao espremer Tipo, limita a 75 px sem sobrepor a coluna seguinte", () => {
    render(<TableHarness />);

    const resizeHandle = screen.getByRole("button", { name: "Redimensionar coluna Tipo" });
    fireEvent.pointerDown(resizeHandle, { clientX: 100, pointerId: 2 });
    fireEvent.pointerMove(window, { clientX: -1000, pointerId: 2 });
    fireEvent.pointerUp(window, { pointerId: 2 });

    expect(document.querySelector('col[data-column-id="type"]')).toHaveStyle({ width: "75px" });
    expect(document.querySelector('th[data-column-id="type"]')).toHaveStyle({ minWidth: "75px" });
    expect(document.querySelector(".billing-items-table")).toHaveStyle({ width: "1495px" });
  });

  it("mantém a largura configurada da tabela sem redistribuir os espaços ao espremer colunas", () => {
    render(<TableHarness />);

    const table = document.querySelector(".billing-items-table");
    expect(table).toHaveStyle({ minWidth: "max(100%, 975px)" });
    expect(table.style.width).toBe("1600px");
  });
});
