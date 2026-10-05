import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AccountActions from "./AccountActions";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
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

  it("posiciona Anexos entre Consultar Protocolos e Finalizar análise", () => {
    sessionStorage.setItem("username", "t3590");
    render(
      <AccountActions
        auditNumber="9826"
        accountNumber={13213}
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
    expect(buttons[protocolButtonIndex + 2]).toHaveTextContent("Finalizar análise");
  });
});
