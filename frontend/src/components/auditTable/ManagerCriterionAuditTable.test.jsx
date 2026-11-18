import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import ManagerCriterionAuditTable from "./ManagerCriterionAuditTable";

const mocks = vi.hoisted(() => ({
  dragStart: vi.fn(),
  dragOver: vi.fn(),
  drop: vi.fn(),
  clearDrag: vi.fn(),
}));

vi.mock("./auditTableData/useAuditTableColumnReordering", () => ({
  default: () => ({
    draggedColumnId: null,
    dropTargetColumnId: null,
    handleColumnDragStart: mocks.dragStart,
    handleColumnDragOver: mocks.dragOver,
    handleColumnDrop: mocks.drop,
    clearColumnDrag: mocks.clearDrag,
  }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const audits = [
  {
    auditNumber: 2,
    status: "Pendente",
    calculatedValue: "R$ 10,00",
    discountedValue: "R$ 0,00",
    releasedValue: "R$ 10,00",
  },
  {
    auditNumber: 1,
    status: "Em análise",
    calculatedValue: "R$ 20,00",
    discountedValue: "R$ 1,00",
    releasedValue: "R$ 19,00",
  },
];

function renderTable(overrides = {}) {
  const onAuditSelectionToggle = vi.fn();
  render(
    <ManagerCriterionAuditTable
      audits={audits}
      criterionType="V"
      valueType="C"
      selectedAuditNumbers={new Set()}
      onAuditSelectionToggle={onAuditSelectionToggle}
      {...overrides}
    />,
  );
  return onAuditSelectionToggle;
}

describe("ManagerCriterionAuditTable", () => {
  it("ordena auditorias pelas colunas e limpa a ordenação", () => {
    renderTable();
    const table = screen.getByRole("table");
    const auditNumbers = () =>
      within(table)
        .getAllByRole("row")
        .slice(1)
        .map((row) => row.children[2].textContent);
    const sortButton = screen.getByRole("button", {
      name: "Ordenar coluna Valor calculado (critério)",
    });

    fireEvent.click(sortButton);
    fireEvent.click(screen.getByRole("menuitem", { name: /Ordenar crescente/ }));
    expect(auditNumbers()).toEqual(["2", "1"]);
    expect(sortButton).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(sortButton);
    fireEvent.click(screen.getByRole("menuitem", { name: /Ordenar decrescente/ }));
    expect(auditNumbers()).toEqual(["1", "2"]);
    expect(table.querySelector('th[data-column-id="calculatedValue"]')).toHaveAttribute(
      "aria-sort",
      "descending",
    );

    fireEvent.click(sortButton);
    fireEvent.click(screen.getByRole("menuitem", { name: "Remover ordenação" }));
    expect(table.querySelector('th[data-column-id="calculatedValue"]')).toHaveAttribute(
      "aria-sort",
      "none",
    );
    expect(auditNumbers()).toEqual(["2", "1"]);
  });

  it("seleciona auditorias e fecha o menu de ordenação ao clicar fora", () => {
    const onAuditSelectionToggle = renderTable({
      selectedAuditNumbers: new Set([1]),
    });

    expect(screen.getByRole("checkbox", { name: "Selecionar auditoria 1" })).toBeChecked();
    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar auditoria 2" }));
    expect(onAuditSelectionToggle).toHaveBeenCalledWith(2);

    fireEvent.click(screen.getByRole("button", { name: "Ordenar coluna Status" }));
    expect(screen.getByRole("menu", { name: "Ordenar Status" })).toBeInTheDocument();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("menu", { name: "Ordenar Status" })).not.toBeInTheDocument();
  });

  it("delegates column dragging and prevents dragging from the sort control", () => {
    renderTable();
    const table = screen.getByRole("table");
    const auditNumberHeader = table.querySelector('th[data-column-id="auditNumber"]');
    const sortTrigger = screen.getByRole("button", { name: "Ordenar coluna Status" });

    fireEvent.dragStart(sortTrigger);
    expect(mocks.dragStart).not.toHaveBeenCalled();

    fireEvent.dragStart(auditNumberHeader);
    fireEvent.dragOver(auditNumberHeader);
    fireEvent.drop(auditNumberHeader);
    fireEvent.dragEnd(auditNumberHeader);

    expect(mocks.dragStart).toHaveBeenCalledOnce();
    expect(mocks.dragOver).toHaveBeenCalledOnce();
    expect(mocks.drop).toHaveBeenCalledOnce();
    expect(mocks.clearDrag).toHaveBeenCalledOnce();
  });
});
