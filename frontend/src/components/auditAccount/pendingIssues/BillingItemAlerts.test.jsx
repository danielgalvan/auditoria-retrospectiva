import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import BillingItemAlerts from "../shared/BillingItemAlerts";
import { PendingIssueActionsProvider } from "./PendingIssueActionsContext";
import AuditOccurrenceProtocolsProvider from "../occurrences/AuditOccurrenceProtocolsProvider";
import { ItemHistoryActionsProvider } from "../occurrences/ItemHistoryActionsContext";

afterEach(cleanup);

describe("BillingItemAlerts", () => {
  it("mantém o alerta de glosas e ocorrências e abre o gerenciamento com a contagem do item", () => {
    const onOpenOccurrences = vi.fn();
    const onOpenPendingIssues = vi.fn();
    const item = {
      accountNumber: "13470",
      procedureAccountId: "62442",
      occurrenceCount: 3,
    };
    render(
      <PendingIssueActionsProvider value={{ counts: { "13470:P:62442:": 2 }, onOpenPendingIssues }}>
        <BillingItemAlerts
          item={item}
          accountNumber="13470"
          onOpenOccurrences={onOpenOccurrences}
        />
      </PendingIssueActionsProvider>,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Consultar 3 registros de glosa ou ocorrência/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Registrar pendência: 2 pendências/ }));

    expect(onOpenOccurrences).toHaveBeenCalledWith(item);
    expect(onOpenPendingIssues).toHaveBeenCalledWith({ ...item, accountNumber: "13470" });
    expect(
      screen.getByRole("button", { name: /Registrar pendência: 2 pendências neste item/ }),
    ).toBeInTheDocument();
  });

  it("informa pelo hint que o item ainda não possui pendências", () => {
    render(
      <PendingIssueActionsProvider value={{ counts: {}, onOpenPendingIssues: vi.fn() }}>
        <BillingItemAlerts item={{ procedureAccountId: "10" }} accountNumber="1" />
      </PendingIssueActionsProvider>,
    );

    expect(
      screen.getByTitle("0 pendências neste item. Clique para registrar ou gerenciar."),
    ).toBeVisible();
  });

  it("abre o histórico do item com a conta da linha", () => {
    const onOpenItemHistory = vi.fn();
    const item = { procedureAccountId: "62442", type: "Procedimento" };

    render(
      <ItemHistoryActionsProvider value={{ onOpenItemHistory }}>
        <BillingItemAlerts item={item} accountNumber="13470" />
      </ItemHistoryActionsProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Histórico do item Procedimento" }));

    expect(onOpenItemHistory).toHaveBeenCalledWith({
      ...item,
      accountNumber: "13470",
    });
  });

  it("usa a conta proprietária da linha ao abrir ocorrências do item", () => {
    const onOpenOccurrences = vi.fn();
    const item = { procedureAccountId: "10", occurrenceCount: 1 };
    render(
      <PendingIssueActionsProvider value={{ counts: {}, onOpenPendingIssues: vi.fn() }}>
        <BillingItemAlerts
          item={item}
          accountNumber="conta-da-linha"
          onOpenOccurrences={onOpenOccurrences}
        />
      </PendingIssueActionsProvider>,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Consultar 1 registro de glosa ou ocorrência/ }),
    );

    expect(onOpenOccurrences).toHaveBeenCalledWith({
      ...item,
      accountNumber: "conta-da-linha",
    });
  });

  it("mostra o botão de Protocolo só para o procedimento cadastrado e abre os Protocolos correspondentes", () => {
    const onOpenProtocol = vi.fn();
    const item = {
      number: "40302571",
      type: "Procedimento",
      procedureAccountId: "62442",
      occurrenceCount: 1,
    };
    const protocols = [
      {
        sequence: 119,
        code: "PROTO-1",
        rules: [
          {
            filters: [
              { items: [{ type: "P", procedureCode: "40302571", procedureDescription: "Proc" }] },
            ],
          },
        ],
      },
    ];
    render(
      <PendingIssueActionsProvider value={{ counts: {}, onOpenPendingIssues: vi.fn() }}>
        <AuditOccurrenceProtocolsProvider protocols={protocols} onOpenProtocol={onOpenProtocol}>
          <BillingItemAlerts item={item} accountNumber="13470" />
        </AuditOccurrenceProtocolsProvider>
      </PendingIssueActionsProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Protocolo do item Procedimento" }));

    expect(onOpenProtocol).toHaveBeenCalledWith({ ...item, accountNumber: "13470" }, protocols);

    const actionItems = Array.from(
      screen.getByRole("button", { name: "Protocolo do item Procedimento" }).parentElement.children,
    );
    expect(actionItems.map((action) => action.getAttribute("aria-label"))).toEqual([
      "1 registro de glosa ou ocorrência neste item",
      "Registrar pendência: 0 pendências neste item",
      "Protocolo do item Procedimento",
      "Parecer do item Procedimento",
      "Histórico do item Procedimento",
    ]);
    expect(actionItems[1]).toHaveClass("billing-item-pending-alert");
    expect(actionItems[2]).toHaveClass("billing-item-protocol-alert");
    expect(actionItems[4]).toHaveClass("billing-item-history-alert");
  });
});
