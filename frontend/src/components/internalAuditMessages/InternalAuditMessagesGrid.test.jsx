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
    canCancel: false,
  },
  {
    sequence: 2,
    message: "Mensagem liberada",
    author: "Outro usuário",
    createdAt: "2026-09-09T14:01:00",
    released: true,
    canEdit: false,
    canRelease: false,
    canCancel: false,
  },
  {
    sequence: 3,
    message: "Mensagem cancelada",
    author: "Daniel Galvan",
    createdAt: "2026-09-09T14:02:00",
    released: false,
    cancelled: true,
    canEdit: false,
    canRelease: false,
    canCancel: false,
  },
  {
    sequence: 4,
    message: "Mensagem cancelada com nova versão",
    author: "Daniel Galvan",
    createdAt: "2026-09-09T14:03:00",
    released: false,
    cancelled: true,
    replacementSequence: 14,
    canEdit: false,
    canRelease: false,
    canCancel: false,
  },
];

function renderGrid({ isReadOnly = false, selectedMessage = null } = {}) {
  const props = {
    onSelect: vi.fn(),
    onAdd: vi.fn(),
    onEdit: vi.fn(),
    onRelease: vi.fn(),
    onCancel: vi.fn(),
    onView: vi.fn(),
  };
  const result = render(
    <InternalAuditMessagesGrid
      messages={messages}
      isLoading={false}
      selectedMessage={selectedMessage}
      isReadOnly={isReadOnly}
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
    ]);
    expect(screen.getByRole("button", { name: "Adicionar" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Editar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Liberar" })).toBeDisabled();
  });

  it("mostra apenas Ver no modo somente leitura", () => {
    const { props } = renderGrid({ isReadOnly: true, selectedMessage: messages[1] });

    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["Ver"]);
    expect(screen.getByRole("button", { name: "Ver" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Ver" }));
    expect(props.onView).toHaveBeenCalledOnce();
  });

  it("seleciona a linha clicada e apresenta o status por bolinha", () => {
    const { props } = renderGrid();
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Status",
      "Sequência",
      "Mensagem",
      "Autor",
      "Criação",
    ]);
    fireEvent.click(screen.getByText("Rascunho do autor").closest("tr"));
    expect(screen.getByText("1")).toBeInTheDocument();
    expect(props.onSelect).toHaveBeenCalledWith(messages[0]);
    expect(screen.getByLabelText("Rascunho")).toBeInTheDocument();
    expect(screen.getByLabelText("Liberada")).toBeInTheDocument();
    expect(screen.getAllByLabelText("Cancelada")).toHaveLength(2);
    expect(screen.getAllByLabelText("Cancelada")[1]).toHaveAttribute(
      "title",
      "Cancelada. Nova versão: nº 14",
    );
  });

  it("dispara as ações da mensagem selecionada", () => {
    const props = {
      onSelect: vi.fn(),
      onAdd: vi.fn(),
      onEdit: vi.fn(),
      onRelease: vi.fn(),
      onCancel: vi.fn(),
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
    expect(props.onEdit).toHaveBeenCalledOnce();
    expect(props.onRelease).toHaveBeenCalledOnce();
  });

  it("leva à nova mensagem vinculada quando ela está visível", () => {
    const replacedMessage = { ...messages[3], replacementSequence: 14 };
    const replacementMessage = { ...messages[0], sequence: 14, message: "Nova versão" };
    const onSelect = vi.fn();

    render(
      <InternalAuditMessagesGrid
        messages={[replacedMessage, replacementMessage]}
        isLoading={false}
        selectedMessage={null}
        onSelect={onSelect}
        onAdd={vi.fn()}
        onEdit={vi.fn()}
        onRelease={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Ir para a mensagem" }));

    expect(onSelect).toHaveBeenCalledOnce();
    expect(onSelect).toHaveBeenCalledWith(replacementMessage);
    expect(document.getElementById("internal-audit-message-4")).toHaveTextContent(
      "Nova versão: mensagem 14",
    );
  });

  it("mostra cancelamento somente para mensagem liberada do autor", () => {
    const ownReleasedMessage = {
      ...messages[1],
      sequence: 5,
      author: "Daniel Galvan",
      canEdit: true,
      canCancel: true,
    };
    const props = {
      onSelect: vi.fn(),
      onAdd: vi.fn(),
      onEdit: vi.fn(),
      onRelease: vi.fn(),
      onCancel: vi.fn(),
    };

    render(
      <InternalAuditMessagesGrid
        messages={[...messages, ownReleasedMessage]}
        isLoading={false}
        selectedMessage={messages[1]}
        {...props}
      />,
    );
    expect(screen.queryByRole("button", { name: "Cancelar" })).toBeNull();
    expect(screen.getByRole("button", { name: "Editar" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Excluir" })).toBeNull();
    cleanup();

    render(
      <InternalAuditMessagesGrid
        messages={[...messages, ownReleasedMessage]}
        isLoading={false}
        selectedMessage={ownReleasedMessage}
        {...props}
      />,
    );
    expect(screen.getByRole("button", { name: "Editar" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(props.onCancel).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "Excluir" })).toBeNull();
  });
});
