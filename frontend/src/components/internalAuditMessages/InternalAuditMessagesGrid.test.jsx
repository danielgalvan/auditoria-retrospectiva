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

function renderGrid({
  isReadOnly = false,
  selectedMessage = null,
  messages: gridMessages = messages,
} = {}) {
  const props = {
    onSelect: vi.fn(),
    onAdd: vi.fn(),
    onEdit: vi.fn(),
    onRelease: vi.fn(),
    onCancel: vi.fn(),
    onView: vi.fn(),
    onViewRecipients: vi.fn(),
  };
  const result = render(
    <InternalAuditMessagesGrid
      messages={gridMessages}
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
      "Leitura",
    ]);
    fireEvent.click(screen.getByText("Rascunho do autor").closest("tr"));
    expect(screen.getByText("1")).toBeInTheDocument();
    expect(props.onSelect).toHaveBeenCalledWith(messages[0]);
    expect(screen.getByLabelText("Rascunho")).toBeInTheDocument();
    expect(screen.getByLabelText("Liberada")).toBeInTheDocument();
    expect(screen.getAllByLabelText("Cancelada")).toHaveLength(1);
    expect(screen.getByLabelText("Substituída")).toHaveAttribute(
      "title",
      "Substituída. Nova versão: nº 14",
    );
  });

  it("dispara as ações da mensagem selecionada", () => {
    const props = {
      onSelect: vi.fn(),
      onAdd: vi.fn(),
      onEdit: vi.fn(),
      onRelease: vi.fn(),
      onCancel: vi.fn(),
      onView: vi.fn(),
      onViewRecipients: vi.fn(),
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
    expect(screen.getByLabelText("Substituída")).toHaveAttribute(
      "title",
      "Substituída. Nova versão em edição: nº 14",
    );
    expect(document.getElementById("internal-audit-message-4")).toHaveTextContent(
      "Nova versão em edição: mensagem 14",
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
      onView: vi.fn(),
      onViewRecipients: vi.fn(),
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

  it("oferece confirmação de leitura ao destinatário e consulta de leituras ao autor", () => {
    const recipient = {
      ...messages[1],
      canConfirmRead: true,
      canViewRecipients: false,
      isRecipient: true,
    };
    const ownMessage = {
      ...messages[1],
      sequence: 6,
      canConfirmRead: false,
      canViewRecipients: true,
    };
    const props = {
      onSelect: vi.fn(),
      onAdd: vi.fn(),
      onEdit: vi.fn(),
      onRelease: vi.fn(),
      onCancel: vi.fn(),
      onView: vi.fn(),
      onViewRecipients: vi.fn(),
    };
    const renderSelected = (selectedMessage) =>
      render(
        <InternalAuditMessagesGrid
          messages={[recipient, ownMessage]}
          isLoading={false}
          selectedMessage={selectedMessage}
          {...props}
        />,
      );

    const recipientView = renderSelected(recipient);
    expect(screen.queryByRole("button", { name: "Confirmar leitura" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ver" }));
    expect(props.onView).toHaveBeenCalledOnce();
    recipientView.unmount();

    renderSelected(ownMessage);
    fireEvent.click(screen.getByRole("button", { name: "Destinatários" }));
    expect(props.onViewRecipients).toHaveBeenCalledOnce();
  });

  it("permite abrir no histórico a mensagem já lida pelo grupo", () => {
    const groupReadMessage = {
      ...messages[1],
      released: true,
      canConfirmRead: false,
      isRecipient: true,
      groupRecipientCount: 1,
      groupReadCount: 1,
    };

    render(
      <InternalAuditMessagesGrid
        messages={[groupReadMessage]}
        isLoading={false}
        selectedMessage={groupReadMessage}
        onSelect={vi.fn()}
        onAdd={vi.fn()}
        onEdit={vi.fn()}
        onRelease={vi.fn()}
        onCancel={vi.fn()}
        onView={vi.fn()}
        onViewRecipients={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "Ver" })).toBeEnabled();
  });

  it("exibe resumo de leituras para o autor e status individual para destinatários", () => {
    const authoredReadSummary = {
      ...messages[1],
      sequence: 5,
      isAuthor: true,
      isRecipient: false,
      recipientCount: 1,
      readCount: 1,
    };
    const authoredMultipleReadSummary = {
      ...messages[1],
      sequence: 6,
      isAuthor: true,
      isRecipient: false,
      recipientCount: 3,
      readCount: 2,
    };
    const authoredGroupReadSummary = {
      ...messages[1],
      sequence: 13,
      isAuthor: true,
      isRecipient: false,
      recipientCount: 3,
      readCount: 2,
      recipientType: "GROUP",
    };
    const authorDraft = {
      ...messages[0],
      sequence: 7,
      isAuthor: true,
      recipientCount: 0,
      readCount: 0,
    };
    const pending = {
      ...messages[1],
      sequence: 8,
      isAuthor: false,
      isRecipient: true,
      readAt: null,
    };
    const read = {
      ...messages[1],
      sequence: 9,
      isAuthor: false,
      isRecipient: true,
      readAt: "2026-09-09T15:00:00Z",
    };
    const groupPending = {
      ...messages[1],
      sequence: 11,
      isAuthor: false,
      isRecipient: true,
      groupRecipientCount: 2,
      groupReadCount: 1,
      readAt: null,
    };
    const groupRead = {
      ...messages[1],
      sequence: 12,
      isAuthor: false,
      isRecipient: true,
      groupRecipientCount: 1,
      groupReadCount: 1,
      readAt: "2026-09-09T15:00:00Z",
    };

    render(
      <InternalAuditMessagesGrid
        messages={[
          authoredReadSummary,
          authoredMultipleReadSummary,
          authoredGroupReadSummary,
          authorDraft,
          pending,
          read,
          groupPending,
          groupRead,
        ]}
        isLoading={false}
        selectedMessage={null}
        onSelect={vi.fn()}
        onAdd={vi.fn()}
        onEdit={vi.fn()}
        onRelease={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    expect(screen.getByText("1 de 1 leu")).toBeInTheDocument();
    expect(screen.getByText("2 de 3 leram")).toBeInTheDocument();
    expect(screen.getByText("2 de 3 grupos lidos")).toBeInTheDocument();
    expect(screen.getByText("Ainda não liberada")).toBeInTheDocument();
    expect(screen.getByText("Pendente")).toBeInTheDocument();
    expect(screen.getByText("Confirmada")).toBeInTheDocument();
    expect(screen.getByText("Pendente em 1 de 2 grupos")).toBeInTheDocument();
    expect(screen.getByText("Lida pelo grupo")).toBeInTheDocument();
  });

  it("mantém no histórico como cancelada a mensagem já lida pelo destinatário", () => {
    const cancelledReadMessage = {
      ...messages[2],
      sequence: 9,
      message: "Mensagem lida e depois cancelada",
      isRecipient: true,
      readAt: "2026-10-01T15:18:00",
    };

    renderGrid({ messages: [cancelledReadMessage] });

    expect(screen.getByText("Mensagem lida e depois cancelada")).toBeInTheDocument();
    expect(screen.getByLabelText("Cancelada")).toBeInTheDocument();
    expect(screen.getByText("Confirmada")).toBeInTheDocument();
  });

  it("marca para o destinatário a mensagem cancelada que foi substituída", () => {
    const replacedReadMessage = {
      ...messages[3],
      sequence: 10,
      isRecipient: true,
      readAt: "2026-10-01T15:18:00",
    };

    renderGrid({ messages: [replacedReadMessage] });

    expect(screen.getByLabelText("Substituída")).toBeInTheDocument();
    expect(screen.getByLabelText("Substituída")).toHaveClass("replaced");
    expect(screen.getByText("Confirmada")).toBeInTheDocument();
  });
});
