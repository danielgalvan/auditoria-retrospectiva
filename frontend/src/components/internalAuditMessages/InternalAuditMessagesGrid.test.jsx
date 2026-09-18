import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import InternalAuditMessagesGrid from "./InternalAuditMessagesGrid";

const messages = [
  {
    sequence: 1,
    message: "Rascunho do autor",
    author: "Daniel Galvan",
    createdAt: "2026-09-09T14:00:00",
    released: false,
    canEdit: true,
    canRelease: true,
    canDelete: true,
  },
  {
    sequence: 2,
    message: "Mensagem liberada",
    author: "Outro usuário",
    createdAt: "2026-09-09T14:01:00",
    released: true,
    canEdit: false,
    canRelease: false,
    canDelete: false,
  },
];

function renderGrid() {
  const props = {
    onSelect: vi.fn(),
    onAdd: vi.fn(),
    onEdit: vi.fn(),
    onRelease: vi.fn(),
    onDelete: vi.fn(),
  };
  const result = render(
    <InternalAuditMessagesGrid
      messages={messages}
      isLoading={false}
      selectedMessage={null}
      {...props}
    />,
  );
  return { ...result, props };
}

afterEach(() => cleanup());

describe("InternalAuditMessagesGrid", () => {
  it("mantém a ordem das ações e só habilita ações de linha quando há permissão", () => {
    renderGrid();
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Adicionar",
      "Editar",
      "Liberar",
      "Excluir",
    ]);
    expect(screen.getByRole("button", { name: "Adicionar" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Editar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Liberar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Excluir" })).toBeDisabled();
  });

  it("seleciona a linha clicada e apresenta o status por bolinha", () => {
    const { props } = renderGrid();
    fireEvent.click(screen.getByText("Rascunho do autor").closest("tr"));
    expect(props.onSelect).toHaveBeenCalledWith(messages[0]);
    expect(screen.getByLabelText("Rascunho")).toBeInTheDocument();
    expect(screen.getByLabelText("Liberada")).toBeInTheDocument();
  });

  it("dispara as ações da mensagem selecionada", () => {
    const props = {
      onSelect: vi.fn(),
      onAdd: vi.fn(),
      onEdit: vi.fn(),
      onRelease: vi.fn(),
      onDelete: vi.fn(),
    };
    render(
      <InternalAuditMessagesGrid
        messages={messages}
        isLoading={false}
        selectedMessage={messages[0]}
        {...props}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    fireEvent.click(screen.getByRole("button", { name: "Liberar" }));
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    expect(props.onEdit).toHaveBeenCalledOnce();
    expect(props.onRelease).toHaveBeenCalledOnce();
    expect(props.onDelete).toHaveBeenCalledOnce();
  });
});
