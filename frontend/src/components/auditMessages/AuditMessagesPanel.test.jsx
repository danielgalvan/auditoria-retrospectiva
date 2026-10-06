import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AuditMessagesPanel from "./AuditMessagesPanel";

afterEach(() => cleanup());
const message = { sequence: 21, status: "N", message: "Mensagem recebida" };
const props = {
  title: "Mensagens",
  messages: [message],
  dateColumnLabel: "Data",
  onSelect: vi.fn(),
  onView: vi.fn(),
};

describe("AuditMessagesPanel", () => {
  it("seleciona a linha por Enter ou espaço e ignora outras teclas", () => {
    const onSelect = vi.fn();
    render(<AuditMessagesPanel {...props} selectedSequence={21} onSelect={onSelect} />);
    const row = screen.getByText(message.message).closest("tr");
    expect(row).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(row, { key: "Tab" });
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.keyDown(row, { key: "Enter" });
    fireEvent.keyDown(row, { key: " " });
    expect(onSelect.mock.calls).toEqual([[message], [message]]);
  });

  it("mantém consulta e logs acessíveis e bloqueia alterações em somente leitura", () => {
    render(
      <AuditMessagesPanel
        {...props}
        selectedSequence={21}
        isReadOnly
        onAdd={vi.fn()}
        onDelete={vi.fn()}
        onSend={vi.fn()}
        onRespond={vi.fn()}
        onLogs={vi.fn()}
      />,
    );
    ["Adicionar", "Enviar", "Responder", "Excluir"].forEach((name) =>
      expect(screen.getByRole("button", { name })).toBeDisabled(),
    );
    ["Ver", "Logs"].forEach((name) => expect(screen.getByRole("button", { name })).toBeEnabled());
  });

  it("distingue carregamento e lista vazia e exige seleção para consultar", () => {
    const { rerender } = render(<AuditMessagesPanel {...props} messages={[]} isLoading />);
    expect(screen.getByText("Carregando mensagens...")).toBeVisible();
    expect(screen.queryByText("Nenhuma mensagem encontrada.")).not.toBeInTheDocument();
    rerender(<AuditMessagesPanel {...props} messages={[]} />);
    expect(screen.getByText("Nenhuma mensagem encontrada.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Ver" })).toBeDisabled();
  });
});
