import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import BillingItems from "./BillingItems";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  useBillingItemsTable: vi.fn(),
}));

const createTableState = (selectedItemNumber = 13470) => ({
  selectedItemNumber,
  selectedGuideNumber: 295,
  selectedProtocolNumber: 1819,
  setFixedScrollbarRef: vi.fn(),
  scrollbar: { visible: false },
  paginatedItems: [],
  setCurrentPage: vi.fn(),
  setItemsPerPage: vi.fn(),
  currentPage: 1,
  itemsPerPage: 10,
  setContainerRef: vi.fn(),
  setTableRef: vi.fn(),
  syncTableScroll: vi.fn(),
  syncFixedScrollbar: vi.fn(),
});

vi.mock("react-router-dom", () => ({
  useNavigate: () => mocks.navigate,
}));

vi.mock("./useBillingItemsTable", () => ({
  useBillingItemsTable: mocks.useBillingItemsTable,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("BillingItems", () => {
  beforeEach(() => {
    mocks.useBillingItemsTable.mockReturnValue(createTableState());
  });

  it("mantém oculto o botão de mensagens entre operadoras", () => {
    render(
      <BillingItems
        auditNumber={9885}
        items={[]}
        transactionId={5403}
        beneficiaryCode="00320000051987210"
        onRefresh={vi.fn()}
      />,
    );

    expect(screen.queryByRole("button", { name: "Mensagens entre Operadoras" })).toBeNull();
    expect(screen.getByRole("button", { name: "Mensagens" })).toBeInTheDocument();
  });

  it("abre mensagens pela análise sem exigir a seleção de uma conta", () => {
    mocks.useBillingItemsTable.mockReturnValue(createTableState(null));

    render(
      <BillingItems
        auditNumber={9885}
        items={[]}
        transactionId={5403}
        beneficiaryCode="00320000051987210"
        onRefresh={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Mensagens" }));

    expect(mocks.navigate).toHaveBeenCalledWith("/audits/9885/internal-messages");
  });
});
