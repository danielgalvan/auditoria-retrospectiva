import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import BillingItems from "./BillingItems";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  useBillingItemsTable: vi.fn(),
  useBillingItemsPreferences: vi.fn(),
  useInternalAuditMessagePendingCount: vi.fn(),
}));

const createTableState = (selectedItemNumber = 13470) => ({
  selectedItemNumber,
  selectedGuideNumber: 295,
  selectedProtocolNumber: 1819,
  selectItem: vi.fn(),
  setFixedScrollbarRef: vi.fn(),
  scrollbar: { visible: false },
  paginatedItems: [
    {
      number: 13470,
      guideNumber: 295,
      protocolNumber: 1819,
      batch: 42,
      type: "Consulta",
      provider: "Clínica Central",
      originalValue: "R$ 100,00",
      currentValue: "R$ 90,00",
      releasedValue: "R$ 85,00",
      auditedValue: "R$ 0,00",
      statusLegend: "V",
    },
  ],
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

vi.mock("./useBillingItemsPreferences", () => ({
  useBillingItemsPreferences: mocks.useBillingItemsPreferences,
}));

vi.mock("./AuditGroupDetailsDialog", () => ({
  default: ({ auditNumber, onClose }) => (
    <div role="dialog" aria-label="Detalhes do grupo">
      <span>{auditNumber}</span>
      <button onClick={onClose}>Fechar detalhes</button>
    </div>
  ),
}));

vi.mock("../../../hooks/useInternalAuditMessagePendingCount", () => ({
  useInternalAuditMessagePendingCount: mocks.useInternalAuditMessagePendingCount,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  globalThis.applicationState.clear();
});

describe("BillingItems", () => {
  beforeEach(() => {
    mocks.useBillingItemsTable.mockReturnValue(createTableState());
    mocks.useBillingItemsPreferences.mockReturnValue({
      columnOrder: [],
      columnWidths: {},
      sortColumnId: null,
      sortDirection: null,
      ready: true,
      canPersist: true,
      isRestoring: false,
      error: null,
      setColumnOrder: vi.fn(),
      setColumnWidth: vi.fn(),
      setSort: vi.fn(),
      restoreDefaults: vi.fn(),
    });
    mocks.useInternalAuditMessagePendingCount.mockReturnValue({ pendingCount: 0 });
  });

  it("abre detalhes para Gestão e fecha imediatamente ao trocar para outro papel", () => {
    globalThis.applicationState.set("profileRoleName", "Gestão");
    render(<BillingItems auditNumber={9885} items={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Detalhes" }));
    expect(screen.getByRole("dialog", { name: "Detalhes do grupo" })).toHaveTextContent("9885");
    fireEvent.click(screen.getByRole("button", { name: "Fechar detalhes" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Detalhes" }));
    globalThis.applicationState.set("profileRoleName", "Enfermagem");
    act(() => window.dispatchEvent(new Event("authenticated-profile-changed")));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Detalhes" })).not.toBeInTheDocument();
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

    expect(mocks.navigate).toHaveBeenCalledWith("/analyses/9885/internal-messages");
    expect(mocks.useInternalAuditMessagePendingCount).toHaveBeenCalledWith(9885);
  });

  it("mostra no botão somente a quantidade pendente da auditoria aberta", () => {
    mocks.useInternalAuditMessagePendingCount.mockReturnValue({ pendingCount: 3 });

    render(<BillingItems auditNumber={9885} items={[]} />);

    const messagesButton = screen.getByRole("button", {
      name: "Mensagens, 3 pendências",
    });
    expect(messagesButton).not.toHaveAttribute("title");
    expect(messagesButton).toHaveTextContent("Mensagens3");
    expect(mocks.useInternalAuditMessagePendingCount).toHaveBeenCalledWith(9885);
  });

  it("bloqueia as ações dependentes da conta quando nenhuma conta está selecionada", () => {
    mocks.useBillingItemsTable.mockReturnValue(createTableState(null));

    render(
      <BillingItems
        auditNumber={9885}
        beneficiaryType="interchange"
        items={[]}
        transactionId={5403}
        beneficiaryCode="00320000051987210"
        onRefresh={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "Relatório de Intercâmbio" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Histórico" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Auditar Conta" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Mensagens" })).toBeEnabled();
  });

  it("habilita as ações após selecionar uma conta e envia seus dados às telas relacionadas", () => {
    const reportWindow = { closed: true, focus: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(reportWindow);
    mocks.useBillingItemsTable.mockImplementation(() => {
      const [selectedItemNumber, selectItem] = useState(null);
      return { ...createTableState(selectedItemNumber), selectItem };
    });

    render(
      <BillingItems
        auditNumber={9885}
        beneficiaryType="interchange"
        items={[]}
        transactionId={5403}
        beneficiaryCode="00320000051987210"
        onRefresh={vi.fn()}
      />,
    );

    const reportButton = screen.getByRole("button", { name: "Relatório de Intercâmbio" });
    const historyButton = screen.getByRole("button", { name: "Histórico" });
    const auditButton = screen.getByRole("button", { name: "Auditar Conta" });
    expect(reportButton).toBeDisabled();
    expect(historyButton).toBeDisabled();
    expect(auditButton).toBeDisabled();

    fireEvent.click(screen.getByRole("row", { name: /13470/ }));

    expect(reportButton).toBeEnabled();
    expect(historyButton).toBeEnabled();
    expect(auditButton).toBeEnabled();

    fireEvent.click(reportButton);
    expect(window.open).toHaveBeenCalledWith(
      "/audits/9885/interchange-report?nr_seq_conta=13470",
      "interchange-report",
      "popup=yes,width=1200,height=900,resizable=yes,scrollbars=yes",
    );
    expect(reportWindow.focus).toHaveBeenCalledOnce();

    fireEvent.click(historyButton);
    expect(mocks.navigate).toHaveBeenCalledWith("/audits/9885/history", {
      state: {
        returnPath: "/audits/9885",
        beneficiaryCode: "00320000051987210",
      },
    });

    fireEvent.click(auditButton);
    expect(mocks.navigate).toHaveBeenLastCalledWith("/audits/9885/audit", {
      state: { accountNumber: 13470, guideNumber: 295, protocolNumber: 1819 },
    });
  });

  it("exibe o relatório somente para análises de intercâmbio", () => {
    const { rerender } = render(
      <BillingItems auditNumber={9885} beneficiaryType="local" items={[]} />,
    );

    expect(screen.queryByRole("button", { name: "Relatório de Intercâmbio" })).toBeNull();

    rerender(<BillingItems auditNumber={9885} beneficiaryType="interchange" items={[]} />);

    expect(screen.getByRole("button", { name: "Relatório de Intercâmbio" })).toBeInTheDocument();
  });

  it("bloqueia a atualização durante o carregamento e em modo somente leitura", () => {
    const onRefresh = vi.fn();
    mocks.useBillingItemsTable.mockReturnValue(createTableState());

    const { rerender } = render(
      <BillingItems
        auditNumber={9885}
        items={[]}
        transactionId={5403}
        beneficiaryCode="00320000051987210"
        onRefresh={onRefresh}
        isRefreshing
      />,
    );

    const refreshButton = screen.getByRole("button", { name: "Atualizando..." });
    expect(refreshButton).toBeDisabled();
    fireEvent.click(refreshButton);
    expect(onRefresh).not.toHaveBeenCalled();

    rerender(
      <BillingItems
        auditNumber={9885}
        items={[]}
        transactionId={5403}
        beneficiaryCode="00320000051987210"
        onRefresh={onRefresh}
        isReadOnly
      />,
    );

    const readOnlyRefreshButton = screen.getByRole("button", { name: "Atualizar" });
    expect(readOnlyRefreshButton).toBeDisabled();
    expect(readOnlyRefreshButton).toHaveAttribute("title");
  });

  it("oferece a restauração integral do padrão", () => {
    const restoreDefaults = vi.fn();
    mocks.useBillingItemsPreferences.mockReturnValue({
      ...mocks.useBillingItemsPreferences(),
      restoreDefaults,
    });

    render(<BillingItems auditNumber={9885} items={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Restaurar padrão" }));

    expect(restoreDefaults).toHaveBeenCalledOnce();
  });
});
