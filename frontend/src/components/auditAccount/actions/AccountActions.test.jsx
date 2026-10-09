import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AccountActions from "./AccountActions";

vi.mock("./TotalDiscountDialog", () => ({
  default: ({ onClose, onConfirm }) => (
    <div role="dialog" aria-label="Glosa Total">
      <button type="button" onClick={onClose}>
        Cancelar glosa total
      </button>
      <button
        type="button"
        onClick={() =>
          onConfirm({ reason: "12", reasonDescription: "Duplicidade", notes: "Revisado" })
        }
      >
        Confirmar glosa total
      </button>
    </div>
  ),
}));

vi.mock("./AuditObservationsDialog", () => ({
  default: ({ onClose }) => (
    <div role="dialog" aria-label="Observações">
      <button type="button" onClick={onClose}>
        Fechar observações
      </button>
    </div>
  ),
}));

vi.mock("./AccountAuthorizationsDialog", () => ({
  default: ({ onClose }) => (
    <div role="dialog" aria-label="Autorizações">
      <button type="button" onClick={onClose}>
        Fechar autorizações
      </button>
    </div>
  ),
}));

vi.mock("./AccountProtocolDialog", () => ({
  default: ({ onClose }) => (
    <div role="dialog" aria-label="Protocolos">
      <button type="button" onClick={onClose}>
        Fechar protocolos
      </button>
    </div>
  ),
}));

vi.mock("./AccountAttachmentsDialog", () => ({
  default: ({ onClose }) => (
    <div role="dialog" aria-label="Anexos">
      <button type="button" onClick={onClose}>
        Fechar anexos
      </button>
    </div>
  ),
}));

afterEach(() => {
  cleanup();
  globalThis.applicationState.clear();
});

describe("AccountActions", () => {
  it("permite consultar autorizações sem conta selecionada", () => {
    render(
      <AccountActions
        auditNumber={9826}
        isRefreshing={false}
        onRefresh={vi.fn()}
        onApplyTotalDiscount={vi.fn()}
        onRevertTotalDiscount={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "Consultar autorização" })).toBeEnabled();
  });

  it("desabilita atualizar em auditoria finalizada", () => {
    render(
      <AccountActions
        auditNumber={9826}
        accountNumber={13213}
        isRefreshing={false}
        isReadOnly
        onRefresh={vi.fn()}
        onApplyTotalDiscount={vi.fn()}
        onRevertTotalDiscount={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "Atualizar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Glosa Total" })).toBeDisabled();
  });

  it("posiciona o relatório de intercâmbio entre Anexos e Finalizar análise", () => {
    globalThis.applicationState.set("username", "t3590");
    const reportWindow = { closed: true, focus: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(reportWindow);
    render(
      <AccountActions
        auditNumber="9826"
        accountNumber={13213}
        beneficiaryType="interchange"
        isRefreshing={false}
        editability={{
          isReadOnly: false,
          isResolved: true,
          status: "Em auditoria",
          statusCode: "A",
          responsibleUsername: "t3590",
          requiresStartConfirmation: false,
        }}
        onRefresh={vi.fn()}
        onApplyTotalDiscount={vi.fn()}
        onRevertTotalDiscount={vi.fn()}
      />,
    );

    const buttons = screen.getAllByRole("button");
    const protocolButtonIndex = buttons.findIndex(
      (button) => button.textContent === "Consultar Protocolos",
    );

    expect(buttons[protocolButtonIndex + 1]).toHaveTextContent("Anexos");
    expect(buttons[protocolButtonIndex + 2]).toHaveTextContent("Relatório de Intercâmbio");
    expect(buttons[protocolButtonIndex + 3]).toHaveTextContent("Finalizar análise");

    fireEvent.click(screen.getByRole("button", { name: "Relatório de Intercâmbio" }));
    expect(window.open).toHaveBeenCalledWith(
      "/audits/9826/interchange-report?nr_seq_conta=13213",
      "interchange-report",
      "popup=yes,width=1200,height=900,resizable=yes,scrollbars=yes",
    );
    expect(reportWindow.focus).toHaveBeenCalledOnce();
  });

  it("abre e fecha as consultas de observações, autorizações, protocolos e anexos", () => {
    render(
      <AccountActions
        auditNumber={9885}
        isRefreshing={false}
        onRefresh={vi.fn()}
        onApplyTotalDiscount={vi.fn()}
        onRevertTotalDiscount={vi.fn()}
      />,
    );

    const dialogs = [
      ["Observações", "Fechar observações"],
      ["Consultar autorização", "Fechar autorizações"],
      ["Consultar Protocolos", "Fechar protocolos"],
      ["Anexos", "Fechar anexos"],
    ];

    dialogs.forEach(([actionLabel, closeLabel]) => {
      fireEvent.click(screen.getByRole("button", { name: actionLabel }));
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: closeLabel }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("confirma glosa total e permite revertê-la", () => {
    const onApplyTotalDiscount = vi.fn();
    const onRevertTotalDiscount = vi.fn();
    const props = {
      auditNumber: 9885,
      isRefreshing: false,
      onRefresh: vi.fn(),
      onApplyTotalDiscount,
      onRevertTotalDiscount,
    };
    const { rerender } = render(<AccountActions {...props} />);

    fireEvent.click(screen.getByRole("button", { name: "Glosa Total" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar glosa total" }));
    expect(screen.queryByRole("dialog", { name: "Glosa Total" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Glosa Total" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar glosa total" }));

    expect(onApplyTotalDiscount).toHaveBeenCalledWith({
      reason: "12",
      reasonDescription: "Duplicidade",
      notes: "Revisado",
    });
    expect(screen.queryByRole("dialog", { name: "Glosa Total" })).not.toBeInTheDocument();

    rerender(
      <AccountActions
        {...props}
        isTotalDiscounted
        totalDiscountDetails={{ reasonDescription: "Duplicidade", notes: "Revisado" }}
      />,
    );
    expect(screen.getByRole("region", { name: "Dados da glosa total" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reverter Glosa Total" }));

    expect(onRevertTotalDiscount).toHaveBeenCalledOnce();
  });

  it("desabilita a reversão da glosa total em modo somente leitura", () => {
    render(
      <AccountActions
        auditNumber={9885}
        isRefreshing={false}
        isReadOnly
        isTotalDiscounted
        totalDiscountDetails={{ reasonDescription: "Duplicidade", notes: "Revisado" }}
        onRefresh={vi.fn()}
        onApplyTotalDiscount={vi.fn()}
        onRevertTotalDiscount={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "Reverter Glosa Total" })).toBeDisabled();
  });
});
