import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AccountActions from "./AccountActions";
import { setResponsibleAccessDecision } from "../../../utils/auditEditability";

vi.mock("./observations/AuditObservationsDialog", () => ({
  default: ({ onClose }) => (
    <div role="dialog" aria-label="Observações">
      <button type="button" onClick={onClose}>
        Fechar observações
      </button>
    </div>
  ),
}));

vi.mock("./authorizations/AccountAuthorizationsDialog", () => ({
  default: ({ onClose }) => (
    <div role="dialog" aria-label="Autorizações">
      <button type="button" onClick={onClose}>
        Fechar autorizações
      </button>
    </div>
  ),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  globalThis.applicationState.clear();
});

describe("AccountActions", () => {
  it("permite consultar autorizações sem conta selecionada", () => {
    render(
      <AccountActions
        auditNumber={9826}
        isRefreshing={false}
        onRefresh={vi.fn()}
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
      />,
    );

    expect(screen.getByRole("button", { name: "Atualizar" })).toBeDisabled();
  });

  it("abre o relatório de intercâmbio da análise sem exigir uma conta selecionada", async () => {
    globalThis.applicationState.set("username", "t3590");
    setResponsibleAccessDecision("9826", "continue");
    const reportWindow = { closed: true, focus: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(reportWindow);
    render(
      <AccountActions
        auditNumber="9826"
        beneficiaryType="interchange"
        isRefreshing={false}
        editability={{
          isReadOnly: false,
          isResolved: true,
          isResponsible: true,
          status: "Em auditoria",
          statusCode: "A",
          responsibleUsername: "t3590",
          requiresResponsibleChoice: false,
          requiresStartConfirmation: false,
        }}
        onRefresh={vi.fn()}
      />,
    );

    expect(screen.queryByRole("dialog", { name: "Acessar análise" })).not.toBeInTheDocument();

    const buttons = screen.getAllByRole("button");
    const attachmentsButtonIndex = buttons.findIndex((button) => button.textContent === "Anexos");

    expect(buttons[attachmentsButtonIndex + 1]).toHaveTextContent("Relatório de Intercâmbio");
    expect(buttons[attachmentsButtonIndex + 2]).toHaveTextContent("Finalizar análise");

    const reportButton = screen.getByRole("button", { name: "Relatório de Intercâmbio" });
    expect(reportButton).toBeEnabled();
    fireEvent.click(reportButton);
    expect(window.open).toHaveBeenCalledWith(
      "/audits/9826/interchange-report",
      "interchange-report",
      "popup=yes,width=1200,height=900,resizable=yes,scrollbars=yes",
    );
    expect(reportWindow.focus).toHaveBeenCalledOnce();
  });

  it("abre a janela de anexos e atualiza a rota se o popup já estiver aberto", () => {
    const attachmentWindow = {
      closed: true,
      focus: vi.fn(),
      location: { href: "" },
    };
    const openWindow = vi.spyOn(window, "open").mockReturnValue(attachmentWindow);
    const props = {
      auditNumber: "9885",
      isRefreshing: false,
      onRefresh: vi.fn(),
    };
    const { rerender } = render(<AccountActions {...props} />);

    fireEvent.click(screen.getByRole("button", { name: "Anexos" }));
    expect(openWindow).toHaveBeenCalledWith(
      "/audits/9885/attachments",
      "audit-attachments",
      "popup=yes,width=1200,height=900,resizable=yes,scrollbars=yes",
    );
    expect(attachmentWindow.focus).toHaveBeenCalledOnce();

    attachmentWindow.closed = false;
    rerender(<AccountActions {...props} auditNumber="9886" isReadOnly />);
    fireEvent.click(screen.getByRole("button", { name: "Anexos" }));

    expect(openWindow).toHaveBeenCalledOnce();
    expect(attachmentWindow.location.href).toBe("/audits/9886/attachments?read_only=true");
    expect(attachmentWindow.focus).toHaveBeenCalledTimes(2);
    attachmentWindow.closed = true;
  });

  it("oculta a consulta de protocolos", () => {
    render(
      <AccountActions
        auditNumber="9885"
        isRefreshing={false}
        onRefresh={vi.fn()}
      />,
    );

    expect(screen.queryByRole("button", { name: "Consultar Protocolos" })).toBeNull();
  });

  it("abre e fecha as consultas de observações e autorizações", () => {
    render(
      <AccountActions
        auditNumber={9885}
        isRefreshing={false}
        onRefresh={vi.fn()}
      />,
    );

    const dialogs = [
      ["Observações", "Fechar observações"],
      ["Consultar autorização", "Fechar autorizações"],
    ];

    dialogs.forEach(([actionLabel, closeLabel]) => {
      fireEvent.click(screen.getByRole("button", { name: actionLabel }));
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: closeLabel }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("não exibe ações separadas de glosa total", () => {
    render(
      <AccountActions
        auditNumber={9885}
        isRefreshing={false}
        onRefresh={vi.fn()}
      />,
    );

    expect(screen.queryByRole("button", { name: /Glosa Total/ })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Reverter Glosa Total/ }),
    ).not.toBeInTheDocument();
  });
});
